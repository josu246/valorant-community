const COMMENTS_PER_PAGE = 10;
let communityComments = [];
let commentsPage = 1;
let communityRealtimeChannel = null;
let commentsRequest = 0;

const FLAGGED_TERMS = [
  /\b(p[uú]t[oa]s?|m[ií]erda(?:s)?|cabr[oó]n(?:es)?|imb[eé]cil(?:es)?|est[uú]pid[oa]s?|idiota(?:s)?|pendej[oa]s?|maric[oó]n(?:es)?|conchatumadre|concha\s+de\s+tu\s+madre|hij[oa]\s+de\s+puta|hdp|ctm|csm)\b/i,
  /\b(ojal[aá]\s+te\s+muera?s?|te\s+voy\s+a\s+matar)\b/i
];

function isCommunityAdmin() {
  return currentUser()?.role === "admin";
}
function canPublishCommunityComment() {
  return !!currentUser() && ["player", "admin"].includes(currentUser()?.role);
}
function containsOffensiveLanguage(value) {
  return FLAGGED_TERMS.some(pattern => pattern.test(value));
}
function formatCommentDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Fecha no disponible"
    : date.toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" });
}
function updateCommentComposer() {
  if (typeof updateComposerAvatar === "function") updateComposerAvatar();
  const form = document.getElementById("communityCommentForm");
  const notice = document.getElementById("commentLoginNotice");
  if (!form) return;
  const allowed = canPublishCommunityComment();
  form.classList.toggle("hidden", !allowed);
  if (notice) {
    notice.textContent = allowed
      ? "Tu comentario será público. Si contiene lenguaje ofensivo, quedará pendiente de aprobación."
      : currentUser()
        ? "Tu rol actual no tiene permiso para publicar comentarios."
        : "Los comentarios son públicos. Inicia sesión o regístrate para publicar uno.";
  }
}
function commentAuthorName(comment) {
  return comment.author?.display_name || "Usuario";
}
let commentsSort = "recent";
let commentsQuery = "";
const MS_DAY = 86400000;

