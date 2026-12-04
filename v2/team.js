(function PalmTeamPrototype() {
  "use strict";
  const titles = {staff:"ملفات الموظفين", devices:"أجهزة الحضور", security:"صلاحيات الموظفين", audit:"سجل الرقابة", settings:"الإعدادات المركزية"};
  const catalogs = {subscriptionTypes:"أنواع الاشتراكات", eventTypes:"أنواع الأحداث", supportTypes:"أنواع الدعم والخصم", rooms:"قاعات الفرع", assessments:"أنواع الاختبارات والخطط", workshops:"أنواع الورش", care:"أنواع متابعة الرعاية", shiftTypes:"ورديات الفرع",observationTypes:"أنواع المتابعة اليومية",employeeJobs:"وظائف الموظفين",employeeDepartments:"أقسام الموظفين",employeeContracts:"أنواع عقود الموظفين",employeeLeaveTypes:"أنواع إجازات الموظفين",employeeAllowanceTypes:"أنواع البدلات الشهرية",employeeDocumentTypes:"أنواع مستندات الموظفين",childDocumentTypes:"أنواع مستندات الأطفال"};
  const grantSections = {
    "الأطفال والرعاية":{attendance:"تسجيل حركات الأطفال",childCustody:"تسليم الطفل بين الموظفين",editChild:"إضافة وتعديل ملفات الأطفال",care:"الإقامة والرعاية",observations:"المتابعة اليومية والسلوك",families:"متابعة الأسرة",end:"تسجيل مغادرة الطفل",export:"تصدير الملفات وتقارير الرقابة"},
    "الخدمات والاشتراكات":{appointments:"جدولة المواعيد",services:"عرض دليل الخدمات",servicePricing:"إدارة دليل خدمات المؤسسة",subscriptions:"إدارة الاشتراكات",assessments:"الاختبارات والخطط",rooms:"القاعات وفريق العمل"},
    "التدريب والمتابعة":{training:"التدريب العملي للطلبة",workshops:"ورش التدريب",supervision:"الإشراف الفني",reports:"تقارير الفرع",accounts:"الحسابات"},
    "الموظفون والإدارة":{staff:"عرض ملفات الموظفين والحضور",staffManage:"إنشاء وتعديل ملفات الموظفين",staffReview:"مراجعة إجازات الموظفين",staffPayroll:"عرض وتسجيل أجور ومستحقات الموظفين",branchRegistry:"دليل قواعد الفروع",ownerSummary:"مؤشرات الفروع المصرّح بها",devices:"إدارة أجهزة الحضور وتصحيح الحركات",audit:"قراءة سجل الرقابة",settings:"تعديل الإعدادات المركزية",security:"إدارة الصلاحيات"},
    "القيود المحاسبية":{periodManage:"تعريف الفترات وإقفالها وفتحها",chartManage:"إدارة دليل الحسابات",journalPost:"تسجيل قيد يومية",openingPost:"تسجيل قيد افتتاحي"},
    "التواصل":{contactView:"عرض بيانات التواصل",contactEdit:"تعديل بيانات التواصل",telegramSettings:"إعداد تيليجرام للإدارة والمالك"},
    "المرفقات":{attachmentView:"عرض المرفقات",attachmentAdd:"إضافة مرفق",attachmentDownload:"تنزيل مرفق",attachmentDelete:"حذف مرفق"},
    "السندات والتقارير المالية":{voucherReceipt:"تسجيل سند قبض",voucherPayment:"تسجيل سند صرف",voucherCancel:"إلغاء سند",voucherPrint:"طباعة سند",financeReports:"عرض التقارير المالية",financeSettings:"تعديل الإعدادات المالية"}
  };
  const grants = Object.assign({},...Object.values(grantSections));
  const roles = {supervisor:"المشرفة الفنية", reception:"موظفة الاستقبال",specialist:"أخصائية الجلسات"};
  const directions = {in:"حضور", out:"انصراف"};
  const states = {accepted:"مُسجّلة", pending:"بانتظار ربط الموظف", conflict:"تعارض في ترتيب الحركات"};
  const sampleEmployees = [
    {id:"E101", name:"مريم علي", job:"مشرفة فنية"},
    {id:"E102", name:"هدى سالم", job:"موظفة استقبال"},
    {id:"E103", name:"آية محمود", job:"أخصائية جلسات"}
  ];
  const escape = value => String(value ?? "").replace(/[&<>"']/g, key => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[key]);
  const western = value => String(value ?? "").replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776));
  const safeText = value => escape(western(value));
  const item = (title, desc = "") => `<li><strong>${title}</strong>${desc ? `<small>${desc}</small>` : ""}</li>`;
  const list = items => `<ul class="team-list">${items.join("")}</ul>`;
  const section = (title, body) => `<section class="team-panel"><h2>${escape(title)}</h2>${body}</section>`;
  const details = (title, body) => `<details class="team-panel"><summary>${escape(title)}</summary>${body}</details>`;
  const link = (route, label, style = "nav-control") => `<a class="${style}" href="#${escape(route)}">${safeText(label)}</a>`;
  const linkedItem = (route, label, detail) => `<li class="team-route-item"><a class="nav-row" href="#${escape(route)}"><span><strong>${safeText(label)}</strong><small>${safeText(detail)}</small></span></a></li>`;
  const field = (name, title, value = "", extra = "") => `<label>${escape(title)}<input name="${escape(name)}" value="${safeText(value)}" required maxlength="80" aria-invalid="false" ${extra}></label>`;
  const option = (value, label, current) => `<option value="${escape(value)}"${value === current ? " selected" : ""}>${safeText(label)}</option>`;
  const select = (name, title, choices, current) => `<label>${escape(title)}<select name="${escape(name)}">${choices.map(([value,label]) => option(value,label,current)).join("")}</select></label>`;
  const submit = label => `<button class="btn primary" type="submit">${escape(label)}</button>`;
  const button = (action, label) => `<button class="btn" type="button" data-team-action="${action}">${escape(label)}</button>`;
  const form = (action, contents) => `<form data-team-form="${action}">${contents}</form>`;
  const muted = label => `<p class="team-sub">${safeText(label)}</p>`;
  const digits = value => String(value).padStart(2,"0");
  function localTime(value = new Date()) {
    return `${value.getFullYear()}-${digits(value.getMonth()+1)}-${digits(value.getDate())}T${digits(value.getHours())}:${digits(value.getMinutes())}`;
  }
  const stamp = value => value ? `<bdi>${safeText(value.replace("T"," "))}</bdi>` : "لم تتم بعد";
  const person = (branch,id) => branch.employees.find(entry => entry.id === id);
  const eventOrder = (a,b) => a.time.localeCompare(b.time) || a.order - b.order;
  const attendance = (branch, id) => branch.events.filter(event => event.employee === id && event.state === "accepted").sort(eventOrder);
  const deviceLabel = device => `${device.manufacturer} · ${device.model} (${device.code})`;
  const deviceSpecs = device => ["manufacturer","model","code","protocol","adapter"].map(key => device[key]).join(" · ");
  function newBranch(name) {
    const names = name === "فرع الياسمين" ? ["سحر كامل","آمال حسن","داليا عادل"] : sampleEmployees.map(entry=>entry.name);
    const employees = sampleEmployees.map((employee,index) => ({...employee,name:names[index]}));
    return {employees,events:[], nextDevice:2, nextEvent:1, devices:[{id:"d1", manufacturer:"تجريبي", model:"قارئ المدخل", code:"GATE-01", protocol:"CSV", adapter:"ملف محلي", connected:false, sync:"", mappings:[{code:"101",employee:"E101"},{code:"102",employee:"E102"}]}]};
  }
  function validSequence(sequence) {
    return sequence.every((event,index) => event.direction === (index % 2 ? "out" : "in"));
  }
  function accept(branch, event, device) {
    const mapping = device.mappings.find(item => item.code === event.code);
    if (!mapping) { event.state = "pending"; return; }
    event.employee = mapping.employee;
    const sequence = attendance(branch,mapping.employee).filter(item => item !== event).concat(event).sort(eventOrder);
    event.state = validSequence(sequence) ? "accepted" : "conflict";
  }
  function ingest(branch,device,row,log) {
    const previous = branch.events.find(event => event.device === device.id && event.ref === row.ref);
    if (previous) {
      const matches = previous.code === row.code && previous.direction === row.direction && previous.original === row.time;
      if (!matches) { log("رفض تعارض معرّف حركة",`${device.code} · ${row.ref}`,previous.original,row.time); return "تعارض المعرّف"; }
      return "مكررة";
    }
    const event = {...row,original:row.time,order:branch.nextEvent++,device:device.id,employee:null,state:"pending"};
    branch.events.push(event);
    accept(branch,event,device);
    log("استلام حركة حضور",`${device.code} · ${event.ref}`, "—",`${event.code} · ${directions[event.direction]} · ${event.time} · ${states[event.state]}`);
    return states[event.state];
  }
  function renderPunches(branch,id,canCorrect) {
    const punches = attendance(branch,id);
    const rows = [...punches].reverse().map(event => {
      const device = branch.devices.find(entry => entry.id === event.device);
      return item(`${directions[event.direction]} · ${stamp(event.time)}`,`${safeText(device?.code || "إدخال يدوي")} · ${safeText(event.ref)}${event.reason ? ` · الوقت الأصلي ${stamp(event.original)} · ${safeText(event.reason)}` : ""}`);
    });
    const correct = canCorrect && punches.length ? details("تصحيح وقت حركة",form("correct",
      select("event","الحركة",punches.map(entry => [String(entry.order),`${directions[entry.direction]} · ${entry.time.replace("T"," ")} · ${entry.ref}`]), String(punches.at(-1).order)) +
      field("time","الوقت بعد التصحيح",punches.at(-1).time,'type="datetime-local" class="team-numeric"') + field("reason","سبب التصحيح") + submit("حفظ التصحيح"))) : "";
    const manual = canCorrect ? details("تسجيل حركة يدوية",form("manual",select("direction","الحركة",Object.entries(directions),punches.at(-1)?.direction === "in" ? "out" : "in") +
      field("time","وقت الحركة",localTime(),'type="datetime-local" class="team-numeric"') + field("reason","سبب التسجيل اليدوي") + submit("حفظ الحركة"))) : "";
    return section("سجل الحضور والانصراف",rows.length ? list(rows) : muted("لا توجد حركات حضور مسجلة لهذا الموظف.")) + manual + correct;
  }
  function deviceForm(device) {
    return form("device",field("manufacturer","الشركة المصنّعة",device?.manufacturer) + field("model","الموديل",device?.model) +
      field("code","كود الجهاز داخل الفرع",device?.code) + field("protocol","البروتوكول",device?.protocol,'list="team-protocols"') +
      '<datalist id="team-protocols"><option value="CSV"><option value="PUSH"><option value="API"><option value="TCP"></datalist>' +
      field("adapter","طريقة الربط أو اسم الموصل",device?.adapter,'list="team-adapters"') +
      '<datalist id="team-adapters"><option value="ملف محلي"><option value="استقبال دفع"><option value="واجهة الشركة"><option value="سحب شبكي"></datalist>' + submit("حفظ تعريف الجهاز"));
  }
  function renderDevices(branch,id,sub) {
    if (id === "new") return link("devices","كل الأجهزة","nav-control nav-back") + section("إضافة جهاز",deviceForm());
    if (!id) return section("أجهزة الفرع", link("devices/new","إضافة جهاز") + list(branch.devices.map(device =>
      linkedItem(`devices/${device.id}`, deviceLabel(device),`${device.protocol} · ${device.adapter} · ${device.connected ? "متصل بالمحاكي" : "المحاكي مفصول"}`))));
    const device = branch.devices.find(entry => entry.id === id);
    if (!device) return muted("لم يُعثر على الجهاز في هذا الفرع.");
    const nav = link("devices","كل الأجهزة","nav-control nav-back");
    if (sub === "edit") return nav + section("تعديل تعريف الجهاز",deviceForm(device));
    const pending = branch.events.filter(event => event.device === id && event.state !== "accepted");
    const mappings = list(device.mappings.map(mapping => item(safeText(mapping.code),safeText(person(branch,mapping.employee)?.name))));
    const issues = pending.length ? list(pending.slice(-12).reverse().map(event => item(`${safeText(event.ref)} · ${states[event.state]}`, `${safeText(event.code)} · ${directions[event.direction]} · ${stamp(event.time)}`))) : muted("لا توجد حركات معلّقة.");
    const last = branch.events.filter(event => event.device === id).at(-1);
    const simulate = device.connected ? section("تجربة حركة",form("punch",field("code","كود الموظف على هذا الجهاز",device.mappings[0]?.code || "") +
      select("direction","الحركة",Object.entries(directions),"in") + field("time","وقت الحركة",localTime(),'type="datetime-local" class="team-numeric"') +
      submit("استلام الحركة التجريبية")) + (last ? button("retry","إعادة إرسال آخر حركة") : "")) : "";
    const linkEmployee = details("أكواد الموظفين",mappings + form("map",field("code","كود الجهاز للموظف",pending.find(event => event.state === "pending")?.code || "") +
      select("employee","الموظف",branch.employees.map(employee => [employee.id,employee.name])) + submit("ربط الكود ومعالجة الحركات المعلّقة")));
    const sample = csvSample(device);
    const csv = details("استيراد CSV محلي",muted("استخدم بيانات تجربة فقط. يفحص الاستيراد الملف كاملًا ثم يعالج كل حركة مرة واحدة لهذا الجهاز.") +
      form("csv",'<label>ملف CSV تجريبي<input name="file" type="file" accept=".csv,text/csv"></label>' +
      `<label>محتوى CSV<textarea name="csv" dir="ltr" rows="5" maxlength="48000">${escape(sample)}</textarea></label>` + `<button class="btn" type="submit" name="mode" value="preview">معاينة قبل الاستيراد</button>` + `<button class="btn primary" type="submit" name="mode" value="apply">استيراد الحركات</button>`));
    return nav + section(deviceLabel(device), muted(`البروتوكول ${device.protocol} · الموصل ${device.adapter}`) +
      muted("توافق العتاد غير مختبَر. الاتصال والسحب والدفع وواجهة الشركة محاكاة داخل المتصفح.") +
      `<p>آخر مزامنة ${stamp(device.sync)}</p><div class="team-actions">${button("connect",device.connected ? "فصل المحاكي" : "توصيل المحاكي")}${link(`devices/${device.id}/edit`,"تعديل الجهاز")}</div>`) +
      simulate + linkEmployee + details(`الحركات المعلّقة (${pending.length})`,issues + (pending.some(entry => entry.state === "conflict") ? button("reprocess","إعادة فحص التعارضات بعد التصحيح") : "")) + csv + csvConfigForm(device);
  }
  function renderSecurity(api,role) {
    const current = Object.hasOwn(roles,role) ? role : "reception";
    const permissions = api.grants(current);
    const groups = Object.entries(grantSections).map(([group,entries]) => {
      const visible = Object.entries(entries).filter(([key]) => Object.hasOwn(permissions,key) && (current === "supervisor" || !["branchRegistry","ownerSummary","servicePricing"].includes(key)));
      if (!visible.length) return "";
      const count = visible.filter(([key]) => permissions[key]).length;
      const inputs = visible.map(([key,label]) => `<label class="team-check"><input type="checkbox" name="${key}"${permissions[key] ? " checked" : ""}${key === "security" ? " disabled" : ""}>${escape(label)}</label>`).join("");
      return details(`${group} · ${count} من ${visible.length}`,inputs);
    }).join("");
    return section("الدور داخل الفرع",`<div class="team-actions">${Object.entries(roles).map(([key,label]) => link(`security/${key}`,label)).join("")}</div>`) +
      section(roles[current],form("permissions",groups + submit("حفظ الصلاحيات")));
  }
  function renderSettings(api,kind) {
    if (!Object.hasOwn(catalogs,kind)) {
      const items=Object.entries(catalogs).map(([key,label])=>linkedItem(`settings/${key}`,label,`${api.catalog(key).length} تعريفات`));
      if (api.can("services",false)) items.unshift(linkedItem("services","دليل خدمات المؤسسة","تكويد الخدمات المستخدمة في الفروع"));
      return section("تعريفات النشاط",list(items)) + section("تفضيلات الموظف",button("preferences","الخط والحجم والألوان"));
    }
    const values = api.catalog(kind);
    return link("settings","كل الإعدادات","nav-control nav-back") + section(catalogs[kind],(values.length ? list(values.map(value => item(safeText(value)))) : muted("لا توجد تعريفات نشطة.")) +
      form("catalog-add",field("value","تعريف جديد") + submit("إضافة التعريف"))) +
      (values.length ? details("تعديل أو إيقاف تعريف",form("catalog-edit",select("old","التعريف",values.map(value => [value,value])) +
      select("operation","الإجراء",[["rename","تعديل الاسم"],["retire","إيقاف للاستخدام الجديد"]]) +
      '<label>الاسم عند التعديل<input name="value" maxlength="80"></label>' + submit("حفظ التغيير"))) : "");
  }
  function csvProfile(device) {
    return device.csv || {delimiter:",",ref:"event",code:"code",direction:"direction",time:"time",in:"in",out:"out"};
  }
  function parseDelimited(text,delimiter) {
    const lines = [];
    let row = [], value = "", inQuote = false, endedQuote = false;
    function appendCell() { row.push(value.trim()); value = ""; endedQuote = false; }
    function appendRow() { appendCell(); if (row.some(Boolean)) lines.push(row); row = []; }
    for (let index=0; index<text.length; index++) {
      const char = text[index];
      if (inQuote) {
        if (char !== '"') value += char;
        else if (text[index+1] === '"') { value += '"'; index++; }
        else { inQuote = false; endedQuote = true; }
      } else if (char === delimiter) appendCell();
      else if (char === "\n" || char === "\r") {
        if (char === "\r" && text[index+1] === "\n") index++;
        appendRow();
      } else if (char === '"' && !endedQuote && !value) inQuote = true;
      else if (char === '"' || endedQuote && char.trim()) throw Error("علامات الاقتباس في الملف غير مكتملة.");
      else value += char;
    }
    if (inQuote) throw Error("يوجد حقل مقتبس لم يُغلق في الملف.");
    appendRow();
    return lines;
  }
  function csvRows(text,device) {
    const raw = text.replace(/^\uFEFF/,"").trim();
    if (!raw || raw.length > 48000) throw Error("أدخل ملفًا تجريبيًا حتى 48000 حرف.");
    const cfg = csvProfile(device);
    const [headers = [], ...rows] = parseDelimited(raw,cfg.delimiter);
    const names = headers.map(name => name.toLocaleLowerCase());
    const indices = ["ref","code","direction","time"].map(key => names.indexOf(cfg[key].toLocaleLowerCase()));
    if (indices.includes(-1) || new Set(names).size !== names.length) throw Error("راجع أسماء الأعمدة في إعدادات CSV لهذا الجهاز. يلزم اسم مميز لكل عمود.");
    if (rows.length < 1 || rows.length > 250) throw Error("استورد بين 1 و250 حركة في المرة الواحدة.");
    return rows.map((cells,index) => {
      const [ref,code,rawDirection,time] = indices.map(position => western(cells[position] || ""));
      const direction = rawDirection === cfg.in ? "in" : rawDirection === cfg.out ? "out" : "";
      if (cells.length !== headers.length || !ref || !code || ref.length > 80 || code.length > 80 || !direction || !validTime(time)) throw Error(`راجع أعمدة السطر ${index + 2} أو صيغة الوقت كما في المثال.`);
      return {ref,code,direction,time};
    });
  }
  function csvSample(device) {
    const cfg = csvProfile(device);
    const code = device.mappings[0]?.code || "101";
    const quote = value => `"${value.replaceAll('"','""')}"`;
    return [[cfg.ref,cfg.code,cfg.direction,cfg.time],["sample-1",code,cfg.in,"2026-12-02T08:00"],["sample-2",code,cfg.out,"2026-12-02T16:00"]]
      .map(row => row.map(value => value.includes(cfg.delimiter) || /["\r\n]/.test(value) ? quote(value) : value).join(cfg.delimiter)).join("\n");
  }
  function csvConfigForm(device) {
    const cfg = csvProfile(device);
    const delimiter = cfg.delimiter === "\t" ? "tab" : cfg.delimiter;
    return details("إعداد صيغة ملف الجهاز",form("csv-profile", select("delimiter","فاصل الأعمدة",[[",","فاصلة (,)"],[";","فاصلة منقوطة (;)"],["tab","علامة جدولة"]],delimiter) +
      field("ref","اسم عمود معرّف الحركة",cfg.ref) + field("code","اسم عمود كود الموظف",cfg.code) +
      field("direction","اسم عمود اتجاه الحركة",cfg.direction) + field("time","اسم عمود الوقت",cfg.time) +
      field("in","قيمة الحضور في الملف",cfg.in) + field("out","قيمة الانصراف في الملف",cfg.out) + submit("حفظ إعداد الملف")));
  }
  function validTime(time) {
    return /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time) && localTime(new Date(time)) === time;
  }
  function teamState(api) {
    const branchName = typeof api.branch === "string" && api.branch ? api.branch : "فرع النخيل";
    const state = api.session("team-attendance-v1",{branches:[]});
    let branch = state.branches.find(entry => entry.name === branchName);
    if (!branch) { branch = {name:branchName,...newBranch(branchName)}; state.branches.push(branch); }
    if (!branch.employees) branch.employees = newBranch(branchName).employees;
    return {state,branch,branchName};
  }
  function render(route,host,api) {
    const [area,id,sub,period] = route.replace(/^#/,"").split("/");
    const {state,branch,branchName} = teamState(api);
    const profileAtOpen = api.profile;
    const linkedId = api.employeeFileId;
    const selfId = linkedId && person(branch,linkedId) ? linkedId : "";
    const viewAll = api.can("staff",false) && api.employeeFileScope === "branch";
    const visibleEmployee = employeeId => api.can("staff",false) && (viewAll || Boolean(selfId && employeeId === selfId));
    const allowed = () => Object.hasOwn(titles,area) && api.authorized(area) && api.branch === branchName && api.profile === profileAtOpen;
    const canCorrect = () => api.authorized("devices") || api.authorized("security");
    const accessible = allowed();
    let content = "";
    if (!accessible) content = section("صلاحية الوصول",muted("هذه الشاشة خارج صلاحيات الحساب الحالي."));
    else if (area === "staff") content = '<div class="hr-workspace" data-staff-host></div>';
    else if (area === "devices") content = renderDevices(branch,id,sub);
    else if (area === "security") content = renderSecurity(api,id);
    else if (area === "settings") content = renderSettings(api,id);
    const audit = () => api.audit.filter(entry => {
      if (entry.permission && !api.can(entry.permission,false)) return false;
      const label = String(entry.label || "");
      const doc=entry.document;
      const payrollId=doc?.type==="payroll" && (doc.employeeId || /^(E\d+)\//.exec(String(doc.id))?.[1]);
      if (doc?.type==="payroll" && (!payrollId || !api.can("staffPayroll",false))) return false;
      if (doc?.type==="departure" && (!api.can("attendance",false) || !api.can("export",false))) return false;
      const attendanceLog = ["تسجيل حركة يدوية","تصحيح وقت حركة"].includes(entry.action);
      const branchPrefix = branchName + " · ";
      const employeePart = label.startsWith(branchPrefix) ? label.slice(branchPrefix.length) : "";
      const employeeId = doc?.employeeId || payrollId || /^E\d+(?= · |$)/.exec(employeePart)?.[0] || /^ملف موظف (E\d+)(?= · )/.exec(label)?.[1];
      if (employeeId && (!api.can("staff",false) || api.employeeFileScope!=="branch" && api.employeeFileId!==employeeId)) return false;
      if (!employeeId && attendanceLog && (!api.can("staff",false) || !viewAll && employeePart.split(" · ")[0]!==person(branch,selfId)?.name)) return false;
      if (entry.branch) return entry.branch === branchName;
      const teamBranch = state.branches.find(value => String(entry.label || "").startsWith(value.name + " · "));
      return teamBranch ? teamBranch.name === branchName : branchName === "فرع النخيل";
    });
    if (accessible && area === "audit") {
      window.PalmDocumentTools.renderAudit(host,api,audit);
      return;
    }
    host.innerHTML = `<div class="pk-team"><div class="mast"><h1 tabindex="-1">${escape(titles[area] || "شاشة غير متاحة")}</h1><p class="date">${safeText(branchName)} · ${safeText(api.employee)}</p></div><p class="team-status" role="status" aria-live="polite" tabindex="-1"></p>${content}</div>`;
    const root = host.querySelector(".pk-team");
    const status = root.querySelector(".team-status");
    const device = branch.devices.find(entry => entry.id === id);
    const log = (action,label,before,after) => api.log(action,`${branchName} · ${label}`,before,after);
    function failure(message) {
      status.textContent = message;
      status.focus();
    }
    function redraw(message,formName) {
      const expanded = Array.from(root.querySelectorAll(".team-panel")).map(el => el.open === true);
      render(route,host,api);
      const next = host.querySelector(".pk-team");
      Array.from(next.querySelectorAll(".team-panel")).forEach((el,index) => { if (expanded[index] && el.tagName === "DETAILS") el.open = true; });
      const notice = next.querySelector(".team-status");
      notice.textContent = message;
      const control = formName && next.querySelector(`form[data-team-form="${formName}"] button[type="submit"]`);
      if (control) control.focus({preventScroll:true}); else notice.focus({preventScroll:true});
    }
    if (accessible && area === "staff") {
      window.PalmEmployees.mount(root.querySelector("[data-staff-host]"),api,{
        branch,id,sub,period,selfId,viewAll,visibleEmployee,allowed,failure,redraw,
        punches:employeeId=>attendance(branch,employeeId),
        punchControls:employeeId=>renderPunches(branch,employeeId,canCorrect())
      });
    }
    root.addEventListener("invalid",event => {
      event.target.setAttribute("aria-invalid","true");
      for (let parent = event.target.closest("details"); parent; parent = parent.parentElement?.closest("details")) parent.open = true;
    },true);
    root.addEventListener("input",event => {
      const input = event.target;
      if (input.validity?.valid) input.setAttribute("aria-invalid","false");
    });
    root.addEventListener("click",event => {
      const control = event.target.closest("[data-team-action]");
      if (!control) return;
      event.preventDefault();
      if (!allowed()) return failure("تغيّرت صلاحية الوصول.");
      const action = control.dataset.teamAction;
      if (action === "preferences") { api.settings(); return; }
      if (area !== "devices" || !device) return;
      if (action === "connect") {
        const before = device.connected;
        device.connected = !before;
        log("تغيير اتصال المحاكي",device.code,before ? "متصل":"مفصول",device.connected ? "متصل":"مفصول");
        return redraw(device.connected ? "اتصل المحاكي وأصبح جاهزًا لاستلام حركة." : "فُصل المحاكي.");
      }
      if (action === "retry" && device.connected) {
        const last = branch.events.filter(entry => entry.device === device.id).at(-1);
        if (!last) return;
        const result = ingest(branch,device,{ref:last.ref,code:last.code,direction:last.direction,time:last.original},log);
        device.sync = localTime();
        log("إعادة إرسال حركة",`${device.code} · ${last.ref}`,"إعادة إرسال",result);
        return redraw(`نتيجة الإرسال ${result}.`);
      }
      if (action === "reprocess") {
        const conflicts = branch.events.filter(entry => entry.device === device.id && entry.state === "conflict").sort(eventOrder);
        for (const entry of conflicts) {
          accept(branch,entry,device);
          log("مراجعة تعارض حضور",`${device.code} · ${entry.ref}`,states.conflict,states[entry.state]);
        }
        return redraw(`راجعت ${conflicts.length} حركات. تم قبول ${conflicts.filter(entry => entry.state === "accepted").length}.`);
      }
    });
    root.addEventListener("submit",async event => {
      const target = event.target;
      if (!target.matches("form[data-team-form]")) return;
      event.preventDefault();
      if (!allowed()) return failure("تغيّرت صلاحية الوصول.");
      const data = new FormData(target);
      const get = key => western(data.get(key) ?? "").trim();
      const action = target.dataset.teamForm;
      if (area === "devices" && action === "device") {
        const incoming = Object.fromEntries(["manufacturer","model","code","protocol","adapter"].map(key => [key,get(key)]));
        if (Object.values(incoming).some(value => !value || value.length > 80)) return failure("استكمل تعريف الجهاز في كل الحقول.");
        if (branch.devices.some(item => item.id !== device?.id && item.code.toLocaleLowerCase() === incoming.code.toLocaleLowerCase())) return failure("كود الجهاز مستخدم داخل هذا الفرع.");
        const targetDevice = device || {id:`d${branch.nextDevice++}`,connected:false,sync:"",mappings:[]};
        const before = device ? deviceSpecs(device) : "—";
        if (!device) branch.devices.push(targetDevice);
        if (device && before !== deviceSpecs(incoming)) targetDevice.connected = false;
        Object.assign(targetDevice,incoming);
        log(device ? "تعديل تعريف جهاز" : "إضافة جهاز",targetDevice.code,before,deviceSpecs(targetDevice));
        api.go(`devices/${targetDevice.id}`);
        return;
      }
      if (area === "devices" && device) {
        if (action === "punch" && device.connected) {
          if (!get("code") || !Object.hasOwn(directions,get("direction")) || !validTime(get("time"))) return failure("راجع كود الموظف واتجاه الحركة ووقتها.");
          let ref;
          do { ref = `SIM-${branch.nextEvent}-${Math.random().toString(36).slice(2,7)}`; }
          while (branch.events.some(entry => entry.device === device.id && entry.ref === ref));
          const result = ingest(branch,device,{ref,code:get("code"),direction:get("direction"),time:get("time")},log);
          device.sync = localTime();
          return redraw(`نتيجة الاستلام ${result}.`,action);
        }
        if (action === "map") {
          const code = get("code"), employee = person(branch,get("employee"));
          if (!employee || !code) return failure("اختر موظفًا وأدخل كود الجهاز.");
          if (device.mappings.some(entry => entry.code === code)) return failure("الكود مرتبط بالفعل بموظف على هذا الجهاز.");
          device.mappings.push({code,employee:employee.id});
          log("ربط كود جهاز بموظف",`${device.code} · ${code}`,"غير مرتبط",employee.name);
          const waiting = branch.events.filter(entry => entry.device === device.id && entry.code === code && entry.state === "pending").sort(eventOrder);
          waiting.forEach(entry => {
            accept(branch,entry,device);
            log("إعادة معالجة حركة",`${device.code} · ${entry.ref}`,states.pending,states[entry.state]);
          });
          return redraw(`تم الربط بالموظف ${employee.name}. عولجت ${waiting.length} حركات.`,action);
        }
        if (action === "csv-profile") {
          const cfg = Object.fromEntries(["ref","code","direction","time","in","out","delimiter"].map(key => [key,get(key)]));
          if (cfg.delimiter === "tab") cfg.delimiter = "\t";
          const names = [cfg.ref,cfg.code,cfg.direction,cfg.time].map(name => name.toLocaleLowerCase());
          if (!["\t",",",";"].includes(cfg.delimiter) || Object.values(cfg).some(value => !value || value.length > 80) ||
              new Set(names).size !== names.length || cfg.in === cfg.out) return failure("أدخل أسماء أعمدة مميزة وقيمتين مختلفتين للحضور والانصراف.");
          const before = {...csvProfile(device)};
          device.csv = cfg;
          log("تعديل صيغة ملف الحضور",device.code,JSON.stringify(before),JSON.stringify(cfg));
          return redraw("حُفظت صيغة ملف الجهاز وحُدّث المثال.",action);
        }
        if (action === "csv") {
          let csv = String(data.get("csv") || "");
          const file = data.get("file");
          try {
            if (file?.size) {
              if (file.size > 96000) throw Error("حجم الملف يتجاوز 96000 بايت.");
              csv = await file.text();
            }
            if (!root.isConnected || !allowed() || host.querySelector(".pk-team") !== root) return;
            const entries = csvRows(csv,device);
            if (event.submitter?.value === "preview") {
              // nothing is written: classify every row the way the import would
              const seen = new Map(); let fresh = 0, same = 0, clash = 0, unmapped = 0;
              entries.forEach(row => {
                const previous = seen.get(row.ref) || branch.events.find(e => e.device === device.id && e.ref === row.ref);
                if (previous) { const ok = previous.code === row.code && previous.direction === row.direction && (previous.original ?? previous.time) === row.time; if (ok) same++; else clash++; return; }
                seen.set(row.ref,{code:row.code,direction:row.direction,time:row.time});
                if (device.mappings.some(m => m.code === row.code)) fresh++; else { fresh++; unmapped++; }
              });
              return failure(`معاينة فقط، لم يُحفظ شيء: ${entries.length} صفًا سليمًا · جديدة ${fresh} (منها بكود غير مرتبط بموظف ${unmapped}، تُعلَّق حتى الربط) · مكررة تُتجاهل ${same} · تعارض معرّف يُرفض ${clash}. اضغط «استيراد الحركات» للتنفيذ.`);
            }
            const results = new Map();
            entries.forEach(entry => {
              const result = ingest(branch,device,entry,log);
              results.set(result,(results.get(result) || 0) + 1);
            });
            const summary = Array.from(results,([label,count]) => `${label} ${count}`).join(" · ");
            device.sync = localTime();
            log("استيراد CSV",device.code,`${entries.length} حركات`,summary);
            return redraw(summary,action);
          } catch (error) { return failure(error.message); }
        }
      }
      if (area === "staff" && sub === "attendance" && visibleEmployee(id) && canCorrect() && person(branch,id)) {
        if (action === "manual") {
          const direction = get("direction"), time = get("time"), reason = get("reason");
          if (!validTime(time) || !reason || !Object.hasOwn(directions,direction)) return failure("اختر الاتجاه وأدخل وقتًا صحيحًا وسبب التسجيل.");
          const entry = {order:branch.nextEvent,ref:`MAN-${branch.nextEvent}`,device:null,code:id,employee:id,direction,time,original:time,reason,state:"accepted"};
          if (!validSequence(attendance(branch,id).concat(entry).sort(eventOrder))) return failure("تتعارض الحركة مع ترتيب الحضور والانصراف لهذا الموظف.");
          branch.nextEvent++;
          branch.events.push(entry);
          api.log("تسجيل حركة يدوية",`${branchName} · ${id} · ${person(branch,id).name}`,"—",`${directions[direction]} · ${time} · ${reason}`,"staff");
          return redraw("سُجلت الحركة اليدوية مع سببها.",action);
        }
        if (action === "correct") {
          const existing = attendance(branch,id).find(entry => String(entry.order) === get("event"));
          const updated = get("time"), reason = get("reason");
          if (!existing || !validTime(updated) || !reason || updated === existing.time) return failure("أدخل وقتًا مختلفًا وصحيحًا واكتب سبب التصحيح.");
          const test = attendance(branch,id).map(entry => entry === existing ? {...entry,time:updated} : entry).sort(eventOrder);
          if (!validSequence(test)) return failure("الوقت الجديد يتعارض مع ترتيب حركات الموظف.");
          const before = existing.time;
          existing.time = updated;
          existing.reason = reason;
          api.log("تصحيح وقت حركة",`${branchName} · ${id} · ${person(branch,id).name} · ${existing.ref}`,before,`${updated} · ${reason}`,"staff");
          return redraw("حُفظ التصحيح وسُجّل الوقت السابق والموظف المنفذ.",action);
        }
      }
      if (area === "security" && action === "permissions") {
        const role = Object.hasOwn(roles,id) ? id : "reception";
        const previous = api.grants(role);
        for (const key of Object.keys(grants).filter(key => Object.hasOwn(previous,key))) {
          const checked = data.has(key);
          if (key !== "security" && !(role !== "supervisor" && ["branchRegistry","ownerSummary","servicePricing"].includes(key)) && Boolean(previous[key]) !== checked) api.setGrant(role,key,checked);
        }
        return redraw(`حُفظت صلاحيات ${roles[role]}.`,action);
      }
      if (area === "settings" && Object.hasOwn(catalogs,id) && (action === "catalog-add" || action === "catalog-edit")) {
        const values = api.catalog(id);
        const name = get("value");
        const old = get("old");
        if (action === "catalog-edit" && !values.includes(old)) return failure("لم يعد التعريف متاحًا للتعديل.");
        const retire = action === "catalog-edit" && get("operation") === "retire";
        if (!retire && (!name || name.length > 80 || values.some(value => value.toLowerCase() === name.toLowerCase()))) return failure("أدخل اسمًا جديدًا ومختلفًا عن التعريفات الحالية.");
        const updated = action === "catalog-add" ? [...values,name] : retire ? values.filter(value => value !== old) : values.map(value => value === old ? name : value);
        if (api.setCatalog(id,updated) === false) return failure("تعذّر حفظ التعريف. راجع الصلاحية والقيم المطلوبة.");
        return redraw("حُفظ التغيير في التعريفات المركزية.",action);
      }
    });
  }
  function visibleEmployees(api) {
    if (!api.can("staff",false)) return [];
    return teamState(api).branch.employees.filter(e=>api.employeeFileScope==="branch" || e.id===api.employeeFileId);
  }
  window.PalmTeam = {visibleEmployees,employeeById:(api,id)=>visibleEmployees(api).find(e=>e.id===id),routes:Object.keys(titles),render,staffNames:api=>teamState(api).branch.employees.map(member=>member.name)};
})();
