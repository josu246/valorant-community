/* ============================================================
   BÓVEDA DE CLIPS · Clutch & Chaos
   Videos de la comunidad divididos en dos categorías:
   - honor:     Momentos de honor en el torneo
   - divertido: Momentos divertidos
   Solo los administradores pueden subir y eliminar clips.
   ============================================================ */
const CLIP_BUCKET = "tournament-clips";
const CLIP_MAX_MB = 50;
const CLIP_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

const CLIP_ICONS = {
  trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4.5v1.5A3.5 3.5 0 0 0 8 11M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11"/><path d="M12 13v4M8.5 20h7M10 17h4"/></svg>',
  laugh: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M8 13.2c.9 2.3 2.4 3.3 4 3.3s3.1-1 4-3.3z"/><path d="M8.6 9.4l1.8.8M15.4 9.4l-1.8.8"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
  upload: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 15v4.5h16V15"/></svg>',
  film: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M8 5v14M16 5v14M3.5 9.5H8M3.5 14.5H8M16 9.5h4.5M16 14.5h4.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7"/></svg>'
};

const CLIP_CATS = {
  honor: {
    label: "MOMENTOS DE HONOR", short: "HONOR", tag: "CLUTCH", icon: CLIP_ICONS.trophy,
    sub: "Las jugadas que quedaron grabadas en la historia del torneo.",
    empty: "Todavía no hay momentos de honor. Pronto verás aquí las mejores jugadas."
  },
  divertido: {
    label: "MOMENTOS DIVERTIDOS", short: "DIVERTIDOS", tag: "CHAOS", icon: CLIP_ICONS.laugh,
    sub: "Fails, risas y caos: lo mejor de jugar entre amigos.",
    empty: "Todavía no hay momentos divertidos. Pronto verás aquí las mejores risas."
  }
};

const clipsState = { items: [], loaded: false, loading: false, filter: "all", error: "", sig: "" };

function clipDate(value) {
  const d = new Date(value || "");
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();
}

function clipTournamentName(clip) {
  return clip.tournament_id ? (db.tournaments.find(t => t.id === clip.tournament_id)?.name || "") : "";
}

async function loadClips() {
  if (clipsState.loading || !window.sbClient) return;
  clipsState.loading = true;
  clipsState.error = "";
  try {
    const { data, error } = await sbClient.from("clips").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    clipsState.items = data || [];
    clipsState.loaded = true;
  } catch (error) {
    console.error("Error cargando clips:", error);
    clipsState.error = error.message || "No se pudieron cargar los clips.";
    clipsState.loaded = true;
  } finally {
    clipsState.loading = false;
    clipsState.sig = "";
    renderClips();
  }
}

function clipCardMarkup(clip, index) {
  const cat = CLIP_CATS[clip.category] || CLIP_CATS.honor;
  const tournament = clipTournamentName(clip);
  const admin = isStaff();
  return `<article class="cv-card cv-${clip.category}" style="--i:${index}" role="button" tabindex="0" data-clip-open="${clip.id}" aria-label="Reproducir clip: ${escapeHTML(clip.title)}">
    <div class="cv-thumb">
      <video src="${escapeHTML(clip.video_url)}#t=0.8" preload="metadata" muted loop playsinline></video>
      <i class="cv-scan" aria-hidden="true"></i>
      <span class="cv-badge">${cat.icon}${cat.short}</span>
      <span class="cv-play" aria-hidden="true">${CLIP_ICONS.play}</span>
      ${admin ? `<button type="button" class="cv-delete" data-clip-delete="${clip.id}" aria-label="Eliminar clip" title="Eliminar clip">${CLIP_ICONS.trash}</button>` : ""}
    </div>
    <div class="cv-body">
      <h3>${escapeHTML(clip.title)}</h3>
      <div class="cv-meta">
        ${tournament ? `<span>▦ ${escapeHTML(tournament)}</span>` : ""}
        ${clip.player_tag ? `<span>♙ ${escapeHTML(clip.player_tag)}</span>` : ""}
      </div>
      <small>${clipDate(clip.created_at)}</small>
    </div>
  </article>`;
}

