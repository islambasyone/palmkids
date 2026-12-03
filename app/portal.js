(() => {
  "use strict";
  const groups = [
    ["care","رعاية الأطفال",[["attendance","الحضور والانصراف"],["care","الإقامة والورديات"],["observations","المتابعة اليومية"]]],
    ["services","مالية الفرع",[["accounts/receipt","تسجيل سند قبض"],["accounting/journal","تسجيل قيد يومية"],["accounting/trial-balance","ميزان المراجعة"]]],
    ["people","فريق العمل",[["staff","ملفات الموظفين"],["staff/payroll","كشف الرواتب"],["devices","حركات البصمة"]]]
  ];
  function el(tag,text,cls) {
    const n=document.createElement(tag);
    if (text!=null) n.textContent=text;
    if (cls) n.className=cls;
    return n;
  }
  function nav(route,text,cls) {
    const a=el("a",text,cls); a.href="#"+route; return a;
  }
  function action(text,handler,cls) {
    const b=el("button",text,cls); b.type="button"; b.onclick=handler; return b;
  }
  function landing(host,api) {
    const hero=el("section",null,"portal-hero"), title=el("h1");
    const mark=api.icon("palm"); mark.classList.add("portal-palm");
    title.append("إدارة مراكز ",el("br"),el("em","رعاية الأطفال"));
    const start=nav("today","دخول لوحة اليوم","portal-enter"); start.append(api.icon("menu-next"));
    hero.append(mark,title,el("p","من وصول الطفل لحد تسليمه، تابع الرعاية والجلسات وحسابات الفرع من مكان واحد."),start);
    const panel=el("section",null,"portal-chooser"), tabs=el("div",null,"portal-tabs"), list=el("div",null,"portal-links");
    const caption=el("h2","محتاج تفتح إيه؟"); panel.append(caption,tabs,list);
    const available=groups.map(([icon,name,entries])=>[icon,name,entries.filter(([key])=>api.can(key))]).filter(([, ,entries])=>entries.length);
    const accessibleTabs=[];
    function choose(i) {
      accessibleTabs.forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
      list.replaceChildren();
      const [glyph,,entries]=available[i];
      for (const [key,label] of entries) {
        const a=nav(key,null,"portal-row"); a.append(api.icon(glyph),el("span",label),api.icon("menu-next")); list.append(a);
      }
    }
    tabs.setAttribute("role","group"); tabs.setAttribute("aria-label","اختيار القسم");
    available.forEach(([,name],i)=>{const b=action(name,()=>choose(i)); accessibleTabs.push(b); tabs.append(b);});
    if (available.length) choose(0); else panel.hidden=true;
    const foot=el("details",null,"portal-foot"); foot.append(el("summary","إضافة بالم كيدز لشاشة الهاتف"),el("p","في Safari افتح المشاركة ثم «إضافة إلى الشاشة الرئيسية». في Chrome افتح قائمة المتصفح ثم «إضافة إلى الشاشة الرئيسية» إذا كان الخيار متاحًا."));
    host.append(hero,panel,foot,el("p","نسخة تجربة ببيانات توضيحية","portal-demo"));
  }
  function personnel(view,host,api) {
    const leave=view==="personnel/leaves";
    const title=leave?"تقرير أرصدة الإجازات":"تقرير السلف والخصومات";
    const grant=leave?"staffReview":"staffPayroll";
    if ((!leave && view!=="personnel/advances") || !api.can("staff") || !api.can(grant)) {
      host.append(el("h1","هذه الشاشة تحتاج إلى صلاحية")); return;
    }
    const form=el("form",null,"personnel-filters"), period=el("input"), search=el("input");
    const wrap=(title,input)=>{const label=el("label",title); label.append(input); return label;};
    period.type=leave?"number":"month"; period.required=true;
    if (leave) {period.min="1900"; period.max="9999";}
    period.value=api.today.slice(0,leave?4:7);
    search.type="search"; search.placeholder="اسم الموظف أو كوده";
    const submit=el("button","عرض التقرير","btn primary"); submit.type="submit";
    form.append(wrap(leave?"السنة":"الشهر",period),wrap("بحث الموظفين",search),submit);
    const result=el("div",null,"personnel-result"); result.setAttribute("aria-live","polite");
    host.append(el("h1",title),el("p",api.branch,"muted"),form,result);
    const money=n=>new Intl.NumberFormat("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100)+" ج.م";
    function show() {
      result.replaceChildren();
      if (!form.reportValidity() || !api.can(grant)) return;
      const members=window.PalmTeam.visibleEmployees(api).filter(m=>(m.name+" "+m.id).toLowerCase().includes(search.value.trim().toLowerCase()));
      const summary=el("p",null,"personnel-total"); let count=0,total=0;
      for (const member of members) {
        const data=window.PalmEmployees.record(member);
        const rows=leave?data.balances.filter(b=>String(b.year)===period.value):data.movements.filter(m=>["deduction","advance"].includes(m.kind) && m.date.slice(0,7)===period.value);
        for (const row of rows) {
          count++;
          const a=nav("staff/"+member.id+"/"+(leave?"leave":"payroll/"+period.value),null,"portal-row personnel-row"), body=el("div");
          body.append(el("strong",member.name),el("small",leave?row.type:(row.kind==="advance"?"سلفة":"خصم")+" · "+row.date));
          const n=leave ? row.entitlement+row.carried-data.leaves.filter(l=>l.type===row.type && l.state==="approved").reduce((v,l)=>v+window.PalmEmployees.requestedDays(l,period.value),0) : row.amount;
          total+=n; a.append(body,el("bdi",leave?n+" يوم":money(n)),api.icon("menu-next")); result.append(a);
        }
      }
      if (count) {summary.textContent=leave?"إجمالي الرصيد المعروض · "+total+" يوم":"مجموع حركات الفترة · "+money(total); result.prepend(summary);}
      else result.append(el("p",leave?"لا توجد أرصدة مسجلة للموظفين في هذه السنة.":"لا توجد حركات سلف أو خصومات مطابقة في هذا الشهر.","view-empty"));
    }
    form.onsubmit=e=>{e.preventDefault();show();}; show();
  }
  function periods(api) {return api.session("accounting-periods-v1",{items:[]}).items;}
  function renderPeriods(host,api) {
    const branch=api.branchKey,profile=api.profile;
    const allowed=()=>api.branchKey===branch && api.profile===profile && api.can("periods");
    const list=el("div",null,"period-list"), form=el("form",null,"personnel-filters");
    const status=el("p",null,"muted"); status.setAttribute("role","status");
    const input=(caption,type,value)=>{
      const label=el("label",caption),field=el("input"); field.type=type;field.value=value;field.required=true;
      label.append(field);form.append(label);return field;
    };
    const name=input("اسم الفترة","text","");name.maxLength=80;
    const first=input("من تاريخ","date",api.today.slice(0,7)+"-01"),last=input("إلى تاريخ","date",api.today);
    const save=el("button","إضافة الفترة","btn primary");save.type="submit";form.append(save);
    function paint() {
      list.replaceChildren();
      for (const row of [...periods(api)].sort((a,b)=>b.from.localeCompare(a.from))) {
        const box=el("section",null,"period-item"), head=el("header"),toggle=action(row.closed?"إعادة فتح":"إقفال الفترة",()=>{
          if (!allowed()) return;
          const dialog=el("dialog"), inner=el("form",null,"sheet"), title=el("h2",row.closed?"إعادة فتح "+row.name:"إقفال "+row.name);
          const field=el("label","سبب التغيير"),note=el("input");note.required=true;note.maxLength=140;field.append(note);
          const confirm=el("button",row.closed?"تأكيد إعادة الفتح":"تأكيد الإقفال","btn primary");confirm.type="submit";
          const preview=el("div",null,"period-preview"), account=el("select"), feedback=el("p");
          feedback.setAttribute("role","status");
          inner.append(title,el("p",row.from+" — "+row.to));
          if (!row.closed) {
            const act=el("label","ترحيل نتيجة النشاط إلى");
            for (const item of window.PalmAccounting.closingAccounts(api)) account.add(new Option(item.code+" · "+item.name,item.id));
            act.append(account);inner.append(act,preview);
            const money=value=>new Intl.NumberFormat("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}).format(value/100);
            function showPreview() {
              preview.replaceChildren();
              const report=window.PalmAccounting.closingPreview(api,{from:row.from,to:row.to,retainedAccount:account.value});
              confirm.disabled=Boolean(report.error);
              if (report.error) {preview.textContent=report.error;return;}
              if (!report.lines.length) {preview.textContent="لا توجد حركة إيراد أو مصروف تحتاج إلى قيد إقفال.";return;}
              const details=el("details"),summary=el("summary","بنود قيد الإقفال · "+report.lines.length);
              details.append(summary);
              for (const l of report.lines) details.append(el("p",l.accountName+" · "+(l.debit?"مدين "+money(l.debit):"دائن "+money(l.credit))));
              preview.append(el("strong","نتيجة النشاط · "+money(report.net)+" ج.م"),details);
            }
            account.onchange=showPreview;showPreview();
          } else if (row.closingNumber) inner.append(el("p","عند إعادة الفتح يُلغى قيد الإقفال "+row.closingNumber+" ويُحفظ في سجل الرقابة."));
          inner.append(field,feedback,confirm,action("رجوع",()=>dialog.close(),"btn"));dialog.append(inner);box.append(dialog);
          dialog.setAttribute("aria-label",title.textContent);dialog.addEventListener("close",()=>dialog.remove(),{once:true});
          inner.onsubmit=e=>{
            e.preventDefault();if (!allowed() || !note.value.trim()) return;
            const before=row.closed, reason=note.value.trim();
            const result=before
              ? (row.closingId ? window.PalmAccounting.reverseClosing(api,row.closingId,reason) : {})
              : window.PalmAccounting.closePeriod(api,{from:row.from,to:row.to,retainedAccount:account.value,requestId:row.from+"/"+row.to,reason});
            if (result.error) {feedback.textContent=result.error;return;}
            row.closingId=result.id && !before ? result.id : null;row.closingNumber=row.closingId?result.number:"";
            row.closed=!before;row.actor=api.employee;row.reason=reason;
            api.log(row.closed?"إقفال فترة":"إعادة فتح فترة",row.name,before,{closed:row.closed,reason:row.reason},"periodManage");
            dialog.close();paint();status.textContent=row.closed?"أُقفلت الفترة.":"أُعيد فتح الفترة.";
          }; dialog.showModal();
        },"btn");
        head.append(el("strong",row.name),el("span",row.closed?"مقفلة":"مفتوحة","period-state"));
        box.append(head,el("bdi",row.from+" — "+row.to));
        if (row.reason) box.append(el("small",row.actor+" · "+row.reason));
        if (row.closingId) box.append(nav("accounting/entries/"+encodeURIComponent(row.closingId),"عرض قيد الإقفال "+row.closingNumber,"period-entry"));
        box.append(toggle);list.append(box);
      }
      if (!list.childElementCount) list.append(el("p","لم تُعرّف فترات لهذا الفرع بعد.","view-empty"));
    }
    form.onsubmit=e=>{
      e.preventDefault();if (!allowed() || !name.value.trim()) return;
      if (last.value<first.value) {status.textContent="تاريخ النهاية يسبق البداية.";return;}
      if (periods(api).some(r=>r.from<=last.value && r.to>=first.value)) {status.textContent="يوجد تداخل مع فترة مسجلة.";return;}
      const row={name:name.value.trim(),from:first.value,to:last.value,closed:false,actor:api.employee};
      periods(api).push(row);api.log("تعريف فترة محاسبية",row.name,"",row,"periodManage");name.value="";
      paint();status.textContent="أُضيفت الفترة مفتوحة.";
    };
    host.append(el("h1","الفترات المحاسبية"),el("p","إقفال الفترة يمنع تسجيل السندات والقيود وتعديلها خلالها.","muted"),form,status,list);paint();
  }
  window.PalmPeriods={isClosed:(api,date)=>periods(api).some(row=>row.closed && row.from<=date && date<=row.to)};
  window.PalmPortalIndex={routes:["index","personnel","periods"],render(route,host,api){
    if (route==="index") landing(host,api); else if (route==="periods") renderPeriods(host,api); else personnel(route,host,api);
  }};
})();
