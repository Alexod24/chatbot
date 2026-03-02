const express = require('express');
const cors = require('cors');
const clientManager = require('./services/clientManager');
const syncService = require('./services/syncService');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

/**
 * Endpoint para obtener todos los clientes
 */
app.get('/tenants', async (req, res) => {
    const { data: tenants, error } = await clientManager.supabase.from('tenants').select('*');
    if (error) return res.status(500).json({ error: error.message });
    
    // Añadir estado (si hay QR o no)
    const tenantsWithStatus = tenants.map(t => ({
        ...t,
        hasQr: !!clientManager.getQr(t.id)
    }));
    
    res.json(tenantsWithStatus);
});

/**
 * Endpoint para crear un nuevo cliente
 */
app.post('/tenants', async (req, res) => {
    const { name, ai_instructions } = req.body;
    
    if (!name) return res.status(400).json({ error: 'El nombre es obligatorio' });

    const sessionName = `session_${Date.now()}`;
    
    const { data, error } = await clientManager.supabase
        .from('tenants')
        .insert([{ name, ai_instructions, whatsapp_session_name: sessionName }])
        .select();

    if (error) return res.status(500).json({ error: error.message });

    // Inicializar el cliente inmediatamente
    await clientManager.addClient(data[0]);

    res.json(data[0]);
});

/**
 * Endpoint para sincronizar datos JSON del cliente (Productos, Personalidad)
 */
app.post('/tenants/:tenantId/sync', async (req, res) => {
    const { tenantId } = req.params;
    const jsonData = req.body;

    try {
        const result = await syncService.syncTenantData(tenantId, jsonData);
        res.json(result);
    } catch (err) {
        console.error(`[Sync Error] ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

/**
 * Endpoint para obtener el código QR de un cliente específico
 */
app.get('/qr/:tenantId', (req, res) => {
    const { tenantId } = req.params;
    const qr = clientManager.getQr(tenantId);
    
    if (qr) {
        res.json({ qr });
    } else {
        res.status(404).json({ error: 'QR no encontrado o cliente ya está conectado.' });
    }
});

/**
 * Iniciar el servidor y el gestor de clientes
 */
app.listen(PORT, async () => {
    console.log(`Servidor API Chatbot corriendo en http://localhost:${PORT}`);
    
    try {
        await clientManager.init();
    } catch (err) {
        console.error('Error inicializando ClientManager:', err);
    }
});

