
const { GoogleGenerativeAI } = require("@google/generative-ai");
const apiKey = "AIzaSyCYOyfwVlg392STJ92TYXwO-eRkppNrckY";
const genAI = new GoogleGenerativeAI(apiKey);

const CANDIDATES = [
    "gemini-flash-lite-latest",
    "gemini-pro-latest",
    "gemini-2.0-flash-exp", 
    "gemini-exp-1206",
    "gemma-3-4b-it" // A veces estos modelos abiertos son gratis e ilimitados
];

async function checkModels() {
    console.log('🔍 Probando cuál modelo tiene Cuota Gratuita...');
    
    for (const modelName of CANDIDATES) {
        console.log(`\n👉 Intentando con: ${modelName}`);
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent("Hola, ¿funcionas?");
            const response = await result.response;
            console.log(`✅ ¡ÉXITO! ${modelName} respondió: "${response.text()}"`);
            console.log(`🏆 RECOMENDACIÓN: Usa "${modelName}" en aiService.js`);
            // Si funciona uno, idealmente paramos o seguimos para ver todos
        } catch (error) {
            console.log(`❌ Falló ${modelName}:`);
            if (error.message.includes("429")) {
                console.log("   -> Error de Cuota (429).");
            } else if (error.message.includes("404")) {
                console.log("   -> Modelo no encontrado (404).");
            } else {
                console.log(`   -> Error: ${error.message}`);
            }
        }
    }
}

checkModels();
