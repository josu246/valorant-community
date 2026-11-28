let activeTournamentTrackingId = null;
function refreshOpenTournamentTracking(){const host=document.getElementById("modalContent");if(activeTournamentTrackingId&&host?.dataset.tournamentId&&!document.getElementById("modalBackdrop")?.classList.contains("hidden"))openTournamentDetails(activeTournamentTrackingId);}
function tournamentRegistrationCount(t){return db.registrations.filter(r=>r.tournamentId===t.id&&r.status!=="Retirada"&&r.status!=="Rechazada").length;}
function setHTMLOnce(id,html){const el=document.getElementById(id);if(!el||el._html===html)return;el._html=html;el.innerHTML=html;}
function tournamentKind(t){return t.status==="Finalizado"?"done":t.status==="En curso"?"live":t.status==="Cancelado"?"cancelled":"open";}
function tournamentCard(t,i=0){const count=tournamentRegistrationCount(t),cap=Number(t.capacity)||0,full=cap>0&&count>=cap,pct=cap?Math.min(100,Math.round(count/cap*100)):0,kind=tournamentKind(t),label=t.status==="Abierto"?"Inscripción abierta":(t.status||"Por definir");return `<article class="tournament-card tc-${kind}" style="--i:${Math.min(i,9)};--pct:${pct}"><div class="card-top"><span class="tag">${escapeHTML(t.mode)}</span><span class="status tc-status ${t.status==="Finalizado"?"closed":""}"><i></i>${escapeHTML(label)}</span></div><h3>${escapeHTML(t.name)}</h3><p class="card-description">${escapeHTML(t.description)}</p><div class="tc-fill"><div class="tc-fill-head"><span>${full?"CUPOS LLENOS":"CUPOS OCUPADOS"}</span><b>${count}<small>/${cap}</small></b></div><div class="tc-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${cap}" aria-valuenow="${count}"><i></i></div></div><div class="card-meta"><span>▣ ${escapeHTML(t.date||"Por definir")}</span><span>♛ ${escapeHTML(t.prize||"Sin premio")}</span></div><div class="card-actions"><button class="btn btn-outline" data-detail-tournament="${t.id}">DETALLES E INSCRITOS</button>${t.status==="Abierto"?`<button class="btn btn-primary" data-join-tournament="${t.id}" ${full?"disabled":""}>${full?"COMPLETO":"INSCRIBIRME"}</button>`:""}</div></article>`;}
function tournamentHud(all,current){const n=k=>all.filter(t=>t.status===k).length;const cells=[["",all.length,"Torneos"],["Abierto",n("Abierto"),"Inscripción abierta"],["En curso",n("En curso"),"En curso"],["Finalizado",n("Finalizado"),"Finalizados"]];return cells.map(([k,c,l])=>`<button type="button" class="duel-hud-cell ${current===k?"active":""} ${k==="En curso"&&c?"has-live":""}" data-tournament-status="${k}" aria-pressed="${current===k}"><strong>${c}</strong><span>${l}</span></button>`).join("");}
function renderTournamentCards(){const search=(document.getElementById("tournamentSearch")?.value||"").toLowerCase(),mode=document.getElementById("modeFilter")?.value||"",status=document.getElementById("statusFilter")?.value||"";const list=db.tournaments.filter(t=>((t.name||"").toLowerCase().includes(search)||(t.description||"").toLowerCase().includes(search))&&(!mode||t.mode===mode)&&(!status||t.status===status));setHTMLOnce("tournamentHud",tournamentHud(db.tournaments,status));setHTMLOnce("tournamentList",list.map(tournamentCard).join(""));document.getElementById("tournamentEmpty").classList.toggle("hidden",list.length>0);}
["tournamentSearch","modeFilter","statusFilter"].forEach(id=>document.getElementById(id).addEventListener("input",renderTournamentCards));
document.addEventListener("click",e=>{const b=e.target.closest("[data-tournament-status]");if(!b)return;const sel=document.getElementById("statusFilter"),v=b.dataset.tournamentStatus;sel.value=(sel.value===v&&v!=="")?"":v;renderTournamentCards();});

