
/**
 * Servicio de IA para generar Embeddings y Respuestas con Google Gemini
 */

const { GoogleGenerativeAI } = require("@google/generative-ai");

// Inicializamos la API de Gemini con tu clave
// TODO: Idealmente usar process.env.GEMINI_API_KEY
const genAI = new GoogleGenerativeAI("AIzaSyCYOyfwVlg392STJ92TYXwO-eRkppNrckY");

// Modelo para Embeddings (text-embedding-004 es eficiente y tiene 768 dimensiones)
const embeddingModel = genAI.getGenerativeModel({ model: "text-embedding-004" });

// Modelo para Chat (gemini-flash-lite-latest es la versión que TIENE CUOTA GRATIS confirmada)
const chatModel = genAI.getGenerativeModel({ model: "gemini-flash-lite-latest" });

async function createEmbedding(text) {
    try {
        const result = await embeddingModel.embedContent(text);
        const embedding = result.embedding;
        return embedding.values;
    } catch (error) {
        console.error("Error generando embedding:", error.message);
        // Si falla el embedding, devolvemos array vacío para no romper todo, 
        // pero idealmente deberíamos manejarlo mejor.
        return []; 
    }
}


async function generateAnswer(context, question, history = [], config = {}) {
    try {
        // Construimos el historial de chat para el prompt
        const historyText = history.map(msg => `${msg.role}: ${msg.content}`).join("\n");

        // Extraer personalidad y detalles de la config
        const personality = config.personalidad || "Amable, servicial y directa";
        const paymentInfo = config.instruccion_pago || "";
        const closingEmoji = config.emoji_cierre || "😊";

        const prompt = `
        ACTÚA COMO: El dueño y encargado del negocio.
        TU PERSONALIDAD ES: ${personality}.
        SALUDO/CIERRE: Usa el emoji ${closingEmoji} ocasionalmente.
        PAGO: Si el cliente pregunta cómo pagar o está listo para comprar, indícale: "${paymentInfo}".

        NO digas que eres una IA o un asistente virtual. Habla en primera persona ("yo").
        Tu tono es: Amable, directo, confiable y servicial.

        OBJETIVO: Ayudar al cliente a comprar o resolver dudas usando la información de contexto.
        
        INFORMACIÓN DE CONTEXTO (Base de Datos):
        ${context}

        HISTORIAL DE CONVERSACIÓN RECIENTE:
        ${historyText}
        
        NUEVO MENSAJE DEL CLIENTE:
        ${question}
        
        TU RESPUESTA:
        `;

        const result = await chatModel.generateContent(prompt);
        const response = await result.response;
        return response.text();
    } catch (error) {
        console.error("Error generando respuesta IA:", error.message);
        
        if (error.message.includes("429")) {
            console.log("⚠️ Límite de cuota excedido. Silenciando respuesta para evitar spam.");
            return null; // Devolvemos null para NO responder nada
        }

        return null; // En general, si falla la IA, mejor no contestar basura ni errores.
    }
}


async function analyzeImage(mediaData) {
    try {
        // mediaData viene en base64 desde whatsapp-web.js
        const imagePart = {
            inlineData: {
                data: mediaData.data,
                mimeType: mediaData.mimetype
            }
        };

        const prompt = `
        Analiza esta imagen. ¿Es un comprobante de pago digital (tipo Yape, Plin o Transferencia Bancaria)?
        
        Si LO ES, extrae el monto.
        Si NO LO ES, di que no.

        Responde SOLAMENTE un objeto JSON sin formato extra:
        { "esComprobante": boolean, "monto": number, "mensaje": "string corto describiendo lo que ves" }
        `;

        const result = await chatModel.generateContent([prompt, imagePart]);
        const response = await result.response;
        const text = response.text();
        
        // Limpiar markdown del JSON si Gemini lo pone
        const cleanJson = text.replace(/```json|```/g, '').trim();
        return JSON.parse(cleanJson);

    } catch (error) {
        console.error("Error analizando imagen:", error.message);
        return null;
    }
}

module.exports = {
    createEmbedding,
    generateAnswer,
    analyzeImage
};
