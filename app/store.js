/* PalmKids storage layer (phase 1). Same state object, now kept on the device:
   localStorage -> sessionStorage -> memory. Backup/restore as a JSON file. */
(function () {
  "use strict";
  var KEY = "palmkids.workspace.review.v1";
  var mem = {};
  function pick(name) {
    try { var s = window[name]; var t = "__pk_t"; s.setItem(t, "1"); s.removeItem(t); return s; } catch (e) { return null; }
  }
  var local = pick("localStorage"), sess = pick("sessionStorage");
  var mode = local ? "local" : (sess ? "session" : "memory");
  function read(s) { try { return s ? s.getItem(KEY) : null; } catch (e) { return null; } }
  function load() {
    var raw = read(local) || read(sess) || mem[KEY] || null;
    if (raw && local && !read(local)) { try { local.setItem(KEY, raw); } catch (e) {} } // migrate old tab data
    return raw;
  }
  var frozen = false; // after a restore, ignore the old page's pagehide save
  function save(text) {
    if (frozen) return mode;
    mem[KEY] = text;
    if (local) { try { local.setItem(KEY, text); return mode; } catch (e) { /* quota or blocked */ } }
    if (sess) { try { sess.setItem(KEY, text); return "session"; } catch (e) {} }
    return "memory";
  }
  function exportJson() {
    return JSON.stringify({ app: "palmkids", version: 1, savedAt: new Date().toISOString(), state: JSON.parse(load() || "null") }, null, 1);
  }
  function importJson(text) {
    var o = JSON.parse(text);
    if (!o || o.app !== "palmkids" || !o.state || !o.state.data) throw new Error("bad file");
    save(JSON.stringify(o.state));
    frozen = true;
  }
  window.PalmStore = { load: load, save: save, exportJson: exportJson, importJson: importJson, mode: function () { return mode; } };

  function ui() {
    var host = document.querySelector("#preferences .fieldlist");
    if (!host || document.getElementById("pk-backup")) return;
    var box = document.createElement("div");
    box.id = "pk-backup";
    box.innerHTML = '<p class="note">النسخة الاحتياطية: احفظ بياناتك في ملف أو استرجعها من ملف.</p>' +
      '<button type="button" class="btn" id="pk-export">حفظ نسخة احتياطية</button> ' +
      '<button type="button" class="btn" id="pk-import">استرجاع من ملف</button>' +
      '<input type="file" id="pk-file" accept="application/json,.json" hidden>';
    var done = host.querySelector("button[data-close]");
    host.insertBefore(box, done);
    document.getElementById("pk-export").addEventListener("click", function () {
      var blob = new Blob([exportJson()], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "palmkids-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(a); a.click(); a.remove();
    });
    var f = document.getElementById("pk-file");
    document.getElementById("pk-import").addEventListener("click", function () { f.click(); });
    f.addEventListener("change", function () {
      var file = f.files && f.files[0]; if (!file) return;
      var r = new FileReader();
      r.onload = function () {
        try { importJson(String(r.result)); location.reload(); }
        catch (e) { alert("الملف غير صالح. اختر ملف نسخة احتياطية من بالم كيدز."); }
      };
      r.readAsText(file);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ui); else ui();
})();
