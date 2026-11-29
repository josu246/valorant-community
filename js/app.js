const EMPTY_DB = { users: [], tournaments: [], teams: [], registrations: [], matches: [], currentUser: null };
let db = structuredClone(EMPTY_DB);
let dbLoading = false;

function uid(prefix = "id") { return prefix + "_" + crypto.randomUUID(); }
function escapeHTML(value = "") { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function toast(message) { const el = document.getElementById("toast"); if (!el) return; el.textContent = message; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2800); }
function currentUser() { return db.users.find(u => u.id === db.currentUser) || null; }
// Administrador: puede gestionar roles. Staff: administrador, organizador o moderador.
function isAdmin() { return currentUser()?.role === "admin"; }
function isStaff() { return ["admin", "organizer", "moderator"].includes(currentUser()?.role); }
function currentRoleLabel() {
  return ({ admin: "ADMINISTRADOR", organizer: "ORGANIZADOR", moderator: "MODERADOR", player: "JUGADOR" })[currentUser()?.role] || "JUGADOR";
}
function requireLogin() { if (currentUser()) return true; showAuthModal("login"); toast("Inicia sesión para continuar."); return false; }
function modeSize(mode) { return Number(String(mode).split(" ")[0]) || 1; }
function getUserName(id) { return db.users.find(u => u.id === id)?.name || "Usuario eliminado"; }
function openModal(html) { document.getElementById("modalBackdrop").classList.remove("auth-open"); document.getElementById("modalContent").dataset.tournamentId = ""; document.getElementById("modalContent").innerHTML = html; document.getElementById("modalBackdrop").classList.remove("hidden"); }
function closeModal() { const bd = document.getElementById("modalBackdrop"); bd.classList.add("hidden"); bd.classList.remove("auth-open"); }

