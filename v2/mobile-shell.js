(() => {
  "use strict";
  const branchClock=new Intl.DateTimeFormat("sv-SE-u-nu-latn",{timeZone:"Africa/Cairo",dateStyle:"short",timeStyle:"medium"});
  const currentTime=()=>branchClock.format(new Date()).slice(11,16);
  const today = new Intl.DateTimeFormat("sv-SE-u-nu-latn",{
    timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit"
  }).format(new Date());
  const storageKey = "palmkids.workspace.review.v1";
  function dateOffset(offset) {
    const day = new Date(today+"T12:00:00Z");
    day.setUTCDate(day.getUTCDate()+offset);
    return day.toISOString().slice(0,10);
  }
  const profiles = {supervisor:"مريم علي", reception:"هدى سالم", specialist:"آية محمود"};
  const profileJobs = {get supervisor(){return window.PalmStore.me().role;},reception:"استقبال",specialist:"أخصائية جلسات"};
  const profileEmployeeFiles = {supervisor:{get branch(){return Object.keys(branches)[0];},id:"E101"},reception:{get branch(){return Object.keys(branches)[0];},id:"E102"},specialist:{get branch(){return Object.keys(branches)[0];},id:"E103"}};
  const branches = Object.fromEntries(window.PalmStore.branches().map(b=>[b.id,b.name]));
  const sampleRegistry = Object.fromEntries(Object.keys(branches).map((id,i)=>[id,{database:"Demo_"+id, reception:i%2===0, available:true}]));
  const catalogs = {
    subscriptionTypes:["باقة جلسات","رعاية شهرية"], eventTypes:["متابعة رعاية","تواصل مع الأسرة","ملاحظة مشرف"],
    supportTypes:["دعم المركز","دعم الأيتام"], assessments:["تقييم أولي","اختبار مهارات","خطة فردية","متابعة سلوكية (ABA)"],
    shiftTypes:["الصباحية","المسائية","الليلية"],
    workshops:["ورشة تواصل","ورشة تطبيقية"], care:["ملاحظة رعاية","تسليم وردية"], rooms:["قاعة التواصل","قاعة التدريب","غرفة التقييم"],
    observationTypes:["غذاء","راحة","نشاط يومي","تواصل"],
    employeeJobs:["مشرفة فنية","موظفة استقبال","أخصائية جلسات","مسؤول مالي"],
    employeeDepartments:["الإدارة","الاستقبال","التأهيل","الحسابات"],employeeContracts:["دوام كامل","دوام جزئي","مؤقت"],
    employeeLeaveTypes:["اعتيادية","عارضة","مرضية","بدون أجر"],
    employeeAllowanceTypes:["انتقال","اتصالات","سكن"],
    employeeDocumentTypes:["عقد عمل","مؤهل","إثبات هوية","شهادة تدريب","مستند آخر"],
    childDocumentTypes:["موافقة ولي الأمر","تفويض استلام","تقرير متابعة","استمارة تسجيل","مستند آخر"]
  };
  const directory = [
    ["الأطفال والرعاية",[["attendance","حضور وانصراف الأطفال"],["observations","المتابعة اليومية والسلوك"],["care","الإقامة وتسليم الوردية"],["families","لقاءات الأسرة"],["departure","ملفات المغادرة"]]],
    ["الخدمات وبرنامج الفرع",[["appointments","جدول الجلسات والخدمات"],["assessments","الخطط والاختبارات"],["services","دليل خدمات المؤسسة"],["subscriptions","اشتراكات الأطفال"],["rooms","القاعات وفريق العمل"]]],
    ["التدريب والإشراف",[["training","التدريب العملي للطلبة"],["workshops","ورش التدريب"],["supervision","مهام المشرف الفني"]]],
    ["الموظفون والحضور",[["staff","ملفات الموظفين والحضور"],["staff/payroll","كشف الرواتب الشهري"],["devices","أجهزة الحضور والبصمة"],["personnel/leaves","تقرير أرصدة الإجازات"],["personnel/advances","تقرير السلف والخصومات"]]],
    ["المالية",[["accounts","الخزينة والمالية"],["accounts/receipt","سند قبض"],["accounts/payment","سند صرف"],["accounts/ledger","دفتر الخزينة"],["accounts/dues","مستحقات الاشتراكات"],["accounts/reports","تقارير المالية"],["accounts/config","إعدادات المالية"]]],
    ["دفتر الأستاذ والقيود",[["accounting/chart","دليل الحسابات"],["accounting/journal","قيد اليومية"],["accounting/opening","القيد الافتتاحي"],["accounting/entries","دفتر القيود"],["periods","الفترات المحاسبية"]]],
    ["التقارير المحاسبية",[["accounting/general-ledger","كشف حساب الأستاذ"],["accounting/trial-balance","ميزان المراجعة"],["accounting/balance-sheet","الميزانية العمومية"],["accounting/income-statement","قائمة الدخل"],["accounting/cash-movement","حركة النقدية"],["accounting/collections","تقرير التحصيلات"],["accounting/weekly-collections","التحصيل الأسبوعي"],["accounting/party-balances","أرصدة الأطراف"],["accounting/treasury-search","البحث في حركات الخزينة"]]],
    ["الإدارة والتقارير",[["reports","تقارير الفرع"],["ownerSummary","مؤشرات الفروع"],["branchRegistry","دليل قواعد الفروع"],["settings","الإعدادات المركزية"],["security","صلاحيات الموظفين"],["audit","سجل الرقابة"],["telegram","إعداد تيليجرام للإدارة والمالك"],["index","واجهة بالم كيدز"]]]
  ];
  const elevated = ["end","export","staff","devices","security","audit","settings","supervision","accounts","servicePricing","editChild",
    "attachmentView","attachmentAdd","attachmentDownload","attachmentDelete","voucherReceipt","voucherPayment","voucherCancel","voucherPrint","financeReports","financeSettings",
    "branchRegistry","ownerSummary","observations","staffManage","staffReview","staffPayroll","chartManage","journalPost","openingPost","contactEdit","telegramSettings","periodManage"];
  const common = ["contactView","attendance","childCustody","appointments","services","subscriptions","assessments","care","families","reports","rooms","training","workshops"];
  const specialistGrants = ["attendance","childCustody"];
  const defaultGrants = [...elevated,...common];
  const rules = {
    arrival:["وصول للرعاية النهارية","day","out","in"],
    dayEnd:["انصراف من الرعاية النهارية","day","in","out"],
    leave:["خروج مؤقت بإذن","resident","in","leave"],
    back:["عودة من إذن","resident","leave","in"],
    end:["إنهاء إقامة داخلية","resident","in","closed"]
  };
  const kinds = Object.fromEntries(Object.entries(rules).map(([key,[label,group,from,to]]) => [key,{label,group,from,to}]));
  const pickupKinds = new Set(["dayEnd","leave","end"]);
  const employeeGrants = profile => Object.fromEntries(defaultGrants.map(key => [key,profile==="supervisor" || (profile==="specialist"?specialistGrants:common).includes(key)]));
  function newBranch(key) {
    const names = key === "nakhil" ? ["سلمى حسن","يوسف محمد","ليلى علي","عمر طارق","نور خالد","هنا أحمد","آدم سامح","مريم عادل","ريم كريم","مازن عمرو"] : ["ياسين علي","نورا حسام","رنا هاني"];
    const guardians = key === "nakhil" ? ["حسن سعد","محمد حسن","علي يوسف","طارق سالم","خالد فؤاد","أحمد سمير","سامح عادل","عادل مراد","كريم ناصر","عمرو نجيب"] : ["علي حسن","حسام مراد","هاني محمود"];
    const children = names.map((name,i) => {
      const resident = key === "nakhil" ? i >= 6 : i === 2;
      return {id:(key === "nakhil" ? "c" : "y")+(i+1),name,guardian:guardians[i],group:resident?"resident":"day",
        state:i===9?"leave":i===5?"out":"in",admissionDate:dateOffset(-14),birthDate:"",authorizedPersons:[]};
    });
    const events = [];
    function seed(child,kind,date,time,text,person="") {
      events.unshift({childId:child.id,kind,date,time,text,actor:profiles.reception,person});
    }
    const now=currentTime();
    const seedTime=time=>time>now?now:time;
    children.forEach((child,i) => {
      seed(child,"admission",child.admissionDate,"08:00",child.group==="resident"?"بدء الإقامة الداخلية":"فتح ملف الرعاية النهارية",child.guardian);
      if (child.group==="day" && child.state==="in") seed(child,"arrival",today,seedTime(i===0?"09:40":"08:0"+i),kinds.arrival.label);
      if (child.state==="leave") seed(child,"leave",today,seedTime("10:15"),"إذن خروج برفقة ولي الأمر",child.guardian);
    });
    for (const [day, visits] of [2,4,3,5,3,4].entries()) {
      const date=dateOffset(day-6);
      for (const [index,child] of children.filter(item=>item.group==="day").slice(0,visits).entries()) {
        seed(child,"arrival",date,"08:0"+index,kinds.arrival.label);
        seed(child,"dayEnd",date,"14:0"+index,kinds.dayEnd.label,child.guardian);
      }
    }
    return {children,events,audit:[],modules:{},catalogs:structuredClone(catalogs),nextId:children.length+1,
      permissions:Object.fromEntries(Object.keys(profiles).map(profile=>[profile,employeeGrants(profile)]))};
  }
  const defaults = {face:"cairo",scale:"100%",tint:"teal",spacing:"compact"};
  const palettes = {teal:["#096568","#e1f1ed"],blue:["#1652ac","#eaf2ff"],green:["#16604e","#e1f4eb"]};
  function initial() {
    return {profile:"supervisor",branch:"nakhil",display:{},
      organizationServices:{nextId:4,items:[
        {id:"service-1",code:"S-1",name:"جلسة تخاطب",price:180,minutes:40,active:true},
        {id:"service-2",code:"S-2",name:"تنمية مهارات",price:200,minutes:40,active:true},
        {id:"service-3",code:"S-3",name:"تقييم أولي",price:300,minutes:45,active:true}
      ]},
      data:{nakhil:newBranch("nakhil"),yasmin:newBranch("yasmin")}};
  }
  let state;
  try {state = Object.assign(initial(), JSON.parse(window.PalmStore.load()) || {});
  if (!state.data || typeof state.data!=="object" || Array.isArray(state.data)) state.data = {};
  if (state.registry && (typeof state.registry!=="object" || Array.isArray(state.registry))) state.registry = null;
  { const isObj=o=>o && typeof o==="object" && !Array.isArray(o);
    if (!isObj(state.display)) state.display = {};
    if (typeof state.branch!=="string" || !isObj(state.data[state.branch])) state.branch = Object.keys(state.data)[0] || "nakhil";
    if (!isObj(state.organizationServices) || !Array.isArray(state.organizationServices.items)) state.organizationServices = initial().organizationServices;
    for (const id of Object.keys(state.data)) {
      const b=state.data[id];
      if (!isObj(b) || !Array.isArray(b.children) || !Array.isArray(b.events)) { if (Object.hasOwn(branches,id)) state.data[id] = newBranch(id); else delete state.data[id]; }
      else if (!isObj(b.modules)) b.modules = {};
    } }
  for (const id of Object.keys(branches)) if (!state.data[id]) state.data[id] = newBranch(id);
  state.registry ??= structuredClone(sampleRegistry);
  for (const id of Object.keys(branches)) state.registry[id] ??= structuredClone(sampleRegistry[id]);
  for (const id of Object.keys(state.data)) if (!Object.hasOwn(branches,id)) delete state.data[id];} catch {state = initial();}
  state.registry ??= structuredClone(sampleRegistry);
  for (const data of Object.values(state.data)) {
    data.catalogs={...structuredClone(catalogs),...data.catalogs};
    for (const profile of Object.keys(profiles)) data.permissions[profile]={...employeeGrants(profile),...data.permissions[profile]};
  }
  const allowedBranch = (id,profile=state.profile) => Object.hasOwn(branches,id) && (profile==="supervisor" ||
    (profile==="reception" && state.registry[id].reception) || (profile==="specialist" && profileEmployeeFiles[profile].branch===id));
  if (!allowedBranch(state.branch)) state.branch=Object.keys(branches).find(id=>allowedBranch(id));
  const current = () => state.data[state.branch];
  /* Read model (#22): children and attendance events come from the split tables, in the document's shape.
     The document stays the write source. Counts decide which side is current: equal counts means the mirror is
     in step, a longer document means an addition that has not saved yet (merged in), a shorter one means a
     deletion that has not saved yet (the document wins, so a removed row does not linger). */
  const unitsFor = branch => (window.PalmStore.readUnits ? window.PalmStore.readUnits(branch) : null);
  function pickUnit(name) {
    const read = unitsFor(state.branch);
    if (!read) return null;
    const table = read[name] || [], doc = current()[name] || [];
    if (!table.length) return doc.length ? null : {table, doc: []};
    if (doc.length === table.length) return {table, doc: []};
    return doc.length > table.length ? {table, doc} : null;
  }
  function mergeUnit(unit, key) {
    if (!unit.doc.length) return unit.table;
    const seen = new Set(unit.table.map(key));
    return unit.table.concat(unit.doc.filter(row => !seen.has(key(row))));
  }
  window.__pkUnitsReady = branch => { if (branch === state.branch) render(); };
  function employeeRecord(profile) {
    const file=profileEmployeeFiles[profile];
    const team=state.data[file.branch].modules["team-attendance-v1"];
    return team?.branches.find(branch=>branch.name===branches[file.branch])?.employees.find(person=>person.id===file.id);
  }
  const employeeName = profile => employeeRecord(profile)?.name || profiles[profile];
  const staff = () => window.PalmStore.me().name;
  function linkedStaff(permissionKey) {
    if (!can(permissionKey,false)) return [];
    return Object.entries(profileEmployeeFiles).flatMap(([profile,file])=>{
      const grants=current().permissions[profile];
      if (file.branch!==state.branch || !allowedBranch(state.branch,profile) || !grants[permissionKey]) return [];
      const person=employeeRecord(profile);
      if (permissionKey==="childCustody" && (!grants.attendance || person?.hr?.status==="inactive" ||
        (person && window.PalmEmployees.profileRole(person,profile)!==profile))) return [];
      return [{id:file.id,name:person?.name || profiles[profile]}];
    });
  }
  const byId = id => document.getElementById(id);
  function save() {
    try {if (window.PalmStore.save(JSON.stringify(state))==="memory") byId("notice").textContent="تعذّر حفظ البيانات على هذا الجهاز. احفظ نسخة احتياطية.";} catch {byId("notice").textContent="تعذّر حفظ البيانات على هذا الجهاز.";}
  }
  const western = value => String(value ?? "").replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));
  const clean = value => western(value).trim();
  const organizationOnly=["branchRegistry","ownerSummary","servicePricing"];
  const serviceKey = value => clean(value).normalize("NFKC").toUpperCase();
  function migrateOrganizationServices() {
    const catalog={nextId:1,items:[]};
    const demoNames=new Set(["جلسة تخاطب","اختبار مهارات","كشف أولي","رعاية نهارية","استشارة أسرية"]);
    const definitions=new Map();
    for (const [branch,data] of Object.entries(state.data)) {
      const operations=data.modules["operations-v2:"+branches[branch]]?.data;
      for (const name of data.catalogs.serviceTypes || []) {
        const saved=operations?.prices && Object.hasOwn(operations.prices,name) ? operations.prices[name] : null;
        const audit=data.audit.find(entry=>entry.action==="تسجيل" && entry.label==="تعديل خدمة "+name);
        if (demoNames.has(name) && (!saved || !audit)) continue;
        const definition=definitions.get(name);
        const at=audit?.time || "";
        if (definition && definition.at >= at) continue;
        definitions.set(name,{at,price:saved?.price ?? 0,minutes:saved?.minutes ?? null});
      }
    }
    for (const [name,{price,minutes}] of definitions) {
      const number=catalog.nextId++;
      catalog.items.push({id:"service-"+number,code:"S-"+number,name,price,minutes,active:true});
    }
    for (const [branch,data] of Object.entries(state.data)) {
      const operations=data.modules["operations-v2:"+branches[branch]]?.data;
      for (const [records,field] of [[operations?.bookings,"type"],[operations?.subscriptions,"service"]]) {
        for (const record of records || []) {
          const service=catalog.items.find(item=>item.name===record[field]);
          if (service && !record.serviceId) record.serviceId=service.id;
        }
      }
    }
    return catalog;
  }
  state.organizationServices ??= migrateOrganizationServices();
  function element(tag,text,cls) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = western(text);
    if (cls) node.className = cls;
    return node;
  }
  function link(route,label,cls) {
    const node = element("a",label,cls);
    node.href = "#"+route;
    return node;
  }
  const permission = key => ({departure:"export",child:"attendance",records:"attendance"})[key] || key;
  const financeRoutes={"accounts/receipt":"voucherReceipt","accounts/payment":"voucherPayment","accounts/ledger":"financeReports","accounts/dues":"financeReports","accounts/reports":"financeReports","accounts/config":"financeSettings"};
  const SCREEN_SET = new Set(directory.flatMap(([,items])=>items.map(([route])=>route)).filter(route=>route!=="index"));
  const ACTION_MAP = {childCustody:["attendance","assign"],editChild:["children","edit"],end:["children","edit"],export:["reports","export"],staffManage:["staff","edit"],staffReview:["staff","review"],staffPayroll:["staff/payroll","view"],
    voucherReceipt:["accounts/receipt","save"],voucherPayment:["accounts/payment","save"],voucherCancel:["accounts/receipt","cancel"],voucherPrint:["accounts/receipt","print"],financeReports:["accounts/reports","view"],financeSettings:["accounts/config","edit"],
    chartManage:["accounting/chart","edit"],journalPost:["accounting/journal","approve"],openingPost:["accounting/opening","approve"],periodManage:["periods","lock"],servicePricing:["services","edit"],
    attachmentView:["attachments","view"],attachmentAdd:["attachments","attach"],attachmentDownload:["attachments","export"],attachmentDelete:["attachments","delete"],contactView:["contacts","view"],contactEdit:["contacts","edit"],telegramSettings:["telegram","edit"]};
  const act = (screen,action) => window.PalmStore.allows(state.branch,screen,action);
  function dbAllows(key) {
    if (Object.hasOwn(ACTION_MAP,key)) return act(...ACTION_MAP[key]);
    if (SCREEN_SET.has(key)) return act(key,"view");
    return true;
  }
  function can(key,fallback=true) { return canBase(key,fallback) && dbAllows(key); }
  function canBase(key,fallback=true) {
    const grants = current().permissions[state.profile];
    if (key==="childCustody") return Boolean(grants.attendance && grants.childCustody);
    if (key==="periods") return grants.accounts && grants.periodManage;
    if (key==="telegram") return grants.telegramSettings;
    if (key==="personnel") return grants.staff && (grants.staffReview || grants.staffPayroll);
    if (key==="personnel/leaves") return grants.staff && grants.staffReview;
    if (key==="personnel/advances") return grants.staff && grants.staffPayroll;
    if (key==="accounting") return grants.accounts && (grants.journalPost || grants.openingPost || grants.chartManage || grants.periodManage || grants.financeReports);
    if (key.startsWith("accounting/")) {
      const tab=key.split("/")[1];
      if (tab==="chart" || tab==="entries") return grants.accounts && (grants.journalPost || grants.openingPost || grants.financeReports || (tab==="chart" ? grants.chartManage : grants.periodManage));
      const grant={journal:"journalPost",opening:"openingPost"}[tab] || "financeReports";
      return grants.accounts && grants[grant];
    }
    if (key==="staff/payroll") return grants.staff && grants.staffPayroll;
    if (key==="accounts/receipt" || key==="accounts/payment") return true;
    if (Object.hasOwn(financeRoutes,key)) return grants.accounts && grants[financeRoutes[key]] && (key!=="accounts/dues" || grants.subscriptions);
    if (organizationOnly.includes(key) && state.profile!=="supervisor") return false;
    return Object.hasOwn(grants,permission(key)) ? grants[permission(key)] : fallback;
  }
  function log(action,label,before="",after="",permission="",metadata={}) {
    const time = metadata?.at || branchClock.format(new Date());
    const documentInfo=metadata?.document;
    const document=documentInfo && {type:String(documentInfo.type),id:String(documentInfo.id),number:String(documentInfo.number ?? ""),permission:String(documentInfo.permission ?? permission)};
    for (const key of ["employeeId","childId"]) {
      if (document && documentInfo[key]) document[key]=String(documentInfo[key]);
    }
    current().audit.unshift({...document && {document},time,employee:staff(),actorId:state.profile,branch:branches[state.branch],action,label,permission,before:structuredClone(before),after:structuredClone(after)});
    save();
  }
  const canManageServices = () => can("services",false) && can("servicePricing",false);
  function saveOrganizationService(id,values) {
    if (!canManageServices()) return "إدارة الدليل تحتاج صلاحية إدارة خدمات المؤسسة.";
    const catalog=state.organizationServices;
    const previous=catalog.items.find(service=>service.id===id);
    if (id && !previous) return "الخدمة غير متاحة للتعديل.";
    const code=clean(values.code), name=clean(values.name);
    const {price,minutes}=values;
    if (!code || code.length>30 || !name || name.length>100) return "أدخل كودًا حتى 30 حرفًا واسمًا حتى 100 حرف.";
    if (catalog.items.some(service=>service.id!==id && serviceKey(service.code)===serviceKey(code))) return "كود الخدمة مستخدم بالفعل.";
    if (catalog.items.some(service=>service.id!==id && serviceKey(service.name)===serviceKey(name))) return "اسم الخدمة مستخدم بالفعل.";
    if (!Number.isFinite(price) || price<0 || Number(price.toFixed(2))!==price ||
      (minutes!==null && (!Number.isInteger(minutes) || minutes<1 || minutes>1440))) return "راجع قيمة الخدمة والمدة.";
    const active=values.status==="active";
    const next={id:id || "service-"+catalog.nextId,code,name,price,minutes,active};
    if (previous && Object.keys(next).every(key=>next[key]===previous[key])) return "لم تتغير بيانات الخدمة.";
    if (previous) catalog.items[catalog.items.indexOf(previous)]=next;
    else {
      catalog.items.push(next);
      catalog.nextId++;
    }
    const action=!previous?"إضافة خدمة":active===previous.active?"تعديل خدمة":active?"إعادة تفعيل خدمة":"إيقاف خدمة";
    log(action,code+" · "+name,previous || "",next,"servicePricing");
  }
  function session(key,initialValue) {
    const modules = current().modules;
    if (!Object.hasOwn(modules,key)) modules[key] = initialValue;
    return modules[key];
  }
  function validStamp(date,time) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return false;
    const stamp = new Date(date+"T12:00:00Z");
    return Number.isFinite(stamp.valueOf()) && stamp.toISOString().slice(0,10) === date && date <= today;
  }
  function validBirth(date,asOf) {return !date || (validStamp(date,"00:00") && date <= asOf);}
  function event(child,kind,text,details,custodyAction) {
    current().events.unshift({childId:child.id,kind,text,actor:staff(),actorId:state.profile,date:details.date,time:details.time,
      person:clean(details.person),note:clean(details.note),permission:details.permission || "attendance",
      ...(custodyAction && {custodyAction,internal:details.internal===true}),
      ...(pickupKinds.has(kind) && details.collectionVerified===true && {collectionVerified:true})});
  }
  const custodyLabels={claim:"استلام مسؤولية الطفل",request:"طلب نقل مسؤولية الطفل",accept:"تسلّم الطفل من موظف آخر",cancel:"إلغاء طلب نقل مسؤولية الطفل",decline:"رفض طلب نقل مسؤولية الطفل"};
  const emptyCustody=()=>({holder:null,pending:null,revision:0});
  const storedCustody=id=>current().modules["child-custody-v1"]?.[id] || emptyCustody();
  function childCustody(id) {
    if(!can("attendance",false) || !can("childCustody",false)) return emptyCustody();
    const child=current().children.find(item=>item.id===id);
    if(!child || child.state!=="in") return emptyCustody();
    return structuredClone(storedCustody(id));
  }
  function storeCustody(id,holder,pending,revision) {
    const values=session("child-custody-v1",{});
    return values[id]={holder,pending,revision:revision+1};
  }
  function resetCustody(child,movement,details) {
    const before=storedCustody(child.id);
    const next=storeCustody(child.id,null,null,before.revision);
    if(!before.holder && !before.pending) return;
    const at=branchClock.format(new Date());
    if(before.pending) {
      const text="إغلاق طلب التسليم الداخلي عند مغادرة الطفل";
      event(child,"activity/"+text,text,{date:at.slice(0,10),time:at.slice(11,16),note:"الموظف المطلوب منه الاستلام · "+before.pending.toName,internal:true,permission:"childCustody"},"close");
    }
    log("إنهاء مسؤولية الطفل عند المغادرة",child.name,before,{...next,childId:child.id,movement,
      movementDate:details.date,movementTime:details.time,cancelledRequestId:before.pending?.id || null,at},"childCustody",{at});
  }
  function changeChildCustody(id,action,options={}) {
    const fail=message=>({ok:false,message});
    if(!Object.hasOwn(custodyLabels,action) || !options || !can("attendance",false) || !can("childCustody",false) ||
      (options.branchKey!==undefined && options.branchKey!==state.branch) || (options.profile!==undefined && options.profile!==state.profile)) return fail("الإجراء غير متاح في الحساب أو الفرع الحالي.");
    const child=current().children.find(item=>item.id===id);
    if(!child || child.state!=="in") return fail("يحتاج تسجيل المسؤولية وجود الطفل داخل الفرع.");
    const staffList=api.custodyStaff(), actor=staffList.find(person=>person.id===api.employeeFileId);
    if(!actor) return fail("الحساب الحالي يحتاج ملف موظف مخوّل في الفرع.");
    const before=storedCustody(id);
    if(options.revision!==undefined && before.revision!==options.revision) return fail("تغيّرت حالة المسؤولية. افتح بيانات الطفل الحالية.");
    const reason=clean(options.reason);
    if(reason.length>400 || (["cancel","decline"].includes(action) && !reason)) return fail("أدخل سببًا موجزًا حتى 400 حرف.");
    let {holder,pending}=before;
    const at=branchClock.format(new Date());
    if(action==="claim") {
      if(holder || pending) return fail("سُجّل مسؤول لهذا الطفل بالفعل.");
      const nowMinute=at.slice(0,10)+at.slice(11,16);
      if(current().events.some(item=>item.childId===id && ["admission","arrival","back"].includes(item.kind) && item.date+item.time>nowMinute)) return fail("وقت الوصول أو العودة المسجّل لاحق للوقت الحالي. راجع وقت الحركة أولًا.");
      holder={id:actor.id,name:actor.name};
    } else if(action==="request") {
      if(holder?.id!==actor.id || pending) return fail("طلب التسليم للمسؤول الحالي عند عدم وجود طلب معلّق.");
      const target=staffList.find(person=>person.id===options.toId && person.id!==actor.id);
      if(!target) return fail("اختر موظفًا آخر مخوّلًا في الفرع.");
      pending={id:[state.branch,id,before.revision+1].join("/"),fromId:actor.id,fromName:actor.name,toId:target.id,toName:target.name};
    } else {
      if(!pending || pending.id!==options.requestId || pending.fromId!==holder?.id) return fail("الطلب غير متاح أو جرى حسمه.");
      if(actor.id!==(action==="cancel" ? pending.fromId : pending.toId)) return fail("هذا الإجراء مخصص لأحد طرفَي الطلب.");
      if(action==="accept") holder={id:actor.id,name:actor.name};
      pending=null;
    }
    const next=storeCustody(id,holder,pending,before.revision);
    const internal=action!=="claim" && action!=="accept";
    event(child,"activity/"+custodyLabels[action],custodyLabels[action],{date:at.slice(0,10),time:at.slice(11,16),person:holder.name,
      note:internal ? "الموظف المطلوب منه الاستلام · "+(pending || before.pending).toName : "",internal,permission:"childCustody"},action);
    log(custodyLabels[action],child.name,before,{...next,childId:id,employeeId:actor.id,at,...(reason && {reason})},"childCustody",{at});
    return {ok:true,message:action==="request"?"أُرسل الطلب. تظل المسؤولية لدى المرسل حتى الاستلام.":custodyLabels[action]+" · تم التسجيل"};
  }
  function applyMove(kind,id,details) {
    const child=current().children.find(item=>item.id===id);
    const rule=kinds[kind];
    if (!can("attendance") || !act("attendance","save") || !child || !rule || child.group!==rule.group || child.state!==rule.from || (kind==="end" && !can("end"))) return false;
    if (!validStamp(details.date,details.time) || current().events.some(item=>item.childId===id &&
      (Object.hasOwn(kinds,item.kind) || item.kind==="admission" || item.custodyAction==="claim" || item.custodyAction==="accept") && item.date+item.time>details.date+details.time)) return false;
    if (pickupKinds.has(kind)) {
      const receiver=clean(details.person);
      if (!receiver || details.collectionVerified!==true || ![child.guardian,...(child.authorizedPersons || [])].includes(receiver)) return false;
    }
    if (kind==="leave" && !clean(details.note)) return false;
    child.state=rule.to;
    event(child,kind,rule.label,details);
    resetCustody(child,kind,details);
    log("تسجيل حركة",child.name+" · "+rule.label,rule.from,{state:rule.to,...details});
    return true;
  }
  function addChild(name,group,details) {
    if (!can("attendance") || !can("editChild") || !act("children","save") || !clean(name) || !clean(details.guardian) || !["day","resident"].includes(group) ||
        !validStamp(details.date,details.time) || !validBirth(details.birthDate,details.date)) return false;
    const data=current();
    const child={id:(state.branch==="nakhil"?"c":"y")+data.nextId++,name:clean(name),group,state:group==="resident"?"in":"out",
      guardian:clean(details.guardian),birthDate:details.birthDate || "",admissionDate:details.date,authorizedPersons:[]};
    data.children.push(child);
    event(child,"admission",group==="resident"?"بدء الإقامة الداخلية":"فتح ملف الرعاية النهارية",details);
    log("تسجيل طفل",child.name,"",child);
    return child.id;
  }
  function updateChild(id,values) {
    const child=current().children.find(item=>item.id===id);
    // A masked guardian is not the real value; writing it back would erase what the branch stored.
    const masked=String(values.guardian ?? "").trim()==="—";
    if (!can("editChild") || !act("children","edit") || !child || !clean(values.name) ||
        (!masked && !clean(values.guardian)) || (!masked && !validBirth(values.birthDate,child.admissionDate))) return false;
    const before=structuredClone(child);
    child.name=clean(values.name);
    if (!masked) Object.assign(child,{guardian:clean(values.guardian),birthDate:values.birthDate || ""});
    event(child,"profile","تحديث بيانات ملف الطفل",{date:today,time:currentTime()});
    log("تعديل بيانات طفل",child.name,before,child);
    return true;
  }
  const api = {
    module(key,value){const modules=current().modules;if(arguments.length>1){modules[key]=value;save();return value;}return modules[key];},
    storage:{upload:(path,blob,mime)=>window.PalmStore.storageUpload(path,blob,mime),signed:(path,seconds,name)=>window.PalmStore.storageSigned(path,seconds,name),remove:paths=>window.PalmStore.storageRemove(paths)},
    today,kinds,icon,go,log,session,can,act,currentTime,applyMove,addChild,updateChild,childCustody,changeChildCustody,refresh:render,settings:()=>byId("preferences").showModal(),
    canManageServices,saveOrganizationService,
    organizationServices(){
      if (!["services","appointments","subscriptions"].some(key=>can(key,false))) return [];
      return state.organizationServices.items.map(service=>({...service}));
    },
    authorized:key=>can(key), canWrite:key=>{const screen=Object.hasOwn(ACTION_MAP,key)?ACTION_MAP[key][0]:key;if(!Object.hasOwn(ACTION_MAP,key)&&!SCREEN_SET.has(key))return true;return ["save","edit","delete","review","unreview","approve","unapprove","assign","import","restore","cancel","attach","lock"].some(x=>act(screen,x));}, get profile(){return state.profile;},get employee(){return staff();},
    previewProfile:id=>Object.keys(profileEmployeeFiles).find(profile=>profileEmployeeFiles[profile].branch===state.branch && profileEmployeeFiles[profile].id===id),
    get employeeFileId(){
      const file=profileEmployeeFiles[state.profile];
      return file?.branch===state.branch ? file.id : "";
    },
    careStaff:()=>linkedStaff("care"),
    custodyStaff:()=>linkedStaff("childCustody"),
    get employeeFileScope(){
      const file=profileEmployeeFiles[state.profile];
      if (!file) return "self";
      const team=state.data[file.branch]?.modules["team-attendance-v1"];
      const home=team?.branches.find(item=>item.name===branches[file.branch]);
      return home?.employees?.find(item=>item.id===file.id)?.hr?.scope || "branch";
    },
    get branch(){return branches[state.branch];},get branchName(){return branches[state.branch];},get branchKey(){return state.branch;},
    branchDirectory(){
      if (!can("branchRegistry",false)) return [];
      return Object.entries(branches).map(([id,name])=>({id,name,...state.registry[id]}));
    },
    updateDirectory(id,entry){
      if (!can("branchRegistry",false) || !Object.hasOwn(branches,id)) return false;
      const database=String(entry.database || "").trim();
      if (!/^[A-Za-z][A-Za-z0-9_]{0,127}$/.test(database) || Object.entries(state.registry).some(([key,r])=>key!==id && r.database.toLowerCase()===database.toLowerCase())) return false;
      if (!entry.reception && !Object.keys(branches).some(key=>key!==id && state.registry[key].reception)) return false;
      const next={database,reception:Boolean(entry.reception),available:Boolean(entry.available)}, before=state.registry[id];
      state.registry[id]=next;
      log("تعديل ربط فرع",branches[id],before,next);
      return true;
    },
    activitySummary(from,to){
      if (!can("ownerSummary",false)) return [];
      return Object.entries(branches).filter(([id])=>allowedBranch(id)).map(([id,name])=>{
        if (!state.registry[id].available) return {name,available:false};
        const data=state.data[id], grants=data.permissions[state.profile];
        const events=data.events.filter(e=>e.date>=from && e.date<=to);
        const operations=data.modules["operations-v2:"+name]?.data;
        const totals=grants.accounts && grants.financeReports ? (operations ? window.PalmFinance.financialSummary(operations,{children:data.children},row=>row.date>=from && row.date<=to) : {receipt:0,payment:0}) : {};
        return {name,available:true,arrivals:grants.attendance?events.filter(e=>e.kind==="arrival" || e.kind==="back").length:null,
          departures:grants.attendance?events.filter(e=>["leave","dayEnd","end"].includes(e.kind)).length:null,
          receipt:totals.receipt??null,payment:totals.payment??null,
          observations:grants.observations?events.filter(e=>e.permission==="observations").length:null};
      });
    },
    get children(){const unit=pickUnit("children");return unit?mergeUnit(unit,row=>row.id):current().children;},
    get events(){const unit=pickUnit("events");const list=unit?mergeUnit(unit,row=>[row.childId,row.date,row.time,row.kind].join("|")):current().events;
      return list.filter(entry=>can(entry.permission || "attendance",false));},get audit(){return current().audit;},
    addChildEvent(id,text,note,permission="attendance",at) {
      const child=current().children.find(item=>item.id===id);
      if (!child || !can(permission,false)) return false;
      if (at!==undefined && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(at)) return false;
      const date=at ? at.slice(0,10) : today;
      const time=at ? at.slice(11,16) : currentTime();
      event(child,"activity/"+text,text,{date,time,note,permission});
      log("تسجيل",child.name+" · "+text,"",note,permission);
      return true;
    },
    grants:profile=>({...current().permissions[profile]}),
    setGrant(profile,key,value) {
      if (!can("security") || !Object.hasOwn(profiles,profile) || !defaultGrants.includes(key) || key==="security" ||
          (profile!=="supervisor" && organizationOnly.includes(key))) return false;
      const grants=current().permissions[profile];
      const old=grants[key]; grants[key]=Boolean(value); log("تعديل صلاحية",profiles[profile]+" · "+key,old,grants[key]); return true;
    },
    catalog:key=>[...(current().catalogs[key] || [])],
    setCatalog(key,values) {
      if (!can("settings") || !Object.hasOwn(catalogs,key) || !Array.isArray(values)) return false;
      const items=values.map(clean); if (items.some(v=>!v) || new Set(items).size!==items.length) return false;
      const data=current().catalogs; const old=data[key]; data[key]=items;
      log("تعديل تعريفات النشاط",key,old,items); return true;
    }
  };
  function go(route) {
    if (location.hash.slice(1)===route) render(); else location.hash=route;
  }
  function applyDisplay() {
    const values=state.display[state.profile]={...defaults,...state.display[state.profile]}, root=document.documentElement.style;
    for (const id of Object.keys(defaults)) byId(id).value=values[id];
    const picker=byId("profile");
    for (const option of picker.options) option.textContent=employeeName(option.value)+" · "+profileJobs[option.value];
    picker.value=state.profile; byId("previewBranch").value=state.branch;
    byId("profileInitial").textContent=staff().slice(0,1);
    byId("profileName").textContent=staff();
    byId("profileRole").textContent=profileJobs[state.profile];
    for (const option of byId("previewBranch").options) option.disabled=!allowedBranch(option.value);
    document.querySelector(".branch").lastChild.textContent=branches[state.branch];
    document.querySelector(".branch-button").setAttribute("aria-label","تبديل الفرع · "+branches[state.branch]);
    root.fontSize=values.scale;
    document.documentElement.dataset.spacing=values.spacing;
    root.setProperty("--face",values.face==="cairo"?"Cairo,Tahoma,sans-serif":"system-ui,Tahoma,sans-serif");
    const [accent,wash]=palettes[values.tint] || palettes.teal;
    root.setProperty("--accent",accent);
    root.setProperty("--wash",wash);
  }
  const routeIcons = {
    index:"palm",periods:"history",personnel:"people",accounting:"services",telegram:"setting","staff/payroll":"services",observations:"care",branchRegistry:"pin",ownerSummary:"grid",
    "accounts/receipt":"arrive","accounts/payment":"exit","accounts/ledger":"history","accounts/dues":"people","accounts/reports":"grid","accounts/config":"setting",
    attendance:"move",care:"care",families:"people",departure:"history",appointments:"history",
    assessments:"audit",services:"services",subscriptions:"grid",rooms:"pin",training:"learn",
    workshops:"learn",supervision:"audit",staff:"people",devices:"setting",reports:"grid",
    accounts:"services",settings:"setting",security:"audit",audit:"history"
  };
  function icon(symbol) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns,"svg"), use = document.createElementNS(ns,"use");
    svg.setAttribute("class","icon");
    svg.setAttribute("aria-hidden","true");
    svg.setAttribute("focusable","false");
    use.setAttribute("href","#"+symbol);
    svg.append(use);
    return svg;
  }
  function routeLink(route,label) {
    const anchor=link(route,null,"menu-link");
    anchor.append(icon(routeIcons[route] || routeIcons[route.split("/")[0]] || "grid"),element("span",label));
    return anchor;
  }
  const dayFormat=new Intl.DateTimeFormat("ar-EG-u-nu-latn",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
  function formatDay(date) {return dayFormat.format(new Date(date+"T12:00:00Z"));}
  function renderPriorities() {
    const host=byId("priorityItems");
    host.replaceChildren();
    function action(item,symbol) {
      const row=link(item.path,null,"priority-row"), copy=element("span");
      copy.append(element("strong",item.title),element("small",item.meta));
      row.append(icon(symbol),copy,icon("menu-next"));
      return row;
    }
    const requests=window.PalmOperations?.pendingHandovers?.(api) || [];
    if (can("attendance",false) && can("childCustody",false) && act("attendance","assign") && api.employeeFileId && api.custodyStaff().some(person=>person.id===api.employeeFileId)) {
      for (const child of api.children) {
        const pending=child.state==="in" ? storedCustody(child.id).pending : null;
        if (pending?.toId===api.employeeFileId) host.append(action({path:"child/"+encodeURIComponent(child.id)+"/custody",
          title:"استلام "+child.name,meta:"تسليم من "+pending.fromName},"care"));
      }
    }
    for (const item of requests) host.append(action(item,"care"));
    if (can("supervision")) {
      const tasks=window.PalmOperations.state(api).tasks
        .filter(task=>task.staff===staff() && task.state==="open" && task.date<=today);
      for (const task of tasks) host.append(action({path:"supervision",title:task.title,
        meta:task.date===today?"مهمة إشراف لهذا اليوم":"مهمة إشراف مستحقة · "+task.date},"audit"));
    }
    if (can("attendance") && act("attendance","save")) {
      const away=api.children.filter(child=>child.group==="resident" && child.state==="leave");
      let group=host;
      if (away.length>1) {
        group=element("details",null,"priority-group");
        group.append(element("summary","متابعة العودة من الإذن · "+away.length));
        host.append(group);
      }
      for (const child of away) {
        group.append(action({path:"child/"+encodeURIComponent(child.id),title:child.name,meta:"خارج الفرع بإذن · تسجيل العودة"},"arrive"));
      }
    }
    const count=host.querySelectorAll(".priority-row").length;
    byId("priorityCount").textContent=count;
    if (!count) host.append(element("p","لا توجد إجراءات معلّقة لهذا الموظف.","view-empty"));
    return new Set(requests.map(item=>item.path));
  }
  function dashboard() {
    const workDate=byId("workDate"); workDate.dateTime=today; workDate.textContent=formatDay(today);
    byId("dayGreeting").textContent=staff()+" · "+branches[state.branch];
    byId("scheduleAction").hidden=!can("appointments") || !act("appointments","save");
    byId("attendanceAction").hidden=!can("attendance") || !act("attendance","save");
    const showRoster=can("attendance");
    byId("presencePanel").hidden=!showRoster;
    const present=showRoster?api.children.filter(child=>child.state==="in"):[];
    byId("count").textContent=present.length;
    const roster=byId("rosterContent"); roster.replaceChildren();
    for (const [group,label] of [["day","رعاية نهارية"],["resident","إقامة داخلية"]]) {
      const members=present.filter(c=>c.group===group);
      byId(group+"Count").textContent=members.length;
      byId("presenceSplit").style.setProperty("--"+group+"-share",(present.length?100*members.length/present.length:0)+"%");
      if (!showRoster) continue;
      roster.append(element("h3",label+" · "+members.length));
      for (const c of members) roster.append(link("child/"+c.id,c.name,"menu-link"));
      if (!members.length) roster.append(element("p","لا يوجد أطفال موجودون من هذه الفئة.","muted"));
    }
    const priorityPaths=renderPriorities();
    const agenda=document.querySelector(".agenda"); agenda.replaceChildren();
    for (const item of window.PalmOperations?.dayAgenda(api) || []) {
      if (priorityPaths.has(item.route)) continue;
      const li=element("li"), a=link(item.route,"","slot"), body=element("div");
      body.append(element("strong",item.title),element("p",item.description));
      const stamp=element("time",item.time); stamp.dateTime=today+"T"+item.time;
      a.append(stamp,body); li.append(a); agenda.append(li);
    }
    const agendaCount=agenda.children.length;
    byId("agendaCount").textContent=agendaCount;
    if (!agendaCount) agenda.append(element("li","لا توجد بنود مجدولة للعرض اليوم.","view-empty"));
    renderWeek();
    const shortcuts=byId("homeShortcuts"); shortcuts.replaceChildren();
    for (const route of favorites().filter(route=>can(route))) shortcuts.append(routeLink(route,shortLabels[route] || routeLabels.get(route)));
    if (!shortcuts.childElementCount) shortcuts.append(element("p","ثبّت الشاشات التي تستخدمها من قائمة الأقسام.","view-empty"));
  }
  const roleFavorites={
    supervisor:["attendance","appointments","care","supervision","staff","accounts"],
    reception:["attendance","appointments","families","subscriptions"],
    specialist:["attendance"]
  };
  const routeLabels=new Map(directory.flatMap(([,items])=>items));
  const shortLabels={
    attendance:"حضور الأطفال",appointments:"الجلسات",care:"الإقامة والورديات",supervision:"الإشراف الفني",
    staff:"فريق العمل",accounts:"الخزينة",families:"لقاءات الأسرة",subscriptions:"الاشتراكات"
  };
  function personalNavigation() {
    state.navigation ??= {};
    return state.navigation[state.profile] ??= {favorites:[...roleFavorites[state.profile]],recent:[]};
  }
  function favorites() {
    return personalNavigation().favorites.filter(route=>routeLabels.has(route));
  }
  function pinControl(route,label) {
    const button=element("button",null,"pin-control");
    button.type="button";
    button.append(icon("star"));
    const sync=()=>{
      const value=favorites().includes(route);
      button.setAttribute("aria-pressed",String(value));
      button.setAttribute("aria-label",(value?"إزالة من الاختصارات: ":"تثبيت في الاختصارات: ")+label);
    };
    sync();
    button.addEventListener("click",()=>{
      const pinned=favorites();
      personalNavigation().favorites=pinned.includes(route)?pinned.filter(item=>item!==route):[...pinned,route];
      save();
      sync();
    });
    return button;
  }
  const shortWeekday=new Intl.DateTimeFormat("ar-EG-u-nu-latn",{weekday:"short",timeZone:"UTC"});
  function renderWeek() {
    byId("weekCard").hidden=!can("records");
    if (!can("records")) return;
    const groups=new Map(Array.from({length:7},(_,index)=>[dateOffset(index-6),{in:0,out:0}]));
    for (const event of api.events) {
      const row=groups.get(event.date);
      if (!row) continue;
      if (["arrival","back"].includes(event.kind)) row.in++;
      if (["dayEnd","leave","end"].includes(event.kind)) row.out++;
    }
    const max=Math.max(1,...Array.from(groups.values(),value=>Math.max(value.in,value.out)));
    const chart=byId("weekChart");
    chart.replaceChildren();
    const totals={in:0,out:0};
    for (const [day,value] of groups) {
      totals.in+=value.in;
      totals.out+=value.out;
      const column=element("div",null,"week-column");
      const stamp=new Date(day+"T12:00:00Z");
      const label=day===today?"اليوم":shortWeekday.format(stamp);
      const bars=element("div",null,"week-bars");
      for (const kind of ["in","out"]) {
        const bar=element("span",null,"week-bar "+kind);
        bar.style.setProperty("--height",(value[kind]*100/max)+"%");
        bars.append(bar);
      }
      bars.setAttribute("aria-hidden","true");
      const detail=formatDay(day)+"، "+value.in+" وصول وعودة، "+value.out+" مغادرة وخروج";
      column.title=detail;
      column.append(bars,element("span",label,"week-day"),element("span",detail,"sr"));
      chart.append(column);
    }
    const summary=byId("weekTotals");
    summary.replaceChildren();
    for (const [kind,label] of [["in","وصول وعودة"],["out","مغادرة وخروج"]]) {
      const value=element("span",null,"week-total "+kind);
      value.append(element("bdi",totals[kind]),element("span",label));
      summary.append(value);
    }
  }
  const normalize=value=>western(value).normalize("NFKC").toLowerCase().replace(/[\u064b-\u065f\u0670ـ]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه");
  function* availableGroups(search) {
    const terms=normalize(search).trim().split(/\s+/);
    for (const [title,items] of directory) {
      const visible=items.filter(([route,label])=>can(route) && terms.every(term=>normalize(title+" "+label).includes(term)));
      if (visible.length) yield [title,visible];
    }
  }
  function renderDirectory() {
    const host=byId("directory"); host.replaceChildren();
    byId("employee").textContent=staff()+" · "+branches[state.branch];
    const query=byId("directorySearch").value.trim();
    for (const [title,visible] of availableGroups(query)) {
      const group=element("section",null,"menu-group"), links=element("div",null,"directory-links");
      group.append(element("h2",title));
      for (const [route,label] of visible) {
        const tile=element("div",null,"directory-tile");
        tile.append(routeLink(route,label),pinControl(route,label)); links.append(tile);
      }
      group.append(links); host.append(group);
    }
    if (!host.childElementCount) {
      const empty=element("p",query?"لا توجد أقسام تطابق البحث.":"لا توجد أقسام متاحة لهذه الصلاحيات.","view-empty");
      empty.setAttribute("role","status"); host.append(empty);
    }
  }
  function searchWorkspace() {
    const query=normalize(byId("workspaceQuery").value).trim();
    const terms=query.split(/\s+/);
    const host=byId("workspaceSearchResults");
    host.replaceChildren();
    const append=(title,rows)=>{
      if (!rows.length) return;
      const group=element("section",null,"search-group");
      group.append(element("h3",title));
      for (const [route,label] of rows) group.append(routeLink(route,label));
      host.append(group);
    };
    if (query) {
      const children=can("attendance") ? api.children.filter(child=>
        terms.every(term=>normalize(child.name+" "+child.id).includes(term))) : [];
      append("ملفات الأطفال",children.map(child=>["child/"+encodeURIComponent(child.id),child.name+" · "+child.id.toUpperCase()]));
      const byPhone=(window.PalmContacts?.searchPhones?window.PalmContacts.searchPhones(api,byId("workspaceQuery").value):[]).filter(h=>!children.some(c=>c.id===h.child.id));
      append("بحث بالهاتف",byPhone.map(h=>["child/"+encodeURIComponent(h.child.id),h.child.name+" · "+h.contact]));
      const screens=Array.from(availableGroups(query)).flatMap(([,items])=>items);
      append("الشاشات",screens);
      if (!host.childElementCount) host.append(element("p","لا توجد نتائج مطابقة.","view-empty"));
      byId("searchFeedback").textContent=(children.length+byPhone.length+screens.length)+" نتيجة";
    } else {
      append("الاختصارات",favorites().filter(route=>can(route)).map(route=>[route,routeLabels.get(route)]));
      append("آخر الشاشات المفتوحة",personalNavigation().recent.filter(route=>can(route)).map(route=>[route,routeLabels.get(route)]));
      if (!host.childElementCount) host.append(element("p","اكتب اسم طفل أو شاشة للبحث.","view-empty"));
      byId("searchFeedback").textContent="";
    }
  }
  const drawer=byId("navigationDrawer"), drawerSearch=byId("drawerSearch"), drawerTrigger=byId("menuTrigger");
  const visitTrail=[], visitId=Date.now().toString(36);
  let visitIndex=-1;
  function recordVisit() {
    if (window.navigation?.currentEntry) return;
    const entry=history.state?.palmKidsVisit;
    if (entry?.id===visitId && visitTrail[entry.index]===location.href) {
      visitIndex=entry.index;
      return;
    }
    visitIndex++;
    visitTrail.splice(visitIndex,visitTrail.length,location.href);
    history.replaceState({...history.state,palmKidsVisit:{id:visitId,index:visitIndex}},"");
  }
  function mayTraverse(delta) {
    const nav=window.navigation;
    const target=nav?.currentEntry ? nav.entries()[nav.currentEntry.index+delta]?.url : visitTrail[visitIndex+delta];
    if (!target) return false;
    const url=new URL(target);
    const route=url.hash.slice(1) || "index";
    return url.origin===location.origin && url.pathname===location.pathname && url.search===location.search && can(route.split("/")[0]) && can(route);
  }
  function renderDrawerTree() {
    const query=drawerSearch.value.trim(), tree=byId("drawerTree");
    const path=location.hash.slice(1);
    const currentRoute=directory.flatMap(([,items])=>items).map(([route])=>route).filter(route=>path===route || path.startsWith(route+"/")).sort((a,b)=>b.length-a.length)[0] || path.split("/")[0] || "index";
    const activeRoute=currentRoute==="child" ? "attendance" : currentRoute;
    const output=document.createDocumentFragment();
    let total=0;
    for (const [title,items] of availableGroups(query)) {
      const group=element("details"), heading=element("summary"), name=element("span",title);
      const active=items.some(([route])=>route===activeRoute);
      group.open=Boolean(query || active || !total);
      const count=element("bdi",items.length,"drawer-count");
      heading.append(icon(routeIcons[items[0][0]] || routeIcons[items[0][0].split("/")[0]] || "grid"),name,count,icon("menu-down"));
      group.append(heading);
      for (const [route,label] of items) {
        const row=link(route,null,"drawer-link");
        if (route===activeRoute) row.setAttribute("aria-current",route===currentRoute?"page":"location");
        row.append(icon(routeIcons[route] || routeIcons[route.split("/")[0]] || "grid"),element("span",label),icon(route===activeRoute?"menu-check":"menu-next"));
        group.append(row);
      }
      total+=items.length;
      output.append(group);
    }
    if (!total) output.append(element("p",query?"لا توجد شاشات مطابقة لبحثك ضمن صلاحياتك.":"لا توجد شاشات متاحة بهذه الصلاحيات.","drawer-empty"));
    tree.replaceChildren(output);
    byId("drawerClear").hidden=!drawerSearch.value;
    byId("drawerResults").textContent=query?"عدد الشاشات المطابقة "+total:"";
  }
  function openDrawer() {
    const title=document.querySelector("[data-view]:not([hidden]) h1")?.textContent;
    byId("drawerContext").textContent="بالم كيدز · "+branches[state.branch];
    byId("drawerTitle").textContent=title || "القائمة الشاملة";
    byId("drawerEmployee").textContent=staff();
    byId("drawerRole").textContent=profileJobs[state.profile];
    for (const button of drawer.querySelectorAll("[data-traverse]")) button.disabled=!mayTraverse(Number(button.dataset.traverse));
    for (const a of drawer.querySelectorAll(".drawer-tiles a")) {
      const route=a.hash.slice(1);
      a.hidden=!can(route);
      if (route===(location.hash.slice(1)||"index")) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current");
    }
    drawerSearch.value="";
    renderDrawerTree();
    drawer.showModal();
    drawerTrigger.setAttribute("aria-expanded","true");
    drawer.querySelector(".drawer-scroll").scrollTop=0;
    drawerSearch.focus({preventScroll:true});
  }
  function renderRecords() {
    const host=byId("log"); host.replaceChildren();
    byId("recordsBranch").textContent=branches[state.branch];
    const entries=api.events.filter(e=>Object.hasOwn(kinds,e.kind) || e.kind==="admission")
      .sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
    const children=new Map(api.children.map(child=>[child.id,child]));
    let day,list;
    for (const e of entries) {
      const child=children.get(e.childId); if (!child) continue;
      if (e.date!==day) {
        day=e.date; list=element("ol",null,"ledger-list");
        const group=element("section",null,"ledger-day"), heading=element("h2"), date=element("time",formatDay(day));
        date.dateTime=day; heading.append(date); group.append(heading,list); host.append(group);
      }
      const row=link("child/"+child.id,null,"ledger-row"), body=element("span"), item=element("li");
      body.append(element("strong",child.name),element("small",e.text+" · "+e.actor));
      const stamp=element("time",e.time); stamp.dateTime=e.date+"T"+e.time;
      row.append(stamp,body); item.append(row); list.append(item);
    }
    if (!host.childElementCount) host.append(element("p","لا توجد حركات أطفال مسجلة في هذا الفرع.","view-empty"));
  }
  function render() {
    if (window.PalmStore.refreshUnits) window.PalmStore.refreshUnits(state.branch);
    recordVisit();
    for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
    const aliases={"areas-services":"services","areas-care":"care","areas-training":"training"};
    const route=location.hash.slice(1) || "today", actual=Object.hasOwn(aliases,route)?aliases[route]:route, base=actual.split("/")[0];
    const view=["today","areas","records"].includes(actual) && can(actual)?actual:"module";
    for (const section of document.querySelectorAll("[data-view]")) section.hidden=section.dataset.view!==view;
    const childFile = base === "departure" && actual.includes("/") && can("attendance");
    const attendanceRoute = ["attendance", "child"].includes(base) || childFile;
    const active = view === "module" ? (can(base) && attendanceRoute ? "attendance" : "areas") : view;
    for (const a of document.querySelectorAll(".dock a")) {
      a.hidden=!can(a.hash.slice(1));
      const target=a.hash.slice(1);
      const specific=Array.from(document.querySelectorAll(".dock .desktop-link")).some(item=>item.hash==="#"+base && !item.hidden && can(base));
      const currentTarget=specific && matchMedia("(min-width: 64rem)").matches?base:active;
      if (!a.hidden && target===currentTarget) a.setAttribute("aria-current",target===actual?"page":"location"); else a.removeAttribute("aria-current");
    }
    document.body.classList.toggle("portal-index",actual==="index");
    applyDisplay();
    if (view==="today") dashboard();
    else if (view==="areas") {byId("directorySearch").value=""; renderDirectory();}
    else if (view==="records") renderRecords();
    else {
      const host=byId("module"); host.replaceChildren();
      const module=[window.PalmChildren,window.PalmTeam,window.PalmOperations,window.PalmCenter,window.PalmAccounting,window.PalmContacts,window.PalmPortalIndex].find(m=>m?.routes.includes(base));
      // A sub-screen with its own grant (reception holds accounts/receipt but not the accounts overview) opens on that grant.
      const baseOpen = can(base) || (actual!==base && SCREEN_SET.has(actual) && can(actual)) ||
        (base==="accounts" && actual!==base && ["accounts/receipt","accounts/payment","accounts/dues","accounts/ledger"].some(k=>can(k)));
      if (module && baseOpen && can(actual)) {
        module.render(actual,host,api);
        const route=routeLabels.has(actual)?actual:base;
        if (routeLabels.has(route)) {
          const browsing=personalNavigation();
          browsing.recent=[route,...browsing.recent.filter(item=>item!==route)].slice(0,5);
        }
      }
      else host.append(element("h1",module || actual==="records"?"هذه الشاشة تحتاج إلى صلاحية":"الشاشة غير موجودة"),link("areas","العودة إلى أقسام الفرع","menu-link"));
    }
    const title=document.querySelector('[data-view]:not([hidden]) h1');
    if (title) {document.title=title.textContent+" · بالم كيدز"; title.tabIndex=-1; title.focus({preventScroll:true});}
    window.scrollTo(0,0);
    save();
  }
  byId("directorySearch").addEventListener("input",renderDirectory);
  drawerTrigger.addEventListener("click",openDrawer);
  drawerSearch.addEventListener("input",renderDrawerTree);
  byId("drawerClear").addEventListener("click",()=>{drawerSearch.value=""; renderDrawerTree(); drawerSearch.focus();});
  byId("drawerRefresh").addEventListener("click",render);
  byId("drawerPreferences").addEventListener("click",()=>{drawer.close(); byId("preferences").showModal();});
  drawer.addEventListener("close",()=>drawerTrigger.setAttribute("aria-expanded",String(drawer.open)));
  drawer.addEventListener("click",event=>{
    const traversal=event.target.closest("[data-traverse]");
    if (traversal) {
      const delta=Number(traversal.dataset.traverse);
      if (mayTraverse(delta)) {drawer.close(); history.go(delta);}
      return;
    }
    if (event.target===drawer) {
      const rect=drawer.getBoundingClientRect();
      if (event.clientX<rect.left || event.clientX>=rect.right || event.clientY<rect.top || event.clientY>=rect.bottom) drawer.close();
      return;
    }
    if (event.target.closest("a[href]") && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) drawer.close();
  });
  document.querySelector(".skip-main")?.addEventListener("click",e=>{e.preventDefault(); byId("main-content").focus();});
  function openSearch() {
    const dialog=byId("quickSearch"), query=byId("workspaceQuery");
    if (!dialog.open) {
      query.value=""; searchWorkspace(); dialog.showModal();
    }
    query.focus();
  }
  byId("workspaceQuery").addEventListener("input",searchWorkspace);
  byId("quickSearch").addEventListener("click",event=>{
    if (event.target.closest("a[href]")) byId("quickSearch").close();
  });
  document.addEventListener("keydown",event=>{
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==="k") {
      if (document.querySelector('dialog[open]:not(#quickSearch)')) return;
      event.preventDefault(); openSearch();
    }
  });
  for (const trigger of document.querySelectorAll("[data-open]")) trigger.onclick=()=>{
    if (trigger.dataset.open==="quickSearch") {openSearch(); return;}
    const dialog=byId(trigger.dataset.open);
    dialog.showModal();
    if (trigger.dataset.focus) byId(trigger.dataset.focus).focus();
  };
  for (const el of document.querySelectorAll("[data-close]")) el.onclick=()=>el.closest("dialog").close();
  byId("profile").closest("label").hidden = true;
  {const pb=byId("previewBranch"); pb.replaceChildren(...Object.entries(branches).map(([id,name])=>new Option(name,id)));}
  byId("profile").onchange = e => {
    state.profile=e.target.value;
    if (!allowedBranch(state.branch)) state.branch=Object.keys(branches).find(id=>allowedBranch(id));
    render(); byId("preferences").showModal();
  };
  byId("previewBranch").onchange = e => {
    if (!allowedBranch(e.target.value)) return;
    state.branch=e.target.value; render(); byId("preferences").showModal();
  };
  for (const id of Object.keys(defaults)) byId(id).onchange = e => {
    const before=state.display[state.profile][id]; state.display[state.profile][id]=e.target.value;
    applyDisplay(); log("تعديل تفضيلات العرض",staff()+" · "+id,before,e.target.value);
  };
  window.addEventListener("hashchange",render);
  window.addEventListener("pagehide",save);
  render();
})();
