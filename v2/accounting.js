(() => {
  'use strict';

  const titles={chart:'دليل الحسابات',journal:'قيد يومية',opening:'قيد افتتاحي',entries:'دفتر القيود',
    'general-ledger':'كشف حساب الأستاذ','trial-balance':'ميزان المراجعة','balance-sheet':'المركز المالي','income-statement':'قائمة الدخل',
    'cash-movement':'حركة الخزائن',collections:'تحليل التحصيلات','weekly-collections':'التحصيل الأسبوعي','party-balances':'أرصدة الأطراف','treasury-search':'بحث سندات الخزينة'};
  const kinds={asset:'الأصول',liability:'الالتزامات',equity:'حقوق الملكية',revenue:'الإيرادات',expense:'المصروفات'};
  const documentNames={journal:'قيد يومية',opening:'قيد افتتاحي',closing:'قيد إقفال',receipt:'سند قبض',payment:'سند صرف',subscription:'استحقاق اشتراك'};
  const DOC_TYPE={receipt:32,payment:33,journal:34,opening:35,closing:36,subscription:37};
  const docType=type=>DOC_TYPE[type]||'';
  const chartRows=[
    ['assets','1','الأصول','asset'],['liabilities','2','الالتزامات','liability'],['equity','3','حقوق الملكية','equity'],['revenues','4','الإيرادات','revenue'],['expenses','5','المصروفات','expense'],
    ['boxes','11','النقدية بالخزائن','asset','assets'],['families','12','حسابات أسر الأطفال','asset','assets'],['parties','21','حسابات جهات التعامل','liability','liabilities'],
    ['capital','31','رأس المال والتمويل','equity','equity',true],['earned','41','إيراد اشتراكات الأطفال','revenue','revenues',true],['deferred','22','إيراد اشتراكات مؤجل','liability','liabilities',true],
    ['receipts','42','إيرادات الخدمات الأخرى','revenue','revenues'],['outgoings','51','مصروفات تشغيل المركز','expense','expenses']];
  const money=new Intl.NumberFormat('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}),fmt=n=>money.format(n/100);
  const western=v=>String(v??'').trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));
  const positive=v=>/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(western(v));
  const cents=v=>Math.round(Number(v)*100);
  const validDate=(v,last)=>/^\d{4}-\d{2}-\d{2}$/.test(v) && v<=last && Number.isFinite(Date.parse(v+'T12:00:00Z')) && new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
  const debitSide=t=>t==='asset'||t==='expense';
  const allowed=(api,key)=>api.can('accounts',false) && (!key || api.can(key,false));
  const ordered=(a,b)=>a.date.localeCompare(b.date) || (a.type==='opening'?-1:b.type==='opening'?1:a.id.localeCompare(b.id,'en',{numeric:true}));
  const line=(account,debit,credit,memo='')=>({account,debit,credit,memo});
  function model(data) {
    const store=data.accounting ??= {chart:chartRows.map(([id,code,name,type,parent='',postable=false])=>({id,code,name,type,parent,postable,active:true,system:true})),
      entries:[],next:1,seq:{journal:0,opening:0},recognition:'earned'};
    if(!store.chart.some(a=>a.id==='retained'))store.chart.push({id:'retained',code:store.chart.some(a=>a.code==='32')?childCode(store.chart,'equity'):'32',name:'فائض أو عجز النشاط المرحّل',type:'equity',parent:'equity',postable:true,active:true,system:true});
    return store;
  }
  const revenueAccount=data=>model(data).recognition;
  function dateIssue(data,date) {
    const opening=data.accounting?.entries.find(r=>r.type==='opening' && r.status!=='void');
    return opening && date<opening.date?'تاريخ الحركة يسبق القيد الافتتاحي للفرع.':'';
  }
  function childCode(chart,parent) {
    const part=chart.find(a=>a.id===parent);
    let n=1;while(chart.some(a=>a.code===part.code+'.'+n))n++;
    return part.code+'.'+n;
  }
  function books(data,api) {
    const f=window.PalmFinance.prepare(data,api),store=model(data),chart=store.chart,index=new Map(chart.map(a=>[a.id,a]));
    const codes=new Set(chart.map(a=>a.code)),nextCodes=new Map(),childrenById=new Map(api.children.map(c=>[String(c.id),c.name]));
    function source(id,name,parent,kind,key) {
      if(index.has(id))return index.get(id);
      const group=index.get(parent);let n=nextCodes.get(parent)||1;
      while(codes.has(group.code+'.'+n))n++;
      const code=group.code+'.'+n;codes.add(code);nextCodes.set(parent,n+1);
      const account={id,code,name,type:group.type,parent,postable:true,active:true,system:true,source:kind,sourceKey:String(key)};
      chart.push(account);index.set(id,account);return account;
    }
    const box=(id,name)=>source('box:'+id,name,'boxes','box',id).id;
    const child=(id,name)=>source('child:'+id,name,'families','child',id).id;
    function counter(id,name) {
      if(id.startsWith('child:'))return child(id.slice(6),name);
      return source('party:'+id,name,id==='g1'?'outgoings':id==='g2'?'receipts':'parties','party',id).id;
    }
    f.boxes.forEach(v=>box(v.id,v.name));
    api.children.forEach(c=>child(c.id,c.name));
    f.accounts.forEach(v=>counter(v.id,v.name));
    const entries=store.entries.filter(r=>r.status==='posted').slice();
    for(const p of data.subscriptions) {
      const amount=cents(p.total);if(amount<=0 || !Number.isSafeInteger(amount))continue;
      const account=child(p.child,childrenById.get(String(p.child)) || 'أسرة '+p.child);
      entries.push({id:'sub:'+p.id,number:p.id,typeCode:docType('subscription'),type:'subscription',date:p.date,memo:p.plan+' · '+p.service,employee:p.employee || '',
        sourceId:p.id,lines:[line(account,amount,0),line(p.revenueAccount || 'earned',0,amount)]});
    }
    for(const v of data.cash) {
      if(v.status==='void')continue;
      const receipt=v.flow==='receipt',amount=cents(v.amount),account=box(v.box,v.boxName);
      const lines=[line(account,receipt?amount:0,receipt?0:amount),...v.lines.map(l=>line(counter(l.account,l.accountName),receipt?0:l.cents,receipt?l.cents:0,l.note))];
      entries.push({id:'cash:'+v.id,number:String(v.no),typeCode:docType(v.flow),type:v.flow,date:v.date,memo:v.label || v.notes,employee:v.actor,sourceId:v.id,lines});
    }
    entries.sort(ordered);
    return {store,chart,index,entries};
  }
  function el(tag,content,cls) {
    const e=document.createElement(tag);if(content!=null)e.textContent=western(content);if(cls)e.className=cls;return e;
  }
  function btn(label,click,primary=false) {
    const b=el('button',label,primary?'op-primary':'op-secondary');b.type='button';b.addEventListener('click',click);return b;
  }
  function field(host,name,label,options={}) {
    const wrap=el('label',null,'op-field'),ctrl=el(options.choices?'select':'input');
    if(options.choices)for(const [key,caption] of options.choices){const o=el('option',caption);o.value=key;ctrl.append(o);}
    else ctrl.type=options.type || 'text';
    ctrl.name=name;if(options.value!=null)ctrl.value=options.value;if(options.required)ctrl.required=true;
    if(options.max)ctrl.max=options.max;if(options.length)ctrl.maxLength=options.length;
    wrap.append(el('span',label),ctrl);host.append(wrap);return ctrl;
  }
  function section(host,title) {const s=el('section',null,'op-section ac-section');if(title)s.append(el('h2',title));host.append(s);return s;}
  function notice(host) {const p=el('p',null,'ac-status');p.setAttribute('role','status');host.append(p);return v=>{p.textContent=v;};}
  function rowList(host,items) {const dl=el('dl',null,'ac-totals');for(const [key,value] of items){const group=el('div');group.append(el('dt',key),el('dd',value));dl.append(group);}host.append(dl);return dl;}
  function goLink(ctx,label,path) {
    const a=el('a',label,'op-link');a.href='#accounting/'+path;a.addEventListener('click',e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();ctx.api.go('accounting/'+path);}});return a;
  }
  function csvCell(v) {
    const text=String(v==null?'':v).replace(/\s+/g,' ').trim();
    return /[",\n;]/.test(text) ? '"'+text.replace(/"/g,'""')+'"' : text;
  }
  function exportSheet(file,header,columns,rows,metrics) {
    const lines=[];
    for(const h of header) lines.push([csvCell(h)].join(','));
    if(metrics&&metrics.length) { lines.push(''); for(const [k,v] of metrics) lines.push([csvCell(k),csvCell(v)].join(',')); lines.push(''); }
    lines.push(columns.map(csvCell).join(','));
    for(const row of rows) lines.push(row.map(csvCell).join(','));
    const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob); link.download=file;
    document.body.append(link); link.click(); setTimeout(()=>{URL.revokeObjectURL(link.href);link.remove();},1000);
  }
  function table(host,columns,records,caption) {
    const bed=el('div',null,'ac-table-wrap'),t=el('table',null,'ac-table');t.append(el('caption',caption));bed.append(t);host.append(bed);
    const head=t.createTHead().insertRow();columns.forEach(c=>{const th=el('th',c);th.scope='col';head.append(th);});
    const body=t.createTBody();
    for(const rec of records) {const tr=body.insertRow();rec.forEach((v,i)=>{const td=tr.insertCell();td.dataset.label=columns[i];if(v?.nodeType)td.append(v);else td.textContent=western(v);});}
    if(!records.length)host.append(el('p','لا توجد حركات تطابق الاختيارات.','op-empty'));
    return t;
  }
  const accountOptions=ctx=>ctx.chart.filter(a=>a.postable&&a.active).sort((a,b)=>a.code.localeCompare(b.code,'en',{numeric:true})).map(a=>[a.id,a.code+' · '+a.name]);
  function entryAccess(ctx,type){return allowed(ctx.api,type==='opening'?'openingPost':'journalPost');}
  function checkContext(ctx,key){return ctx.host.isConnected && ctx.branch===ctx.api.branch && allowed(ctx.api,key);}
  function docMeta(type,id,number){return {document:{type,id:String(id),number}};}
  function toolsBar(ctx,host,doc,printable) {
    const {api}=ctx,tools=window.PalmDocumentTools,group=el('div',null,'ac-actions ac-output');
    const permission=doc.permission;
    if(!allowed(api,permission))return;
    const metadata={document:{...doc,branch:api.branch},branchKey:api.branchKey,permission};
    const print=thermal=>{
      if(!checkContext(ctx,'voucherPrint') || !allowed(api,permission))return;
      printable.classList.toggle('ac-thermal',thermal);api.log('طباعة مستند محاسبي',doc.label,'',thermal?'80 mm':'A4',permission,docMeta(doc.type,doc.id,doc.number));window.print();
    };
    metadata.onOfficial=()=>print(false);metadata.onThermal=()=>print(true);
    if(allowed(api,'voucherPrint'))group.append(btn('طباعة',metadata.onOfficial));
    if(tools && allowed(api,'voucherPrint'))group.append(btn('مشاركة',()=>tools.open('share',api,{...metadata,permission:'voucherPrint'})));
    if(tools && allowed(api,'audit'))group.append(btn('رقابة المستند',()=>tools.open('audit',api,metadata)));
    if(group.children.length)host.append(group);
  }
  function initHome(ctx) {
    const groups=[['التعريف والقيود',['chart','journal','opening','entries']],['القوائم المالية',['trial-balance','income-statement','balance-sheet']],['الكشوف والتحصيلات',['general-ledger','party-balances','cash-movement','collections','weekly-collections','treasury-search']]];
    for(const [name,slugs] of groups){const links=slugs.filter(s=>canRoute(ctx.api,s));if(!links.length)continue;const sectionEl=section(ctx.host,name),list=el('div',null,'ac-menu');sectionEl.append(list);for(const slug of links)list.append(goLink(ctx,titles[slug],slug));}
    if(allowed(ctx.api,'periodManage'))ctx.host.append(btn('الفترات المحاسبية',()=>ctx.api.go('periods')));
  }
  const journalTypes=['journal','opening'];
  const reportSlugs=Object.keys(titles).filter(k=>!['chart','journal','opening','entries'].includes(k));
  function canRoute(api,slug) {
    if(!slug)return allowed(api,'financeReports')||['chartManage','journalPost','openingPost','periodManage'].some(k=>allowed(api,k));
    if(slug==='chart')return allowed(api,'chartManage')||allowed(api,'financeReports')||allowed(api,'journalPost')||allowed(api,'openingPost');
    if(journalTypes.includes(slug))return allowed(api,slug==='journal'?'journalPost':'openingPost');
    if(slug==='entries')return allowed(api,'financeReports')||allowed(api,'periodManage')||journalTypes.some(t=>canRoute(api,t));
    return reportSlugs.includes(slug)&&allowed(api,'financeReports');
  }
  function chartScreen(ctx) {
    const {api,store,chart,host}=ctx,box=section(host,'الحسابات'),tools=el('div',null,'ac-fields'),edit=el('div'),list=el('div');box.append(tools);
    const search=field(tools,'search','اسم الحساب أو كوده'),kind=field(tools,'kind','تصنيف الحساب',{choices:[['','كل التصنيفات'],...Object.entries(kinds)]});
    if(allowed(api,'chartManage'))box.append(btn('إضافة حساب',()=>editor(null),true));
    box.append(edit,list);
    function draw() {
      list.replaceChildren();const filtered=chart.filter(a=>(!kind.value||kind.value===a.type)&&(!search.value||[a.code,a.name].some(x=>x.includes(western(search.value))))).sort((a,b)=>a.code.localeCompare(b.code,'en',{numeric:true}));
      const rows=filtered.map(a=>{const actions=el('div',null,'ac-links');if(a.postable&&allowed(api,'financeReports'))actions.append(goLink(ctx,'كشف الحساب','general-ledger/'+encodeURIComponent(a.id)));if(allowed(api,'chartManage'))actions.append(btn('تعديل '+a.code,()=>editor(a)));return [a.code,a.name,ctx.index.get(a.parent)?.name||'—',a.postable?'حساب حركة':'حساب رئيسي',a.active?'نشط':'موقوف',actions];});
      table(list,['الكود','اسم الحساب','الحساب الأعلى','التسجيل','الحالة','إجراءات'],rows,'دليل حسابات '+api.branch);
    }
    function editor(old) {
      if(!checkContext(ctx,'chartManage'))return;
      edit.replaceChildren();const form=el('form',null,'ac-form');edit.append(form);form.append(el('h3',old?'تعديل '+old.name:'حساب جديد'));
      const history=old&&(ctx.entries.some(e=>e.lines.some(l=>l.account===old.id))||store.entries.some(e=>e.lines.some(l=>l.account===old.id))||old.source==='party'&&ctx.data.cash.some(v=>v.lines.some(l=>l.account===old.sourceKey)));
      const used=old && (old.system&&old.source!=='party' || chart.some(a=>a.parent===old.id) || history);
      const choices=chart.filter(a=>!a.postable&&a.active&&a.id!==old?.id).map(a=>[a.id,a.code+' · '+a.name]);
      if(old && !old.parent)choices.unshift(['','حساب رئيسي']);
      const parent=field(form,'parent','الحساب الأعلى',{choices,value:old?.parent??choices[0]?.[0]}),code=field(form,'code','كود الحساب',{value:old?.code||childCode(chart,parent.value),length:30,required:true});
      const name=field(form,'name','اسم الحساب',{value:old?.name,length:100,required:true}),mode=field(form,'mode','نوع التسجيل',{choices:[['leaf','حساب حركة'],['group','حساب رئيسي']],value:old&&!old.postable?'group':'leaf'});
      const active=field(form,'active','حالة الحساب',{choices:[['yes','نشط'],['no','موقوف']],value:old&&!old.active?'no':'yes'});
      parent.disabled=Boolean(used);mode.disabled=Boolean(used||old?.source);active.disabled=Boolean(old?.system||chart.some(a=>a.parent===old?.id&&a.active));
      parent.addEventListener('change',()=>{if(parent.value)code.value=childCode(chart,parent.value);});
      const msg=notice(form),save=btn('حفظ الحساب',()=>{} ,true);save.type='submit';form.append(save,btn('إغلاق',()=>edit.replaceChildren()));
      form.addEventListener('submit',evt=>{evt.preventDefault();if(!checkContext(ctx,'chartManage'))return;
        const p=ctx.index.get(parent.value),num=western(code.value),caption=western(name.value);
        if(!caption||!/^(\d+\.)*\d+$/.test(num)||num.length>30||chart.some(a=>a!==old&&a.code===num))return msg('أدخل اسمًا وكودًا رقميًا فريدًا.');
        if(!used&&(!p||p.postable||!p.active))return msg('اختر حسابًا رئيسيًا نشطًا.');
        if(!used){let higher=p;while(higher){if(old&&higher.id===old.id)return msg('لا يمكن جعل الحساب تابعًا لأحد فروعه.');higher=ctx.index.get(higher.parent);}}
        if(old && !active.disabled && active.value==='no'&&(history||store.recognition===old.id))return msg('الحساب مستخدم في حركة أو في سياسة الإيراد. أبقه نشطًا.');
        const before=old?structuredClone(old):'',row=old||{id:'a'+store.next++,system:false};
        Object.assign(row,{code:num,name:caption,type:used?old.type:p.type,parent:used?old.parent:parent.value,postable:mode.disabled?old.postable:mode.value==='leaf',active:active.disabled?old.active:active.value==='yes'});
        if(!old){chart.push(row);ctx.index.set(row.id,row);}api.log(old?'تعديل حساب':'إضافة حساب',row.name,before,structuredClone(row),'chartManage');edit.replaceChildren();draw();
      });
      name.focus();
    }
    search.addEventListener('input',draw);kind.addEventListener('change',draw);draw();
    if(allowed(api,'chartManage')) {
      const setup=section(host,'سياسة تسجيل الاشتراكات والتحصيل'),f=el('form',null,'ac-form');setup.append(f);
      const rev=field(f,'recognition','الحساب المقابل للاشتراكات الجديدة',{choices:chart.filter(a=>a.postable&&a.active&&['revenue','liability'].includes(a.type)).map(a=>[a.id,a.code+' · '+a.name]),value:store.recognition});
      const week=field(f,'weekStart','أول يوم لأسبوع التحصيل',{choices:['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'].map((s,i)=>[i,s]),value:store.weekStart??6});
      const msg=notice(f),save=btn('حفظ السياسة',()=>{},true);save.type='submit';f.append(save);f.addEventListener('submit',e=>{e.preventDefault();if(!checkContext(ctx,'chartManage'))return;
        const a=ctx.index.get(rev.value);if(!a?.active||!a.postable||!['revenue','liability'].includes(a.type))return msg('اختر حساب إيراد أو التزام نشطًا.');
        const before={recognition:store.recognition,weekStart:store.weekStart??6};store.recognition=a.id;store.weekStart=Number(week.value);api.log('تعديل سياسة المحاسبة',api.branch,before,{recognition:a.id,weekStart:store.weekStart},'chartManage');msg('حُفظت سياسة الفرع. تحتفظ الاشتراكات القائمة بحساباتها الأصلية.');
      });
    }
  }
  function otherCash(data,box,date) {
    return (data.accounting?.entries||[]).filter(e=>e.status==='posted'&&(!date||e.date<=date)).reduce((sum,e)=>sum+e.lines.filter(l=>l.account==='box:'+box).reduce((s,l)=>s+l.debit-l.credit,0),0);
  }
  const sums=lines=>lines.reduce((v,l)=>[v[0]+l.debit,v[1]+l.credit],[0,0]);
  const nameOf=(ctx,id)=>{const a=ctx.index.get(id);return a?a.code+' · '+a.name:id;};
  const newNo=(store,type)=> String(store.seq[type]+1);
  function commitEntry(ctx,input) {
    const {api,data,store}=ctx,type=input.type,grant=type==='opening'?'openingPost':'journalPost';
    if(!journalTypes.includes(type)||!checkContext(ctx,grant))return {error:'لا تتوفر صلاحية القيد في هذا الفرع.'};
    const old=input.id?store.entries.find(e=>e.id===input.id):null;
    if(input.id&&(!old||old.type!==type||old.status==='void'||old.revision!==input.revision))return {error:'تغيّر القيد. افتحه مجددًا.'};
    const existing=store.entries.find(e=>input.requestId&&e.requestId===input.requestId);if(!input.id&&existing)return {row:existing};
    const date=western(input.date),memo=western(input.memo);if(!validDate(date,api.today)||!memo||memo.length>300)return {error:'أدخل تاريخًا صحيحًا وبيانًا من 1 إلى 300 حرف.'};
    if(window.PalmPeriods?.isClosed(api,date)||old&&window.PalmPeriods?.isClosed(api,old.date))return {error:'الفترة المحاسبية مقفلة.'};
    const current=books(data,api);
    if(type==='opening') {
      if(store.entries.some(e=>e!==old&&e.status==='posted'&&e.type==='opening'))return {error:'يوجد قيد افتتاحي نشط لهذا الفرع. افتحه من دفتر القيود.'};
      const first=current.entries.find(e=>e.type!=='opening');if(first&&date>first.date)return {error:'اختر تاريخًا في أو قبل أول حركة للفرع ('+first.date+').'};
    } else if(dateIssue(data,date))return {error:dateIssue(data,date)};
    if(!Array.isArray(input.lines)||new Set(input.lines.map(l=>l.account)).size<2)return {error:'أضف سطرين لحسابين مختلفين على الأقل.'};
    const clean=[];
    for(const l of input.lines) {
      const a=current.index.get(l.account);
      if(!a?.active||!a.postable||(type==='opening'&&['revenue','expense'].includes(a.type)))return {error:'اختر حساب حركة نشطًا ومناسبًا لنوع القيد.'};
      if(![l.debit,l.credit].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=99999999999)||((l.debit>0)===(l.credit>0))||western(l.memo).length>200)return {error:'يحتاج كل سطر إلى مبلغ موجب في طرف واحد وبيان حتى 200 حرف.'};
      clean.push({...line(l.account,l.debit,l.credit,western(l.memo)),accountName:a.name,accountCode:a.code});
    }
    const [dr,cr]=sums(clean);if(dr!==cr||!Number.isSafeInteger(dr)||dr<=0)return {error:'يجب أن يتساوى إجمالي المدين والدائن قبل الحفظ.'};
    const before=old?structuredClone(old):'',row={id:old?.id||'j'+store.next++,number:old?.number||newNo(store,type),typeCode:docType(type),date,type,memo,lines:clean,employee:old?.employee||api.employee,updatedBy:api.employee,revision:(old?.revision||0)+1,status:'posted',requestId:old?.requestId||input.requestId};
    if(old)store.entries.splice(store.entries.indexOf(old),1,row);else{store.seq[type]++;store.entries.push(row);}
    api.log(old?'تعديل قيد':'تسجيل قيد',documentNames[type]+' '+row.number,before,structuredClone(row),grant,docMeta(type,row.id,row.number));return {row};
  }
  function cancelEntry(ctx,entry,reason) {
    const grant=entry.type==='opening'?'openingPost':'journalPost',old=ctx.store.entries.find(r=>r.id===entry.id);
    if(!checkContext(ctx,grant)||!old||old.revision!==entry.revision||old.status==='void')return 'تغير القيد أو الصلاحية.';
    if(window.PalmPeriods?.isClosed(ctx.api,old.date))return 'الفترة المحاسبية مقفلة.';
    const why=western(reason);if(!why||why.length>200)return 'أدخل سببًا للإلغاء حتى 200 حرف.';
    const before=structuredClone(old);Object.assign(old,{status:'void',revision:old.revision+1,voidReason:why,updatedBy:ctx.api.employee});ctx.api.log('إلغاء قيد',old.number,before,structuredClone(old),grant,docMeta(old.type,old.id,old.number));return '';
  }
  function entryForm(ctx,type,id) {
    const {store,api,host}=ctx,old=id&&store.entries.find(e=>e.id===id&&e.type===type&&e.status==='posted');
    if(id&&!old){host.append(el('p','لم يُعثر على قيد نشط في هذا الفرع.'));return;}
    const revision=old?.revision,draft=old?structuredClone(old.lines):[],journal=section(host,null),header=el('div',null,'ac-journal-head');
    const requestId=globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random(),nr=old?.number||newNo(store,type);
    header.append(el('strong',nr),goLink(ctx,'بحث في القيود','entries'));journal.append(header);
    const siblings=store.entries.filter(e=>e.type===type&&e.status==='posted').sort(ordered),index=siblings.indexOf(old),nav=el('nav',null,'ac-nav');nav.setAttribute('aria-label','تنقّل بين القيود');
    for(const [caption,i] of [['الأول',0],['السابق',index<0?siblings.length-1:index-1],['التالي',index+1],['الأخير',siblings.length-1]]) {const b=btn(caption,()=>api.go('accounting/'+type+'/'+siblings[i].id));b.disabled=!siblings[i]||siblings[i]===old;nav.append(b);}
    journal.append(nav);
    const form=el('form',null,'ac-form');form.noValidate=true;journal.append(form);
    const badge=el('output',null,'ac-balance'),words=el('p',null,'ac-words');badge.setAttribute('aria-live','polite');const totals=el('div');form.append(totals,badge,words);
    const head=el('div',null,'ac-fields');form.append(head);
    const date=field(head,'date','تاريخ القيد',{type:'date',value:old?.date||api.today,max:api.today,required:true}),memo=field(head,'memo','بيان القيد',{value:old?.memo,length:300,required:true});
    const add=el('fieldset',null,'ac-line');add.append(el('legend','بند القيد'));form.append(add);
    const eligible=accountOptions(ctx).filter(([k])=>type!=='opening'||!['revenue','expense'].includes(ctx.index.get(k).type));
    const account=field(add,'account','الحساب',{choices:[['','اختر الحساب'],...eligible]}),debit=field(add,'debit','مدين'),credit=field(add,'credit','دائن'),desc=field(add,'lineMemo','بيان البند',{length:200});debit.inputMode=credit.inputMode='decimal';
    if(allowed(api,'financeReports')){const brief=el('output',null,'ac-summary');brief.setAttribute('aria-live','polite');add.append(btn('ملخص الحساب',()=>{const a=ctx.index.get(account.value);if(!a){brief.textContent='اختر حسابًا أولًا.';return;}const totals=turnover({...ctx,...books(ctx.data,api)},'0001-01-01',date.value||api.today).find(r=>r.a.id===a.id);brief.textContent=a.name+' · '+directional(totals?.end||0);}),brief);}
    const grant=type==='opening'?'openingPost':'journalPost',msg=notice(form),lineList=el('div'),view=el('div',null,'ac-actions');let editing=-1,cards=true;
    const addButton=btn('إضافة البند',()=>{if(!checkContext(ctx,grant))return;const dr=western(debit.value)||'0',cr=western(credit.value)||'0';if(!account.value||!positive(dr)||!positive(cr)||(cents(dr)>0)===(cents(cr)>0)||Math.max(cents(dr),cents(cr))>99999999999)return msg('اختر حسابًا ومبلغًا موجبًا في طرف واحد بدقة منزلتين.');
      const l=line(account.value,cents(dr),cents(cr),western(desc.value));if(editing<0)draft.push(l);else draft[editing]=l;reset();msg('');draw();
    });
    function reset(){editing=-1;account.value='';debit.value=credit.value=desc.value='';addButton.textContent='إضافة البند';account.dispatchEvent(new Event('change',{bubbles:true}));}
    add.append(addButton);form.append(view,lineList);
    const mode=btn('عرض كجدول',()=>{cards=!cards;draw();});view.append(mode);
    function draw(){totals.replaceChildren();const [dr,cr]=sums(draft);rowList(totals,[['إجمالي المدين',fmt(dr)],['إجمالي الدائن',fmt(cr)]]);badge.textContent=dr>0&&dr===cr?'متوازن':'الفرق '+fmt(Math.abs(dr-cr));badge.dataset.balanced=String(dr>0&&dr===cr);words.textContent=dr&&dr===cr?window.PalmFinance.words(dr,ctx.data.finance.voucherPrefs):'';
      lineList.replaceChildren();lineList.className=cards?'ac-cards':'ac-grid-view';mode.textContent=cards?'عرض كجدول':'عرض كبطاقات';
      table(lineList,['الحساب','مدين','دائن','بيان البند','إجراءات'],draft.map((l,i)=>{const actions=el('div',null,'ac-links');actions.append(btn('تعديل السطر '+(i+1),()=>{editing=i;account.value=l.account;debit.value=l.debit?String(l.debit/100):'';credit.value=l.credit?String(l.credit/100):'';desc.value=l.memo;addButton.textContent='تحديث البند';account.dispatchEvent(new Event('change',{bubbles:true}));debit.focus();}),btn('حذف السطر '+(i+1),()=>{draft.splice(i,1);reset();draw();}));return [nameOf(ctx,l.account),fmt(l.debit),fmt(l.credit),l.memo||'—',actions];}),'بنود القيد ('+draft.length+')');
    }
    const bar=el('div',null,'ac-actions'),save=btn('حفظ القيد',()=>{},true);save.type='submit';bar.append(save,btn('حفظ وجديد',()=>saveDoc(true)),goLink(ctx,'قيد جديد',type));form.append(bar);
    let submitted=false;
    function saveDoc(again){if(submitted)return;if(account.value||debit.value||credit.value||western(desc.value))return msg('أضف البند الجاري أو امسح حقوله قبل الحفظ.');
      const result=commitEntry(ctx,{type,id:old?.id,revision,date:date.value,memo:memo.value,lines:draft,requestId});if(result.error)return msg(result.error);submitted=true;
      if(again && !id){entryFormRefresh();}else api.go('accounting/'+(again?type:'entries/'+result.row.id));
    }
    function entryFormRefresh(){render('accounting/'+type,host.parentElement,api);}
    form.addEventListener('submit',e=>{e.preventDefault();saveDoc(false);});draw();
    if(old){const b=section(host,'مراجعة المستند');b.append(goLink(ctx,'عرض القيد ومراجعته','entries/'+old.id));}
  }
  function entryReadable(ctx,type){return allowed(ctx.api,'financeReports') || type==='closing'&&allowed(ctx.api,'periodManage') || journalTypes.includes(type)&&entryAccess(ctx,type);}
  function entryLink(ctx,e){return goLink(ctx,e.number,'entries/'+encodeURIComponent(e.id));}
  function detailScreen(ctx,id) {
    const {api,host,store}=ctx,e=ctx.entries.find(r=>r.id===id)||store.entries.find(r=>r.id===id);
    if(!e||!entryReadable(ctx,e.type)){host.append(el('p','المستند غير متاح في الفرع أو للصلاحية الحالية.'));return;}
    const paper=section(host,'');paper.classList.add('ac-paper');paper.append(el('h2',documentNames[e.type]+' · نوع '+docType(e.type)+' · رقم '+e.number),el('p',api.branch+' · '+e.date));
    // header (who, when, where from, which voucher) then details (the lines), like a header table plus a details table
    const voucher=e.sourceId?(ctx.data.cash||[]).find(v=>v.id===e.sourceId):null,stamp=(voucher&&voucher.stamp)||e.stamp||(window.PalmStore&&window.PalmStore.stampOf?window.PalmStore.stampOf(api.branchKey,e.sourceId||e.id):null)||null,none='غير مسجل (سجل قبل تفعيل البصمة)';
    const when=stamp&&stamp.at?new Date(stamp.at):null,okWhen=when&&!isNaN(when);
    const fmtPart=o=>okWhen?new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',...o}).format(when):none;
    const device=stamp&&stamp.device?(()=>{const u=stamp.device,os=/Android/i.test(u)?'Android':/iPhone|iPad|iOS/i.test(u)?'iPhone/iPad':/Windows/i.test(u)?'Windows':/Mac OS/i.test(u)?'Mac':/Linux/i.test(u)?'Linux':'جهاز آخر',b=/Edg\//.test(u)?'Edge':/Chrome\//.test(u)?'Chrome':/Firefox\//.test(u)?'Firefox':/Safari\//.test(u)?'Safari':'';return os+(b?' · '+b:'');})():none;
    const header=[['رقم القيد',String(e.number)],['كود النوع',String(e.typeCode||docType(e.type)||'')],['نوع المستند',documentNames[e.type]||e.type],['تاريخ القيد',e.date],
      ['تاريخ التسجيل',okWhen?fmtPart({year:'numeric',month:'2-digit',day:'2-digit'}):none],['وقت التسجيل',okWhen?fmtPart({hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}):none],
      ['حرره',e.employee||(voucher&&voucher.actor)||'غير مسجل'],['الجهاز',device],['عنوان IP',(stamp&&stamp.ip)||none],
      ['رقم السند الأصلي',voucher?'نوع '+(voucher.flow==='receipt'?32:33)+' · رقم '+voucher.no:'—'],['الفرع',api.branch],['البيان',e.memo||'—'],['الحالة',e.status==='void'?'ملغى':'مسجل'],['عدد السطور',String(e.lines.length)]];
    if(e.voidReason)header.push(['سبب الإلغاء',e.voidReason]);
    table(paper,['البند','القيمة'],header,'رأس القيد (Header)');
    const lineName=l=>l.accountName?l.accountCode+' · '+l.accountName:nameOf(ctx,l.account);
    table(paper,['م','الحساب','مدين','دائن','البيان'],e.lines.map((l,i)=>[String(i+1),lineName(l),fmt(l.debit),fmt(l.credit),l.memo||'—']),'تفاصيل القيد (Details)');
    const [dr,cr]=sums(e.lines);rowList(paper,[['إجمالي المدين',fmt(dr)],['إجمالي الدائن',fmt(cr)]]);
    if(e.voidReason)paper.append(el('p','سبب الإلغاء · '+e.voidReason));
    const controls=section(host,'إجراءات المستند'),g=e.type==='opening'?'openingPost':'journalPost';
    controls.append(goLink(ctx,'دفتر القيود','entries'));
    if(journalTypes.includes(e.type)&&entryAccess(ctx,e.type)&&e.status!=='void') {
      controls.append(goLink(ctx,'تعديل القيد',e.type+'/'+e.id));const more=el('details');more.append(el('summary','إلغاء القيد'));controls.append(more);
      const form=el('form',null,'ac-form');more.append(form);const reason=field(form,'reason','سبب الإلغاء',{length:200,required:true}),msg=notice(form),button=btn('تأكيد الإلغاء',()=>{});button.type='submit';form.append(button);const initial=structuredClone(e);form.addEventListener('submit',evt=>{evt.preventDefault();const err=cancelEntry(ctx,initial,reason.value);if(err)msg(err);else api.refresh();});
    }
    if(['receipt','payment'].includes(e.type)) {
      controls.append(btn('عرض السند الأصلي',()=>api.go('accounts/view/'+e.sourceId)));
      window.PalmFinance.documentButtons(ctx,ctx.data.cash.find(v=>v.id===e.sourceId),controls,{noJournal:true});return;
    }
    if(e.type==='subscription'&&api.can('subscriptions',false))controls.append(btn('عرض الاشتراكات',()=>api.go('subscriptions')));
    const docKind=e.type,docId=e.sourceId||e.id,permission=e.type==='closing'?'periodManage':journalTypes.includes(e.type)&&allowed(api,g)?g:'financeReports';
    toolsBar(ctx,controls,{type:docKind,id:docId,number:e.number,label:documentNames[e.type]+' '+e.number,date:e.date,employee:e.employee,permission,
      lines:e.lines.map(l=>({label:lineName(l),value:(l.debit?'مدين '+fmt(l.debit):'دائن '+fmt(l.credit))})),totals:'مدين '+fmt(dr)+' · دائن '+fmt(cr)},paper);
  }
  function entriesScreen(ctx) {
    const {api,host}=ctx,d=section(host,null),form=el('form',null,'ac-fields');d.append(form);
    const type=field(form,'type','المستند',{choices:[['','كل المستندات'],...Object.entries(documentNames).filter(([t])=>entryReadable(ctx,t))]}),status=field(form,'status','الحالة',{choices:[['','كل الحالات'],['posted','مسجل'],['void','ملغى']]}),q=field(form,'query','الرقم أو البيان');
    const out=el('div');d.append(out);
    function show(){out.replaceChildren();const all=[...ctx.entries,...ctx.store.entries.filter(e=>e.status==='void')].filter(e=>entryReadable(ctx,e.type)&&(!type.value||e.type===type.value)&&(!status.value||(e.status||'posted')===status.value)&&(!q.value||[e.number,e.memo].some(v=>western(v).includes(western(q.value))))).sort(ordered).reverse();
      table(out,['المستند','النوع','الرقم','التاريخ','البيان','المبلغ','الحالة'],all.map(e=>[documentNames[e.type],String(e.typeCode||docType(e.type)||''),entryLink(ctx,e),e.date,e.memo,fmt(sums(e.lines)[0]),e.status==='void'?'ملغى':'مسجل']),'قيود '+api.branch);
    }
    form.addEventListener('submit',e=>{e.preventDefault();show();});form.addEventListener('input',show);form.addEventListener('change',show);show();
    if(allowed(api,'export')) {
      const out2=btn('تصدير Excel',()=>{
        if(!checkContext(ctx,'financeReports'))return;
        const all=[...ctx.entries,...ctx.store.entries.filter(e=>e.status==='void')].filter(e=>entryReadable(ctx,e)&&(!type.value||e.type===type.value)&&(!status.value||(e.status||'posted')===status.value)&&(!q.value||[e.number,e.memo].some(v=>western(v).includes(western(q.value))))).sort(ordered).reverse();
        exportSheet('journal-'+api.branch+'-'+api.today+'.csv',['دفتر القيود · '+api.branch,'حتى '+api.today,'عدد القيود: '+all.length],
          ['المستند','النوع','الرقم','التاريخ','البيان','المبلغ','الحالة'],
          all.map(e=>[documentNames[e.type],String(e.typeCode||docType(e.type)||''),e.number,e.date,e.memo,fmt(sums(e.lines)[0]),e.status==='void'?'ملغى':'مسجل']));
        api.log('تصدير Excel','دفتر القيود','','CSV','financeReports');
      });
      form.append(out2);
    }
  }
  const directional=v=>v===0?'0.00':fmt(Math.abs(v))+(v>0?' مدين':' دائن');
  const weekOf=(value,start)=>{const d=new Date(value+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()-start+7)%7);return d.toISOString().slice(0,10);};
  const sumSet=(rows,select)=>rows.reduce((s,r)=>s+select(r),0);
  function turnover(ctx,from,to) {
    const accounts=new Map();
    for(const a of ctx.chart.filter(a=>a.postable))accounts.set(a.id,{a,prior:0,openDr:0,openCr:0,dr:0,cr:0,end:0});
    for(const e of ctx.entries.filter(e=>e.date<=to))for(const l of e.lines) {
      const t=accounts.get(l.account);if(!t)continue;
      if(e.date<from)t.prior+=l.debit-l.credit;else if(e.type==='opening'){t.openDr+=l.debit;t.openCr+=l.credit;}else {t.dr+=l.debit;t.cr+=l.credit;}
      t.end+=l.debit-l.credit;
    }
    return [...accounts.values()].sort((a,b)=>a.a.code.localeCompare(b.a.code,'en',{numeric:true}));
  }
  function report(ctx,slug,f) {
    const {from,to}=f,period=ctx.entries.filter(e=>e.date>=from&&e.date<=to),turn=turnover(ctx,from,to),zero=f.show==='all',out={columns:[],rows:[],metrics:[]};
    const acctLink=a=>goLink(ctx,nameOf(ctx,a.id),'general-ledger/'+encodeURIComponent(a.id)),total=(tag,v)=>[tag,fmt(v)];
    if(slug==='trial-balance') {
      const visible=turn.filter(t=>zero||t.prior||t.openDr||t.openCr||t.dr||t.cr);
      out.columns=['الحساب','أول المدة مدين','أول المدة دائن','حركة مدينة','حركة دائنة','رصيد مدين','رصيد دائن'];
      const figures=t=>{const opening=t.prior+t.openDr-t.openCr;return [Math.max(opening,0),Math.max(-opening,0),t.dr,t.cr,Math.max(t.end,0),Math.max(-t.end,0)];};
      const totals=Array(6).fill(0);out.rows=visible.map(t=>{const v=figures(t);v.forEach((n,i)=>totals[i]+=n);return [acctLink(t.a),...v.map(fmt)];});
      if(visible.length)out.rows.push(['الإجمالي',...totals.map(fmt)]);out.metrics=[total('فرق أول المدة',totals[0]-totals[1]),total('فرق الحركة',totals[2]-totals[3]),total('فرق الأرصدة',totals[4]-totals[5])];
    } else if(slug==='balance-sheet') {
      // Presentation by the sign of each balance: a credit balance on an asset account (e.g. a family that paid in advance)
      // is a liability to that family, and a debit balance on a liability account is an asset. Nothing is netted away.
      const side=t=>{const natural=debitSide(t.a.type)?t.end:-t.end;if(!['asset','liability'].includes(t.a.type))return {k:t.a.type,v:natural,moved:false};
        if(natural<0)return {k:t.a.type==='asset'?'liability':'asset',v:-natural,moved:true};return {k:t.a.type,v:natural,moved:false};};
      const sides=turn.map(t=>({t,...side(t)})),sumK=k=>sumSet(sides.filter(x=>x.k===k),x=>x.v);
      const assets=sumK('asset'),liability=sumK('liability'),equity=sumK('equity'),profit=sumSet(turn.filter(t=>t.a.type==='revenue'),t=>-t.end)-sumSet(turn.filter(t=>t.a.type==='expense'),t=>t.end);
      const movedNote=x=>x.moved?(x.k==='liability'?' (رصيد دائن: مستحق للجهة، أُدرج ضمن الالتزامات)':' (رصيد مدين: مستحق على الجهة، أُدرج ضمن الأصول)'):'';
      const order={asset:0,liability:1,equity:2};
      out.columns=['التصنيف','الحساب','الرصيد'];out.rows=sides.filter(x=>['asset','liability','equity'].includes(x.k)&&(zero||x.t.end)).sort((p,q)=>order[p.k]-order[q.k]).map(x=>[kinds[x.k]+movedNote(x),acctLink(x.t.a),fmt(x.v)]);
      out.rows.push(['حقوق الملكية','نتيجة النشاط المتراكمة حتى التاريخ',fmt(profit)]);out.metrics=[total('الأصول',assets),total('الالتزامات',liability),total('الملكية شاملة نتيجة النشاط',equity+profit),total('فرق المركز المالي',assets-liability-equity-profit)];
    } else if(slug==='income-statement') {
      const operations=turnover({...ctx,entries:ctx.entries.filter(e=>e.type!=='closing')},from,to);
      const list=operations.filter(t=>['expense','revenue'].includes(t.a.type)),amount=t=>t.a.type==='expense'?t.dr-t.cr:t.cr-t.dr;
      const income=sumSet(list.filter(t=>t.a.type==='revenue'),amount),expense=sumSet(list.filter(t=>t.a.type==='expense'),amount);
      out.columns=['التصنيف','الحساب','صافي الحركة'];out.rows=list.filter(t=>zero||t.dr||t.cr).map(t=>[kinds[t.a.type],acctLink(t.a),fmt(amount(t))]);out.metrics=[total('الإيرادات',income),total('المصروفات',expense),total('صافي نتيجة النشاط',income-expense)];
    } else if(slug==='general-ledger') {
      const target=ctx.index.get(f.account);out.columns=['التاريخ','المستند','البيان','مدين','دائن','الرصيد الجاري'];if(!target?.postable){out.metrics=[['الحساب','اختر حسابًا لعرض الكشف']];return out;}
      const t=turn.find(t=>t.a.id===target.id);let running=t?.prior||0;const start=running;let dr=0,cr=0;
      for(const e of period){const lines=e.lines.filter(l=>l.account===target.id);if(!lines.length)continue;const [d,c]=sums(lines);dr+=d;cr+=c;running+=d-c;out.rows.push([e.date,entryLink(ctx,e),[e.memo,...lines.map(l=>l.memo)].filter(Boolean).join(' · '),fmt(d),fmt(c),directional(running)]);}
      out.metrics=[['الحساب',target.name],['رصيد سابق',directional(start)],total('مدين الفترة',dr),total('دائن الفترة',cr),['الرصيد الختامي',directional(running)]];
    } else if(slug==='party-balances') {
      const list=turn.filter(t=>['child','party'].includes(t.a.source)&&(!f.group||t.a.source===f.group)&&(!f.party||f.party===t.a.id)&&(zero||t.end||t.prior||t.dr||t.cr||t.openDr||t.openCr));
      out.columns=['الطرف','التصنيف','رصيد أول المدة','مدين الفترة','دائن الفترة','الرصيد الختامي'];out.rows=list.map(t=>[acctLink(t.a),t.a.source==='child'?'أسرة طفل':'جهة تعامل',directional(t.prior+t.openDr-t.openCr),fmt(t.dr),fmt(t.cr),directional(t.end)]);
      out.metrics=[total('أرصدة مدينة',sumSet(list,t=>Math.max(t.end,0))),total('أرصدة دائنة',sumSet(list,t=>Math.max(-t.end,0)))];
    } else if(slug==='cash-movement') {
      const target=a=>a?.source==='box'&&(!f.box||a.id===f.box);const t=turn.filter(r=>target(r.a));
      const start=sumSet(t,r=>r.prior+r.openDr-r.openCr),ending=sumSet(t,r=>r.end);let running=start,received=0,paid=0;
      out.columns=['التاريخ','المستند','الخزينة','البيان','وارد','منصرف','الرصيد'];
      for(const e of period.filter(e=>e.type!=='opening'))for(const l of e.lines.filter(l=>target(ctx.index.get(l.account)))){running+=l.debit-l.credit;received+=l.debit;paid+=l.credit;out.rows.push([e.date,entryLink(ctx,e),nameOf(ctx,l.account),e.memo,fmt(l.debit),fmt(l.credit),directional(running)]);}
      out.metrics=[['رصيد أول المدة',directional(start)],total('الوارد',received),total('المنصرف',paid),['رصيد آخر المدة',directional(ending)]];
    } else if(slug==='treasury-search') {
      const book=ctx.data.cash.filter(v=>v.status!=='void'&&v.date>=from&&v.date<=to&&(!f.box||'box:'+v.box===f.box)&&(!f.flow||v.flow===f.flow));
      const lookup=new Map(ctx.entries.map(e=>[e.id,e]));
      out.columns=['التاريخ','رقم السند','نوعه','الخزينة','المرجع','الطرف','المبلغ'];
      let received=0,paid=0;for(const v of book.sort((a,b)=>a.date.localeCompare(b.date)||a.no-b.no)){const e=lookup.get('cash:'+v.id);if(!e)continue;const names=[...new Set(v.lines.map(l=>l.accountName))].join('، '),reference=[v.reference,v.manual].filter(Boolean).join(' · ');
        if(f.query&&![e.number,v.id,reference,names,v.label,fmt(cents(v.amount)),String(v.amount)].some(s=>western(s).includes(f.query)))continue;
        if(v.flow==='receipt')received+=cents(v.amount);else paid+=cents(v.amount);
        out.rows.push([v.date,entryLink(ctx,e),documentNames[v.flow],v.boxName,reference||'—',names,fmt(cents(v.amount))]);
      }out.metrics=[total('قبض',received),total('صرف',paid),total('الصافي',received-paid)];
    } else {
      const byWeek=slug==='weekly-collections',bucket=new Map();let all=0,count=new Set();
      const receipts=ctx.data.cash.filter(v=>v.status!=='void'&&v.flow==='receipt'&&v.date>=from&&v.date<=to&&(!f.box||'box:'+v.box===f.box));
      const byReceipt=new Map(period.filter(e=>e.type==='receipt').map(e=>[e.sourceId,e]));
      for(const v of receipts)for(const l of v.lines) {
        const id=l.account.startsWith('child:')?l.account:'party:'+l.account;if(f.party&&f.party!==id)continue;
        const key=byWeek?weekOf(v.date,ctx.store.weekStart??6):f.group==='employee'?(v.actor||'موظف سابق غير محدد'):id;
        const row=bucket.get(key)||{name:byWeek||f.group==='employee'?key:nameOf(ctx,id),amount:0,refs:new Map()};row.amount+=l.cents;row.refs.set(v.id,v);bucket.set(key,row);all+=l.cents;count.add(v.id);
      }
      out.columns=[byWeek?'الأسبوع ابتداءً من':f.group==='employee'?'المحصّل':'الطرف','عدد السندات','إجمالي التحصيل','السندات'];out.rows=[...bucket.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([id,r])=>{
        const links=el('div',null,'ac-links');for(const v of r.refs.values()){const e=byReceipt.get(v.id);if(e)links.append(entryLink(ctx,e));}
        return [!byWeek&&f.group!=='employee'&&ctx.index.has(id)?acctLink(ctx.index.get(id)):r.name,r.refs.size,fmt(r.amount),links];
      });out.metrics=[['عدد سندات القبض',String(count.size)],total('إجمالي التحصيل',all)];
    }
    return out;
  }
  function reportScreen(ctx,slug,param) {
    const {host,api}=ctx,filter=section(host,null),form=el('form',null,'ac-fields ac-report-filter');filter.append(form);
    const fields={},asOf=slug==='balance-sheet',today=api.today;
    const dates=el('div',null,'ac-report-dates');form.append(dates);
    if(!asOf)fields.from=field(dates,'from','من تاريخ',{type:'date',value:today.slice(0,7)+'-01',max:today,required:true});
    fields.to=field(dates,'to',asOf?'المركز المالي في':'إلى تاريخ',{type:'date',value:today,max:today,required:true});
    if(slug==='general-ledger')fields.account=field(form,'account','الحساب',{choices:[['','اختر الحساب'],...ctx.chart.filter(a=>a.postable).map(a=>[a.id,nameOf(ctx,a.id)])],value:param||''});
    if(['cash-movement','collections','weekly-collections','treasury-search'].includes(slug))fields.box=field(form,'box','الخزينة',{choices:[['','كل الخزائن'],...ctx.chart.filter(a=>a.source==='box').map(a=>[a.id,a.name])]});
    if(['collections','weekly-collections','party-balances'].includes(slug))fields.party=field(form,'party','حساب الطرف',{choices:[['','كل الأطراف'],...ctx.chart.filter(a=>['child','party'].includes(a.source)).map(a=>[a.id,a.name])]});
    if(slug==='party-balances')fields.group=field(form,'group','تصنيف الطرف',{choices:[['','الكل'],['child','أسر الأطفال'],['party','جهات التعامل']]});
    if(slug==='collections')fields.group=field(form,'group','التجميع',{choices:[['party','الطرف'],['employee','المحصّل']]});
    if(['trial-balance','balance-sheet','income-statement','party-balances'].includes(slug)){const options=el('details',null,'ac-report-options');options.append(el('summary','خيارات العرض'));form.append(options);fields.show=field(options,'show','الحسابات',{choices:[['active','ذات الحركة أو الرصيد'],['all','كل الحسابات']]});}
    if(slug==='treasury-search'){fields.flow=field(form,'flow','الاتجاه',{choices:[['','الكل'],['receipt','قبض'],['payment','صرف']]});fields.query=field(form,'query','رقم، مرجع، طرف أو مبلغ');}
    const show=btn('عرض التقرير',()=>{},true);show.type='submit';form.append(show);const msg=notice(filter),paper=section(host,null),actions=el('div');paper.classList.add('ac-paper');host.append(actions);
    function run(){if(!checkContext(ctx,'financeReports'))return;const values=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,western(v.value)]));values.from??='0001-01-01';
      if(!validDate(values.to,today)||!asOf&&!validDate(values.from,today)||values.from>values.to){paper.replaceChildren();actions.replaceChildren();return msg('أدخل فترة صحيحة حتى تاريخ يوم العمل.');}
      msg('');const current={...ctx,...books(ctx.data,api)},r=report(current,slug,values);paper.replaceChildren();actions.replaceChildren();
      const dates=asOf?'حتى '+values.to:values.from+' — '+values.to;paper.append(el('h2',titles[slug],'ac-print-title'),el('p',api.branch+' · '+dates));
      rowList(paper,r.metrics);table(paper,r.columns,r.rows,titles[slug]);
      const display=v=>v?.nodeType?v.textContent:String(v??''),cols=r.columns;
      const filters=Object.entries(fields).filter(([k,v])=>!['from','to'].includes(k)&&v.value).map(([,v])=>v.selectedOptions?.[0]?.textContent||v.value);
      if(filters.length)paper.insertBefore(el('p',filters.join(' · ')),paper.children[2]);
      if(allowed(api,'export')) actions.append(btn('تصدير Excel',()=>{
        if(!checkContext(ctx,'financeReports'))return;
        exportSheet(slug+'-'+api.branch+'-'+values.to+'.csv',[titles[slug]+' · '+api.branch,(asOf?'حتى ':'من ')+(asOf?'':values.from+' إلى ')+values.to],
          r.columns,r.rows.map(row=>row.map(display)),r.metrics);
        api.log('تصدير Excel',titles[slug],'','CSV','financeReports',{document:{type:'report',id:String(slug),number:titles[slug]}});
      }));
      const id=JSON.stringify([slug,...Object.values(values)]);toolsBar(ctx,actions,{type:'report',id,number:titles[slug],label:titles[slug],date:values.to,employee:api.employee,permission:'financeReports',
        lines:[{label:'الفترة',value:dates},...r.rows.map(row=>({label:display(row[0]),value:row.slice(1).map((x,i)=>cols[i+1]+' '+display(x)).join(' · ')}))],totals:Object.fromEntries(r.metrics)},paper);
    }
    form.addEventListener('submit',e=>{e.preventDefault();run();});run();
  }
  function render(route,host,api) {
    const [base,slug='',encoded,...more]=String(route).split('/');host.replaceChildren();const shell=el('div',null,'ac-root');host.append(shell);shell.append(el('h1',titles[slug]||'حسابات الفرع'));shell.classList.toggle('ac-no-print',!allowed(api,'voucherPrint'));
    if(base!=='accounting'||more.length||!canRoute(api,slug)){shell.append(el('p','هذه الشاشة غير متاحة للصلاحية الحالية.'));return;}
    let param='';try{param=decodeURIComponent(encoded||'');}catch{shell.append(el('p','رابط غير صالح.'));return;}
    if(param&&!['entries','opening','journal','general-ledger'].includes(slug)){shell.append(el('p','رابط غير صالح.'));return;}
    const data=window.PalmOperations.state(api),ctx={host:shell,api,data,branch:api.branch,...books(data,api)};
    if(!slug)return initHome(ctx);
    if(slug==='chart')return chartScreen(ctx);
    if(journalTypes.includes(slug))return entryForm(ctx,slug,param);
    if(slug==='entries')return param?detailScreen(ctx,param):entriesScreen(ctx);
    return reportScreen(ctx,slug,param);
  }
  // The journal entry a voucher produced: {id,number,typeCode} / {none:true} (cancelled or not posted) / {denied:true} (no access to the books)
  function entryFor(api,voucher) {
    if(!voucher || !allowed(api,'financeReports'))return {denied:true};
    if(voucher.status==='void')return {none:true,reason:'السند ملغي ولا يُرحَّل له قيد'};
    const e=books(window.PalmOperations.state(api),api).entries.find(x=>x.sourceId===voucher.id && ['receipt','payment'].includes(x.type));
    return e?{id:e.id,number:e.number,typeCode:e.typeCode}:{none:true,reason:'لا يوجد قيد مرحّل لهذا السند'};
  }
  function snapshot(api) {
    if(!allowed(api,'financeReports'))return null;
    const {chart,entries}=books(window.PalmOperations.state(api),api);
    return structuredClone({accounts:chart,entries});
  }
  function closingAccounts(api) {
    if(!allowed(api,'periodManage'))return [];
    return books(window.PalmOperations.state(api),api).chart.filter(a=>a.active&&a.postable&&a.type==='equity').sort((a,b)=>Number(b.id==='retained')-Number(a.id==='retained')).map(({id,code,name})=>({id,code,name}));
  }
  function closingPreview(api,input) {
    if(!allowed(api,'periodManage'))return {error:'تحتاج صلاحية إدارة الفترات في الفرع.'};
    const {from,to,retainedAccount}=input||{};
    if(!validDate(from,api.today)||!validDate(to,api.today)||from>to)return {error:'اختر فترة صحيحة منتهية حتى يوم العمل.'};
    const data=window.PalmOperations.state(api),ctx=books(data,api),target=ctx.index.get(retainedAccount);
    if(!target?.postable||!target.active||target.type!=='equity')return {error:'اختر حساب حركة نشطًا من حقوق الملكية لترحيل النتيجة.'};
    const firstOpen=ctx.entries.find(e=>e.type==='opening');
    if(firstOpen&&to<firstOpen.date)return {error:'تنتهي الفترة قبل افتتاح دفاتر الفرع.'};
    const matches=ctx.store.entries.filter(e=>e.type==='closing'&&e.status==='posted'&&e.periodFrom<=to&&e.date>=from);
    if(matches.some(e=>e.periodFrom!==from||e.date!==to||e.retainedAccount!==retainedAccount))return {error:'تتداخل الفترة مع قيد إقفال نشط أو يختلف حساب ترحيلها.'};
    const accounts=turnover({...ctx,entries:ctx.entries.filter(e=>e.type!=='closing')},from,to);
    const lines=[];let revenue=0,expense=0;
    function offset(a,net){if(net)lines.push({...line(a.id,Math.max(-net,0),Math.max(net,0)),accountName:a.name,accountCode:a.code});}
    for(const t of accounts) {
      if(t.a.type==='revenue'){revenue+=t.cr-t.dr;offset(t.a,t.dr-t.cr);}
      else if(t.a.type==='expense'){expense+=t.dr-t.cr;offset(t.a,t.dr-t.cr);}
    }
    const net=revenue-expense;offset(target,net);
    return {revenue,expense,net,lines};
  }
  function closePeriod(api,input) {
    const result=closingPreview(api,input);if(result.error)return result;
    const {from,to,retainedAccount,requestId}=input,reason=western(input.reason),store=model(window.PalmOperations.state(api));
    if(!reason||reason.length>200 || requestId!==from+'/'+to)return {error:'أدخل سبب الإقفال وتحقق من فترة الطلب.'};
    const previous=store.entries.find(e=>e.type==='closing'&&e.status==='posted'&&e.requestId===requestId);
    if(previous)return {id:previous.id,number:previous.number};
    if(window.PalmPeriods?.isClosed(api,from)||window.PalmPeriods?.isClosed(api,to))return {error:'الفترة المحاسبية مقفلة.'};
    if(!result.lines.length)return {id:null,number:''};
    const [dr,cr]=sums(result.lines);if(!Number.isSafeInteger(dr)||dr!==cr)return {error:'تعذّر موازنة قيد الإقفال.'};
    store.seq.closing=(store.seq.closing||0)+1;
    const row={id:'j'+store.next++,number:String(store.seq.closing),typeCode:docType('closing'),type:'closing',date:to,periodFrom:from,retainedAccount,requestId,memo:reason,lines:result.lines,employee:api.employee,updatedBy:api.employee,revision:1,status:'posted'};
    store.entries.push(row);
    api.log('تسجيل قيد إقفال',row.number,'',structuredClone(row),'periodManage',docMeta('closing',row.id,row.number));return {id:row.id,number:row.number};
  }
  function reverseClosing(api,id,reason) {
    if(!allowed(api,'periodManage'))return {error:'تحتاج صلاحية إدارة الفترات في الفرع.'};
    const why=western(reason);if(!why||why.length>200)return {error:'أدخل سبب إعادة فتح الفترة.'};
    if(!id)return {id:null,number:''};
    const store=model(window.PalmOperations.state(api)),row=store.entries.find(e=>e.type==='closing'&&e.id===id);
    if(!row)return {error:'قيد الإقفال غير موجود في الفرع.'};
    if(row.status!=='void'){
      const before=structuredClone(row);Object.assign(row,{status:'void',voidReason:why,updatedBy:api.employee,revision:row.revision+1});
      api.log('عكس قيد الإقفال',row.number,before,structuredClone(row),'periodManage',docMeta('closing',row.id,row.number));
    }
    return {id:row.id,number:row.number};
  }
  window.PalmAccounting={routes:['accounting'],render,snapshot,entryFor,dateIssue,revenueAccount,otherCash,closingAccounts,closingPreview,closePeriod,reverseClosing};
})();
