function matchRow(m) { return `<div class="match-row"><div class="match-side">${escapeHTML(m.a)}</div><div class="match-vs">${m.score && m.score !== "—" ? escapeHTML(m.score) : "VS"}</div><div class="match-side">${escapeHTML(m.b)}</div><div class="match-info">${escapeHTML(m.date || "Por definir")}<br>${escapeHTML(m.status || "Pendiente")}</div></div>`; }

/* ===== Duelos: tarjetas animadas (solo página Duelos; Inicio sigue usando matchRow) ===== */
let duelFilter = "todos";
let duelSignature = "";

function duelKind(m) { return m.status === "Finalizado" ? "done" : m.status === "En disputa" ? "live" : "pending"; }
function duelWhen(m) {
  if (!m.scheduledAt) return "Fecha por definir";
  const d = new Date(m.scheduledAt);
  return isNaN(d) ? "Fecha por definir" : d.toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}
function duelRound(m) { return typeof roundLabel === "function" && m.roundNumber != null ? roundLabel(m.roundNumber) : (m.roundNumber != null ? `Ronda ${m.roundNumber}` : ""); }
function duelSide(name, score, side, state) {
  const label = String(name || "?");
  return `<div class="duel-side duel-side-${side} ${state}"><span class="duel-mark">${escapeHTML(label.slice(0, 1).toUpperCase())}</span><span class="duel-name">${escapeHTML(label)}</span>${state === "is-winner" ? '<em class="duel-crown">GANADOR</em>' : ""}</div>`;
}
function duelCard(m, i) {
  const kind = duelKind(m), bye = m.b === "DESCANSA";
  const aWin = kind === "done" && m.winner === m.a, bWin = kind === "done" && m.winner === m.b;
  const stateA = aWin ? "is-winner" : bWin ? "is-loser" : "", stateB = bWin ? "is-winner" : aWin ? "is-loser" : "";
  const hasScore = m.scoreA != null || m.scoreB != null;
  const center = hasScore && !bye
    ? `<b class="duel-score ${aWin ? "is-winner" : ""}">${escapeHTML(m.scoreA ?? 0)}</b><span class="duel-vs"><i></i>VS<i></i></span><b class="duel-score ${bWin ? "is-winner" : ""}">${escapeHTML(m.scoreB ?? 0)}</b>`
    : `<span class="duel-vs duel-vs-solo"><i></i>${bye ? "PASE" : "VS"}<i></i></span>`;
  const t = db.tournaments.find(x => x.id === m.tournamentId);
  const stateText = kind === "live" ? "En disputa" : kind === "done" ? "Finalizado" : (m.status || "Programado");
  const foot = kind === "done" ? (m.winner ? `Victoria de ${escapeHTML(m.winner)}` : "Resultado final") : kind === "live" ? "Partida en curso" : "Por disputar";
  return `<article class="duel-card is-${kind}" style="--i:${Math.min(i, 12)}"><div class="duel-top"><span class="duel-tournament">${escapeHTML(t?.name || "Duelo de la comunidad")}</span>${duelRound(m) ? `<span class="duel-round">${escapeHTML(duelRound(m))}</span>` : ""}<span class="duel-state"><i></i>${escapeHTML(stateText)}</span></div><div class="duel-arena">${duelSide(m.a, m.scoreA, "a", stateA)}<div class="duel-center">${center}</div>${duelSide(m.b, m.scoreB, "b", stateB)}</div><div class="duel-foot"><time>${escapeHTML(duelWhen(m))}</time><span>${foot}</span></div></article>`;
}
function duelHud(all) {
  const count = k => all.filter(m => duelKind(m) === k).length;
  const cells = [["todos", all.length, "Duelos"], ["live", count("live"), "En disputa"], ["pending", count("pending"), "Programados"], ["done", count("done"), "Finalizados"]];
  return cells.map(([key, n, label]) => `<button type="button" class="duel-hud-cell ${duelFilter === key ? "active" : ""} ${key === "live" && n ? "has-live" : ""}" data-duel-filter="${key}" aria-pressed="${duelFilter === key}"><strong>${n}</strong><span>${label}</span></button>`).join("");
}
function renderDuelPage() {
  const list = document.getElementById("matchesList"), hud = document.getElementById("duelHud");
  if (!list) return;
  const all = db.matches, shown = duelFilter === "todos" ? all : all.filter(m => duelKind(m) === duelFilter);
  const sig = duelFilter + "|" + JSON.stringify(shown.map(m => [m.id, m.a, m.b, m.scoreA, m.scoreB, m.status, m.winner, m.scheduledAt])) + "|" + all.length + "|" + db.tournaments.length;
  if (sig === duelSignature) return;
  duelSignature = sig;
  if (hud) hud.innerHTML = duelHud(all);
  list.innerHTML = shown.length
    ? shown.map(duelCard).join("")
    : `<p class="empty-state">${all.length ? "No hay duelos en esta categoría." : "Todavía no hay enfrentamientos registrados."}</p>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-duel-filter]");
  if (!b) return;
  duelFilter = duelFilter === b.dataset.duelFilter && duelFilter !== "todos" ? "todos" : b.dataset.duelFilter;
  renderDuelPage();
});

function renderMatches() {
  renderDuelPage();
  renderHomeDuels();
}
function renderHomeDuels() {
  setHTMLOnce("homeMatches", db.matches.slice(0, 3).map(duelCard).join("") || '<p class="empty-state">No hay enfrentamientos programados.</p>');
}