function clipSectionMarkup(key) {
  const cat = CLIP_CATS[key];
  const items = clipsState.items.filter(c => c.category === key);
  const admin = isStaff();
  return `<section class="cv-section cv-${key}" aria-label="${cat.label}">
    <header class="cv-section-head">
      <div class="cv-section-icon">${cat.icon}</div>
      <div class="cv-section-title"><span class="eyebrow">${cat.tag}</span><h2>${cat.label}</h2><p>${cat.sub}</p></div>
      <div class="cv-section-side">
        <span class="cv-count">${items.length} ${items.length === 1 ? "CLIP" : "CLIPS"}</span>
        ${admin ? `<button type="button" class="btn btn-primary cv-upload-btn" data-clip-upload="${key}">${CLIP_ICONS.upload}<span>SUBIR CLIP</span></button>` : ""}
      </div>
    </header>
    <div class="cv-grid">
      ${items.map((c, i) => clipCardMarkup(c, i)).join("") || `<div class="cv-empty">${CLIP_ICONS.film}<p>${cat.empty}</p>${admin ? `<button type="button" class="btn btn-outline" data-clip-upload="${key}">SUBIR EL PRIMER CLIP</button>` : ""}</div>`}
    </div>
  </section>`;
}

function renderClips() {
  const root = document.getElementById("clipsRoot");
  if (!root) return;
  const page = document.getElementById("page-clips");
  if (!clipsState.loaded && !clipsState.loading && page?.classList.contains("active")) { loadClips(); }

  const admin = isStaff();
  const sig = [clipsState.loaded, clipsState.loading, clipsState.error, clipsState.filter, admin, db.tournaments.length, clipsState.items.map(c => c.id).join(",")].join("|");
  if (sig === clipsState.sig) return;
  clipsState.sig = sig;

  if (!clipsState.loaded) { root.innerHTML = '<p class="empty-state">Cargando clips...</p>'; return; }
  if (clipsState.error) {
    root.innerHTML = `<p class="empty-state">No se pudieron cargar los clips. ${admin ? "Verifica que ejecutaste <b>database/clips_upgrade.sql</b> en Supabase." : "Inténtalo de nuevo más tarde."}</p>`;
    return;
  }

  const count = key => clipsState.items.filter(c => c.category === key).length;
  const cell = (key, label, number, extra = "") => `<button type="button" class="cv-hud-cell ${extra} ${clipsState.filter === key ? "active" : ""}" data-clip-filter="${key}" aria-pressed="${clipsState.filter === key}"><strong>${number}</strong><span>${label}</span></button>`;
  const keys = clipsState.filter === "all" ? ["honor", "divertido"] : [clipsState.filter];

  root.innerHTML = `<div class="cv-hud" role="group" aria-label="Filtrar clips por categoría">
      ${cell("all", "TODOS LOS CLIPS", clipsState.items.length)}
      ${cell("honor", "MOMENTOS DE HONOR", count("honor"), "cv-hud-honor")}
      ${cell("divertido", "MOMENTOS DIVERTIDOS", count("divertido"), "cv-hud-fun")}
    </div>
    <div class="cv-sections">${keys.map(clipSectionMarkup).join("")}</div>`;
}

/* ---------- Reproductor ---------- */
function openClipModal(id) {
  const clip = clipsState.items.find(c => c.id === id);
  if (!clip) return;
  const cat = CLIP_CATS[clip.category] || CLIP_CATS.honor;
  const tournament = clipTournamentName(clip);
  openModal(`<div class="cv-modal cv-${clip.category}">
    <div class="cv-player"><video src="${escapeHTML(clip.video_url)}" controls autoplay playsinline></video></div>
    <div class="cv-modal-info">
      <span class="cv-badge cv-badge-static">${cat.icon}${cat.label}</span>
      <h2 id="modalTitle">${escapeHTML(clip.title)}</h2>
      <div class="cv-meta">
        ${tournament ? `<span>▦ ${escapeHTML(tournament)}</span>` : ""}
        ${clip.player_tag ? `<span>♙ ${escapeHTML(clip.player_tag)}</span>` : ""}
        ${clipDate(clip.created_at) ? `<span>◷ ${clipDate(clip.created_at)}</span>` : ""}
      </div>
      ${clip.description ? `<p>${escapeHTML(clip.description)}</p>` : ""}
      ${isStaff() ? `<button type="button" class="btn btn-outline cv-danger" data-clip-delete="${clip.id}">${CLIP_ICONS.trash}<span>ELIMINAR CLIP</span></button>` : ""}
    </div>
  </div>`);
}

