var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
var __objRest = (source, exclude) => {
  var target = {};
  for (var prop in source)
    if (__hasOwnProp.call(source, prop) && exclude.indexOf(prop) < 0)
      target[prop] = source[prop];
  if (source != null && __getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(source)) {
      if (exclude.indexOf(prop) < 0 && __propIsEnum.call(source, prop))
        target[prop] = source[prop];
    }
  return target;
};
var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};
(function() {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const LOC = "ar-EG-u-nu-latn";
  const dayKey = (d) => {
    const x = new Date(d);
    return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  };
  const fmtDate = (d) => new Date(d).toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const fmtShort = (d) => new Date(d).toLocaleDateString(LOC, { day: "numeric", month: "short", year: "numeric" });
  const fmtTime = (d) => new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const fmtDT = (d) => fmtShort(d) + " " + fmtTime(d);
  const initials = (n) => {
    const p = String(n || "").trim().split(/\s+/);
    return ((p[0] || "")[0] || "") + ((p[1] || "")[0] || "");
  };
  const COLORS = [["#e3f2ec", "#1b7a5e"], ["#faf3e3", "#c07f1f"], ["#e8eefb", "#3d5fa8"], ["#f6e8f1", "#a8457f"], ["#fbeae8", "#c4554d"], ["#eaf4f5", "#2a7f8a"]];
  const avatar = (n) => {
    const i = [...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length;
    return `<span class="avatar" style="background:${COLORS[i][0]};color:${COLORS[i][1]}">${esc(initials(n))}</span>`;
  };
  const age = (b) => {
    if (!b) return "";
    const d = new Date(b), n = /* @__PURE__ */ new Date();
    let y = n.getFullYear() - d.getFullYear();
    let m = n.getMonth() - d.getMonth();
    if (m < 0 || m === 0 && n.getDate() < d.getDate()) y--;
    if (y < 1) {
      const mm = y * 12 + (m < 0 ? m + 12 : m);
      return Math.max(0, (n.getFullYear() - d.getFullYear()) * 12 + n.getMonth() - d.getMonth()) + " \u0634\u0647\u0631";
    }
    return y + " \u0633\u0646\u0629";
  };
  const ROLES = { admin: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0646\u0638\u0627\u0645", manager: "\u0645\u062F\u064A\u0631 \u0641\u0631\u0639", teacher: "\u0623\u062E\u0635\u0627\u0626\u064A / \u0645\u062F\u0631\u0633", reception: "\u0627\u0633\u062A\u0642\u0628\u0627\u0644" };
  const CARE = { day: "\u0631\u0639\u0627\u064A\u0629 \u0646\u0647\u0627\u0631\u064A\u0629", residential: "\u0625\u0642\u0627\u0645\u0629 \u062F\u0627\u062E\u0644\u064A\u0629" };
  const PRES = { in: "\u062F\u0627\u062E\u0644 \u0627\u0644\u0641\u0631\u0639", out: "\u062E\u0627\u0631\u062C \u0627\u0644\u0641\u0631\u0639", permission: "\u062E\u0627\u0631\u062C \u0628\u0625\u0630\u0646" };
  const KIND = { arrive: "\u0648\u0635\u0648\u0644", leave: "\u0645\u063A\u0627\u062F\u0631\u0629", permission_out: "\u062E\u0631\u0648\u062C \u0628\u0625\u0630\u0646", return: "\u0639\u0648\u062F\u0629" };
  const NOTE_KIND = { behavior: "\u0633\u0644\u0648\u0643", health: "\u0635\u062D\u0629", general: "\u0639\u0627\u0645" };
  const SESS = { scheduled: "\u0645\u062C\u062F\u0648\u0644\u0629", done: "\u062A\u0645\u062A", absent: "\u063A\u064A\u0627\u0628", cancelled: "\u0645\u0644\u063A\u0627\u0629" };
  const ACTIONS = { insert: "\u0625\u0636\u0627\u0641\u0629", update: "\u062A\u0639\u062F\u064A\u0644", delete: "\u062D\u0630\u0641" };
  const ENTITIES = { children: "\u0637\u0641\u0644", guardians: "\u0648\u0644\u064A \u0623\u0645\u0631", notes: "\u0645\u0644\u0627\u062D\u0638\u0629", sessions: "\u062C\u0644\u0633\u0629", branches: "\u0641\u0631\u0639", profiles: "\u0645\u0648\u0638\u0641" };
  const ICON = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 21c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .8 3.4 2.8 4 6"/>',
    kids: '<circle cx="12" cy="7" r="3.5"/><path d="M5 21c.9-4 3.8-6 7-6s6.1 2 7 6"/>',
    clock: '<path d="M12 8v5l3 2"/><circle cx="12" cy="12" r="9"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    staff: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 11h18M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',
    shield: '<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    pin: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    out: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5M15 12H3"/>',
    in: '<path d="M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"/><path d="m14 17-5-5 5-5M9 12h12"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    warn: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.6 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z"/>',
    bolt: '<path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    back: '<path d="m9 6 6 6-6 6"/>',
    go: '<path d="m15 6-6 6 6 6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    log: '<path d="M4 6h16M4 12h10M4 18h7"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M4 19h16"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>'
  };
  const svg = (n, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${extra}>${ICON[n] || ""}</svg>`;
  const LOGO = '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="18" fill="#14634f"/><path d="M33 47V27M33 28C24 11 13 14 13 28c7-5 13-5 20 0Zm0 0c6-16 19-17 19-2-8-4-13-3-19 2Zm0-2c-7-10-4-17 3-18 7 9 4 14-3 18ZM24 49h18" fill="none" stroke="#f1f8e9" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const mem = {};
  const store = {
    getItem(k) {
      try {
        return window.localStorage.getItem(k);
      } catch (e) {
        return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null;
      }
    },
    setItem(k, v) {
      try {
        window.localStorage.setItem(k, v);
      } catch (e) {
        mem[k] = String(v);
      }
    },
    removeItem(k) {
      try {
        window.localStorage.removeItem(k);
      } catch (e) {
        delete mem[k];
      }
    }
  };
  const cfg = window.PALMKIDS_CONFIG || {};
  const S = { sb: null, session: null, profile: null, branches: [], branchId: null, children: [], staff: [], route: "today", arg: null, filter: "all", q: "", navOpen: false, token: 0 };
  const app = $("#app");
  const can = {
    addChild: () => ["admin", "manager", "reception"].includes(S.profile.role),
    session: () => ["admin", "manager"].includes(S.profile.role),
    note: () => ["admin", "manager", "teacher"].includes(S.profile.role),
    audit: () => ["admin", "manager"].includes(S.profile.role),
    admin: () => S.profile.role === "admin",
    reports: () => ["admin", "manager"].includes(S.profile.role)
  };
  function toast(msg, err) {
    const t = document.createElement("div");
    t.className = "toast" + (err ? " err" : "");
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), err ? 5e3 : 2800);
  }
  function errText(e) {
    const m = e && e.message || String(e);
    if (/row-level security|not allowed/i.test(m)) return "\u0645\u0634 \u0645\u0633\u0645\u0648\u062D \u0644\u0643 \u0628\u0627\u0644\u0639\u0645\u0644\u064A\u0629 \u062F\u064A.";
    if (/invalid movement/i.test(m)) return "\u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0641\u0644 \u0627\u062A\u063A\u064A\u0631\u062A. \u062D\u062F\u0651\u062B \u0627\u0644\u0635\u0641\u062D\u0629 \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A.";
    if (/Invalid login/i.test(m)) return "\u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u0623\u0648 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u0644\u0637.";
    if (/already registered/i.test(m)) return "\u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u062F\u0647 \u0645\u0633\u062C\u0644 \u0642\u0628\u0644 \u0643\u062F\u0647. \u0633\u062C\u0651\u0644 \u062F\u062E\u0648\u0644.";
    if (/Failed to fetch|NetworkError/i.test(m)) return "\u0645\u0641\u064A\u0634 \u0627\u062A\u0635\u0627\u0644 \u0628\u0627\u0644\u0625\u0646\u062A\u0631\u0646\u062A \u0623\u0648 \u0628\u0627\u0644\u062E\u0627\u062F\u0645.";
    return m;
  }
  function run(btn, fn) {
    return __async(this, null, function* () {
      if (btn) btn.disabled = true;
      try {
        return yield fn();
      } catch (e) {
        toast(errText(e), true);
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }
  const must = (r) => {
    if (r.error) throw r.error;
    return r.data;
  };
  function modal(title, body, onSubmit, submitLabel = "\u062D\u0641\u0638", opts = {}) {
    closeModal();
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `<form class="modal" style="${opts.wide ? "max-width:680px" : ""}"><h3>${esc(title)}</h3><div class="msg err hidden" id="m-err"></div>${body}<div class="modal-actions"><button class="btn btn-primary" type="submit">${esc(submitLabel)}</button><button class="btn btn-ghost" type="button" data-close>\u0625\u0644\u063A\u0627\u0621</button></div></form>`;
    document.body.appendChild(bg);
    bg.addEventListener("mousedown", (e) => {
      if (e.target === bg) closeModal();
    });
    $("[data-close]", bg).onclick = closeModal;
    const form = $("form", bg);
    if (opts.setup) opts.setup(form);
    form.addEventListener("submit", (e) => __async(null, null, function* () {
      e.preventDefault();
      const btn = $("button[type=submit]", form);
      btn.disabled = true;
      try {
        yield onSubmit(new FormData(form), form);
        closeModal();
      } catch (err) {
        const m = $("#m-err", form);
        m.textContent = errText(err);
        m.classList.remove("hidden");
        btn.disabled = false;
      }
    }));
    const first = $("input,select,textarea", form);
    if (first) first.focus();
    return form;
  }
  function closeModal() {
    $$(".modal-bg").forEach((m) => m.remove());
  }
  const field = (label, html) => `<label class="field"><span>${esc(label)}</span>${html}</label>`;
  const inp = (name, val = "", type = "text", extra = "") => `<input class="input" name="${name}" type="${type}" value="${esc(val)}" ${extra}>`;
  const sel = (name, opts, val = "", extra = "") => `<select class="input" name="${name}" ${extra}>${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(val) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  function boot() {
    return __async(this, null, function* () {
      if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY || !window.supabase) return renderSetup();
      S.sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storage: store, detectSessionInUrl: true } });
      S.sb.auth.onAuthStateChange((ev, session) => {
        if (ev === "PASSWORD_RECOVERY") {
          S.session = session;
          return renderRecovery();
        }
        if (ev === "SIGNED_OUT") {
          S.session = null;
          S.profile = null;
          renderAuth();
        }
      });
      const { data } = yield S.sb.auth.getSession();
      S.session = data.session;
      if (!S.session) return renderAuth();
      yield enter();
    });
  }
  function enter() {
    return __async(this, null, function* () {
      app.innerHTML = '<div class="loading">\u062C\u0627\u0631\u064D \u0627\u0644\u062A\u062D\u0645\u064A\u0644\u2026</div>';
      try {
        const me = must(yield S.sb.from("profiles").select("*").eq("id", S.session.user.id).maybeSingle());
        if (!me) return renderPending(null);
        S.profile = me;
        if (!me.active || !me.role) return renderPending(me);
        S.branches = must(yield S.sb.from("branches").select("*").order("name"));
        if (me.role === "admin") {
          const saved = store.getItem("pk_branch");
          S.branchId = S.branches.find((b) => b.id === saved) ? saved : S.branches[0] && S.branches[0].id || null;
        } else S.branchId = me.branch_id;
        if (!S.branchId && me.role !== "admin") return renderPending(me, "\u062D\u0633\u0627\u0628\u0643 \u0645\u0641\u0639\u0651\u0644 \u0644\u0643\u0646 \u0644\u0645 \u064A\u062A\u0645 \u0631\u0628\u0637\u0647 \u0628\u0641\u0631\u0639. \u0643\u0644\u0651\u0645 \u0645\u062F\u064A\u0631 \u0627\u0644\u0646\u0638\u0627\u0645.");
        yield loadStaff();
        window.addEventListener("hashchange", route);
        if (!location.hash) location.hash = "#/today";
        else route();
      } catch (e) {
        app.innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="msg err">${esc(errText(e))}</div><button class="btn btn-ghost btn-block" onclick="location.reload()">\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629</button></div></div>`;
      }
    });
  }
  function loadStaff() {
    return __async(this, null, function* () {
      const r = yield S.sb.rpc("staff_directory");
      S.staff = r.error ? [] : r.data;
    });
  }
  function loadChildren() {
    return __async(this, null, function* () {
      if (!S.branchId) {
        S.children = [];
        return;
      }
      S.children = must(yield S.sb.from("children").select("*").eq("branch_id", S.branchId).order("full_name"));
    });
  }
  function renderSetup() {
    app.innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="logo">${LOGO}<div><h2>\u0628\u0627\u0644\u0645 \u0643\u064A\u062F\u0632</h2><div class="sub">\u0627\u0644\u0625\u0639\u062F\u0627\u062F \u0644\u0645 \u064A\u0643\u062A\u0645\u0644</div></div></div><div class="msg info">\u0645\u0644\u0641 config.js \u0641\u0627\u0636\u064A. \u062D\u0637 \u0641\u064A\u0647 \u0631\u0627\u0628\u0637 \u0645\u0634\u0631\u0648\u0639 Supabase \u0648\u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0627\u0644\u0639\u0627\u0645 (anon) \u062D\u0633\u0628 \u0645\u0644\u0641 \u0627\u0644\u0625\u0639\u062F\u0627\u062F.</div></div></div>`;
  }
  function renderAuth(mode = "login", note = "") {
    app.innerHTML = `<div class="auth-wrap"><div class="auth-card">
      <div class="logo">${LOGO}<div><h2>\u0628\u0627\u0644\u0645 \u0643\u064A\u062F\u0632</h2><div class="sub">\u0625\u062F\u0627\u0631\u0629 \u0645\u0631\u0627\u0643\u0632 \u0627\u0644\u0631\u0639\u0627\u064A\u0629</div></div></div>
      <div class="tabs"><button type="button" data-m="login" class="${mode === "login" ? "on" : ""}">\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644</button><button type="button" data-m="signup" class="${mode === "signup" ? "on" : ""}">\u062D\u0633\u0627\u0628 \u062C\u062F\u064A\u062F</button></div>
      ${note ? `<div class="msg ok">${esc(note)}</div>` : ""}
      <div class="msg err hidden" id="a-err"></div>
      <form id="auth-form">
        ${mode === "signup" ? field("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644", inp("name", "", "text", 'required autocomplete="name"')) : ""}
        ${field("\u0627\u0644\u0625\u064A\u0645\u064A\u0644", inp("email", "", "email", 'required dir="ltr" autocomplete="email"'))}
        ${field("\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631", inp("password", "", "password", 'required minlength="8" dir="ltr" autocomplete="' + (mode === "login" ? "current-password" : "new-password") + '"'))}
        <button class="btn btn-primary btn-block" type="submit">${mode === "login" ? "\u062F\u062E\u0648\u0644" : "\u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u062D\u0633\u0627\u0628"}</button>
        ${mode === "login" ? '<div style="text-align:center;margin-top:14px"><button type="button" id="forgot" class="link-chip">\u0646\u0633\u064A\u062A \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631</button></div>' : '<p class="sub" style="margin-top:14px;text-align:center">\u0627\u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u062C\u062F\u064A\u062F \u0628\u064A\u062D\u062A\u0627\u062C \u062A\u0641\u0639\u064A\u0644 \u0645\u0646 \u0645\u062F\u064A\u0631 \u0627\u0644\u0646\u0638\u0627\u0645 \u0642\u0628\u0644 \u0645\u0627 \u064A\u0634\u0648\u0641 \u0623\u064A \u0628\u064A\u0627\u0646\u0627\u062A.</p>'}
      </form></div></div>`;
    $$(".tabs button").forEach((b) => b.onclick = () => renderAuth(b.dataset.m));
    const err = (m) => {
      const e = $("#a-err");
      e.textContent = m;
      e.classList.remove("hidden");
    };
    $("#auth-form").onsubmit = (ev) => __async(null, null, function* () {
      ev.preventDefault();
      const f = new FormData(ev.target), btn = $("button[type=submit]", ev.target);
      btn.disabled = true;
      try {
        if (mode === "login") {
          const r = yield S.sb.auth.signInWithPassword({ email: f.get("email").trim(), password: f.get("password") });
          if (r.error) throw r.error;
          S.session = r.data.session;
          yield enter();
        } else {
          const r = yield S.sb.auth.signUp({ email: f.get("email").trim(), password: f.get("password"), options: { data: { full_name: f.get("name").trim() } } });
          if (r.error) throw r.error;
          if (r.data.session) {
            S.session = r.data.session;
            yield enter();
          } else renderAuth("login", "\u062A\u0645 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u062D\u0633\u0627\u0628. \u0623\u0643\u0651\u062F \u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u0645\u0646 \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0644\u064A \u0648\u0635\u0644\u062A\u0643\u060C \u0648\u0628\u0639\u062F\u0647\u0627 \u0633\u062C\u0651\u0644 \u062F\u062E\u0648\u0644.");
        }
      } catch (e) {
        err(errText(e));
        btn.disabled = false;
      }
    });
    const fg = $("#forgot");
    if (fg) fg.onclick = () => __async(null, null, function* () {
      const email = $("input[name=email]").value.trim();
      if (!email) return err("\u0627\u0643\u062A\u0628 \u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u0627\u0644\u0623\u0648\u0644.");
      const r = yield S.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (r.error) return err(errText(r.error));
      renderAuth("login", "\u0644\u0648 \u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u0645\u0633\u062C\u0644\u060C \u0647\u062A\u0648\u0635\u0644\u0643 \u0631\u0633\u0627\u0644\u0629 \u0644\u062A\u063A\u064A\u064A\u0631 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631.");
    });
  }
  function renderRecovery() {
    app.innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="logo">${LOGO}<div><h2>\u0643\u0644\u0645\u0629 \u0645\u0631\u0648\u0631 \u062C\u062F\u064A\u062F\u0629</h2></div></div><div class="msg err hidden" id="a-err"></div><form id="rf">${field("\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u0627\u0644\u062C\u062F\u064A\u062F\u0629", inp("password", "", "password", 'required minlength="8" dir="ltr"'))}<button class="btn btn-primary btn-block">\u062D\u0641\u0638</button></form></div></div>`;
    $("#rf").onsubmit = (e) => __async(null, null, function* () {
      e.preventDefault();
      const r = yield S.sb.auth.updateUser({ password: new FormData(e.target).get("password") });
      if (r.error) {
        const m = $("#a-err");
        m.textContent = errText(r.error);
        m.classList.remove("hidden");
        return;
      }
      history.replaceState(null, "", location.pathname);
      yield enter();
    });
  }
  function renderPending(me, text) {
    app.innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="logo">${LOGO}<div><h2>\u0623\u0647\u0644\u0627\u064B ${esc(me ? me.full_name : "")}</h2><div class="sub">${esc(S.session.user.email)}</div></div></div>
      <div class="msg info">${esc(text || "\u062D\u0633\u0627\u0628\u0643 \u0641\u064A \u0627\u0646\u062A\u0638\u0627\u0631 \u0627\u0644\u062A\u0641\u0639\u064A\u0644 \u0645\u0646 \u0645\u062F\u064A\u0631 \u0627\u0644\u0646\u0638\u0627\u0645. \u0623\u0648\u0644 \u0645\u0627 \u064A\u062A\u0641\u0639\u0651\u0644 \u0648\u064A\u062A\u062D\u062F\u062F \u0641\u0631\u0639\u0643 \u0648\u0635\u0644\u0627\u062D\u064A\u062A\u0643 \u0647\u062A\u0642\u062F\u0631 \u062A\u062F\u062E\u0644.")}</div>
      <button class="btn btn-ghost btn-block" id="re">\u062A\u062D\u062F\u064A\u062B</button>
      <button class="btn btn-ghost btn-block" id="lo" style="margin-top:10px">\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C</button></div></div>`;
    $("#re").onclick = enter;
    $("#lo").onclick = () => __async(null, null, function* () {
      yield S.sb.auth.signOut();
    });
  }
  function navItems() {
    const n = [["today", "\u064A\u0648\u0645 \u0627\u0644\u0641\u0631\u0639", "home"], ["attendance", "\u062D\u0636\u0648\u0631 \u0627\u0644\u0623\u0637\u0641\u0627\u0644", "users"], ["children", "\u0627\u0644\u0623\u0637\u0641\u0627\u0644", "kids"], ["sessions", "\u0627\u0644\u062C\u0644\u0633\u0627\u062A \u0648\u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062C", "clock"]];
    if (can.reports()) n.push(["reports", "\u0627\u0644\u0645\u0624\u0634\u0631\u0627\u062A \u0648\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631", "chart"]);
    if (can.admin()) n.push(["staff", "\u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646", "staff"], ["branches", "\u0627\u0644\u0641\u0631\u0648\u0639", "pin"]);
    if (can.audit()) n.push(["audit", "\u0633\u062C\u0644 \u0627\u0644\u0639\u0645\u0644\u064A\u0627\u062A", "shield"]);
    return n;
  }
  function shell(inner) {
    const items = navItems();
    const br = S.branches.find((b) => b.id === S.branchId);
    const mobile = items.slice(0, 5);
    return `<div class="shell">
      <aside class="sidebar">
        <div class="brand">${LOGO}<div><div class="brand-name">\u0628\u0627\u0644\u0645 \u0643\u064A\u062F\u0632</div><div class="brand-sub">\u0625\u062F\u0627\u0631\u0629 \u0645\u0631\u0627\u0643\u0632 \u0627\u0644\u0631\u0639\u0627\u064A\u0629</div></div></div>
        <div class="nav-label">\u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0641\u0631\u0639</div>
        ${items.map(([r, l, i]) => `<button class="nav-item ${S.route === r ? "active" : ""}" data-go="${r}">${svg(i)}${esc(l)}</button>`).join("")}
        <div class="sidebar-foot"><button class="nav-item" data-act="logout">${svg("logout")}\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C</button></div>
      </aside>
      <div class="main">
        <header class="topbar">
          <div class="brand-mini">${LOGO}<b>\u0628\u0627\u0644\u0645 \u0643\u064A\u062F\u0632</b></div>
          ${can.admin() && S.branches.length ? `<select class="branch-btn" id="branch-sel">${S.branches.map((b) => `<option value="${esc(b.id)}" ${b.id === S.branchId ? "selected" : ""}>${esc(b.name)}</option>`).join("")}</select>` : `<span class="branch-btn">${svg("pin")}${esc(br ? br.name : "\u0628\u062F\u0648\u0646 \u0641\u0631\u0639")}</span>`}
          <div class="search-pill" style="max-width:420px"><span style="display:flex">${svg("search")}</span><input id="gsearch" class="input" style="border:none;padding:0;box-shadow:none;background:none" placeholder="\u0628\u062D\u062B \u0639\u0646 \u0637\u0641\u0644\u2026"></div>
          <div style="margin-inline-start:auto"></div>
          <button class="staff-chip" data-act="logout" title="\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C"><span class="avatar">${esc(initials(S.profile.full_name))}</span><span class="who"><b>${esc(S.profile.full_name)}</b><span>${esc(ROLES[S.profile.role])}</span></span></button>
        </header>
        <div class="content" id="view">${inner}</div>
      </div>
      <nav class="mobile-nav">${mobile.map(([r, l, i]) => `<button data-go="${r}" class="${S.route === r ? "active" : ""}">${svg(i)}${esc(l.split(" ")[0])}</button>`).join("")}${items.length > 5 ? `<button data-act="more">${svg("menu")}\u0627\u0644\u0645\u0632\u064A\u062F</button>` : ""}</nav>
    </div>`;
  }
  function route() {
    return __async(this, null, function* () {
      if (!S.profile || !S.profile.active) return;
      const h = (location.hash || "#/today").replace(/^#\//, "").split("/");
      S.route = h[0] || "today";
      S.arg = h[1] || null;
      const tok = ++S.token;
      const valid = navItems().map((n) => n[0]).concat(["child"]);
      if (!valid.includes(S.route)) {
        location.hash = "#/today";
        return;
      }
      app.innerHTML = shell('<div class="loading">\u062C\u0627\u0631\u064D \u0627\u0644\u062A\u062D\u0645\u064A\u0644\u2026</div>');
      bindShell();
      if (!S.branchId && !["branches", "staff"].includes(S.route)) {
        $("#view").innerHTML = `<div class="card empty">\u0644\u0627 \u064A\u0648\u062C\u062F \u0641\u0631\u0639 \u0628\u0639\u062F. ${can.admin() ? "\u0623\u0636\u0641 \u0623\u0648\u0644 \u0641\u0631\u0639 \u0645\u0646 \u0635\u0641\u062D\u0629 \u0627\u0644\u0641\u0631\u0648\u0639." : ""}</div>`;
        if (can.admin()) $("#view").innerHTML += `<div style="text-align:center;margin-top:14px"><button class="btn btn-primary" data-go="branches">\u0625\u0636\u0627\u0641\u0629 \u0641\u0631\u0639</button></div>`;
        return;
      }
      try {
        if (!["branches", "staff", "audit"].includes(S.route)) yield loadChildren();
        if (tok !== S.token) return;
        const fn = { today: vToday, attendance: vAttendance, children: vChildren, child: vChild, sessions: vSessions, reports: vReports, staff: vStaff, branches: vBranches, audit: vAudit }[S.route];
        const html = yield fn();
        if (tok !== S.token) return;
        $("#view").innerHTML = html;
        afterRender();
      } catch (e) {
        $("#view").innerHTML = `<div class="card"><div class="msg err">${esc(errText(e))}</div><button class="btn btn-ghost" onclick="location.reload()">\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629</button></div>`;
      }
    });
  }
  function rerender() {
    return route();
  }
  function bindShell() {
    const bs = $("#branch-sel");
    if (bs) bs.onchange = () => {
      S.branchId = bs.value;
      store.setItem("pk_branch", S.branchId);
      route();
    };
    const gs = $("#gsearch");
    if (gs) gs.onkeydown = (e) => {
      if (e.key === "Enter") {
        S.q = gs.value.trim();
        location.hash = "#/children";
        if (S.route === "children") route();
      }
    };
  }
  document.addEventListener("click", (e) => __async(null, null, function* () {
    const g = e.target.closest("[data-go]");
    if (g) {
      e.preventDefault();
      const r = g.dataset.go;
      location.hash = "#/" + r;
      return;
    }
    const a = e.target.closest("[data-act]");
    if (!a) {
      const row = e.target.closest("[data-child]");
      if (row && !e.target.closest("button")) location.hash = "#/child/" + row.dataset.child;
      return;
    }
    const act = a.dataset.act, id = a.dataset.id;
    if (act === "logout") {
      yield S.sb.auth.signOut();
      location.hash = "";
      renderAuth();
    } else if (act === "more") moreMenu();
    else if (act === "move") moveModal(id, a.dataset.kind);
    else if (act === "add-child") childModal();
    else if (act === "edit-child") childModal(S.children.find((c) => c.id === id) || null, true);
    else if (act === "archive-child") archiveChild(id, a.dataset.to);
    else if (act === "add-note") noteModal(id);
    else if (act === "del-note") delNote(id);
    else if (act === "add-session") sessionModal(a.dataset.child || null);
    else if (act === "sess-status") setSession(id, a.dataset.s);
    else if (act === "del-session") delSession(id);
    else if (act === "filter") {
      S.filter = a.dataset.f;
      rerender();
    } else if (act === "save-staff") saveStaff(id, a);
    else if (act === "add-branch") branchModal();
    else if (act === "edit-branch") branchModal(S.branches.find((b) => b.id === id));
    else if (act === "export") exportCSV();
    else if (act === "range") {
      S.range = Number(a.dataset.r);
      rerender();
    } else if (act === "back") history.back();
  }));
  function moreMenu() {
    const items = navItems().slice(4);
    modal("\u0627\u0644\u0645\u0632\u064A\u062F", `<div style="display:grid;gap:8px">${items.map(([r, l, i]) => `<button type="button" class="btn btn-ghost" data-go="${r}" onclick="document.querySelector('.modal-bg').remove()">${svg(i)}${esc(l)}</button>`).join("")}<button type="button" class="btn btn-ghost" data-act="logout">${svg("logout")}\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C</button></div>`, () => __async(null, null, function* () {
    }), "\u0625\u063A\u0644\u0627\u0642");
  }
  const childName = (id) => {
    const c = S.children.find((x) => x.id === id);
    return c ? c.full_name : "\u2014";
  };
  const staffName = (id) => {
    const s = S.staff.find((x) => x.id === id);
    return s ? s.full_name : "\u2014";
  };
  const active = () => S.children.filter((c) => c.status === "active");
  function dayRange(d) {
    const a = new Date(d);
    a.setHours(0, 0, 0, 0);
    const b = new Date(a);
    b.setDate(b.getDate() + 1);
    return [a.toISOString(), b.toISOString()];
  }
  function vToday() {
    return __async(this, null, function* () {
      const [from, to] = dayRange(/* @__PURE__ */ new Date());
      const since = /* @__PURE__ */ new Date();
      since.setHours(0, 0, 0, 0);
      since.setDate(since.getDate() - 6);
      const [sess, mov] = yield Promise.all([
        S.sb.from("sessions").select("*").eq("branch_id", S.branchId).gte("starts_at", from).lt("starts_at", to).order("starts_at"),
        S.sb.from("movements").select("kind,at").eq("branch_id", S.branchId).gte("at", since.toISOString())
      ]);
      const ss = must(sess), mv = must(mov);
      const kids = active();
      const inside = kids.filter((c) => c.presence === "in");
      const day = inside.filter((c) => c.care_type === "day").length, res = inside.length - day;
      const perm = kids.filter((c) => c.presence === "permission");
      const now = Date.now();
      const sState = (s) => {
        const st = new Date(s.starts_at).getTime(), en = st + s.duration_min * 6e4;
        if (s.status === "done") return ["done", "\u062A\u0645\u062A"];
        if (s.status === "absent") return ["absent", "\u063A\u064A\u0627\u0628"];
        if (s.status === "cancelled") return ["next", "\u0645\u0644\u063A\u0627\u0629"];
        if (now >= st && now < en) return ["now", "\u062C\u0627\u0631\u064D \u0627\u0644\u0622\u0646"];
        if (now >= en) return ["late", "\u0644\u0645 \u062A\u064F\u0633\u062C\u064E\u0651\u0644"];
        return ["next", "\u0642\u0627\u062F\u0645\u0629"];
      };
      const late = ss.filter((s) => sState(s)[0] === "late");
      const follow = [];
      perm.forEach((c) => follow.push(`<div class="follow-item" data-child="${esc(c.id)}" style="cursor:pointer"><span class="f-icon">${svg("out")}</span><div><b>${esc(c.full_name)}</b><span>\u062E\u0627\u0631\u062C \u0627\u0644\u0641\u0631\u0639 \u0628\u0625\u0630\u0646 \xB7 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0639\u0648\u062F\u0629</span></div><span class="go">${svg("go")}</span></div>`));
      if (late.length) follow.push(`<div class="follow-item" data-go="sessions" style="cursor:pointer"><span class="f-icon">${svg("clock")}</span><div><b>${late.length} \u062C\u0644\u0633\u0629 \u0644\u0645 \u062A\u064F\u0633\u062C\u064E\u0651\u0644 \u062D\u0627\u0644\u062A\u0647\u0627</b><span>\u0631\u0627\u062C\u0639 \u0627\u0644\u062C\u0644\u0633\u0627\u062A \u0627\u0644\u0644\u064A \u0648\u0642\u062A\u0647\u0627 \u0639\u062F\u0651\u0649</span></div><span class="go">${svg("go")}</span></div>`);
      const tl = ss.length ? ss.map((s) => {
        const [k, l] = sState(s);
        return `<div class="tl-item ${k === "done" ? "done" : k === "now" ? "now" : ""}"><div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div><div class="tl-body"><div class="tl-top"><span class="tl-title">${esc(s.title)}</span><span class="tl-time">${fmtTime(s.starts_at)}</span><span class="tl-state ${k}">${l}</span></div><div class="tl-meta">${esc(childName(s.child_id))}${s.therapist_id ? " \xB7 " + esc(staffName(s.therapist_id)) : ""}</div></div></div>`;
      }).join("") : '<div class="empty">\u0644\u0627 \u062A\u0648\u062C\u062F \u062C\u0644\u0633\u0627\u062A \u0627\u0644\u064A\u0648\u0645.</div>';
      const br = S.branches.find((b) => b.id === S.branchId);
      return `<div class="page-head"><div><div class="eyebrow">${fmtDate(/* @__PURE__ */ new Date())}</div><h1>\u064A\u0648\u0645 \u0627\u0644\u0641\u0631\u0639</h1><div class="page-sub">${esc(S.profile.full_name)} \xB7 ${esc(br ? br.name : "")}</div></div>
      <div class="head-actions"><button class="btn btn-ghost" data-go="sessions">${svg("cal")}\u0628\u0631\u0646\u0627\u0645\u062C \u0627\u0644\u064A\u0648\u0645</button><button class="btn btn-primary" data-go="attendance">${svg("out")}\u062A\u0633\u062C\u064A\u0644 \u062D\u0631\u0643\u0629</button></div></div>
      <div class="grid grid-top">
        <div class="card hero"><div class="card-head"><div class="card-title"><span class="t-icon">${svg("users")}</span>\u0627\u0644\u0623\u0637\u0641\u0627\u0644 \u062F\u0627\u062E\u0644 \u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0622\u0646</div><button class="link-chip" data-go="attendance">\u0643\u0634\u0641 \u0627\u0644\u0623\u0633\u0645\u0627\u0621</button></div>
          <div class="hero-body"><div><div class="hero-num">${inside.length}</div>
          <div class="hero-bar">${inside.length ? `<i style="width:${day / inside.length * 100}%;background:#2b9575"></i><i style="width:${res / inside.length * 100}%;background:var(--gold)"></i>` : ""}</div>
          <div class="hero-split"><span class="seg"><span class="dot" style="background:#2b9575"></span>${day} \u0631\u0639\u0627\u064A\u0629 \u0646\u0647\u0627\u0631\u064A\u0629</span><span class="seg"><span class="dot" style="background:var(--gold)"></span>${res} \u0625\u0642\u0627\u0645\u0629 \u062F\u0627\u062E\u0644\u064A\u0629</span></div>
          <div class="hero-split"><span class="seg">\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0645\u0633\u062C\u0644\u064A\u0646: ${kids.length}</span></div></div><div class="hero-logo">${LOGO}</div></div></div>
        <div class="card"><div class="card-head"><div class="card-title"><span class="t-icon gold">${svg("warn")}</span>\u064A\u062D\u062A\u0627\u062C \u0645\u062A\u0627\u0628\u0639\u0629</div><span class="count-badge ${follow.length ? "warn" : ""}">${follow.length}</span></div>${follow.join("") || '<div class="empty">\u0643\u0644 \u0634\u064A\u0621 \u062A\u0645\u0627\u0645.</div>'}</div>
      </div>
      <div class="card" style="margin-bottom:18px"><div class="card-head"><div class="card-title"><span class="t-icon">${svg("bolt")}</span>\u0648\u0635\u0648\u0644 \u0633\u0631\u064A\u0639</div></div>
        <div class="tiles">
          <button class="tile" data-go="attendance"><span class="t-icon">${svg("users")}</span>\u062D\u0636\u0648\u0631 \u0627\u0644\u0623\u0637\u0641\u0627\u0644</button>
          <button class="tile" data-go="sessions"><span class="t-icon">${svg("cal")}</span>\u062C\u0644\u0633\u0627\u062A \u0627\u0644\u064A\u0648\u0645</button>
          <button class="tile" data-go="children"><span class="t-icon">${svg("kids")}</span>\u0627\u0644\u0623\u0637\u0641\u0627\u0644</button>
          ${can.addChild() ? `<button class="tile" data-act="add-child"><span class="t-icon">${svg("plus")}</span>\u0637\u0641\u0644 \u062C\u062F\u064A\u062F</button>` : ""}
          ${can.reports() ? `<button class="tile" data-go="reports"><span class="t-icon">${svg("chart")}</span>\u0627\u0644\u0645\u0624\u0634\u0631\u0627\u062A</button>` : ""}
          ${can.audit() ? `<button class="tile" data-go="audit"><span class="t-icon">${svg("shield")}</span>\u0633\u062C\u0644 \u0627\u0644\u0639\u0645\u0644\u064A\u0627\u062A</button>` : ""}
        </div></div>
      <div class="grid grid-mid">
        <div class="card"><div class="card-head"><div class="card-title"><span class="t-icon">${svg("clock")}</span>\u0628\u0631\u0646\u0627\u0645\u062C \u0627\u0644\u064A\u0648\u0645</div><span class="count-badge">${ss.length}</span></div><div class="timeline">${tl}</div></div>
        <div class="card"><div class="card-head"><div class="card-title"><span class="t-icon">${svg("chart")}</span>\u062D\u0631\u0643\u0629 \u0622\u062E\u0631 7 \u0623\u064A\u0627\u0645</div></div>${chart(mv, 7)}</div>
      </div>`;
    });
  }
  function chart(mv, days) {
    const keys = [], map = {};
    for (let i = days - 1; i >= 0; i--) {
      const d = /* @__PURE__ */ new Date();
      d.setDate(d.getDate() - i);
      const k = dayKey(d);
      keys.push([k, d]);
      map[k] = [0, 0];
    }
    mv.forEach((m) => {
      const k = dayKey(m.at);
      if (!map[k]) return;
      if (m.kind === "arrive" || m.kind === "return") map[k][0]++;
      else map[k][1]++;
    });
    const max = Math.max.apply(null, [1].concat(Object.keys(map).reduce(function(a, k) {
      return a.concat(map[k]);
    }, [])));
    const tin = keys.reduce((a, [k]) => a + map[k][0], 0), tout = keys.reduce((a, [k]) => a + map[k][1], 0);
    const lbl = (d) => days > 10 ? d.getDate() : d.toLocaleDateString(LOC, { weekday: "short" });
    return `<div class="chart-wrap">${keys.map(([k, d], i) => `<div class="chart-col ${i === keys.length - 1 ? "today" : ""}"><div class="chart-bars"><div class="bar in" style="height:${Math.max(map[k][0] ? 4 : 0, map[k][0] / max * 100)}%">${days <= 10 && map[k][0] ? `<span>${map[k][0]}</span>` : ""}</div><div class="bar out" style="height:${Math.max(map[k][1] ? 4 : 0, map[k][1] / max * 100)}%">${days <= 10 && map[k][1] ? `<span>${map[k][1]}</span>` : ""}</div></div><div class="chart-day">${lbl(d)}</div></div>`).join("")}</div>
      <div class="legend"><span class="seg"><span class="dot" style="background:var(--emerald)"></span>\u0648\u0635\u0648\u0644 \u0648\u0639\u0648\u062F\u0629 <b>${tin}</b></span><span class="seg"><span class="dot" style="background:var(--gold)"></span>\u0645\u063A\u0627\u062F\u0631\u0629 \u0648\u062E\u0631\u0648\u062C <b>${tout}</b></span></div>`;
  }
  function vAttendance() {
    return __async(this, null, function* () {
      const kids = active();
      const cnt = { in: 0, out: 0, permission: 0 };
      kids.forEach((c) => cnt[c.presence]++);
      const q = S.q.toLowerCase();
      const list = kids.filter((c) => (S.filter === "all" || c.presence === S.filter) && (!q || c.full_name.toLowerCase().includes(q)));
      const btns = (c) => {
        const b = (k, l, cls) => `<button class="btn btn-sm ${cls}" data-act="move" data-kind="${k}" data-id="${esc(c.id)}">${l}</button>`;
        if (c.presence === "out") return b("arrive", "\u062A\u0633\u062C\u064A\u0644 \u0648\u0635\u0648\u0644", "btn-green");
        if (c.presence === "in") return b("leave", "\u0627\u0633\u062A\u0644\u0627\u0645 \u0627\u0644\u0637\u0641\u0644", "btn-primary") + b("permission_out", "\u062E\u0631\u0648\u062C \u0628\u0625\u0630\u0646", "btn-gold");
        return b("return", "\u062A\u0633\u062C\u064A\u0644 \u0639\u0648\u062F\u0629", "btn-green");
      };
      const row = (c) => `<div class="kid-row click" data-child="${esc(c.id)}">${avatar(c.full_name)}<div class="kid-meta"><b>${esc(c.full_name)}</b><span>${CARE[c.care_type]}${c.birth_date ? " \xB7 " + age(c.birth_date) : ""}</span></div><span class="pill ${c.presence === "in" ? "in" : c.presence === "out" ? "out" : "perm"}">${PRES[c.presence]}</span><div class="row-actions">${btns(c)}</div></div>`;
      return `<div class="page-head"><div><div class="eyebrow">${fmtDate(/* @__PURE__ */ new Date())}</div><h1>\u062D\u0636\u0648\u0631 \u0627\u0644\u0623\u0637\u0641\u0627\u0644</h1></div><div class="head-actions">${can.addChild() ? `<button class="btn btn-primary" data-act="add-child">${svg("plus")}\u0637\u0641\u0644 \u062C\u062F\u064A\u062F</button>` : ""}</div></div>
      <div class="stats-row">
        <div class="stat"><span class="s-icon green">${svg("in")}</span><div><b>${cnt.in}</b><span>\u062F\u0627\u062E\u0644 \u0627\u0644\u0641\u0631\u0639</span></div></div>
        <div class="stat"><span class="s-icon amber">${svg("out")}</span><div><b>${cnt.permission}</b><span>\u062E\u0627\u0631\u062C \u0628\u0625\u0630\u0646</span></div></div>
        <div class="stat"><span class="s-icon red">${svg("home")}</span><div><b>${cnt.out}</b><span>\u062E\u0627\u0631\u062C \u0627\u0644\u0641\u0631\u0639</span></div></div></div>
      <div class="chips">${[["all", "\u0627\u0644\u0643\u0644"], ["in", "\u062F\u0627\u062E\u0644"], ["permission", "\u0628\u0625\u0630\u0646"], ["out", "\u062E\u0627\u0631\u062C"]].map(([f, l]) => `<button class="chip ${S.filter === f ? "on" : ""}" data-act="filter" data-f="${f}">${l}</button>`).join("")}</div>
      <div class="toolbar"><div class="search-pill">${svg("search")}<input class="input" id="list-search" style="border:none;padding:0;box-shadow:none;background:none" placeholder="\u0628\u062D\u062B \u0628\u0627\u0644\u0627\u0633\u0645\u2026" value="${esc(S.q)}"></div></div>
      <div class="card" style="padding:8px">${list.length ? list.map(row).join("") : '<div class="empty">\u0644\u0627 \u064A\u0648\u062C\u062F \u0623\u0637\u0641\u0627\u0644 \u0645\u0637\u0627\u0628\u0642\u064A\u0646.</div>'}</div>`;
    });
  }
  function moveModal(id, kind) {
    return __async(this, null, function* () {
      const c = S.children.find((x) => x.id === id) || (S.child && S.child.id === id ? S.child : null);
      if (!c) return;
      let gs = [];
      if (kind === "leave") gs = must(yield S.sb.from("guardians").select("*").eq("child_id", id).eq("can_pickup", true).order("name"));
      const titles = { arrive: "\u062A\u0633\u062C\u064A\u0644 \u0648\u0635\u0648\u0644", leave: "\u0627\u0633\u062A\u0644\u0627\u0645 \u0627\u0644\u0637\u0641\u0644", permission_out: "\u062E\u0631\u0648\u062C \u0628\u0625\u0630\u0646", return: "\u062A\u0633\u062C\u064A\u0644 \u0639\u0648\u062F\u0629" };
      let body = `<p class="page-sub" style="margin:-8px 0 16px">${esc(c.full_name)}</p>`;
      if (kind === "leave") {
        body += field("\u0627\u0644\u0645\u0633\u062A\u0644\u0650\u0645", sel("who", gs.map((g) => [g.name, g.name + (g.relation ? " (" + g.relation + ")" : "")]).concat([["__other", "\u0634\u062E\u0635 \u0622\u062E\u0631\u2026"]]), gs[0] ? gs[0].name : "__other"));
        body += `<div id="other-wrap" class="${gs[0] ? "hidden" : ""}">${field("\u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u0644\u0650\u0645", inp("other", ""))}</div>`;
        if (!gs.length) body += '<div class="msg info">\u0644\u0627 \u064A\u0648\u062C\u062F \u0648\u0644\u064A \u0623\u0645\u0631 \u0645\u0635\u0631\u0651\u062D \u0644\u0647 \u0628\u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645. \u0623\u0636\u0641\u0647\u0645 \u0645\u0646 \u0645\u0644\u0641 \u0627\u0644\u0637\u0641\u0644.</div>';
      }
      if (kind === "permission_out") body += field("\u062C\u0647\u0629 / \u0633\u0628\u0628 \u0627\u0644\u062E\u0631\u0648\u062C", inp("person", "", "text", 'required placeholder="\u0645\u062B\u0627\u0644: \u0645\u0648\u0639\u062F \u0637\u0628\u064A\u0628 \u0645\u0639 \u0627\u0644\u0623\u0628"'));
      body += field("\u0645\u0644\u0627\u062D\u0638\u0629 (\u0627\u062E\u062A\u064A\u0627\u0631\u064A)", inp("note", ""));
      modal(titles[kind], body, (f) => __async(null, null, function* () {
        let person = null;
        if (kind === "leave") {
          person = f.get("who") === "__other" ? (f.get("other") || "").trim() : f.get("who");
          if (!person) throw new Error("\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u0644\u0650\u0645.");
        }
        if (kind === "permission_out") person = (f.get("person") || "").trim();
        must(yield S.sb.rpc("record_movement", { p_child: id, p_kind: kind, p_person: person, p_note: (f.get("note") || "").trim() || null }));
        toast("\u062A\u0645 \u062A\u0633\u062C\u064A\u0644 " + KIND[kind]);
        yield rerender();
      }), "\u062A\u0623\u0643\u064A\u062F", { setup: (form) => {
        const w = $("select[name=who]", form);
        if (w) w.onchange = () => $("#other-wrap", form).classList.toggle("hidden", w.value !== "__other");
      } });
    });
  }
  function vChildren() {
    return __async(this, null, function* () {
      const q = S.q.toLowerCase();
      const showArch = S.filter === "archived";
      const list = S.children.filter((c) => (showArch ? c.status === "archived" : c.status === "active") && (!q || c.full_name.toLowerCase().includes(q)));
      return `<div class="page-head"><div><h1>\u0627\u0644\u0623\u0637\u0641\u0627\u0644</h1><div class="page-sub">${active().length} \u0637\u0641\u0644 \u0645\u0633\u062C\u0644</div></div><div class="head-actions">${can.addChild() ? `<button class="btn btn-primary" data-act="add-child">${svg("plus")}\u0637\u0641\u0644 \u062C\u062F\u064A\u062F</button>` : ""}</div></div>
      <div class="chips"><button class="chip ${!showArch ? "on" : ""}" data-act="filter" data-f="all">\u0627\u0644\u0646\u0634\u0637\u064A\u0646</button><button class="chip ${showArch ? "on" : ""}" data-act="filter" data-f="archived">\u0627\u0644\u0645\u0624\u0631\u0634\u0641\u064A\u0646</button></div>
      <div class="toolbar"><div class="search-pill">${svg("search")}<input class="input" id="list-search" style="border:none;padding:0;box-shadow:none;background:none" placeholder="\u0628\u062D\u062B \u0628\u0627\u0644\u0627\u0633\u0645\u2026" value="${esc(S.q)}"></div></div>
      <div class="card" style="padding:8px">${list.length ? list.map((c) => `<div class="kid-row click" data-child="${esc(c.id)}">${avatar(c.full_name)}<div class="kid-meta"><b>${esc(c.full_name)}</b><span>${CARE[c.care_type]}${c.birth_date ? " \xB7 " + age(c.birth_date) : ""}${c.allergies ? " \xB7 \u062D\u0633\u0627\u0633\u064A\u0629" : ""}</span></div><span class="pill ${c.presence === "in" ? "in" : c.presence === "out" ? "out" : "perm"}">${PRES[c.presence]}</span><span class="go">${svg("go")}</span></div>`).join("") : '<div class="empty">\u0644\u0627 \u064A\u0648\u062C\u062F \u0623\u0637\u0641\u0627\u0644.</div>'}</div>`;
    });
  }
  function guardRow(g = {}) {
    return `<div class="guard-row" data-gid="${esc(g.id || "")}"><input class="input" data-g="name" placeholder="\u0627\u0633\u0645 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631" value="${esc(g.name || "")}"><input class="input" data-g="relation" placeholder="\u0627\u0644\u0635\u0644\u0629" value="${esc(g.relation || "")}"><input class="input" data-g="phone" dir="ltr" placeholder="\u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644" value="${esc(g.phone || "")}"><label><input type="checkbox" data-g="can_pickup" ${g.can_pickup === false ? "" : "checked"}>\u0627\u0633\u062A\u0644\u0627\u0645</label><button type="button" class="btn btn-sm btn-danger" data-rm>\u062D\u0630\u0641</button></div>`;
  }
  function childModal(child, edit) {
    return __async(this, null, function* () {
      let gs = [];
      if (child) gs = must(yield S.sb.from("guardians").select("*").eq("child_id", child.id).order("created_at"));
      const c = child || {};
      const body = `<div class="form-grid">${field("\u0627\u0633\u0645 \u0627\u0644\u0637\u0641\u0644", inp("full_name", c.full_name || "", "text", "required"))}${field("\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F", inp("birth_date", c.birth_date || "", "date"))}
      ${field("\u0627\u0644\u0646\u0648\u0639", sel("gender", [["", "\u2014"], ["male", "\u0630\u0643\u0631"], ["female", "\u0623\u0646\u062B\u0649"]], c.gender || ""))}${field("\u0646\u0648\u0639 \u0627\u0644\u0631\u0639\u0627\u064A\u0629", sel("care_type", [["day", CARE.day], ["residential", CARE.residential]], c.care_type || "day"))}</div>
      ${field("\u062D\u0633\u0627\u0633\u064A\u0629", inp("allergies", c.allergies || ""))}${field("\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0637\u0628\u064A\u0629", `<textarea class="input" name="medical_notes">${esc(c.medical_notes || "")}</textarea>`)}
      <div class="nav-label" style="color:var(--muted);margin:6px 0 8px">\u0623\u0648\u0644\u064A\u0627\u0621 \u0627\u0644\u0623\u0645\u0648\u0631 \u0648\u0627\u0644\u0645\u0635\u0631\u0651\u062D \u0644\u0647\u0645 \u0628\u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645</div><div id="guards">${(gs.length ? gs : [{}]).map(guardRow).join("")}</div>
      <button type="button" class="btn btn-ghost btn-sm" id="add-guard" style="margin-bottom:16px">${svg("plus")}\u0648\u0644\u064A \u0623\u0645\u0631 \u0622\u062E\u0631</button>`;
      modal(child ? "\u062A\u0639\u062F\u064A\u0644 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0637\u0641\u0644" : "\u0637\u0641\u0644 \u062C\u062F\u064A\u062F", body, (f, form) => __async(null, null, function* () {
        const rec = { full_name: f.get("full_name").trim(), birth_date: f.get("birth_date") || null, gender: f.get("gender") || null, care_type: f.get("care_type"), allergies: (f.get("allergies") || "").trim() || null, medical_notes: (f.get("medical_notes") || "").trim() || null };
        let cid;
        if (child) {
          must(yield S.sb.from("children").update(rec).eq("id", child.id));
          cid = child.id;
        } else {
          const r = must(yield S.sb.from("children").insert(__spreadProps(__spreadValues({}, rec), { branch_id: S.branchId })).select("id").single());
          cid = r.id;
        }
        const rows = $$(".guard-row", form).map((r) => ({ id: r.dataset.gid, name: $("[data-g=name]", r).value.trim(), relation: $("[data-g=relation]", r).value.trim() || null, phone: $("[data-g=phone]", r).value.trim() || null, can_pickup: $("[data-g=can_pickup]", r).checked })).filter((r) => r.name);
        const keep = rows.filter((r) => r.id).map((r) => r.id);
        for (const g of gs) if (!keep.includes(g.id)) must(yield S.sb.from("guardians").delete().eq("id", g.id));
        for (const r of rows) {
          const _a = r, { id } = _a, rest = __objRest(_a, ["id"]);
          if (id) must(yield S.sb.from("guardians").update(rest).eq("id", id));
          else must(yield S.sb.from("guardians").insert(__spreadProps(__spreadValues({}, rest), { child_id: cid, branch_id: S.branchId })));
        }
        toast("\u062A\u0645 \u0627\u0644\u062D\u0641\u0638");
        if (!child) location.hash = "#/child/" + cid;
        else yield rerender();
      }), "\u062D\u0641\u0638", { wide: true, setup: (form) => {
        $("#add-guard", form).onclick = () => $("#guards", form).insertAdjacentHTML("beforeend", guardRow());
        form.addEventListener("click", (e) => {
          const rm = e.target.closest("[data-rm]");
          if (rm) rm.closest(".guard-row").remove();
        });
      } });
    });
  }
  function archiveChild(id, to) {
    return __async(this, null, function* () {
      if (!confirm(to === "archived" ? "\u0623\u0631\u0634\u0641\u0629 \u0627\u0644\u0637\u0641\u0644\u061F \u0647\u064A\u062E\u062A\u0641\u064A \u0645\u0646 \u0627\u0644\u0643\u0634\u0648\u0641 \u0627\u0644\u0646\u0634\u0637\u0629 \u0648\u062A\u0641\u0636\u0644 \u0628\u064A\u0627\u0646\u0627\u062A\u0647 \u0645\u062D\u0641\u0648\u0638\u0629." : "\u0627\u0633\u062A\u0631\u062C\u0627\u0639 \u0627\u0644\u0637\u0641\u0644\u061F")) return;
      yield run(null, () => __async(null, null, function* () {
        const c = S.children.find((x) => x.id === id);
        if (to === "archived" && c && c.presence !== "out") throw new Error("\u0633\u062C\u0651\u0644 \u0645\u063A\u0627\u062F\u0631\u0629 \u0627\u0644\u0637\u0641\u0644 \u0627\u0644\u0623\u0648\u0644.");
        must(yield S.sb.from("children").update({ status: to }).eq("id", id));
        toast("\u062A\u0645");
        location.hash = "#/children";
        if (S.route === "children") rerender();
      }));
    });
  }
  function vChild() {
    return __async(this, null, function* () {
      const id = S.arg;
      const c = must(yield S.sb.from("children").select("*").eq("id", id).maybeSingle());
      if (!c) return '<div class="card empty">\u0627\u0644\u0637\u0641\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F.</div>';
      S.child = c;
      if (!S.children.find((x) => x.id === id)) S.children.push(c);
      const [g, n, s, m] = yield Promise.all([
        S.sb.from("guardians").select("*").eq("child_id", id).order("created_at"),
        S.sb.from("notes").select("*").eq("child_id", id).order("created_at", { ascending: false }).limit(30),
        S.sb.from("sessions").select("*").eq("child_id", id).order("starts_at", { ascending: false }).limit(12),
        S.sb.from("movements").select("*").eq("child_id", id).order("at", { ascending: false }).limit(15)
      ]);
      const gs = must(g), ns = must(n), ss = must(s), ms = must(m);
      const primary = c.status !== "active" ? "" : c.presence === "out" ? `<button class="action-card primary" data-act="move" data-kind="arrive" data-id="${esc(c.id)}"><span class="a-icon">${svg("in")}</span>\u062A\u0633\u062C\u064A\u0644 \u0648\u0635\u0648\u0644</button>` : c.presence === "in" ? `<button class="action-card primary" data-act="move" data-kind="leave" data-id="${esc(c.id)}"><span class="a-icon">${svg("out")}</span>\u0627\u0633\u062A\u0644\u0627\u0645 \u0627\u0644\u0637\u0641\u0644</button><button class="action-card" data-act="move" data-kind="permission_out" data-id="${esc(c.id)}"><span class="a-icon">${svg("warn")}</span>\u062E\u0631\u0648\u062C \u0628\u0625\u0630\u0646</button>` : `<button class="action-card primary" data-act="move" data-kind="return" data-id="${esc(c.id)}"><span class="a-icon">${svg("in")}</span>\u062A\u0633\u062C\u064A\u0644 \u0639\u0648\u062F\u0629</button>`;
      const info = (k, v) => `<div class="info-row"><span class="k">${k}</span><span class="v">${v || "\u2014"}</span></div>`;
      return `<a class="back" href="#/children">${svg("back", 'width="16" height="16"')}\u0643\u0644 \u0627\u0644\u0623\u0637\u0641\u0627\u0644</a>
      <div class="card" style="margin-bottom:18px"><div class="profile-head">${avatar(c.full_name)}<div><h2>${esc(c.full_name)}</h2><div class="pmeta">${CARE[c.care_type]}${c.birth_date ? " \xB7 " + age(c.birth_date) : ""}${c.status === "archived" ? " \xB7 \u0645\u0624\u0631\u0634\u0641" : ""}</div></div><span class="pill ${c.presence === "in" ? "in" : c.presence === "out" ? "out" : "perm"}" style="margin-inline-start:auto">${PRES[c.presence]}</span></div>
        ${c.allergies ? `<div class="alert-line">\u062D\u0633\u0627\u0633\u064A\u0629: ${esc(c.allergies)}</div>` : ""}
        <div class="action-grid">${primary}${can.addChild() ? `<button class="action-card" data-act="edit-child" data-id="${esc(c.id)}"><span class="a-icon">${svg("edit")}</span>\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A</button>` : ""}${can.note() ? `<button class="action-card" data-act="add-note" data-id="${esc(c.id)}"><span class="a-icon">${svg("note")}</span>\u0625\u0636\u0627\u0641\u0629 \u0645\u0644\u0627\u062D\u0638\u0629</button>` : ""}${can.session() && c.status === "active" ? `<button class="action-card" data-act="add-session" data-child="${esc(c.id)}"><span class="a-icon">${svg("cal")}</span>\u062C\u062F\u0648\u0644\u0629 \u062C\u0644\u0633\u0629</button>` : ""}</div></div>
      <div class="two-col">
        <div><div class="card" style="margin-bottom:18px"><div class="card-head"><div class="card-title"><span class="t-icon">${svg("kids")}</span>\u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A</div></div><div class="info-list">${info("\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F", c.birth_date ? fmtShort(c.birth_date) : "")}${info("\u0627\u0644\u0646\u0648\u0639", c.gender === "male" ? "\u0630\u0643\u0631" : c.gender === "female" ? "\u0623\u0646\u062B\u0649" : "")}${info("\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0637\u0628\u064A\u0629", esc(c.medical_notes))}</div></div>
        <div class="card"><div class="card-head"><div class="card-title"><span class="t-icon">${svg("users")}</span>\u0623\u0648\u0644\u064A\u0627\u0621 \u0627\u0644\u0623\u0645\u0648\u0631 \u0648\u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645</div></div>${gs.length ? gs.map((x) => `<div class="info-row"><span class="k">${esc(x.name)}${x.relation ? " \xB7 " + esc(x.relation) : ""}</span><span class="v"><span dir="ltr">${esc(x.phone || "")}</span> <span class="tag ${x.can_pickup ? "" : "general"}">${x.can_pickup ? "\u0645\u0635\u0631\u0651\u062D \u0628\u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645" : "\u063A\u064A\u0631 \u0645\u0635\u0631\u0651\u062D"}</span></span></div>`).join("") : '<div class="empty">\u0644\u0645 \u064A\u064F\u0633\u062C\u0644 \u0648\u0644\u064A \u0623\u0645\u0631.</div>'}</div></div>
        <div><div class="card" style="margin-bottom:18px"><div class="card-head"><div class="card-title"><span class="t-icon gold">${svg("note")}</span>\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0627\u0644\u0633\u0644\u0648\u0643 \u0648\u0627\u0644\u0645\u062A\u0627\u0628\u0639\u0629</div></div>${ns.length ? ns.map((x) => `<div class="note">${esc(x.body)}<div class="nm"><span class="tag ${x.kind}">${NOTE_KIND[x.kind]}</span>${esc(x.author_name || "")} \xB7 ${fmtDT(x.created_at)}${(can.audit() || x.created_by === S.profile.id) && can.note() ? ` <button class="btn btn-sm btn-danger" data-act="del-note" data-id="${esc(x.id)}">\u062D\u0630\u0641</button>` : ""}</div></div>`).join("") : '<div class="empty">\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0644\u0627\u062D\u0638\u0627\u062A.</div>'}</div>
        <div class="card" style="margin-bottom:18px"><div class="card-head"><div class="card-title"><span class="t-icon">${svg("clock")}</span>\u0622\u062E\u0631 \u0627\u0644\u062C\u0644\u0633\u0627\u062A</div></div>${ss.length ? ss.map((x) => `<div class="info-row"><span class="k">${esc(x.title)} \xB7 ${fmtDT(x.starts_at)}</span><span class="v">${SESS[x.status]}</span></div>`).join("") : '<div class="empty">\u0644\u0627 \u062A\u0648\u062C\u062F \u062C\u0644\u0633\u0627\u062A.</div>'}</div>
        <div class="card"><div class="card-head"><div class="card-title"><span class="t-icon">${svg("log")}</span>\u0633\u062C\u0644 \u0627\u0644\u062D\u0631\u0643\u0629</div></div>${ms.length ? ms.map((x) => `<div class="info-row"><span class="k">${KIND[x.kind]}${x.person ? " \xB7 " + esc(x.person) : ""}${x.note ? " \xB7 " + esc(x.note) : ""}</span><span class="v">${fmtDT(x.at)}</span></div>`).join("") : '<div class="empty">\u0644\u0627 \u062A\u0648\u062C\u062F \u062D\u0631\u0643\u0629.</div>'}</div></div>
      </div>
      ${can.audit() && c.status === "active" ? `<div style="margin-top:18px"><button class="btn btn-danger btn-sm" data-act="archive-child" data-to="archived" data-id="${esc(c.id)}">\u0623\u0631\u0634\u0641\u0629 \u0627\u0644\u0637\u0641\u0644</button></div>` : ""}
      ${can.audit() && c.status === "archived" ? `<div style="margin-top:18px"><button class="btn btn-green btn-sm" data-act="archive-child" data-to="active" data-id="${esc(c.id)}">\u0627\u0633\u062A\u0631\u062C\u0627\u0639 \u0627\u0644\u0637\u0641\u0644</button></div>` : ""}`;
    });
  }
  function noteModal(id) {
    modal("\u0625\u0636\u0627\u0641\u0629 \u0645\u0644\u0627\u062D\u0638\u0629", field("\u0627\u0644\u0646\u0648\u0639", sel("kind", Object.entries(NOTE_KIND))) + field("\u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0629", '<textarea class="input" name="body" required></textarea>'), (f) => __async(null, null, function* () {
      must(yield S.sb.from("notes").insert({ child_id: id, kind: f.get("kind"), body: f.get("body").trim() }));
      toast("\u062A\u0645\u062A \u0627\u0644\u0625\u0636\u0627\u0641\u0629");
      yield rerender();
    }));
  }
  function delNote(id) {
    return __async(this, null, function* () {
      if (!confirm("\u062D\u0630\u0641 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0629\u061F")) return;
      yield run(null, () => __async(null, null, function* () {
        must(yield S.sb.from("notes").delete().eq("id", id));
        yield rerender();
      }));
    });
  }
  function vSessions() {
    return __async(this, null, function* () {
      const d = S.sessDay || dayKey(/* @__PURE__ */ new Date());
      const [from, to] = dayRange(d + "T12:00:00");
      const ss = must(yield S.sb.from("sessions").select("*").eq("branch_id", S.branchId).gte("starts_at", from).lt("starts_at", to).order("starts_at"));
      const canSet = (s) => can.session() || S.profile.role === "teacher" && s.therapist_id === S.profile.id;
      return `<div class="page-head"><div><h1>\u0627\u0644\u062C\u0644\u0633\u0627\u062A \u0648\u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062C</h1><div class="page-sub">${fmtDate(d + "T12:00:00")}</div></div><div class="head-actions"><input class="input" type="date" id="sess-day" value="${d}" style="width:auto">${can.session() ? `<button class="btn btn-primary" data-act="add-session">${svg("plus")}\u062C\u0644\u0633\u0629 \u062C\u062F\u064A\u062F\u0629</button>` : ""}</div></div>
      <div class="card">${ss.length ? ss.map((s) => `<div class="kid-row" style="flex-wrap:wrap"><span class="tl-time" style="font-size:13px;font-weight:700;color:var(--emerald);background:var(--emerald-soft);padding:4px 12px;border-radius:8px;direction:ltr">${fmtTime(s.starts_at)}</span><div class="kid-meta"><b>${esc(s.title)}</b><span><a href="#/child/${esc(s.child_id)}" style="color:var(--emerald);font-weight:600">${esc(childName(s.child_id))}</a> \xB7 ${s.duration_min} \u062F\u0642\u064A\u0642\u0629${s.therapist_id ? " \xB7 " + esc(staffName(s.therapist_id)) : ""}</span></div><span class="tl-state ${s.status === "done" ? "done" : s.status === "absent" ? "absent" : "next"}" style="margin-inline-start:auto">${SESS[s.status]}</span>
        <div class="row-actions">${canSet(s) && s.status !== "done" ? `<button class="btn btn-sm btn-green" data-act="sess-status" data-s="done" data-id="${esc(s.id)}">\u062A\u0645\u062A</button>` : ""}${canSet(s) && s.status === "scheduled" ? `<button class="btn btn-sm btn-gold" data-act="sess-status" data-s="absent" data-id="${esc(s.id)}">\u063A\u064A\u0627\u0628</button><button class="btn btn-sm btn-ghost" data-act="sess-status" data-s="cancelled" data-id="${esc(s.id)}">\u0625\u0644\u063A\u0627\u0621</button>` : ""}${canSet(s) && s.status !== "scheduled" ? `<button class="btn btn-sm btn-ghost" data-act="sess-status" data-s="scheduled" data-id="${esc(s.id)}">\u0625\u0639\u0627\u062F\u0629 \u0644\u0644\u062C\u062F\u0648\u0644\u0629</button>` : ""}${can.session() ? `<button class="btn btn-sm btn-danger" data-act="del-session" data-id="${esc(s.id)}">\u062D\u0630\u0641</button>` : ""}</div></div>`).join("") : '<div class="empty">\u0644\u0627 \u062A\u0648\u062C\u062F \u062C\u0644\u0633\u0627\u062A \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u064A\u0648\u0645.</div>'}</div>`;
    });
  }
  function sessionModal(childId) {
    const kids = active();
    if (!kids.length) return toast("\u0623\u0636\u0641 \u0637\u0641\u0644 \u0627\u0644\u0623\u0648\u0644.", true);
    const therapists = S.staff.filter((s) => s.branch_id === S.branchId || s.role === "admin");
    const d = S.sessDay || dayKey(/* @__PURE__ */ new Date());
    modal("\u062C\u0644\u0633\u0629 \u062C\u062F\u064A\u062F\u0629", `${field("\u0627\u0644\u0637\u0641\u0644", sel("child_id", kids.map((c) => [c.id, c.full_name]), childId || kids[0].id))}${field("\u0646\u0648\u0639 \u0627\u0644\u062C\u0644\u0633\u0629", inp("title", "", "text", 'required placeholder="\u062C\u0644\u0633\u0629 \u062A\u062E\u0627\u0637\u0628"'))}
      <div class="form-grid">${field("\u0627\u0644\u062A\u0627\u0631\u064A\u062E", inp("day", d, "date", "required"))}${field("\u0627\u0644\u0648\u0642\u062A", inp("time", "09:00", "time", "required"))}${field("\u0627\u0644\u0645\u062F\u0629 (\u062F\u0642\u064A\u0642\u0629)", inp("duration", "45", "number", 'min="5" max="480" required'))}${field("\u0627\u0644\u0623\u062E\u0635\u0627\u0626\u064A", sel("therapist", [["", "\u2014"]].concat(therapists.map((t) => [t.id, t.full_name + " (" + ROLES[t.role] + ")"]))))}</div>${field("\u0645\u0644\u0627\u062D\u0638\u0627\u062A", inp("notes", ""))}`, (f) => __async(null, null, function* () {
      const starts = /* @__PURE__ */ new Date(f.get("day") + "T" + f.get("time"));
      if (isNaN(starts)) throw new Error("\u062A\u0627\u0631\u064A\u062E \u0623\u0648 \u0648\u0642\u062A \u063A\u064A\u0631 \u0635\u062D\u064A\u062D.");
      must(yield S.sb.from("sessions").insert({ child_id: f.get("child_id"), title: f.get("title").trim(), starts_at: starts.toISOString(), duration_min: Number(f.get("duration")), therapist_id: f.get("therapist") || null, notes: (f.get("notes") || "").trim() || null }));
      toast("\u062A\u0645\u062A \u0627\u0644\u062C\u062F\u0648\u0644\u0629");
      yield rerender();
    }));
  }
  function setSession(id, s) {
    return __async(this, null, function* () {
      yield run(null, () => __async(null, null, function* () {
        must(yield S.sb.from("sessions").update({ status: s }).eq("id", id));
        yield rerender();
      }));
    });
  }
  function delSession(id) {
    return __async(this, null, function* () {
      if (!confirm("\u062D\u0630\u0641 \u0627\u0644\u062C\u0644\u0633\u0629\u061F")) return;
      yield run(null, () => __async(null, null, function* () {
        must(yield S.sb.from("sessions").delete().eq("id", id));
        yield rerender();
      }));
    });
  }
  function vReports() {
    return __async(this, null, function* () {
      const r = S.range || 7;
      const since = /* @__PURE__ */ new Date();
      since.setHours(0, 0, 0, 0);
      since.setDate(since.getDate() - (r - 1));
      const [mv, ss] = yield Promise.all([
        S.sb.from("movements").select("*").eq("branch_id", S.branchId).gte("at", since.toISOString()).order("at", { ascending: false }).limit(5e3),
        S.sb.from("sessions").select("status,starts_at").eq("branch_id", S.branchId).gte("starts_at", since.toISOString())
      ]);
      S.report = must(mv);
      const sess = must(ss);
      const sc = { scheduled: 0, done: 0, absent: 0, cancelled: 0 };
      sess.forEach((s) => sc[s.status]++);
      const days = {};
      S.report.filter((m) => m.kind === "arrive").forEach((m) => {
        (days[m.child_id] = days[m.child_id] || /* @__PURE__ */ new Set()).add(dayKey(m.at));
      });
      const top = Object.entries(days).map(([id, set]) => [id, set.size]).sort((a, b) => b[1] - a[1]);
      const doneRate = sc.done + sc.absent ? Math.round(sc.done / (sc.done + sc.absent) * 100) : null;
      return `<div class="page-head"><div><h1>\u0627\u0644\u0645\u0624\u0634\u0631\u0627\u062A \u0648\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631</h1><div class="page-sub">\u0622\u062E\u0631 ${r} \u064A\u0648\u0645</div></div><div class="head-actions"><button class="btn btn-ghost" data-act="export">${svg("download")}\u062A\u0635\u062F\u064A\u0631 CSV</button></div></div>
      <div class="chips">${[7, 30, 90].map((x) => `<button class="chip ${r === x ? "on" : ""}" data-act="range" data-r="${x}">${x} \u064A\u0648\u0645</button>`).join("")}</div>
      <div class="stats-row"><div class="stat"><span class="s-icon green">${svg("in")}</span><div><b>${S.report.filter((m) => m.kind === "arrive").length}</b><span>\u0645\u0631\u0627\u062A \u0627\u0644\u0648\u0635\u0648\u0644</span></div></div><div class="stat"><span class="s-icon amber">${svg("clock")}</span><div><b>${sc.done}</b><span>\u062C\u0644\u0633\u0627\u062A \u062A\u0645\u062A${doneRate !== null ? " \xB7 \u0627\u0644\u062A\u0632\u0627\u0645 " + doneRate + "%" : ""}</span></div></div><div class="stat"><span class="s-icon red">${svg("warn")}</span><div><b>${sc.absent}</b><span>\u063A\u064A\u0627\u0628 \u0639\u0646 \u0627\u0644\u062C\u0644\u0633\u0627\u062A</span></div></div></div>
      <div class="grid grid-mid"><div class="card"><div class="card-head"><div class="card-title"><span class="t-icon">${svg("chart")}</span>\u0627\u0644\u062D\u0631\u0643\u0629 \u0627\u0644\u064A\u0648\u0645\u064A\u0629</div></div>${chart(S.report, Math.min(r, 30))}</div>
      <div class="card"><div class="card-head"><div class="card-title"><span class="t-icon">${svg("users")}</span>\u0623\u064A\u0627\u0645 \u0627\u0644\u062D\u0636\u0648\u0631 \u0644\u0643\u0644 \u0637\u0641\u0644</div></div>${top.length ? top.slice(0, 12).map(([id, n]) => `<div class="info-row"><span class="k"><a href="#/child/${esc(id)}">${esc(childName(id))}</a></span><span class="v">${n} \u064A\u0648\u0645</span></div>`).join("") : '<div class="empty">\u0644\u0627 \u062A\u0648\u062C\u062F \u0628\u064A\u0627\u0646\u0627\u062A.</div>'}</div></div>`;
    });
  }
  function exportCSV() {
    const rows = [["\u0627\u0644\u062A\u0627\u0631\u064A\u062E", "\u0627\u0644\u0648\u0642\u062A", "\u0627\u0644\u0637\u0641\u0644", "\u0627\u0644\u062D\u0631\u0643\u0629", "\u0627\u0644\u0634\u062E\u0635", "\u0645\u0644\u0627\u062D\u0638\u0629", "\u0627\u0644\u0645\u0648\u0638\u0641"]].concat((S.report || []).map((m) => [dayKey(m.at), fmtTime(m.at), childName(m.child_id), KIND[m.kind], m.person || "", m.note || "", m.staff_name || ""]));
    const safe = (v) => {
      v = String(v);
      if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
      return '"' + v.replace(/"/g, '""') + '"';
    };
    const blob = new Blob(["\uFEFF" + rows.map((r) => r.map(safe).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "palmkids-movements.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  function vStaff() {
    return __async(this, null, function* () {
      const ps = must(yield S.sb.from("profiles").select("*").order("created_at"));
      ps.sort((a, b) => Number(a.active) - Number(b.active) || a.full_name.localeCompare(b.full_name, "ar"));
      const pend = ps.filter((p) => !p.active || !p.role).length;
      return `<div class="page-head"><div><h1>\u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646</h1><div class="page-sub">${ps.length} \u062D\u0633\u0627\u0628${pend ? " \xB7 " + pend + " \u0641\u064A \u0627\u0646\u062A\u0638\u0627\u0631 \u0627\u0644\u062A\u0641\u0639\u064A\u0644" : ""}</div></div></div>
      <div class="msg info">\u0627\u0644\u0645\u0648\u0638\u0641 \u0627\u0644\u062C\u062F\u064A\u062F \u064A\u0633\u062C\u0651\u0644 \u062D\u0633\u0627\u0628 \u0628\u0646\u0641\u0633\u0647 \u0645\u0646 \u0635\u0641\u062D\u0629 \u0627\u0644\u062F\u062E\u0648\u0644\u060C \u0648\u0628\u0639\u062F\u0647\u0627 \u062A\u0641\u0639\u0651\u0644\u0647 \u0645\u0646 \u0647\u0646\u0627 \u0648\u062A\u062D\u062F\u062F \u0627\u0644\u0641\u0631\u0639 \u0648\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629.</div>
      <div class="card"><div class="tbl-scroll"><table class="tbl"><thead><tr><th>\u0627\u0644\u0627\u0633\u0645</th><th>\u0627\u0644\u0625\u064A\u0645\u064A\u0644</th><th>\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629</th><th>\u0627\u0644\u0641\u0631\u0639</th><th>\u0645\u0641\u0639\u0651\u0644</th><th></th></tr></thead><tbody>
      ${ps.map((p) => `<tr data-pid="${esc(p.id)}"><td><b>${esc(p.full_name)}</b>${p.id === S.profile.id ? ' <span class="tag">\u0623\u0646\u062A</span>' : ""}${!p.active ? ' <span class="tag health">\u062C\u062F\u064A\u062F</span>' : ""}</td><td dir="ltr" style="text-align:right">${esc(p.email || "")}</td>
      <td>${sel("role", [["", "\u2014"]].concat(Object.entries(ROLES)), p.role || "", p.id === S.profile.id ? "disabled" : "")}</td>
      <td>${sel("branch_id", [["", "\u2014 \u0628\u062F\u0648\u0646 \u2014"]].concat(S.branches.map((b) => [b.id, b.name])), p.branch_id || "")}</td>
      <td><input type="checkbox" name="active" ${p.active ? "checked" : ""} ${p.id === S.profile.id ? "disabled" : ""}></td>
      <td><button class="btn btn-sm btn-primary" data-act="save-staff" data-id="${esc(p.id)}">\u062D\u0641\u0638</button></td></tr>`).join("")}
      </tbody></table></div></div>`;
    });
  }
  function saveStaff(id, btn) {
    return __async(this, null, function* () {
      const tr = btn.closest("tr");
      const role = $("[name=role]", tr).value || null, branch = $("[name=branch_id]", tr).value || null, act = $("[name=active]", tr).checked;
      if (id !== S.profile.id) {
        if (act && !role) return toast("\u0627\u062E\u062A\u0627\u0631 \u0635\u0644\u0627\u062D\u064A\u0629 \u0642\u0628\u0644 \u0627\u0644\u062A\u0641\u0639\u064A\u0644.", true);
        if (act && role !== "admin" && !branch) return toast("\u0627\u062E\u062A\u0627\u0631 \u0641\u0631\u0639 \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0638\u0641.", true);
      }
      const upd = id === S.profile.id ? { branch_id: branch } : { role, branch_id: branch, active: act };
      yield run(btn, () => __async(null, null, function* () {
        must(yield S.sb.from("profiles").update(upd).eq("id", id));
        toast("\u062A\u0645 \u0627\u0644\u062D\u0641\u0638");
        yield loadStaff();
      }));
    });
  }
  function vBranches() {
    return __async(this, null, function* () {
      return `<div class="page-head"><div><h1>\u0627\u0644\u0641\u0631\u0648\u0639</h1></div><div class="head-actions"><button class="btn btn-primary" data-act="add-branch">${svg("plus")}\u0641\u0631\u0639 \u062C\u062F\u064A\u062F</button></div></div>
      <div class="card" style="padding:8px">${S.branches.length ? S.branches.map((b) => `<div class="kid-row"><span class="avatar" style="background:var(--emerald-soft);color:var(--emerald)">${svg("pin", 'width="20" height="20"')}</span><div class="kid-meta"><b>${esc(b.name)}</b><span>${esc(b.address || "")}${b.phone ? " \xB7 " + esc(b.phone) : ""}</span></div><div class="row-actions"><button class="btn btn-sm btn-ghost" data-act="edit-branch" data-id="${esc(b.id)}">\u062A\u0639\u062F\u064A\u0644</button></div></div>`).join("") : '<div class="empty">\u0644\u0627 \u062A\u0648\u062C\u062F \u0641\u0631\u0648\u0639. \u0623\u0636\u0641 \u0623\u0648\u0644 \u0641\u0631\u0639 \u0644\u0644\u0628\u062F\u0621.</div>'}</div>`;
    });
  }
  function branchModal(b) {
    b = b || {};
    modal(b.id ? "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0641\u0631\u0639" : "\u0641\u0631\u0639 \u062C\u062F\u064A\u062F", field("\u0627\u0633\u0645 \u0627\u0644\u0641\u0631\u0639", inp("name", b.name || "", "text", "required")) + field("\u0627\u0644\u0639\u0646\u0648\u0627\u0646", inp("address", b.address || "")) + field("\u062A\u0644\u064A\u0641\u0648\u0646 \u0627\u0644\u0641\u0631\u0639", inp("phone", b.phone || "", "tel", 'dir="ltr"')), (f) => __async(null, null, function* () {
      const rec = { name: f.get("name").trim(), address: (f.get("address") || "").trim() || null, phone: (f.get("phone") || "").trim() || null };
      if (b.id) must(yield S.sb.from("branches").update(rec).eq("id", b.id));
      else {
        const r = must(yield S.sb.from("branches").insert(rec).select("id").single());
        if (!S.branchId) {
          S.branchId = r.id;
          store.setItem("pk_branch", r.id);
        }
      }
      S.branches = must(yield S.sb.from("branches").select("*").order("name"));
      toast("\u062A\u0645 \u0627\u0644\u062D\u0641\u0638");
      yield rerender();
    }));
  }
  function vAudit() {
    return __async(this, null, function* () {
      let q = S.sb.from("audit_log").select("*").order("at", { ascending: false }).limit(200);
      if (S.profile.role === "manager") q = q.eq("branch_id", S.branchId);
      const rows = must(yield q);
      return `<div class="page-head"><div><h1>\u0633\u062C\u0644 \u0627\u0644\u0639\u0645\u0644\u064A\u0627\u062A</h1><div class="page-sub">\u0622\u062E\u0631 ${rows.length} \u0639\u0645\u0644\u064A\u0629</div></div></div>
      <div class="card"><div class="tbl-scroll"><table class="tbl"><thead><tr><th>\u0627\u0644\u0648\u0642\u062A</th><th>\u0627\u0644\u0645\u0648\u0638\u0641</th><th>\u0627\u0644\u0639\u0645\u0644\u064A\u0629</th><th>\u0627\u0644\u0646\u0648\u0639</th><th>\u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644</th></tr></thead><tbody>
      ${rows.map((r) => {
        const d = r.detail || {};
        const det = d.name || (d.kind ? NOTE_KIND[d.kind] : "") || "";
        return `<tr><td style="white-space:nowrap">${fmtDT(r.at)}</td><td>${esc(r.user_name || "\u2014")}</td><td>${esc(ACTIONS[r.action] || r.action)}</td><td>${esc(ENTITIES[r.entity] || r.entity)}</td><td>${esc(det)}${r.entity === "profiles" && d.role ? " \xB7 " + esc(ROLES[d.role] || d.role) + (d.active === "true" ? " \xB7 \u0645\u0641\u0639\u0651\u0644" : "") : ""}</td></tr>`;
      }).join("") || '<tr><td colspan="5" class="empty">\u0644\u0627 \u062A\u0648\u062C\u062F \u0639\u0645\u0644\u064A\u0627\u062A.</td></tr>'}
      </tbody></table></div></div>`;
    });
  }
  function afterRender() {
    const ls = $("#list-search");
    if (ls) ls.oninput = () => {
      S.q = ls.value.trim();
      const pos = ls.selectionStart;
      clearTimeout(afterRender.t);
      afterRender.t = setTimeout(() => __async(null, null, function* () {
        yield rerender();
        const n = $("#list-search");
        if (n) {
          n.focus();
          n.setSelectionRange(pos, pos);
        }
      }), 250);
    };
    const sd = $("#sess-day");
    if (sd) sd.onchange = () => {
      S.sessDay = sd.value || null;
      rerender();
    };
  }
  function fatal(e) {
    app.innerHTML = '<div class="auth-wrap"><div class="auth-card"><div class="logo">' + LOGO + '<div><h2>\u0628\u0627\u0644\u0645 \u0643\u064A\u062F\u0632</h2></div></div><div class="msg err">\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0635\u0641\u062D\u0629. \u062C\u0631\u0651\u0628 \u062A\u0641\u062A\u062D \u0627\u0644\u0631\u0627\u0628\u0637 \u0645\u0646 \u0645\u062A\u0635\u0641\u062D \u0639\u0627\u062F\u064A (Chrome \u0623\u0648 Safari). \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644: ' + esc(e && e.message || e) + '</div><button class="btn btn-ghost btn-block" onclick="location.reload()">\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629</button></div></div>';
  }
  window.addEventListener("error", (ev) => {
    if (!S.profile) fatal(ev.error || ev.message);
  });
  window.addEventListener("unhandledrejection", (ev) => {
    if (!S.profile) fatal(ev.reason);
  });
  try {
    Promise.resolve(boot()).catch(fatal);
  } catch (e) {
    fatal(e);
  }
})();
