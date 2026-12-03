(function PalmEmployeeFiles() {
  "use strict";

  const roleNames = {none:"بدون حساب",supervisor:"إشراف فني",reception:"استقبال",specialist:"أخصائي جلسات"};
  const scopeNames = {branch:"الفرع الحالي",self:"ملف الموظف فقط"};
  const statuses = {active:"على رأس العمل",inactive:"منتهي الخدمة"};
  const decisions = {pending:"بانتظار المراجعة",approved:"معتمدة",rejected:"مرفوضة"};
  const movementKinds = {bonus:"مكافأة",allowance:"بدل",extra:"عمل إضافي",deduction:"خصم",advance:"سلفة"};
  const debits = new Set(["deduction","advance"]);
  const contactFields = ["phone","email","address","emergencyName","emergencyPhone"];
  const fields = {name:"اسم الموظف",job:"الوظيفة",department:"القسم",hire:"تاريخ التعيين",contract:"نوع العقد",contractEnd:"نهاية العقد",manager:"المدير المباشر",status:"حالة الخدمة",end:"تاريخ انتهاء الخدمة",endReason:"سبب انتهاء الخدمة",phone:"رقم الهاتف",email:"البريد الإلكتروني",birth:"تاريخ الميلاد",address:"العنوان",qualification:"المؤهل",emergencyName:"جهة الاتصال في الطوارئ",emergencyPhone:"هاتف الطوارئ"};
  const western = value=>String(value??"").replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));
  const esc = value=>western(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[c]);
  const norm = value=>western(value).normalize("NFKC").replace(/[\u064b-\u065f\u0670\u0640]/g,"").replace(/[إأآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").toLocaleLowerCase().trim();
  const icon = key=>'<svg aria-hidden="true" focusable="false" class="icon"><use href="#'+esc(key)+'"></use></svg>';
  const panel = (title,body)=>'<section class="team-panel"><h2>'+esc(title)+'</h2>'+body+'</section>';
  const muted = value=>'<p class="team-sub">'+esc(value)+'</p>';
  const back = (route,label)=>'<a href="#'+esc(route)+'" class="nav-control nav-back">'+esc(label)+'</a>';
  const badge = (label,on)=>'<span class="hr-badge'+(on?' hr-badge-on':'')+'">'+esc(label)+'</span>';
  const button = label=>'<button class="btn primary" type="submit">'+esc(label)+'</button>';
  const form = (action,title,body)=>'<form data-hr-form="'+action+'" aria-label="'+esc(title)+'">'+body+button(title)+'</form>';
  const fold = (title,body)=>'<details class="team-panel"><summary>'+esc(title)+'</summary>'+body+'</details>';
  const defList = rows=>'<dl class="hr-facts">'+rows.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v||'—')+'</dd></div>').join("")+'</dl>';
  const input = (name,label,value="",type="text",required=false,extra="")=>'<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" maxlength="140"'+(required?' required':'')+' '+extra+'></label>';
  function select(name,label,entries,current="",required=false) {
    return '<label>'+esc(label)+'<select name="'+name+'"'+(required?' required':'')+'>'+entries.map(([value,caption])=>'<option value="'+esc(value)+'"'+(value===current?' selected':'')+'>'+esc(caption)+'</option>').join("")+'</select></label>';
  }
  function cat(api,key,current="") {
    const values = api.catalog(key);
    return [["","اختر"],...Array.from(new Set([...values,...(current?[current]:[])])).map(value=>[value,value])];
  }
  const row = (route,graphic,title,detail)=>'<a class="hr-row" href="#'+esc(route)+'"><span class="hr-symbol">'+icon(graphic)+'</span><span class="hr-row-copy"><strong>'+esc(title)+'</strong>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</span><span class="hr-chevron" aria-hidden="true"></span></a>';
  const line = (title,detail)=>'<li><strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small></li>';
  const items = (rows,empty)=>rows.length?'<ul class="team-list">'+rows.join("")+'</ul>':muted(empty);
  const names = member=>member.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join(" ");
  const dateOk = value=>/^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value+"T12:00Z")) && new Date(value+"T12:00Z").toISOString().slice(0,10)===value;
  const days = (start,end)=>(Date.parse(end+"T00:00Z")-Date.parse(start+"T00:00Z"))/86400000+1;
  const money = minor=>new Intl.NumberFormat("en-US",{minimumFractionDigits:0,maximumFractionDigits:2}).format(minor/100)+" ج.م";
  function minorUnits(raw) {
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(raw)) return 0;
    const [whole,part=""] = raw.split(".");
    return Number(whole)*100+Number(part.padEnd(2,"0"));
  }
  function payrollForMonth(data,month,today) {
    const first=month+"-01", cutoff=month===today.slice(0,7)?today:new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).toISOString().slice(0,10);
    const active=(!data.hire || data.hire<=cutoff) && (!data.end || data.end>=first);
    const asOf=data.end && data.end<cutoff?data.end:cutoff;
    const rate=active?[...data.pay].filter(entry=>entry.start<=asOf).sort((a,b)=>b.start.localeCompare(a.start))[0]:null;
    const allowance=active?data.allowances.filter(entry=>entry.start<=asOf && (!entry.end || entry.end>=asOf)).reduce((total,entry)=>total+entry.amount,0):0;
    let credit=0,debit=0;
    for (const entry of data.movements) {
      if (entry.date<first || entry.date>cutoff) continue;
      if (debits.has(entry.kind)) debit+=entry.amount; else credit+=entry.amount;
    }
    const base=rate?.amount??0;
    return {active,hasRate:Boolean(rate),base,allowance,credit,debit,net:base+allowance+credit-debit};
  }
  const payFigures = (pay,showMissing=false)=>[["الراتب الأساسي",showMissing && !pay.hasRate?"لم يُحدد":money(pay.base)],["البدلات الشهرية",money(pay.allowance)],["الإضافات",money(pay.credit)],["الخصومات والسلف",money(pay.debit)],["الصافي التقديري",money(pay.net)]];

  function profileRole(member,linkedProfile) {
    const role=member.hr?.role;
    if (linkedProfile==="specialist" && (!role || (role==="none" && !member.hr.changes?.some(change=>change.permission==="security")))) return "specialist";
    return role ?? ({E101:"supervisor",E102:"reception"}[member.id] || "none");
  }
  function record(member,linkedProfile) {
    if (member.hr) {
      member.hr.allowances??=[];
      member.hr.role=profileRole(member,linkedProfile);
      return member.hr;
    }
    const seed = ["E101","E102","E103"].indexOf(member.id);
    const data = {department:"",contract:"",hire:"",status:"active",role:"none",scope:"branch",leaves:[],balances:[],pay:[],allowances:[],movements:[],changes:[]};
    if (seed>=0) {
      Object.assign(data,{department:["الإدارة","الاستقبال","التأهيل"][seed],contract:"دوام كامل",hire:"2025-09-01",role:profileRole(member,linkedProfile)});
      data.balances.push({year:"2026",type:"اعتيادية",entitlement:21,carried:0});
      data.pay.push({start:"2025-09-01",amount:[850000,600000,740000][seed],note:"عند التعيين",actor:"بيانات تجريبية"});
    }
    member.hr=data;
    return data;
  }
  function requestedDays(entry,year) {
    const first=entry.from > year+"-01-01" ? entry.from : year+"-01-01";
    const last=entry.to < year+"-12-31" ? entry.to : year+"-12-31";
    return last < first ? 0 : days(first,last);
  }
  function mount(host,api,ctx) {
    const {branch,id,sub="",punches,punchControls} = ctx;
    const members = branch.employees;
    const employee = members.find(candidate=>candidate.id===id);
    const employeeRecord=member=>record(member,api.previewProfile(member.id));
    const hr = employee ? employeeRecord(employee) : null;
    const base = employee?"staff/"+employee.id:"staff";
    const grant = key=>api.can(key,false);
    const today = api.today;
    const up = back(base,"ملف الموظف");
    const directoryBack = back("staff","دليل الموظفين");
    const {selfId,viewAll,visibleEmployee} = ctx;
    const visible = member=>visibleEmployee(member.id);
    const fail = ctx.failure;
    const currentMonth=today.slice(0,7);
    const validMonth=value=>/^\d{4}-(?:0[1-9]|1[0-2])$/.test(value) && value>="1900-01" && value<=currentMonth;
    const requestedMonth=id==="payroll"?sub:ctx.period;
    const month=validMonth(requestedMonth)?requestedMonth:currentMonth;
    const monthPicker=()=>input("hr-month","شهر الكشف",month,"month",true,'min="1900-01" max="'+esc(currentMonth)+'"');
    let directoryQuery="",directoryState="";
    const ownerArea = {edit:"staffManage",payroll:"staffPayroll",access:"security",attachments:"attachmentView",contacts:"contactView",history:"audit"};
    const sectionNames = {edit:"بيانات الموظف",attendance:"الحضور والانصراف",leave:"الإجازات",payroll:"الأجر والمستحقات",access:"الدور والنطاق",attachments:"المستندات والمرفقات",contacts:"وسائل تواصل الموظف",history:"سجل الملف"};
    function changes(action,before,after,permission="staff") {
      const entry={action,before,after,by:api.employee,actorId:api.profile,time:new Date().toISOString(),permission};
      hr.changes.unshift(entry);
      api.log(action,branch.name+" · "+employee.id+" · "+employee.name,before,after,permission);
    }
    function directoryRows() {
      const terms=norm(directoryQuery).split(/\s+/).filter(Boolean);
      const found=members.filter(member=>{
        if (!visible(member)) return false;
        const data=employeeRecord(member),haystack=norm([member.id,member.name,member.job,data.department].join(" "));
        return terms.every(term=>haystack.includes(term)) && (!directoryState || data.status===directoryState);
      });
      const results=found.map(member=>{
        const data=employeeRecord(member);
        const inside=punches(member.id).at(-1)?.direction==="in";
        return '<a class="hr-row" href="#staff/'+esc(member.id)+'"><span class="hr-avatar">'+esc(names(member))+'</span><span class="hr-row-copy"><strong>'+esc(member.name)+'</strong><small>'+esc(member.job)+' · <bdi>'+esc(member.id)+'</bdi></small></span>'+badge(data.status==="inactive"?statuses.inactive:inside?"حاضر":"خارج الفرع",inside && data.status!=="inactive")+'<span class="hr-chevron" aria-hidden="true"></span></a>';
      });
      return '<p class="hr-count" aria-live="polite">عدد الموظفين · '+found.length+'</p>'+(results.length?'<div class="hr-list">'+results.join("")+'</div>':muted("لا يوجد موظفون مطابقون."));
    }
    function directory() {
      return '<div class="hr-tools">'+(viewAll && grant("staffManage")?'<a class="btn primary" href="#staff/new">'+icon("people")+'إضافة موظف</a>':'')+(grant("staffPayroll")?'<a class="nav-control" href="#staff/payroll">'+icon("services")+'كشف الرواتب الشهري</a>':'')+'</div>'+
        '<div class="hr-filters"><label>بحث عن موظف<input type="search" name="hr-search" placeholder="الاسم أو الكود أو القسم" autocomplete="off"></label>'+
        select("hr-filter","حالة الخدمة",[["","كل الحالات"],...Object.entries(statuses)])+'</div><div data-hr-results>'+directoryRows()+'</div>';
    }
    const visibleContacts=()=>employee && grant("contactView")?window.PalmContacts?.employeeFields(api,employee.id)||{}:{};
    function profileForm() {
      const data={...hr,...visibleContacts()}, member=employee||{};
      const employeeChoices=[["","غير محدد"],...members.filter(other=>other.id!==id && (other.hr?.status!=="inactive" || other.id===data.manager)).map(other=>[other.id,other.name])];
      return (employee?up:directoryBack)+panel(employee?"تعديل بيانات الموظف":"إضافة موظف",form("profile","حفظ بيانات الموظف",
        input("name",fields.name,member.name,"text",true)+select("job",fields.job,cat(api,"employeeJobs",member.job),member.job,true)+
        select("department",fields.department,cat(api,"employeeDepartments",data.department),data.department,true)+
        input("hire",fields.hire,data.hire||today,"date",true)+
        '<details class="hr-fieldgroup"><summary>الوظيفة والعقد</summary>'+
        select("contract",fields.contract,cat(api,"employeeContracts",data.contract),data.contract)+input("contractEnd",fields.contractEnd,data.contractEnd,"date")+
        select("manager",fields.manager,employeeChoices,data.manager)+select("status",fields.status,Object.entries(statuses),data.status||"active")+
        input("end",fields.end,data.end,"date")+input("endReason",fields.endReason,data.endReason)+'</details>'+
        '<details class="hr-fieldgroup"><summary>بيانات شخصية</summary>'+input("birth",fields.birth,data.birth,"date")+input("qualification",fields.qualification,data.qualification)+
        (grant("contactView") && grant("contactEdit")?contactFields.map(key=>input(key,fields[key],data[key],key==="email"?"email":["phone","emergencyPhone"].includes(key)?"tel":"text")).join(""):"")+'</details>'));
    }
    function overview() {
      const last=punches(id).at(-1), inside=last?.direction==="in";
      const personal={...hr,...visibleContacts()};
      const links=[
        ["contacts","people","وسائل تواصل الموظف","الهاتف وواتساب وتيليجرام وبيانات الطوارئ"],
        ["attendance","move","الحضور والانصراف",last?last.time.replace("T"," "):"حركات البصمة والتسجيل اليدوي"],
        ["leave","history","الإجازات",hr.leaves.filter(x=>x.state==="pending").length+" طلبات بانتظار المراجعة"],
        ["payroll","services","الأجر والمستحقات","الراتب والبدلات والخصومات والسلف"],
        ["attachments","grid","المستندات والمرفقات","العقود والمؤهلات والملفات"],
        ["access","audit","الدور والنطاق",roleNames[hr.role]+" · "+scopeNames[hr.scope]],
        ["history","history","سجل الملف","الموظف المنفذ وتاريخ كل تغيير"]
      ].filter(([key])=>!ownerArea[key] || grant(ownerArea[key]));
      return directoryBack+'<section class="hr-identity"><span class="hr-avatar hr-avatar-large">'+esc(names(employee))+'</span><div class="hr-identity-copy"><h2>'+esc(employee.name)+'</h2><p>'+esc(employee.job)+' · <bdi>'+esc(id)+'</bdi></p></div>'+badge(hr.status==="inactive"?statuses.inactive:inside?"حاضر":"خارج الفرع",inside && hr.status!=="inactive")+'</section>'+
        panel("الوظيفة والعقد",defList([["القسم",hr.department],["نوع العقد",hr.contract],["تاريخ التعيين",hr.hire],["حالة الخدمة",statuses[hr.status]],...(hr.contractEnd?[["نهاية العقد",hr.contractEnd]]:[]),...(hr.manager?[["المدير المباشر",members.find(m=>m.id===hr.manager)?.name]]:[])])+
        (grant("staffManage")?'<a class="nav-control" href="#'+esc(base)+'/edit">تعديل بيانات الموظف</a>':""))+
        (grant("staffManage")?fold("بيانات شخصية",defList(["birth","qualification",...(grant("contactView")?contactFields:[])].map(k=>[fields[k],personal[k]]))):"")+
        '<div class="hr-list">'+links.map(([key,graphic,title,detail])=>row(base+"/"+key,graphic,title,detail)).join("")+'</div>';
    }
    function leavePage() {
      const requestTitle=id===selfId?"تسجيل طلب إجازتي":"تسجيل طلب بالنيابة عن "+employee.name;
      const recent = hr.leaves.map(req=>{
        const canDecide = req.state==="pending" && grant("staffReview");
        const review = canDecide?fold("مراجعة الطلب",form("review","حفظ قرار المراجعة",'<input type="hidden" name="request" value="'+esc(req.id)+'">'+
          select("decision","القرار",[["","اختر قرارًا"],["approved","اعتماد"],["rejected","رفض"]],"",true)+input("reason","سبب القرار","","text",true))):"";
        return '<li><strong>'+esc(req.type)+' · '+esc(decisions[req.state])+'</strong><small>'+esc(req.from)+' – '+esc(req.to)+' · '+days(req.from,req.to)+' أيام · '+esc(req.by)+'</small>'+(req.note?muted(req.note):"")+(req.reviewBy?muted(req.reviewBy+" · "+req.reason):"")+review+'</li>';
      });
      const summaries=hr.balances.map(bal=>{
        const used=hr.leaves.filter(req=>req.state==="approved" && req.type===bal.type).reduce((sum,entry)=>sum+requestedDays(entry,bal.year),0);
        return line(bal.type+" · "+bal.year,"استحقاق "+bal.entitlement+" + مرحّل "+bal.carried+" − مستخدم "+used+" = متبقٍ "+(bal.entitlement+bal.carried-used)+" يوم");
      });
      const chooseType=()=>select("type","نوع الإجازة",cat(api,"employeeLeaveTypes"),"",true);
      return panel("طلبات الإجازة",items(recent,"لا توجد طلبات إجازة لهذا الموظف."))+
        ((grant("staffManage") || id===selfId) && hr.status==="active"?fold(requestTitle,form("leave","تسجيل الطلب",chooseType()+input("from","من تاريخ",today,"date",true)+input("to","إلى تاريخ",today,"date",true)+input("note","ملاحظات"))):"")+
        panel("أرصدة الإجازات",items(summaries,"لم يُسجل رصيد إجازات."))+
        (grant("staffReview")?fold("ضبط رصيد إجازة",form("balance","حفظ الرصيد",chooseType()+input("year","السنة",today.slice(0,4),"number",true,'min="1900" max="2200"')+input("entitlement","الاستحقاق بالأيام",0,"number",true,'min="0" max="366"')+input("carried","الرصيد المرحّل بالأيام",0,"number",true,'min="0" max="9999"'))):"");
    }
    function payPage() {
      const pay=payrollForMonth(hr,month,today);
      const amount=input("amount","المبلغ بالجنيه","","text",true,'inputmode="decimal" placeholder="0.00"');
      const allowanceRows=hr.allowances.map(entry=>line(entry.type+" · "+money(entry.amount)+" شهريًا",entry.start+" – "+(entry.end||"مستمر")+" · "+entry.actor));
      const outstanding=hr.allowances.filter(entry=>!entry.end || entry.end>today);
      return panel("ملخص الأجر",monthPicker()+defList(payFigures(pay,true))+(window.PalmDocumentTools?'<button class="btn primary" type="button" data-hr-share>مشاركة بيان الراتب</button>':"")+back("staff/payroll/"+month,"كشف رواتب الفرع"))+
        fold("تسجيل حركة مالية",form("movement","حفظ الحركة المالية",select("kind","نوع الحركة",Object.entries(movementKinds),"bonus",true)+input("date","تاريخ الحركة",today,"date",true)+amount+input("note","بيان الحركة","","text",true)))+
        panel("حركات المستحقات",items([...hr.movements].sort((a,b)=>b.date.localeCompare(a.date)).map(entry=>line(movementKinds[entry.kind]+" · "+money(entry.amount),entry.date+" · "+entry.note+" · "+entry.by)),"لا توجد حركات مالية مسجلة."))+
        fold("تسجيل راتب أساسي",form("rate","حفظ الراتب الأساسي",input("start","يسري من",today,"date",true)+amount+input("note","سبب التغيير","","text",true)))+
        panel("سجل الراتب الأساسي",items([...hr.pay].sort((a,b)=>b.start.localeCompare(a.start)).map(entry=>line(money(entry.amount),"من "+entry.start+" · "+entry.note+" · "+entry.actor)),"لم يُسجل راتب أساسي."))+
        panel("البدلات الشهرية الثابتة",items(allowanceRows,"لا توجد بدلات شهرية مسجلة."))+
        fold("تسجيل بدل شهري",form("allowance","حفظ البدل الشهري",select("type","نوع البدل",cat(api,"employeeAllowanceTypes"),"",true)+amount+input("start","يسري من",today,"date",true)+input("end","ينتهي في","","date")+input("note","سبب التسجيل","","text",true)))+
        (outstanding.length?fold("إنهاء بدل شهري",form("stop-allowance","حفظ نهاية البدل",select("allowance","البدل",outstanding.map(entry=>[entry.id,entry.type+" · "+entry.start]),outstanding[0].id,true)+input("end","تاريخ نهاية البدل",today,"date",true)+input("note","السبب","","text",true))):"");
    }
    function branchPayroll() {
      const listed=members.filter(visible).map(member=>({member,pay:payrollForMonth(employeeRecord(member),month,today)})).filter(({pay})=>pay.active || pay.credit || pay.debit);
      const totals={base:0,allowance:0,credit:0,debit:0,net:0};
      for (const {pay} of listed) {
        for (const key of Object.keys(totals)) totals[key]+=pay[key];
      }
      const rows=listed.map(({member,pay})=>'<details class="team-panel"><summary>'+esc(member.name)+' · '+esc(money(pay.net))+'</summary>'+
        muted(member.id+" · "+member.job)+defList(payFigures(pay,true))+back("staff/"+member.id+"/payroll/"+month,"أجر الموظف")+'</details>').join("");
      return directoryBack+panel("كشف الرواتب الشهري",monthPicker()+muted("الراتب والبدلات السارية عند نهاية الفترة، مع حركات الشهر المسجلة. الشهر الجاري حتى اليوم."))+
        panel("إجمالي الموظفين · "+listed.length,defList(payFigures(totals)))+(rows || muted("لا توجد أجور ضمن نطاقك لهذه الفترة."));
    }
    function accessPage() {
      return panel("الدور والنطاق",defList([["الدور المسجل",roleNames[hr.role]],["نطاق عرض ملفات الموظفين",scopeNames[hr.scope]],["الفرع",branch.name]])+
        form("access","حفظ الدور والنطاق",select("role","دور الموظف",Object.entries(roleNames),hr.role,true)+select("scope","نطاق عرض ملفات الموظفين",Object.entries(scopeNames),hr.scope,true)+input("note","سبب التغيير","","text",true)))+
        (hr.role!=="none"?row("security/"+hr.role,"audit","مراجعة صلاحيات الدور",roleNames[hr.role]):"");
    }
    function historyPage() {
      const rows=hr.changes.filter(entry=>grant(entry.permission)).map(entry=>{
        const stamp=entry.time.slice(0,16).replace("T"," ")+" UTC";
        const format = value=>value && typeof value==="object"?Object.entries(value).filter(([key])=>!contactFields.includes(key) || grant("contactView")).map(([key,val])=>[fields[key]||key,val||"—"].join(" · ")).join("، "):String(value??"—");
        return '<li><details><summary>'+esc(entry.action)+'</summary>'+muted(entry.by+" · "+stamp)+defList([["قبل",format(entry.before)],["بعد",format(entry.after)]])+'</details></li>';
      });
      return panel("سجل تغييرات الملف",items(rows,"لا توجد تغييرات مسجلة ضمن صلاحياتك."))+row(base+"/attendance","move","حركات البصمة والحضور","سجل الحركة ومصدرها وتوقيتها");
    }
    const noAccess=panel("صلاحية الوصول",muted("هذه الشاشة خارج صلاحيات الحساب الحالي."));
    if (!viewAll && !selfId) host.innerHTML=panel("نطاق ملفي فقط",muted("حسابك غير مرتبط بملف موظف في هذا الفرع."));
    else if (!id) host.innerHTML=directory();
    else if (id==="new") host.innerHTML=grant("staffManage") && viewAll?profileForm():directoryBack+noAccess;
    else if (id==="payroll") host.innerHTML=grant("staffPayroll")?branchPayroll():directoryBack+noAccess;
    else if (!employee || !visible(employee)) host.innerHTML=directoryBack+muted("ملف الموظف غير متاح في نطاقك الحالي.");
    else if (!sub) host.innerHTML=overview();
    else if (!Object.hasOwn(sectionNames,sub)) host.innerHTML=up+muted("القسم غير متاح.");
    else if (ownerArea[sub] && !grant(ownerArea[sub])) host.innerHTML=up+noAccess;
    else if (sub==="edit") host.innerHTML=profileForm();
    else {
      const content={attendance:()=>punchControls(id),leave:leavePage,payroll:payPage,access:accessPage,history:historyPage,contacts:()=>'<div data-hr-contacts></div>',attachments:()=>'<div data-hr-attachments></div>'};
      host.innerHTML=up+'<div class="hr-subheading"><p>'+esc(employee.name)+' · <bdi>'+esc(id)+'</bdi></p><h2>'+esc(sectionNames[sub])+'</h2></div>'+content[sub]();
      if(sub==="contacts") window.PalmContacts.renderEntity(host.querySelector("[data-hr-contacts]"),api,{entityType:"employee",entityId:String(id),entityLabel:employee.name});
      if(sub==="payroll") {
        const branchKey=api.branchKey,profile=api.profile;
        const canAccess=()=>host.isConnected && branchKey===api.branchKey && profile===api.profile && grant("staffPayroll") && window.PalmTeam.employeeById(api,id)===employee;
        host.querySelector("[data-hr-share]")?.addEventListener("click",()=>{
          if(!canAccess())return;
          const values=[["رقم الموظف",id],["اسم الموظف",employee.name],["الشهر",month],...payFigures(payrollForMonth(hr,month,today),true)];
          window.PalmDocumentTools.open("share",api,{branchKey,permission:"staffPayroll",canAccess,
            document:{type:"payroll",id:id+"/"+month,number:id+" · "+month,label:"بيان الراتب التقديري",branch:api.branch,
              date:today,employee:api.employee,employeeId:id,permission:"staffPayroll",lines:values.map(([label,value])=>({label,value}))}});
        });
      }
      if (sub==="attachments") {
        const target=host.querySelector("[data-hr-attachments]");
        if (window.PalmAttachments) window.PalmAttachments.render(target,api,{entityType:"employee",entityId:String(id),entityLabel:employee.name,parentGrant:"staff"});
        else target.textContent="تعذّر فتح المرفقات.";
      }
    }
    host.addEventListener("input",event=>{
      if (event.target.name!=="hr-search") return;
      directoryQuery=event.target.value;
      host.querySelector("[data-hr-results]").innerHTML=directoryRows();
    });
    host.addEventListener("change",event=>{
      if (event.target.name==="hr-month") {
        const value=event.target.value;
        if (ctx.allowed() && grant("staffPayroll") && validMonth(value)) api.go((id==="payroll"?"staff/payroll":base+"/payroll")+"/"+value);
        else {event.target.value=month; fail("اختر شهرًا حتى الشهر الجاري.");}
        return;
      }
      if (event.target.name!=="hr-filter") return;
      directoryState=event.target.value;
      host.querySelector("[data-hr-results]").innerHTML=directoryRows();
    });
    host.addEventListener("submit",event=>{
      const target=event.target;
      if (!target.matches("form[data-hr-form]")) return;
      event.preventDefault();
      if (!host.isConnected || !ctx.allowed() || (employee && !visible(employee))) return fail("تغيّر نطاق الوصول إلى الملف.");
      if (!target.reportValidity()) return;
      const action=target.dataset.hrForm;
      const values=new FormData(target);
      const get=key=>western(values.get(key)).trim();
      const validChoice=(key,value,old)=>api.catalog(key).includes(value) || (Boolean(old) && value===old);
      if (action==="profile" && grant("staffManage") && (id==="new" && viewAll || employee && sub==="edit")) {
        const next=Object.fromEntries(Object.keys(fields).map(key=>[key,get(key)]));
        if (!grant("contactView") || !grant("contactEdit")) for(const key of contactFields) delete next[key];
        if (["phone","emergencyPhone"].some(key=>next[key] && window.PalmContacts && !window.PalmContacts.validPhone(next[key]))) return fail("راجع رقم الهاتف ورقم جهة الطوارئ.");
        if (!next.name || !validChoice("employeeJobs",next.job,employee?.job) || !validChoice("employeeDepartments",next.department,hr?.department) || !dateOk(next.hire)) return fail("راجع الاسم والوظيفة والقسم وتاريخ التعيين.");
        if (Object.values(next).some(value=>value.length>140) || !Object.hasOwn(statuses,next.status) || next.contract && !validChoice("employeeContracts",next.contract,hr?.contract)) return fail("راجع قيم بيانات الموظف.");
        if (next.birth && (!dateOk(next.birth) || next.birth>=next.hire || next.birth>today) || next.contractEnd && (!dateOk(next.contractEnd) || next.contractEnd<next.hire)) return fail("راجع تاريخ الميلاد ونهاية العقد بالنسبة إلى تاريخ التعيين.");
        if (next.status==="inactive" && (!dateOk(next.end) || next.end<next.hire || next.end>today || !next.endReason) || next.status==="active" && (next.end || next.endReason)) return fail("أدخل تاريخ انتهاء الخدمة وسببه للموظف المنتهي، واتركهما فارغين للموظف العامل.");
        if (next.manager) {
          const visited=new Set([id]);
          let manager=members.find(member=>member.id===next.manager);
          if (!manager || manager.hr?.status==="inactive" && next.manager!==hr?.manager) return fail("اختر مديرًا من موظفي الفرع.");
          while (manager) {
            if (visited.has(manager.id)) return fail("لا يمكن ربط الموظف بنفسه ضمن التسلسل الإداري.");
            visited.add(manager.id);
            manager=members.find(member=>member.id===manager.hr?.manager);
          }
        }
        let newId=members.length+101;
        while (members.some(member=>member.id==="E"+newId)) newId++;
        const member=employee||{id:"E"+newId};
        const detail=employeeRecord(member);
        const previousContacts=visibleContacts();
        const before=Object.fromEntries(Object.keys(fields).map(key=>[key,previousContacts[key]??member[key]??detail[key]??""]));
        if (employee && Object.keys(next).every(key=>next[key]===before[key])) return fail("لم تتغير بيانات الموظف.");
        const {name,job,...rest}=next;
        Object.assign(detail,rest);
        Object.assign(member,{name,job});
        if (!employee) members.push(member);
        const label=employee?"تعديل ملف موظف":"إنشاء ملف موظف";
        const oldValues={},newValues={};
        for (const key of Object.keys(next).filter(key=>before[key]!==next[key])) {
          oldValues[key]=contactFields.includes(key)?(before[key]?"مسجّل":"فارغ"):before[key];
          newValues[key]=contactFields.includes(key)?(next[key]?"مسجّل":"فارغ"):next[key];
        }
        detail.changes.unshift({action:label,before:oldValues,after:newValues,by:api.employee,actorId:api.profile,time:new Date().toISOString(),permission:"staffManage"});
        api.log(label,branch.name+" · "+member.id+" · "+member.name,oldValues,newValues,"staffManage");
        return api.go("staff/"+member.id);
      }
      if (!employee || ownerArea[sub] && !grant(ownerArea[sub])) return fail("تغيّرت صلاحية الملف.");
      if (sub==="leave" && action==="leave" && (grant("staffManage") || id===selfId) && hr.status==="active") {
        const from=get("from"),to=get("to"),type=get("type"),note=get("note");
        if (!validChoice("employeeLeaveTypes",type) || !dateOk(from) || !dateOk(to) || from>to || hr.hire && from<hr.hire) return fail("راجع نوع الإجازة وتاريخي البداية والنهاية.");
        if (hr.leaves.some(req=>req.state!=="rejected" && req.from<=to && req.to>=from)) return fail("الفترة تتداخل مع طلب إجازة قائم.");
        hr.leaves.unshift({id:"L"+(hr.leaves.length+1),type,from,to,note,state:"pending",by:api.employee});
        changes("تسجيل طلب إجازة","—",type+" · "+from+" – "+to);
      } else if (sub==="leave" && action==="review" && grant("staffReview")) {
        const req=hr.leaves.find(entry=>entry.id===get("request")),decision=get("decision"),reason=get("reason");
        if (!req || req.state!=="pending" || !["approved","rejected"].includes(decision) || !reason) return fail("اختر طلبًا معلقًا وقرارًا واكتب سبب المراجعة.");
        Object.assign(req,{state:decision,reviewBy:api.employee,reason});
        changes("مراجعة طلب إجازة",req.id+" · "+decisions.pending,decisions[decision]+" · "+reason,"staffReview");
      } else if (sub==="leave" && action==="balance" && grant("staffReview")) {
        const type=get("type"),year=get("year"),annual=get("entitlement"),carry=get("carried");
        if (!validChoice("employeeLeaveTypes",type) || !/^\d{4}$/.test(year) || +year<1900 || +year>2200 || !/^\d{1,3}$/.test(annual) || +annual>366 || !/^\d{1,4}$/.test(carry)) return fail("راجع نوع الإجازة والسنة والأيام.");
        const existing=hr.balances.find(entry=>entry.year===year && entry.type===type);
        const before=existing?existing.entitlement+" + "+existing.carried:"—";
        const entry={type,year,entitlement:+annual,carried:+carry};
        if (existing) Object.assign(existing,entry); else hr.balances.unshift(entry);
        changes("ضبط رصيد إجازة",before,type+" · "+year+" · "+annual+" + "+carry,"staffReview");
      } else if (sub==="payroll" && action==="stop-allowance" && grant("staffPayroll")) {
        const entry=hr.allowances.find(item=>item.id===get("allowance")),end=get("end"),note=get("note");
        if (!entry || !dateOk(end) || end<entry.start || entry.end && (entry.end<=today || end>=entry.end) || !note) return fail("راجع تاريخ نهاية البدل والسبب.");
        const before=entry.end||"مستمر";
        entry.end=end;
        changes("إنهاء بدل شهري",entry.type+" · "+before,end+" · "+note,"staffPayroll");
      } else if (sub==="payroll" && ["rate","allowance","movement"].includes(action) && grant("staffPayroll")) {
        const amount=minorUnits(get("amount")),date=get(action==="movement"?"date":"start"),note=get("note");
        if (!amount || !dateOk(date) || (hr.hire && date<hr.hire) || (hr.end && date>hr.end) || !note) return fail("أدخل مبلغًا موجبًا بدقتين عشريتين على الأكثر وتاريخًا داخل مدة الخدمة وبيانًا.");
        if (action==="rate") {
          if (hr.pay.some(entry=>entry.start===date)) return fail("يوجد راتب مسجل بتاريخ السريان نفسه.");
          const previous=[...hr.pay].filter(entry=>entry.start<date).sort((a,b)=>b.start.localeCompare(a.start))[0];
          hr.pay.unshift({start:date,amount,note,actor:api.employee});
          changes("تسجيل راتب أساسي",previous?money(previous.amount):"—",money(amount)+" · "+date+" · "+note,"staffPayroll");
        } else if (action==="allowance") {
          const type=get("type"),end=get("end");
          if (!validChoice("employeeAllowanceTypes",type) || end && (!dateOk(end) || end<date || hr.end && end>hr.end)) return fail("راجع نوع البدل وفترة سريانه.");
          if (hr.allowances.some(entry=>entry.type===type && (!end || entry.start<=end) && (!entry.end || entry.end>=date))) return fail("يوجد بدل من النوع نفسه في هذه الفترة.");
          hr.allowances.unshift({id:"A"+(hr.allowances.length+1),type,start:date,end,amount,actor:api.employee});
          changes("تسجيل بدل شهري","—",type+" · "+money(amount)+" · "+date+" – "+(end||"مستمر")+" · "+note,"staffPayroll");
        } else {
          const kind=get("kind");
          if (!Object.hasOwn(movementKinds,kind) || date>today) return fail("اختر نوع حركة وتاريخًا حتى اليوم.");
          hr.movements.unshift({kind,date,amount,note,by:api.employee});
          changes("تسجيل حركة مستحقات","—",movementKinds[kind]+" · "+money(amount)+" · "+date+" · "+note,"staffPayroll");
        }
      } else if (sub==="access" && action==="access" && grant("security")) {
        const role=get("role"),scope=get("scope"),note=get("note");
        if (!Object.hasOwn(roleNames,role) || !Object.hasOwn(scopeNames,scope) || !note) return fail("اختر دورًا ونطاقًا واكتب سبب التعديل.");
        if (role===hr.role && scope===hr.scope) return fail("لم يتغير الدور أو النطاق.");
        const before=roleNames[hr.role]+" · "+scopeNames[hr.scope];
        Object.assign(hr,{role,scope});
        changes("تعديل دور الموظف ونطاقه",before,roleNames[role]+" · "+scopeNames[scope]+" · "+note,"security");
      } else return fail("العملية غير متاحة ضمن صلاحياتك.");
      ctx.redraw("تم الحفظ في ملف "+employee.name+".");
    });
  }
  window.PalmEmployees={mount,record,profileRole,requestedDays};
})();