async function refreshDB() {
  if (!window.sbClient) throw new Error("No se pudo inicializar Supabase.");
  dbLoading = true;
  const { data: { user: authUser }, error: authError } = await sbClient.auth.getUser();
  if (authError && authError.name !== "AuthSessionMissingError") throw authError;
  const [profilesRes, rolesRes, teamsRes, membersRes, tournamentsRes, regsRes, matchesRes, standingsRes] = await Promise.all([
    sbClient.from("profiles").select("id,display_name,riot_id,avatar_url,bio,location,favorite_agent,social_link,created_at"),
    sbClient.from("user_roles").select("user_id,role"),
    sbClient.from("teams").select("id,name,mode,captain_id,created_at"),
    sbClient.from("team_members").select("team_id,user_id"),
    sbClient.from("tournaments").select("id,name,description,mode,status,capacity,start_date,prize,created_at").order("created_at", {ascending:false}),
    sbClient.from("tournament_registrations").select("id,tournament_id,player_id,team_id,status,registered_at"),
    sbClient.from("matches").select("id,tournament_id,participant_a,participant_b,participant_a_player_id,participant_a_team_id,participant_b_player_id,participant_b_team_id,score_a,score_b,winner,status,scheduled_at,round_number,created_at"),
    sbClient.from("ranked_player_standings").select("user_id,matches_played,wins,losses,points,win_rate,tournaments_played,tournaments_won,current_streak,last_result")
  ]);
  for (const r of [profilesRes, rolesRes, teamsRes, membersRes, tournamentsRes, regsRes, matchesRes, standingsRes]) if (r.error) throw r.error;
  const standings = Object.fromEntries((standingsRes.data || []).map(x => [x.user_id, x]));
  const roles = Object.fromEntries(rolesRes.data.map(x => [x.user_id, x.role]));
  db.users = profilesRes.data.map(p => ({ id:p.id, name:p.display_name, email: p.id === authUser?.id ? authUser.email : "", riot:p.riot_id || "", avatar:p.avatar_url || "", bio:p.bio || "", location:p.location || "", favoriteAgent:p.favorite_agent || "", socialLink:p.social_link || "", role:roles[p.id] || "player", wins:Number(standings[p.id]?.wins || 0), losses:Number(standings[p.id]?.losses || 0), matchesPlayed:Number(standings[p.id]?.matches_played || 0), points:Number(standings[p.id]?.points || 0), winRate:Number(standings[p.id]?.win_rate || 0), tournamentsPlayed:Number(standings[p.id]?.tournaments_played || 0), tournamentsWon:Number(standings[p.id]?.tournaments_won || 0), currentStreak:Number(standings[p.id]?.current_streak || 0), lastResult:standings[p.id]?.last_result || null, createdAt:p.created_at }));
  db.currentUser = authUser?.id || null;
  db.teams = teamsRes.data.map(t => ({...t, captain:t.captain_id, members:membersRes.data.filter(m=>m.team_id===t.id).map(m=>m.user_id)}));
  db.tournaments = tournamentsRes.data.map(t => ({...t, date:t.start_date || "", createdAt:t.created_at}));
  db.registrations = regsRes.data.map(r => ({id:r.id,tournamentId:r.tournament_id,type:r.team_id?"team":"player",participantId:r.team_id || r.player_id,status:r.status,createdAt:r.registered_at}));
  db.matches = matchesRes.data.map(m => ({id:m.id,tournamentId:m.tournament_id,a:m.participant_a,b:m.participant_b,participant_a_player_id:m.participant_a_player_id,participant_a_team_id:m.participant_a_team_id,participant_b_player_id:m.participant_b_player_id,participant_b_team_id:m.participant_b_team_id,scoreA:m.score_a,scoreB:m.score_b,score:(m.score_a==null&&m.score_b==null)?"—":`${m.score_a ?? 0} - ${m.score_b ?? 0}`,winner:m.winner,roundNumber:m.round_number,status:m.status,scheduledAt:m.scheduled_at,date:m.scheduled_at || "Por definir"}));
  dbLoading = false;
  return db;
}
async function safeRefresh() { try { await refreshDB(); renderAll(); if(typeof refreshOpenTournamentTracking === "function") refreshOpenTournamentTracking(); return true; } catch(e) { console.error("Error cargando Supabase:",e); toast(`No se pudieron cargar los datos: ${e.message}`); return false; } }
function showPage(name) {
  if (name === "admin" && !isStaff()) { toast("No tienes permisos de administración."); return; }
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.getElementById("page-" + name)?.classList.add("active");
  document.querySelectorAll(".nav-link").forEach(a => a.classList.toggle("active", a.dataset.page === name));
  if (typeof setSidebarOpen === "function") setSidebarOpen(false);
  else {
    document.getElementById("sidebar")?.classList.remove("open");
    document.body.classList.remove("sidebar-open");
  }
  window.scrollTo({top:0,behavior:"smooth"}); renderAll();
}
function renderAccount() {
  const area=document.getElementById("accountArea"), user=currentUser();
  const icon=(name)=>({
    profile:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.8 20c.7-3.5 3.4-5.5 7.2-5.5s6.5 2 7.2 5.5"/></svg>',
    logout:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>'
  })[name];
  if(user){
    const initial=escapeHTML((user.name||"J").trim().charAt(0).toUpperCase());
    const avatar=user.avatar?`<img src="${escapeHTML(user.avatar)}" alt="">`:`<span>${initial}</span>`;
    area.innerHTML=`<div class="account-user" title="${escapeHTML(user.name)}"><span class="account-avatar">${avatar}</span><span class="account-user-meta"><b>${escapeHTML(user.name)}</b><small>${currentRoleLabel()}</small></span></div><span class="account-divider" aria-hidden="true"></span><button class="account-icon-button" data-page="perfil" aria-label="Mi perfil" title="Mi perfil">${icon("profile")}</button><button class="account-icon-button account-logout" id="logoutButton" aria-label="Cerrar sesión" title="Cerrar sesión">${icon("logout")}</button>`;
  }else{
    area.innerHTML='<button class="btn btn-outline" id="loginButton">Iniciar sesión</button><button class="btn btn-primary" id="registerButton">Registrarse</button>';
  }
  document.querySelectorAll(".admin-only").forEach(el=>el.classList.toggle("hidden",!isStaff()));
  const adminLink = document.getElementById("adminNavLink");

if (adminLink) {
    adminLink.classList.toggle("hidden", !isStaff());
    adminLink.setAttribute("aria-hidden", String(!isStaff()));
    adminLink.tabIndex = isStaff() ? 0 : -1;
}
}
function renderStats(){const values=[[db.users.length,"JUGADORES REGISTRADOS"],[db.tournaments.length,"TORNEOS CREADOS"],[db.teams.length,"EQUIPOS"],[db.matches.length,"ENFRENTAMIENTOS"]];document.getElementById("statsGrid").innerHTML=values.map(x=>`<div class="stat"><strong>${x[0]}</strong><span>${x[1]}</span></div>`).join("");}
function renderHome(){const featured=db.tournaments.slice(0,3);setHTMLOnce("featuredTournaments",featured.length?featured.map(tournamentCard).join(""):'<p class="empty-state">Todavía no hay torneos publicados. ¡Sé el primero en crear uno!</p>');renderHomeDuels();}
function renderAll(){renderAccount();renderStats();renderHome();renderTournamentCards();renderTeams();renderMatches();renderRankings();renderPlayers();renderAdmin();if(typeof renderClips==="function")renderClips();}
document.addEventListener("click",e=>{const nav=e.target.closest("[data-page]");if(nav){e.preventDefault();showPage(nav.dataset.page);}const go=e.target.closest("[data-go]");if(go)showPage(go.dataset.go);});
function setSidebarOpen(open, persist = true) {
  const sidebar = document.getElementById("sidebar");
  const toggle = document.getElementById("menuToggle");
  if (!sidebar || !toggle) return;
  sidebar.classList.toggle("open", open);
  document.body.classList.toggle("sidebar-open", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  toggle.title = open ? "Cerrar menú" : "Abrir menú";
  toggle.textContent = open ? "×" : "☰";
  if (persist) {
    try { localStorage.setItem("vct-sidebar-open", open ? "1" : "0"); } catch (_) {}
  }
}
const savedSidebarState = (() => { try { return localStorage.getItem("vct-sidebar-open") === "1"; } catch (_) { return false; } })();
setSidebarOpen(savedSidebarState, false);
document.getElementById("menuToggle").addEventListener("click", () => {
  setSidebarOpen(!document.getElementById("sidebar").classList.contains("open"));
});
document.getElementById("sidebarBackdrop")?.addEventListener("click", () => setSidebarOpen(false));
document.addEventListener("keydown", e => { if (e.key === "Escape") setSidebarOpen(false); });
document.getElementById("modalClose").addEventListener("click",closeModal);
document.getElementById("modalBackdrop").addEventListener("click",e=>{if(e.target.id==="modalBackdrop")closeModal();});
document.getElementById("accountArea").addEventListener("click",async e=>{
  const login=e.target.closest("#loginButton");
  const register=e.target.closest("#registerButton");
  const logout=e.target.closest("#logoutButton");
  if(login){showAuthModal("login");return;}
  if(register){showAuthModal("register");return;}
  if(logout){
    logout.disabled=true;
    try{
      const {error}=await sbClient.auth.signOut({scope:"local"});
      if(error)throw error;
      db=structuredClone(EMPTY_DB);
      document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
      document.getElementById("page-inicio")?.classList.add("active");
      document.querySelectorAll(".nav-link").forEach(a=>a.classList.toggle("active",a.dataset.page==="inicio"));
      setSidebarOpen(false);
      await safeRefresh();
      closeModal();
      toast("Sesión cerrada. Ya puedes iniciar sesión con otra cuenta.");
    }catch(error){console.error(error);toast(error.message||"No se pudo cerrar la sesión.");}
    finally{if(document.body.contains(logout))logout.disabled=false;}
  }
});
document.getElementById("year").textContent=new Date().getFullYear();
let tournamentRealtimeChannel = null;
function enableTournamentRealtime(){
  if(!window.sbClient || tournamentRealtimeChannel)return;
  tournamentRealtimeChannel=sbClient.channel("tournament-live-updates")
    .on("postgres_changes",{event:"*",schema:"public",table:"matches"},()=>safeRefresh())
    .on("postgres_changes",{event:"*",schema:"public",table:"tournament_registrations"},()=>safeRefresh())
    .on("postgres_changes",{event:"*",schema:"public",table:"tournaments"},()=>safeRefresh())
    .subscribe((status)=>{if(status==="CHANNEL_ERROR")console.warn("No se pudo activar Realtime para torneos. Verifica la publicación supabase_realtime.");});
}
document.addEventListener("DOMContentLoaded",async()=>{await safeRefresh();enableTournamentRealtime();});
let authRefreshTimer=null;
sbClient?.auth.onAuthStateChange((event,session)=>{
  if(authRefreshTimer)clearTimeout(authRefreshTimer);
  authRefreshTimer=setTimeout(async()=>{
    // SIGNED_OUT limpia cualquier dato de la cuenta anterior antes de pintar la interfaz.
    if(event==="SIGNED_OUT"){
      db=structuredClone(EMPTY_DB);
      document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
      document.getElementById("page-inicio")?.classList.add("active");
      document.querySelectorAll(".nav-link").forEach(a=>a.classList.toggle("active",a.dataset.page==="inicio"));
      setSidebarOpen(false);
    }
    await safeRefresh();
    if(event==="SIGNED_IN" && session?.user){
      closeModal();
      showPage("inicio");
    }
  },0);
});
