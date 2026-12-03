(() => {
  "use strict";
  const titles={observations:"المتابعة اليومية والسلوك",branchRegistry:"دليل قواعد الفروع",ownerSummary:"مؤشرات الفروع"};
  function node(tag,text,cls) {
    const item=document.createElement(tag);
    if (text!==undefined) item.textContent=text;
    if (cls) item.className=cls;
    return item;
  }
  function link(route,text,cls="nav-control") {
    const item=node("a",text,cls); item.href="#"+route; return item;
  }
  function field(label,type,value) {
    const wrap=node("label",undefined,"center-field"), input=node(type==="note"?"textarea":"input");
    if (type!=="note") input.type=type;
    if (type==="date" || type==="text") input.dir="ltr";
    input.required=true; input.value=value || ""; input.maxLength=type==="note"?600:128;
    wrap.append(node("span",label),input); return {wrap,input};
  }
  function select(label,entries,value) {
    const wrap=node("label",undefined,"center-field"), input=node("select"); input.required=true;
    for (const [id,name] of entries) input.add(new Option(name,id));
    if (value!==undefined) input.value=value;
    wrap.append(node("span",label),input); return {wrap,input};
  }
  function submit(text) {
    const button=node("button",text,"btn primary"); button.type="submit"; return button;
  }
  function notice(host,message,focus=false) {
    const p=node("p",message,"center-notice"); p.setAttribute("role","status"); host.append(p);
    if (focus) {p.tabIndex=-1;p.focus({preventScroll:true});}
    return p;
  }
  function lines(host,entries) {
    const list=node("dl",undefined,"center-facts");
    for (const [key,value] of entries) list.append(node("dt",key),node("dd",value));
    host.append(list);
  }
  function registry(host,api) {
    host.append(node("p","أسماء قواعد توضيحية لتجربة عزل الفروع وتجميع التقارير.","center-sub"));
    for (const record of api.branchDirectory()) {
      const section=node("details",undefined,"center-card");
      const summary=node("summary"), title=node("span"), code=node("bdi",record.database);
      title.append(node("strong",record.name),code); summary.append(title,node("small","تعديل الربط")); section.append(summary);
      const form=node("form"), db=field("اسم القاعدة التجريبي","text",record.database);
      db.input.pattern="[A-Za-z][A-Za-z0-9_]{0,127}";
      const options=[["yes","مسموح"],["no","غير مسموح"]];
      const access=select("وصول موظفة الاستقبال",options,record.reception?"yes":"no");
      const source=select("مصدر بيانات التقرير",[["yes","متاح"],["no","متوقف مؤقتًا"]],record.available?"yes":"no");
      const msg=node("p"); msg.setAttribute("role","alert");
      form.append(db.wrap,access.wrap,source.wrap,msg,submit("حفظ الربط"));
      form.addEventListener("submit",ev=>{
        ev.preventDefault();
        if (!form.reportValidity()) return;
        if (!api.updateDirectory(record.id,{database:db.input.value,reception:access.input.value==="yes",available:source.input.value==="yes"})) {
          msg.textContent="استخدم اسم قاعدة مميزًا لكل فرع، واترك للاستقبال فرعًا واحدًا على الأقل."; return;
        }
        code.textContent=db.input.value.trim();msg.textContent="تم حفظ ربط "+record.name+" وتسجيل التغيير.";
      });
      section.append(form);host.append(section);
    }
    if (api.can("ownerSummary",false)) host.append(link("ownerSummary","عرض مؤشرات الفروع"));
  }
  function totals(host,api) {
    const form=node("form",undefined,"center-card center-period"), from=field("من تاريخ","date",api.today), to=field("إلى تاريخ","date",api.today);
    const region=node("section");region.setAttribute("aria-live","polite");
    form.append(from.wrap,to.wrap,submit("عرض المؤشرات"));host.append(form,region);
    const draw=()=>{
      region.replaceChildren();
      if (!from.input.value || !to.input.value || from.input.value>to.input.value) return notice(region,"راجع بداية الفترة ونهايتها.");
      const rows=api.activitySummary(from.input.value,to.input.value);
      const available=rows.filter(r=>r.available);
      const metrics=[["arrivals","وصول وعودة"],["departures","انصراف وخروج"],["observations","متابعات مسجّلة"]];
      const money=new Intl.NumberFormat("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2});
      const format=(key,value)=>["receipt","payment"].includes(key)?money.format(value)+" ج.م.":value;
      if(available.some(row=>row.receipt!==null)) metrics.push(["receipt","إجمالي القبض"],["payment","إجمالي الصرف"]);
      region.append(node("h2","إجمالي الفترة"),node("p","الفروع المتاحة "+available.length+" من "+rows.length,"center-sub"));
      const cards=node("div",undefined,"center-metrics");
      for (const [key,title] of metrics) {
        const visible=available.filter(row=>row[key]!==null);
        const tile=node("div");tile.append(node("strong",visible.length?format(key,visible.reduce((sum,r)=>sum+r[key],0)):"—"),node("span",title));
        if(visible.length<available.length) tile.append(node("small","حسب الصلاحية"));
        cards.append(tile);
      }
      region.append(cards,node("h2","تفصيل الفروع"));
      for (const r of rows) {
        const card=node("section",undefined,"center-card");card.append(node("h3",r.name));
        if (r.available) lines(card,metrics.map(([k,label])=>[label,r[k]===null?"محجوب":format(k,r[k])]));
        else card.append(node("p","المصدر متوقف · لم يدخل في الإجمالي.","center-sub"));
        region.append(card);
      }
    };
    form.addEventListener("submit",ev=>{ev.preventDefault();if(form.reportValidity()) draw();});draw();
  }
  function observations(host,api,id,mode) {
    const people=api.children, child=people.find(p=>String(p.id)===id);
    if (id && !child) {notice(host,"ملف الطفل غير متاح في هذا الفرع.");return;}
    if (!child) {
      const search=field("ابحث باسم الطفل أو رقم الملف","search","");
      search.input.required=false;host.append(search.wrap);
      const results=node("div",undefined,"center-card center-directory");host.append(results);
      const draw=()=>{
        results.replaceChildren();
        const normalize=s=>s.normalize("NFKC").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/[\u064b-\u065f]/g,"").toLowerCase();
        const query=normalize(search.input.value.trim());
        for (const p of people.filter(p=>normalize(p.name+" "+p.id).includes(query))) {
          const a=link("observations/"+encodeURIComponent(p.id),undefined,"nav-row");
          a.append(node("strong",p.name),node("bdi",p.id));results.append(a);
        }
        if (!results.childElementCount) notice(results,"لم يظهر طفل مطابق.");
      };
      search.input.addEventListener("input",draw); draw();return;
    }
    host.append(link("observations","اختيار طفل آخر","nav-control nav-back"),node("h2",child.name));
    const base="observations/"+encodeURIComponent(child.id),behavior=mode==="behavior";
    const nav=node("nav",undefined,"center-tabs");nav.setAttribute("aria-label","نوع المتابعة");
    for (const [route,label,active] of [[base,"متابعة يومية",!behavior],[base+"/behavior","رصد سلوك",behavior]]) {
      const a=link(route,label);if(active) a.setAttribute("aria-current","page");nav.append(a);
    }
    host.append(nav);
    const form=node("form",undefined,"center-card"),types=api.catalog("observationTypes");
    const kind=select("نوع المتابعة",types.map(x=>[x,x]));
    const before=field("ماذا حدث قبل السلوك؟","note"),note=field(behavior?"السلوك الذي لاحظته":"ماذا لاحظت؟","note"),after=field("ماذا حدث بعده؟","note");
    if (!behavior && !types.length) notice(form,"أضف نوع متابعة من الإعدادات المركزية.");
    else {
      form.append(behavior?before.wrap:kind.wrap,note.wrap);
      if (behavior) form.append(after.wrap);
      form.append(submit("حفظ في سجل الطفل"));
    }
    host.append(form);
    const status=node("div"),history=node("div");host.append(status,history);
    const list=()=>{
      history.replaceChildren(node("h2","آخر المتابعات"));
      const records=api.events.filter(e=>e.childId===child.id && e.permission==="observations");
      for (const e of records) {
        const card=node("article",undefined,"center-card");card.append(node("h3",e.text),node("p",e.note,"center-note"),node("small",e.actor+" · "+e.date+" · "+e.time));
        history.append(card);
      }
      if (!records.length) notice(history,"أول متابعة تحفظها هتظهر هنا وفي سجل الطفل.");
    };
    form.addEventListener("submit",ev=>{
      ev.preventDefault();if (!form.reportValidity()) return;
      const fields=behavior?[before,note,after]:[note];
      if (fields.some(f=>!f.input.value.trim())) {status.replaceChildren();notice(status,"اكتب وصفًا لكل حقل.");return;}
      const label=behavior?"رصد سلوك":"متابعة · "+kind.input.value;
      const detail=behavior?["قبل السلوك · "+before.input.value.trim(),"السلوك · "+note.input.value.trim(),"بعد السلوك · "+after.input.value.trim()].join("\n"):note.input.value.trim();
      if (!api.addChildEvent(child.id,label,detail,"observations")) return;
      for (const f of fields) f.input.value="";
      status.replaceChildren();notice(status,"تم الحفظ في سجل "+child.name,true);list();
    });list();
    if (api.can("attendance",false)) host.append(link("child/"+encodeURIComponent(child.id),"فتح سجل الطفل"));
  }
  function render(route,host,api) {
    const [key,id,mode]=route.split("/");
    const page=node("section",undefined,"center-page");host.replaceChildren(page);
    if (!api.can(key,false)) {notice(page,"هذه الشاشة تحتاج إلى صلاحية.");return;}
    page.append(node("h1",titles[key]));
    if (key==="observations") observations(page,api,id,mode);
    else if (key==="branchRegistry") registry(page,api);
    else totals(page,api);
  }
  window.PalmCenter={routes:Object.keys(titles),render};
})();
