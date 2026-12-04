(() => {
  'use strict';

  const routes = ['care','services','subscriptions','appointments','assessments','training','workshops','supervision','families','reports','accounts','rooms'];
  const titles = {
    care:'الإقامة وتسليم الوردية', services:'دليل خدمات المؤسسة', subscriptions:'اشتراكات الأطفال',
    appointments:'جدول الخدمات', assessments:'الخطط والاختبارات', training:'التدريب العملي',
    workshops:'ورش التدريب', supervision:'مهام المشرف الفني', families:'لقاءات الأسرة',
    reports:'تقارير الفرع', accounts:'المقبوضات والمصروفات', rooms:'القاعات وفريق العمل'
  };
  const supportModes = ['السعر الكامل','خصم جزئي','إعفاء كامل'];
  const status = {booked:'مجدول',present:'حضر',done:'مكتمل',absent:'غائب'};
  const fallbackCatalogs = {
    subscriptionTypes:['باقة جلسات','رعاية شهرية'], supportTypes:['دعم المركز'], eventTypes:['متابعة رعاية'],
    rooms:['قاعة التواصل','قاعة التدريب','غرفة التقييم'], assessments:['اختبار','خطة فردية','متابعة سلوكية (ABA)','كشف وتقييم أولي'],
    workshops:['التواصل مع الطفل'],care:['رعاية مقيم'],shiftTypes:['الصباحية','المسائية','الليلية']
  };
  const numbers = new Intl.NumberFormat('en-GB',{maximumFractionDigits:2});
  const fmt = value => numbers.format(value);
  const money = value => fmt(value)+' ج.م.';
  const round = value => Math.round(value * 100) / 100;
  const western = value => String(value ?? '').replace(/[٠-٩]/g,digit => String(digit.charCodeAt(0)-1632)).replace(/[۰-۹]/g,digit => String(digit.charCodeAt(0)-1776));
  function catalog(api,kind) {
    const values=api.catalog?.(kind);
    return Array.isArray(values) ? [...new Set(values.filter(item => typeof item==='string' && item.trim()))] : fallbackCatalogs[kind];
  }
  const today = api => api.today || '2026-12-02';
  const children = api => Array.isArray(api.children) ? api.children : [];
  const childName = (api,id) => children(api).find(child => String(child.id)===String(id))?.name || 'طفل غير متاح';
  const staffName = api => typeof api.employee==='string' ? api.employee : api.employee?.name || api.profile?.name || 'موظف الفرع';
  const allowed = (api,action,fallback=true) => api.can ? Boolean(api.can(action,fallback)) : fallback;
  // seeing a screen is not the same as changing it: a save needs one of the write grants on that screen
  const writable = (api,action) => allowed(api,action) && (api.canWrite ? Boolean(api.canWrite(action)) : true);
  function teamNames(api) {
    const shared=window.PalmTeam?.staffNames?.(api);
    return Array.isArray(shared)?shared:[staffName(api)];
  }
  const local=new Map();
  function initial(api) {
    const day=today(api);
    const seeded=!api.branch || api.branch==='فرع النخيل';
    const employees=teamNames(api),supervisor=employees[0] || staffName(api),specialist=employees[2] || supervisor;
    const rooms=catalog(api,'rooms').map((name,index)=>({id:'r'+(index+1),name,capacity:[4,16,2][index] ?? 4}));
    const workshop=catalog(api,'workshops').find(name=>name.includes('التواصل')) || 'ورشة التواصل مع الطفل';
    const workRoom=rooms.find(room=>room.name.includes('تدريب')) || rooms[1] || rooms[0];
    const people=['سارة محمود','علي شريف','هدى محسن','هبة عادل','يوسف السيد','نور حسام'];
    return {
      next:20,rooms,
      shifts:[],careNotes:[],subscriptions:[],cash:[],assessments:[],family:[],
      bookings:seeded ? [
        {id:'a1',child:'c1',type:'جلسة تخاطب',serviceId:'service-1',serviceCode:'S-1',staff:specialist,
          room:'r1',date:day,start:'09:30',end:'10:10',state:'booked',note:''},
        {id:'a2',child:'c7',type:'تنمية مهارات',serviceId:'service-2',serviceCode:'S-2',staff:specialist,
          room:'r1',date:day,start:'10:15',end:'10:55',state:'booked',note:''}
      ] : [],
      traineeGroup:seeded && workRoom ? {id:'g1',date:day,start:'11:00',end:'12:00',room:workRoom.id,staff:supervisor} : null,
      trainees:seeded && workRoom ? people.map((name,index)=>({id:'t'+(index+1),name,supervisor,date:day,start:index<4?'11:00':'',end:'',state:index<4?'open':'expected',area:'التدريب العملي للطلبة',group:'g1'})) : [],
      workshops:seeded && workRoom ? [{id:'w1',name:workshop,date:day,start:'12:30',end:'13:30',room:workRoom.id,staff:specialist,capacity:Math.min(12,workRoom.capacity),price:0,people:[{name:'سارة محمود',present:false}]}] : [],
      handover:seeded?{date:day,time:'14:00',done:false}:null,
      tasks:seeded?[{id:'s1',title:'مراجعة سجل التدريب العملي',staff:supervisor,child:'',date:day,state:'open',note:''}]:[],allocations:[]
    };
  }
  function state(api) {
    const key='operations-v2:'+String(api.branch || 'main');
    if (api.session) {
      const holder=api.session(key,{data:null});
      return holder.data ??= initial(api);
    }
    if(!local.has(key)) local.set(key,initial(api));
    return local.get(key);
  }
  const uid = (data,prefix) => prefix + String(data.next++);
  function el(tag,text,className) {
    const node=document.createElement(tag);
    if(text!==undefined && text!==null) node.textContent=western(text);
    if(className) node.className=className;
    return node;
  }
  function button(text,handler,primary=false) {
    const node=el('button',text,primary?'op-primary':'op-secondary');
    node.type='button';node.addEventListener('click',handler);return node;
  }
  function link(api,text,route) {
    const node=el('a',text,'op-link');
    node.href='#'+route;
    node.addEventListener('click',event => {
      if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();api.go(route);
    });
    return node;
  }
  function icon(symbol) {
    const ns='http://www.w3.org/2000/svg';
    const node=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
    node.setAttribute('class','op-icon');node.setAttribute('viewBox','0 0 24 24');
    node.setAttribute('aria-hidden','true');node.setAttribute('focusable','false');
    use.setAttribute('href','#'+symbol);node.append(use);return node;
  }
  const childLink = (api,id) => allowed(api,'attendance') ? link(api,childName(api,id),'child/'+encodeURIComponent(id)) : el('span',childName(api,id));
  const option = (value,label=value) => ({value:String(value),label});
  const activeServices = api => api.organizationServices().filter(service=>service.active);
  const serviceOptions = items => [option('','اختر الخدمة'),...items.map(service=>option(service.id,service.name+' · '+service.code))];
  const childOptions = (api,items=children(api)) => items.map(child => option(child.id,child.name));
  const roomName = (data,id) => data.rooms.find(room => room.id===id)?.name || 'قاعة غير متاحة';
  const roomOptions = data => data.rooms.filter(room=>room.active!==false).map(room => option(room.id,room.name));
  const field = (key,label,type='text',options={}) => ({key,label,type,...options});
  const select = (key,label,options,extra={}) => field(key,label,'select',{options,...extra});
  const dayField = api => field('date','التاريخ','date',{value:today(api)});
  const timeFields = (start='09:00',end='10:00') => [field('start','من الساعة','time',{value:start}),field('end','حتى الساعة','time',{value:end})];
  const personField = api => select('child','الطفل',childOptions(api));
  const noteField = (label='ملاحظة',required=true) => field('note',label,'textarea',{required});
  const section = (host,title) => {const part=el('section',null,'op-section');part.append(el('h2',title));host.append(part);return part;};
  function card(host,title,subtitle,actions=[],extra='') {
    const item=el('article',null,'op-row'),heading=el('h3');
    const linked=title?.tagName==='A';
    const content=linked?el('div',null,'op-record-copy'):item;
    if(linked) {
      heading.textContent=title.textContent;
      title.classList.add('op-record-link');
      title.replaceChildren(content);
      item.append(title);
    } else if(typeof title==='string') heading.textContent=western(title);
    else heading.append(title);
    content.append(heading);
    if(subtitle) content.append(el('p',subtitle));
    if(extra) content.append(el('p',extra,'op-detail'));
    if(actions.length) {const bar=el('div',null,'op-actions');bar.append(...actions);item.append(bar);}
    host.append(item);return item;
  }
  function empty(host,text) {host.append(el('p',text,'op-empty'));}
  function editor(ctx,host,title,fields,save,settings={}) {
    const disclosure=el('details',null,'op-editor');
    const summary=el('summary',title),form=el('form',null,'op-form');
    disclosure.append(summary,form);host.append(disclosure);
    if(!writable(ctx.api,settings.permission || ctx.route)) queueMicrotask(()=>{
      form.querySelectorAll('button[type=submit]').forEach(b=>{b.disabled=true;});
      form.prepend(el('p','حسابك للعرض فقط على هذه الشاشة، فلا يمكن الحفظ.','muted'));
    });
    const controls={};
    for(const spec of fields) {
      const label=el('label',null,'op-field');
      label.append(el('span',spec.label));
      const control=el(spec.type==='select'?'select':spec.type==='textarea'?'textarea':'input');
      if(control.tagName==='INPUT') control.type=spec.type;
      if(spec.type==='select') for(const value of spec.options) {
        const choice=typeof value==='object'?value:option(value);
        const item=el('option',choice.label);item.value=choice.value;control.append(item);
      }
      if(spec.type==='textarea') {control.rows=2;control.maxLength=400;}
      if(spec.type==='text') control.maxLength=spec.maxLength ?? 100;
      if(spec.type==='number') {control.inputMode=spec.step==='0.01'?'decimal':'numeric';control.min=String(spec.min ?? 0);control.step=spec.step || '1';}
      if(['number','time','date'].includes(spec.type)) {control.dir='ltr';control.lang='en-GB';}
      control.name=spec.key;control.required=spec.required!==false;
      if(spec.max!==undefined) control.max=String(spec.max);
      if(spec.value!==undefined) control.value=String(spec.value);
      label.append(control);form.append(label);controls[spec.key]=control;
    }
    if(settings.hint) form.append(el('p',settings.hint,'op-hint'));
    const error=el('p',null,'op-error');error.setAttribute('role','alert');error.hidden=true;
    const submit=el('button',settings.submit || 'حفظ','op-primary');submit.type='submit';
    form.append(error,submit);
    const showError=message => {error.hidden=false;error.textContent=message;};
    form.addEventListener('submit',event => {
      event.preventDefault();
      if(!writable(ctx.api,settings.permission || ctx.route)) return showError('صلاحية هذه العملية غير متاحة للحساب الحالي.');
      if(!form.reportValidity()) return;
      const values={};
      for(const spec of fields){
        const raw=controls[spec.key].value.trim();
        if(spec.required!==false && !raw) return showError('أكمل حقل «'+spec.label+'».');
        values[spec.key]=spec.type==='number'?Number(raw):raw;
      }
      const result=save(values);
      if(result) return showError(result);
      redraw(ctx,settings.message || 'تم حفظ '+title+'.');
    });
    return disclosure;
  }
  function record(ctx,label,details,child='',before='',permission=ctx.route) {
    if(child) ctx.api.addChildEvent(child,label,details,permission);
    else ctx.api.log('تسجيل',label,before,details);
  }
  const activeResident = child => child.group==='resident' && child.state!=='closed';
  const shiftStates={pending:'بانتظار الاستلام',accepted:'تم الاستلام',cancelled:'أُلغي الطلب'};
  const careRoster=api=>children(api).filter(activeResident).map(c=>({id:String(c.id),name:c.name,state:c.state}));
  const careTeam=api=>api.careStaff?.() || [];
  const careBranch=api=>String(api.branchKey || api.branch);
  const ownCareId=api=>careTeam(api).find(person=>person.id===api.employeeFileId)?.id;
  const shiftPath=row=>'care/shift/'+encodeURIComponent(row.id);
  const careStamp=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Cairo',dateStyle:'short',timeStyle:'medium'}).format(new Date());
  function shiftTimestamp(label,value) {
    const line=el('p',null,'op-shift-timestamp');
    const time=el('time'),stamp=el('bdi',value.replace(' ',' · '));
    stamp.dir='ltr';time.dateTime=value.replace(' ','T');time.append(stamp);
    line.append(el('span',label),time);return line;
  }
  function visibleShift(api,row) {
    if(!allowed(api,'care',false) || row.branchKey && row.branchKey!==careBranch(api)) return false;
    const id=ownCareId(api);
    return allowed(api,'supervision',false) || Boolean(id && (row.fromId===id || row.toId===id));
  }
  function pendingHandovers(api) {
    if(!allowed(api,'care',false)) return [];
    const id=ownCareId(api);
    if(!id) return [];
    return state(api).shifts.filter(row=>row.status==='pending' && row.toId===id && visibleShift(api,row)).map(row=>({
      title:'استلام الوردية '+row.shift,meta:'من '+row.actor+' · '+fmt(row.snapshot.length)+' مقيمين',path:shiftPath(row)
    }));
  }
  function sameResidents(previous,current) {
    const states=new Map(current.map(child=>[child.id,child.state]));
    return previous.length===current.length && previous.every(child=>states.get(child.id)===child.state);
  }
  function writeShift(ctx,row,label,before,after) {
    const detail={id:row.id,shift:row.shift,from:row.actor,to:row.receiver,status:after,note:row.note,residents:row.snapshot,at:row.resolvedAt || row.requestedAt};
    if(row.reason) detail.reason=row.reason;
    ctx.api.log(label,'وردية الإقامة · '+row.shift,before,detail,'care');
    const note=[row.shift,row.actor+' إلى '+row.receiver,detail.at].join(' · ');
    for(const child of row.snapshot) ctx.api.addChildEvent(child.id,label,note,'care',detail.at);
  }
  function shiftContext(ctx) {
    return ctx.host.isConnected && ctx.branchKey===careBranch(ctx.api) && ctx.actorAtOpen===ctx.api.profile && allowed(ctx.api,'care',false);
  }
  function shiftCard(ctx,host,row,expanded=false) {
    const {api,data}=ctx;
    if(!visibleShift(api,row)) return;
    if(!row.status) {
      card(host,'تسليم الوردية '+row.shift,row.actor+' إلى '+row.receiver+' · '+row.date,[],row.note);
      return;
    }
    const participants=row.actor+' إلى '+row.receiver;
    const item=card(host,expanded?participants:link(api,'الوردية '+row.shift,shiftPath(row)),expanded?'':participants);
    const line=el('div',null,'op-shift-line');
    const badge=el('strong',shiftStates[row.status],'op-shift-state');badge.dataset.state=row.status;
    line.append(badge,el('span',fmt(row.snapshot.length)+' مقيمين'));item.append(line);
    if(!expanded) return;
    item.append(shiftTimestamp('وقت الطلب',row.requestedAt),el('p',row.note,'op-detail'));
    if(row.resolvedAt) item.append(shiftTimestamp(shiftStates[row.status]+' · '+row.resolvedBy,row.resolvedAt));
    if(row.reason) item.append(el('p','سبب الإلغاء · '+row.reason,'op-detail'));
    const list=el('ul',null,'op-shift-roster');
    for(const child of row.snapshot) {
      const li=el('li');
      li.append(el('strong',child.name),el('span','ملف '+child.id+' · '+(child.state==='leave'?'خارج بإذن':'داخل الفرع')));
      list.append(li);
    }
    item.append(el('h3','المقيمون وقت تجهيز الوردية'),list);
    if(row.status!=='pending') return;
    const self=ownCareId(api);
    const stale=!sameResidents(row.snapshot,careRoster(api));
    if(stale) item.append(el('p','تغيّرت قائمة المقيمين أو حالة أحد الأذونات. يُلغى الطلب ويُجهّز تسليم محدّث.','op-message'));
    function resolve(status,reason='') {
      if(!shiftContext(ctx) || !visibleShift(api,row) || row.status!=='pending' || data.shifts.find(x=>x.id===row.id)!==row) return 'لم يعد الطلب متاحًا لهذا الموظف.';
      const actor=ownCareId(api);
      if(!actor || (status==='accepted' ? actor!==row.toId : actor!==row.fromId && !allowed(api,'supervision',false))) return 'هذا الإجراء خارج صلاحية الموظف الحالي.';
      if(status==='accepted' && (data.shiftCustodian?.id!==row.fromId || !sameResidents(row.snapshot,careRoster(api)))) return 'تغيرت الوردية. راجع قائمة المقيمين ثم أعد تجهيز الطلب.';
      row.status=status;
      row.resolvedBy=staffName(api);row.resolvedId=actor;row.resolvedAt=careStamp();
      if(status==='accepted') {
        data.shiftCustodian={id:row.toId,name:row.receiver};
        if(data.handover?.date===row.date) data.handover.done=true;
      } else row.reason=reason;
      writeShift(ctx,row,status==='accepted'?'استلام وردية الإقامة':'إلغاء طلب تسليم الوردية','pending',status);
      return '';
    }
    if(self && self===row.toId && !stale) {
      const take=button('استلمت الوردية',()=>{const error=resolve('accepted');redraw(ctx,error || 'تم الاستلام وانتقلت إليك مسؤولية الوردية.');},true);
      item.append(take);
    }
    if(self && (self===row.fromId || allowed(api,'supervision',false))) {
      editor(ctx,item,'إلغاء طلب التسليم',[noteField('سبب الإلغاء')],v=>resolve('cancelled',v.note),
        {permission:'care',submit:'تأكيد إلغاء الطلب',message:'أُلغي الطلب وبقيت المسؤولية لدى المرسل.'});
    }
  }
  function wardShift(ctx,actions,residents) {
    const {api,data}=ctx,self=ownCareId(api),custodian=data.shiftCustodian;
    const pending=data.shifts.find(row=>row.status==='pending');
    const overview=el('div',null,'op-shift-owner');
    overview.append(el('span','مسؤول الوردية الحالي'),el('strong',custodian?.name || 'لم يُسجّل استلام الوردية'));
    actions.append(overview);
    if(pending) {
      if(visibleShift(api,pending)) shiftCard(ctx,actions,pending);
      else empty(actions,'وردية الفرع بانتظار استلام الموظف المحدد.');
      return;
    }
    if(!residents.length) return;
    if(data.handover && !data.handover.done) actions.append(el('p','موعد تسليم الوردية '+data.handover.time,'op-hint'));
    if(!self) {empty(actions,'تسجيل الاستلام يحتاج حساب رعاية مرتبطًا بملف موظف في هذا الفرع.');return;}
    if(!custodian || !careTeam(api).some(person=>person.id===custodian.id)) {
      if(!allowed(api,'supervision',false)) return;
      editor(ctx,actions,'استلام مسؤولية الوردية',[noteField(custodian?'سبب إعادة الإسناد':'ملاحظة بدء الوردية')],v=>{
        if(!shiftContext(ctx) || ownCareId(api)!==self || !allowed(api,'supervision',false) || !careRoster(api).length ||
          data.shifts.some(x=>x.status==='pending') || (data.shiftCustodian && careTeam(api).some(p=>p.id===data.shiftCustodian.id))) return 'تغيّرت حالة الوردية. راجع المسؤول الحالي.';
        const before=data.shiftCustodian?.name || '';
        data.shiftCustodian={id:self,name:staffName(api)};
        api.log('استلام مسؤولية الوردية','وردية الإقامة',before,{...data.shiftCustodian,note:v.note,at:careStamp()},'care');
      },{permission:'supervision',submit:'تسجيل استلامي للوردية',message:'سُجّلت مسؤوليتك عن وردية الإقامة.'});
      return;
    }
    if(custodian.id!==self) return;
    const recipients=careTeam(api).filter(p=>p.id!==self);
    if(!recipients.length) {empty(actions,'لا يوجد حساب رعاية آخر مرتبط بهذا الفرع لاستلام الوردية.');return;}
    const shifts=catalog(api,'shiftTypes');
    if(!shifts.length) {empty(actions,'أضف الوردية المستلمة من إعدادات ورديات الفرع.');return;}
    const snapshot=careRoster(api);
    editor(ctx,actions,'تجهيز تسليم الوردية',[select('shift','الوردية المستلمة',shifts),select('receiver','الموظف المستلم',[option('','اختر المستلم'),...recipients.map(p=>option(p.id,p.name))]),noteField('ما المطلوب من الوردية التالية؟')],v=>{
      if(!shiftContext(ctx) || ownCareId(api)!==self || data.shiftCustodian?.id!==self || data.shifts.some(x=>x.status==='pending')) return 'تغيّر المسؤول أو يوجد طلب تسليم قيد الاستلام.';
      const to=careTeam(api).find(p=>p.id===v.receiver && p.id!==self);
      if(!to || !catalog(api,'shiftTypes').includes(v.shift)) return 'حدّث الصفحة واختر وردية ومستلمًا متاحين في الفرع.';
      if(!sameResidents(snapshot,careRoster(api))) return 'تغيّرت حالة المقيمين منذ فتح النموذج. أعد فتح الشاشة وراجع الكشف.';
      const stamp=careStamp();
      const row={id:uid(data,'h-'+careBranch(api)+'-'),branchKey:careBranch(api),date:today(api),time:stamp.slice(11,16),requestedAt:stamp,fromId:self,actor:staffName(api),toId:to.id,receiver:to.name,shift:v.shift,note:v.note,snapshot,status:'pending'};
      data.shifts.unshift(row);writeShift(ctx,row,'طلب تسليم وردية الإقامة','','pending');
    },{permission:'care',submit:'إرسال طلب الاستلام',message:'أُرسل الطلب. تظل مسؤولًا عن الوردية حتى يقبلها المستلم.',
      hint:'يشمل الكشف '+fmt(snapshot.length)+' مقيمين، منهم '+fmt(snapshot.filter(c=>c.state==='leave').length)+' خارج الفرع بإذن.'});
  }
  function redraw(ctx,message='') {
    if(!ctx.host.isConnected) {ctx.api.refresh?.();return;}
    render(ctx.route,ctx.root,ctx.api,message);
  }
  function nextStep(ctx,label,run,permission=ctx.route) {
    const b=button(label,() => {
      if(!writable(ctx.api,permission)) return redraw(ctx,'صلاحية هذه العملية غير متاحة.');
      const message=run();
      redraw(ctx,message || 'تم تسجيل العملية.');
    });
    if(!writable(ctx.api,permission)) {b.disabled=true;b.title='حسابك للعرض فقط على هذه الشاشة';}
    return b;
  }
  function conflict(data,v,allocating=false) {
    if(v.start>=v.end) return 'وقت النهاية لازم يكون بعد وقت البداية.';
    const scheduled=[...data.bookings.filter(item => item.state!=='absent'),...data.workshops,...data.allocations];
    if(data.traineeGroup) scheduled.push(data.traineeGroup);
    for(const item of scheduled) {
      if(v.date!==item.date || v.start>=item.end || item.start>=v.end) continue;
      if(item.allocation && !allocating && v.staff===item.staff && v.room===item.room && v.start>=item.start && v.end<=item.end) continue;
      if(v.staff && item.staff===v.staff) return 'الموظف مرتبط بموعد آخر في نفس الفترة.';
      if(v.room && item.room===v.room) return 'القاعة محجوزة خلال هذه الفترة.';
      if(v.child && item.child===v.child) return 'الطفل مرتبط بموعد آخر في نفس الفترة.';
    }
    return '';
  }
  function care(ctx) {
    const {api,data,host}=ctx, residents=children(api).filter(activeResident);
    const present=residents.filter(child => child.state==='in');
    const actions=section(host,'تسليم وردية الإقامة');
    wardShift(ctx,actions,residents);
    const overview=section(host,'الأطفال المقيمون');
    const counts=el('dl',null,'op-care-counts');
    const onLeave=residents.filter(child=>child.state==='leave').length;
    for(const [label,count,tone] of [['داخل الفرع',present.length,'in'],['خارج بإذن',onLeave,'leave']]) {
      const metric=el('div',null,'op-care-count');
      metric.dataset.state=tone;
      metric.append(el('dt',label),el('dd',fmt(count)));
      counts.append(metric);
    }
    overview.append(counts);
    const canMove=allowed(api,'attendance');
    if(canMove) {
      const action=link(api,'تسجيل حركة طفل','attendance');
      action.classList.add('op-care-move');
      action.prepend(icon('move'));overview.append(action);
    }
    if(!residents.length) empty(overview,'لا توجد إقامة مفتوحة.');
    else {
      const list=el('ul',null,'op-residents');
      list.setAttribute('role','list');
      for(const child of residents) {
        const box=el('li');
        const row=canMove?link(api,'','child/'+encodeURIComponent(child.id)+'/care'):el('div');
        row.classList.add('op-resident');
        const initials=child.name.trim().split(/\s+/u).slice(0,2).map(word=>Array.from(word)[0]).join(' ');
        const avatar=el('span',initials,'op-resident-avatar');
        avatar.setAttribute('aria-hidden','true');
        const identity=el('span',null,'op-resident-identity');
        const sub=el('small','ملف ');
        sub.append(el('bdi',child.id));
        identity.append(el('strong',child.name),sub);
        const onSite=child.state==='in';
        const badge=el('span',onSite?'داخل الفرع':'خارج بإذن','op-resident-status');
        badge.dataset.state=onSite?'in':'leave';
        badge.prepend(icon(onSite?'pin':'history'));
        row.append(avatar,identity,badge);box.append(row);list.append(box);
      }
      overview.append(list);
    }
    if(present.length) editor(ctx,overview,'تسجيل متابعة طفل',[select('child','الطفل المقيم',childOptions(api,present)),select('kind','نوع المتابعة',[...new Set([...catalog(api,'care'),...catalog(api,'eventTypes')])]),noteField('تفاصيل المتابعة')],v => {
      if(!shiftContext(ctx) || !children(api).some(child=>String(child.id)===v.child && activeResident(child) && child.state==='in')) return 'راجع حضور المقيم وصلاحية الموظف في هذا الفرع.';
      data.careNotes.unshift({...v,date:today(api),actor:staffName(api)});
      record(ctx,v.kind,v.note,v.child);
    });
    const history=section(host,'تسليمات ومتابعات');
    const completed=data.shifts.filter(row=>row.status!=='pending' && visibleShift(api,row));
    if(!completed.length && !data.careNotes.length) empty(history,'تظهر هنا تسليمات الوردية السابقة ومتابعات المقيمين.');
    for(const x of completed) shiftCard(ctx,history,x);
    for(const x of data.careNotes) card(history,childLink(api,x.child),x.kind+' · '+x.actor,[],x.note);
  }
  function services(ctx) {
    const {api,host}=ctx, items=api.organizationServices(), canManage=api.canManageServices();
    const list=section(host,'الخدمات');
    if(canManage) serviceEditor(ctx,list);
    if(!items.length) empty(list,canManage?'أضف أول خدمة لتتاح للفروع في الحجز والاشتراكات.':'لم تُضَف خدمات في دليل المؤسسة بعد.');
    if(items.length) {
      const label=el('label',null,'op-field op-service-search');
      const input=el('input');
      input.type='search';
      label.append(el('span','بحث بالاسم أو الكود'),input);
      list.append(label);
      const rows=items.map(service=>{
        const details=[service.code,service.price?money(service.price):'مجانية',service.minutes && fmt(service.minutes)+' دقيقة',service.active?'نشطة':'موقوفة'];
        const item=card(list,service.name,details.filter(Boolean).join(' · '));
        item.classList.add('op-service-row');
        if(canManage) serviceEditor(ctx,item,service);
        return {item,search:western(service.name+' '+service.code).normalize('NFKC').toUpperCase()};
      });
      const noResults=el('p','مفيش خدمة مطابقة للبحث.','op-empty');
      noResults.hidden=true;
      noResults.setAttribute('role','status');
      list.append(noResults);
      input.addEventListener('input',()=>{
        const terms=western(input.value).normalize('NFKC').toUpperCase().trim().split(/\s+/);
        for(const row of rows) row.item.hidden=!terms.every(term=>row.search.includes(term));
        noResults.hidden=rows.some(row=>!row.item.hidden);
      });
    }
    const support=section(host,'الدعم والتخفيض');
    const kinds=catalog(api,'supportTypes');
    card(support,'دعم الطفل عند الاشتراك',kinds.join(' · ') || 'تدار أسباب الدعم من الإعدادات',allowed(api,'subscriptions')?[link(api,'فتح الاشتراكات','subscriptions')]:[]);
  }
  function serviceEditor(ctx,host,service) {
    const fields=[
      field('name','اسم الخدمة','text',{value:service?.name}),
      field('code','كود الخدمة','text',{maxLength:30,value:service?.code}),
      field('price','القيمة بالجنيه · 0 لخدمة مجانية','number',{step:'0.01',value:service?.price}),
      field('minutes','المدة بالدقائق (اختياري)','number',{min:1,max:1440,required:false,value:service?.minutes ?? ''})
    ];
    if(service) fields.push(select('status','إتاحة الخدمة',[option('active','نشطة'),option('inactive','موقوفة')],{value:service.active?'active':'inactive'}));
    const node=editor(ctx,host,service?'تعديل الخدمة':'إضافة خدمة',fields,values=>
      ctx.api.saveOrganizationService(service?.id,{...values,minutes:values.minutes || null,status:values.status || 'active'}),
    {permission:'servicePricing',submit:'حفظ الخدمة',message:'تم حفظ الخدمة في دليل المؤسسة.'});
    node.classList.add(service?'op-service-edit':'op-service-add');
    if(service) node.querySelector('summary').setAttribute('aria-label','تعديل الخدمة · '+service.name);
  }
  function subscriptions(ctx) {
    const {data,api,host}=ctx,types=activeServices(api);
    let registered=false;
    const entry=section(host,'اشتراك جديد');
    if(!types.length || !children(api).length) empty(entry,'لتسجيل اشتراك، يلزم طفل وخدمة نشطة في دليل المؤسسة.');
    else editor(ctx,entry,'تسجيل اشتراك',[personField(api),select('plan','نوع الاشتراك',catalog(api,'subscriptionTypes')),select('service','الخدمة',serviceOptions(types)),field('quantity','عدد المرات','number',{min:1,max:999,value:1}),select('support','سياسة المقابل',supportModes),select('reason','سبب الدعم',[option('','بدون دعم'),...catalog(api,'supportTypes')],{required:false}),field('discount','الخصم بالجنيه','number',{step:'0.01',value:0}),field('paid','دفعة عند التسجيل بالجنيه','number',{step:'0.01',value:0}),dayField(api)],v => {
      if(registered) return 'سُجل هذا الاشتراك بالفعل.';
      const service=activeServices(api).find(item=>item.id===v.service);
      if(!service) return 'اختر خدمة نشطة من دليل المؤسسة.';
      const unit=service.price, gross=round(unit*v.quantity);
      if(v.support!==supportModes[0] && (!v.reason || !allowed(api,'supervision'))) return 'الخصم أو الإعفاء يحتاج سبب دعم وصلاحية المشرف.';
      if(v.support===supportModes[1] && (v.discount<=0 || v.discount>=gross)) return 'أدخل خصمًا أكبر من 0 وأقل من قيمة الاشتراك.';
      if(v.support!==supportModes[1] && v.discount!==0) return 'أدخل قيمة خصم فقط عند اختيار خصم جزئي.';
      const total=v.support===supportModes[2]?0:round(gross-v.discount);
      const dateIssue=window.PalmAccounting?.dateIssue(data,v.date);
      if(dateIssue)return dateIssue;
      if(window.PalmPeriods?.isClosed(api,v.date))return 'الفترة المحاسبية مقفلة.';
      if(v.paid>total) return 'الدفعة أكبر من صافي الاشتراك.';
      if(v.paid && !(allowed(api,'accounts') && allowed(api,'voucherReceipt',false))) return 'تسجيل دفعة يحتاج إلى صلاحية سند القبض.';
      const item={...v,id:uid(data,'p'),serviceId:service.id,service:service.name,serviceCode:service.code,unit,total,paid:0,used:0,employee:staffName(api),revenueAccount:window.PalmAccounting?.revenueAccount(data) || 'earned'};data.subscriptions.unshift(item);
      if(v.paid) {
        const result=window.PalmFinance.collect(api,data,item,v.paid);
        if(result.error) {data.subscriptions.splice(data.subscriptions.indexOf(item),1);return result.error;}
      }
      registered=true;
      if(total>0)api.log('ترحيل استحقاق اشتراك',item.id,'',{date:item.date,net:item.total,account:item.revenueAccount},'subscriptions',{document:{type:'subscription',id:String(item.id),number:item.id}});
      record(ctx,'تسجيل اشتراك',v.plan+' · '+item.service+' × '+v.quantity+' · '+money(total)+' · '+v.support+(v.reason?' · '+v.reason:'')+' · مدفوع '+money(v.paid),v.child);
    },{hint:'اكتب 0 للدفعة لو السداد هيتم لاحقًا.'});
    const list=section(host,'اشتراكات مسجلة');
    if(!data.subscriptions.length) empty(list,'لم تُسجّل اشتراكات في هذه التجربة بعد.');
    for(const x of data.subscriptions) {
      const remaining=round(x.total-x.paid);
      const item=card(list,childLink(api,x.child),x.plan+' · '+x.service+' · '+fmt(x.quantity)+' مرات',[],'الصافي '+money(x.total)+' · المتبقي '+money(remaining)+' · المنفذ '+fmt(x.used));
      if(remaining>0 && allowed(api,'accounts') && allowed(api,'voucherReceipt',false)) item.append(link(api,'تحصيل دفعة بسند قبض','accounts/receipt/'+x.id));
    }
  }
  function appointments(ctx) {
    const {api,data,host}=ctx;
    if (ctx.bookingId) host.append(link(api,'كل المواعيد','appointments'));
    else {
      const entry=section(host,'توزيع المواعيد');
      const services=activeServices(api);
      if(!services.length) empty(entry,'لحجز موعد، أضف خدمة نشطة في دليل المؤسسة.');
      else editor(ctx,entry,'حجز موعد',[personField(api),select('type','الخدمة',serviceOptions(services)),select('staff','الأخصائي',ctx.staff),select('room','القاعة',roomOptions(data)),dayField(api),...timeFields('11:30','')],v => {
        const service=activeServices(api).find(item=>item.id===v.type);
        if(!service) return 'اختر خدمة نشطة من دليل المؤسسة.';
        const message=conflict(data,v);
        if(message) return message;
        data.bookings.push({...v,id:uid(data,'a'),type:service.name,serviceId:service.id,serviceCode:service.code,state:'booked',note:''});
        record(ctx,'حجز '+service.name,v.date+' · '+v.start+'–'+v.end+' · '+v.staff+' · '+roomName(data,v.room),v.child);
      },{submit:'حجز الموعد'});
    }
    const list=section(host,'المواعيد والتنفيذ');
    const ordered=data.bookings.filter(row=>!ctx.bookingId || row.id===ctx.bookingId)
      .sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
    if (!ordered.length) empty(list,ctx.bookingId?'هذا الموعد غير متاح في الفرع الحالي.':'لا توجد مواعيد للخدمات.');
    for(const x of ordered) {
      const item=card(list,childLink(api,x.child),x.type+' · '+status[x.state]+' · '+x.date+' · '+x.start+'–'+x.end,[],x.staff+' · '+roomName(data,x.room)+(x.note?' · '+x.note:''));
      if(x.state==='booked') {
        const mark=value=>{x.state=value;record(ctx,'حضور خدمة '+x.type,status[value]+' · '+x.start,x.child);};
        const actions=el('div',null,'op-actions');
        actions.append(nextStep(ctx,'إثبات الحضور',()=>mark('present')),nextStep(ctx,'تسجيل الغياب',()=>mark('absent')));
        item.append(actions);
      }
      if(x.state==='present') {
        const plans=data.subscriptions.filter(plan=>plan.child===x.child &&
          (x.serviceId ? plan.serviceId===x.serviceId : !plan.serviceId && plan.service===x.type) &&
          plan.date<=x.date && plan.used<plan.quantity);
        editor(ctx,item,'توثيق تنفيذ الجلسة',[noteField('ما الذي تم في الجلسة؟'),select('plan','خصم مرة من الاشتراك',[option('','خارج الاشتراك'),...plans.map(plan=>option(plan.id,plan.plan+' · متاح '+fmt(plan.quantity-plan.used)))],{required:false})],v => {
          const plan=plans.find(plan=>plan.id===v.plan);
          if(plan && plan.used>=plan.quantity) return 'استُنفد رصيد الاشتراك.';
          if(plan) plan.used++;
          x.state='done';x.note=v.note;record(ctx,'تنفيذ '+x.type,v.note+(plan?' · خُصمت مرة من '+plan.plan:''),x.child);
        });
      }
    }
  }
  function assessments(ctx) {
    const {api,data,host}=ctx,entry=section(host,'قياس وتخطيط');
    editor(ctx,entry,'تسجيل تقييم أو خطة',[personField(api),select('kind','نوع السجل',catalog(api,'assessments')),field('subject','اسم الأداة أو الهدف'),noteField('الملاحظة أو النتيجة'),field('follow','موعد المراجعة','date',{value:today(api)}),select('staff','المختص',ctx.staff)],v => {
      data.assessments.unshift({...v,id:uid(data,'e'),date:today(api),state:'open'});
      record(ctx,v.kind,v.subject+' · '+v.note+' · مراجعة '+v.follow+' · '+v.staff,v.child);
    });
    const list=section(host,'التقييمات وخطط المتابعة');
    if(!data.assessments.length) empty(list,'أضف أول تقييم أو هدف للطفل.');
    for(const x of data.assessments) {
      const item=card(list,childLink(api,x.child),x.kind+' · '+x.subject,[],x.note+' · '+(x.state==='open'?'مراجعة '+x.follow:'تمت المراجعة · '+x.review));
      if(x.state==='open' && allowed(api,'supervision')) editor(ctx,item,'تسجيل نتيجة المراجعة',[noteField('نتيجة المتابعة')],v=>{
        x.state='done';x.review=v.note;record(ctx,'مراجعة '+x.kind,x.subject+' · '+v.note,x.child);
      },{permission:'supervision'});
    }
  }
  const minutes = time => {const [h,m]=time.split(':').map(Number);return h*60+m;};
  const hours = (start,end) => {const duration=minutes(end)-minutes(start);return fmt(Math.floor(duration/60))+' س و'+fmt(duration%60)+' د';};
  function training(ctx) {
    const {host,data,api}=ctx,entry=section(host,'حضور طلبة التدريب');
    if(data.traineeGroup) card(entry,'تدريب عملي للطلبة',data.traineeGroup.date+' · '+data.traineeGroup.start+'–'+data.traineeGroup.end+' · '+roomName(data,data.traineeGroup.room));
    editor(ctx,entry,'تسجيل حضور متدرب',[field('name','اسم المتدرب التجريبي'),select('supervisor','المشرف المسؤول',ctx.staff),field('area','مجال التدريب'),dayField(api),field('start','وقت الحضور','time',{value:'09:00'})],v => {
      if(data.trainees.some(item=>item.name===v.name && item.date===v.date && ['open','expected'].includes(item.state))) return 'المتدرب مدرج في كشف اليوم. افتح اسمه لتسجيل حركته.';
      data.trainees.unshift({...v,id:uid(data,'t'),end:'',state:'open'});record(ctx,'حضور متدرب',v.name+' · '+v.supervisor+' · '+v.date+' '+v.start);
    });
    const list=section(host,'ساعات التدريب');
    if(!data.trainees.length) empty(list,'لا يوجد حضور تدريب مسجل.');
    for(const x of data.trainees) {
      const stateLabel={expected:'لم يحضر بعد',open:'حاضر الآن',review:'بانتظار اعتماد الساعات',done:'ساعات معتمدة'}[x.state];
      const item=card(list,x.name,stateLabel+' · '+x.area+' · '+x.supervisor,[],x.date+' · '+x.start+(x.end?'–'+x.end+' · '+hours(x.start,x.end):'')+(x.approvedBy?' · اعتمدها '+x.approvedBy:''));
      if(x.state==='expected') editor(ctx,item,'إثبات حضور '+x.name,[field('start','وقت الحضور','time',{value:data.traineeGroup?.start || '09:00'})],v=>{
        x.start=v.start;x.state='open';record(ctx,'حضور متدرب',x.name+' · '+x.supervisor+' · '+x.date+' '+x.start);
      });
      if(x.state==='open') editor(ctx,item,'تسجيل انصراف '+x.name,[field('end','وقت الانصراف','time',{value:'13:00'})],v=>{
        if(v.end<=x.start) return 'وقت الانصراف لازم يكون بعد وقت الحضور.';
        x.end=v.end;x.state='review';record(ctx,'انصراف متدرب',x.name+' · '+v.end+' · '+hours(x.start,x.end));
      });
      if(x.state==='review' && allowed(api,'supervision')) item.append(nextStep(ctx,'اعتماد الساعات',()=>{
        x.state='done';x.approvedBy=staffName(api);record(ctx,'اعتماد ساعات تدريب',x.name+' · '+hours(x.start,x.end)+' · '+x.approvedBy);
      },'supervision'));
    }
  }
  function workshops(ctx) {
    const {host,data,api}=ctx,entry=section(host,'تنظيم ورشة');
    editor(ctx,entry,'تحديد ورشة جديدة',[select('name','نوع الورشة',catalog(api,'workshops')),select('staff','المدرب',ctx.staff),select('room','القاعة',roomOptions(data)),dayField(api),...timeFields('14:00','15:00'),field('capacity','عدد المقاعد','number',{min:1,max:999,value:4}),field('price','المقابل لكل مشارك بالجنيه','number',{step:'0.01',value:0})],v => {
      const message=conflict(data,v);if(message) return message;
      if(v.capacity>data.rooms.find(room=>room.id===v.room).capacity) return 'عدد المقاعد يتجاوز سعة القاعة.';
      data.workshops.push({...v,id:uid(data,'w'),people:[]});record(ctx,'جدولة ورشة',v.name+' · '+v.date+' · '+v.start+' · '+v.capacity+' مقاعد');
    });
    const list=section(host,'الورش والمشاركون');
    if(!data.workshops.length) empty(list,'لا توجد ورش مجدولة.');
    for(const x of data.workshops) {
      const item=card(list,x.name,x.date+' · '+x.start+'–'+x.end+' · '+roomName(data,x.room),[],x.staff+' · '+(x.price?money(x.price):'مجانية')+' · '+fmt(x.people.length)+' من '+fmt(x.capacity)+' مقاعد · حضر '+fmt(x.people.filter(p=>p.present).length));
      if(x.people.length<x.capacity) editor(ctx,item,'تسجيل مشارك',[field('name','اسم المشارك التجريبي')],v=>{
        if(x.people.some(person=>person.name===v.name)) return 'المشارك مسجل في هذه الورشة بالفعل.';
        if(x.people.length>=x.capacity) return 'اكتمل حجز الورشة.';
        x.people.push({name:v.name,present:false});record(ctx,'تسجيل مشارك بورشة',v.name+' · '+x.name);
      });
      for(const p of x.people) {
        const row=el('div',null,'op-person');row.append(el('span',p.name+' · '+(p.present?'حضر':'مسجل')));
        if(!p.present) row.append(nextStep(ctx,'إثبات حضور '+p.name,()=>{p.present=true;record(ctx,'حضور ورشة',p.name+' · '+x.name);}));
        item.append(row);
      }
    }
  }
  function supervision(ctx) {
    const {host,data,api}=ctx,entry=section(host,'التكليف الفني');
    editor(ctx,entry,'إسناد مهمة',[field('title','المهمة'),select('staff','المسؤول',ctx.staff),select('child','مرتبطة بالطفل',[option('','مهمة عامة'),...childOptions(api)],{required:false}),field('date','موعد المتابعة','date',{value:today(api)})],v => {
      data.tasks.unshift({...v,id:uid(data,'s'),state:'open',note:''});record(ctx,'إسناد مهمة فنية',v.title+' · '+v.staff+' · '+v.date,v.child);
    });
    const list=section(host,'المهام والمتابعة');
    if(!data.tasks.length) empty(list,'لا توجد تكليفات.');
    for(const x of data.tasks) {
      const item=card(list,x.title,x.staff+' · '+x.date+' · '+(x.state==='open'?'تحتاج متابعة':'مكتملة'),x.child?[childLink(api,x.child)]:[],x.note);
      if(x.state==='open') editor(ctx,item,'إغلاق المهمة',[noteField('نتيجة المتابعة')],v=>{
        x.state='done';x.note=v.note;record(ctx,'إغلاق مهمة فنية',x.title+' · '+v.note,x.child);
      });
    }
    const links=section(host,'مراجعات المشرف');
    card(links,'ساعات المتدربين',fmt(data.trainees.filter(t=>t.state==='review').length)+' بانتظار الاعتماد',allowed(api,'training')?[link(api,'مراجعة الساعات','training')]:[]);
  }
  function families(ctx) {
    const {host,data,api}=ctx,entry=section(host,'لقاء ولي الأمر');
    editor(ctx,entry,'تسجيل لقاء أسري',[personField(api),select('staff','مسؤول اللقاء',ctx.staff),dayField(api),field('participant','صفة المشارك من الأسرة'),noteField('موضوع اللقاء والاتفاق'),field('follow','تاريخ المتابعة','date',{required:false})],v => {
      if(v.follow && v.follow<v.date) return 'تاريخ المتابعة يسبق اللقاء.';
      data.family.unshift({...v,id:uid(data,'f'),done:false});record(ctx,'لقاء أسري',v.participant+' · '+v.staff+' · '+v.note+(v.follow?' · متابعة '+v.follow:''),v.child);
    });
    const list=section(host,'سجل لقاءات الأسرة');
    if(!data.family.length) empty(list,'لا توجد لقاءات مسجلة.');
    for(const x of data.family) {
      const item=card(list,childLink(api,x.child),x.date+' · '+x.participant+' · '+x.staff,[],x.note+(x.follow?' · متابعة '+x.follow:'')+(x.done?' · اكتملت المتابعة':''));
      if(x.follow && !x.done) editor(ctx,item,'توثيق متابعة الأسرة',[noteField('نتيجة متابعة الاتفاق')],v=>{
        x.done=true;x.result=v.note;record(ctx,'متابعة لقاء أسري',v.note,x.child);
      });
      if(x.result) item.append(el('p',x.result,'op-detail'));
    }
  }
  function rooms(ctx) {
    const {api,data,host}=ctx,entry=section(host,'قاعات الفرع');
    const current=new Set(catalog(api,'rooms'));
    for(const room of data.rooms.filter(item=>current.has(item.name))) {
      const item=card(entry,room.name,'السعة '+fmt(room.capacity)+' أماكن');
      editor(ctx,item,'تعديل سعة '+room.name,[field('capacity','عدد الأماكن','number',{min:1,max:999,value:room.capacity})],v=>{
        if(data.workshops.some(work=>work.room===room.id && work.date>=today(api) && work.capacity>v.capacity)) return 'توجد ورشة مجدولة بسعة أكبر في هذه القاعة.';
        const old=String(room.capacity);room.capacity=v.capacity;record(ctx,'تعديل سعة '+room.name,String(v.capacity),'',old);
      });
    }
    if(!current.size) empty(entry,'أضف أسماء القاعات من الإعدادات المركزية.');
    const staff=section(host,'الفريق وتوزيع القاعات');
    card(staff,'فريق الفرع',ctx.staff.join(' · '),allowed(api,'staff')?[link(api,'فتح دليل الموظفين','staff')]:[]);
    editor(ctx,staff,'تخصيص قاعة لموظف',[select('room','القاعة',roomOptions(data)),select('staff','الموظف',ctx.staff),dayField(api),...timeFields('08:00','09:00')],v=>{
      const message=conflict(data,v,true);if(message) return message;
      data.allocations.push({...v,id:uid(data,'z'),allocation:true});record(ctx,'توزيع قاعة',roomName(data,v.room)+' · '+v.staff+' · '+v.date+' '+v.start+'–'+v.end);
    });
    const list=section(host,'الاستخدام المجدول');
    const uses=[...data.allocations.map(x=>({...x,label:'تخصيص للفريق'})),...data.bookings.filter(x=>x.state!=='absent').map(x=>({...x,label:x.type})),...data.workshops.map(x=>({...x,label:x.name}))].sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
    if(data.traineeGroup) {uses.push({...data.traineeGroup,label:'تدريب عملي للطلبة'});uses.sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));}
    if(!uses.length) empty(list,'لا يوجد استخدام مجدول.');
    for(const x of uses) card(list,roomName(data,x.room),x.label+' · '+x.staff+' · '+x.date+' '+x.start+'–'+x.end);
  }
  function reports(ctx) {
    const {api,data,host}=ctx,entry=section(host,'نطاق التقرير');
    const filters=el('form',null,'op-form'),results=el('section',null,'op-section');
    const dateControl=labelText=>{
      const label=el('label',null,'op-field'),control=el('input');control.type='date';control.lang='en-GB';control.dir='ltr';
      control.value=today(api);control.required=true;label.append(el('span',labelText),control);filters.append(label);return control;
    };
    const from=dateControl('من تاريخ'),to=dateControl('إلى تاريخ'),child=el('select'),childLabel=el('label',null,'op-field');
    const options=allowed(api,'attendance')?childOptions(api):[];
    for(const o of [option('','كل الأطفال'),...options]) {const element=el('option',o.label);element.value=o.value;child.append(element);}
    childLabel.append(el('span','الطفل'),child);if(allowed(api,'attendance')) filters.append(childLabel);
    const submit=el('button','عرض التقرير','op-primary');submit.type='submit';filters.append(submit);
    entry.append(filters);host.append(results);
    results.setAttribute('aria-live','polite');
    function show() {
      results.replaceChildren(el('h2','نتائج '+(api.branch || 'الفرع')));
      if(from.value>to.value) return empty(results,'بداية الفترة لازم تكون قبل نهايتها.');
      const inDates=x=>x.date>=from.value && x.date<=to.value;
      const relevant=x=>inDates(x) && (!child.value || child.value===String(x.child));
      if(allowed(api,'appointments')) {
        const appointments=data.bookings.filter(relevant);
        card(results,'الخدمات المجدولة',fmt(appointments.length)+' مواعيد · '+fmt(appointments.filter(x=>x.state==='done').length)+' جلسات مكتملة');
      }
      if(allowed(api,'subscriptions')) card(results,'اشتراكات الفترة',fmt(data.subscriptions.filter(relevant).length)+' اشتراكات');
      if(!child.value && allowed(api,'training')) {
        const train=data.trainees.filter(inDates);
        card(results,'ساعات المتدربين',fmt(train.filter(x=>x.state!=='expected').length)+' سجلات حضور · '+fmt(train.filter(x=>x.state==='done').length)+' معتمدة');
      }
      if(!child.value && allowed(api,'workshops')) card(results,'الورش',fmt(data.workshops.filter(inDates).length)+' ورش');
      if(allowed(api,'accounts') && allowed(api,'financeReports',false)) {
        const sum=window.PalmFinance.financialSummary(data,api,inDates,child.value);
        card(results,'حركة الأموال','القبض '+money(sum.receipt)+' · الصرف '+money(sum.payment));
      }
      if(!allowed(api,'attendance')) return;
      const list=section(results,'أحداث الأطفال في الفترة');
      const events=(api.events || []).filter(e=>inDates(e) && e.childId && !e.internal && e.scope!=='audit' && (!e.permission || allowed(api,e.permission)) && (!child.value || child.value===String(e.childId))).sort((a,b)=>(String(b.date)+String(b.time)).localeCompare(String(a.date)+String(a.time)));
      if(!events.length) empty(list,'لا توجد أحداث مسجلة لهذه الفترة والاختيار.');
      for(const ev of events) card(list,childLink(api,ev.childId),ev.date+' · '+(ev.time || '')+' · '+(ev.text || api.kinds?.[ev.kind]?.label || ''),[],[ev.note,ev.actor].filter(Boolean).join(' · '));
    }
    filters.addEventListener('submit',event=>{event.preventDefault();if(filters.reportValidity()) show();});
    show();
  }
  const screens={care,services,subscriptions,appointments,assessments,training,workshops,supervision,families,reports,rooms};
  function dayAgenda(api) {
    const data=state(api),day=today(api),items=[];
    if(allowed(api,'appointments')) for(const x of data.bookings.filter(v=>v.date===day))
      items.push({time:x.start,title:x.type,description:childName(api,x.child)+' · '+roomName(data,x.room)+(x.state==='booked'?'':' · '+status[x.state]),route:'appointments/'+x.id});
    if(allowed(api,'training') && data.traineeGroup?.date===day) {
      const group=data.trainees.filter(t=>t.group===data.traineeGroup.id);
      items.push({time:data.traineeGroup.start,title:'تدريب عملي للطلبة',description:fmt(group.filter(t=>t.state!=='expected').length)+' من '+fmt(group.length)+' متدربين حضروا · '+roomName(data,data.traineeGroup.room),route:'training'});
    }
    if(allowed(api,'training')) for(const x of data.trainees.filter(v=>v.date===day && !v.group))
      items.push({time:x.start,title:'تدريب عملي · '+x.name,description:x.area+' · '+x.supervisor,route:'training'});
    if(allowed(api,'workshops')) for(const x of data.workshops.filter(v=>v.date===day))
      items.push({time:x.start,title:x.name.startsWith('ورشة')?x.name:'ورشة '+x.name,description:(x.price?money(x.price):'ورشة مجانية')+' · '+roomName(data,x.room),route:'workshops'});
    if(allowed(api,'care') && data.handover?.date===day && !data.handover.done && !data.shifts.some(x=>x.status==='pending'))
      items.push({time:data.handover.time,title:'تسليم وردية الإقامة',description:'مراجعة أذونات المقيمين وملاحظات الوردية',route:'care'});
    if(allowed(api,'care')) for(const x of data.shifts.filter(v=>v.date===day && v.status!=='cancelled' && visibleShift(api,v)))
      items.push({time:x.time,title:'تسليم الوردية '+x.shift,description:[shiftStates[x.status],x.actor+' إلى '+x.receiver].filter(Boolean).join(' · '),route:x.id?shiftPath(x):'care'});
    return items.sort((a,b)=>String(a.time).localeCompare(String(b.time)));
  }
  function render(route,host,api,message='') {
    if(route.split('/')[0]==='accounts') {window.PalmFinance.render(route,host,api,state(api));return;}
    host.replaceChildren();
    const shiftRoute=/^care\/shift\/([A-Za-z0-9_-]+)$/.exec(route);
    if(shiftRoute) {
      const data=state(api),row=data.shifts.find(x=>x.id===shiftRoute[1] && visibleShift(api,x));
      const page=el('div',null,'op-page');host.append(page);
      const heading=el('h1',row?'تسليم الوردية '+row.shift:'الطلب غير متاح في هذا الفرع');heading.tabIndex=-1;page.append(heading);
      if(message) {const notice=el('p',message,'op-message');notice.setAttribute('role','status');notice.tabIndex=-1;page.append(notice);notice.focus({preventScroll:true});}
      page.append(link(api,'العودة إلى الإقامة والورديات','care'));
      if(row) shiftCard({api,data,route,root:host,host:page,branchKey:careBranch(api),actorAtOpen:api.profile},page,row,true);
      return;
    }
    const bookingId=/^appointments\/([A-Za-z0-9_-]+)$/.exec(route)?.[1];
    const screenKey=bookingId?'appointments':route;
    if(!Object.hasOwn(screens,screenKey)) {
      host.append(el('h1','الشاشة غير موجودة'),link(api,'العودة إلى أقسام الفرع','areas'));return;
    }
    const screen=screens[screenKey];
    const wrapper=el('div',null,'op-page');host.append(wrapper);
    const heading=el('h1',bookingId?'تفاصيل الموعد':titles[screenKey]);heading.tabIndex=-1;wrapper.append(heading);
    if(message) {const notice=el('p',message,'op-message');notice.setAttribute('role','status');notice.tabIndex=-1;wrapper.append(notice);notice.focus({preventScroll:true});}
    if(!allowed(api,screenKey)) {empty(wrapper,'هذه الشاشة خارج صلاحيات الموظف الحالي.');return;}
    const data=state(api);
    const current=catalog(api,'rooms');
    for(const name of current) if(!data.rooms.some(room=>room.name===name)) data.rooms.push({id:uid(data,'r'),name,capacity:4});
    for(const room of data.rooms) room.active=current.includes(room.name);
    screen({route,bookingId,host:wrapper,root:host,api,data,staff:teamNames(api),branchKey:careBranch(api),actorAtOpen:api.profile});
  }
  window.PalmOperations={routes,render,dayAgenda,pendingHandovers,state};
})();
