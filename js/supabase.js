// Cliente público de Supabase. La clave publishable/anon puede estar en el navegador;
// NUNCA coloques aquí la service_role key.
const SUPABASE_URL = "https://wxyosvgbhibcnjeyogen.supabase.co";
const SUPABASE_KEY = "sb_publishable_B3tLgbPrzQWXQGUHI4l7gQ_gXgiHzZ1";

if (!window.supabase?.createClient) {
  console.error("No se pudo cargar supabase-js. Revisa la conexión al CDN.");
} else {
  window.sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
}

window.probarConexionSupabase = async function () {
  if (!window.sbClient) return false;
  const { error } = await sbClient.from("tournaments").select("id").limit(1);
  if (error) { console.error("Error Supabase:", error); return false; }
  console.info("Conexión con Supabase establecida.");
  return true;
};
