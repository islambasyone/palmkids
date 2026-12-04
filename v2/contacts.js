(function PalmContactDetails() {
  "use strict";

  const channels={phone:"الهاتف",sms:"رسالة نصية",whatsapp:"واتساب",email:"البريد الإلكتروني",telegram:"تيليجرام"};
  const documents={receipt:"سند القبض",payment:"سند الصرف",departure:"ملف مغادرة الطفل",payroll:"كشف راتب الموظف",journal:"قيد اليومية",opening:"القيد الافتتاحي",closing:"قيد الإقفال",report:"التقرير المالي"};
  const accountingGrants={journal:["journalPost","financeReports"],opening:["openingPost","financeReports"],closing:["periodManage"],report:["financeReports"]};
  const fieldNames={name:"اسم جهة الاتصال",relation:"صلة القرابة",phone:"الهاتف المحمول",landline:"هاتف إضافي",whatsapp:"رقم واتساب",email:"البريد الإلكتروني",telegram:"معرّف محادثة تيليجرام",address:"العنوان",emergencyName:"جهة الطوارئ",emergencyPhone:"هاتف الطوارئ",preferred:"الوسيلة المفضلة",consent:"السماح بمشاركة المستندات"};
  const commonKeys=["phone","landline","whatsapp","email","telegram","address","emergencyName","emergencyPhone","preferred","consent"];
  const phoneKeys=["phone","landline","whatsapp","emergencyPhone"];
  const legacyKeys=["phone","email","address","emergencyName","emergencyPhone"];
  const chatPattern=/^(?:-?[1-9]\d{0,15}|@[A-Za-z][A-Za-z0-9_]{4,31})$/;
  const phonePattern=/^\+?\d[\d ()-]{4,22}\d$/;
  const validPhone=value=>phonePattern.test(value) && /^\d{6,15}$/.test(String(value).replace(/\D/g,""));
  const digits=value=>String(value??"").replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16)).trim();
  const node=(tag,text,css)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(css)e.className=css;return e;};
  const can=(api,key)=>Boolean(api.can(key,false));
  const branchDefault=key=>({enabled:true,admin:true,adminChat:key==="nakhil"?"-1009000000101":"-1009000000201",owner:false,ownerChat:"",documents:Object.keys(documents)});
  const policy=api=>api.session("contact-telegram-v1",branchDefault(api.branchKey));
  function person(api,type,id) {
    if (!can(api,"contactView")) return null;
    if (type==="child" && can(api,"attendance")) return api.children.find(item=>String(item.id)===id);
    if (type!=="employee" || !can(api,"staff") || api.employeeFileScope!=="branch" && api.employeeFileId!==id) return null;
    if (window.PalmTeam?.employeeById) return window.PalmTeam.employeeById(api,id);
    return api.session("team-attendance-v1",{branches:[]}).branches.find(b=>b.name===api.branchName)?.employees.find(e=>e.id===id);
  }
  function blank() {return {name:"",relation:"",phone:"",landline:"",whatsapp:"",email:"",telegram:"",address:"",emergencyName:"",emergencyPhone:"",preferred:"",consent:false,extra:[]};}
  function primary(type,record,api) {
    const employee=type==="employee";
    const sample=employee ? ["E101","E102","E103"].includes(record.id) : /^(?:c(?:[1-9]|10)|y[1-3])$/.test(record.id);
    const serial=(api.branchKey==="nakhil"?10:50)+(employee?20:0)+Number(String(record.id).replace(/\D/g,""));
    const guardian=!employee && (api.events?.find(e=>e.childId===record.id && ["admission","register"].includes(e.kind))?.person || record.guardian);
    const contact={...blank(),id:"main",name:employee?record.name:guardian,relation:employee?"":"ولي الأمر"};
    if (sample) {
      const phone="+120255501"+String(serial%100).padStart(2,"0");
      Object.assign(contact,{phone,whatsapp:phone,email:"contact-"+serial+"@example.invalid",telegram:"900000"+serial,preferred:"whatsapp",consent:true});
    }
    if (employee) {
      for (const key of legacyKeys) if (Object.hasOwn(record.hr||{},key)) contact[key]=record.hr[key]||"";
      Object.assign(contact,record.hr?.contactDetails||{});
      contact.name=record.name;
    }
    return contact;
  }
  function getContacts(api,type,entity) {
    if (type==="employee") return [primary(type,entity,api)];
    if (entity.guardianContacts) return entity.guardianContacts;
    return [primary(type,entity,api)];
  }
  function employeeFields(api,id) {
    const employee=person(api,"employee",String(id));
    if (!employee) return {};
    const contact=primary("employee",employee,api);
    return Object.fromEntries(legacyKeys.map(key=>[key,contact[key] || ""]));
  }
  function available(record) {
    return {phone:[record.phone,record.landline].find(validPhone),sms:validPhone(record.phone)?record.phone:"",
      whatsapp:validPhone(record.whatsapp)?record.whatsapp:"",email:/^[^\s@]+@[^\s@]+$/.test(record.email)?record.email:"",
      telegram:chatPattern.test(record.telegram)?record.telegram:""};
  }
  function forDocument(api,doc={}) {
    const {type,childId,employeeId,branchKey,permission}=doc;
    if (!Object.hasOwn(documents,type) || !branchKey || branchKey!==api.branchKey || !can(api,"contactView") || (permission && !can(api,permission))) return [];
    if (type==="departure" && (!childId || employeeId || !can(api,"export")) || type==="payroll" && (!employeeId || childId || !can(api,"staffPayroll"))) return [];
    if (["receipt","payment"].includes(type) && (!can(api,"accounts") || !can(api,type==="receipt"?"voucherReceipt":"voucherPayment"))) return [];
    if (Object.hasOwn(accountingGrants,type) && (childId || employeeId || !can(api,"accounts") || !accountingGrants[type].some(key=>can(api,key)))) return [];
    if (childId && employeeId) return [];
    const entityType=childId?"child":employeeId?"employee":"";
    const entity=entityType && person(api,entityType,String(childId||employeeId));
    if (entityType && !entity) return [];
    const rules=policy(api), telegram=rules.enabled && rules.documents.includes(type);
    const recipients=[];
    if (entity) for (const entry of getContacts(api,entityType,entity)) {
      if (!entry.consent) continue;
      const options=Object.entries(available(entry)).filter(([channel,value])=>value && (channel!=="telegram" || telegram));
      options.sort(([a],[b])=>Number(b===entry.preferred)-Number(a===entry.preferred));
      for (const [channel,address] of options) {
        recipients.push({key:[entityType,entity.id,entry.id,channel].join("/"),label:entry.name,kind:entityType==="child"?"guardian":"employee",channel,address});
      }
    }
    if (telegram) for (const [kind,label] of [["admin","إدارة الفرع"],["owner","مالك المركز"]]) {
      if (rules[kind] && chatPattern.test(rules[kind+"Chat"])) recipients.push({key:kind+"/telegram",label,kind,channel:"telegram",address:rules[kind+"Chat"]});
    }
    return recipients;
  }

  function input(form,key,label,value,type="text") {
    const field=node("label",undefined,"ct-field");
    const control=node(type==="select"?"select":"input");
    control.name=key;
    if(type!=="select") control.type=type;
    if(type==="checkbox") {control.checked=Boolean(value);field.className="ct-check";field.append(control,node("span",label));}
    else {
      field.append(node("span",label),control);
      if(type!=="select") {control.value=value??"";control.maxLength=key==="address"?160:100;}
      if (["tel","email"].includes(type) || ["adminChat","ownerChat","telegram"].includes(key)) {control.dir="ltr";control.spellcheck=false;}
      if (type!=="select") control.autocomplete="off";
    }
    form.append(field);return control;
  }
  function action(text,fn,primary=false) {
    const b=node("button",text,primary?"btn primary":"btn");b.type="button";b.addEventListener("click",fn);return b;
  }
  function feedback(host) {
    const result=node("p","","ct-feedback");result.setAttribute("role","status");host.append(result);return result;
  }
  function invalid(control,message) {
    control.setCustomValidity(message);control.setAttribute("aria-invalid","true");control.reportValidity();control.focus();return false;
  }
  function bindValidation(form) {
    form.addEventListener("input",event=>{if(event.target.setCustomValidity) {event.target.setCustomValidity("");event.target.removeAttribute("aria-invalid");}});
    form.addEventListener("change",event=>{if(event.target.setCustomValidity) {event.target.setCustomValidity("");event.target.removeAttribute("aria-invalid");}});
  }
  function addChoices(select,choices,value) {
    for (const [key,label] of choices) select.add(new Option(label,key));select.value=value;
  }
  function card(title) {
    const section=node("section",undefined,"ct-card");section.append(node("h3",title));return section;
  }
  function fact(list,label,value,ltr=false) {
    const row=node("div");row.append(node("dt",label));const dd=node("dd",value);if(ltr)dd.dir="ltr";row.append(dd);list.append(row);
  }
  function extraContacts(form,entries) {
    const group=node("details",undefined,"ct-extra"),rows=node("div");
    group.append(node("summary","وسائل تواصل إضافية"),rows);form.append(group);
    function add(entry={}) {
      const row=node("fieldset");row.append(node("legend","وسيلة تواصل"));
      const name=input(row,"extraLabel","اسم الوسيلة",entry.label);
      input(row,"extraValue","الحساب أو العنوان",entry.value);
      row.append(action("إزالة الوسيلة",()=>{row.remove();plus.focus();}));rows.append(row);
      return name;
    }
    const plus=action("إضافة وسيلة",()=>add().focus());group.append(plus);
    for (const entry of entries||[]) add(entry);
    return ()=>{
      const values=[];
      for(const row of rows.children) {
        const name=row.querySelector("[name=extraLabel]"),address=row.querySelector("[name=extraValue]");
        const label=digits(name.value),value=digits(address.value);
        if (!label && !value) continue;
        if (!label || !value) {group.open=true;invalid(label?address:name,"أكمل اسم الوسيلة وعنوانها.");return null;}
        values.push({label,value});
      }
      return values;
    };
  }
  function persistContact(api,type,entity,next,previous) {
    const changed=Object.keys(fieldNames).filter(k=>next[k]!==previous?.[k]);
    if(JSON.stringify(next.extra)!==JSON.stringify(previous?.extra||[])) changed.push("extra");
    if (!changed.length) return false;
    if (type==="employee") {
      const hr=entity.hr;
      for(const key of legacyKeys) hr[key]=next[key];
      hr.contactDetails=Object.fromEntries([...commonKeys.filter(k=>!legacyKeys.includes(k)),"extra"].map(k=>[k,next[k]]));
    } else {
      const list=getContacts(api,type,entity).slice();
      const index=list.findIndex(e=>e.id===next.id);
      if(index<0)list.push(next);else list[index]=next;
      entity.guardianContacts=list;
    }
    const action=previous?"تعديل وسائل التواصل":"تسجيل جهة تواصل";
    const auditTarget=api.branchName+" · "+entity.id+" · "+entity.name;
    const changes=changed.map(k=>k==="extra"?"وسائل إضافية":fieldNames[k]).join("، ");
    const before=previous?"موجودة":"",after=changes;
    if(type==="employee") entity.hr.changes.unshift({action,before,after,by:api.employee,actorId:api.profile,time:new Date().toISOString(),permission:"contactView"});
    api.log(action,auditTarget,before,after,"contactView");
    return true;
  }
  function renderEntity(host,api,{entityType:type,entityId,entityLabel}) {
    const id=String(entityId),branch=api.branchKey,profile=api.profile;
    const current=()=>host.isConnected && api.profile===profile && api.branchKey===branch && person(api,type,id);
    function draw(message="",focusKey="") {
      host.replaceChildren();host.classList.add("ct-workspace");
      const entity=current();
      if (!entity) {host.append(node("p","عرض بيانات التواصل خارج صلاحيات الحساب.","ct-note"));return;}
      const edit=can(api,"contactEdit");
      const roster=getContacts(api,type,entity);
      const result=feedback(host);result.textContent=message;
      for(const entry of roster) {
        const section=card(entry.name||entityLabel), list=node("dl",undefined,"ct-facts");
        if(type==="child" && entry.relation) section.append(node("p",entry.relation,"ct-note"));
        const keys=commonKeys.filter(k=>k!=="consent" && k!=="preferred" && entry[k]);
        for (const key of keys) fact(list,fieldNames[key],entry[key],phoneKeys.includes(key)||["email","telegram"].includes(key));
        for(const extra of entry.extra||[]) fact(list,extra.label,extra.value);
        if (entry.preferred && available(entry)[entry.preferred]) fact(list,fieldNames.preferred,channels[entry.preferred]);
        fact(list,"مشاركة المستندات",entry.consent?"مسموح بها":"متوقفة");
        section.append(list);
        if(edit) {
          const change=action("تعديل بيانات التواصل",()=>editContact(entry));change.dataset.contactKey=entry.id;section.append(change);
          if (entry.id===focusKey) queueMicrotask(()=>change.focus());
        }
        host.append(section);
      }
      if(type==="child" && edit) host.append(action("إضافة جهة تواصل للأسرة",()=>editContact(null),true));
    }
    function editContact(previous) {
      const entity=current(); if(!entity || !can(api,"contactEdit")) return draw();
      const next={...(previous||blank())},heading=previous?"تعديل بيانات التواصل":"جهة تواصل جديدة";
      host.replaceChildren();const section=card(heading);host.append(section);
      const form=node("form",undefined,"ct-form");form.setAttribute("aria-label",heading);section.append(form);
      if(type==="child") {input(form,"name",fieldNames.name,next.name).required=true;input(form,"relation",fieldNames.relation,next.relation);}
      for(const key of commonKeys.filter(k=>!["preferred","consent"].includes(k))) input(form,key,fieldNames[key],next[key],phoneKeys.includes(key)?"tel":key==="email"?"email":"text");
      const preferred=input(form,"preferred",fieldNames.preferred,"","select");
      addChoices(preferred,[["","بدون تفضيل"],...Object.entries(channels)],next.preferred);
      input(form,"consent",fieldNames.consent,next.consent,"checkbox");
      const readExtra=extraContacts(form,next.extra);
      const toolbar=node("div",undefined,"ct-actions"),save=node("button","حفظ التواصل","btn primary");save.type="submit";
      toolbar.append(save,action("إلغاء",()=>draw("",previous?.id)));form.append(toolbar);
      const status=feedback(form);bindValidation(form);form.querySelector("input")?.focus();
      form.addEventListener("submit",event=>{
        event.preventDefault();const actual=current();if(!form.isConnected || !actual || !can(api,"contactEdit")) return draw();
        if (!form.reportValidity()) return;
        const data=new FormData(form);
        for(const key of Object.keys(fieldNames)) if (data.has(key)) next[key]=digits(data.get(key));
        next.consent=form.elements.consent.checked;
        next.extra=readExtra();
        if (!next.extra) return;
        for(const key of phoneKeys) if(next[key] && !validPhone(next[key])) return invalid(form.elements[key],"أدخل رقم هاتف صالحًا برمز الدولة أو الرقم المحلي.");
        if(next.telegram && !chatPattern.test(next.telegram)) return invalid(form.elements.telegram,"اكتب رقم المحادثة أو اسم قناة يبدأ بعلامة @.");
        if(next.preferred && !available(next)[next.preferred]) return invalid(preferred,"أضف بيانات الوسيلة المختارة أو غيّر التفضيل.");
        if(next.consent && !Object.values(available(next)).some(Boolean)) return invalid(form.elements.phone,"أضف وسيلة اتصال واحدة للسماح بمشاركة المستندات.");
        if(type==="child" && !next.name) return invalid(form.elements.name,"اكتب اسم جهة الاتصال.");
        if(!next.id) next.id="g"+crypto.randomUUID();
        if (!persistContact(api,type,actual,next,previous)) {status.textContent="لم تتغير البيانات.";return;}
        draw("حُفظت بيانات التواصل.",next.id);
      });
    }
    draw();
  }

  function render(route,host,api) {
    const allowed=()=>can(api,"telegramSettings");
    const branch=api.branchKey,profile=api.profile;
    const active=()=>host.isConnected && api.branchKey===branch && api.profile===profile && allowed();
    function draw(message="") {
      host.replaceChildren();
      const main=node("div",undefined,"ct-workspace");host.append(main);
      const h1=node("h1","إعداد تيليجرام");h1.tabIndex=-1;main.append(h1);
      if(!active()) {main.append(node("p","هذه الإعدادات تحتاج إلى صلاحية تأسيس تيليجرام."));return;}
      const rules=policy(api);
      main.append(node("p",api.branchName+" · محاكاة محلية","ct-note"));
      const status=feedback(main);status.textContent=message;
      const form=node("form",undefined,"ct-form");main.append(form);form.setAttribute("aria-label","سياسة تيليجرام للفرع");
      const setup=card("تشغيل القناة");form.append(setup);
      input(setup,"enabled","تفعيل تيليجرام في معاينة المستندات",rules.enabled,"checkbox");
      setup.append(node("p","يرتبط رمز البوت بالخادم عند التشغيل الفعلي. المعاينة لا ترسل رسائل.","ct-note"));
      for(const [key,label] of [["admin","إدارة الفرع"],["owner","مالك المركز"]]) {
        const section=card(label);form.append(section);
        input(section,key,"إتاحة "+label+" ضمن المستلمين",rules[key],"checkbox");
        input(section,key+"Chat","معرّف محادثة "+label,rules[key+"Chat"]);
      }
      const types=card("المستندات المتاحة");form.append(types);
      for (const [key,label] of Object.entries(documents)) input(types,key,label,rules.documents.includes(key),"checkbox");
      const actions=node("div",undefined,"ct-actions"),save=node("button","حفظ إعدادات تيليجرام","btn primary");save.type="submit";
      const preview=action("معاينة الوجهات المحفوظة",()=>{
        if(!active()) return draw();
        const saved=policy(api);
        const labels=[saved.admin && saved.adminChat?"إدارة الفرع":"",saved.owner && saved.ownerChat?"مالك المركز":""].filter(Boolean);
        status.textContent=saved.enabled?(labels.length?"وجهات الإدارة المتاحة · "+labels.join("، "):"لا توجد وجهة إدارية مفعّلة."):"تيليجرام متوقف في هذا الفرع.";
        status.scrollIntoView?.({block:"nearest"});
      });
      actions.append(save,preview);form.append(actions);bindValidation(form);
      form.addEventListener("submit",event=>{
        event.preventDefault();if(!active()) return draw();
        const controls=form.elements;
        const next={enabled:controls.enabled.checked,documents:Object.keys(documents).filter(k=>controls[k].checked)};
        for (const key of ["admin","owner"]) {
          next[key]=controls[key].checked; next[key+"Chat"]=digits(controls[key+"Chat"].value);
          if ((next[key] || next[key+"Chat"]) && !chatPattern.test(next[key+"Chat"])) return invalid(controls[key+"Chat"],"أدخل معرّف محادثة صحيحًا لهذه الوجهة.");
        }
        const old=policy(api), changed=Object.keys(next).filter(k=>JSON.stringify(old[k])!==JSON.stringify(next[k]));
        if(!changed.length) {status.textContent="لم تتغير الإعدادات.";return;}
        Object.assign(old,next);
        const labels={enabled:"تشغيل القناة",admin:"إتاحة الإدارة",owner:"إتاحة المالك",adminChat:"محادثة الإدارة",ownerChat:"محادثة المالك",documents:"أنواع المستندات"};
        api.log("تعديل إعدادات تيليجرام",api.branchName,"",changed.map(k=>labels[k]).join("، "),"telegramSettings");
        draw("حُفظت إعدادات تيليجرام للفرع.");
      });
    }
    draw();
  }
  // children whose guardian or emergency numbers contain the typed digits; only for accounts that may view contacts
  function searchPhones(api,query) {
    const q=String(digits(query)).replace(/\D/g,"");
    if (q.length<4 || !can(api,"contactView") || !can(api,"attendance")) return [];
    // the same sensitive-field grant that unmasks the guardian in the child file; without it a number must not reveal who the child is
    if (!window.PalmStore || !window.PalmStore.allows(api.branchKey,"children","sensitive")) return [];
    const out=[];
    for (const child of api.children||[]) {
      const hit=getContacts(api,"child",child).find(c=>phoneKeys.some(k=>String(digits(c[k])).replace(/\D/g,"").includes(q)));
      if (hit) out.push({child,contact:hit.name||"ولي الأمر"});
    }
    return out;
  }
  window.PalmContacts={routes:["telegram"],render,renderEntity,forDocument,employeeFields,validPhone,searchPhones};
})();
