/* PalmKids phase 2: shared storage layer.
   Local-first cache + Supabase sync (login, per-branch documents, optimistic versions).
   Same PalmStore API as phase 1, so the app code is unchanged. */
(function () {
  "use strict";
  var CFG = window.PALMKIDS_CONFIG || {};
  var V1KEY = "palmkids.workspace.review.v1";
  var BR_IDS = ["nakhil", "yasmin"]; // phase 2 seed; branches come from pk_branches
  var mem = {};
  function pick(name) { try { var s = window[name]; s.setItem("__pk", "1"); s.removeItem("__pk"); return s; } catch (e) { return null; } }
  var local = pick("localStorage") || pick("sessionStorage");
  var safe = {
    getItem: function (k) { try { return local ? local.getItem(k) : (mem[k] == null ? null : mem[k]); } catch (e) { return mem[k] == null ? null : mem[k]; } },
    setItem: function (k, v) { try { if (local) local.setItem(k, v); else mem[k] = v; } catch (e) { mem[k] = v; } },
    removeItem: function (k) { try { if (local) local.removeItem(k); } catch (e) {} delete mem[k]; }
  };
  var sb = null, uid = null, ctx = null, cacheKey = null;
  var cache = { state: null, versions: {}, gversions: {}, dirty: {}, gdirty: {}, conflicts: {}, gconflicts: {}, grants: {}, ctx: null, readonly: {}, stamps: {} };
  var lastSent = {}, timer = null, busy = false, frozen = false, status = "off", offlineMode = false;
  // Read model (#22): the split tables, in the document's own shape, per branch. Screens prefer this over
  // the document so field-level security applies; the document stays the write source.
  var units = {}, unitsBusy = {};
  var chip = null, chipTimer = null;

  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------- status chip ---------- */
  var LABELS = { saved: "تم الحفظ", saving: "جاري الحفظ…", offline: "غير متصل: تعديلاتك لم تُرفع بعد، اضغط لرفعها", conflict: "تعارض: نسختك محفوظة — اضغط للمراجعة", update: "فيه تحديث: اضغط للتحديث", denied: "لا تملك صلاحية الحفظ", offlineview: "غير متصل: عرض آخر بيانات محفوظة فقط، التعديل متوقف", back: "عاد الاتصال: اضغط للتحديث" };
  function setStatus(s) {
    status = s;
    if (!chip) {
      chip = el("button", { type: "button", id: "pk-chip" });
      chip.style.cssText = "position:fixed;left:8px;bottom:84px;z-index:2147483000;font:600 12px Cairo,system-ui,sans-serif;padding:6px 10px;border-radius:999px;border:1px solid #cfdad6;background:#fff;color:#16302f;box-shadow:0 1px 4px rgba(0,0,0,.12);opacity:.92";
      chip.addEventListener("click", function () {
        if (status === "update" || status === "back") { location.reload(); return; }
        if (status === "conflict") { showConflictPanel(); return; }
        if (status === "offline") { scheduleSync(); }
      });
      document.body.appendChild(chip);
    }
    chip.textContent = LABELS[s] || s;
    chip.style.background = (s === "saved" || s === "saving") ? "#fff" : "#fff4e0";
    chip.style.pointerEvents = (s === "saved" || s === "saving" || s === "offlineview") ? "none" : "auto";
    chip.style.display = "";
    if (chipTimer) clearTimeout(chipTimer);
    if (s === "saved") chipTimer = setTimeout(function () { chip.style.display = "none"; }, 2500);
  }

  /* ---------- auth screen ---------- */
  function card(inner) {
    var o = document.getElementById("pk-auth");
    if (!o) {
      o = el("div", { id: "pk-auth", dir: "rtl" });
      o.style.cssText = "position:fixed;inset:0;z-index:2147483600;background:#f4f7f5;display:flex;align-items:center;justify-content:center;padding:16px;font-family:Cairo,system-ui,sans-serif;color:#16302f";
      document.body.appendChild(o);
    }
    o.innerHTML = '<div style="width:100%;max-width:360px;background:#fff;border:1px solid #d6e1dd;border-radius:14px;padding:20px;box-shadow:0 4px 18px rgba(0,0,0,.07)">' + inner + "</div>";
    return o;
  }
  var INPUT = "width:100%;box-sizing:border-box;padding:10px;margin:4px 0 12px;border:1px solid #bfd0cb;border-radius:8px;font:inherit;background:#fff";
  var BTN = "width:100%;padding:11px;border:0;border-radius:8px;font:700 15px Cairo,system-ui,sans-serif;background:#096568;color:#fff;margin-top:4px";
  function showLogin(msg, signup) {
    return new Promise(function (resolve) {
      var o = card('<h2 style="margin:0 0 4px;font-size:20px">بالم كيدز</h2><p style="margin:0 0 14px;color:#4b6663;font-size:14px">' + (signup ? "حساب جديد" : "تسجيل الدخول") + '</p>' +
        (msg ? '<p id="pk-msg" style="background:#fff0f0;border:1px solid #f0c8c8;color:#8a1f1f;padding:8px;border-radius:8px;font-size:13px">' + esc(msg) + "</p>" : "") +
        '<label style="font-size:13px">البريد الإلكتروني<input id="pk-em" type="email" autocomplete="email" dir="ltr" style="' + INPUT + '"></label>' +
        '<label style="font-size:13px">كلمة المرور<input id="pk-pw" type="password" autocomplete="' + (signup ? "new-password" : "current-password") + '" dir="ltr" style="' + INPUT + '"></label>' +
        '<button id="pk-go" style="' + BTN + '">' + (signup ? "إنشاء الحساب" : "دخول") + "</button>" +
        '<button id="pk-sw" type="button" style="' + BTN + ';background:#e1f1ed;color:#096568">' + (signup ? "عندي حساب" : "حساب جديد") + "</button>" +
        (signup ? "" : '<button id="pk-forgot" type="button" style="' + BTN + ';background:#fff;color:#096568;border:1px solid #bfd0cb">نسيت كلمة المرور؟</button>'));
      o.querySelector("#pk-sw").addEventListener("click", function () { resolve({ switch: true, signup: !signup }); });
      var forgot = o.querySelector("#pk-forgot");
      if (forgot) forgot.addEventListener("click", function () {
        var em = o.querySelector("#pk-em").value.trim();
        if (!em) { resolve({ error: "اكتب بريدك الأول في خانة البريد" }); return; }
        resolve({ reset: true, email: em });
      });
      function go() {
        var em = o.querySelector("#pk-em").value.trim(), pw = o.querySelector("#pk-pw").value;
        if (!em || pw.length < 8) { resolve({ error: "اكتب البريد وكلمة مرور 8 حروف أو أكتر" }); return; }
        resolve({ email: em, password: pw, signup: signup });
      }
      o.querySelector("#pk-go").addEventListener("click", go);
      o.querySelector("#pk-pw").addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    });
  }
  function errText(e) {
    var m = String((e && (e.message || e.error_description)) || e || "");
    if (/Invalid login/i.test(m)) return "البريد أو كلمة المرور غير صحيحة";
    if (/already registered|already been registered/i.test(m)) return "الحساب موجود، اضغط عندي حساب";
    if (/Failed to fetch|NetworkError|network/i.test(m)) return "مفيش اتصال بالإنترنت أو الخادم محجوب";
    if (/rate limit/i.test(m)) return "محاولات كتير، استنى شوية وجرب";
    return "حصلت مشكلة: " + m;
  }
  function isRecoveryLink() { return /type=recovery/.test(location.hash) || /type=recovery/.test(location.search); }
  function showSetPassword() {
    return new Promise(function (resolve) {
      var o = card('<h2 style="margin:0 0 4px;font-size:20px">كلمة مرور جديدة</h2><p style="margin:0 0 12px;color:#4b6663;font-size:14px">اكتب كلمة المرور الجديدة مرتين.</p>' +
        '<label style="font-size:13px">كلمة المرور الجديدة<input id="pk-np1" type="password" autocomplete="new-password" dir="ltr" style="' + INPUT + '"></label>' +
        '<label style="font-size:13px">تأكيد كلمة المرور<input id="pk-np2" type="password" autocomplete="new-password" dir="ltr" style="' + INPUT + '"></label>' +
        '<p id="pk-nperr" style="color:#8a1f1f;font-size:13px;min-height:18px"></p>' +
        '<button id="pk-npsave" style="' + BTN + '">حفظ كلمة المرور</button>');
      o.querySelector("#pk-npsave").addEventListener("click", function () {
        var a = o.querySelector("#pk-np1").value, b = o.querySelector("#pk-np2").value, e = o.querySelector("#pk-nperr");
        if (a.length < 8) { e.textContent = "كلمة المرور 8 حروف أو أكتر"; return; }
        if (a !== b) { e.textContent = "الكلمتين مش متطابقتين"; return; }
        e.textContent = ""; resolve(a);
      });
    });
  }
  async function changePassword() {
    for (;;) {
      var pw = await showSetPassword();
      var r = await sb.auth.updateUser({ password: pw });
      if (!r.error) {
        try { history.replaceState(null, "", location.pathname + location.search.replace(/[?&]type=recovery/g, "")); } catch (e) {}
        var o = document.getElementById("pk-auth"); if (o) o.remove();
        return true;
      }
      alert(errText(r.error));
    }
  }
  async function authFlow() {
    var s = await sb.auth.getSession();
    if (s.data && s.data.session) {
      if (isRecoveryLink()) await changePassword();
      return s.data.session.user;
    }
    var msg = "", signup = false;
    for (;;) {
      var r = await showLogin(msg, signup);
      if (r.switch) { signup = r.signup; msg = ""; continue; }
      if (r.reset) {
        try {
          var rr = await sb.auth.resetPasswordForEmail(r.email, { redirectTo: location.origin + location.pathname });
          msg = rr.error ? errText(rr.error) : "لو البريد مسجل عندنا، هيوصلك رابط لإعادة التعيين. افتحه من نفس الجهاز وغير كلمة المرور.";
        } catch (e) { msg = errText(e); }
        continue;
      }
      if (r.error) { msg = r.error; continue; }
      try {
        var res = r.signup ? await sb.auth.signUp({ email: r.email, password: r.password }) : await sb.auth.signInWithPassword({ email: r.email, password: r.password });
        if (res.error) { msg = errText(res.error); continue; }
        if (res.data && res.data.session) return res.data.user || res.data.session.user;
        msg = "تم إنشاء الحساب لكن لازم تسجل الدخول"; signup = false;
      } catch (e) { msg = errText(e); }
    }
  }
  function showPending() {
    var o = card('<h2 style="margin:0 0 8px;font-size:18px">حسابك بانتظار التفعيل</h2><p style="font-size:14px;line-height:1.7">تم تسجيل دخولك، لكن لسه محدش ربط حسابك بدور وفرع. اطلب من مالك النظام يفعّل حسابك، وبعدها حدّث الصفحة.</p><button id="pk-out" style="' + BTN + '">تسجيل الخروج</button><button id="pk-rf" style="' + BTN + ';background:#e1f1ed;color:#096568">تحديث</button>');
    o.querySelector("#pk-out").addEventListener("click", function () { sb.auth.signOut().then(function () { location.reload(); }); });
    o.querySelector("#pk-rf").addEventListener("click", function () { location.reload(); });
  }

  /* ---------- cache ---------- */
  // A cache written by an older build can miss a container the current code assigns into (versions, dirty, conflicts...).
  // Always hand the rest of the app a complete shape, whatever the stored copy looks like.
  var CACHE_MAPS = ["versions", "gversions", "dirty", "gdirty", "conflicts", "gconflicts", "grants", "readonly", "stamps"];
  function plain(o) { return o && typeof o === "object" && !Array.isArray(o); }
  function completeCache(c) {
    CACHE_MAPS.forEach(function (k) { if (!plain(c[k])) c[k] = {}; });
    if (!plain(c.state)) c.state = null;
    else if (!plain(c.state.data)) c.state.data = {};
    if (!plain(c.ctx)) c.ctx = null;
    return c;
  }
  function readCache() { try { var c = JSON.parse(safe.getItem(cacheKey)); if (plain(c) && c.state) cache = completeCache(c); } catch (e) {} }
  function writeCache() { try { safe.setItem(cacheKey, JSON.stringify(cache)); } catch (e) { /* quota */ } }

  /* ---------- pull ---------- */
  // Server stamps (time, user, IP, device) of vouchers and journal entries, kept beside the document so the app's own copy never has to carry them
  function collectStamps(branch, server) {
    var smods = (server && server.modules) || {}, out = cache.stamps[branch] = cache.stamps[branch] || {}, any = false;
    Object.keys(smods).forEach(function (k) {
      if (k.indexOf("operations-v2:") !== 0 || !smods[k] || !smods[k].data) return;
      var d = smods[k].data;
      [d.cash, d.accounting && d.accounting.entries].forEach(function (list) {
        if (Array.isArray(list)) list.forEach(function (r) { if (r && r.id && r.stamp) { out[r.id] = r.stamp; any = true; } });
      });
    });
    return any;
  }
  function stampOf(branch, id) {
    var m = cache.stamps && cache.stamps[branch];
    return (m && m[id]) || null;
  }
  async function pull() {
    // No client reads the stored row: the server sends the composed document for every branch this account may
    // open, together with its version and whether the account may save it.
    var vb = await sb.rpc("pk_branch_versions");
    if (vb.error) throw vb.error;
    var rows = [];
    cache.readonly = {};
    var vs = vb.data || [];
    for (var vi = 0; vi < vs.length; vi++) {
      var rr = await sb.rpc("pk_read_branch", { p_branch: vs[vi].branch_id });
      if (rr.error) throw rr.error;
      if (rr.data && rr.data.children) {
        rows.push({ branch_id: vs[vi].branch_id, version: vs[vi].version, doc: rr.data });
        if (!vs[vi].can_write) cache.readonly[vs[vi].branch_id] = true;
      }
    }
    var g = await sb.from("pk_global").select("key,value,version");
    if (g.error) throw g.error;
    var st = cache.state || {};
    st.data = st.data || {};
    var conflicts = [];
    rows.forEach(function (r) { collectStamps(r.branch_id, r.doc); });
    rows.forEach(function (r) {
      var baseV = cache.versions[r.branch_id];
      if (cache.dirty[r.branch_id] && baseV === r.version) return; // local edits on top of the same version: keep, will push
      if (cache.dirty[r.branch_id] && baseV !== r.version) {
        conflicts.push(r.branch_id);
        cache.conflicts[r.branch_id] = { doc: st.data[r.branch_id], base: baseV || 0, at: new Date().toISOString(), name: (ctx.branches.find(function (x) { return x.id === r.branch_id; }) || {}).name || r.branch_id };
      }
      st.data[r.branch_id] = r.doc; cache.versions[r.branch_id] = r.version; delete cache.dirty[r.branch_id];
      // Remember what the server already has, so a plain sign-in (a read) does not push the same document
      // back and bump its version for everyone else.
      lastSent[r.branch_id] = stable(r.doc);
    });
    g.data.forEach(function (r) {
      if (cache.gdirty[r.key] && cache.gversions[r.key] === r.version) return;
      if (cache.gdirty[r.key] && cache.gversions[r.key] !== r.version) cache.gconflicts[r.key] = { value: st[r.key], base: cache.gversions[r.key] || 0, at: new Date().toISOString() };
      st[r.key] = r.value; cache.gversions[r.key] = r.version; delete cache.gdirty[r.key];
      lastSent["g:" + r.key] = stable(r.value);
    });
    if (!Object.keys(st.data).length && Object.keys(st).length === 1) st = null;
    cache.state = st;
    return { docs: rows, glob: g.data, conflicts: conflicts };
  }

  /* ---------- push ---------- */
  var GKEYS = ["organizationServices", "registry"];
  function stable(o) { return JSON.stringify(o); }
  function scheduleSync() { if (timer) clearTimeout(timer); timer = setTimeout(sync, 900); }
  async function sync() {
    if (busy || !sb || !ctx || offlineMode) return;
    busy = true; setStatus("saving");
    var st = cache.state || {}, denied = false, offline = false, conflict = false;
    try {
      for (var i = 0; i < ctx.branches.length; i++) {
        var b = ctx.branches[i].id, doc = st.data && st.data[b];
        if (!doc || cache.readonly[b]) continue;
        var s = stable(doc);
        if (lastSent[b] === s && !cache.dirty[b]) continue;
        if (lastSent[b] === s) continue;
        var r = await sb.rpc("pk_save_branch", { p_branch: b, p_doc: doc, p_expected: cache.versions[b] || 0 });
        if (r.error) {
          var m = String(r.error.message || "");
          if (/conflict/.test(m)) { conflict = true; continue; }
          if (/forbidden/.test(m)) { denied = true; lastSent[b] = s; delete cache.dirty[b]; continue; }
          throw r.error;
        }
        cache.versions[b] = r.data; lastSent[b] = s; delete cache.dirty[b]; delete units[b];
        // the server stamps new vouchers and journal entries (time, user, IP, device): bring the stamps back without marking anything dirty
        try {
          var back = await sb.rpc("pk_read_branch", { p_branch: b });
          if (!back.error && back.data) collectStamps(b, back.data);
        } catch (e) { /* the stamps arrive with the next refresh */ }
      }
      for (var j = 0; j < GKEYS.length; j++) {
        var k = GKEYS[j]; if (st[k] == null) continue;
        var gs = stable(st[k]);
        if (lastSent["g:" + k] === gs) continue;
        var gr = await sb.rpc("pk_save_global", { p_key: k, p_value: st[k], p_expected: cache.gversions[k] || 0 });
        if (gr.error) {
          var gm = String(gr.error.message || "");
          if (/conflict/.test(gm)) { conflict = true; continue; }
          if (/forbidden/.test(gm)) { lastSent["g:" + k] = gs; delete cache.gdirty[k]; continue; }
          throw gr.error;
        }
        cache.gversions[k] = gr.data; lastSent["g:" + k] = gs; delete cache.gdirty[k];
      }
    } catch (e) { offline = true; }
    writeCache(); busy = false;
    if (conflict) {
      var stc = cache.state || {}, at = new Date().toISOString();
      ctx.branches.forEach(function (b) {
        var d = stc.data && stc.data[b.id];
        if (!d || !cache.dirty[b.id]) return;
        cache.conflicts[b.id] = { doc: d, base: cache.versions[b.id] || 0, at: at, name: b.name || b.id };
      });
      GKEYS.forEach(function (k) { if (cache.gdirty[k] && stc[k] != null) cache.gconflicts[k] = { value: stc[k], base: cache.gversions[k] || 0, at: at }; });
      setStatus("conflict"); frozen = true; cache.dirty = {}; cache.gdirty = {}; writeCache(); return;
    }
    if (offline) { setStatus("offline"); return; }
    setStatus(denied ? "denied" : "saved");
  }
  // Coming back online never uploads anything by itself: the chip asks the user to tap.
  window.addEventListener("online", function () { if (offlineMode) setStatus("back"); else if (status === "offline") setStatus("offline"); });
  window.addEventListener("offline", function () { if (!offlineMode && ctx && (Object.keys(cache.dirty).length || Object.keys(cache.gdirty).length)) setStatus("offline"); });

  async function poll() {
    if (!sb || !ctx || frozen || offlineMode) return;
    try {
      var d = await sb.rpc("pk_branch_versions");
      if (d.error) return;
      var newer = (d.data || []).some(function (r) { return (cache.versions[r.branch_id] || 0) < r.version; });
      if (newer && !Object.keys(cache.dirty).length && !busy) setStatus("update");
    } catch (e) {}
  }


  /* ---------- conflict resolution ---------- */
  function download(name, data) {
    try {
      var blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
      var a = el("a", { href: URL.createObjectURL(blob), download: name });
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } catch (e) {}
  }
  function showConflictPanel() {
    var old = document.getElementById("pk-conflict");
    if (old) { old.remove(); return; }
    var box = el("div", { id: "pk-conflict", dir: "rtl" });
    box.style.cssText = "position:fixed;inset:0;z-index:2147483600;background:rgba(15,40,38,.45);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto;font-family:Cairo,system-ui,sans-serif;color:#16302f";
    var inner = el("div");
    inner.style.cssText = "width:100%;max-width:460px;background:#fff;border:1px solid #d6e1dd;border-radius:14px;padding:16px;box-shadow:0 6px 24px rgba(0,0,0,.18)";
    box.appendChild(inner); document.body.appendChild(box);
    var rows = Object.keys(cache.conflicts || {}).map(function (b) { return { key: b, kind: "branch", item: cache.conflicts[b] }; })
      .concat(Object.keys(cache.gconflicts || {}).map(function (k) { return { key: k, kind: "global", item: cache.gconflicts[k] }; }));
    var html = '<h2 style="margin:0 0 6px;font-size:17px">فيه تعديلات محلية ما اترفعتش</h2>' +
      '<p style="font-size:13px;line-height:1.7;margin:0 0 12px">الخادم اتغيّر من جهاز تاني قبل ما تعديلاتك تتحفظ. تعديلاتك محفوظة هنا ومش هتضيع. اختار: تحتفظ بنسختك، تاخد نسخة الخادم، أو تنزّل نسختك قبل ما تقرر.</p>';
    if (!rows.length) html += '<p style="font-size:13px">مفيش تعارضات معلّقة.</p>';
    inner.innerHTML = html + '<div id="pk-cf-list"></div><button id="pk-cf-close" style="margin-top:10px;width:100%;padding:10px;border:0;border-radius:8px;background:#e1f1ed;color:#096568;font:700 14px Cairo,system-ui,sans-serif">إغلاق</button>';
    var list = inner.querySelector("#pk-cf-list");
    rows.forEach(function (r) {
      var card = el("div");
      card.style.cssText = "border:1px solid #e2ebe8;border-radius:10px;padding:10px;margin:8px 0";
      var label = r.kind === "branch" ? (r.item.name || r.key) : r.key;
      card.appendChild(el("div", {}, '<b>' + esc(label) + '</b><div style="font-size:12px;color:#5b7370">' + (r.kind === "branch" ? "بيانات الفرع" : "إعدادات عامة") + ' · ' + esc(r.item.at || "") + '</div>'));
      var acts = el("div"); acts.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:8px";
      function b(text, bg, color, fn) {
        var x = el("button", { type: "button" }, text);
        x.style.cssText = "padding:8px 12px;border:0;border-radius:8px;background:" + bg + ";color:" + color + ";font:700 13px Cairo,system-ui,sans-serif";
        x.addEventListener("click", fn); acts.appendChild(x);
      }
      b("استخدم نسختي", "#096568", "#fff", function () { keepMine(r); });
      b("تنزيل نسختي", "#e1f1ed", "#096568", function () { download("palmkids-conflict-" + r.key + "-" + (r.item.at || "").replace(/[:.]/g, "-") + ".json", r.item.doc || r.item.value); });
      b("نسخة الخادم", "#f4e7e4", "#8a3b2b", function () { dropMine(r); });
      card.appendChild(acts); list.appendChild(card);
    });
    inner.querySelector("#pk-cf-close").addEventListener("click", function () { box.remove(); });
  }
  async function keepMine(r) {
    try {
      if (r.kind === "branch") {
        var d = await sb.rpc("pk_branch_versions");
        if (d.error) throw d.error;
        var vrow = (d.data || []).filter(function (x) { return x.branch_id === r.key; })[0];
        cache.versions[r.key] = vrow ? vrow.version : 0;
        cache.state = cache.state || {}; cache.state.data = cache.state.data || {};
        cache.state.data[r.key] = r.item.doc; cache.dirty[r.key] = true; delete cache.conflicts[r.key];
      } else {
        var g = await sb.from("pk_global").select("version").eq("key", r.key).maybeSingle();
        if (g.error) throw g.error;
        cache.gversions[r.key] = g.data ? g.data.version : 0;
        cache.state = cache.state || {}; cache.state[r.key] = r.item.value; cache.gdirty[r.key] = true; delete cache.gconflicts[r.key];
      }
      frozen = false; writeCache();
      var panel = document.getElementById("pk-conflict"); if (panel) panel.remove();
      setStatus("saving"); scheduleSync();
    } catch (e) { setStatus("offline"); }
  }
  function dropMine(r) {
    if (r.kind === "branch") delete cache.conflicts[r.key]; else delete cache.gconflicts[r.key];
    writeCache();
    if (!Object.keys(cache.conflicts || {}).length && !Object.keys(cache.gconflicts || {}).length) { location.reload(); return; }
    var panel = document.getElementById("pk-conflict"); if (panel) { panel.remove(); showConflictPanel(); }
  }
  /* ---------- PalmStore API used by mobile-shell.js ---------- */
  function load() { return cache.state ? JSON.stringify(cache.state) : null; }
  function save(text) {
    if (frozen || offlineMode) return "session";
    var st; try { st = JSON.parse(text); } catch (e) { return "memory"; }
    var prev = cache.state || {};
    cache.state = st;
    if (ctx) {
      ctx.branches.forEach(function (b) { if (cache.readonly[b.id]) return; if (st.data && st.data[b.id] && stable(st.data[b.id]) !== lastSent[b.id]) cache.dirty[b.id] = true; });
      GKEYS.forEach(function (k) { if (st[k] != null && stable(st[k]) !== lastSent["g:" + k]) cache.gdirty[k] = true; });
    }
    writeCache(); scheduleSync();
    return "local";
  }
  function exportJson() { return JSON.stringify({ app: "palmkids", version: 2, savedAt: new Date().toISOString(), state: cache.state }, null, 1); }
  function importJson(text) {
    var o = JSON.parse(text);
    if (!o || o.app !== "palmkids" || !o.state || !o.state.data) throw new Error("bad file");
    cache.state = o.state;
    units = {};
    if (ctx) { ctx.branches.forEach(function (b) { cache.dirty[b.id] = true; }); GKEYS.forEach(function (k) { cache.gdirty[k] = true; }); }
    writeCache(); frozen = true;
  }
  function branchesList() { return ctx && ctx.branches && ctx.branches.length ? ctx.branches : [{ id: "nakhil", name: "فرع النخيل" }, { id: "yasmin", name: "فرع الياسمين" }]; }
  function me() {
    var email = (ctx && ctx.email) || "";
    var role = ctx && ctx.roles && ctx.roles.length ? ctx.roles.join("، ") : "موظف";
    // the real name when the owner or the person entered one; otherwise the role, never the email prefix
    return { name: (ctx && ctx.name) || role, email: email, role: role, owner: !!(ctx && ctx.owner) };
  }
  var WRITE_ACTIONS = { save: 1, edit: 1, delete: 1, review: 1, unreview: 1, approve: 1, unapprove: 1, assign: 1, import: 1, restore: 1, cancel: 1, attach: 1, lock: 1, share: 1 };
  function allows(branch, screen, action) {
    if (offlineMode && WRITE_ACTIONS[action]) return false;
    if (!ctx) return true;
    if (ctx.owner) return true;
    var g = cache.grants && cache.grants[branch]; var a = g && g[screen];
    return !!(a && a.indexOf(action) >= 0);
  }
  function canAdmin() {
    if (ctx && ctx.owner) return true;
    var g = cache.grants || {};
    return Object.keys(g).some(function (b) { return g[b].security && g[b].security.indexOf("view") >= 0; });
  }
  var BUCKET = "pk-attachments";
  function storageUpload(path, blob, mime) {
    return sb.storage.from(BUCKET).upload(path, blob, { upsert: false, contentType: mime || blob.type || "application/octet-stream" }).then(function (r) {
      if (r.error) throw r.error; return r.data;
    });
  }
  function storageSigned(path, seconds, downloadName) {
    var opts = downloadName ? { download: downloadName } : undefined;
    return sb.storage.from(BUCKET).createSignedUrl(path, seconds || 600, opts).then(function (r) {
      if (r.error) throw r.error; return r.data.signedUrl;
    });
  }
  function storageRemove(paths) {
    return sb.storage.from(BUCKET).remove(paths).then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  /* ---------- stored documents (#27 phase A) ---------- */
  var DOCBUCKET = "pk-documents";
  async function sha256(blob) {
    var buf = await blob.arrayBuffer();
    if (!window.crypto || !window.crypto.subtle) return null;
    var d = await window.crypto.subtle.digest("SHA-256", buf);
    return Array.prototype.map.call(new Uint8Array(d), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  async function documentFile(opts) {
    var branch = String(opts.branch || ""), type = String(opts.type || "doc"), id = String(opts.id || "");
    if (!sb || !branch || !id || !opts.blob) return null;
    var hash = await sha256(opts.blob);
    if (!hash) return null;
    var path = branch + "/" + type + "/" + id + "/" + hash + ".pdf";
    var existing = await sb.from("pk_documents").select("path").eq("branch_id", branch).eq("doc_type", type).eq("doc_id", id).eq("sha", hash).maybeSingle();
    if (existing.data && existing.data.path) {
      var signed = await sb.storage.from(DOCBUCKET).createSignedUrl(existing.data.path, 600, opts.name ? { download: opts.name } : undefined);
      if (!signed.error) return { url: signed.data.signedUrl, stored: true, sha: hash };
    }
    var up = await sb.storage.from(DOCBUCKET).upload(path, opts.blob, { upsert: false, contentType: "application/pdf" });
    if (up.error && !/already exists|duplicate/i.test(String(up.error.message || ""))) {
      if (window.console) console.warn("pk-documents upload:", up.error.message);
      return null;
    }
    await sb.from("pk_documents").insert({ branch_id: branch, doc_type: type, doc_id: id, sha: hash, path: path, bytes: opts.blob.size, created_by: uid });
    var s2 = await sb.storage.from(DOCBUCKET).createSignedUrl(path, 600, opts.name ? { download: opts.name } : undefined);
    if (s2.error) return null;
    return { url: s2.data.signedUrl, stored: false, sha: hash };
  }
  /* ---------- read model (#22) ---------- */
  function readUnits(branch) { return branch && units[branch] ? units[branch] : null; }
  function refreshUnits(branch) {
    if (!sb || !branch) return null;
    if (units[branch]) return units[branch];
    if (unitsBusy[branch]) return unitsBusy[branch];
    unitsBusy[branch] = (async function () {
      try {
        var r = await sb.rpc("pk_read_units", { p_branch: branch });
        if (r.error || !r.data || !r.data.branch) return null;
        units[branch] = r.data;
        try { if (typeof window.__pkUnitsReady === "function") window.__pkUnitsReady(branch); } catch (e) {}
        return r.data;
      } catch (e) { return null; }
      finally { delete unitsBusy[branch]; }
    })();
    return unitsBusy[branch];
  }
  async function reviewVoucher(branch, id, revision, review) {
    if (!sb || !ctx || offlineMode || frozen || busy) throw new Error("pending_changes");
    await sync();
    if (frozen || cache.dirty[branch]) throw new Error("pending_changes");
    var result = await sb.rpc("pk_review_cash_voucher", {
      p_branch: branch, p_id: String(id), p_revision: revision, p_review: review
    });
    if (result.error) throw result.error;
    var branchData = cache.state?.data?.[branch];
    var moduleKey = "operations-v2:" + ctx.branches.find(function (b) { return b.id === branch; })?.name;
    var voucher = branchData?.modules?.[moduleKey]?.data?.cash?.find(function (row) { return String(row.id) === String(id); });
    if (voucher && voucher.revision === revision && !cache.dirty[branch]) {
      voucher.reviewed = review;
      voucher.revision = revision + 1;
      cache.versions[branch] = result.data;
      lastSent[branch] = stable(branchData);
      delete units[branch];
      writeCache();
    }
  }
  async function voucherHistory(branch, screen, id) {
    var result = await sb.rpc("pk_voucher_review_history", { p_branch: branch, p_screen: screen, p_id: String(id) });
    if (result.error) throw result.error;
    return result.data || [];
  }
  var reviewProbe = null;
  function reviewAvailability(branch, screen, id) {
    if (!sb || !ctx || offlineMode) return Promise.resolve(false);
    if (!reviewProbe) {
      reviewProbe = voucherHistory(branch, screen, id).then(function () { return true; }, function () {
        reviewProbe = null;
        return false;
      });
    }
    return reviewProbe;
  }
  window.PalmStore = { stampOf: stampOf, branches: branchesList, me: me, allows: allows, canAdmin: canAdmin, load: load, save: save, exportJson: exportJson, importJson: importJson, mode: function () { return "cloud"; }, restoreAndSync: function () { return sync(); }, readUnits: readUnits, refreshUnits: refreshUnits,
    storageUpload: storageUpload, storageSigned: storageSigned, storageRemove: storageRemove, documentFile: documentFile, reviewVoucher: reviewVoucher, voucherHistory: voucherHistory, reviewAvailability: reviewAvailability };

  /* ---------- backup buttons in the existing settings dialog ---------- */
  function ui() {
    var host = document.querySelector("#preferences .fieldlist");
    if (!host || document.getElementById("pk-backup")) return;
    var box = el("div", { id: "pk-backup" }, '<p class="note">النسخة الاحتياطية: احفظ بياناتك في ملف أو استرجعها من ملف.</p><button type="button" class="btn" id="pk-export">حفظ نسخة احتياطية</button> <button type="button" class="btn" id="pk-import">استرجاع من ملف</button> <button type="button" class="btn" id="pk-adminbtn" hidden>إدارة الصلاحيات</button> <button type="button" class="btn" id="pk-logout">تسجيل الخروج</button><input type="file" id="pk-file" accept="application/json,.json" hidden>');
    host.insertBefore(box, host.querySelector("button[data-close]"));
    document.getElementById("pk-export").addEventListener("click", function () {
      var blob = new Blob([exportJson()], { type: "application/json" });
      var a = el("a"); a.href = URL.createObjectURL(blob); a.download = "palmkids-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(a); a.click(); a.remove();
    });
    document.getElementById("pk-logout").addEventListener("click", function () { if (confirm("تسجيل الخروج من هذا الجهاز؟")) sb.auth.signOut().then(function () { safe.removeItem(cacheKey); location.reload(); }); });
    var ab = document.getElementById("pk-adminbtn");
    if (canAdmin()) {
      ab.hidden = false; ab.addEventListener("click", openAdmin);
      var pend = ctx && ctx.pending ? Number(ctx.pending) : 0;
      if (pend > 0) ab.textContent = "إدارة الصلاحيات (" + pend + " بانتظار التفعيل)";
    }
    var nm = el("div", { id: "pk-myname" }, '<label>اسمك كما يظهر على السندات والتقارير<input type="text" id="pk-name" maxlength="60" placeholder="مثال: منى أحمد"></label> <button type="button" class="btn" id="pk-namesave">حفظ الاسم</button> <span class="note" id="pk-namemsg"></span>');
    host.insertBefore(nm, box);
    var ni = document.getElementById("pk-name"); ni.value = (ctx && ctx.name) || "";
    document.getElementById("pk-namesave").addEventListener("click", async function () {
      var msg = document.getElementById("pk-namemsg");
      if (offlineMode) { msg.textContent = "غير متاح بدون اتصال"; return; }
      var r = await sb.rpc("pk_set_display_name", { p_user: uid, p_name: ni.value });
      if (r.error) { msg.textContent = "تعذّر الحفظ"; return; }
      ctx.name = ni.value.trim() || null; cache.ctx = ctx; writeCache(); msg.textContent = "تم حفظ الاسم، يظهر على المستندات الجديدة";
    });
    var f = document.getElementById("pk-file");
    document.getElementById("pk-import").addEventListener("click", function () { f.click(); });
    f.addEventListener("change", function () {
      var file = f.files && f.files[0]; if (!file) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          if (!confirm("الاسترجاع بيستبدل البيانات الحالية في كل الفروع المسموحة لك. متأكد؟")) return;
          importJson(String(r.result));
          window.PalmStore.restoreAndSync().then(function () { location.reload(); });
        } catch (e) { alert("الملف غير صالح. اختر ملف نسخة احتياطية من بالم كيدز."); }
      };
      r.readAsText(file);
    });
  }

  var adminLoaded = false;
  async function openAdmin() {
    var d = document.getElementById("preferences"); if (d && d.open) d.close();
    if (!adminLoaded) { await loadScript("admin.js?v=0.9.2"); adminLoaded = true; }
    window.PalmAdmin.open(sb);
  }
  function securityRoute() {
    if (!/^#security(\/|$)/.test(location.hash)) return false;
    history.replaceState(null, "", "#areas");
    if (canAdmin()) openAdmin(); else window.dispatchEvent(new HashChangeEvent("hashchange"));
    return true;
  }
  window.addEventListener("hashchange", securityRoute);
  /* ---------- start ---------- */
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = function () { rej(new Error("load " + src)); }; s.async = false; document.body.appendChild(s); }); }
  function offlineLike(e) { return !navigator.onLine || /failed to fetch|networkerror|load failed|network request failed/i.test(String((e && e.message) || e)); }
  // No network: open from what this device saved last time, read only. Needs a previous sign-in on this device.
  function enterOffline() {
    try {
      var raw = null;
      for (var i = 0; i < window.localStorage.length; i++) { var k = window.localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) raw = window.localStorage.getItem(k); }
      var a = raw && JSON.parse(raw), id = a && ((a.user && a.user.id) || (a.currentSession && a.currentSession.user && a.currentSession.user.id));
      if (!id) return false;
      uid = id; cacheKey = "palmkids.v2." + uid; readCache();
      if (!cache.state || !cache.ctx || !cache.ctx.member) return false;
      ctx = cache.ctx; offlineMode = true; return true;
    } catch (e) { return false; }
  }
  // Drop this device's saved copy and the offline shell, keep a backup of any unsent edits, then start clean from the server.
  async function repairAndReload() {
    try { sessionStorage.setItem("pk-repaired", "1"); } catch (x) {}
    try {
      if (cacheKey) {
        var raw = safe.getItem(cacheKey);
        if (raw && /"dirty":\{[^}]/.test(raw)) safe.setItem("palmkids.backup." + Date.now(), raw);
        safe.removeItem(cacheKey);
      }
    } catch (x) {}
    try { if (navigator.serviceWorker) { var regs = await navigator.serviceWorker.getRegistrations(); for (var i = 0; i < regs.length; i++) await regs[i].unregister(); } } catch (x) {}
    try { if (window.caches) { var ks = await caches.keys(); for (var j = 0; j < ks.length; j++) await caches.delete(ks[j]); } } catch (x) {}
    location.reload();
  }
  async function start() {
    try {
      if (!window.supabase || !CFG.SUPABASE_URL) throw new Error("config");
      sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { storage: safe, persistSession: true, autoRefreshToken: true } });
      if (!navigator.onLine) throw new Error("Failed to fetch");
      var user = await authFlow(); uid = user.id; cacheKey = "palmkids.v2." + uid;
      readCache();
      var c = await sb.rpc("pk_my_context");
      if (c.error) throw c.error;
      ctx = c.data;
      try { var gr = await sb.rpc("pk_user_grants"); if (!gr.error) { cache.grants = gr.data || {}; } } catch (e) { /* offline: use cached grants */ }
      cache.ctx = ctx;
      if (!ctx.member) { showPending(); return; }
      // first sign-in on this device: carry over phase 1 data, upload it if the server is still empty
      if (!cache.state) { try { var old = JSON.parse(safe.getItem(V1KEY)); if (plain(old) && plain(old.data)) { cache.state = old; cache.migrated = true; } } catch (e) {} }
      var pr = await pull();
      var empty = pr.docs.length === 0;
      if (cache.state && cache.migrated && empty) { ctx.branches.forEach(function (b) { cache.dirty[b.id] = true; }); GKEYS.forEach(function (k) { cache.gdirty[k] = true; }); }
      writeCache();
    } catch (e) {
      if (!(offlineLike(e) && enterOffline())) {
      // A start-up failure that is not the network is a broken stored copy or a stale shell: repair once on our own.
      var where = ""; try { where = String((e && e.stack) || "").split("\n").slice(0, 4).join(" | ").replace(/https?:\/\/[^/]+\/[^ ]*\//g, ""); } catch (x) {}
      try { safe.setItem("palmkids.lastError", JSON.stringify({ at: new Date().toISOString(), message: String((e && e.message) || e), where: where })); } catch (x) {}
      if (!offlineLike(e) && e && e.name === "TypeError" && !sessionStorage.getItem("pk-repaired")) { repairAndReload(); return; }
      var o = card('<h2 style="margin:0 0 8px;font-size:18px">مشكلة في الاتصال</h2><p style="font-size:14px;line-height:1.7">' + esc(errText(e)) + '</p><p dir="ltr" style="font-size:11px;color:#5b7370;word-break:break-all">' + esc(where) + '</p><button id="pk-rf" style="' + BTN + '">إعادة المحاولة</button><button id="pk-rp" style="' + BTN + ';background:#e1f1ed;color:#096568">إصلاح النسخة المحفوظة على هذا الجهاز</button>');
      o.querySelector("#pk-rf").addEventListener("click", function () { location.reload(); });
      o.querySelector("#pk-rp").addEventListener("click", function () { repairAndReload(); });
      return;
      }
    }
    var o2 = document.getElementById("pk-auth"); if (o2) o2.remove();
    await loadScript("mobile-shell.js?v=0.9.13");
    await loadScript("searchable-select.js?v=0.9.0");
    try { ui(); } catch (e) { try { safe.setItem("palmkids.lastError", JSON.stringify({ at: new Date().toISOString(), phase: "ui", message: String(e && e.message), stack: String(e && e.stack).slice(0, 600) })); } catch (x) {} console.error("PalmKids ui", e); }
    var pendingConflicts = Object.keys(cache.conflicts || {}).length + Object.keys(cache.gconflicts || {}).length;
    if (offlineMode) setStatus("offlineview"); else if (pendingConflicts) { frozen = true; setStatus("conflict"); } else setStatus("saved");
    try { securityRoute(); } catch (e) { console.error("PalmKids route", e); try { safe.setItem("palmkids.lastError", JSON.stringify({ at: new Date().toISOString(), phase: "route", message: String(e && e.message), stack: String(e && e.stack).slice(0, 600) })); } catch (x) {} }
    if (Object.keys(cache.dirty).length || Object.keys(cache.gdirty).length) scheduleSync(); else { ctx.branches.forEach(function (b) { if (cache.state.data && cache.state.data[b.id]) lastSent[b.id] = stable(cache.state.data[b.id]); }); GKEYS.forEach(function (k) { if (cache.state[k] != null) lastSent["g:" + k] = stable(cache.state[k]); }); }
    setInterval(poll, 30000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
