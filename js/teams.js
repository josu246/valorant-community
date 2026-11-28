let teamModeFilter="todos";
function teamCardHTML(t,i){
 const size=modeSize(t.mode),captain=db.users.find(u=>u.id===t.captain),captainName=captain?.name||"Usuario eliminado";
 const members=(t.members||[]).map(id=>db.users.find(u=>u.id===id)).filter(Boolean),full=members.length>=size;
 const initial=escapeHTML((t.name||"E").trim().charAt(0).toUpperCase());
 const slots=Array.from({length:size},(_,k)=>`<i class="${k<members.length?"on":""}" style="--k:${k}"></i>`).join("");
 const stack=members.slice(0,4).map(u=>u.avatar?`<img src="${escapeHTML(u.avatar)}" alt="">`:`<i>${escapeHTML((u.name||"U").charAt(0).toUpperCase())}</i>`).join("");
 return `<button type="button" class="tm-card ${full?"is-full":""}" style="--i:${Math.min(i,9)}" data-team-details="${escapeHTML(t.id)}" aria-label="Ver detalles del equipo ${escapeHTML(t.name)}"><span class="tm-top"><span class="tag">${escapeHTML(t.mode)}</span><span class="tm-state"><i></i>${full?"Escuadra completa":"En formación"}</span></span><span class="tm-main"><span class="tm-emblem">${initial}</span><span class="tm-title"><strong>${escapeHTML(t.name)}</strong><small>♛ Capitán: ${escapeHTML(captainName)}</small></span><span class="tm-arrow" aria-hidden="true">↗</span></span><span class="tm-slots" role="img" aria-label="${members.length} de ${size} integrantes">${slots}</span><span class="tm-foot"><span class="team-member-stack">${stack}</span><span>${members.length}/${size} integrantes</span><span class="team-view-label">VER EQUIPO →</span></span></button>`;
}
function renderTeams(){
 const el=document.getElementById("teamsList");
 if(!el)return;
 const modes=["1 vs 1","2 vs 2","3 vs 3","4 vs 4","5 vs 5"];
 const hud=document.getElementById("teamsHud");
 if(hud)setHTMLOnce("teamsHud",[["todos",db.teams.length,"Equipos"],...modes.map(m=>[m,db.teams.filter(t=>t.mode===m).length,m])].map(([k,n,l])=>`<button type="button" class="duel-hud-cell ${teamModeFilter===k?"active":""}" data-team-mode="${escapeHTML(k)}" aria-pressed="${teamModeFilter===k}"><strong>${n}</strong><span>${escapeHTML(l)}</span></button>`).join(""));
 el.className="teams-sections";
 const shown=teamModeFilter==="todos"?modes:modes.filter(m=>m===teamModeFilter);
 setHTMLOnce("teamsList",shown.map(mode=>{
   const teams=db.teams.filter(t=>t.mode===mode);
   return `<section class="team-mode-section"><header class="team-mode-heading"><div><span class="eyebrow">CATEGORÍA COMPETITIVA</span><h2>${escapeHTML(mode)}</h2></div><span class="team-mode-count">${teams.length} EQUIPO${teams.length===1?"":"S"}</span></header><div class="team-mode-grid">${teams.map(teamCardHTML).join("")||`<div class="team-mode-empty">Todavía no hay equipos en esta modalidad.</div>`}</div></section>`;
 }).join(""));
}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-team-mode]");
 if(!b)return;
 teamModeFilter=(teamModeFilter===b.dataset.teamMode&&teamModeFilter!=="todos")?"todos":b.dataset.teamMode;
 renderTeams();
});

