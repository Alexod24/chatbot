/**
 * SCRIPT PARA AGREGAR DATOS (Seed Script)
 * ---------------------------------------
 * Lee datos desde un archivo JSON (data.json) y los guarda en Supabase.
 * Convierte la estructura JSON en texto narrativo para que la IA entienda mejor.
 *
 * Uso: node scripts/seed_documents.js
 */

const fs = require("fs");
const supabase = require("../services/supabaseClient");
const aiService = require("../services/aiService");

const JSON_PATH = "./data.json";

async function seed() {
  console.log("🌱 Iniciando carga de datos desde JSON...");

  try {
    if (!fs.existsSync(JSON_PATH)) {
      throw new Error(`No encontré el archivo ${JSON_PATH}`);
    }

    const rawData = fs.readFileSync(JSON_PATH, "utf-8");
    const jsonData = JSON.parse(rawData);

    console.log(`🔍 Encontrados ${jsonData.length} bloques de información.`);

    for (const item of jsonData) {
      // Convertimos el objeto JSON complejo en un texto plano que la IA pueda leer
      const narrativeText = convertItemToNarrative(item);

      // Si el texto resultante es muy largo, podríamos partirlo,
      // pero para estos productos suele ser corto.
      await processAndInsert(narrativeText, `JSON ID: ${item.id}`);
    }
  } catch (error) {
    console.error("❌ Error leyendo JSON:", error.message);
  }

  console.log("✨ Proceso terminado.");
}

function convertItemToNarrative(item) {
    // 1. Configuración General y Personalidad
    if (item.id === 'DD-CONFIG') {
        return `
        Instrucción Global: Actúa con una personalidad ${item.personalidad}.
        Cierre de mensajes: Usa el emoji ${item.emoji_cierre}.
        Instrucción de Pago Importante: "${item.instruccion_pago}".
        `.trim();
    }

    // 2. Productos (PROD-xxx)
    if (item.nombre && item.precio) {
        return `
        Producto a la venta: ${item.nombre}.
        Detalles: ${item.detalles}.
        Precio: ${item.precio}.
        Entrega: ${item.entrega}.
        Frase para vender: "${item.frase_venta}".
        `.trim();
    }

    // 3. Soporte y Preguntas Frecuentes (DD-FAQ)
    if (item.soporte) {
        let text = "Información de Soporte y Dudas Comunes:\n";
        for (const [key, respuesta] of Object.entries(item.soporte)) {
            text += `- Sobre ${key}: ${respuesta}\n`;
        }
        return text.trim();
    }

    // Caso Default: Convertir todo a string (fallback)
    return JSON.stringify(item);
}

async function processAndInsert(text, source) {
  try {
    if (!text || text.length < 5) return;

    console.log(`Procesando [${source}]...`);

    // Limpiamos un poco el texto (quitar saltos de línea extra)
    const cleanText = text.replace(/\s+/g, " ").trim();

    const embedding = await aiService.createEmbedding(cleanText);

    const { error } = await supabase.from("documents").insert({
      content: cleanText,
      embedding: embedding,
    });

    if (error) {
      console.error("❌ Error insertando en BD:", error.message);
    } else {
      console.log("✅ Guardado.");
    }
  } catch (err) {
    console.error("❌ Error general:", err.message);
  }
}

seed();