function tournamentParticipantName(reg){
 const team=reg.type==="team"?db.teams.find(x=>x.id===reg.participantId):null;
 const player=reg.type==="player"?db.users.find(x=>x.id===reg.participantId):null;
 return team?.name||player?.name||"Participante no disponible";
}
function tournamentMatches(id){return db.matches.filter(m=>m.tournamentId===id).sort((a,b)=>a.roundNumber-b.roundNumber||String(a.createdAt||"").localeCompare(String(b.createdAt||"")));}
function renderTournamentBracket(t){
 const matches=tournamentMatches(t.id);
 if(!matches.length) return `<div class="tournament-empty-state"><span class="empty-icon">✦</span><strong>EL ESCENARIO ESTÁ LISTO</strong><p>El cuadro de competición todavía no está disponible. El organizador lo publicará cuando comiencen los enfrentamientos.</p></div>`;
 const rounds=[...new Set(matches.map(m=>m.roundNumber))].sort((a,b)=>a-b);
 const roundLabel=(round)=>round===1?'RONDA DE CLASIFICACIÓN':round===rounds.at(-1)&&rounds.length>1?'GRAN FINAL':rounds.length===2?'SEMIFINALES':`RONDA ${round}`;
 return `<div class="tournament-stagebar"><div><span class="stage-kicker">CAMINO AL TÍTULO</span><strong>${rounds.length} ${rounds.length===1?'RONDA':'RONDA(S)'}</strong></div><div class="stage-legend"><span><i class="legend-dot live"></i> EN JUEGO</span><span><i class="legend-dot done"></i> FINALIZADO</span></div></div><div class="bracket-wrap tournament-bracket">${rounds.map((round,index)=>`<section class="bracket-round tournament-round"><div class="round-heading"><span class="round-index">0${index+1}</span><div><h4>${roundLabel(round)}</h4><small>${matches.filter(m=>m.roundNumber===round).length} ENFRENTAMIENTO(S)</small></div></div>${matches.filter(m=>m.roundNumber===round).map((m,mi)=>{const done=m.status==='Finalizado',live=m.status==='En disputa',aWin=done&&m.winner===m.a,bWin=done&&m.winner===m.b,bye=m.b==='DESCANSA';return `<article class="bracket-match tournament-match ${done?'is-complete':''} ${live?'is-live':''}"><div class="match-card-top"><span class="match-number">PARTIDO ${String(mi+1).padStart(2,'0')}</span><span class="match-state ${done?'state-done':live?'state-live':'state-pending'}"><i></i>${escapeHTML(m.status||'Programado')}</span></div><div class="bracket-team tournament-team ${aWin?'winner':''}"><span class="team-mark">${escapeHTML(String(m.a||'?').slice(0,1).toUpperCase())}</span><span class="team-name">${escapeHTML(m.a)}</span><b>${m.scoreA??'—'}</b></div><div class="match-divider"><span>${bye?'PASE DIRECTO':'VS'}</span></div><div class="bracket-team tournament-team ${bWin?'winner':''}"><span class="team-mark">${escapeHTML(String(m.b||'?').slice(0,1).toUpperCase())}</span><span class="team-name">${escapeHTML(m.b)}</span><b>${m.scoreB??'—'}</b></div><footer><span>${done?(m.winner?`GANADOR: ${escapeHTML(m.winner)}`:'FINALIZADO'):live?'PARTIDA EN CURSO':'POR DISPUTAR'}</span>${m.scheduledAt?`<time>${escapeHTML(new Date(m.scheduledAt).toLocaleString())}</time>`:''}</footer>${isAdmin()&&!bye?`<button class="btn btn-outline btn-small bracket-edit" data-edit-match="${m.id}">✎ ${done?'MODIFICAR RESULTADO':'GESTIONAR PARTIDA'}</button>`:''}</article>`;}).join('')}</section>`).join('')}</div>`;
}
function openTournamentDetails(id){
 const t=db.tournaments.find(x=>x.id===id);if(!t)return;
 const registrations=db.registrations.filter(r=>r.tournamentId===t.id&&r.status!=="Retirada"&&r.status!=="Rechazada");
 const rows=registrations.map((r,i)=>`<div class="registration-row"><div><b>${i+1}. ${escapeHTML(tournamentParticipantName(r))}</b><small>${r.type==="team"?"Equipo":"Jugador"}</small></div><span class="status">${escapeHTML(r.status||"Confirmada")}</span></div>`).join("");
 activeTournamentTrackingId=t.id;
 const matches=tournamentMatches(t.id),currentRound=matches.length?Math.max(...matches.map(m=>m.roundNumber)):0,roundMatches=matches.filter(m=>m.roundNumber===currentRound),canAdvance=isAdmin()&&roundMatches.length>0&&roundMatches.every(m=>m.status==="Finalizado"&&m.winner);
 openModal(`<div class="tournament-detail-hero"><div class="tournament-hero-glow"></div><div class="tournament-hero-top"><span class="tournament-kicker">VCT COMMUNITY · COMPETITIVE SERIES</span><span class="tournament-status-pill">${escapeHTML(t.status)}</span></div><span class="tournament-mode">${escapeHTML(t.mode)}</span><h2>${escapeHTML(t.name)}</h2><p>${escapeHTML(t.description||"La competencia comienza aquí. Sigue cada enfrentamiento hasta conocer al campeón.")}</p><div class="tournament-hero-meta"><span><b>${registrations.length}<small>/${t.capacity}</small></b><small>PARTICIPANTES</small></span><span><b>${escapeHTML(t.date||"TBD")}</b><small>FECHA</small></span><span><b>${escapeHTML(t.prize||"—")}</b><small>PREMIO</small></span></div><div class="hero-bottom-line"></div></div><div class="tracking-heading"><div><span class="eyebrow">SEGUIMIENTO EN VIVO</span><h3 class="subheading">CAMINO AL CAMPEONATO</h3></div><span class="live-indicator"><i></i> ACTUALIZACIÓN EN TIEMPO REAL</span></div><div id="tournamentBracket">${renderTournamentBracket(t)}</div><div class="participants-heading"><div><span class="eyebrow">ROSTER OFICIAL</span><h3 class="subheading">PARTICIPANTES INSCRITOS</h3></div><span class="participants-count">${registrations.length} / ${t.capacity}</span></div><div class="registration-list tournament-registration-list">${rows||'<p class="empty-state">Todavía no hay jugadores o equipos inscritos.</p>'}</div>${isAdmin()?`<div class="tracking-admin-actions tournament-admin-actions">${!matches.length?'<button class="btn btn-primary" id="generateTournamentBracket">✦ GENERAR CUADRO</button>':''}${canAdvance?'<button class="btn btn-primary" id="advanceTournamentRound">AVANZAR DE RONDA →</button>':''}<button class="btn btn-outline" id="editTournamentFromTracking">EDITAR TORNEO</button></div>`:''}`);
 document.getElementById("modalContent").dataset.tournamentId=t.id;
 document.querySelectorAll('[data-edit-match]').forEach(btn=>btn.addEventListener('click',()=>openMatchEditor(btn.dataset.editMatch)));
 document.getElementById('generateTournamentBracket')?.addEventListener('click',()=>generateTournamentBracket(t.id));
 document.getElementById('advanceTournamentRound')?.addEventListener('click',()=>advanceTournamentRound(t.id));
 document.getElementById('editTournamentFromTracking')?.addEventListener('click',()=>{closeModal();openTournamentForm(t);});
}
function matchParticipantIds(reg, side){
 const fields={};
 if(reg?.type==='player') fields[`participant_${side}_player_id`]=reg.participantId;
 if(reg?.type==='team') fields[`participant_${side}_team_id`]=reg.participantId;
 return fields;
}
function winnerParticipantIds(match, side){
 const fields={};
 const winningSide=match.winner===match.a?'a':match.winner===match.b?'b':null;
 if(!winningSide)return fields;
 const playerId=match[`participant_${winningSide}_player_id`],teamId=match[`participant_${winningSide}_team_id`];
 if(playerId) fields[`participant_${side}_player_id`]=playerId;
 if(teamId) fields[`participant_${side}_team_id`]=teamId;
 return fields;
}
async function generateTournamentBracket(tournamentId){
 if(!isAdmin())return;
 const t=db.tournaments.find(x=>x.id===tournamentId),entries=db.registrations.filter(r=>r.tournamentId===tournamentId&&r.status!=="Retirada"&&r.status!=="Rechazada");
 if(!t||entries.length<2){toast('Se necesitan al menos dos participantes confirmados.');return;}
 const rows=[];for(let i=0;i<entries.length;i+=2){const first=entries[i],second=entries[i+1],a=tournamentParticipantName(first),b=second?tournamentParticipantName(second):'DESCANSA';rows.push({tournament_id:tournamentId,round_number:1,participant_a:a,participant_b:b,...matchParticipantIds(first,'a'),...(second?matchParticipantIds(second,'b'):{}),score_a:second?null:1,score_b:second?null:0,winner:second?null:a,status:second?'Programado':'Finalizado'});}
 const {error}=await sbClient.from('matches').insert(rows);if(error){toast(error.message);return;}
 await sbClient.from('tournaments').update({status:'En curso'}).eq('id',tournamentId);
 await safeRefresh();openTournamentDetails(tournamentId);toast('Cuadro del torneo publicado.');
}
function openMatchEditor(matchId){
 if(!isAdmin())return;const m=db.matches.find(x=>x.id===matchId);if(!m)return;
 activeTournamentTrackingId=m.tournamentId;
 openModal(`<span class="eyebrow">PANEL DE ORGANIZACIÓN · RONDA ${m.roundNumber}</span><h2>ACTUALIZAR RESULTADO</h2><form class="form-stack" id="matchResultForm"><label>${escapeHTML(m.a)}<input class="form-control" type="number" min="0" name="scoreA" required value="${m.scoreA??0}"></label><label>${escapeHTML(m.b)}<input class="form-control" type="number" min="0" name="scoreB" required value="${m.scoreB??0}"></label><label>Estado<select class="form-control" name="status"><option ${m.status==='Programado'?'selected':''}>Programado</option><option ${m.status==='En disputa'?'selected':''}>En disputa</option><option ${m.status==='Finalizado'?'selected':''}>Finalizado</option></select></label><label>Fecha y hora<input class="form-control" type="datetime-local" name="scheduledAt" value="${m.scheduledAt?new Date(m.scheduledAt).toISOString().slice(0,16):''}"></label><p class="form-note">Al marcar el enfrentamiento como finalizado, el ganador se calcula automáticamente. En caso de empate, no se asignará ganador.</p><button class="btn btn-primary">GUARDAR RESULTADO</button></form>`);
 document.getElementById('matchResultForm').addEventListener('submit',async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget)),a=Number(d.scoreA),b=Number(d.scoreB);if(d.status==='Finalizado'&&a===b){toast('Un enfrentamiento finalizado no puede quedar empatado.');return;}const payload={score_a:a,score_b:b,status:d.status,winner:d.status==='Finalizado'?(a>b?m.a:m.b):null,scheduled_at:d.scheduledAt?new Date(d.scheduledAt).toISOString():null};const {error}=await sbClient.from('matches').update(payload).eq('id',m.id);if(error){toast(error.message);return;}await safeRefresh();openTournamentDetails(m.tournamentId);toast('Resultado actualizado y publicado.');});
}
async function advanceTournamentRound(tournamentId){
 if(!isAdmin())return;const matches=tournamentMatches(tournamentId),round=Math.max(...matches.map(m=>m.roundNumber)),current=matches.filter(m=>m.roundNumber===round);
 if(!current.length||current.some(m=>m.status!=='Finalizado'||!m.winner)){toast('Todos los enfrentamientos de esta ronda deben estar finalizados.');return;}
 if(current.length===1){await sbClient.from('tournaments').update({status:'Finalizado'}).eq('id',tournamentId);await safeRefresh();openTournamentDetails(tournamentId);toast(`¡Torneo finalizado! Campeón: ${current[0].winner}`);return;}
 const rows=[];for(let i=0;i<current.length;i+=2){const winnerA=current[i],winnerB=current[i+1],a=winnerA.winner,b=winnerB?.winner||'DESCANSA';rows.push({tournament_id:tournamentId,round_number:round+1,participant_a:a,participant_b:b,...winnerParticipantIds(winnerA,'a'),...(winnerB?winnerParticipantIds(winnerB,'b'):{}),score_a:winnerB?null:1,score_b:winnerB?null:0,winner:winnerB?null:a,status:winnerB?'Programado':'Finalizado'});}
 const {error}=await sbClient.from('matches').insert(rows);if(error){toast(error.message);return;}await safeRefresh();openTournamentDetails(tournamentId);toast('Siguiente ronda generada.');
}
document.getElementById("createTournamentButton").addEventListener("click",()=>{if(!isAdmin()){toast("Solo administración puede crear torneos.");return;}openTournamentForm();});
function openTournamentForm(t=null){const editing=!!t;openModal(`<span class="eyebrow">PANEL DE ORGANIZACIÓN</span><h2>${editing?"EDITAR TORNEO":"CREAR TORNEO"}</h2><form class="form-stack" id="tournamentForm"><label>Nombre<input class="form-control" name="name" required maxlength="80" value="${escapeHTML(t?.name||"")}"></label><label>Descripción<textarea class="form-control" name="description" rows="3" required>${escapeHTML(t?.description||"")}</textarea></label><label>Modalidad<select class="form-control" name="mode">${["1 vs 1","2 vs 2","3 vs 3","4 vs 4","5 vs 5"].map(m=>`<option ${t?.mode===m?"selected":""}>${m}</option>`).join("")}</select></label><label>Capacidad de jugadores/equipos<input class="form-control" type="number" name="capacity" min="2" max="256" value="${t?.capacity||16}" required></label><label>Fecha de inicio<input class="form-control" type="date" name="date" value="${t?.date||""}" required></label><label>Estado<select class="form-control" name="status">${["Abierto","En curso","Finalizado","Cancelado"].map(s=>`<option ${t?.status===s?"selected":""}>${s}</option>`).join("")}</select></label><label>Premio o reconocimiento<input class="form-control" name="prize" value="${escapeHTML(t?.prize||"")}" placeholder="Reconocimiento comunitario"></label><button class="btn btn-primary">${editing?"GUARDAR CAMBIOS":"PUBLICAR TORNEO"}</button></form>`);
 document.getElementById("tournamentForm").addEventListener("submit",async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget)),payload={name:d.name.trim(),description:d.description.trim(),mode:d.mode,capacity:Number(d.capacity),start_date:d.date||null,status:d.status,prize:d.prize.trim()||null};try{const result=editing?await sbClient.from("tournaments").update(payload).eq("id",t.id):await sbClient.from("tournaments").insert({...payload,created_by:currentUser().id});if(result.error)throw result.error;closeModal();await safeRefresh();toast(editing?"Torneo actualizado.":"Torneo publicado.");}catch(err){toast(err.message||"No se pudo guardar el torneo.");}});
}


