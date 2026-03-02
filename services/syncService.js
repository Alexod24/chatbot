const supabase = require('./supabaseClient');
const aiService = require('./aiService');

class SyncService {
    async syncTenantData(tenantId, jsonData) {
        console.log(`[Sync] Iniciando sincronización para tenant: ${tenantId}`);
        
        if (!Array.isArray(jsonData)) {
            throw new Error('El formato debe ser un array de objetos.');
        }

        // 1. Buscar y procesar el objeto de configuración (PERSONALIDAD)
        const configObj = jsonData.find(item => item.id && item.id.includes('CONFIG'));
        if (configObj) {
            console.log(`[Sync] Actualizando configuración de personalidad...`);
            const { error: updateError } = await supabase
                .from('tenants')
                .update({ config: configObj })
                .eq('id', tenantId);
            
            if (updateError) throw updateError;
        }

        // 2. Limpiar documentos antiguos del tenant antes de re-sincronizar
        console.log(`[Sync] Limpiando documentos antiguos...`);
        const { error: deleteError } = await supabase
            .from('documents')
            .delete()
            .eq('tenant_id', tenantId);
        
        if (deleteError) throw deleteError;

        // 3. Procesar el resto de objetos como base de conocimiento
        const knowledgeItems = jsonData.filter(item => !item.id || !item.id.includes('CONFIG'));
        console.log(`[Sync] Procesando ${knowledgeItems.length} ítems de conocimiento...`);

        for (const item of knowledgeItems) {
            // Convertir objeto a un texto descriptivo para el embedding
            const content = this.itemToText(item);
            const embedding = await aiService.createEmbedding(content);

            const { error: insertError } = await supabase
                .from('documents')
                .insert([{
                    tenant_id: tenantId,
                    content: content,
                    embedding: embedding
                }]);
            
            if (insertError) {
                console.error(`[Sync] Error insertando ítem ${item.id || 'sin id'}:`, insertError.message);
            }
        }

        console.log(`[Sync] Sincronización completada con éxito.`);
        return { success: true, count: knowledgeItems.length };
    }

    /**
     * Convierte un objeto JSON de producto/FAQ en un texto plano narrativo
     */
    itemToText(item) {
        let text = "";
        if (item.nombre) text += `Producto: ${item.nombre}. `;
        if (item.detalles) text += `Detalles: ${item.detalles}. `;
        if (item.precio) text += `Precio: ${item.precio}. `;
        if (item.entrega) text += `Entrega: ${item.entrega}. `;
        if (item.frase_venta) text += `Nota de venta: ${item.frase_venta}. `;
        
        // Si es FAQ (soporte)
        if (item.soporte) {
            for (const [key, value] of Object.entries(item.soporte)) {
                text += `Duda común: ${key}. Respuesta: ${value}. `;
            }
        }

        // Catch-all para otros campos
        for (const [key, value] of Object.entries(item)) {
            if (['id', 'nombre', 'detalles', 'precio', 'entrega', 'frase_venta', 'soporte'].includes(key)) continue;
            text += `${key}: ${value}. `;
        }

        return text.trim();
    }
}

module.exports = new SyncService();
