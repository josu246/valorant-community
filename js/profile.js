/* ============================================================
   PERFIL DE JUGADOR · versión futurista y animada
   ============================================================ */
const PF_ICONS = {
  camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/></svg>',
  id: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M7 10h4M7 14h6M15.5 10.5h2"/></svg>',
  agent: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7.5 4.3v9.4L12 21l-7.5-4.3V7.3z"/><path d="M12 8.2v7.6M8.6 10.1l6.8 3.8"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
};

function profileAvatarMarkup(user, large = false) {
  const cls = large ? "profile-avatar-large" : "avatar";
  return `<div class="${cls}">${user.avatar ? `<img src="${escapeHTML(user.avatar)}" alt="Foto de perfil">` : escapeHTML((user.name || "J").slice(0,1).toUpperCase())}</div>`;
}

function pfLevel(user) {
  const pts = Number(user.points || 0);
  const into = pts % 50;
  return { level: Math.floor(pts / 50) + 1, pct: Math.round(into / 50 * 100), next: 50 - into };
}

function pfWinRate(user) {
  return user.matchesPlayed ? Math.round((user.wins || 0) / user.matchesPlayed * 100) : Number(user.winRate || 0);
}

function pfAvatar(user, own) {
  const inner = user.avatar
    ? `<img src="${escapeHTML(user.avatar)}" alt="Foto de perfil de ${escapeHTML(user.name)}">`
    : `<span>${escapeHTML((user.name || "J").trim().charAt(0).toUpperCase())}</span>`;
  const { level } = pfLevel(user);
  return `<div class="pf-avatar">
    <i class="pf-orbit" aria-hidden="true"></i><i class="pf-orbit pf-orbit-2" aria-hidden="true"></i>
    <div class="pf-hex"><div class="pf-hex-in">${inner}
      ${own ? `<label class="pf-avatar-edit" for="profileAvatarInput" title="Cambiar foto">${PF_ICONS.camera}<span>CAMBIAR FOTO</span></label>` : ""}
    </div></div>
    ${own ? `<input id="profileAvatarInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden">` : ""}
    <span class="pf-level" title="Nivel de jugador"><small>LVL</small><b>${level}</b></span>
  </div>`;
}

function pfHero(user, own) {
  const { level, pct, next } = pfLevel(user);
  const since = new Date(user.createdAt || "").getFullYear();
  const roleLabel = ({ admin: "ADMINISTRADOR", organizer: "ORGANIZADOR", moderator: "MODERADOR", player: "JUGADOR" })[String(user.role || "player").toLowerCase()] || "JUGADOR";
  const safeLink = /^https:\/\//i.test(user.socialLink || "") ? user.socialLink : "";
  const particles = Array.from({ length: 9 }, (_, i) => `<i style="--x:${8 + i * 11}%;--d:${5 + (i % 4) * 1.6}s;--s:${i * -0.9}s"></i>`).join("");
  return `<section class="pf-hero" aria-label="Tarjeta de jugador">
    <div class="pf-bg" aria-hidden="true"><span class="pf-grid"></span><span class="pf-scan"></span><span class="pf-particles">${particles}</span></div>
    <span class="pf-corner pf-corner-a" aria-hidden="true"></span><span class="pf-corner pf-corner-b" aria-hidden="true"></span>
    <div class="pf-hero-inner">
      ${pfAvatar(user, own)}
      <div class="pf-identity">
        <div class="pf-tags">
          <span class="pf-tag pf-tag-live"><i></i>${own ? "TU PERFIL" : "PERFIL DE JUGADOR"}</span>
          <span class="pf-tag">${roleLabel}</span>
          ${Number.isFinite(since) ? `<span class="pf-tag">DESDE ${since}</span>` : ""}
        </div>
        <h2 class="pf-name" data-live="display_name">${escapeHTML(user.name)}</h2>
        <div class="pf-chips">
          <span class="pf-chip">${PF_ICONS.id}<b data-live="riot_id" data-empty="Riot ID no registrado">${escapeHTML(user.riot || "Riot ID no registrado")}</b></span>
          <span class="pf-chip">${PF_ICONS.pin}<b data-live="location" data-empty="Ubicación no indicada">${escapeHTML(user.location || "Ubicación no indicada")}</b></span>
          <span class="pf-chip pf-chip-agent">${PF_ICONS.agent}<b data-live="favorite_agent" data-empty="Agente libre">${escapeHTML(user.favoriteAgent || "Agente libre")}</b></span>
        </div>
        <p class="pf-bio" data-live="bio" data-empty="Este jugador todavía no ha añadido una descripción.">${escapeHTML(user.bio || "Este jugador todavía no ha añadido una descripción.")}</p>
        ${safeLink ? `<a class="pf-link" href="${escapeHTML(safeLink)}" target="_blank" rel="noopener noreferrer">${PF_ICONS.link}<span>VISITAR ENLACE PERSONAL</span><b>↗</b></a>` : ""}
        <div class="pf-xp" role="img" aria-label="Nivel ${level}, ${pct}% hacia el siguiente nivel">
          <div class="pf-xp-top"><span>NIVEL ${level}</span><em>${next} PTS PARA EL NIVEL ${level + 1}</em></div>
          <div class="pf-xp-bar"><i style="--pct:${pct}"></i></div>
        </div>
      </div>
    </div>
  </section>`;
}

