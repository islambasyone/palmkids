(() => {
  'use strict';

  const kind = {receipt:'قبض', payment:'صرف'};
  const saveGrant = {receipt:'voucherReceipt', payment:'voucherPayment'};
  const pages = {receipt:'سند قبض', payment:'سند صرف', ledger:'دفتر السندات', dues:'مستحقات الاشتراكات', reports:'كشف الحركة', config:'إعدادات المالية'};
  const groups = {boxes:'الخزائن', methods:'طرق الدفع', accounts:'حسابات التعامل'};
  const number = new Intl.NumberFormat('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
  const cash = cents => number.format(cents / 100)+' ج.م.';
  const text = value => String(value ?? '').trim().replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632)).replace(/[۰-۹]/g,x=>String(x.charCodeAt(0)-1776));
  const pennies = amount => Math.round(Number(amount) * 100);
  // Reception holds accounts/receipt and accounts/dues without the accounts overview, so any finance sub-screen grant opens the module.
  const financeOpen = api => api.can('accounts',false) || ['accounts/receipt','accounts/payment','accounts/dues','accounts/ledger'].some(k=>api.can(k,false));
  const can = (api,grant) => financeOpen(api) && (!grant || api.can(grant,false));
  const childKey = id => 'child:'+id;
  const toAccount = child => ({id:childKey(child.id),name:child.name,child:String(child.id),active:true});
  const nextId = (data,prefix) => prefix+String(data.next++);
  const defaults = (rows,prefix) => rows.map((name,i)=>({id:prefix+(i+1),name,active:true}));
  function model(data,api) {
    if (!data.finance) data.finance={
      boxes:defaults(['الخزينة الرئيسية'],'b'), methods:defaults(['نقدي','تحويل بنكي'],'m'),
      accounts:defaults(['مصروفات تشغيل','إيرادات خدمات أخرى'],'g'), seq:{receipt:0,payment:0}
    };
    const f=data.finance;
    f.voucherPrefs ??= {quick:[100,200,500,1000,5000],currency:'جنيه مصري',fraction:'قرش'};
    f.contacts ??= {};
    f.defaults ??= {boxes:'b1',methods:'m1'};
    if (!Object.hasOwn(f.methods.find(m=>m.id==='m2') || {},'referenceRequired')) {
      const transfer=f.methods.find(m=>m.id==='m2');
      if (transfer) transfer.referenceRequired=true;
    }
    for (const row of [...data.cash].reverse()) {
      if (row.lines) continue;
      const type=row.type==='صرف'?'payment':'receipt';
      const child=api.children.find(c=>String(c.id)===String(row.child));
      Object.assign(row,{flow:type,no:++f.seq[type],revision:1,legacy:true,box:'legacy',boxName:'خزينة سابقة غير محددة',
        method:'legacy',methodName:'طريقة سابقة غير محددة',branch:api.branch, status:'active',
        lines:[{account:child?childKey(child.id):'legacy',accountName:child?.name || 'حساب سابق غير محدد',
          child:String(row.child || ''),cents:pennies(row.amount),note:row.label,subscription:''}]});
    }
    return f;
  }
  const accounts = (f,api) => [...api.children.map(toAccount),...f.accounts];
  const allocations = lines => {
    const totals=new Map();
    for (const line of lines || []) if(line.subscription) totals.set(line.subscription,(totals.get(line.subscription)||0)+line.cents);
    return totals;
  };
  const refKey = v => text(v).toLocaleLowerCase('ar');
  const DOC_TYPE={receipt:32,payment:33};
  const voucherNo = row => String(row.no);
  const voucherType = row => DOC_TYPE[row.flow] || '';
  const voucherScreen = flow => 'accounts/'+flow;
  const voucherAction = (api,flow,action) => api.can(voucherScreen(flow),false) && api.act(voucherScreen(flow),action);
  const canAllocate = api => api.can('subscriptions',false) && api.act('subscriptions','edit');
  const locked = (api,row) => row.status==='void' || row.legacy || row.reviewed===true || window.PalmPeriods?.isClosed(api,row.date);
  const canEdit = (api,row) => !locked(api,row) && voucherAction(api,row.flow,'edit') &&
    (!allocations(row.lines).size || canAllocate(api));
  const canCancel = (api,row) => !locked(api,row) && voucherAction(api,row.flow,'cancel') &&
    voucherAction(api,row.flow,'delete') && (!allocations(row.lines).size || canAllocate(api));
  const employees = api => (window.PalmTeam?.visibleEmployees(api) || []).filter(row=>row.hr?.status!=='inactive');
  const signed = row => row.flow==='receipt'?1:-1;
  const activeRows = data => data.cash.filter(v=>v.status!=='void');
  function totalMovement(rows,box) {
    return rows.reduce((sum,v)=>sum+((!box || v.box===box)?signed(v)*pennies(v.amount):0),0);
  }
  function stampValid(value,day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value>day) return false;
    const date=new Date(value+'T12:00:00Z');
    return Number.isFinite(date.valueOf()) && date.toISOString().slice(0,10)===value;
  }
  function applyAllocations(data,prior,next) {
    for (const id of new Set([...prior.keys(),...next.keys()])) {
      const plan=data.subscriptions.find(p=>p.id===id);
      plan.paid=(pennies(plan.paid)+(next.get(id)||0)-(prior.get(id)||0))/100;
    }
  }
  function post(ctx,input) {
    const {api,data,branch}=ctx,f=model(data,api);
    if (branch!==api.branch || !Object.hasOwn(kind,input.flow) || !voucherAction(api,input.flow,input.editId?'edit':'save')) return {error:'صلاحية تسجيل هذا السند غير متاحة.'};
    const old=input.editId?data.cash.find(v=>v.id===input.editId):null;
    if(input.editId && (!old || old.revision!==input.revision || old.flow!==input.flow || !canEdit(api,old))) return {error:'تغيّر السند. افتحه مجددًا من الدفتر.'};
    if(window.PalmPeriods?.isClosed(api,input.date)||old&&window.PalmPeriods?.isClosed(api,old.date))return {error:'الفترة المحاسبية مقفلة.'};
    const prior=old?allocations(old.lines):new Map();
    if(!old) {
      const previous=data.cash.find(v=>v.requestId===input.requestId);
      if(previous && input.requestId) return {voucher:previous,replayed:true};
    }
    const box=f.boxes.find(x=>x.id===input.box && x.active),method=f.methods.find(x=>x.id===input.method && x.active);
    if(!box || !method) return {error:'اختر خزينة وطريقة دفع متاحتين في الفرع.'};
    if(!stampValid(input.date,api.today)) return {error:'أدخل تاريخًا صحيحًا حتى يوم العمل.'};
    const dateIssue=window.PalmAccounting?.dateIssue(data,input.date);
    if(dateIssue)return {error:dateIssue};
    const reference=text(input.reference),manual=text(input.manual),notes=text(input.notes),invoiceRef=text(input.invoiceRef);
    const staff=employees(api);
    const assigneeFor=(id,prior)=>staff.find(person=>person.id===id)?.name || (id && prior?.assignee===id?prior.assigneeName:'');
    const assignee=text(input.assignee),assigneeName=assigneeFor(assignee,old);
    if(assignee && !assigneeName)return {error:'اختر موظفًا متاحًا في الفرع.'};
    if(method.referenceRequired && !reference) return {error:'أدخل مرجع عملية الدفع لهذه الطريقة.'};
    if(reference.length>100 || manual.length>30 || notes.length>400 || invoiceRef.length>50) return {error:'راجع طول المرجع أو الملاحظات.'};
    if(data.cash.some(v=>v!==old && v.status!=='void' && ((reference && v.method===method.id && refKey(v.reference)===refKey(reference)) || (manual && v.flow===input.flow && refKey(v.manual)===refKey(manual))))) return {error:'المرجع أو رقم الإيصال اليدوي مستخدم بالفعل في سند آخر.'};
    if(!Array.isArray(input.lines) || !input.lines.length) return {error:'أضف بندًا واحدًا على الأقل.'};
    const available=accounts(f,api),lines=[];
    for(const line of input.lines) {
      const account=available.find(a=>a.id===line.account && a.active);
      if(!account || !Number.isSafeInteger(line.cents) || line.cents<=0 || line.cents>99999999999) return {error:'اختر الحساب وأدخل مبلغًا موجبًا بدقة منزلتين.'};
      const plan=line.subscription?data.subscriptions.find(p=>p.id===line.subscription):null;
      if(line.subscription && (!canAllocate(api) || input.flow!=='receipt' || !plan || !account.child || String(plan.child)!==account.child || input.date<plan.date)) return {error:'تحقق من تبعية الاشتراك للطفل وتاريخ التحصيل وصلاحيته.'};
      const lineAssignee=text(line.assignee),paper=text(line.paper);
      const previous=old?.lines.find(l=>l.assignee===lineAssignee);
      const lineAssigneeName=assigneeFor(lineAssignee,previous);
      if(lineAssignee && !lineAssigneeName)return {error:'اختر مندوبًا متاحًا لسطر السند.'};
      if(paper.length>30)return {error:'رقم الإيصال الورقي يتجاوز 30 حرفًا.'};
      if(text(line.note).length>200) return {error:'بيان البند يتجاوز 200 حرف.'};
      lines.push({account:account.id,accountName:account.name,child:account.child || '',cents:line.cents,note:text(line.note),subscription:plan?.id || '',subscriptionName:plan?plan.plan+' · '+plan.service:'',
        assignee:lineAssignee,assigneeName:lineAssigneeName,paper});
    }
    const next=allocations(lines);
    if(prior.size && !canAllocate(api)) return {error:'تعديل الربط يحتاج صلاحية الاشتراكات.'};
    for(const id of new Set([...prior.keys(),...next.keys()])) {
      const plan=data.subscriptions.find(p=>p.id===id);
      if(!plan) return {error:'تعذّر العثور على الاشتراك المرتبط.'};
      const paid=pennies(plan.paid)-(prior.get(id)||0)+(next.get(id)||0);
      if(paid<0 || paid>pennies(plan.total)) return {error:'قيمة التحصيل تتجاوز المستحق الحالي للاشتراك.'};
    }
    const amount=lines.reduce((sum,l)=>sum+l.cents,0);
    if(!Number.isSafeInteger(amount)) return {error:'إجمالي السند أكبر من الحد المتاح.'};
    const keep=activeRows(data).filter(v=>v!==old);
    if(input.flow==='payment' && totalMovement(keep.filter(v=>v.date<=input.date),box.id)+(window.PalmAccounting?.otherCash(data,box.id,input.date)||0)<amount && !input.confirmNegative) return {error:'سيصبح رصيد الخزينة سالبًا. راجع المبلغ وأكّد التجاوز إن كان مقصودًا.'};
    const before=old?structuredClone(old):'';
    const row={id:old?.id || nextId(data,'v'),no:old?.no || ++f.seq[input.flow],flow:input.flow,type:kind[input.flow],date:input.date,box:box.id,boxName:box.name,
      method:method.id,methodName:method.name,reference,manual,notes,invoiceRef,assignee,assigneeName,amount:amount/100,amountWords:tafqeet(amount,f.voucherPrefs),lines,status:'active',branch,actor:old?.actor || api.employee,
      lastActor:api.employee,revision:(old?.revision||0)+1,requestId:old?.requestId || input.requestId,label:notes || lines[0].note || lines[0].accountName};
    if(old) data.cash.splice(data.cash.indexOf(old),1,row); else data.cash.unshift(row);
    applyAllocations(data,prior,next);
    api.log(old?'تعديل سند':'تسجيل سند','سند '+row.type+' '+voucherNo(row),before,row,voucherScreen(row.flow),{document:{type:row.flow,id:String(row.id),number:voucherNo(row)}});
    for(const id of new Set([...(old?.lines||[]),...lines].map(l=>l.child).filter(Boolean))) {
      const sum=lines.filter(l=>l.child===id).reduce((s,l)=>s+l.cents,0);
      api.addChildEvent(id,(old?'تعديل سند ':'سند ')+row.type,voucherNo(row)+' · '+cash(sum),'accounts');
    }
    return {voucher:row};
  }
  function cancel(ctx,row,reason) {
    const {api,data}=ctx, why=text(reason);
    if(ctx.branch!==api.branch || !canCancel(api,row) || !why || why.length>200) return 'الإلغاء يحتاج صلاحية وسببًا من 1 إلى 200 حرف.';
    if(!data.cash.includes(row) || row.status==='void' || row.legacy) return 'تعذّر إلغاء هذا السند.';
    if(window.PalmPeriods?.isClosed(api,row.date))return 'الفترة المحاسبية مقفلة.';
    const allocated=allocations(row.lines);
    if(allocated.size && !canAllocate(api)) return 'إلغاء سند مرتبط يحتاج صلاحية الاشتراكات.';
    for(const [id,amt] of allocated) {
      const p=data.subscriptions.find(x=>x.id===id);
      if(!p || pennies(p.paid)<amt) return 'رصيد الاشتراك يحتاج إلى مراجعة قبل الإلغاء.';
    }
    const before=structuredClone(row);
    applyAllocations(data,allocated,new Map());
    Object.assign(row,{status:'void',voidReason:why,voidBy:api.employee,voidDate:api.today,revision:row.revision+1});
    api.log('إلغاء سند',voucherNo(row),before,row,voucherScreen(row.flow),{document:{type:row.flow,id:String(row.id),number:voucherNo(row)}});
    for(const id of new Set(row.lines.map(l=>l.child).filter(Boolean))) api.addChildEvent(id,'إلغاء سند '+row.type,voucherNo(row)+' · '+why,'accounts');
    return '';
  }
  function collect(api,data,plan,amount) {
    const f=model(data,api),box=f.boxes.find(x=>x.active && x.id===f.defaults.boxes),method=f.methods.find(x=>x.active && x.id===f.defaults.methods);
    if(!box || !method || method.referenceRequired) return {error:'الدفعة عند التسجيل تحتاج خزينة وطريقة افتراضية دون مرجع إلزامي. سجّل الاشتراك بدفعة 0 ثم افتح سند القبض لإدخال تفاصيل التحصيل.'};
    return post({api,data,branch:api.branch},{flow:'receipt',box:box?.id,method:method?.id,date:plan.date,requestId:'initial:'+plan.id,
      notes:'دفعة عند تسجيل الاشتراك',lines:[{account:childKey(plan.child),subscription:plan.id,cents:pennies(amount),note:plan.plan}]});
  }
  function financialSummary(data,api,match,child='') {
    model(data,api);
    const totals={receipt:0,payment:0};
    for(const row of activeRows(data).filter(match)) {
      for(const l of row.lines) if(!child || l.child===child) totals[row.flow]+=l.cents;
    }
    return {receipt:totals.receipt/100,payment:totals.payment/100};
  }
  function el(tag,value,cls) {
    const node=document.createElement(tag);
    if(value!=null) node.textContent=text(value);
    if(cls) node.className=cls;
    return node;
  }
  function button(label,callback,style='op-secondary',type='button') {
    const b=el('button',label,style); b.type=type;
    if(callback) b.addEventListener('click',callback);
    return b;
  }
  function link(ctx,label,path,style='op-link') {
    const a=el('a',label,style),route='accounts'+(path?'/'+path:'');
    a.href='#'+route;
    a.addEventListener('click',e=>{if(!e.altKey&&!e.ctrlKey&&!e.shiftKey&&!e.metaKey){e.preventDefault();ctx.api.go(route);}});
    return a;
  }
  function panel(host,title) {
    const p=el('section',null,'op-section fin-section');
    if(title) p.append(el('h2',title));
    host.append(p); return p;
  }
  function input(name,type='text',value='') {
    const n=el('input'); n.name=name; n.type=type; n.value=value;
    if(['date','number'].includes(type)) {n.dir='ltr';n.lang='en-GB';}
    if(type==='number') {n.inputMode='decimal';n.step='0.01';n.min='0.01';}
    return n;
  }
  function choices(name,items,value='') {
    const n=el('select');n.name=name;
    for(const [val,label] of items) {const opt=el('option',label);opt.value=val;n.append(opt);}
    if(items.some(i=>i[0]===value)) n.value=value;
    return n;
  }
  function field(host,label,control,required=false) {
    const item=el('label',null,'op-field');item.append(el('span',label),control);control.required=required;host.append(item);return control;
  }
  function disclosure(host,caption) {
    const d=el('details',null,'fin-details');d.append(el('summary',caption));host.append(d);return d;
  }
  function alert(host) {
    const p=el('p',null,'op-error');p.setAttribute('role','alert');p.hidden=true;host.append(p);
    return msg=>{p.textContent=msg;p.hidden=!msg;if(msg) p.scrollIntoView?.({block:'nearest'});};
  }
  function pair(host,label,val) {const box=el('div');box.append(el('dt',label),el('dd',val));host.append(box);}
  function facts(host,pairs) {const dl=el('dl',null,'fin-facts');for(const [k,v] of pairs)pair(dl,k,v);host.append(dl);}
  function note(host,msg) {host.append(el('p',msg,'op-empty'));}
  function available(ctx,page) {
    const key={...saveGrant,ledger:'financeReports',reports:'financeReports',dues:'financeReports',config:'financeSettings',print:'voucherPrint'}[page];
    if(Object.hasOwn(kind,page))return ctx.api.can(voucherScreen(page),false);
    if(page==='dues') return financeOpen(ctx.api) && ctx.api.can('accounts/dues',false) && ctx.api.can('subscriptions',false);
    return can(ctx.api,key);
  }
  function home(ctx) {
    const {host,data}=ctx, directory=panel(host),nav=el('nav',null,'fin-menu');nav.setAttribute('aria-label','الحسابات');
    for(const [id,label] of Object.entries(pages)) if(available(ctx,id)) nav.append(link(ctx,label,id));
    directory.append(nav);
    if(available(ctx,'reports')) {
      const balance=panel(host,'حركة الخزائن');
      const sums=financialSummary(data,ctx.api,()=>true);
      facts(balance,[['إجمالي القبض',cash(pennies(sums.receipt))],['إجمالي الصرف',cash(pennies(sums.payment))],['صافي الحركة',cash(pennies(sums.receipt)-pennies(sums.payment))]]);
    }
  }
  const voucherIcons={
    first:[512,"M471 169Q480 179 480 192Q480 205 471 215L311 375Q301 384 288 384Q275 384 265 375Q256 365 256 352Q256 339 265 329L403 192L265 55Q256 45 256 32Q256 19 265 9Q275 0 288 0Q301 0 311 9L471 169ZM119 9 279 169Q288 179 288 192Q288 205 279 215L119 375Q109 384 96 384Q83 384 73 375Q64 365 64 352Q64 339 73 329L211 192L73 55Q64 45 64 32Q64 19 73 9Q83 0 96 0Q109 0 119 9Z"],
    previous:[320,"M279 215Q288 205 288 192Q288 179 279 169L119 9Q109 0 96 0Q83 0 73 9Q64 19 64 32Q64 45 73 55L211 192L73 329Q64 339 64 352Q64 365 73 375Q83 384 96 384Q109 384 119 375L279 215Z"],
    next:[320,"M41 215Q32 205 32 192Q32 179 41 169L201 9Q211 0 224 0Q237 0 247 9Q256 19 256 32Q256 45 247 55L109 192L247 329Q256 339 256 352Q256 365 247 375Q237 384 224 384Q211 384 201 375L41 215Z"],
    last:[512,"M41 215Q32 205 32 192Q32 179 41 169L201 9Q211 0 224 0Q237 0 247 9Q256 19 256 32Q256 45 247 55L109 192L247 329Q256 339 256 352Q256 365 247 375Q237 384 224 384Q211 384 201 375L41 215ZM393 375 233 215Q224 205 224 192Q224 179 233 169L393 9Q403 0 416 0Q429 0 439 9Q448 19 448 32Q448 45 439 55L301 192L439 329Q448 339 448 352Q448 365 439 375Q429 384 416 384Q403 384 393 375Z"],
    search:[512,"M416 240Q415 170 376 117L503 -9Q512 -19 512 -32Q512 -45 503 -55Q493 -64 480 -64Q467 -64 457 -55L331 72Q278 33 208 32Q120 34 61 93Q2 152 0 240Q2 328 61 387Q120 446 208 448Q296 446 355 387Q414 328 416 240ZM208 96Q247 96 280 115Q313 134 333 168Q352 202 352 240Q352 278 333 312Q313 346 280 365Q247 384 208 384Q169 384 136 365Q103 346 83 312Q64 278 64 240Q64 202 83 168Q103 134 136 115Q169 96 208 96Z"],
    receipt:[576,"M312 424V413Q322 412 330 409Q351 402 347 380Q340 359 318 363Q301 368 288 368Q276 368 268 363Q265 361 265 360Q264 360 264 358Q264 357 264 357Q264 357 264 357Q264 357 264 357Q264 356 267 354Q276 350 295 344H296Q314 340 333 329Q357 316 360 284Q358 250 333 235Q323 229 312 227V216Q310 194 288 192Q266 194 264 216V227Q250 231 240 235Q239 235 238 235Q237 236 236 236Q234 237 232 237Q212 246 217 268Q226 288 247 283Q249 282 251 282Q253 281 255 280Q274 273 289 272Q301 272 308 276Q311 278 311 279Q312 280 312 283Q313 284 308 288Q300 293 281 298L279 299Q261 303 242 313Q219 325 216 357Q219 392 244 405Q253 410 264 413V424Q266 446 288 448Q310 446 312 424ZM568 112Q578 98 576 82Q573 66 560 56L433 -38Q397 -64 352 -64H192H32Q18 -64 9 -55Q0 -46 0 -32V32Q0 46 9 55Q18 64 32 64H69L114 100Q149 128 194 128H272H288H352Q366 128 375 119Q384 110 384 96Q384 82 375 73Q366 64 352 64H288H272Q257 63 256 48Q257 33 272 32H393L512 120Q526 130 542 128Q558 125 568 112ZM194 64H193Q193 64 193 64Q193 64 194 64Z"],
    payment:[576,"M0 335V26Q1 -4 27 -16Q92 -38 158 -30Q223 -22 288 -4Q348 13 408 22Q468 30 527 15Q545 11 560 21Q575 30 576 49V358Q575 388 549 400Q484 422 419 414Q353 406 288 388Q228 371 168 363Q108 354 49 369Q30 373 16 364Q1 354 0 335ZM288 96Q254 97 231 124Q209 151 208 192Q209 233 231 260Q254 287 288 288Q322 287 345 260Q367 233 368 192Q367 151 345 124Q322 97 288 96ZM64 96Q91 95 109 77Q127 59 128 32H64V96ZM128 304Q127 277 109 259Q91 241 64 240V304H128ZM512 144V80H448Q449 107 467 125Q485 143 512 144ZM448 352H512V288Q485 289 467 307Q449 325 448 352Z"],
    back:[448,"M439 169Q448 179 448 192Q448 205 439 215L279 375Q269 384 256 384Q243 384 233 375Q224 365 224 352Q224 339 233 329L339 224H32Q18 224 9 215Q0 206 0 192Q0 178 9 169Q18 160 32 160H339L233 55Q224 45 224 32Q224 19 233 9Q243 0 256 0Q269 0 279 9L439 169Z"],
    mode:[512,"M152 410Q167 394 154 376L82 296Q75 288 65 288Q54 288 47 295L7 335Q-7 352 7 369Q24 383 41 369L63 347L118 408Q134 423 152 410ZM152 250Q167 234 154 216L82 136Q75 128 65 128Q54 128 47 135L7 175Q-7 192 7 209Q24 223 41 209L63 187L118 248Q134 263 152 250ZM224 352Q224 366 233 375Q242 384 256 384H480Q494 384 503 375Q512 366 512 352Q512 338 503 329Q494 320 480 320H256Q242 320 233 329Q224 338 224 352ZM224 192Q224 206 233 215Q242 224 256 224H480Q494 224 503 215Q512 206 512 192Q512 178 503 169Q494 160 480 160H256Q242 160 233 169Q224 178 224 192ZM160 32Q160 46 169 55Q178 64 192 64H480Q494 64 503 55Q512 46 512 32Q512 18 503 9Q494 0 480 0H192Q178 0 169 9Q160 18 160 32ZM48 80Q75 79 90 56Q102 32 90 8Q75 -15 48 -16Q21 -15 6 8Q-6 32 6 56Q21 79 48 80Z"],
    direct:[448,"M349 403Q358 426 339 442Q318 455 299 440L43 216Q27 201 34 181Q43 161 64 160H176L99 -19Q90 -42 109 -58Q130 -71 149 -56L405 168Q421 183 414 203Q406 223 384 224H273L349 403Z"],
    date:[448,"M128 448Q142 448 151 439Q160 430 160 416V384H288V416Q288 430 297 439Q306 448 320 448Q334 448 343 439Q352 430 352 416V384H400Q420 383 434 370Q447 356 448 336V288H0V336Q1 356 14 370Q28 383 48 384H96V416Q96 430 105 439Q114 448 128 448ZM0 256H448V-16Q447 -36 434 -50Q420 -63 400 -64H48Q28 -63 14 -50Q1 -36 0 -16V256ZM80 192Q65 191 64 176V80Q65 65 80 64H176Q191 65 192 80V176Q191 191 176 192H80Z"],
    box:[576,"M64 448Q37 447 19 429Q1 411 0 384V32Q1 5 19 -13Q37 -31 64 -32H80L96 -64H160L176 -32H400L416 -64H480L496 -32H512Q539 -31 557 -13Q575 5 576 32V384Q575 411 557 429Q539 447 512 448H64ZM224 128Q269 129 293 168Q315 208 293 248Q269 287 224 288Q179 287 155 248Q133 208 155 168Q179 129 224 128ZM224 368Q267 368 304 347Q341 325 363 288Q384 250 384 208Q384 166 363 128Q341 91 304 69Q267 48 224 48Q181 48 144 69Q107 91 85 128Q64 166 64 208Q64 250 85 288Q107 325 144 347Q181 368 224 368ZM480 227V112Q479 97 464 96Q449 97 448 112V227Q418 239 416 272Q417 292 430 306Q444 319 464 320Q484 319 498 306Q511 292 512 272Q510 239 480 227Z"],
    contact:[512,"M347 423Q353 438 366 444Q380 450 395 447L483 423Q510 413 512 384Q511 259 451 158Q391 57 290 -3Q189 -63 64 -64Q35 -62 25 -35L1 53Q-2 68 4 82Q10 95 25 101L121 141Q148 150 167 129L207 80Q260 105 302 146Q343 188 368 241L319 281Q298 300 307 327L347 423Z"],
    summary:[576,"M256 448H320Q334 448 343 439Q352 430 352 416V352Q352 338 343 329Q334 320 320 320H256Q242 320 233 329Q224 338 224 352V416Q224 430 233 439Q242 448 256 448ZM64 384H192V336Q193 316 206 302Q220 289 240 288H336Q356 289 370 302Q383 316 384 336V384H512Q539 383 557 365Q575 347 576 320V0Q575 -27 557 -45Q539 -63 512 -64H64Q37 -63 19 -45Q1 -27 0 0V320Q1 347 19 365Q37 383 64 384ZM176 11Q177 1 187 0H389Q399 1 400 11Q399 33 384 48Q369 63 347 64H229Q207 63 192 48Q177 33 176 11ZM288 96Q324 97 343 128Q361 160 343 192Q324 223 288 224Q252 223 233 192Q215 160 233 128Q252 97 288 96Z"],
    clear:[384,"M343 297Q352 307 352 320Q352 333 343 343Q333 352 320 352Q307 352 297 343L192 237L87 343Q77 352 64 352Q51 352 41 343Q32 333 32 320Q32 307 41 297L147 192L41 87Q32 77 32 64Q32 51 41 41Q51 32 64 32Q77 32 87 41L192 147L297 41Q307 32 320 32Q333 32 343 41Q352 51 352 64Q352 77 343 87L237 192L343 297Z"],
    tools:[512,"M0 32Q0 18 9 9Q18 0 32 0H87Q96 -22 116 -35Q135 -48 160 -48Q185 -48 204 -35Q224 -22 233 0H480Q494 0 503 9Q512 18 512 32Q512 46 503 55Q494 64 480 64H233Q224 86 204 99Q185 112 160 112Q135 112 116 99Q96 86 87 64H32Q18 64 9 55Q0 46 0 32ZM128 32Q128 46 137 55Q146 64 160 64Q174 64 183 55Q192 46 192 32Q192 18 183 9Q174 0 160 0Q146 0 137 9Q128 18 128 32ZM320 192Q320 206 329 215Q338 224 352 224Q366 224 375 215Q384 206 384 192Q384 178 375 169Q366 160 352 160Q338 160 329 169Q320 178 320 192ZM352 272Q327 272 308 259Q288 246 279 224H32Q18 224 9 215Q0 206 0 192Q0 178 9 169Q18 160 32 160H279Q288 138 308 125Q327 112 352 112Q377 112 396 125Q416 138 425 160H480Q494 160 503 169Q512 178 512 192Q512 206 503 215Q494 224 480 224H425Q416 246 396 259Q377 272 352 272ZM192 320Q178 320 169 329Q160 338 160 352Q160 366 169 375Q178 384 192 384Q206 384 215 375Q224 366 224 352Q224 338 215 329Q206 320 192 320ZM265 384Q256 406 236 419Q217 432 192 432Q167 432 148 419Q128 406 119 384H32Q18 384 9 375Q0 366 0 352Q0 338 9 329Q18 320 32 320H119Q128 298 148 285Q167 272 192 272Q217 272 236 285Q256 298 265 320H480Q494 320 503 329Q512 338 512 352Q512 366 503 375Q494 384 480 384H265Z"],
    add:[448,"M256 368Q256 382 247 391Q238 400 224 400Q210 400 201 391Q192 382 192 368V224H48Q34 224 25 215Q16 206 16 192Q16 178 25 169Q34 160 48 160H192V16Q192 2 201 -7Q210 -16 224 -16Q238 -16 247 -7Q256 2 256 16V160H400Q414 160 423 169Q432 178 432 192Q432 206 423 215Q414 224 400 224H256V368Z"],
    save:[448,"M64 416Q37 415 19 397Q1 379 0 352V32Q1 5 19 -13Q37 -31 64 -32H384Q411 -31 429 -13Q447 5 448 32V275Q448 301 429 320L352 397Q333 416 307 416H64ZM64 320Q64 334 73 343Q82 352 96 352H288Q302 352 311 343Q320 334 320 320V256Q320 242 311 233Q302 224 288 224H96Q82 224 73 233Q64 242 64 256V320ZM224 160Q260 159 279 128Q297 96 279 64Q260 33 224 32Q188 33 169 64Q151 96 169 128Q188 159 224 160Z"],
    saveNew:[576,"M0 384Q1 411 19 429Q37 447 64 448H224V320Q224 306 233 297Q242 288 256 288H384V249Q328 233 292 187Q257 142 256 80Q256 35 276 -2Q296 -39 330 -63Q325 -64 320 -64H64Q37 -63 19 -45Q1 -27 0 0V384ZM384 320H256V448L384 320ZM432 224Q471 224 504 205Q537 186 557 152Q576 118 576 80Q576 42 557 8Q537 -26 504 -45Q471 -64 432 -64Q393 -64 360 -45Q327 -26 307 8Q288 42 288 80Q288 118 307 152Q327 186 360 205Q393 224 432 224ZM448 144Q447 159 432 160Q417 159 416 144V96H368Q353 95 352 80Q353 65 368 64H416V16Q417 1 432 0Q447 1 448 16V64H496Q511 65 512 80Q511 95 496 96H448V144Z"],
    new:[384,"M0 384Q1 411 19 429Q37 447 64 448H224V320Q224 306 233 297Q242 288 256 288H384V0Q383 -27 365 -45Q347 -63 320 -64H64Q37 -63 19 -45Q1 -27 0 0V384ZM384 320H256V448L384 320Z"],
    print:[512,"M128 448Q101 447 83 429Q65 411 64 384V288H128V384H355L384 355V288H448V355Q448 381 429 400L400 429Q381 448 355 448H128ZM384 96V64V0H128V64V80V96H384ZM448 64H480Q494 64 503 73Q512 82 512 96V192Q511 219 493 237Q475 255 448 256H64Q37 255 19 237Q1 219 0 192V96Q0 82 9 73Q18 64 32 64H64V0Q65 -27 83 -45Q101 -63 128 -64H384Q411 -63 429 -45Q447 -27 448 0V64ZM432 200Q454 198 456 176Q454 154 432 152Q410 154 408 176Q410 198 432 200Z"],
    void:[448,"M135 430Q144 447 164 448H284Q304 447 313 430L320 416H416Q430 416 439 407Q448 398 448 384Q448 370 439 361Q430 352 416 352H32Q18 352 9 361Q0 370 0 384Q0 398 9 407Q18 416 32 416H128L135 430ZM32 320H416V0Q415 -27 397 -45Q379 -63 352 -64H96Q69 -63 51 -45Q33 -27 32 0V320ZM128 256Q113 255 112 240V16Q113 1 128 0Q143 1 144 16V240Q143 255 128 256ZM224 256Q209 255 208 240V16Q209 1 224 0Q239 1 240 16V240Q239 255 224 256ZM320 256Q305 255 304 240V16Q305 1 320 0Q335 1 336 16V240Q335 255 320 256Z"],
    table:[512,"M0 352Q1 379 19 397Q37 415 64 416H448Q475 415 493 397Q511 379 512 352V32Q511 5 493 -13Q475 -31 448 -32H64Q37 -31 19 -13Q1 5 0 32V352ZM64 352V288H128V352H64ZM448 352H192V288H448V352ZM64 224V160H128V224H64ZM448 224H192V160H448V224ZM64 96V32H128V96H64ZM448 96H192V32H448V96Z"]
  };
  function glyph(name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path'),[width,outline]=voucherIcons[name];
    svg.setAttribute('viewBox','0 0 '+width+' 512');svg.setAttribute('aria-hidden','true');svg.classList.add('fin-icon');
    path.setAttribute('transform','translate(0 448) scale(1 -1)');path.setAttribute('d',outline);svg.append(path);return svg;
  }
  function tool(label,icon,click,style='fin-tool',showLabel=false) {
    const b=button('',click,style);b.title=label;b.setAttribute('aria-label',label);b.append(glyph(icon));
    if(showLabel) b.append(el('span',label));
    return b;
  }
  function popup(ctx,title,body) {
    const d=el('dialog',null,'fin-dialog'),h=el('h2',title),top=el('header'),content=el('div',null,'fin-dialog-body');
    d.setAttribute('aria-label',title);top.append(h,tool('إغلاق','clear',()=>d.close()));d.append(top,content);ctx.host.append(d);
    const opener=document.activeElement;
    d.addEventListener('close',()=>{d.remove();if(opener?.isConnected)opener.focus();},{once:true});
    body(content,d); d.showModal();return d;
  }
  const units=['','واحد','اثنان','ثلاثة','أربعة','خمسة','ستة','سبعة','ثمانية','تسعة','عشرة','أحد عشر','اثنا عشر','ثلاثة عشر','أربعة عشر','خمسة عشر','ستة عشر','سبعة عشر','ثمانية عشر','تسعة عشر'];
  const tens=['','عشرة','عشرون','ثلاثون','أربعون','خمسون','ستون','سبعون','ثمانون','تسعون'];
  const hundreds=['','مائة','مائتان','ثلاثمائة','أربعمائة','خمسمائة','ستمائة','سبعمائة','ثمانمائة','تسعمائة'];
  const scales=[[],['ألف','ألفان','آلاف'],['مليون','مليونان','ملايين'],['مليار','ملياران','مليارات'],['تريليون','تريليونان','تريليونات']];
  function inWords(value) {
    const result=[];
    for(let part=0;value;part++,value=Math.floor(value/1000)) {
      const chunk=value%1000,rest=chunk%100;if(!chunk)continue;
      const small=rest<20?units[rest]:[units[rest%10],tens[Math.floor(rest/10)]].filter(Boolean).join(' و');
      let word=[hundreds[Math.floor(chunk/100)],small].filter(Boolean).join(' و');
      if(part){const [one,two,many]=scales[part];word=chunk===1?one:chunk===2?two:word+' '+(chunk<11?many:one);}
      result.unshift(word);
    }
    return result.join(' و') || 'صفر';
  }
  function tafqeet(amt,prefs) {
    if(!Number.isSafeInteger(amt) || amt<0)return '';
    const whole=Math.floor(amt/100),fraction=amt%100,words=[];
    if(whole || !fraction)words.push(inWords(whole)+' '+prefs.currency);
    if(fraction)words.push(inWords(fraction)+' '+prefs.fraction);
    return words.join(' و')+' فقط لا غير';
  }
  function journalButton(ctx,row,container) {
    if(!row || !window.PalmAccounting?.entryFor)return;
    let r;try{r=window.PalmAccounting.entryFor(ctx.api,row);}catch(e){r={none:true,reason:'تعذّر قراءة القيد'};}
    if(r.denied)return;
    const b=tool('قيد اليومية','table',()=>ctx.api.go('accounting/entries/'+encodeURIComponent(r.id)),'fin-tool',true);
    b.disabled=Boolean(r.none);
    b.title=r.none?r.reason:'قيد اليومية · نوع '+r.typeCode+' · رقم '+r.number;
    container.append(b);
  }
  function documentButtons(ctx,row,container,opts) {
    const {api}=ctx,tools=window.PalmDocumentTools;
    if(!(opts&&opts.noJournal))journalButton(ctx,row,container);
    if(!tools || !row || !api.can(voucherScreen(row.flow),false))return;
    const permission=voucherScreen(row.flow);
    const descriptor=voucherDescriptor(ctx,row);
    if(voucherAction(api,row.flow,'print') && voucherAction(api,row.flow,'share'))
      container.append(tool('مشاركة','print',()=>shareVoucher(ctx,row),'fin-tool',true));
    if(voucherAction(api,row.flow,'history') && api.can('audit',false))
      container.append(tool('الرقابة','summary',()=>tools.open('audit',api,descriptor),'fin-tool',true));
  }
  function voucherDescriptor({api,data},row) {
    return {voucher:row,type:row.flow,id:String(row.id),number:voucherNo(row),branchKey:api.branchKey,currency:model(data,api).voucherPrefs.currency,
      onOfficial:()=>api.go('accounts/print/'+row.id),onThermal:()=>api.go('accounts/print/'+row.id+'/thermal')};
  }
  function shareVoucher(ctx,row) {
    if(voucherAction(ctx.api,row.flow,'print') && voucherAction(ctx.api,row.flow,'share'))
      window.PalmDocumentTools?.open('share',ctx.api,voucherDescriptor(ctx,row));
  }
  function voucherBar(ctx,flow,existing,leave=action=>action()) {
    const {host,api,data}=ctx,bar=el('header',null,'fin-vhead'),head=el('div',null,'fin-doc'),nav=el('nav',null,'fin-nav');
    nav.setAttribute('aria-label','التنقل في سندات '+kind[flow]);
    const title=el('h1',pages[flow]);
    const number=el('bdi',existing?voucherNo(existing):'—','fin-num');
    number.setAttribute('aria-label',existing?'رقم السند '+voucherNo(existing):'سند جديد');
    const status=existing?.status==='void'?'ملغى':existing?.reviewed===true?'مراجَع':existing?'مسجّل':'جديد';
    const badge=el('span',status,'fin-state');badge.dataset.state=existing?.status==='void'?'void':existing?.reviewed?'reviewed':'open';
    const identity=el('div',null,'fin-identity');identity.append(title,el('small',api.branch));
    head.append(tool('الرجوع','back',()=>leave(()=>api.go(api.can('accounts',false)?'accounts':'areas'))),identity,badge,
      tool('القائمة الشاملة','tools',()=>document.getElementById('menuTrigger')?.click(),'fin-tool fin-doc-menu'));
    const rows=data.cash.filter(v=>v.flow===flow).sort((a,b)=>a.no-b.no),i=existing?rows.findIndex(v=>v.id===existing.id):rows.length;
    const open=row=>leave(()=>api.go('accounts/view/'+row.id));
    const navButton=(name,icon,index)=>{
      const control=tool(name,icon,()=>open(rows[index]),'nav-chip');
      control.disabled=!rows[index] || rows[index]===existing;
      return control;
    };
    nav.append(navButton('أول سند','first',0),navButton('السند السابق','previous',i-1),number,
      navButton('السند التالي','next',i+1),navButton('آخر سند','last',rows.length-1));
    const search=()=>leave(()=>api.go('accounts/search/'+flow));
    nav.append(tool('بحث السندات (F3)','search',search,'nav-chip fin-search'));
    host.append(bar);bar.append(head,nav);
    return search;
  }
  function actionBar(parent) {
    const footer=el('footer',null,'footer-toolbar-pro'),actions=el('div',null,'fin-actions');
    actions.setAttribute('role','group');actions.setAttribute('aria-label','إجراءات السند');
    footer.append(actions);parent.append(footer);
    return actions;
  }
  function cancelVoucher(ctx,row) {
    popup(ctx,'حذف سند '+voucherNo(row),(body,d)=>{
      body.append(el('p','يُلغى أثر السند في الخزينة والقيود ويظل محفوظًا في سجل الرقابة.'));
      const form=el('form',null,'fin-cancel-form');body.append(form);
      const reason=field(form,'سبب الإلغاء',input('reason'),true);reason.maxLength=200;
      const error=alert(form);form.append(button('تأكيد الإلغاء',null,'op-secondary','submit'));
      form.addEventListener('submit',e=>{
        e.preventDefault();if(!form.reportValidity())return;
        const message=cancel(ctx,row,reason.value);
        if(message){error(message);return;}
        d.close();ctx.api.go('accounts/view/'+row.id);
      });
    });
  }
  function reviewVoucher(ctx,row,control) {
    const {api}=ctx,review=row.reviewed!==true,label=review?'مراجعة':'إلغاء المراجعة';
    popup(ctx,label+' سند '+voucherNo(row),(body,d)=>{
      body.append(el('p',review?'بعد المراجعة يلزم إلغاؤها قبل تعديل السند أو حذفه.':'بعد إلغاء المراجعة يقدر الموظف المصرّح له يعدّل السند.'));
      const error=alert(body);
      const confirm=button(label,async()=>{
        if(ctx.branch!==api.branch || !voucherAction(api,row.flow,review?'review':'unreview'))return;
        confirm.disabled=true;control.disabled=true;
        try {
          await window.PalmStore.reviewVoucher(api.branchKey,row.id,row.revision,review);
          row.reviewed=review;row.revision++;
          d.close();
          if(ctx.host.isConnected && ctx.branch===api.branch)api.refresh();
        } catch(e) {
          const message=String(e?.message || '');
          error(message==='pending_changes'?'استنى لحد ما التغييرات الحالية تتم مزامنتها وأعد المحاولة.':
            message.includes('stale_voucher')?'السند اتغيّر. حدّث الصفحة قبل إعادة المحاولة.':'تعذّر تنفيذ الإجراء. راجع الاتصال وصلاحية الإجراء.');
          confirm.disabled=false;control.disabled=false;
        }
      },'op-primary');
      body.append(confirm);
    });
  }
  function voucherForm(ctx,flow,existing,subscription) {
    const {api,data,host}=ctx,f=model(data,api),prefs=f.voucherPrefs;
    const pools={boxes:f.boxes.filter(x=>x.active),methods:f.methods.filter(x=>x.active),accounts:accounts(f,api).filter(x=>x.active)};
    host.classList.add('fin-voucher',flow);host.replaceChildren();
    let hasChanges=()=>false;
    const leave=action=>{
      if(!hasChanges()){action();return;}
      popup(ctx,'تغييرات غير محفوظة',(body,d)=>{
        body.append(el('p','لو خرجت من السند، التغييرات اللي ما اتحفظتش هتضيع.'),
          button('متابعة بدون حفظ',()=>{d.close();action();},'op-primary'));
      });
    };
    const search=voucherBar(ctx,flow,existing,leave);
    const desktop=matchMedia('(min-width:64rem)');
    if(Object.values(pools).some(list=>!list.length)){note(host,'يلزم تعريف خزينة وطريقة دفع وحساب متاح في إعدادات المالية.');return;}
    const title=kind[flow],opts=list=>list.map(x=>[x.id,x.name]),form=el('form',null,'fin-form');form.noValidate=true;
    form.setAttribute('aria-label',pages[flow]);host.append(form);
    const totalCard=el('div',null,'total-display-compact'),totalHead=el('div',null,'fin-total-head'),amountBox=el('div',null,'fin-total-amount'),fig=el('strong',null,'big-financial-num'),words=el('p',null,'fin-words');
    amountBox.append(el('span','إجمالي ال'+title),fig,el('small','ج.م'));totalHead.append(amountBox);totalCard.append(totalHead,words);form.append(totalCard);
    let multi=desktop.matches || (existing?.lines.length || 0)>1;
    const mode=tool('وضع التعدد','mode',toggleMode,'fin-mode',true);totalHead.append(mode);
    const datebox=el('section',null,'vch-card-compact'),dateRow=el('div',null,'fin-dates'),strip=el('div',null,'live-bal-badge');
    form.append(datebox);datebox.append(dateRow,strip);
    const date=field(dateRow,'تاريخ السند',input('date','date',existing?.date || api.today),true);date.max=api.today;
    const box=field(dateRow,'خزينة ال'+title,choices('box',[['','اختر الخزينة'],...opts(pools.boxes)],existing?.box || f.defaults.boxes),true);
    for(const [ctrl,icon,hint] of [
      [date,'date','تاريخ السند هو التاريخ المستخدم في قيد اليومية وكشف الحساب.'],
      [box,'box',flow==='receipt'?'الخزينة التي يضاف إليها المبلغ.':'الخزينة التي يخصم منها المبلغ.']
    ]){
      const label=ctrl.parentElement,caption=label.firstChild;
      const info=tool('توضيح '+caption.textContent,icon,()=>popup(ctx,caption.textContent,section=>section.append(el('p',hint))),'vch-field-hint');
      const group=el('div',null,'vch-hint-field');
      label.before(group);group.append(info,label);
    }
    const treasuryBefore=el('b'),treasuryAfter=el('b');
    for(const [lbl,val] of [['رصيد الخزينة',treasuryBefore],['بعد ال'+title,treasuryAfter]]){const part=el('span',lbl+' ');part.append(val);strip.append(part);}
    const card=el('section',null,'vch-card-compact fin-counterparty'),counter=el('div',null,'fin-account');form.append(card);card.append(counter);
    const partyLabel=window.PalmVoucherWorkspace.partyLabel(flow);
    const account=field(counter,partyLabel,window.PalmVoucherWorkspace.partySelect(flow,pools.accounts));
    account.name='account';
    const acctHistory=el('div',null,'fin-account-history'),cbal=el('p',null,'live-bal-badge'),last=el('p',null,'fin-last');acctHistory.append(cbal,last);card.append(acctHistory);
    const previousRows=()=>activeRows(data).filter(v=>v!==existing);
    const partyHistory=()=>previousRows().filter(r=>r.lines.some(l=>l.account===account.value)).sort((a,b)=>b.date.localeCompare(a.date) || b.no-a.no);
    const partyAmount=r=>r.lines.filter(l=>l.account===account.value).reduce((sum,l)=>sum+l.cents,0);
    function brief(contactOnly=false) {
      const party=pools.accounts.find(a=>a.id===account.value);
      popup(ctx,contactOnly?'اتصال بالطرف':'ملخص حساب الطرف',section=>{
        if(!party){note(section,'اختر حساب الطرف أولًا.');return;}
        section.append(el('h3',party.name));
        const phone=f.contacts[party.id] || '';
        if(contactOnly){
          if(party.child && !api.can('families',false)){note(section,'يتطلب عرض هاتف الأسرة صلاحية متابعة الأسرة.');return;}
          if(phone){const a=el('a',phone,'op-link');a.dir='ltr';a.href='tel:'+phone;section.append(a);}else note(section,'رقم الاتصال غير مسجل لهذا الحساب.');
          return;
        }
        const history=partyHistory();
        facts(section,[['إجمالي القبض',cash(history.filter(r=>r.flow==='receipt').reduce((s,r)=>s+partyAmount(r),0))],['إجمالي الصرف',cash(history.filter(r=>r.flow==='payment').reduce((s,r)=>s+partyAmount(r),0))]]);
        if(party.child && api.can('subscriptions',false))facts(section,[['مستحقات الاشتراكات',cash(data.subscriptions.filter(p=>String(p.child)===party.child).reduce((s,p)=>s+pennies(p.total)-pennies(p.paid),0))]]);
        if(history.length)section.append(el('p','آخر حركة '+voucherNo(history[0])+' · '+history[0].date));
      });
    }
    counter.append(tool('اتصال بالطرف','contact',()=>brief(true),'icon-dot fin-call'),tool('ملخص حساب الطرف','summary',()=>brief(),'icon-dot fin-brief'));
    const amtRow=el('div',null,'fin-amount-row'),amount=input('amount','number');
    amount.placeholder='0';amount.max='999999999.99';amount.id='lineAmount';amount.setAttribute('aria-label','المبلغ بالجنيه');amount.className='amount-input-compact';
    const amountLabel=el('label','المبلغ');amountLabel.htmlFor=amount.id;
    const clear=tool('مسح المبلغ','clear',()=>{amount.value='';totals();amount.focus();},'calc-clear-btn');
    amtRow.append(amountLabel,amount,clear);card.append(amtRow);
    const quick=el('div',null,'fin-quick');quick.setAttribute('aria-label','زيادة المبلغ');card.append(quick);
    for(const value of prefs.quick){
      const b=button('+'+value,()=>{amount.value=String(((pennies(amount.value)||0)+pennies(value))/100);totals();},'quick-chip');b.dir='ltr';quick.append(b);
    }
    const memo=input('lineNote');memo.placeholder='بيان ال'+title+' / الشرح…';memo.maxLength=200;memo.setAttribute('aria-label','بيان الطرف / شرح ال'+title);memo.className='fin-memo';card.append(memo);
    const more=disclosure(card,'تفاصيل إضافية');more.querySelector('summary').prepend(glyph('tools'));const extra=el('div',null,'fin-grid');more.append(extra);
    const staffItems=employees(api).map(person=>[person.id,person.name]);
    const staffOptions=(id,name='')=>id && !staffItems.some(([key])=>key===id)?[[id,name || id],...staffItems]:staffItems;
    const staff=field(extra,'الموظف / المندوب',choices('assignee',[['','بدون تعيين'],...staffOptions(existing?.assignee,existing?.assigneeName)],existing?.assignee));
    staff.parentElement.hidden=staff.options.length===1;
    const manual=field(extra,'رقم الإيصال اليدوي',input('manual','text',existing?.manual || ''));manual.maxLength=30;
    const invoiceRef=field(extra,'مستند مرجعي (اختياري)',input('invoiceRef','text',existing?.invoiceRef || ''));
    invoiceRef.placeholder='رقم المستند عند وجوده';invoiceRef.maxLength=50;
    const notes=field(extra,'ملاحظات السند',input('notes','text',existing?.notes || ''));notes.maxLength=400;
    const plan=field(extra,'اشتراك الطفل (اختياري)',choices('subscription',[['','بدون ربط باشتراك']]));
    const due=el('p',null,'fin-last');extra.append(due);
    const method=field(extra,'طريقة الدفع',choices('method',[['','اختر طريقة الدفع'],...opts(pools.methods)],existing?.method || f.defaults.methods),true);
    const reference=field(extra,'مرجع عملية الدفع',input('reference','text',existing?.reference || ''));reference.maxLength=100;
    const syncRef=()=>{reference.required=!!pools.methods.find(m=>m.id===method.value)?.referenceRequired;reference.parentElement.firstChild.textContent=reference.required?'مرجع عملية الدفع (مطلوب)':'مرجع عملية الدفع';};
    method.addEventListener('change',syncRef);syncRef();
    const lines=[],old=allocations(existing?.lines),requestId=globalThis.crypto?.randomUUID?.() || String(Date.now())+'-'+Math.random().toString(36).slice(2);
    let editing=-1;
    const add=tool('إضافة سطر للسند','add',addLine,'fin-add-line',true);card.append(add);
    const work=el('div',null,'vch-workspace'),movement=el('section',null,'vch-movement');
    work.append(movement);movement.append(card);form.append(work);
    const collection=el('section',null,'vch-card-compact fin-saved-lines'),current=el('h2'),rows=el('div',null,'fin-lines');
    collection.append(current,rows);movement.append(collection);
    if(api.can('financeReports',false))work.append(window.PalmVoucherWorkspace.daily(ctx,flow,date,box,row=>leave(()=>api.go('accounts/view/'+row.id))));
    function showHeaderDetails() {
      for(const control of [method,reference,notes])(desktop.matches?dateRow:extra).append(control.parentElement);
    }
    showHeaderDetails();
    const onResize=()=>{if(form.isConnected)showHeaderDetails();else desktop.removeEventListener('change',onResize);};
    desktop.addEventListener('change',onResize);
    const checkLabel=el('label',null,'fin-check'),negative=input('confirmNegative','checkbox');checkLabel.append(negative,el('span','أؤكد الصرف برصيد خزينة سالب'));form.append(checkLabel);
    const error=alert(form);
    function draft(){
      const line=lines[editing];
      return {account:account.value,cents:pennies(amount.value),subscription:plan.value,note:memo.value,
        assignee:line?.assignee || (editing<0?staff.value:''),assigneeName:line?.assigneeName || (editing<0 && staff.value?staff.selectedOptions[0]?.textContent:''),paper:line?.paper || ''};
    }
    function setParty(subscriptionId='') {
      const allowedPlans=flow==='receipt' && canAllocate(api) && account.value.startsWith('child:');
      const dues=allowedPlans?data.subscriptions.filter(p=>childKey(p.child)===account.value && p.date<=date.value && (pennies(p.total)>pennies(p.paid) || old.has(p.id))):[];
      const options=choices('subscription',[['','بدون ربط باشتراك'],...dues.map(p=>[p.id,p.plan+' · '+p.service+' · '+p.id])],subscriptionId);
      plan.replaceChildren(...Array.from(options.children));plan.value=dues.some(p=>p.id===subscriptionId)?subscriptionId:'';plan.parentElement.hidden=!allowedPlans;
      due.hidden=true;if(plan.value)more.open=true;totals();
    }
    function fill(line={}) {account.value=line.account || '';amount.value=line.cents!=null?String(line.cents/100):'';memo.value=line.note || '';setParty(line.subscription);}
    function totals() {
      const committed=lines.reduce((s,l)=>s+(l.cents||0),0),draftCents=Number.isFinite(pennies(amount.value))?pennies(amount.value):0,total=multi?committed:draftCents;
      fig.textContent=number.format(total/100);words.textContent=tafqeet(Math.max(0,total),prefs);
      const before=totalMovement(previousRows().filter(v=>v.date<=date.value),box.value)+(window.PalmAccounting?.otherCash(data,box.value,date.value)||0),after=before+(flow==='receipt'?total:-total);
      treasuryBefore.textContent=cash(before);treasuryAfter.textContent=cash(after);strip.hidden=!box.value;
      checkLabel.hidden=flow!=='payment' || after>=0;if(checkLabel.hidden)negative.checked=false;
      strip.classList.toggle('vch-cash-short',!checkLabel.hidden);
      acctHistory.hidden=!account.value;
      if(account.value){
        const history=partyHistory(),net=history.reduce((s,r)=>s+signed(r)*partyAmount(r),0);
        const movement=multi?lines.filter(l=>l.account===account.value).reduce((s,l)=>s+l.cents,0):draftCents;
        cbal.textContent='صافي حركة الطرف قبل ال'+title+' '+cash(net)+' · بعد ال'+title+' '+cash(net+(flow==='receipt'?movement:-movement));
        last.hidden=!history.length;last.textContent=history.length?'آخر حركة '+voucherNo(history[0])+' · '+cash(partyAmount(history[0]))+' · '+history[0].date:'';
      }
      const p=data.subscriptions.find(p=>p.id===plan.value);due.hidden=!p;
      if(p)due.textContent='المتبقي على الاشتراك '+cash(pennies(p.total)-pennies(p.paid)+(old.get(p.id)||0));
    }
    const lineTools=window.PalmVoucherWorkspace.lineEditor({
      ctx,flow,collection,lines,pools,staffOptions,amount,box,prefs,old,number,cash,
      enterMode:()=>{if(!multi){const value=draft();if(value.account || value.cents || value.note)lines.push(value);fill();multi=true;}},
      hasDraft:()=>editing>=0 || Boolean(account.value || amount.value || memo.value),
      error,refresh:()=>drawLines(),changed:totals
    });
    function drawLines() {
      mode.lastChild.textContent=multi?title+' مباشر':'وضع التعدد';mode.setAttribute('aria-label',mode.lastChild.textContent);mode.setAttribute('aria-pressed',String(multi));
      add.hidden=!multi;collection.hidden=!multi;current.replaceChildren(glyph('table'),document.createTextNode(' السطور الحالية '),el('b',lines.length));
      rows.replaceChildren();for(const [i,l] of lines.entries()){
        const row=el('div',null,'fin-line-item');row.append(el('strong',pools.accounts.find(a=>a.id===l.account)?.name || l.accountName),el('b',cash(l.cents)));
        if(l.note)row.append(el('small',l.note));
        row.append(button('تعديل',()=>{if(editing!==-1 || account.value || amount.value || memo.value){error('أكمل السطر الجاري أو أفرغه أولًا.');return;}editing=i;fill(l);add.lastChild.textContent='تثبيت تعديل السطر';account.focus();},'op-link'),button('حذف',()=>{if(editing===i){editing=-1;fill();}else if(editing>i)editing--;lines.splice(i,1);drawLines();totals();},'op-link'));rows.append(row);
      }
      lineTools.draw();if(editing<0)add.lastChild.textContent='إضافة سطر للسند';totals();
    }
    function addLine() {
      const value=draft();
      if(!value.account || !Number.isSafeInteger(value.cents) || value.cents<=0 || !amount.validity.valid){error('اختر الطرف وأدخل مبلغًا صحيحًا قبل إضافة السطر.');return;}
      if(editing>=0)lines[editing]=value;else lines.push(value);editing=-1;fill();error('');drawLines();account.focus();
    }
    function toggleMode() {
      if(multi && (lines.length>1 || (lines.length && editing<0 && (account.value || amount.value || memo.value)))){error('أبقِ سطرًا واحدًا فقط للانتقال إلى الوضع المباشر.');return;}
      if(multi && lines.length){const lastLine=editing>=0?draft():lines[0];lines.length=0;editing=-1;fill(lastLine);}
      multi=!multi;error('');drawLines();
    }
    account.addEventListener('change',()=>setParty());plan.addEventListener('change',totals);amount.addEventListener('input',totals);box.addEventListener('change',totals);date.addEventListener('change',()=>setParty(plan.value));
    const initial=existing?.lines || (subscription?[{account:childKey(subscription.child),subscription:subscription.id,cents:pennies(subscription.total)-pennies(subscription.paid),note:subscription.plan}]:[]);
    if(multi)lines.push(...initial.map(l=>({...l})));fill(multi?{}:initial[0]);drawLines();
    if(desktop.matches && !initial.length){lines.push({account:'',cents:0,note:''});drawLines();}
    const snapshot=()=>JSON.stringify([multi,editing,lines,date.value,box.value,method.value,reference.value,
      manual.value,invoiceRef.value,staff.value,notes.value,draft(),negative.checked]);
    const baseline=snapshot();
    hasChanges=()=>snapshot()!==baseline;
    const footer=actionBar(form);
    const save=tool(existing?'حفظ التعديل':'حفظ','save',null,'fin-save',true);save.type='submit';
    const newOne=()=>api.go('accounts/'+flow);
    const reset=()=>leave(existing?()=>api.go('accounts/view/'+existing.id):newOne);
    const saveNew=tool('حفظ وجديد','saveNew',null,'fin-tool fin-save-new',true);saveNew.type='submit';saveNew.value='new';
    function toolsMenu(){popup(ctx,'الأدوات والخيارات',(body,d)=>{
      const grid=el('div',null,'fin-tools-grid');body.append(grid);
      for(const [name,icon,action] of [[mode.lastChild.textContent,'mode',toggleMode],['تفاصيل إضافية','tools',()=>{more.open=!more.open;}],['اتصال بالطرف','contact',()=>brief(true)],['ملخص الحساب','summary',()=>brief()],['بحث المستندات','search',search]])grid.append(tool(name,icon,()=>{d.close();action();},'fin-tool-tile',true));
    });}
    footer.append(save);
    if(voucherAction(api,flow,'save'))footer.append(saveNew);
    if(existing)footer.append(tool('رجوع للسند','back',reset,'fin-tool',true));
    if(!existing)footer.append(tool('جديد','new',reset,'fin-tool',true));
    footer.append(tool('الأدوات','tools',toolsMenu,'fin-tool',true));
    host.addEventListener('keydown',event=>{
      const key=event.key;
      if(key==='F2' || desktop.matches && key==='F4'){event.preventDefault();reset();}
      if(key==='F5' || !desktop.matches && key==='F3'){event.preventDefault();search();}
      if(desktop.matches && key==='F3'){event.preventDefault();form.requestSubmit(save);}
      if(event.ctrlKey && key==='Enter' && saveNew.isConnected){event.preventDefault();form.requestSubmit(saveNew);}
      if(key==='Enter' && !event.ctrlKey && event.target===amount && multi && event.target.closest('.fin-counterparty')){event.preventDefault();addLine();}
    });
    form.addEventListener('submit',event=>{
      event.preventDefault();if(!form.isConnected || save.disabled)return;
      const invalid=[date,box,method,reference,manual,notes,...(multi?[]:[amount])].find(x=>!x.validity.valid);
      if(invalid){if(more.contains(invalid))more.open=true;invalid.reportValidity();invalid.focus();return;}
      if(desktop.matches && multi){
        const invalidLine=collection.querySelector('.vch-entry-grid input:invalid');
        if(invalidLine){invalidLine.reportValidity();invalidLine.focus();return;}
      }
      if(multi && (editing>=0 || account.value || amount.value || memo.value)){error('أضف السطر الجاري إلى السند قبل الحفظ.');return;}
      const payload=multi?lines.filter(line=>line.account || line.cents || line.note || line.subscription || line.assignee || line.paper):[draft()];
      const result=post(ctx,{flow,requestId,editId:existing?.id,revision:existing?.revision,date:date.value,box:box.value,
        method:method.value,reference:reference.value,manual:manual.value,invoiceRef:invoiceRef.value,assignee:staff.value,notes:notes.value,
        confirmNegative:negative.checked,lines:payload});
      if(result.error){error(result.error);return;}
      save.disabled=true;saveNew.disabled=true;
      if(event.submitter===saveNew && voucherAction(api,flow,'save'))newOne();else api.go('accounts/view/'+result.voucher.id);
    });
  }

  function paper(ctx,row,official) {
    const sheet=el('article',null,'fin-paper');ctx.host.append(sheet);
    const words=row.amountWords || tafqeet(pennies(row.amount),model(ctx.data,ctx.api).voucherPrefs);
    if(official) {
      sheet.append(el('h2','بالم كيدز · '+row.branch),el('h3','سند '+row.type+' · نوع '+voucherType(row)+' · رقم '+voucherNo(row)));
    } else {
      sheet.classList.add('fin-voucher-summary');
      const total=el('div',null,'total-display-compact'),amount=el('div',null,'fin-total-amount');
      amount.append(el('span','إجمالي ال'+row.type),el('strong',number.format(row.amount),'big-financial-num'),el('small','ج.م'));
      total.append(amount,el('p',words,'fin-words'));sheet.append(total);
    }
    if(row.status==='void') sheet.append(el('p','ملغى · '+row.voidDate+' · '+row.voidBy+' · '+row.voidReason,'fin-void'));
    facts(sheet,[['التاريخ',row.date],['الخزينة',row.boxName],['طريقة الدفع',row.methodName],['الموظف',row.actor],
      ...(row.reference?[['مرجع الدفع',row.reference]]:[]),...(row.manual?[['الإيصال اليدوي',row.manual]]:[]),
      ...(row.invoiceRef?[['رقم المستند المرجعي',row.invoiceRef]]:[]),...(row.assigneeName?[['المندوب',row.assigneeName]]:[]),
      ...(row.notes?[['الملاحظات',row.notes]]:[])]);
    const table=el('table',null,'fin-table');table.append(el('caption','بنود السند'));const head=table.createTHead().insertRow();
    const linePrint=!official && voucherAction(ctx.api,row.flow,'print');
    for(const col of [window.PalmVoucherWorkspace.partyLabel(row.flow)+' والبيان','المبلغ',...(linePrint?['إيصال']:[])]) {const th=el('th',col);th.scope='col';head.append(th);}
    const body=table.createTBody();
    for(const [index,line] of row.lines.entries()) {
      const tr=body.insertRow(),cell=tr.insertCell();cell.append(el('strong',line.accountName));
      for(const part of [line.note,line.subscriptionName,line.assigneeName,line.paper].filter(Boolean)) cell.append(el('small',part));
      tr.insertCell().textContent=cash(line.cents);
      if(linePrint)tr.insertCell().append(tool('طباعة سطر '+(index+1)+' · 80 مم','print',
        ()=>ctx.api.go('accounts/print/'+row.id+'/thermal-'+index),'vch-action'));
    }
    sheet.append(table);
    if(official) {
      const total=table.createTFoot().insertRow();total.append(el('th','الإجمالي'),el('td',cash(pennies(row.amount))));
      sheet.append(el('p',words));
      const signatures=el('div',null,'fin-sign');
      signatures.append(el('span',row.flow==='receipt'?'توقيع المسلّم':'توقيع المستلم'),el('span','أمين الخزينة'));sheet.append(signatures);
    }
    return sheet;
  }
  function print(ctx,label,row=null) {
    if(ctx.branch!==ctx.api.branch || !(row?voucherAction(ctx.api,row.flow,'print'):can(ctx.api,'voucherPrint'))) return;
    ctx.api.log('طباعة',label,'','معاينة الطباعة',row?voucherScreen(row.flow):'financeReports',row?{document:{type:row.flow,id:String(row.id),number:voucherNo(row)}}:undefined);window.print();
  }
  function detail(ctx,row,printOnly=false,thermal=false,lineIndex=null) {
    const {host,api}=ctx;
    let controls=null,paperSize=null;
    if(!printOnly) {
      host.classList.add('fin-voucher',row.flow);host.replaceChildren();
      const search=voucherBar(ctx,row.flow,row);
      host.addEventListener('keydown',event=>{
        if(host.querySelector('dialog[open]'))return;
        const actions={F2:'سند جديد',F4:'سند جديد',F6:'حذف',F7:'طباعة',F8:'قيد اليومية'};
        if(event.key==='F3'||event.key==='F5'){event.preventDefault();search();return;}
        const target=[...controls.children].find(button=>button.getAttribute('aria-label')===actions[event.key]);
        if(target && !target.disabled){event.preventDefault();target.click();}
      });
      controls=actionBar(host);
      if(canEdit(api,row))controls.append(tool('تعديل','save',()=>api.go('accounts/edit/'+row.id),'fin-save',true));
      const reviewAction=row.reviewed===true?'unreview':'review';
      if(!row.legacy && row.status!=='void' && !window.PalmPeriods?.isClosed(api,row.date) && voucherAction(api,row.flow,reviewAction)){
        const review=tool(row.reviewed===true?'إلغاء المراجعة':'مراجعة','summary',()=>reviewVoucher(ctx,row,review),'fin-tool fin-review',true);
        controls.append(review);
        if(window.PalmStore.reviewAvailability) {
          review.disabled=true;
          const label=review.title;
          review.title='جارٍ التحقق من إتاحة المراجعة';
          window.PalmStore.reviewAvailability(api.branchKey,voucherScreen(row.flow),row.id).then(available=>{
            review.disabled=!available;
            review.title=available?label:'المراجعة غير متاحة حاليًا';
            if(!available)review.setAttribute('aria-label',label+' · غير متاحة حاليًا');
          });
        }
      }
      if(canCancel(api,row))controls.append(tool('حذف','void',()=>cancelVoucher(ctx,row),'fin-tool fin-delete',true));
      documentButtons(ctx,row,controls);
      if(voucherAction(api,row.flow,'print'))controls.append(tool('طباعة','print',()=>api.go('accounts/print/'+row.id),'fin-tool',true));
      if(voucherAction(api,row.flow,'save'))controls.append(tool('سند جديد','new',()=>api.go(voucherScreen(row.flow)),'fin-tool',true));
      controls.parentElement.hidden=!controls.children.length;
    } else {
      controls=el('div',null,'fin-print-tools');host.append(controls);
      controls.append(button('طباعة السند أو حفظ PDF',()=>print(ctx,'سند '+row.type+' '+voucherNo(row),row),'op-primary'));
      paperSize=field(controls,'تنسيق الورق',choices('paperSize',[['page','مستند A4'],['receipt','إيصال 80 mm']]));
    }
    const selected=lineIndex===null?row.lines:row.lines.slice(lineIndex,lineIndex+1);
    const printable=lineIndex===null?row:{...row,lines:selected,amount:selected[0].cents/100,amountWords:'',
      notes:['بند '+(lineIndex+1)+' من السند',row.notes].filter(Boolean).join(' · ')};
    const sheet=paper(ctx,printable,printOnly);
    if(!printOnly && api.can('financeReports',false)){
      const work=el('div',null,'vch-workspace');
      work.append(sheet,window.PalmVoucherWorkspace.daily(ctx,row.flow,input('summaryDate','date',row.date),input('summaryBox','text',row.box),
        record=>api.go('accounts/view/'+record.id)));
      host.append(work);
    }
    if(printOnly) {
      if(thermal){paperSize.value='receipt';sheet.classList.add('fin-thermal');}
      paperSize.addEventListener('change',()=>sheet.classList.toggle('fin-thermal',paperSize.value==='receipt'));
      const message=[pages[row.flow]+' '+voucherNo(row),row.branch+' · '+row.date,...selected.map(l=>[l.accountName,l.note,cash(l.cents)].filter(Boolean).join(' · ')),'الإجمالي '+cash(pennies(printable.amount)),row.status==='void'?'سند ملغى':''].filter(Boolean).join('\n');
      const status=el('div',null,'fin-share-status');status.setAttribute('role','status');
      controls.append(button('نسخ نص الإشعار',async()=>{
        if(ctx.branch!==api.branch || !voucherAction(api,row.flow,'print'))return;
        try {await navigator.clipboard.writeText(message);status.textContent='تم نسخ نص الإشعار.';}
        catch {const copy=el('textarea');copy.readOnly=true;copy.value=message;copy.setAttribute('aria-label','نص الإشعار للنسخ اليدوي');status.replaceChildren(copy);copy.select();}
      }));
      if(typeof navigator.share==='function') controls.append(button('مشاركة نص الإشعار',async()=>{
        if(ctx.branch!==api.branch || !voucherAction(api,row.flow,'print'))return;
        try {await navigator.share({title:pages[row.flow]+' '+voucherNo(row),text:message});status.textContent='اكتملت المشاركة.';}
        catch(error){if(error.name!=='AbortError')status.textContent='تعذرت المشاركة على هذا الجهاز. يمكنك نسخ نص الإشعار.';}
      }));
      controls.append(status);
    }
  }
  function uniqueChoices(items) {return Array.from(new Map(items).entries());}
  function statement(ctx,report) {
    const {api,data,host}=ctx,f=model(data,api);
    const filter=panel(host,'نطاق العرض'),form=el('form',null,'fin-grid');form.setAttribute('aria-label','تصفية الحركات');filter.append(form);
    const from=field(form,'من تاريخ',input('from','date')),to=field(form,'إلى تاريخ',input('to','date',api.today));
    const box=field(form,'الخزينة',choices('box',[['','كل الخزائن'],...uniqueChoices([...data.cash.map(v=>[v.box,v.boxName]),...f.boxes.map(b=>[b.id,b.name])])]));
    const account=field(form,'حساب الطرف',choices('account',[['','كل الحسابات'],...uniqueChoices([...data.cash.flatMap(v=>v.lines.map(l=>[l.account,l.accountName])),...accounts(f,api).map(a=>[a.id,a.name])])]));
    const flow=field(form,'نوع السند',choices('flow',[['','كل الحركات'],['receipt','قبض'],['payment','صرف']]));
    const query=field(form,'رقم السند أو المرجع',input('q','search'));
    const state=report?null:field(form,'حالة السند',choices('status',[['','كل الحالات'],['active','مسجل'],['void','ملغى']]));
    const error=alert(form);form.append(button('عرض',null,'op-primary','submit'));
    if(report && can(api,'voucherPrint')) host.append(button('طباعة كشف الحركة',()=>print(ctx,'كشف حركة الفرع')));
    const results=el('section',null,report?'fin-paper':'op-section fin-section');host.append(results);
    function show() {
      if(!can(api,'financeReports') || ctx.branch!==api.branch) {results.replaceChildren();return;}
      if(from.value && to.value && from.value>to.value) {results.replaceChildren();error('تاريخ البداية بعد تاريخ النهاية.');return;}
      error('');results.replaceChildren(el('h2',report?'كشف حركة '+ctx.branch:'السندات'));
      const matches=row=>(!box.value || box.value===row.box) && (!account.value || row.lines.some(l=>l.account===account.value));
      const lineAmount=row=>row.lines.filter(l=>!account.value||l.account===account.value).reduce((total,l)=>total+l.cents,0);
      const eligible=data.cash.filter(matches);
      const before=from.value?eligible.filter(v=>v.status!=='void' && v.date<from.value):[];
      const period=eligible.filter(v=>(!from.value || v.date>=from.value) && (!to.value || v.date<=to.value));
      const order=(a,b)=>b.date.localeCompare(a.date) || Number(b.id.slice(1))-Number(a.id.slice(1));
      if(report) {
        const active=period.filter(v=>v.status!=='void'),open=before.reduce((s,v)=>s+signed(v)*lineAmount(v),0);
        const sum=type=>active.filter(v=>v.flow===type).reduce((s,v)=>s+lineAmount(v),0),inc=sum('receipt'),out=sum('payment');
        const selectedName=control=>control.selectedOptions[0]?.textContent || '';
        results.append(el('p',[selectedName(box),selectedName(account),'من '+(from.value || 'أول حركة')+' إلى '+(to.value || 'آخر حركة')].join(' · '),'op-hint'));
        facts(results,[[account.value?'صافي الحركة قبل الفترة':'رصيد أول الفترة',cash(open)],['قبض الفترة',cash(inc)],['صرف الفترة',cash(out)],
          [account.value?'صافي حركة الطرف حتى نهاية الفترة':'رصيد آخر الفترة',cash(open+inc-out)]]);
        if(flow.value || query.value) note(results,'إجماليات الفترة تشمل كل حركات الخزينة والحساب المحددين. التصفية التالية تخص السندات المعروضة.');
      }
      const term=refKey(query.value);
      const rows=period.filter(v=>(!flow.value || v.flow===flow.value) && (report?v.status!=='void':(!state.value || v.status===state.value)) &&
        (!term || [voucherNo(v),v.reference,v.manual,v.notes,v.id,...v.lines.map(l=>l.accountName)].some(x=>refKey(x).includes(term)))).sort(order);
      if(!rows.length) note(results,'لا توجد سندات لهذه الاختيارات.');
      for(const v of rows) {
        const card=el('article',null,'fin-entry'),identity='سند '+v.type+' · نوع '+voucherType(v)+' · رقم '+voucherNo(v),amount=cash(lineAmount(v));
        const title=el('h3');title.append(link(ctx,identity,'view/'+v.id));card.append(title,el('strong',amount));
        card.append(el('p',v.date+' · '+v.boxName+' · '+(v.status==='void'?'ملغى':v.methodName)));results.append(card);
      }
    }
    form.addEventListener('submit',e=>{e.preventDefault();if(form.reportValidity())show();});show();
  }
  function dues(ctx) {
    const {api,data,host}=ctx;
    const filters=panel(host,'البحث في المستحقات'),search=field(filters,'اسم الطفل أو الاشتراك',input('search','search'));
    const result=panel(host);
    function draw() {
      result.replaceChildren(el('h2','اشتراكات لها رصيد'));
      const term=refKey(search.value);
      const plans=data.subscriptions.filter(p=>pennies(p.total)>pennies(p.paid)).map(p=>({plan:p,child:api.children.find(c=>String(c.id)===String(p.child))})).filter(x=>x.child && refKey(x.child.name+' '+x.plan.plan+' '+x.plan.service+' '+x.plan.id).includes(term));
      facts(result,[['المتبقي',cash(plans.reduce((s,{plan:p})=>s+pennies(p.total)-pennies(p.paid),0))]]);
      if(!plans.length) note(result,'لا توجد مستحقات مطابقة.');
      for(const {plan:p,child:c} of plans) {
        const item=el('article',null,'fin-entry');item.append(el('h3',c.name),el('strong',cash(pennies(p.total)-pennies(p.paid))),el('p',p.plan+' · '+p.service+' · '+p.date));
        if(can(api,'voucherReceipt')) item.append(link(ctx,'تحصيل بسند قبض','receipt/'+p.id));result.append(item);
      }
    }
    search.addEventListener('input',draw);draw();
  }
  function config(ctx) {
    const {host,api,data}=ctx,f=model(data,api);
    for(const [key,title] of Object.entries(groups)) {
      const sec=panel(host,title);
      function edit(item) {
        const d=disclosure(sec,item?item.name+(item.active?'':' · موقوف'):'إضافة تعريف'),form=el('form',null,'fin-grid');d.append(form);
        const name=field(form,'الاسم',input('name','text',item?.name || ''),true);name.maxLength=80;
        const enabled=field(form,'الحالة',choices('enabled',[['on','متاح'],['off','موقوف']],item?.active===false?'off':'on'));
        const reference=key==='methods'?field(form,'مرجع عملية الدفع',choices('reference',[['no','اختياري'],['yes','إلزامي']],item?.referenceRequired?'yes':'no')):null;
        const preferred=key!=='accounts'?field(form,'الاختيار الافتراضي للفرع',choices('preferred',[['no','لا'],['yes','نعم']],item && f.defaults[key]===item.id?'yes':'no')):null;
        const error=alert(form);form.append(button('حفظ التعريف',null,'op-primary','submit'));
        form.addEventListener('submit',event=>{
          event.preventDefault();
          if(!form.isConnected || !form.reportValidity()) return;
          if(!can(api,'financeSettings') || api.branch!==ctx.branch) {error('صلاحية إعدادات المالية غير متاحة.');return;}
          const label=text(name.value);
          if(!label || f[key].some(x=>x!==item && refKey(x.name)===refKey(label))) {error('أدخل اسمًا مختلفًا عن التعريفات الحالية.');return;}
          if(preferred?.value==='yes' && enabled.value!=='on') {error('التعريف الافتراضي يجب أن يكون متاحًا.');return;}
          const prev=item?{item:structuredClone(item),preferred:f.defaults[key] || ''}:'',entry=item || {id:nextId(data,key[0])};
          Object.assign(entry,{name:label,active:enabled.value==='on'});
          if(reference) entry.referenceRequired=reference.value==='yes';
          if(!item) f[key].push(entry);
          if(preferred?.value==='yes') f.defaults[key]=entry.id;
          else if(preferred && f.defaults[key]===entry.id) f.defaults[key]='';
          api.log(item?'تعديل تعريف مالي':'إضافة تعريف مالي',title,prev,{item:entry,preferred:f.defaults[key] || ''});api.refresh();
        });
      }
      for(const item of f[key]) edit(item);
      edit(null);
    }
    const display=panel(host,'إعدادات السند'),options=el('form',null,'fin-grid');display.append(options);
    const quick=field(options,'أزرار زيادة المبلغ بالجنيه',input('quickValues','text',f.voucherPrefs.quick.join(', ')),true);
    const currency=field(options,'اسم العملة بالحروف',input('currency','text',f.voucherPrefs.currency),true),fraction=field(options,'اسم وحدة الكسر',input('fraction','text',f.voucherPrefs.fraction),true);
    currency.maxLength=30;fraction.maxLength=30;quick.maxLength=160;
    const problem=alert(options);options.append(button('حفظ إعدادات السند',null,'op-primary','submit'));
    options.addEventListener('submit',evt=>{
      evt.preventDefault();if(!options.isConnected || !options.reportValidity())return;
      if(!can(api,'financeSettings') || api.branch!==ctx.branch){problem('تعذّر تعديل إعدادات هذا الفرع.');return;}
      const bits=text(quick.value).split(/[,،\s]+/).filter(Boolean),values=bits.map(Number);
      if(!values.length || values.length>12 || values.some((v,i)=>!/^\d+(\.\d{1,2})?$/.test(bits[i]) || v<=0 || v>999999999.99) || new Set(values).size!==values.length || !text(currency.value) || !text(fraction.value)){problem('اكتب من 1 إلى 12 مبلغًا موجبًا مختلفًا يفصلها فراغ أو فاصلة، واسمًا للعملة والكسر.');return;}
      const before=structuredClone(f.voucherPrefs);f.voucherPrefs={quick:values,currency:text(currency.value),fraction:text(fraction.value)};
      api.log('تعديل إعدادات السند','الحسابات',before,structuredClone(f.voucherPrefs));api.refresh();
    });
    const telBox=panel(host,'اتصال بأطراف السند'),contact=el('form',null,'fin-grid');telBox.append(contact);
    const account=field(contact,'حساب الطرف',choices('contactAccount',accounts(f,api).filter(a=>!a.child || api.can('families',false)).map(x=>[x.id,x.name])),true),phone=field(contact,'رقم الاتصال',input('phone','tel',f.contacts[account.value] || ''));
    phone.maxLength=20;account.addEventListener('change',()=>phone.value=f.contacts[account.value] || '');
    const er=alert(contact);contact.append(button('حفظ رقم الاتصال',null,'op-primary','submit'));contact.addEventListener('submit',evt=>{
      evt.preventDefault();if(!contact.isConnected || !contact.reportValidity())return;
      if(!can(api,'financeSettings') || api.branch!==ctx.branch || !accounts(f,api).some(a=>a.id===account.value && (!a.child || api.can('families',false)))){er('صلاحية تعديل هذا الطرف غير متاحة.');return;}
      const value=text(phone.value).replace(/[\s()-]/g,'');if(value && !/^\+?\d{5,15}$/.test(value)){er('أدخل رقمًا صالحًا من 5 إلى 15 رقمًا.');return;}
      const before=f.contacts[account.value] || '';f.contacts[account.value]=value;api.log('تعديل وسيلة اتصال مالية',account.selectedOptions[0].textContent,before,value);api.refresh();
    });
  }
  function render(path,root,api,data) {
    root.replaceChildren();
    const [base,page='',id='',extra]=path.split('/'),wrapper=el('div',null,'op-page fin-page');
    root.append(wrapper);const ctx={root,host:wrapper,branch:api.branch,api,data};
    const title=pages[page] || ({view:'تفاصيل السند',print:'طباعة السند',edit:'تعديل السند'})[page] || 'حسابات الفرع';
    wrapper.append(el('h1',title));
    const deny=()=>note(wrapper,'هذه الشاشة غير متاحة ضمن صلاحيات الموظف في الفرع الحالي.');
    const thermalLine=extra?.match(/^thermal-(\d+)$/),lineIndex=thermalLine?Number(thermalLine[1]):null;
    if(base!=='accounts' || !can(api) || path.split('/').length>4 ||
      (extra!==undefined && !(page==='print' && (extra==='thermal' || thermalLine)))) {deny();return;}
    model(data,api);wrapper.classList.toggle('fin-no-print',!can(api,'voucherPrint'));
    const row=['view','print','edit'].includes(page)?data.cash.find(v=>v.id===id):null;
    if(!page){home(ctx);return;}
    if(page==='search'){
      if(!Object.hasOwn(kind,id) || !available(ctx,id) || extra!==undefined){deny();return;}
      if(voucherAction(api,id,'print'))wrapper.classList.remove('fin-no-print');
      window.PalmVoucherWorkspace.search(ctx,id,voucher=>shareVoucher(ctx,voucher));
      return;
    }
    wrapper.append(link(ctx,'حسابات الفرع','', 'fin-back'));
    if(page==='view' || page==='edit' || page==='print') {
      if(!row || lineIndex!==null && !row.lines[lineIndex] || !api.can(voucherScreen(row.flow),false) ||
        (page==='print' && !voucherAction(api,row.flow,'print')) ||
        (page==='edit' && !canEdit(api,row))) {deny();return;}
      wrapper.classList.toggle('fin-no-print',!voucherAction(api,row.flow,'print'));
      if(page==='edit') voucherForm(ctx,row.flow,row);else detail(ctx,row,page==='print',extra==='thermal'||lineIndex!==null,lineIndex);
      return;
    }
    if(!Object.hasOwn(pages,page) || !available(ctx,page)) {deny();return;}
    if(Object.hasOwn(kind,page)) {
      const plan=id && page==='receipt' && canAllocate(api)?data.subscriptions.find(p=>p.id===id && pennies(p.paid)<pennies(p.total)):null;
      if(id && !plan) {deny();return;}
      if(!voucherAction(api,page,'save')){
        if(id){deny();return;}
        const latest=data.cash.filter(row=>row.flow===page).sort((a,b)=>b.no-a.no)[0];
        if(latest){detail(ctx,latest);return;}
        wrapper.classList.add('fin-voucher',page);wrapper.replaceChildren();voucherBar(ctx,page,null);note(wrapper,'لا توجد سندات في هذا الفرع.');return;
      }
      voucherForm(ctx,page,null,plan);return;
    }
    if(id){deny();return;}
    if(page==='ledger' || page==='reports') statement(ctx,page==='reports');
    if(page==='dues') dues(ctx);
    if(page==='config') config(ctx);
  }
  window.PalmFinance={render,collect,financialSummary,prepare:model,words:tafqeet,documentButtons};
})();
