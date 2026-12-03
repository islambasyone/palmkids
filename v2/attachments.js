(function () {
  "use strict";

  const records = new Map();
  const MODULE_KEY = "attachments-v1";
  const BUCKET = "pk-attachments";
  const views = new WeakMap();
  const previews = new Map();
  const downloads = new Set();
  const fallbackPolicies = new Map();
  const maxFile = 8 * 1024 * 1024;
  const maxTotal = 32 * 1024 * 1024;
  const mib = 1024 * 1024;
  const defaultPolicy = () => ({formats:["pdf","png","jpg"],fileMiB:8,batch:10,totalMiB:32});
  const types = {jpg:"image/jpeg", jpeg:"image/jpeg", png:"image/png", pdf:"application/pdf"};
  const actions = {add:"إضافة مرفق", view:"معاينة مرفق", download:"تنزيل مرفق", remove:"حذف مرفق",edit:"تعديل بيانات مستند","remove-failed":"فشل حذف مرفق"};
  let serial = 0;

  function element(tag, text, cls) {
    const part = document.createElement(tag);
    if (text !== undefined) part.textContent = text;
    if (cls) part.className = cls;
    return part;
  }

  function button(text, handler, cls) {
    const control = element("button", text, cls);
    control.type = "button";
    control.addEventListener("click", handler);
    return control;
  }

  function clearPreview(host) {
    const preview = previews.get(host);
    if (!preview) return;
    URL.revokeObjectURL(preview.url);
    preview.box.remove();
    previews.delete(host);
  }

  new MutationObserver(() => {
    for (const [host, preview] of previews) {
      if (!host.contains(preview.box) || !host.isConnected) clearPreview(host);
    }
  }).observe(document.documentElement, {subtree:true, childList:true});

  window.addEventListener("pagehide", () => {
    for (const host of previews.keys()) clearPreview(host);
    for (const url of downloads) URL.revokeObjectURL(url);
    downloads.clear();
    for (const state of records.values()) {
      state.files.length = 0;
      state.journal.length = 0;
    }
    records.clear();
    document.querySelectorAll(".att-panel").forEach(panel => panel.replaceChildren());
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) window.location.reload();
  });

  function formatSize(bytes) {
    return bytes < 1024 ? bytes+" B" : bytes < 1024*1024 ? Math.ceil(bytes/1024)+" KB" : (bytes/1024/1024).toFixed(1)+" MB";
  }

  function policyFor(api,branch) {
    if (!api.session && !fallbackPolicies.has(branch)) fallbackPolicies.set(branch,defaultPolicy());
    const value = api.session ? api.session("attachmentPolicy",defaultPolicy()) : fallbackPolicies.get(branch);
    const caps = defaultPolicy();
    const selected = caps.formats.filter(format => Array.isArray(value.formats) && value.formats.includes(format));
    value.formats = selected.length ? selected : caps.formats;
    for (const key of ["fileMiB","batch","totalMiB"]) {
      const limit = Number(value[key]);
      value[key] = Number.isInteger(limit) ? Math.min(Math.max(1,limit),caps[key]) : caps[key];
    }
    value.fileMiB=Math.min(value.fileMiB,value.totalMiB);
    return value;
  }

  function policyControls(policy,apply) {
    const details = element("details",undefined,"att-policy");
    const form = element("form");
    const formats = element("fieldset");
    formats.append(element("legend","أنواع الملفات المقبولة"));
    const checks = ["pdf","png","jpg"].map(format => {
      const label = element("label");
      const input = element("input");
      input.type = "checkbox";
      input.checked = policy.formats.includes(format);
      input.value = format;
      label.append(input,document.createTextNode(format.toUpperCase()));
      formats.append(label);
      return input;
    });
    form.append(formats);
    const limits = {};
    for (const [key,title,maximum] of [["fileMiB","حجم الملف (MiB)",8],["batch","عدد الملفات في المرة",10],["totalMiB","مساحة مرفقات الفرع (MiB)",32]]) {
      const label = element("label",title);
      const input = element("input");
      input.type = "number"; input.min = "1"; input.max = String(maximum);
      input.required = true; input.step = "1"; input.value = policy[key]; input.dir = "ltr";
      label.append(input); form.append(label); limits[key] = input;
    }
    const error = element("span","","att-note");
    error.setAttribute("role","status");
    const save = element("button","حفظ إعدادات المرفقات");
    save.type = "submit";
    form.append(error,save);
    form.addEventListener("submit",event => {
      event.preventDefault();
      const selected = checks.filter(input => input.checked).map(input=>input.value);
      if (!selected.length) { error.textContent = "اختر نوع ملف واحدًا على الأقل."; return; }
      if (!form.reportValidity()) return;
      const changes = {formats:selected};
      for (const [key,input] of Object.entries(limits)) changes[key]=Number(input.value);
      if (changes.fileMiB > changes.totalMiB) { error.textContent = "حجم الملف يتجاوز مساحة الفرع."; return; }
      apply(changes);
    });
    details.append(element("summary","إعدادات مرفقات الفرع"),form);
    return details;
  }

  function documentEditor(file,types,save,cancel) {
    const form = element("form",undefined,"att-editor");
    const select = element("select");
    const description = element("input");
    const expiry = element("input");
    const empty = element("option","بدون تحديد"); empty.value="";
    select.append(empty);
    for (const text of new Set([...types,file.documentType].filter(Boolean))) {
      const option=element("option",text);
      option.value=text; select.append(option);
    }
    select.value=file.documentType || "";
    description.value=file.description || ""; description.maxLength=160;
    expiry.type="date"; expiry.dir="ltr"; expiry.value=file.expiry || "";
    for (const [title,control] of [["نوع المستند",select],["وصف مختصر",description],["تاريخ الانتهاء",expiry]]) {
      const label=element("label",title);
      label.append(control); form.append(label);
    }
    const submit=element("button","حفظ بيانات المستند");
    submit.type="submit";
    form.append(submit,button("إلغاء التعديل",cancel));
    form.addEventListener("submit",event=>{
      event.preventDefault();
      if (form.reportValidity()) save({documentType:select.value,description:description.value.trim(),expiry:expiry.value});
    });
    return form;
  }

  function documentSummary(value) {
    return [value.documentType,value.description,value.expiry && "ينتهي "+value.expiry].filter(Boolean).join(" · ");
  }

  function compatibleImage(bytes, mime) {
    if (mime === "image/png") {
      const signature = [137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82];
      if (!signature.every((value, index) => bytes[index] === value) || bytes.length < 33) return false;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return validDimensions(view.getUint32(16), view.getUint32(20));
    }
    if (bytes[0] !== 255 || bytes[1] !== 216) return false;
    let i = 2;
    while (i+4 < bytes.length && bytes[i] === 255) {
      while (bytes[i] === 255) i++;
      const marker = bytes[i++];
      if (marker === 217 || marker === 218) break;
      const length = (bytes[i]<<8) + bytes[i+1];
      if (length < 2 || i+length > bytes.length) return false;
      if ([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)) {
        return length >= 8 && validDimensions((bytes[i+5]<<8)+bytes[i+6], (bytes[i+3]<<8)+bytes[i+4]);
      }
      i += length;
    }
    return false;
  }

  function validDimensions(width,height) {
    return width > 0 && height > 0 && width <= 12000 && height <= 12000 && width*height <= 12000000;
  }

  async function cleanImage(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!validDimensions(image.naturalWidth,image.naturalHeight)) throw new Error();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext("2d").drawImage(image,0,0);
      const clean = await new Promise(resolve => canvas.toBlob(resolve,blob.type,.9));
      if (!clean || !clean.size || clean.size > maxFile) throw new Error();
      return clean;
    } catch {
      throw new Error("تعذرت قراءة الصورة ضمن الحجم المسموح.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function prepare(file) {
    if (!window.crypto?.subtle) throw new Error("يتطلب فحص الملف اتصال HTTPS أو عنوان التشغيل المحلي.");
    const name = String(file.name || "").trim();
    const ext = name.split(".").pop().toLowerCase();
    const mime = Object.hasOwn(types,ext) ? types[ext] : "";
    if (!mime || !name.includes(".") || /[\\/\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name) || name.length > 150) {
      throw new Error("اختر اسم ملف واضحًا من نوع PDF أو PNG أو JPG.");
    }
    if (!file.size || file.size > maxFile) throw new Error("الحجم المسموح أكبر من صفر وحتى 8 MB للملف.");
    if (file.type && file.type !== mime && file.type !== "application/octet-stream") throw new Error("نوع الملف لا يطابق امتداده.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    let blob = new Blob([bytes],{type:mime});
    if (mime === "application/pdf") {
      const text = new TextDecoder("latin1").decode(bytes);
      const names = text.replace(/#([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex,16)));
      if (!/^%PDF-\d\.\d/.test(text) || !/\d+\s+\d+\s+obj\b/.test(text) || !/\bstartxref\s+\d+\s+%%EOF\s*$/.test(text) ||
        /\/(?:JavaScript|JS|Launch|OpenAction|AA|EmbeddedFile|Filespec|RichMedia|XFA|Encrypt|SubmitForm|ImportData|GoToR|URI)\b/i.test(names)) {
        throw new Error("اختر ملف PDF عاديًا، خاليًا من التشفير والمحتوى التفاعلي والمرفقات.");
      }
    } else {
      if (!compatibleImage(bytes,mime)) throw new Error("الامتداد ومحتوى الصورة أو أبعادها غير متطابقين.");
      blob = await cleanImage(blob);
    }
    const digest = await crypto.subtle.digest("SHA-256",bytes);
    const hash = [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
    return {name,blob,hash,mime,size:blob.size};
  }

  function exampleFile() {
    const stream = "BT /F1 18 Tf 40 150 Td (PalmKids - sample attachment) Tj ET";
    const parts = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 340 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      "<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream"
    ];
    let source = "%PDF-1.4\n";
    const offsets = [0];
    parts.forEach((part,index) => {
      offsets.push(source.length);
      source+=(index+1)+" 0 obj\n"+part+"\nendobj\n";
    });
    const xref = source.length;
    source+="xref\n0 6\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("");
    source+="trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
    return new File([source],"PalmKids-example.pdf",{type:"application/pdf"});
  }

  function render(host,api,options={}) {
    clearPreview(host);
    host.replaceChildren();
    const branch = String(api.branchKey || api.branch || "");
    const type = String(options.entityType || "");
    const id = String(options.entityId ?? "").trim();
    const parentGrant = options.parentGrant || ({employee:"staff",child:"attendance"})[type];
    const key = JSON.stringify([branch,type,id]);
    const token = {};
    const profile = api.profile;
    views.set(host,token);
    const allowed = grant => Boolean(branch && id && type && parentGrant && typeof api.can === "function" &&
      api.can(parentGrant,false) && api.can("attachmentView",false) && api.can(grant,false));
    const current = grant => host.isConnected && host.contains(panel) && views.get(host) === token && records.get(key) === state && profile === api.profile &&
      branch === String(api.branchKey || api.branch || "") && allowed(grant);
    if (!allowed("attachmentView")) {
      host.append(element("p","عرض المرفقات غير متاح لهذا الحساب.","att-note"));
      return;
    }
    if (!records.has(key)) {
      const saved = (typeof api.module === "function" ? api.module(MODULE_KEY) : null) || {};
      const record = saved[key] || {};
      records.set(key,{files:Array.isArray(record.files) ? record.files.slice() : [],journal:Array.isArray(record.journal) ? record.journal.slice() : []});
    }
    const state = records.get(key);
    function persist() {
      if (typeof api.module !== "function") return;
      const all = Object.assign({}, api.module(MODULE_KEY) || {});
      all[key] = {files:state.files.map(file => ({id:file.id,name:file.name,mime:file.mime,size:file.size,hash:file.hash,path:file.path,actor:file.actor,at:file.at,documentType:file.documentType || "",description:file.description || "",expiry:file.expiry || "",deleteFailed:file.deleteFailed || "",deleteError:file.deleteError || ""})),journal:state.journal.slice(0,200)};
      api.module(MODULE_KEY, all);
    }
    const policy = policyFor(api,branch);
    const panel = element("section",undefined,"att-panel");
    panel.setAttribute("aria-label","المرفقات");
    host.append(panel);
    const note = element("p","","att-status");
    note.setAttribute("role","status");
    const fileList = element("ul",undefined,"att-files");
    const journal = element("details",undefined,"att-history");
    const journalList = element("ul");
    journal.append(element("summary","سجل المرفقات"),journalList);
    const entity = ({child:"ملف طفل",employee:"ملف موظف"})[type] || "ملف";
    function log(action,file,detail="") {
      const time = new Intl.DateTimeFormat("ar-EG-u-nu-latn",{timeZone:"Africa/Cairo",dateStyle:"short",timeStyle:"short"}).format(new Date());
      state.journal.unshift({action:actions[action],name:file.name,time,actor:api.employee,detail});
      api.log(actions[action],entity+" "+id+" · مرفق "+file.id,"","","attachmentView");
    }
    function updateHistory() {
      journalList.replaceChildren();
      for (const entry of state.journal) {
        const line=element("li",entry.action+" · "+entry.name+" · "+entry.actor+" · "+entry.time);
        if (entry.detail) line.append(element("small",entry.detail));
        journalList.append(line);
      }
      if (!state.journal.length) journalList.append(element("li","لا توجد حركات بعد."));
    }
    async function preview(file,opener,section) {
      if (!current("attachmentView") || !state.files.includes(file)) return;
      let url;
      try { url = await api.storage.signed(file.path, 600); }
      catch (error) { note.textContent = "تعذّر فتح المعاينة. جرّب التنزيل أو أعد المحاولة."; return; }
      if (!current("attachmentView")) return;
      clearPreview(host);
      const box = element("div",undefined,"att-preview");
      previews.set(host,{box,url});
      const close = button("إغلاق المعاينة",() => { clearPreview(host); opener.focus(); });
      if (file.mime === "application/pdf") {
        const title = element("b",file.name);
        title.dir = "auto";
        const details = element("span","PDF · "+formatSize(file.size),"att-note");
        details.dir = "ltr";
        const external = button("فتح في عارض PDF بالجهاز",() => {
          if (!current("attachmentView") || previews.get(host)?.box!==box || !state.files.includes(file)) return;
          window.open(url,"_blank","noopener,noreferrer");
          log("view",file);
          updateHistory();
        });
        box.append(title,details,external);
        if (window.matchMedia?.("(min-width: 48rem)").matches && navigator.pdfViewerEnabled === true) {
          const frame = element("object");
          frame.type = "application/pdf";
          frame.setAttribute("aria-label","معاينة "+file.name);
          frame.data = url+"#toolbar=0";
          frame.append(element("p","استخدم عارض PDF بالجهاز لقراءة هذا الملف.","att-note"));
          box.append(frame);
        }
      } else {
        const image = element("img");
        image.alt = "معاينة "+file.name;
        image.src = url;
        box.append(image);
      }
      box.append(close);
      section.append(box);
      close.focus({preventScroll:true});
      log("view",file);
      updateHistory();
    }
    async function download(file) {
      if (!current("attachmentDownload") || !state.files.includes(file)) return;
      let url;
      try { url = await api.storage.signed(file.path, 600, file.name); }
      catch (error) { note.textContent = "تعذّر تنزيل الملف. أعد المحاولة."; return; }
      if (!current("attachmentDownload")) return;
      const link = element("a");
      link.href = url;
      link.download = file.name;
      link.click();
      log("download",file);
      updateHistory();
    }
    function refreshList() {
      clearPreview(host);
      fileList.replaceChildren();
      for (const file of state.files) {
        const row = element("li",undefined,"att-row");
        const copy = element("div",undefined,"att-copy");
        const title = element("b",file.name);
        title.dir = "auto";
        copy.append(title,element("small",file.name.split(".").pop().toUpperCase()+" · "+formatSize(file.size)+" · "+file.actor));
        const metadata=documentSummary(file);
        if (metadata) copy.append(element("small",metadata));
        if (file.deleteFailed) {
          const warn = element("small","لم يتم حذف الملف من التخزين — المرفق محفوظ. جرّب الحذف تاني أو نزّله قبل الحذف.","att-warn");
          warn.setAttribute("role","alert");
          copy.append(warn);
        }
        const controls = element("div",undefined,"att-actions");
        const view = button("معاينة",()=>preview(file,view,row));
        controls.append(view);
        if (allowed("attachmentAdd")) {
          const edit=button("بيانات المستند",()=>{
            if (!current("attachmentAdd") || !state.files.includes(file)) return;
            const catalog=api.catalog?.(type==="employee"?"employeeDocumentTypes":"childDocumentTypes") || [];
            const editor=documentEditor(file,catalog,changes=>{
              if (!current("attachmentAdd") || !state.files.includes(file)) return;
              const before=documentSummary(file) || "بدون بيانات";
              const after=documentSummary(changes) || "بدون بيانات";
              if (file.documentType!==changes.documentType || file.description!==changes.description || file.expiry!==changes.expiry) {
                Object.assign(file,changes); log("edit",file,"قبل التعديل · "+before+" | بعد التعديل · "+after);
              }
              refreshList();
              note.textContent="حُفظت بيانات المستند."; note.focus({preventScroll:true});
            },()=>{editor.remove();edit.disabled=false;edit.focus({preventScroll:true});});
            edit.disabled=true; row.append(editor); editor.querySelector("select").focus({preventScroll:true});
          });
          controls.append(edit);
        }
        if (allowed("attachmentDownload")) controls.append(button("تنزيل",()=>download(file)));
        if (allowed("attachmentDelete")) {
          const remove = button("حذف",() => {
            if (!current("attachmentDelete") || !state.files.includes(file)) return;
            const confirm = element("div",undefined,"att-confirm");
            remove.disabled = true;
            const cancel = button("إلغاء",()=>{confirm.remove();remove.disabled=false;remove.focus();});
            const go = button("تأكيد الحذف",async () => {
              if (!current("attachmentDelete") || !state.files.includes(file)) return;
              go.disabled = true;
              let failure = null;
              if (file.path) { try { await api.storage.remove([file.path]); } catch (e) { failure = e; } }
              if (failure) {
                file.deleteFailed = new Date().toISOString();
                file.deleteError = String(failure.message || failure).slice(0,300);
                persist();
                log("remove-failed",file,"فشل حذف الملف من التخزين · "+file.deleteError);
                confirm.remove(); remove.disabled = false; refreshList();
                note.textContent = "ما قدرناش نحذف الملف من التخزين، فالمرفق لسه محفوظ وظاهر. جرّب الحذف تاني.";
                note.focus({preventScroll:true});
                return;
              }
              state.files.splice(state.files.indexOf(file),1);
              persist();
              log("remove",file);
              refreshList();
              note.textContent = "حُذف المرفق.";
              note.focus();
            },"att-danger");
            confirm.append(element("span","حذف "+file.name+"؟"),go,cancel);
            row.append(confirm);
            cancel.focus();
          },"att-danger");
          controls.append(remove);
        }
        row.append(copy,controls);
        fileList.append(row);
      }
      if (!state.files.length) fileList.append(element("li","لم تُضف مرفقات لهذا الملف.","att-empty"));
      updateHistory();
    }
    note.tabIndex = -1;
    if (allowed("attachmentAdd")) {
      const uploader = element("div",undefined,"att-uploader");
      const label = element("label","اختيار ملفات تجريبية","att-pick");
      const input = element("input");
      input.type = "file"; input.multiple = true;
      input.accept = policy.formats.flatMap(format=>format==="jpg"?[".jpg",".jpeg"]:["."+format]).join(",");
      const uid = ++serial;
      input.id = "attachment-input-"+uid; label.htmlFor = input.id;
      const help = element("p",policy.formats.map(format=>format.toUpperCase()).join(" / ")+" · حتى "+policy.fileMiB+" MiB للملف و"+policy.batch+" ملفات في المرة. تُرفع الملفات إلى مساحة الفرع على الخادم وتُحفظ مع ملف الطفل أو الموظف.","att-note");
      help.id = "attachment-help-"+uid;
      input.setAttribute("aria-describedby",help.id);
      const example = button("إضافة ملف مثال",()=>add([exampleFile()]),"att-example");
      example.hidden = !policy.formats.includes("pdf");
      function withinPolicy(files,stored) {
        if (files.length>policy.batch) throw new Error("الحد الأقصى لعدد الملفات في المرة "+policy.batch+".");
        let branchUsed=0, sessionUsed=0;
        for (const [scope,record] of records) {
          const size = record.files.reduce((sum,item)=>sum+(Number(item.size)||0),0);
          sessionUsed+=size;
          if (JSON.parse(scope)[0]===branch) branchUsed+=size;
        }
        let incoming=0;
        for (const file of files) {
          const extension = file.name.split(".").pop().toLowerCase().replace(/^jpeg$/,"jpg");
          if (!policy.formats.includes(extension)) throw new Error("هذا النوع غير مسموح في إعدادات مرفقات الفرع.");
          const size = stored ? (Number(file.size)||0) : file.size;
          if (!size || size>policy.fileMiB*mib) throw new Error("الحجم المسموح أكبر من صفر وحتى "+policy.fileMiB+" MiB للملف.");
          incoming+=size;
        }
        if (branchUsed+incoming>policy.totalMiB*mib) throw new Error("مساحة مرفقات الفرع تتجاوز "+policy.totalMiB+" MiB.");
        if (sessionUsed+incoming>maxTotal) throw new Error("مساحة ملفات التجربة على الجهاز تتجاوز 32 MiB.");
      }
      async function add(files) {
        if (!current("attachmentAdd") || input.disabled || !files.length) return;
        input.disabled = true; example.disabled = true;
        note.textContent = "جارٍ تجهيز الملفات…";
        try {
          withinPolicy(files,false);
          const ready = [];
          for (const file of files) ready.push(await prepare(file));
          if (!current("attachmentAdd")) return;
          if (new Set([...state.files,...ready].map(f=>f.hash)).size !== state.files.length+ready.length) {
            throw new Error("هذه المجموعة تحتوي على ملف مكرر. اختر الملفات الجديدة فقط.");
          }
          withinPolicy(ready,true);
          const uploaded = [];
          try {
            for (const file of ready) {
              const id = crypto.randomUUID();
              const ext = file.name.split(".").pop().toLowerCase().replace(/^jpeg$/,"jpg");
              const path = branch+"/"+type+"/"+id+"/"+id+"."+ext;
              await api.storage.upload(path,file.blob,file.mime);
              uploaded.push(path);
              state.files.unshift({id,name:file.name,mime:file.mime,size:file.blob.size,hash:file.hash,path,
                actor:api.employee,at:new Date().toISOString(),documentType:"",description:"",expiry:""});
              log("add",{...file,id});
            }
          } catch (error) {
            if (uploaded.length) api.storage.remove(uploaded).catch(()=>{});
            state.files.splice(0,uploaded.length);
            throw new Error("تعذّر رفع الملفات إلى الخادم. راجع الاتصال وصلاحية الإرفاق.");
          }
          persist();
          refreshList();
          note.textContent = "تمت إضافة "+ready.length+" من الملفات.";
        } catch (error) {
          if (current("attachmentAdd")) note.textContent = error instanceof Error && !(error instanceof TypeError) ? error.message : "تعذرت قراءة الملفات على الجهاز.";
        } finally {
          input.value = ""; input.disabled = false; example.disabled = false;
        }
      }
      input.addEventListener("change",()=>add(Array.from(input.files || [])));
      label.append(input);
      uploader.append(label,example,help);
      panel.append(uploader);
    }
    panel.append(note,fileList,journal);
    if (allowed("settings")) panel.append(policyControls(policy,changes => {
      if (!current("settings")) return;
      const before = {...policy,formats:[...policy.formats]};
      Object.assign(policy,changes);
      api.log("تعديل إعدادات مرفقات الفرع",api.branch || branch,before,{...changes},"settings");
      render(host,api,options);
      const message=host.querySelector(".att-status");
      if (message) { message.textContent="حُفظت إعدادات مرفقات الفرع."; message.focus({preventScroll:true}); }
    }));
    refreshList();
  }
  window.PalmAttachments = {render};
})();