// Inscripción de jugadores (1 vs 1) o equipos (2 vs 2 en adelante).
// Los administradores también pueden participar como jugadores/capitanes.
async function enrollInTournament(tournamentId){
 if(!requireLogin()) return;
 const user=currentUser();
 const t=db.tournaments.find(x=>x.id===tournamentId);
 if(!t){toast("No se encontró el torneo.");return;}
 if(t.status!=="Abierto"){toast("Las inscripciones de este torneo están cerradas.");return;}
 const active=db.registrations.filter(r=>r.tournamentId===tournamentId&&r.status!=="Retirada"&&r.status!=="Rechazada");
 if(active.length>=Number(t.capacity)){toast("El torneo ya alcanzó su capacidad máxima.");return;}

 const teamMode=modeSize(t.mode)>1;
 let participantId=user.id, participantType="player";
 if(teamMode){
   const required=modeSize(t.mode);
   const owned=db.teams.filter(team=>team.captain===user.id && team.mode===t.mode && (team.members||[]).length===required);
   if(!owned.length){
     toast(`Para inscribirte en ${t.mode}, necesitas ser capitán de un equipo con exactamente ${required} integrantes.`);
     return;
   }
   const available=owned.filter(team=>!active.some(r=>r.type==="team"&&r.participantId===team.id));
   if(!available.length){toast("Tus equipos compatibles ya están inscritos en este torneo.");return;}
   if(available.length===1){
     participantId=available[0].id;
   }else{
     openModal(`<span class="eyebrow">INSCRIPCIÓN AL TORNEO</span><h2>ELIGE TU EQUIPO</h2><form class="form-stack" id="chooseTournamentTeam"><label>Equipo<select class="form-control" name="teamId" required>${available.map(team=>`<option value="${team.id}">${escapeHTML(team.name)}</option>`).join("")}</select></label><button class="btn btn-primary">CONFIRMAR INSCRIPCIÓN</button></form>`);
     document.getElementById("chooseTournamentTeam").addEventListener("submit",async e=>{
       e.preventDefault();
       const chosen=e.currentTarget.elements.teamId.value;
       await submitTournamentRegistration(tournamentId,{tournament_id:tournamentId,team_id:chosen});
     });
     return;
   }
   participantType="team";
 }else{
   const already=active.some(r=>r.type==="player"&&r.participantId===user.id);
   if(already){toast("Ya estás inscrito en este torneo.");return;}
 }
 await submitTournamentRegistration(tournamentId,participantType==="team"?{tournament_id:tournamentId,team_id:participantId}:{tournament_id:tournamentId,player_id:participantId});
}
async function submitTournamentRegistration(tournamentId,payload){
 try{
   const {data,error}=await sbClient.from("tournament_registrations").insert(payload).select("id").single();
   if(error) throw error;
   closeModal();
   await safeRefresh();
   const t=db.tournaments.find(x=>x.id===tournamentId);
   toast("¡Inscripción realizada correctamente!");
   if(t) openTournamentDetails(tournamentId);
 }catch(err){
   console.error("Error al inscribirse al torneo:",err);
   if(err.code==="23505") toast("Ese jugador o equipo ya está inscrito en este torneo.");
   else if(err.code==="42501") toast("Supabase bloqueó la inscripción. Ejecuta el SQL de corrección de inscripciones.");
   else toast(err.message||"No se pudo completar la inscripción.");
 }
}

document.addEventListener("click",e=>{const join=e.target.closest("[data-join-tournament]");if(join)enrollInTournament(join.dataset.joinTournament);const detail=e.target.closest("[data-detail-tournament]");if(detail)openTournamentDetails(detail.dataset.detailTournament);});