function openTeamDetails(teamId){
 const team=db.teams.find(t=>t.id===teamId);
 if(!team){toast("No se encontró este equipo.");return;}
 const size=modeSize(team.mode),captain=db.users.find(u=>u.id===team.captain);
 const members=(team.members||[]).map(id=>db.users.find(u=>u.id===id)).filter(Boolean).sort((x,y)=>(y.id===team.captain)-(x.id===team.captain));
 const full=members.length>=size,initial=escapeHTML((team.name||"E").trim().charAt(0).toUpperCase());
 const createdDate=team.created_at?new Date(team.created_at):null,validDate=createdDate&&!isNaN(createdDate);
 const created=validDate?createdDate.toLocaleDateString("es-PE",{day:"2-digit",month:"long",year:"numeric"}):"—";
 const days=validDate?Math.max(0,Math.floor((Date.now()-createdDate)/864e5)):null;
 const age=days===null?"":days===0?"Creado hoy":`Hace ${days} día${days===1?"":"s"}`;
 const games=db.matches.filter(m=>(m.a===team.name||m.b===team.name)&&m.a!=="DESCANSA"&&m.b!=="DESCANSA");
 const done=games.filter(m=>m.status==="Finalizado"),wins=done.filter(m=>m.winner===team.name).length,losses=done.length-wins,rate=done.length?Math.round(wins/done.length*100):0;
 const regs=db.registrations.filter(r=>r.type==="team"&&r.participantId===team.id&&r.status!=="Retirada"&&r.status!=="Rechazada");
 const tournaments=regs.map(r=>db.tournaments.find(t=>t.id===r.tournamentId)).filter(Boolean);
 const points=members.reduce((n,u)=>n+(u.points||0),0);
 const slots=Array.from({length:size},(_,k)=>`<i class="${k<members.length?"on":""}"></i>`).join("");
 const memberRows=members.map((u,i)=>{
   const photo=u.avatar?`<img src="${escapeHTML(u.avatar)}" alt="">`:`<span>${escapeHTML((u.name||"U").trim().charAt(0).toUpperCase())}</span>`;
   const played=u.matchesPlayed||0,wr=played?Math.round((u.wins||0)/played*100):0,cap=u.id===team.captain;
   const chips=[u.favoriteAgent?`◈ ${escapeHTML(u.favoriteAgent)}`:"",u.location?`⌖ ${escapeHTML(u.location)}`:""].filter(Boolean).map(c=>`<em>${c}</em>`).join("");
   return `<div class="td-member ${cap?"is-captain":""}" style="--i:${i}"><div class="team-detail-avatar">${photo}</div><div class="td-member-info"><b>${escapeHTML(u.name||"Jugador")}</b><small>${escapeHTML(u.riot||"Riot ID no registrado")}</small>${chips?`<div class="td-chips">${chips}</div>`:""}${u.bio?`<p>${escapeHTML(u.bio)}</p>`:""}</div><div class="td-member-stats"><span><b>${u.wins||0}-${u.losses||0}</b>V-D</span><span><b>${wr}%</b>WR</span><span><b>${u.points||0}</b>PTS</span></div>${cap?'<span class="team-captain-tag">♛ CAPITÁN</span>':`<span class="team-member-number">#${i+1}</span>`}</div>`;
 }).join("");
 const tourRows=tournaments.slice(0,4).map(t=>`<div class="td-row"><span class="td-row-main"><b>${escapeHTML(t.name)}</b><small>${escapeHTML(t.mode)} · ${escapeHTML(t.date||"Fecha por definir")}</small></span><span class="td-pill td-${t.status==="Finalizado"?"done":t.status==="En curso"?"live":"open"}">${escapeHTML(t.status)}</span></div>`).join("")+(tournaments.length>4?`<p class="td-more">+${tournaments.length-4} torneo(s) más</p>`:"");
 const matchRows=games.slice(0,5).map(m=>{
   const isA=m.a===team.name,opp=isA?m.b:m.a,mine=isA?m.scoreA:m.scoreB,theirs=isA?m.scoreB:m.scoreA,fin=m.status==="Finalizado",win=fin&&m.winner===team.name;
   const t=db.tournaments.find(x=>x.id===m.tournamentId),score=(mine!=null||theirs!=null)?`${mine??0} - ${theirs??0}`:"VS";
   return `<div class="td-row td-match ${fin?(win?"is-win":"is-loss"):""}"><span class="td-result">${fin?(win?"V":"D"):m.status==="En disputa"?"●":"–"}</span><span class="td-row-main"><b>vs ${escapeHTML(opp)}</b><small>${escapeHTML(t?.name||"Duelo de la comunidad")}</small></span><span class="td-score">${escapeHTML(score)}</span></div>`;
 }).join("");
 openModal(`<div class="team-detail-modal"><span class="eyebrow">INFORMACIÓN DE LA ESCUADRA</span>
 <div class="td-hero ${full?"is-full":""}"><div class="td-emblem"><b>${initial}</b></div><div class="td-hero-copy"><h2 id="modalTitle">${escapeHTML(team.name)}</h2><div class="td-badges"><span class="td-pill td-open">${escapeHTML(team.mode)}</span><span class="td-pill ${full?"td-done":"td-live"}">${full?"ESCUADRA COMPLETA":"EN FORMACIÓN"}</span>${age?`<span class="td-age">${escapeHTML(age)}</span>`:""}</div></div></div>
 <div class="td-info"><div><small>CAPITÁN</small><b>♛ ${escapeHTML(captain?.name||"Usuario eliminado")}</b></div><div><small>FECHA DE CREACIÓN</small><b>${escapeHTML(created)}</b></div><div><small>INTEGRANTES</small><b>${members.length} / ${size}</b><span class="td-slots">${slots}</span></div></div>
 <h3 class="td-title">RENDIMIENTO</h3>
 <div class="td-perf"><div><strong>${done.length}</strong><small>PARTIDAS</small></div><div class="is-win"><strong>${wins}</strong><small>VICTORIAS</small></div><div class="is-loss"><strong>${losses}</strong><small>DERROTAS</small></div><div><strong>${tournaments.length}</strong><small>TORNEOS</small></div><div><strong>${points}</strong><small>PUNTOS PLANTEL</small></div></div>
 <div class="td-rate"><div class="td-rate-head"><span>EFECTIVIDAD DEL EQUIPO</span><b>${done.length?rate+"%":"Sin partidas"}</b></div><div class="td-rate-bar"><i style="--pct:${rate}"></i></div></div>
 <h3 class="td-title">PLANTILLA DEL EQUIPO</h3><div class="td-members">${memberRows||'<p class="empty-state">Este equipo todavía no tiene integrantes.</p>'}</div>
 <div class="td-cols"><div><h3 class="td-title">TORNEOS</h3><div class="td-list">${tourRows||'<p class="td-empty">Aún no está inscrito en ningún torneo.</p>'}</div></div><div><h3 class="td-title">ÚLTIMOS DUELOS</h3><div class="td-list">${matchRows||'<p class="td-empty">Todavía no tiene enfrentamientos.</p>'}</div></div></div>
 <button type="button" class="btn btn-outline team-detail-close" id="teamDetailClose">CERRAR</button></div>`);
 document.getElementById("teamDetailClose")?.addEventListener("click",closeModal);
}