function pfDash(user) {
  const pct = pfWinRate(user);
  const cells = [
    ["PUNTOS", user.points || 0, "hot"],
    ["VICTORIAS", user.wins || 0, ""],
    ["DERROTAS", user.losses || 0, ""],
    ["PARTIDAS", user.matchesPlayed || 0, ""],
    ["TORNEOS GANADOS", user.tournamentsWon || 0, "gold"],
    ["RACHA ACTUAL", user.currentStreak || 0, ""]
  ].map(([label, value, tone], i) => `<div class="pf-cell ${tone ? "pf-cell-" + tone : ""}" style="--i:${i}"><small>${label}</small><strong data-count="${Number(value)}">${Number(value)}</strong></div>`).join("");
  return `<section class="pf-dash" aria-label="Estadísticas competitivas">
    <div class="pf-ring-card">
      <div class="pf-ring">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="pf-ring-bg" cx="50" cy="50" r="44"/><circle class="pf-ring-fg" cx="50" cy="50" r="44" style="--pct:${pct}"/></svg>
        <div class="pf-ring-num"><strong data-count="${pct}" data-suffix="%">${pct}%</strong><small>EFECTIVIDAD</small></div>
      </div>
    </div>
    <div class="pf-cells">${cells}</div>
  </section>`;
}

function pfCompletion(values, hasAvatar) {
  const items = [
    ["Foto de perfil", hasAvatar],
    ["Riot ID", !!(values.riot_id || "").trim()],
    ["Ubicación", !!(values.location || "").trim()],
    ["Agente favorito", !!(values.favorite_agent || "").trim()],
    ["Descripción", (values.bio || "").trim().length >= 10],
    ["Enlace personal", !!(values.social_link || "").trim()]
  ];
  const done = items.filter(i => i[1]).length;
  return { items, done, pct: Math.round(done / items.length * 100) };
}

function pfCompletionMarkup(c) {
  return `<div class="pf-comp-top"><span>PERFIL COMPLETADO</span><b>${c.pct}%</b></div>
    <div class="pf-xp-bar pf-comp-bar"><i style="--pct:${c.pct}"></i></div>
    <ul class="pf-checklist">${c.items.map(([label, ok]) => `<li class="${ok ? "ok" : ""}"><span>${PF_ICONS.check}</span>${label}</li>`).join("")}</ul>`;
}

function pfAnimateCounts(root) {
  if (!root || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  root.querySelectorAll("[data-count]").forEach(el => {
    const target = Number(el.dataset.count) || 0, suffix = el.dataset.suffix || "";
    if (!target) return;
    const t0 = performance.now(), dur = 1100;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur), eased = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (k < 1) requestAnimationFrame(tick);
    };
    el.textContent = "0" + suffix;
    requestAnimationFrame(tick);
  });
}

function renderProfileEditor() {
  const target = document.getElementById("profileEditor");
  if (!target) return;
  const user = currentUser();
  if (!user) {
    target.innerHTML = `<div class="pf-locked"><span class="eyebrow">ACCESO REQUERIDO</span><h2>INICIA SESIÓN</h2><p>Inicia sesión para crear y editar tu perfil personal.</p><button class="btn btn-primary" type="button" onclick="document.getElementById('loginButton')?.click()">INICIAR SESIÓN</button></div>`;
    return;
  }
  const comp = pfCompletion({ riot_id: user.riot, location: user.location, favorite_agent: user.favoriteAgent, bio: user.bio, social_link: user.socialLink }, !!user.avatar);
  target.innerHTML = `
    <div class="pf-page">
      ${pfHero(user, true)}
      ${pfDash(user)}
      <div class="pf-edit">
        <form id="profileForm" class="pf-panel pf-form">
          <div class="pf-panel-head"><span class="eyebrow">CONFIGURACIÓN</span><h3>EDITAR PERFIL</h3><p>Los cambios se reflejan en tu tarjeta mientras escribes.</p></div>
          <div class="pf-fields">
            <label class="pf-field">Nombre público<input class="form-control" name="display_name" required minlength="2" maxlength="32" value="${escapeHTML(user.name)}"></label>
            <label class="pf-field">Riot ID<input class="form-control" name="riot_id" maxlength="40" placeholder="Jugador#TAG" value="${escapeHTML(user.riot)}"></label>
            <label class="pf-field">Ubicación<input class="form-control" name="location" maxlength="80" placeholder="Ciudad, país" value="${escapeHTML(user.location)}"></label>
            <label class="pf-field">Agente favorito<input class="form-control" name="favorite_agent" maxlength="40" placeholder="Jett, Sage, Omen..." value="${escapeHTML(user.favoriteAgent)}"></label>
            <label class="pf-field pf-full">Descripción / Sobre mí<textarea class="form-control" name="bio" maxlength="500" placeholder="Cuéntale a la comunidad quién eres y cómo juegas...">${escapeHTML(user.bio)}</textarea><small class="pf-count"><span id="pfBioCount">${(user.bio || "").length}</span> / 500</small></label>
            <label class="pf-field pf-full">Red social o enlace personal<input class="form-control" type="url" name="social_link" maxlength="200" placeholder="https://..." value="${escapeHTML(user.socialLink)}"></label>
          </div>
          <div class="pf-actions"><button class="btn btn-primary pf-save" type="submit"><span>GUARDAR CAMBIOS</span></button><small class="form-note">JPG, PNG, WEBP o GIF · máx. 5 MB para la foto.</small></div>
        </form>
        <aside class="pf-panel pf-side" id="pfCompletion" aria-live="polite">${pfCompletionMarkup(comp)}</aside>
      </div>
    </div>`;

  document.getElementById("profileForm").addEventListener("submit", saveOwnProfile);
  document.getElementById("profileAvatarInput").addEventListener("change", uploadProfileAvatar);
  pfAnimateCounts(target);
}

