/* PalmKids admin: staff, roles, per-screen permission matrix, branches, audit. Talks to pk_* RPCs only. */
(function () {
  "use strict";
  var sb = null, data = null, tab = "users", roleSel = "branch_manager", busy = false, note = "";
  var host = null;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var ERR = { forbidden: "لا تملك صلاحية لهذا الإجراء", self_edit: "لا يمكنك تعديل صلاحياتك بنفسك", owner_fixed: "دور المالك ثابت", owner_all_branches: "المالك لكل الفروع", bad_id: "المعرّف حروف إنجليزية صغيرة وأرقام فقط (2 إلى 20)", user_not_found: "المستخدم غير موجود" };
  function errMsg(e) { var m = String((e && e.message) || e); for (var k in ERR) if (m.indexOf(k) >= 0) return ERR[k]; return "حصلت مشكلة: " + m; }
  var CSS = "#pk-admin{position:fixed;inset:0;z-index:2147483500;background:#f4f7f5;overflow:auto;font-family:Cairo,system-ui,sans-serif;color:#16302f;direction:rtl}" +
    "#pk-admin .top{position:sticky;top:0;background:#fff;border-bottom:1px solid #d6e1dd;padding:10px 12px;display:flex;align-items:center;gap:8px;z-index:2}" +
    "#pk-admin h1{font-size:18px;margin:0;flex:1}" +
    "#pk-admin .tabs{display:flex;gap:6px;padding:8px 12px;overflow:auto;background:#fff;border-bottom:1px solid #e3ebe8}" +
    "#pk-admin .tab,#pk-admin button.b{font:600 14px Cairo,system-ui,sans-serif;border:1px solid #bfd0cb;background:#fff;color:#096568;border-radius:8px;padding:7px 12px;white-space:nowrap}" +
    "#pk-admin .tab.on,#pk-admin button.p{background:#096568;color:#fff;border-color:#096568}" +
    "#pk-admin button.d{color:#8a1f1f;border-color:#e3b8b8}" +
    "#pk-admin .wrap{padding:12px;max-width:900px;margin:auto}" +
    "#pk-admin .card{background:#fff;border:1px solid #d6e1dd;border-radius:12px;padding:12px;margin-bottom:10px}" +
    "#pk-admin .row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px}" +
    "#pk-admin .chip{background:#e1f1ed;border-radius:999px;padding:3px 10px;font-size:13px;display:inline-flex;gap:6px;align-items:center}" +
    "#pk-admin .chip.off{background:#eee;color:#777}#pk-admin .chip.deny{background:#fde8e8}" +
    "#pk-admin select,#pk-admin input[type=text],#pk-admin input[type=date]{font:inherit;padding:6px;border:1px solid #bfd0cb;border-radius:8px;background:#fff;max-width:100%}" +
    "#pk-admin .muted{color:#5d7370;font-size:13px}#pk-admin .note{background:#fff4e0;border:1px solid #f0d9a8;border-radius:8px;padding:8px;margin-bottom:10px;font-size:13px}" +
    "#pk-admin .mx{overflow:auto;max-height:70vh;border:1px solid #d6e1dd;border-radius:10px;background:#fff}#pk-admin table{border-collapse:collapse;font-size:12px}" +
    "#pk-admin th,#pk-admin td{border:1px solid #e3ebe8;padding:4px 6px;text-align:center}#pk-admin th{background:#eef5f2;position:sticky;top:0}" +
    "#pk-admin td.s,#pk-admin th.s{position:sticky;right:0;background:#fff;text-align:right;min-width:150px;z-index:1}#pk-admin th.s{background:#eef5f2;z-index:3}" +
    "#pk-admin .gr td{background:#f1f6f4;font-weight:700;text-align:right}";
  function css() { if (document.getElementById("pk-admin-css")) return; var s = document.createElement("style"); s.id = "pk-admin-css"; s.textContent = CSS; document.head.appendChild(s); }
  async function rpc(name, args) { var r = await sb.rpc(name, args || {}); if (r.error) throw r.error; return r.data; }
  async function reload() { data = await rpc("pk_admin_overview"); }
  async function run(fn) { if (busy) return; busy = true; try { await fn(); note = ""; await reload(); } catch (e) { note = errMsg(e); } busy = false; draw(); }
  function bName(id) { if (!id) return "كل الفروع"; var b = data.branches.filter(function (x) { return x.id === id; })[0]; return b ? b.name : id; }
  function rName(id) { var r = data.roles.filter(function (x) { return x.id === id; })[0]; return r ? r.name : id; }
  function sName(id) { if (id === "*") return "كل الشاشات"; var s = data.screens.filter(function (x) { return x.id === id; })[0]; return s ? s.label : id; }
  function aName(id) { if (id === "*") return "كل الإجراءات"; var a = data.actions.filter(function (x) { return x.id === id; })[0]; return a ? a.label : id; }
  function opts(list, sel, blank) { return (blank ? '<option value="">' + blank + "</option>" : "") + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === sel ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join(""); }
  function branchOpts(allowAll) { var l = data.branches.filter(function (b) { return b.active; }).map(function (b) { return [b.id, b.name]; }); return (allowAll && data.owner ? '<option value="">كل الفروع</option>' : "") + opts(l, ""); }

  function usersView() {
    var out = (note ? '<div class="note">' + esc(note) + "</div>" : "");
    data.users.forEach(function (u) {
      var me = u.id === data.me, pending = !u.members.length;
      out += '<div class="card" data-u="' + u.id + '"><b>' + esc(u.name || "بدون اسم") + '</b> <span class="muted" dir="ltr">' + esc(u.email) + "</span>" + (me ? ' <span class="chip">أنت</span>' : "") + (pending ? ' <span class="chip off">بانتظار التفعيل</span>' : "");
      out += '<div class="row"><input type="text" class="f-name" maxlength="60" placeholder="الاسم الظاهر على السندات" value="' + esc(u.name || "") + '"><button class="b" data-act="savename">حفظ الاسم</button></div>';
      out += '<div class="row">';
      u.members.forEach(function (m) {
        out += '<span class="chip' + (m.active ? "" : " off") + '">' + esc(rName(m.role)) + " · " + esc(bName(m.branch)) +
          (me ? "" : ' <button class="b" data-act="toggle" data-id="' + m.id + '" data-role="' + esc(m.role) + '" data-br="' + esc(m.branch || "") + '" data-on="' + (m.active ? 1 : 0) + '">' + (m.active ? "إيقاف" : "تفعيل") + '</button><button class="b d" data-act="rm" data-id="' + m.id + '">حذف</button>') + "</span>";
      });
      out += "</div>";
      if (u.overrides.length) {
        out += '<div class="row muted">استثناءات:</div><div class="row">';
        u.overrides.forEach(function (o) { out += '<span class="chip' + (o.allow ? "" : " deny") + '">' + (o.allow ? "سماح" : "منع") + " " + esc(aName(o.action)) + " · " + esc(sName(o.screen)) + " · " + esc(bName(o.branch)) + (o.expires ? " · حتى " + esc(String(o.expires).slice(0, 10)) : "") + (me ? "" : ' <button class="b d" data-act="clro" data-id="' + o.id + '">حذف</button>') + "</span>"; });
        out += "</div>";
      }
      if (!me) {
        out += '<div class="row"><select class="f-role">' + opts(data.roles.map(function (r) { return [r.id, r.name]; }), "", "اختر دور") + '</select><select class="f-br">' + branchOpts(true) + '</select><button class="b p" data-act="add">إضافة دور</button></div>';
        out += '<details><summary class="muted">إضافة استثناء لهذا الشخص</summary><div class="row"><select class="o-br">' + branchOpts(true) + '</select><select class="o-sc">' + opts([["*", "كل الشاشات"]].concat(data.screens.map(function (s) { return [s.id, s.label]; })), "*") + '</select><select class="o-ac">' + opts([["*", "كل الإجراءات"]].concat(data.actions.map(function (a) { return [a.id, a.label]; })), "view") + '</select><select class="o-al"><option value="1">سماح</option><option value="0">منع</option></select><input type="date" class="o-ex"><button class="b p" data-act="addov">حفظ الاستثناء</button></div></details>';
      }
      out += "</div>";
    });
    return out || '<p class="muted">لا يوجد مستخدمون</p>';
  }
  function rolesView() {
    if (!data.owner) return '<p class="muted">إدارة الأدوار للمالك فقط.</p>';
    var perms = {}; data.role_perms.forEach(function (p) { perms[p[0] + "|" + p[1] + "|" + p[2]] = 1; });
    var role = data.roles.filter(function (r) { return r.id === roleSel; })[0] || data.roles[0]; roleSel = role.id;
    var out = (note ? '<div class="note">' + esc(note) + "</div>" : "") + '<div class="card"><div class="row"><select id="pk-rsel">' + opts(data.roles.map(function (r) { return [r.id, r.name + (r.is_owner ? " (ثابت)" : "")]; }), roleSel) + '</select></div>' +
      '<div class="row"><input type="text" id="pk-nr-id" placeholder="معرّف الدور (إنجليزي)" dir="ltr"><input type="text" id="pk-nr-name" placeholder="اسم الدور"><button class="b p" data-act="newrole">إنشاء دور</button></div></div>';
    if (role.description) out += '<p class="muted" id="pk-rdesc"><b>الدور الافتراضي:</b> ' + esc(role.description) + '</p>';
    if (role.is_owner) return out + '<p class="muted">المالك يملك كل الصلاحيات على كل الفروع.</p>';
    out += '<p class="muted">علّم الإجراءات المسموحة لدور «' + esc(role.name) + '» في كل شاشة. الافتراضي يمنح الحد الأدنى فقط (البيانات الحساسة والحذف والترحيل والتصدير والمشاركة منح صريح). كل تغيير يُحفظ فوراً ويُسجَّل في سجل الرقابة.</p><div class="mx"><table><tr><th class="s">الشاشة</th>' + data.actions.map(function (a) { return "<th>" + esc(a.label) + "</th>"; }).join("") + "</tr>";
    var grp = "";
    data.screens.forEach(function (s) {
      if (s.grp !== grp) { grp = s.grp; out += '<tr class="gr"><td colspan="' + (data.actions.length + 1) + '">' + esc(grp) + "</td></tr>"; }
      out += '<tr><td class="s">' + esc(s.label) + "</td>" + data.actions.map(function (a) { return '<td><input type="checkbox" data-act="perm" data-s="' + esc(s.id) + '" data-a="' + esc(a.id) + '"' + (perms[role.id + "|" + s.id + "|" + a.id] ? " checked" : "") + "></td>"; }).join("") + "</tr>";
    });
    return out + "</table></div>";
  }
  function branchesView() {
    if (!data.owner) return '<p class="muted">إدارة الفروع للمالك فقط.</p>';
    var out = (note ? '<div class="note">' + esc(note) + "</div>" : "");
    data.branches.forEach(function (b) {
      out += '<div class="card" data-b="' + esc(b.id) + '"><div class="row"><input type="text" class="bn" value="' + esc(b.name) + '"><span class="muted" dir="ltr">' + esc(b.id) + '</span><label><input type="checkbox" class="ba"' + (b.active ? " checked" : "") + '> فعّال</label><button class="b p" data-act="savebr" data-sort="' + b.sort + '">حفظ</button></div></div>';
    });
    return out + '<div class="card"><b>فرع جديد</b><div class="row"><input type="text" id="pk-nb-id" placeholder="معرّف (إنجليزي صغير)" dir="ltr"><input type="text" id="pk-nb-name" placeholder="اسم الفرع"><button class="b p" data-act="newbr">إضافة</button></div></div>';
  }
  var auditRows = null;
  function auditView() {
    var out = (note ? '<div class="note">' + esc(note) + "</div>" : "");
    if (!auditRows) return out + '<p class="muted">جاري التحميل…</p>';
    var em = {}; data.users.forEach(function (u) { em[u.id] = u.email; });
    out += '<div class="card">' + (auditRows.length ? "" : '<span class="muted">لا يوجد سجل</span>');
    auditRows.forEach(function (r) { out += '<div class="row muted"><span dir="ltr">' + esc(String(r.at).slice(0, 16).replace("T", " ")) + "</span><b>" + esc(em[r.user_id] || (r.user_id || "").slice(0, 8)) + "</b><span>" + esc(bName(r.branch_id)) + " · " + esc(r.screen) + " · " + esc(r.action) + "</span></div>"; });
    return out + "</div>";
  }
  function draw() {
    if (!host) return;
    var names = { users: "الموظفون", roles: "الأدوار والصلاحيات", branches: "الفروع", audit: "السجل" };
    var mx0 = host.querySelector(".mx"), sv = mx0 ? [mx0.scrollTop, mx0.scrollLeft] : null, hs = host.scrollTop;
    var body = tab === "users" ? usersView() : tab === "roles" ? rolesView() : tab === "branches" ? branchesView() : auditView();
    host.innerHTML = '<div class="top"><h1>إدارة الصلاحيات</h1><button class="b" data-act="close">إغلاق</button></div><div class="tabs">' + Object.keys(names).map(function (k) { return '<button class="tab' + (k === tab ? " on" : "") + '" data-tab="' + k + '">' + names[k] + "</button>"; }).join("") + '</div><div class="wrap">' + body + "</div>";
    var mx1 = host.querySelector(".mx"); if (sv && mx1) { mx1.scrollTop = sv[0]; mx1.scrollLeft = sv[1]; } host.scrollTop = hs;
  }
  async function onClick(e) {
    var t = e.target.closest("[data-tab],[data-act]"); if (!t) return;
    if (t.dataset.tab) { tab = t.dataset.tab; note = ""; if (tab === "audit") { auditRows = null; draw(); try { auditRows = await rpc("pk_audit_list", { p_branch: null, p_limit: 100 }); } catch (er) { note = errMsg(er); auditRows = []; } } draw(); return; }
    var a = t.dataset.act, card = t.closest("[data-u],[data-b]");
    if (a === "close") { host.remove(); host = null; return; }
    if (a === "perm") return; // handled on change
    if (a === "savename") return run(function () { return rpc("pk_set_display_name", { p_user: card.dataset.u, p_name: card.querySelector(".f-name").value }); });
    if (a === "toggle") return run(function () { return rpc("pk_set_member", { p_user: card.dataset.u, p_role: t.dataset.role, p_branch: t.dataset.br || null, p_active: t.dataset.on !== "1" }); });
    if (a === "rm") { if (!confirm("حذف هذا الدور من الشخص؟")) return; return run(function () { return rpc("pk_remove_member", { p_id: Number(t.dataset.id) }); }); }
    if (a === "clro") return run(function () { return rpc("pk_clear_override", { p_id: Number(t.dataset.id) }); });
    if (a === "add") { var role = card.querySelector(".f-role").value, br = card.querySelector(".f-br").value; if (!role) { note = "اختر الدور"; return draw(); } return run(function () { return rpc("pk_set_member", { p_user: card.dataset.u, p_role: role, p_branch: br || null, p_active: true }); }); }
    if (a === "addov") { var ex = card.querySelector(".o-ex").value; return run(function () { return rpc("pk_set_override", { p_user: card.dataset.u, p_branch: card.querySelector(".o-br").value || null, p_screen: card.querySelector(".o-sc").value, p_action: card.querySelector(".o-ac").value, p_allow: card.querySelector(".o-al").value === "1", p_expires: ex ? ex + "T23:59:59+02:00" : null }); }); }
    if (a === "newrole") { var id = document.getElementById("pk-nr-id").value.trim(), nm = document.getElementById("pk-nr-name").value.trim(); if (!/^[a-z0-9_]{2,20}$/.test(id) || !nm) { note = "اكتب معرّفاً إنجليزياً واسماً"; return draw(); } return run(async function () { await rpc("pk_upsert_role", { p_id: id, p_name: nm }); roleSel = id; }); }
    if (a === "savebr") return run(function () { return rpc("pk_upsert_branch", { p_id: card.dataset.b, p_name: card.querySelector(".bn").value.trim(), p_active: card.querySelector(".ba").checked, p_sort: Number(t.dataset.sort) }); });
    if (a === "newbr") { var bid = document.getElementById("pk-nb-id").value.trim(), bn = document.getElementById("pk-nb-name").value.trim(); if (!bn) { note = "اكتب اسم الفرع"; return draw(); } return run(function () { return rpc("pk_upsert_branch", { p_id: bid, p_name: bn, p_active: true, p_sort: data.branches.length + 1 }); }); }
  }
  function onChange(e) {
    var t = e.target;
    if (t.id === "pk-rsel") { roleSel = t.value; return draw(); }
    if (t.dataset && t.dataset.act === "perm") { var on = t.checked; return run(function () { return rpc("pk_set_role_perm", { p_role: roleSel, p_screen: t.dataset.s, p_action: t.dataset.a, p_on: on }); }); }
  }
  async function open(client) {
    if (host) return; sb = client || sb; css();
    host = document.createElement("div"); host.id = "pk-admin"; host.innerHTML = '<div class="wrap"><p class="muted">جاري التحميل…</p></div>';
    document.body.appendChild(host); host.addEventListener("click", onClick); host.addEventListener("change", onChange);
    try { await reload(); tab = "users"; note = ""; } catch (e) { note = errMsg(e); data = { users: [], branches: [], roles: [], screens: [], actions: [], role_perms: [], owner: false, me: null }; }
    draw();
  }
  window.PalmAdmin = { open: open };
})();