/* ---------- Subida (solo administradores) ---------- */
function openClipUploadForm(category = "honor") {
  if (!isStaff()) return toast("Solo el personal autorizado puede subir clips.");
  const tournaments = [...db.tournaments].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  openModal(`<form id="clipForm" class="cv-form" novalidate>
    <span class="eyebrow">PANEL DE ADMINISTRACIÓN</span>
    <h2 id="modalTitle">SUBIR CLIP</h2>
    <div class="cv-cat-pick" role="radiogroup" aria-label="Categoría del clip">
      ${Object.entries(CLIP_CATS).map(([key, c]) => `<label class="cv-cat-option cv-${key}"><input type="radio" name="category" value="${key}" ${key === category ? "checked" : ""}><span>${c.icon}<b>${c.label}</b></span></label>`).join("")}
    </div>
    <label class="cv-field">Título<input class="form-control" name="title" required minlength="3" maxlength="80" placeholder="Ej: Ace 1v5 en la gran final"></label>
    <div class="cv-field-row">
      <label class="cv-field">Torneo (opcional)<select class="form-control" name="tournament_id"><option value="">Sin torneo</option>${tournaments.map(t => `<option value="${t.id}">${escapeHTML(t.name)}</option>`).join("")}</select></label>
      <label class="cv-field">Jugador o protagonista (opcional)<input class="form-control" name="player_tag" maxlength="60" placeholder="Jugador#TAG"></label>
    </div>
    <label class="cv-field">Descripción (opcional)<textarea class="form-control" name="description" maxlength="300" placeholder="Cuenta qué pasó en el clip..."></textarea></label>
    <label class="cv-drop" id="clipDrop" for="clipFile">
      ${CLIP_ICONS.upload}
      <b id="clipDropTitle">ARRASTRA TU VIDEO AQUÍ O HAZ CLIC</b>
      <small id="clipDropNote">MP4, WEBM o MOV · máximo ${CLIP_MAX_MB} MB</small>
    </label>
    <input id="clipFile" type="file" accept="video/mp4,video/webm,video/quicktime" class="hidden">
    <video id="clipPreview" class="cv-preview hidden" controls muted playsinline></video>
    <div id="clipProgress" class="cv-progress hidden" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i><span>0%</span></div>
    <button class="btn btn-primary cv-submit" type="submit"><span>PUBLICAR CLIP</span></button>
  </form>`);

  const form = document.getElementById("clipForm");
  const fileInput = document.getElementById("clipFile");
  const drop = document.getElementById("clipDrop");
  let selected = null, previewUrl = "";

  const setFile = file => {
    if (!file) return;
    if (!CLIP_TYPES.includes(file.type)) return toast("Selecciona un video MP4, WEBM o MOV.");
    if (file.size > CLIP_MAX_MB * 1024 * 1024) return toast(`El video supera el límite de ${CLIP_MAX_MB} MB.`);
    selected = file;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    const preview = document.getElementById("clipPreview");
    preview.src = previewUrl;
    preview.classList.remove("hidden");
    drop.classList.add("has-file");
    document.getElementById("clipDropTitle").textContent = file.name;
    document.getElementById("clipDropNote").textContent = `${(file.size / 1048576).toFixed(1)} MB · haz clic para cambiar el video`;
  };

  fileInput.addEventListener("change", () => setFile(fileInput.files?.[0]));
  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("drag"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("drag"); }));
  drop.addEventListener("drop", e => setFile(e.dataTransfer?.files?.[0]));

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    const title = (values.title || "").trim();
    if (title.length < 3) return toast("El título debe tener al menos 3 caracteres.");
    if (!selected) return toast("Selecciona el video que quieres subir.");
    await uploadClip({ ...values, title, file: selected }, form);
  });
}

function clipSetProgress(percent) {
  const box = document.getElementById("clipProgress");
  if (!box) return;
  box.classList.remove("hidden");
  box.setAttribute("aria-valuenow", percent);
  box.querySelector("i").style.width = percent + "%";
  box.querySelector("span").textContent = percent < 100 ? percent + "%" : "PROCESANDO...";
}

