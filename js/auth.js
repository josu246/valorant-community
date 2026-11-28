/* ===== Login / Registro: panel animado con fondo propio ===== */
const AUTH_ICONS = {
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10.5" width="16" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.7-3.5 3.4-5.5 7.2-5.5s6.5 2 7.2 5.5"/></svg>',
  tag:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16M4 15h16M9.5 4 8 20M16 4l-1.5 16"/></svg>',
  eye:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6a9 9 0 0 1 1.4-.1c6 0 9.5 6.1 9.5 6.1a16 16 0 0 1-3 3.7M6.6 7.4A15.6 15.6 0 0 0 2.5 12S6 18.5 12 18.5a9.6 9.6 0 0 0 4-.9M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>'
};
const AUTH_COPY = {
  login:    { title: "INICIAR SESIÓN", head: "BIENVENIDO DE VUELTA", lead: "Entra a tu cuenta para inscribirte en torneos, gestionar tu escuadra y seguir tu progreso." },
  register: { title: "CREAR CUENTA",   head: "ÚNETE AL COMBATE",     lead: "Crea tu cuenta y empieza a competir con la comunidad. Es gratis y toma menos de un minuto." }
};
const AUTH_ERRORS = {
  "Invalid login credentials": "Correo o contraseña incorrectos.",
  "Email not confirmed": "Aún no confirmaste tu correo. Revisa tu bandeja de entrada.",
  "User already registered": "Ya existe una cuenta con ese correo."
};

function ensureAuthFx() {
  const bd = document.getElementById("modalBackdrop");
  if (!bd) return;
  if (!document.getElementById("authFx")) {
    const fx = document.createElement("div");
    fx.id = "authFx"; fx.className = "auth-fx"; fx.setAttribute("aria-hidden", "true");
    fx.innerHTML = '<i class="auth-glow"></i><i class="auth-beam"></i>' + Array.from({ length: 24 }, () =>
      `<i class="auth-p" style="left:${(Math.random() * 100).toFixed(1)}%;--s:${(2 + Math.random() * 5).toFixed(1)}px;--d:${(9 + Math.random() * 12).toFixed(1)}s;--dl:-${(Math.random() * 18).toFixed(1)}s"></i>`).join("");
    bd.prepend(fx);
  }
  bd.classList.add("auth-open");
}

function authShellHTML() {
  return `<div class="auth-shell" data-mode="login">
    <aside class="auth-side">
      <div class="auth-art"><span class="auth-ring r1"></span><span class="auth-ring r2"></span><span class="auth-ring r3"></span><b class="auth-emblem">V</b><i class="auth-core"></i><i class="auth-orbit o1"></i><i class="auth-orbit o2"></i></div>
      <div class="auth-side-copy">
        <span class="eyebrow"><i></i>VCT COMMUNITY</span>
        <h3 id="authHeadline"></h3>
        <p id="authLead"></p>
        <ul class="auth-perks"><li><span>⚔</span>Compite en torneos de 1 vs 1 a 5 vs 5</li><li><span>♟</span>Forma tu escuadra y lidera a tu equipo</li><li><span>▤</span>Sube posiciones en la clasificación</li></ul>
      </div>
      <div class="auth-status"><i></i>COMUNIDAD INDEPENDIENTE</div>
    </aside>
    <section class="auth-main">
      <span class="eyebrow">VCT COMMUNITY ACCOUNT</span>
      <h2 id="modalTitle" class="auth-title"></h2>
      <div class="auth-tabs" role="tablist" aria-label="Acceso a la cuenta">
        <button type="button" role="tab" data-auth-tab="login">INICIAR SESIÓN</button>
        <button type="button" role="tab" data-auth-tab="register">CREAR CUENTA</button>
        <i class="auth-glider"></i>
      </div>
      <div id="authPane" class="auth-pane" role="tabpanel"></div>
    </section>
  </div>`;
}

function authField(icon, label, input, extra = "") {
  return `<label class="auth-field"><span class="auth-label">${label}</span><span class="auth-input">${AUTH_ICONS[icon]}${input}${extra}</span></label>`;
}

function authStrength(pw) {
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  return pw ? Math.max(1, score) : 0;
}

