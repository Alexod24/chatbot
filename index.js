/**
 * ------------------------------------------------------------------
 * BITÁCORA DE APRENDIZAJE: CÓMO FUNCIONA ESTE BOT
 * ------------------------------------------------------------------
 *
 * 1. LIBRERÍAS:
 *    Usamos 'whatsapp-web.js' para controlar WhatsApp como si fuera un navegador.
 *    Usamos 'qrcode-terminal' para mostrar el código QR en la consola negra.
 */

const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const supabase = require('./services/supabaseClient');
const aiService = require('./services/aiService');

/**
 * 2. EL CLIENTE (The Client):
 *    Es el objeto principal que representa tu WhatsApp.
 *    'LocalAuth' sirve para guardar tu sesión y que no tengas que
 *    escanear el QR cada vez que reinicias el bot.
 */
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
    }
});

// Memoria simple en variables (se borra si reinicias el bot, pero sirve para la sesión)
const conversationHistory = {};

/**
 * 3. EVENTOS (Events):
 *    La programación en Node.js a menudo se basa en eventos.
 *    Aquí le decimos al cliente: "Cuando pase X, haz Y".
 */

// Evento: Cuando se genera el código QR
client.on("qr", (qr) => {
  // Generamos el QR en la terminal. 'small: true' es para que se vea bien.
  qrcode.generate(qr, { small: true });
  console.log("POR FAVOR ESCANEA EL CÓDIGO QR CON TU WHATSAPP >>");
});

// Evento: Cuando el bot ya está listo para usar
client.on("ready", () => {
  console.log("¡El Bot está listo! Ya puedes recibir mensajes.");
});

// 1.5.2 BUFFER DE MENSAJES (Debounce)
// Si el usuario envía "hola", luego "precio", luego "gracias" en segudos,
// esperamos unos segundos para procesar todo junto y ahorrar cuota IA.
const messageBuffer = {};
const MESSAGE_BUFFER_TIME = 15000; // Esperar 15 segundos antes de contestar (Ahorro extremo de cuota)

client.on("message", async (msg) => {
    try {
        if (msg.fromMe || msg.isStatus) return;

        // Validar mensajes viejos
        const messageSeconds = msg.timestamp;
        const nowSeconds = Math.floor(Date.now() / 1000);
        if (nowSeconds - messageSeconds > 120) return;

        console.log('Mensaje recibido:', msg.body);
        const chatId = msg.from;

        // GESTIÓN DE MEMORIA
        if (!conversationHistory[chatId]) conversationHistory[chatId] = [];

        // SI ES IMAGEN: Procesar inmediato (no necesita buffer)
        if (msg.hasMedia) {
             console.log('Imagen recibida. Analizando posible pago...');
             // ... lógica de imagen igual que antes ...
             try {
                const media = await msg.downloadMedia();
                if (media) {
                    const analisis = await aiService.analyzeImage(media);
                    if (analisis && analisis.esComprobante && analisis.monto >= 5) {
                        await msg.reply('¡Gracias! He verificado tu pago de S/ ' + analisis.monto + '. ✅\n\nAquí tienes tus enlaces de descarga inmediata:');
                        await client.sendMessage(msg.from, `
📂 *TUS DESCARGAS:*

📥 **Plantillas Pro:**
https://drive.google.com/drive/folders/1IpZMBGwYdV3hm-4E8O_T5yWTMjXXFAJR

📥 **Figuras:**
https://drive.google.com/drive/folders/1b7mLb5HdPOTTa3mdQRDWUrfyQWAoCynj?usp=drive_link

📥 **Moldes 3D Premium:**
https://drive.google.com/drive/folders/1TSlspn_UjpoiyodcSzZjf0FOX2XYdT_D

📥 **Pack Completo:**
https://drive.google.com/drive/folders/1sJSR2Gj1RKTLDwxUR1cPuQWo5xrQDTqS?usp=sharing

¡Gracias por tu compra! 😊 - Alex
                        `);
                        return; 
                    } else if (analisis && analisis.esComprobante) {
                         await msg.reply(`Veo tu comprobante de S/ ${analisis.monto}, pero el precio del kit es S/ 5.00. ¿Hubo algún error? Avísame 😊`);
                         return;
                    }
                }
            } catch (err) {
                console.error('Error analizando media:', err);
            }
            return; // Si es imagen ya hicimos lo nuestro
        }

        // SI ES TEXTO: Agrupar en el buffer
        if (!messageBuffer[chatId]) {
            messageBuffer[chatId] = {
                timer: null,
                messages: []
            };
        }

        messageBuffer[chatId].messages.push(msg.body);
        conversationHistory[chatId].push({ role: 'Cliente', content: msg.body });
        
        // Reiniciar el timer cada vez que llega un mensaje nuevo
        if (messageBuffer[chatId].timer) {
            clearTimeout(messageBuffer[chatId].timer);
        }

        messageBuffer[chatId].timer = setTimeout(async () => {
            // AQUÍ PROCESAMOS TODO EL BLOQUE DE MENSAJES JUNTO
            const fullMessage = messageBuffer[chatId].messages.join(" ");
            messageBuffer[chatId].messages = []; // Limpiar buffer
            console.log(`Procesando bloque de mensajes: "${fullMessage}"`);

            try {
                // Lógica RAG (Retrieval-Augmented Generation)
                const embedding = await aiService.createEmbedding(fullMessage);
                const { data: documents, error: searchError } = await supabase.rpc('match_documents', {
                    query_embedding: embedding,
                    match_threshold: 0.5, 
                    match_count: 3 
                });

                if (searchError) throw searchError;

                let context = "";
                if (documents && documents.length > 0) {
                    context = documents.map(doc => doc.content).join("\n---\n");
                }

                // Generar respuesta con IA + Historial
                const answer = await aiService.generateAnswer(context, fullMessage, conversationHistory[chatId]);

                if (answer) {
                    await client.sendMessage(chatId, answer);
                    conversationHistory[chatId].push({ role: 'Alex', content: answer });
                } else {
                    console.log('Silenciando respuesta por error de IA o Rate Limit.');
                }
            } catch (err) {
                console.error('Error procesando bloque:', err);
            }
            
        }, MESSAGE_BUFFER_TIME);

    } catch (error) {
        console.error('Error al procesar mensaje:', error);
    }
});

// Evento: Desconexión
client.on('disconnected', (reason) => {
    console.log('Cliente desconectado:', reason);
    // client.initialize(); // Opcional: Re-inicializar automáticamente
});

/**
 * 4. INICIALIZAR:
 *    Arrancamos el cliente.
 */
client.initialize().catch(err => console.error('Error de inicialización:', err));
