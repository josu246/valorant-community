function renderRankings() {
  const players = [...db.users].filter(u => u.role !== "admin");
  const sorted = players.sort((a,b) => (b.points||0)-(a.points||0) || (b.wins||0)-(a.wins||0) || (b.winRate||0)-(a.winRate||0) || a.name.localeCompare(b.name));
  const totalMatches = players.reduce((n,u)=>n+(u.matchesPlayed||0),0);
  const totalWins = players.reduce((n,u)=>n+(u.wins||0),0);
  const leader = sorted[0];
  const stats = document.getElementById("rankingStats");
  if(stats) stats.innerHTML = `<article class="rank-stat"><span>JUGADORES</span><strong>${players.length}</strong></article><article class="rank-stat"><span>PARTIDAS JUGADAS</span><strong>${totalMatches}</strong></article><article class="rank-stat"><span>VICTORIAS REGISTRADAS</span><strong>${totalWins}</strong></article><article class="rank-stat rank-stat-leader"><span>LÍDER ACTUAL</span><strong>${leader?escapeHTML(leader.name):"—"}</strong><small>${leader?`${leader.points||0} PTS`:"Sin resultados"}</small></article>`;
  const body = document.getElementById("rankingBody");
  if(!body) return;
  body.innerHTML = sorted.map((u,i) => {
    const played=u.matchesPlayed||0, wins=u.wins||0, losses=u.losses||0, pct=played?Math.round(wins/played*100):0;
    const streak=u.currentStreak||0, streakLabel=streak>0?`<span class="streak-win">${streak}V</span>`:streak<0?`<span class="streak-loss">${Math.abs(streak)}D</span>`:'—';
    const avatar=u.avatar?`<img src="${escapeHTML(u.avatar)}" alt="">`:`<span>${escapeHTML((u.name||"?").slice(0,1).toUpperCase())}</span>`;
    return `<tr class="ranking-row"><td><span class="rank-position ${i<3?`rank-top-${i+1}`:''}">${String(i+1).padStart(2,"0")}</span></td><td><div class="rank-player">${avatar}<span><b>${escapeHTML(u.name)}</b><small>${escapeHTML(u.riot||"Jugador")}</small></span></div></td><td><strong class="rank-points">${u.points||0}</strong></td><td>${wins}</td><td>${losses}</td><td>${played}</td><td><span class="winrate"><i><b style="width:${pct}%"></b></i>${pct}%</span></td><td>${u.tournamentsPlayed||0}</td><td>${u.tournamentsWon||0}</td><td>${streakLabel}</td></tr>`;
  }).join("") || '<tr><td colspan="10" class="empty-state">Aún no hay jugadores registrados.</td></tr>';
  const note=document.getElementById("rankingNotice");
  if(note) note.textContent=totalMatches?"Clasificación calculada automáticamente a partir de resultados finalizados.":"Todavía no hay resultados finalizados. Las estadísticas aparecerán cuando se completen los primeros enfrentamientos.";
}
let playersSort = "points", playersQuery = "";
function renderPlayers() {
  const list = document.getElementById("playersList");
  if (!list) return;
  const all = db.users.filter(u => u.role !== "admin");
  const pctOf = u => u.matchesPlayed ? Math.round((u.wins || 0) / u.matchesPlayed * 100) : 0;
  const byPoints = [...all].sort((a,b) => (b.points||0)-(a.points||0) || (b.wins||0)-(a.wins||0) || a.name.localeCompare(b.name));
  const rankOf = Object.fromEntries(byPoints.map((u,i) => [u.id, i+1]));
  const stats = document.getElementById("playersStats");
  if (stats) {
    const totalWins = all.reduce((n,u)=>n+(u.wins||0),0);
    const totalMatches = all.reduce((n,u)=>n+(u.matchesPlayed||0),0);
    const top = byPoints[0];
    stats.innerHTML = [["JUGADORES",all.length],["VICTORIAS",totalWins],["PARTIDAS",totalMatches]]
      .map(x=>`<div class="pl-stat"><span>${x[0]}</span><strong data-count="${x[1]}">${x[1]}</strong></div>`).join("")
      + `<div class="pl-stat pl-stat-lead"><span>TOP ACTUAL</span><strong class="pl-stat-text">${top && (top.points||0) ? escapeHTML(top.name) : "—"}</strong></div>`;
  }
  const q = playersQuery.trim().toLowerCase();
  let shown = all.filter(u => !q || [u.name,u.riot,u.favoriteAgent,u.location].some(v => (v||"").toLowerCase().includes(q)));
  const sorters = {
    points: (a,b)=>rankOf[a.id]-rankOf[b.id],
    wins: (a,b)=>(b.wins||0)-(a.wins||0) || rankOf[a.id]-rankOf[b.id],
    winrate: (a,b)=>pctOf(b)-pctOf(a) || (b.matchesPlayed||0)-(a.matchesPlayed||0) || rankOf[a.id]-rankOf[b.id],
    name: (a,b)=>a.name.localeCompare(b.name)
  };
  shown.sort(sorters[playersSort] || sorters.points);
  list.innerHTML = shown.map((u,i) => {
    const rank = rankOf[u.id], pct = pctOf(u), played = u.matchesPlayed || 0;
    const tier = rank<=3 && (u.points||0)>0 ? `pl-top pl-top-${rank}` : "";
    const avatar = u.avatar ? `<img src="${escapeHTML(u.avatar)}" alt="Avatar de ${escapeHTML(u.name)}" loading="lazy">` : `<span>${escapeHTML((u.name||"?").slice(0,1).toUpperCase())}</span>`;
    const online = `<span class="pl-agent">${escapeHTML(u.favoriteAgent || "Agente libre")}</span>`;
    return `<article class="pl-card ${tier}" style="--i:${i};--pct:${pct}" role="button" tabindex="0" aria-label="Ver perfil de ${escapeHTML(u.name)}" onclick="openPublicProfile('${u.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openPublicProfile('${u.id}')}">
      <i class="pl-scan" aria-hidden="true"></i>
      <span class="pl-rank">#${String(rank).padStart(2,"0")}</span>
      <div class="pl-head">
        <div class="pl-avatar"><em class="pl-ring" aria-hidden="true"></em><div class="pl-avatar-in">${avatar}</div></div>
        <div class="pl-id"><h3>${escapeHTML(u.name)}</h3><small>${escapeHTML(u.riot || "Riot ID no registrado")}</small>${online}</div>
      </div>
      <div class="pl-meter"><div class="pl-meter-top"><span>EFECTIVIDAD</span><b>${pct}%</b></div><div class="pl-bar"><i></i></div></div>
      <div class="pl-nums">
        <div><strong>${u.points||0}</strong><small>PTS</small></div>
        <div><strong>${u.wins||0}</strong><small>VICT.</small></div>
        <div><strong>${u.losses||0}</strong><small>DERR.</small></div>
        <div><strong>${played}</strong><small>PART.</small></div>
      </div>
      <span class="pl-cta">VER PERFIL <b>↗</b></span>
    </article>`;
  }).join("") || `<p class="empty-state pl-empty">${all.length ? "Ningún jugador coincide con tu búsqueda." : "Todavía no hay jugadores registrados."}</p>`;
}
document.addEventListener("input", e => { if (e.target.id === "playersSearch") { playersQuery = e.target.value; renderPlayers(); } });
document.addEventListener("click", e => {
  const b = e.target.closest("#playersSort button");
  if (!b) return;
  playersSort = b.dataset.sort;
  document.querySelectorAll("#playersSort button").forEach(x => x.classList.toggle("active", x === b));
  renderPlayers();
});
// Efecto de luz que sigue al cursor sobre cada tarjeta
document.addEventListener("pointermove", e => {
  const c = e.target.closest && e.target.closest(".pl-card");
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty("--mx", (e.clientX - r.left) + "px");
  c.style.setProperty("--my", (e.clientY - r.top) + "px");
});
