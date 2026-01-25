
const { createClient } = require('@supabase/supabase-js');

// TODO: Reemplazar con tus credenciales reales o usar variables de entorno (recomendado)
// const supabaseUrl = process.env.SUPABASE_URL;
// const supabaseKey = process.env.SUPABASE_KEY;

const supabaseUrl = 'https://mhnfcgogmndvbdcfkhcu.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1obmZjZ29nbW5kdmJkY2ZraGN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxMTQ0MDYsImV4cCI6MjA4NDY5MDQwNn0.11-7ZjtP5TTH0-fTq9WtgCiWs0DH3E_ym6ofSgpdzjU';

const supabase = createClient(supabaseUrl, supabaseKey);

module.exports = supabase;
