const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const supabase = require('./supabaseClient');
const aiService = require('./aiService');
const path = require('path');

class ClientManager {
    constructor() {
        this.clients = {}; // Store client instances by tenantId
        this.qrs = {};     // Store latest QR by tenantId
        this.supabase = supabase;
    }

    async init() {
        console.log('Iniciando ClientManager...');
        // 1. Cargar tenantes desde la base de datos
        const { data: tenants, error } = await supabase.from('tenants').select('*');
        
        if (error) {
            console.error('Error cargando tenantes:', error);
            return;
        }

        console.log(`Cargando ${tenants.length} clientes...`);

        for (const tenant of tenants) {
            await this.addClient(tenant);
        }
    }

    async addClient(tenant) {
        const tenantId = tenant.id;
        const sessionName = tenant.whatsapp_session_name || `session_${tenantId}`;

        console.log(`Inicializando cliente: ${tenant.name} (${sessionName})`);

        const client = new Client({
            authStrategy: new LocalAuth({
                clientId: sessionName,
                dataPath: path.join(__dirname, '../.wwebjs_auth')
            }),
            puppeteer: {
                args: ['--no-sandbox', '--disable-setuid-sandbox'],
            }
        });

        client.on('qr', (qr) => {
            console.log(`[${tenant.name}] Nuevo QR generado.`);
            this.qrs[tenantId] = qr;
            // Para debug local seguimos mostrando en consola
            // qrcode.generate(qr, { small: true });
        });

        client.on('ready', () => {
            console.log(`[${tenant.name}] ¡Cliente listo!`);
            this.qrs[tenantId] = null; // Limpiar QR cuando está listo
        });

        client.on('message', async (msg) => {
            try {
                if (msg.fromMe || msg.isStatus) return;

                const messageSeconds = msg.timestamp;
                const nowSeconds = Math.floor(Date.now() / 1000);
                if (nowSeconds - messageSeconds > 120) return;

                const chatId = msg.from;
                const body = msg.body;

                console.log(`[${tenant.name}] Mensaje de ${chatId}: ${body}`);

                // 1. Cargar historial persistente (últimos 10 mensajes)
                const { data: history, error: historyError } = await supabase
                    .from('messages')
                    .select('role, content')
                    .eq('tenant_id', tenantId)
                    .eq('chat_id', chatId)
                    .order('created_at', { ascending: false })
                    .limit(10);

                const formattedHistory = (history || []).reverse().map(h => ({
                    role: h.role === 'user' ? 'Cliente' : 'Asistente',
                    content: h.content
                }));

                // 2. RAG: Buscar documentos del cliente
                const embedding = await aiService.createEmbedding(body);
                const { data: documents, error: searchError } = await supabase.rpc('match_documents', {
                    query_embedding: embedding,
                    match_threshold: 0.5,
                    match_count: 3,
                    p_tenant_id: tenantId
                });

                let context = "";
                if (documents && documents.length > 0) {
                    context = documents.map(doc => doc.content).join("\n---\n");
                }

                // 3. Generar respuesta
                const answer = await aiService.generateAnswer(
                    context, 
                    body, 
                    formattedHistory, 
                    tenant.config || {}
                );

                if (answer) {
                    await client.sendMessage(chatId, answer);

                    // 4. Persistir mensajes
                    await supabase.from('messages').insert([
                        { tenant_id: tenantId, chat_id: chatId, role: 'user', content: body },
                        { tenant_id: tenantId, chat_id: chatId, role: 'assistant', content: answer }
                    ]);
                }

            } catch (err) {
                console.error(`[${tenant.name}] Error procesando mensaje:`, err);
            }
        });

        client.initialize().catch(err => console.error(`[${tenant.name}] Error de inicialización:`, err));
        
        this.clients[tenantId] = client;
    }

    getQr(tenantId) {
        return this.qrs[tenantId];
    }
}

module.exports = new ClientManager();