document.getElementById("teamsList")?.addEventListener("click",e=>{
 const card=e.target.closest("[data-team-details]");
 if(card)openTeamDetails(card.dataset.teamDetails);
});

document.getElementById("createTeamButton").addEventListener("click",()=>{
 if(!requireLogin())return;const user=currentUser();const playerOptions=db.users.filter(u=>u.id!==user.id&&u.role!=="admin").map(u=>`<option value="${u.id}">${escapeHTML(u.name)}${u.riot?" · "+escapeHTML(u.riot):""}</option>`).join("");
 openModal(`<span class="eyebrow">CREA TU ESCUADRA</span><h2>NUEVO EQUIPO</h2><form class="form-stack" id="teamForm"><label>Nombre del equipo<input class="form-control" name="name" required maxlength="32"></label><label>Modalidad<select class="form-control" name="mode"><option>1 vs 1</option><option>2 vs 2</option><option>3 vs 3</option><option>4 vs 4</option><option>5 vs 5</option></select></label><label>Integrantes (mantén Ctrl para seleccionar varios)<select class="form-control" name="members" multiple size="5">${playerOptions}</select></label><p class="form-note">Tú serás el capitán. El equipo debe tener la cantidad exacta de jugadores de su modalidad.</p><button class="btn btn-primary">CREAR EQUIPO</button></form>`);
 document.getElementById("teamForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,name=f.elements.name.value.trim(),mode=f.elements.mode.value,selected=[...f.elements.members.selectedOptions].map(o=>o.value),members=[...new Set([user.id,...selected])];if(members.length!==modeSize(mode)){toast(`Para ${mode} debes registrar exactamente ${modeSize(mode)} integrantes contando al capitán.`);return;}if(db.teams.some(t=>t.name.toLowerCase()===name.toLowerCase())){toast("Ya existe un equipo con ese nombre.");return;}
  try{const {data:team,error}=await sbClient.from("teams").insert({name,mode,captain_id:user.id}).select().single();if(error)throw error;const {error:memberError}=await sbClient.from("team_members").insert(members.map(user_id=>({team_id:team.id,user_id})));if(memberError){await sbClient.from("teams").delete().eq("id",team.id);throw memberError;}closeModal();await safeRefresh();toast("Equipo creado correctamente.");}catch(err){console.error(err);toast(err.message||"No se pudo crear el equipo.");}
 });
});