/* Subida con progreso real mediante la API REST de Storage */
async function clipUploadWithProgress(path, file) {
  const { data: { session } } = await sbClient.auth.getSession();
  if (!session) throw new Error("Tu sesión expiró. Inicia sesión de nuevo.");
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", file);
    xhr.open("POST", `${SUPABASE_URL}/storage/v1/object/${CLIP_BUCKET}/${path}`);
    xhr.setRequestHeader("apikey", SUPABASE_KEY);
    xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = e => { if (e.lengthComputable) clipSetProgress(Math.min(99, Math.round(e.loaded / e.total * 100))); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message = "No se pudo subir el video.";
      try { message = JSON.parse(xhr.responseText).message || message; } catch {}
      reject(new Error(message));
    };
    xhr.onerror = () => reject(new Error("Error de red al subir el video."));
    xhr.send(body);
  });
}

async function uploadClip(values, form) {
  const user = currentUser();
  if (!user || !isStaff()) return toast("Solo el personal autorizado puede subir clips.");
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  const ext = ({ "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" })[values.file.type];
  const path = `${values.category}/${user.id}-${Date.now()}.${ext}`;
  let uploaded = false;
  try {
    clipSetProgress(0);
    await clipUploadWithProgress(path, values.file);
    uploaded = true;
    const { data } = sbClient.storage.from(CLIP_BUCKET).getPublicUrl(path);
    const { error } = await sbClient.from("clips").insert({
      title: values.title,
      description: (values.description || "").trim(),
      category: values.category,
      video_path: path,
      video_url: data.publicUrl,
      tournament_id: values.tournament_id || null,
      player_tag: (values.player_tag || "").trim(),
      created_by: user.id
    });
    if (error) throw error;
    clipsState.filter = "all";
    await loadClips();
    closeModal();
    toast("Clip publicado correctamente.");
  } catch (error) {
    console.error("Error subiendo clip:", error);
    if (uploaded) await sbClient.storage.from(CLIP_BUCKET).remove([path]).catch(() => {});
    document.getElementById("clipProgress")?.classList.add("hidden");
    toast(`No se pudo publicar el clip: ${error.message}`);
    button.disabled = false;
  }
}

async function deleteClip(id) {
  const clip = clipsState.items.find(c => c.id === id);
  if (!clip || !isStaff()) return;
  if (!confirm(`¿Eliminar el clip "${clip.title}"? Esta acción no se puede deshacer.`)) return;
  try {
    const { error } = await sbClient.from("clips").delete().eq("id", id);
    if (error) throw error;
    await sbClient.storage.from(CLIP_BUCKET).remove([clip.video_path]).catch(() => {});
    closeModal();
    await loadClips();
    toast("Clip eliminado.");
  } catch (error) {
    console.error("Error eliminando clip:", error);
    toast(`No se pudo eliminar el clip: ${error.message}`);
  }
}

/* ---------- Eventos ---------- */
document.addEventListener("click", event => {
  const del = event.target.closest("[data-clip-delete]");
  if (del) { event.stopPropagation(); deleteClip(del.dataset.clipDelete); return; }
  const up = event.target.closest("[data-clip-upload]");
  if (up) { openClipUploadForm(up.dataset.clipUpload); return; }
  const filter = event.target.closest("[data-clip-filter]");
  if (filter) { clipsState.filter = filter.dataset.clipFilter; renderClips(); return; }
  const open = event.target.closest("[data-clip-open]");
  if (open) openClipModal(open.dataset.clipOpen);
});

document.addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest?.("[data-clip-open]");
  if (card && event.target === card) { event.preventDefault(); openClipModal(card.dataset.clipOpen); }
});

/* Vista previa al pasar el mouse sobre la miniatura */
let cvHoverCard = null;
const cvStop = card => { const v = card?.querySelector("video"); if (v) { v.pause(); try { v.currentTime = 0.8; } catch {} } };
document.addEventListener("mouseover", event => {
  const card = event.target.closest?.(".cv-card");
  if (card === cvHoverCard) return;
  cvStop(cvHoverCard);
  cvHoverCard = card || null;
  card?.querySelector("video")?.play().catch(() => {});
});

/* Detener el video al cerrar la ventana */
const cvBackdrop = document.getElementById("modalBackdrop");
if (cvBackdrop) {
  new MutationObserver(() => {
    if (!cvBackdrop.classList.contains("hidden")) return;
    document.querySelectorAll("#modalContent video").forEach(v => v.pause());
    const content = document.getElementById("modalContent");
    if (content?.querySelector(".cv-modal, .cv-form")) content.innerHTML = "";
  }).observe(cvBackdrop, { attributes: true, attributeFilter: ["class"] });
}