function commentHue(name) {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}
function relativeTime(value) {
  const diff = Date.now() - new Date(value).getTime();
  if (Number.isNaN(diff)) return "";
  const m = Math.floor(diff / 60000);
  if (m < 1) return "justo ahora";
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `hace ${d} ${d === 1 ? "día" : "días"}`;
  const mo = Math.floor(d / 30);
  return mo < 12 ? `hace ${mo} ${mo === 1 ? "mes" : "meses"}` : `hace ${Math.floor(mo / 12)} a`;
}
function commentDayKey(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "x" : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
function commentDayLabel(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "SIN FECHA";
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const that = new Date(d); that.setHours(0, 0, 0, 0);
  const diff = Math.round((today - that) / MS_DAY);
  if (diff === 0) return "HOY";
  if (diff === 1) return "AYER";
  return d.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" }).toUpperCase();
}
function commentAvatarMarkup(c) {
  const name = commentAuthorName(c);
  const url = c.author?.avatar_url;
  return `<div class="cm-avatar" style="--hue:${commentHue(name)}">${url
    ? `<img src="${escapeHTML(url)}" alt="" loading="lazy">`
    : escapeHTML(name.slice(0, 1).toUpperCase())}</div>`;
}
function visibleComments() {
  const q = commentsQuery.trim().toLowerCase();
  let arr = q
    ? communityComments.filter(c => c.content.toLowerCase().includes(q) || commentAuthorName(c).toLowerCase().includes(q))
    : communityComments.slice();
  if (commentsSort === "old") arr = arr.slice().reverse();
  return arr;
}
function countUp(el, to) {
  if (!el) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 700;
  const step = now => {
    const p = Math.min(1, (now - t0) / dur);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function renderCommentStats() {
  const box = document.getElementById("commentStats");
  if (!box) return;
  const total = communityComments.length;
  const people = new Set(communityComments.map(c => c.user_id)).size;
  const last = total ? relativeTime(communityComments[0].created_at) : "—";
  const today = communityComments.filter(c => Date.now() - new Date(c.created_at).getTime() < MS_DAY).length;
  box.innerHTML = `
    <div class="cm-stat"><span>◆ COMENTARIOS</span><strong data-count="${total}">0</strong></div>
    <div class="cm-stat"><span>◆ PARTICIPANTES</span><strong data-count="${people}">0</strong></div>
    <div class="cm-stat"><span>◆ ÚLTIMAS 24 H</span><strong data-count="${today}">0</strong></div>
    <div class="cm-stat"><span>◆ ÚLTIMA ACTIVIDAD</span><strong class="cm-stat-text">${escapeHTML(last)}</strong></div>`;
  box.querySelectorAll("[data-count]").forEach(el => countUp(el, Number(el.dataset.count)));
}
function renderCommunityComments() {
  const list = document.getElementById("communityCommentsList");
  if (!list) return;
  const all = visibleComments();
  const total = all.length;
  const pages = Math.max(1, Math.ceil(total / COMMENTS_PER_PAGE));
  commentsPage = Math.min(Math.max(1, commentsPage), pages);
  const start = (commentsPage - 1) * COMMENTS_PER_PAGE;
  const slice = all.slice(start, start + COMMENTS_PER_PAGE);
  const totalEl = document.getElementById("commentsTotal");
  if (totalEl) {
    const n = commentsQuery.trim() ? `${total} de ${communityComments.length}` : total;
    totalEl.textContent = `${n} ${communityComments.length === 1 ? "comentario" : "comentarios"}`;
  }
  const grand = communityComments.length;
  let lastDay = "", html = "";
  slice.forEach((c, i) => {
    const day = commentDayKey(c.created_at);
    if (day !== lastDay) { html += `<div class="cm-day"><span>${escapeHTML(commentDayLabel(c.created_at))}</span></div>`; lastDay = day; }
    const n = grand - communityComments.indexOf(c);
    const isNew = Date.now() - new Date(c.created_at).getTime() < MS_DAY;
    html += `<article class="community-comment cm-card" style="--hue:${commentHue(commentAuthorName(c))};--i:${i}">
        ${commentAvatarMarkup(c)}
        <div class="cm-main">
          <div class="comment-meta"><span class="comment-author">${escapeHTML(commentAuthorName(c))}</span>${isNew ? '<span class="cm-new">NUEVO</span>' : ""}<span class="cm-num">#${n}</span></div>
          <div class="comment-body">${escapeHTML(c.content)}</div>
          <div class="cm-foot"><time datetime="${escapeHTML(c.created_at)}">◷ ${escapeHTML(relativeTime(c.created_at))}</time><span>${escapeHTML(formatCommentDate(c.created_at))}</span></div>
        </div>
      </article>`;
  });
  list.innerHTML = slice.length
    ? html
    : commentsQuery.trim()
      ? '<p class="empty-state">Ningún comentario coincide con tu búsqueda.</p>'
      : '<p class="empty-state">Todavía no hay comentarios. ¡Sé el primero en participar!</p>';
  const pagination = document.getElementById("commentsPagination");
  if (pagination) pagination.innerHTML = pages > 1
    ? `<button data-comments-page="${Math.max(1, commentsPage - 1)}" ${commentsPage === 1 ? "disabled" : ""} aria-label="Anterior">‹</button>`
      + Array.from({ length: pages }, (_, i) => `<button class="${i + 1 === commentsPage ? "active" : ""}" data-comments-page="${i + 1}">${i + 1}</button>`).join("")
      + `<button data-comments-page="${Math.min(pages, commentsPage + 1)}" ${commentsPage === pages ? "disabled" : ""} aria-label="Siguiente">›</button>`
    : "";
  renderCommentStats();
}
function updateComposerAvatar() {
  const box = document.getElementById("commentComposerAvatar");
  if (!box) return;
  const u = currentUser();
  const name = u?.name || "?";
  box.style.setProperty("--hue", commentHue(name));
  box.innerHTML = `<span class="cm-me-ring"></span>${u?.avatar ? `<img src="${escapeHTML(u.avatar)}" alt="">` : `<b>${escapeHTML(name.slice(0, 1).toUpperCase())}</b>`}`;
}
async function loadCommunityComments() {
  const list = document.getElementById("communityCommentsList");
  if (!list || !window.sbClient) return;
  const requestId = ++commentsRequest;
  if (!communityComments.length) list.innerHTML = '<p class="empty-state">Cargando comentarios...</p>';
  const { data, error } = await sbClient.from("community_comments")
    .select("id,user_id,content,status,created_at,author:profiles!community_comments_user_id_fkey(display_name,avatar_url)")
    .eq("status", "published")
    .order("created_at", { ascending: false });
  if (requestId !== commentsRequest) return;
  if (error) {
    console.error("Error al cargar comentarios:", error);
    list.innerHTML = `<p class="empty-state">No se pudieron cargar los comentarios. ${escapeHTML(error.message || "Comprueba la configuración de Supabase.")}</p>`;
    return;
  }
  communityComments = data || [];
  renderCommunityComments();
}
async function loadFlaggedComments() {
  const pendingTarget = document.getElementById("adminFlaggedComments");
  const allTarget = document.getElementById("adminAllComments");
  if ((!pendingTarget && !allTarget) || !isCommunityAdmin()) return;

  const { data, error } = await sbClient.from("community_comments")
    .select("id,user_id,content,status,created_at,author:profiles!community_comments_user_id_fkey(display_name)")
    .in("status", ["pending", "published", "rejected"])
    .order("created_at", { ascending: false });

  if (error) {
    const message = `<p class="empty-state">${escapeHTML(error.message)}</p>`;
    if (pendingTarget) pendingTarget.innerHTML = message;
    if (allTarget) allTarget.innerHTML = message;
    console.error("Error al cargar moderación:", error);
    return;
  }

  const comments = data || [];
  const pending = comments.filter(c => c.status === "pending");
  const published = comments.filter(c => c.status === "published");
  const rejected = comments.filter(c => c.status === "rejected");

  if (pendingTarget) {
    pendingTarget.innerHTML = pending.length ? pending.map(c => `
      <article class="community-comment admin-review-card">
        <div class="comment-meta"><span class="comment-author">${escapeHTML(commentAuthorName(c))}</span><time>${escapeHTML(formatCommentDate(c.created_at))}</time></div>
        <div class="comment-body">${escapeHTML(c.content)}</div>
        <div class="admin-comment-actions">
          <button class="btn btn-success btn-small" data-comment-action="published" data-comment-id="${c.id}">APROBAR Y PUBLICAR</button>
          <button class="btn btn-danger btn-small" data-comment-action="rejected" data-comment-id="${c.id}">RECHAZAR</button>
          <button class="btn btn-danger btn-small" data-comment-delete="${c.id}">ELIMINAR</button>
        </div>
      </article>`).join("") : '<p class="empty-state">No hay comentarios pendientes de revisión.</p>';
  }
  if (allTarget) {
    const all = [...published, ...rejected];
    allTarget.innerHTML = all.length ? all.map(c => `
      <article class="community-comment admin-review-card">
        <div class="comment-meta">
          <span class="comment-author">${escapeHTML(commentAuthorName(c))}</span>
          <span class="comment-status status-${c.status}">${c.status === "published" ? "PUBLICADO" : "RECHAZADO"}</span>
          <time>${escapeHTML(formatCommentDate(c.created_at))}</time>
        </div>
        <div class="comment-body">${escapeHTML(c.content)}</div>
        <div class="admin-comment-actions">
          ${c.status === "rejected" ? `<button class="btn btn-success btn-small" data-comment-action="published" data-comment-id="${c.id}">APROBAR Y PUBLICAR</button>` : ""}
          <button class="btn btn-danger btn-small" data-comment-delete="${c.id}">ELIMINAR COMENTARIO</button>
        </div>
      </article>`).join("") : '<p class="empty-state">Todavía no hay comentarios publicados o rechazados.</p>';
  }
}
async function moderateComment(id, status) {
  if (!isCommunityAdmin()) {
    toast("Solo un administrador puede revisar comentarios.");
    return;
  }
  const { error } = await sbClient.from("community_comments")
    .update({ status, reviewed_by: currentUser().id, reviewed_at: new Date().toISOString() })
    .eq("id", id);
  if (error) {
    console.error(error);
    toast(error.message || "No se pudo actualizar el comentario.");
    return;
  }
  toast(status === "published" ? "Comentario aprobado y publicado." : "Comentario rechazado.");
  await Promise.all([loadFlaggedComments(), loadCommunityComments()]);
}
async function deleteCommunityComment(id) {
  if (!isCommunityAdmin()) {
    toast("Solo un administrador puede eliminar comentarios.");
    return;
  }
  if (!confirm("¿Seguro que deseas eliminar definitivamente este comentario? Esta acción no se puede deshacer.")) return;
  const { error } = await sbClient.from("community_comments").delete().eq("id", id);
  if (error) {
    console.error(error);
    toast(error.message || "No se pudo eliminar el comentario.");
    return;
  }
  toast("Comentario eliminado correctamente.");
  await Promise.all([loadFlaggedComments(), loadCommunityComments()]);
}
function enableCommunityRealtime() {
  if (!window.sbClient || communityRealtimeChannel) return;
  communityRealtimeChannel = sbClient.channel("community-comments-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "community_comments" }, () => {
      loadCommunityComments();
      if (isCommunityAdmin()) loadFlaggedComments();
    })
    .subscribe(status => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.warn("Realtime de comentarios no está disponible. Habilita community_comments en Database > Publications > supabase_realtime.");
      }
    });
}
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("communityCommentForm");
  const input = document.getElementById("communityCommentText");
  updateCommentComposer();
  input?.addEventListener("input", () => {
    const count = document.getElementById("commentCharCount");
    if (count) count.textContent = `${input.value.length} / 1000`;
    const meter = document.getElementById("commentMeter");
    if (meter) { meter.style.width = (input.value.length / 10) + "%"; meter.parentElement.classList.toggle("warn", input.value.length > 900); }
  });
  form?.addEventListener("submit", async e => {
    e.preventDefault();
    if (!canPublishCommunityComment()) {
      if (!currentUser()) showAuthModal("login");
      else toast("Tu rol no tiene permiso para publicar comentarios.");
      return;
    }
    const content = input.value.trim();
    if (content.length < 2 || content.length > 1000) {
      toast("El comentario debe tener entre 2 y 1,000 caracteres.");
      return;
    }
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try {
      const { error } = await sbClient.from("community_comments").insert({ user_id: currentUser().id, content });
      if (error) throw error;
      input.value = "";
      const count = document.getElementById("commentCharCount");
      if (count) count.textContent = "0 / 1000";
      const meter = document.getElementById("commentMeter");
      if (meter) meter.style.width = "0%";
      toast(containsOffensiveLanguage(content)
        ? "Comentario enviado a revisión administrativa."
        : "¡Comentario publicado!");
      await loadCommunityComments();
      if (isCommunityAdmin()) await loadFlaggedComments();
    } catch (error) {
      console.error(error);
      toast(error.message || "No se pudo publicar el comentario.");
    } finally {
      if (button) button.disabled = false;
    }
  });

  let searchTimer;
  document.getElementById("commentSearch")?.addEventListener("input", e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { commentsQuery = e.target.value; commentsPage = 1; renderCommunityComments(); }, 180);
  });
  document.querySelector(".cm-sort")?.addEventListener("click", e => {
    const btn = e.target.closest("[data-comment-sort]");
    if (!btn) return;
    commentsSort = btn.dataset.commentSort;
    commentsPage = 1;
    document.querySelectorAll("[data-comment-sort]").forEach(b => b.classList.toggle("active", b === btn));
    renderCommunityComments();
  });

  document.getElementById("commentsPagination")?.addEventListener("click", e => {
    const button = e.target.closest("[data-comments-page]");
    if (!button) return;
    commentsPage = Number(button.dataset.commentsPage);
    renderCommunityComments();
    document.getElementById("commentsAnchor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  document.addEventListener("click", async e => {
    const action = e.target.closest("[data-comment-action]");
    if (action) {
      await moderateComment(action.dataset.commentId, action.dataset.commentAction);
      return;
    }
    const remove = e.target.closest("[data-comment-delete]");
    if (remove) await deleteCommunityComment(remove.dataset.commentDelete);
  });
});
const communityOriginalRenderAll = renderAll;
renderAll = function () {
  communityOriginalRenderAll();
  updateCommentComposer();
  if (document.getElementById("page-comentarios")?.classList.contains("active")) loadCommunityComments();
  if (isCommunityAdmin()) loadFlaggedComments();
};
enableCommunityRealtime();
