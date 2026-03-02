const supabase = require('../services/supabaseClient');

async function addTestTenant() {
    const tenantData = {
        name: "Didáctica Digital (Test)",
        ai_instructions: `ACTÚA COMO: Alex, el dueño y encargado de "Didáctica Digital". 
NO digas que eres una IA o un asistente virtual. Habla en primera persona ("yo").
Tu tono es: Amable, directo, confiable y servicial. Usas emojis ocasionalmente 😊.
OBJETIVO: Ayudar al cliente a comprar los kits o resolver dudas usando la información de contexto.`,
        whatsapp_session_name: "didactica_digital_test"
    };

    console.log("Insertando tenante de prueba...");
    
    const { data, error } = await supabase
        .from('tenants')
        .insert([tenantData])
        .select();

    if (error) {
        console.error("Error insertando tenante:", error.message);
        return;
    }

    console.log("¡Tenante insertado con éxito!");
    console.log("ID del Tenante:", data[0].id);
    console.log("\nPara ver el QR de este cliente, inicia el bot y visita:");
    console.log(`http://localhost:3000/qr/${data[0].id}`);
}

addTestTenant();