function showAuthModal(mode) {
  mode = mode === "register" ? "register" : "login";
  const isLogin = mode === "login", copy = AUTH_COPY[mode];
  const bd = document.getElementById("modalBackdrop");
  let shell = document.querySelector("#modalContent .auth-shell");
  if (!shell || bd.classList.contains("hidden")) {
    openModal(authShellHTML());
    shell = document.querySelector("#modalContent .auth-shell");
    shell.addEventListener("click", e => {
      const tab = e.target.closest("[data-auth-tab]");
      if (tab && tab.dataset.authTab !== shell.dataset.mode) showAuthModal(tab.dataset.authTab);
    });
  }
  ensureAuthFx();
  shell.dataset.mode = mode;
  shell.querySelectorAll("[data-auth-tab]").forEach(t => { const on = t.dataset.authTab === mode; t.classList.toggle("active", on); t.setAttribute("aria-selected", String(on)); });
  shell.querySelector(".auth-title").textContent = copy.title;
  shell.querySelector("#authHeadline").textContent = copy.head;
  shell.querySelector("#authLead").textContent = copy.lead;

  const pane = shell.querySelector("#authPane");
  pane.innerHTML = `<form class="auth-form" id="authForm" novalidate>
    ${!isLogin ? authField("user", "Nombre de usuario", '<input name="name" required minlength="2" maxlength="32" placeholder="Tu nombre" autocomplete="username">') : ""}
    ${authField("mail", "Correo electrónico", '<input type="email" name="email" required placeholder="correo@ejemplo.com" autocomplete="email">')}
    ${authField("lock", "Contraseña", `<input type="password" name="password" required minlength="6" placeholder="Mínimo 6 caracteres" autocomplete="${isLogin ? "current-password" : "new-password"}">`, `<button type="button" class="auth-eye" aria-label="Mostrar contraseña">${AUTH_ICONS.eye}</button>`)}
    ${!isLogin ? '<div class="auth-strength" aria-live="polite"><span class="auth-meter"><i></i><i></i><i></i><i></i></span><small id="authStrengthText">Elige una contraseña segura</small></div>' : ""}
    ${!isLogin ? authField("tag", 'Riot ID <em>(opcional)</em>', '<input name="riot" maxlength="40" placeholder="Jugador#TAG" autocomplete="off">') : ""}
    <p class="auth-error" id="authError" role="alert" hidden></p>
    <button type="submit" class="btn btn-primary auth-submit" id="authSubmit"><span>${isLogin ? "ENTRAR" : "REGISTRARME"}</span></button>
    <p class="auth-note"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5.5c0 4.3 2.9 7.9 7 9.5 4.1-1.6 7-5.2 7-9.5V6l-7-3Z"/></svg>Tu cuenta se administra de forma segura mediante Supabase Auth.</p>
    <p class="auth-switch">${isLogin ? '¿No tienes cuenta? <a href="#" id="switchAuth">Regístrate</a>' : '¿Ya tienes cuenta? <a href="#" id="switchAuth">Inicia sesión</a>'}</p>
  </form>`;
  pane.classList.remove("is-in"); void pane.offsetWidth; pane.classList.add("is-in");

  const f = pane.querySelector("#authForm"), errorBox = pane.querySelector("#authError"), button = pane.querySelector("#authSubmit");
  const showError = msg => { errorBox.textContent = msg; errorBox.hidden = !msg; };
  f.querySelector(".auth-eye").addEventListener("click", e => {
    const input = f.elements.password, show = input.type === "password";
    input.type = show ? "text" : "password";
    e.currentTarget.innerHTML = show ? AUTH_ICONS.eyeOff : AUTH_ICONS.eye;
    e.currentTarget.setAttribute("aria-label", show ? "Ocultar contraseña" : "Mostrar contraseña");
  });
  if (!isLogin) {
    const meter = f.querySelector(".auth-meter"), text = f.querySelector("#authStrengthText"), labels = ["Elige una contraseña segura", "Débil", "Media", "Fuerte", "Excelente"];
    f.elements.password.addEventListener("input", e => { const sc = authStrength(e.target.value); meter.dataset.level = sc; text.textContent = labels[sc]; });
  }
  f.addEventListener("submit", async e => {
    e.preventDefault();
    if (!f.checkValidity()) { f.reportValidity(); return; }
    const data = Object.fromEntries(new FormData(f)), email = data.email.trim().toLowerCase();
    showError(""); button.disabled = true; button.classList.add("is-loading");
    button.querySelector("span").textContent = isLogin ? "VERIFICANDO..." : "CREANDO CUENTA...";
    try {
      if (isLogin) {
        const { error } = await sbClient.auth.signInWithPassword({ email, password: data.password });
        if (error) throw error;
        closeModal(); await safeRefresh(); toast("¡Bienvenido!");
      } else {
        const { data: result, error } = await sbClient.auth.signUp({ email, password: data.password, options: { data: { display_name: data.name.trim(), riot_id: (data.riot || "").trim() } } });
        if (error) throw error;
        if (result.session) { closeModal(); await safeRefresh(); toast("Cuenta creada correctamente."); }
        else { toast("Registro recibido. Revisa tu correo para confirmar la cuenta y luego inicia sesión."); showAuthModal("login"); }
      }
    } catch (err) {
      console.error(err);
      const msg = AUTH_ERRORS[err.message] || err.message || "No se pudo completar la autenticación.";
      showError(msg); toast(msg);
    } finally {
      button.disabled = false; button.classList.remove("is-loading");
      const label = button.querySelector("span"); if (label) label.textContent = isLogin ? "ENTRAR" : "REGISTRARME";
    }
  });
  pane.querySelector("#switchAuth").addEventListener("click", e => { e.preventDefault(); showAuthModal(isLogin ? "register" : "login"); });
}