/* Vista previa en vivo mientras se edita */
document.addEventListener("input", event => {
  const form = event.target.closest?.("#profileForm");
  if (!form || !event.target.name) return;
  const name = event.target.name, value = event.target.value;
  const node = document.querySelector(`#profileEditor [data-live="${name}"]`);
  if (node) node.textContent = value.trim() || node.dataset.empty || "";
  if (name === "bio") { const c = document.getElementById("pfBioCount"); if (c) c.textContent = value.length; }
  const box = document.getElementById("pfCompletion");
  if (box) box.innerHTML = pfCompletionMarkup(pfCompletion(Object.fromEntries(new FormData(form)), !!currentUser()?.avatar));
});

/* Brillo que sigue al cursor sobre la tarjeta */
document.addEventListener("pointermove", event => {
  const hero = event.target.closest?.(".pf-hero");
  if (!hero) return;
  const r = hero.getBoundingClientRect();
  hero.style.setProperty("--mx", `${event.clientX - r.left}px`);
  hero.style.setProperty("--my", `${event.clientY - r.top}px`);
});

async function saveOwnProfile(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  const user = currentUser();
  if (!user) return toast("Inicia sesión para guardar tu perfil.");
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const payload = {
      display_name: values.display_name.trim(),
      riot_id: values.riot_id.trim() || null,
      location: values.location.trim(),
      favorite_agent: values.favorite_agent.trim(),
      bio: values.bio.trim(),
      social_link: values.social_link.trim()
    };
    const { error } = await sbClient.from("profiles").update(payload).eq("id", user.id);
    if (error) throw error;
    toast("Perfil actualizado correctamente.");
    await safeRefresh();
    renderProfileEditor();
  } catch (error) {
    console.error("Error guardando perfil:", error);
    toast(`No se pudo guardar el perfil: ${error.message}`);
  } finally { button.disabled = false; }
}

async function uploadProfileAvatar(event) {
  const file = event.target.files?.[0];
  const user = currentUser();
  if (!file || !user) return;
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return toast("Selecciona una imagen JPG, PNG, WEBP o GIF.");
  if (file.size > 5 * 1024 * 1024) return toast("La imagen supera el límite de 5 MB.");
  const ext = ({"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif"})[file.type];
  const path = `${user.id}/avatar-${Date.now()}.${ext}`;
  try {
    toast("Subiendo foto de perfil...");
    const { error: uploadError } = await sbClient.storage.from("profile-avatars").upload(path, file, { upsert: true, contentType: file.type });
    if (uploadError) throw uploadError;
    const { data } = sbClient.storage.from("profile-avatars").getPublicUrl(path);
    const { error: updateError } = await sbClient.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", user.id);
    if (updateError) throw updateError;
    await safeRefresh();
    renderProfileEditor();
    toast("Foto de perfil actualizada.");
  } catch (error) {
    console.error("Error subiendo avatar:", error);
    toast(`No se pudo subir la foto: ${error.message}`);
  }
}

function openPublicProfile(userId) {
  const user = db.users.find(item => item.id === userId);
  if (!user) return toast("No se encontró ese jugador.");
  openModal(`<div class="pf-public pf-page">${pfHero(user, false)}${pfDash(user)}</div>`);
  pfAnimateCounts(document.getElementById("modalContent"));
}

document.addEventListener("click", event => {
  if (event.target.closest('[data-page="perfil"]')) setTimeout(renderProfileEditor, 0);
});
