(() => {
  'use strict';

  const latin = value => String(value ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0)-1632).replace(/[۰-۹]/g, d => d.charCodeAt(0)-1776);
  const money = value => new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(value) || 0);
  const keyOf = (api) => String(api.branchKey ?? '');
  const allows = (api, grant) => Boolean(grant && api.can(grant,false));
  const voucherGrants = {receipt:'accounts/receipt',payment:'accounts/payment'};
  const journalTypes = new Set(['journal','opening','closing','subscription']);
  const financeType = type => Boolean(voucherGrants[type]) || journalTypes.has(type) || type==='report';
  const requiredGrant = type => type==='closing'?'periodManage':voucherGrants[type];
  const documentNoun = type => ({receipt:'السند',payment:'السند',subscription:'استحقاق الاشتراك',report:'التقرير',departure:'ملف المغادرة',payroll:'كشف الراتب'}[type] || (journalTypes.has(type)?'القيد':'المستند'));
  function displayTitle(d) {
    const label=latin(d.label || documentNoun(d.type)).trim(),number=latin(d.number).trim();
    return number && !(' '+label+' ').includes(' '+number+' ')?label+' '+number:label;
  }
  function fileAllowed(api,d) {
    if(d?.type==='payroll')return Boolean(d.employeeId && allows(api,'staffPayroll') && window.PalmTeam?.employeeById(api,String(d.employeeId)));
    if(d?.type==='departure')return Boolean(d.childId && allows(api,'attendance') && allows(api,'export') && api.children.some(child=>String(child.id)===String(d.childId)));
    return true;
  }
  const channels = {telegram:'تليجرام',whatsapp:'واتساب',email:'بريد إلكتروني',sms:'رسالة نصية',phone:'هاتف'};
  const actions = {INSERT:'إضافة',UPDATE:'تعديل',DELETE:'حذف',POST:'ترحيل',REVERSE:'عكس الترحيل',VOID:'إلغاء',OTHER:'أخرى'};
  const modules = {ACC:'الحسابات والمالية',HR:'الموارد البشرية',CARE:'الرعاية والخدمات',APP:'إعدادات النظام'};
  const dt = new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'});
  const make = (tag, txt, cls) => {
    const node=document.createElement(tag);
    if (txt !== undefined && txt !== null) node.textContent=latin(txt);
    if (cls) node.className=cls;
    return node;
  };
  function button(label,run,cls) {
    const node=make('button',label,cls);
    node.type='button'; node.addEventListener('click',run); return node;
  }
  function field(caption,input) {
    const node=make('label',null,'dt-field'); node.append(make('span',caption),input); return node;
  }
  function select(items) {
    const node=make('select');
    for (const [value,label] of items) {const option=make('option',label);option.value=value;node.append(option);}
    return node;
  }
  const note=(host,text) => {host.textContent=latin(text);};
  function dialog(title,subtitle,wide=false) {
    const node=make('dialog',null,'dt-dialog'+(wide?' dt-wide':''));
    node.dir='rtl';node.setAttribute('aria-label',title);node.setAttribute('closedby','any');
    const header=make('div',null,'dt-head'),intro=make('div');
    intro.append(make('h1',title),make('p',subtitle));header.append(intro,button('إغلاق',()=>node.close(),'dt-close'));
    const body=make('div',null,'dt-body'),status=make('p',null,'dt-status');status.setAttribute('role','status');
    body.append(status);node.append(header,body);document.body.append(node);
    const dispose=()=>node.close();
    window.addEventListener('hashchange',dispose);
    window.addEventListener('pagehide',dispose);
    node.addEventListener('close',()=>{window.removeEventListener('hashchange',dispose);window.removeEventListener('pagehide',dispose);node.remove();},{once:true});
    node.showModal();
    return {node,body,status};
  }
  function descriptor(context) {
    const row=context.voucher;
    if (!row) {
      const d=context.document;
      if (!d || !d.type || !d.id || !d.permission) return null;
      return {...d,number:latin(d.number ?? d.id),id:String(d.id),lines:Array.isArray(d.lines)?d.lines:[]};
    }
    if (!Object.hasOwn(voucherGrants,row.flow) || !row.id) return null;
    const children=[...new Set((row.lines || []).map(l=>l.child).filter(Boolean))];
    return {type:row.flow,id:String(row.id),number:latin(context.number || row.no),label:'سند '+(row.flow==='receipt'?'قبض':'صرف'),
      date:row.date,employee:row.actor,branch:row.branch,childId:children.length===1 && row.lines.every(l=>l.child===children[0])?children[0]:'',
      permission:voucherGrants[row.flow],lines:(row.lines || []).map(l=>({label:[l.accountName,l.note,l.subscriptionName,l.assigneeName,l.paper].filter(Boolean).join(' · '),value:money(l.cents/100)})),
      totals:money(row.amount)+' '+(context.currency || 'ج.م.'),notes:row.notes,box:row.boxName,method:row.methodName,reference:row.reference,manual:row.manual,
      invoiceRef:row.invoiceRef,assignee:row.assigneeName,words:row.amountWords,party:[...new Set((row.lines || []).map(l=>l.accountName).filter(Boolean))].join('، '),
      lastActor:row.lastActor,voidReason:row.voidReason,status:row.status,voidBy:row.voidBy,voidDate:row.voidDate};
  }
  function printable(value) {
    if (value===undefined || value===null || value==='') return '—';
    if (Array.isArray(value)) return value.map(printable).join('، ');
    if (typeof value==='object') return Object.entries(value).map(([key,v])=>latin(key)+' · '+printable(v)).join('، ');
    return latin(value);
  }
  function documentLines(d,api) {
    const lines=[displayTitle(d),api.branch];
    const values=[['التاريخ',d.date],['الموظف',d.employee],['الخزينة',d.box],['الطريقة',d.method],['مرجع الدفع',d.reference],
      ['رقم الإيصال اليدوي',d.manual],['المستند المرجعي',d.invoiceRef],['المندوب',d.assignee],['الحالة',d.status==='void'?'ملغى':''],['سبب الإلغاء',d.voidReason],['ألغاه',d.voidBy],['تاريخ الإلغاء',d.voidDate]];
    for (const [label,v] of values) if(v) lines.push(label+' · '+v);
    for (const line of d.lines) lines.push([line.label,printable(line.value)].filter(Boolean).join(' · '));
    if (d.totals!==undefined && d.totals!==null && d.totals!=='') lines.push('الإجمالي · '+printable(d.totals));
    if (d.words) lines.push(d.words);
    if (d.notes) lines.push('البيان · '+d.notes);
    return lines.map(latin);
  }
  function noticeText(d,api) {
    if (!voucherGrants[d.type]) return documentLines(d,api).join('\n');
    const receipt=d.type==='receipt';
    return [receipt?'إشعار استلام نقدية':'إشعار صرف نقدية',(receipt?'تم استلام مبلغ ':'تم صرف مبلغ ')+d.totals,d.words,
      (receipt?'من ':'إلى ')+(d.party || '—'),displayTitle(d),'التاريخ · '+d.date,api.branch,d.status==='void'?'سند ملغى · '+(d.voidReason || ''):'',d.notes].filter(Boolean).join('\n');
  }
  const utf=text=>new TextEncoder().encode(text);
  function join(parts) {
    const dst=new Uint8Array(parts.reduce((n,p)=>n+p.byteLength,0));let off=0;
    for(const p of parts){dst.set(p,off);off+=p.byteLength;}return dst;
  }
  async function receiptPDF(lines) {
    if(document.fonts?.ready) await document.fonts.ready;
    const pages=[],width=1000,height=1414,margin=74;
    const canvas=make('canvas');canvas.width=width;canvas.height=height;
    const g=canvas.getContext('2d');if(!g) throw Error('تعذّر تجهيز PDF.');
    const font=getComputedStyle(document.body).fontFamily;
    function reset() {
      g.fillStyle='white';g.fillRect(0,0,width,height);g.fillStyle='#153e41';g.direction='rtl';g.textAlign='right';
      g.font='bold 34px '+font;g.fillText('بالم كيدز',width-margin,84);g.font='25px '+font;
    }
    let y=148;reset();
    function save(used) {
      // A receipt is short: keep only the used part of the page so the PDF is a compact slip, not an A4
      // sheet that is mostly white. Full pages stay full when the document runs past one page.
      const crop=Math.max(240,Math.min(height,Math.round(used)));
      let source=canvas;
      if (crop<height) {
        source=make('canvas');source.width=width;source.height=crop;
        source.getContext('2d').drawImage(canvas,0,0);
      }
      const raw=atob(source.toDataURL('image/jpeg',0.91).split(',')[1]);
      pages.push({bytes:Uint8Array.from(raw,c=>c.charCodeAt(0)),h:crop});
    }
    function line(text) {
      if (y>height-margin) {save(height);reset();y=148;}
      g.fillText(text,width-margin,y);y+=44;
    }
    for (const item of lines) {
      let current='';
      for (const word of latin(item).split(/\s+/u)) {
        const next=current?current+' '+word:word;
        if (g.measureText(next).width<=width-2*margin) {current=next;continue;}
        if (current) line(current);current='';
        for(const c of word) {if(current && g.measureText(current+c).width>width-2*margin) {line(current);current='';}current+=c;}
      }
      if (current) line(current);
    }
    save(y+margin*0.5);
    const parts=[utf('%PDF-1.4\n')],offsets=[0];let offset=parts[0].length;
    function append(bytes){parts.push(bytes);offset+=bytes.length;}
    function obj(n,...payload){offsets[n]=offset;append(utf(n+' 0 obj\n'));for(const part of payload)append(typeof part==='string'?utf(part):part);append(utf('\nendobj\n'));}
    obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
    obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
    pages.forEach((page,i)=>{
      const n=3+i*3,pt=(842*page.h/height).toFixed(1),cmd='q 595 0 0 '+pt+' 0 0 cm /Image0 Do Q';
      obj(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 '+pt+'] /Resources << /XObject << /Image0 '+(n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>');
      obj(n+1,'<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+page.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+page.bytes.length+' >>\nstream\n',page.bytes,'\nendstream');
      obj(n+2,'<< /Length '+cmd.length+' >>\nstream\n'+cmd+'\nendstream');
    });
    const xref=offset;append(utf('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+
      'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n'));
    return new Blob(parts,{type:'application/pdf'});
  }
  function download(file,name) {
    const address=URL.createObjectURL(file),a=make('a');a.download=latin(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-');
    a.href=address;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(address),10000);
  }
  const crcTable=Uint32Array.from({length:256},(_,i)=>{let v=i;for(let j=0;j<8;j++)v=(v&1)?0xedb88320^(v>>>1):v>>>1;return v>>>0;});
  function zip(files) {
    const body=[],central=[];let offset=0;
    const header=(size,signature)=>{const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);view.setUint32(0,signature,true);return {bytes,view};};
    for(const [filename,content] of Object.entries(files)) {
      const name=utf(filename),data=utf(content);let check=0xffffffff;
      for(const byte of data) check=crcTable[(check^byte)&255]^(check>>>8);
      const local=header(30,0x04034b50),index=header(46,0x02014b50);
      for(const [h,shift] of [[local,0],[index,2]]) {
        h.view.setUint16(4+shift,20,true);h.view.setUint16(12+shift,0x21,true);h.view.setUint32(14+shift,(check^0xffffffff)>>>0,true);
        h.view.setUint32(18+shift,data.length,true);h.view.setUint32(22+shift,data.length,true);h.view.setUint16(26+shift,name.length,true);
      }
      index.view.setUint16(4,20,true);index.view.setUint32(42,offset,true);
      body.push(local.bytes,name,data);central.push(index.bytes,name);offset+=30+name.length+data.length;
    }
    const dir=join(central),end=header(22,0x06054b50),count=Object.keys(files).length;
    end.view.setUint16(8,count,true);end.view.setUint16(10,count,true);end.view.setUint32(12,dir.length,true);end.view.setUint32(16,offset,true);
    return new Blob([...body,dir,end.bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  function workbook(rows) {
    const xml=value=>latin(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const sheets='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const relationship=(id,type,target)=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>';
    const cells=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,c)=>'<c r="'+String.fromCharCode(65+c)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join('')+'</row>').join('');
    return zip({'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
      '_rels/.rels':relationship('rId1','officeDocument','xl/workbook.xml'),
      'xl/workbook.xml':'<workbook xmlns="'+sheets+'" xmlns:r="'+rel+'"><sheets><sheet name="سجل الرقابة" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels':relationship('rId1','worksheet','worksheets/sheet1.xml'),
      'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+sheets+'"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"/></sheetViews><sheetData>'+cells+'</sheetData></worksheet>'});
  }
  function open(kind,api,context={}) {
    const d=descriptor(context),branch=keyOf(api),profile=api.profile;
    if(!d || !branch || context.branchKey!==api.branchKey || !['share','audit'].includes(kind)) return false;
    const knownFinance=financeType(d.type),required=requiredGrant(d.type);
    const voucherScreen=voucherGrants[d.type];
    const permitted=()=>voucherScreen
      ? kind==='audit' ? allows(api,'audit') && api.act(voucherScreen,'history')
        : api.act(voucherScreen,'print') && api.act(voucherScreen,'share')
      : allows(api,kind==='audit'?'audit':(context.permission || 'voucherPrint'));
    const active=()=>keyOf(api)===branch && api.profile===profile && fileAllowed(api,d) &&
      (!knownFinance || voucherScreen || allows(api,'accounts')) && allows(api,d.permission) &&
      (!required || allows(api,required)) && permitted() && (!d.branch || d.branch===api.branch) &&
      (context.canAccess===undefined || typeof context.canAccess==='function' && context.canAccess());
    if(!active()) return false;
    const title=displayTitle(d),voucher=Boolean(voucherGrants[d.type]),noun=documentNoun(d.type);
    const artifact=voucher?'الإيصال':noun,bodyText=voucher?'نص الإشعار':'نص '+noun,preview='معاينة '+noun+' الرسمي';
    const log=(action,after)=>api.log(action,title,'',after,d.permission,{document:{type:d.type,id:d.id,number:d.number,permission:d.permission,
      ...(d.type==='payroll' && d.employeeId?{employeeId:String(d.employeeId)}:{}),...(d.type==='departure' && d.childId?{childId:String(d.childId)}:{})}});
    const ui=dialog(kind==='share'?'إرسال وتصدير '+artifact:'سجل الرقابة والتعديلات',title+' · '+api.branch,kind==='audit');
    const guard=()=>{if(!ui.node.open) return false;if(active())return true;ui.node.close();return false;};
    if(kind==='audit') {
      const pane=make('section',null,'dt-audit');ui.body.prepend(pane);
      let serverRows=[];
      const data=()=>[...serverRows,...api.audit.filter(e=>{
        if(e.branch && e.branch!==api.branch || e.permission && !allows(api,e.permission)) return false;
        const ref=docOf(e);return ref?.type===d.type && String(ref.id)===d.id;
      })];
      const isJournal=journalTypes.has(d.type),cards=make('div',null,'dt-history');
      function drawHistory() {
        const rows=data();cards.replaceChildren();
        if(!rows.length) cards.append(make('p',isJournal?'لا توجد أحداث رقابية مسجلة لهذا القيد.':'لا توجد أحداث مسجلة حتى الآن.','dt-hint'));
        else if(isJournal) {
          const wrap=make('div',null,'dt-table-scroll'),table=make('table'),head=table.createTHead().insertRow();
          for(const name of ['التوقيت','المستخدم','الإجراء','العملية','التفاصيل']){const th=make('th',name);th.scope='col';head.append(th);}
          const body=table.createTBody();
          for(const e of rows) {const row=body.insertRow();for(const text of [e.time,e.employee,actions[actionCode(e)],e.action,changeDetails(e,api)])row.insertCell().textContent=latin(text);}
          wrap.append(table);cards.append(wrap);
        } else {
          for(const e of rows) {
            const record=make('article',null,'dt-history-row'),top=make('div');
            top.append(make('b',e.action),make('time',e.time));record.append(top,make('strong',e.employee),make('p',e.label),make('p',changeDetails(e,api)));
            cards.append(record);
          }
        }
      }
      drawHistory();
      if(voucherScreen) window.PalmStore.voucherHistory(branch,voucherScreen,d.id).then(events=>{
        if(!guard())return;
        serverRows=events.map(event=>({time:new Date(event.event_at).toLocaleString('en-GB',{timeZone:'Africa/Cairo'}),
          employee:event.employee,action:event.event_code==='review'?'مراجعة السند':'إلغاء مراجعة السند',
          label:title,branch:api.branch,document:{type:d.type,id:d.id,number:d.number}}));
        drawHistory();
      }).catch(error=>{
        if(ui.node.open && error?.code!=='PGRST202')note(ui.status,'تعذّر تحميل مراجعات السند من الخادم.');
      });
      const advanced=make('details',null,'dt-advanced'),advancedHost=make('div');
      advanced.append(make('summary','الرقابة التفصيلية والتصدير'),advancedHost);
      advanced.addEventListener('toggle',()=>{
        if(!advanced.open)return;
        if(!guard())return;advancedHost.replaceChildren();auditPanel(advancedHost,api,data,guard,d,log);
      });
      pane.append(cards,advanced);
      return true;
    }
    let options,composition;
    const message=noticeText(d,api);
    const contactQuery={type:d.type,branchKey:api.branchKey,permission:context.permission || 'voucherPrint',childId:d.childId,employeeId:d.employeeId};
    const contacts=()=>window.PalmContacts?.forDocument(api,contactQuery) || [];
    function restore() {
      if(!guard())return;
      if(composition) composition.remove();options.hidden=false;note(ui.status,'');
    }
    function draft(asFile) {
      if(!guard()) return;
      options.hidden=true;composition=make('section',null,'dt-compose');
      const heading=make('h2',asFile?'مشاركة ملف PDF':'مشاركة '+bodyText);
      const summary=make('p','تجربة محلية. اختر جهة للاطلاع على مسودة المشاركة.','dt-hint');
      const list=contacts(),picker=select([['','اختر جهة اتصال'],...list.map(c=>[c.key,c.label+' · '+(channels[c.channel] || c.channel)])]);
      const payload=make('p',asFile?title+'.pdf':message,'dt-message');const result=make('p',null,'dt-result');result.setAttribute('role','status');
      composition.append(heading,summary,payload);
      if(list.length) {
        const confirm=button('تجهيز مسودة المشاركة',()=>{
          if(!guard())return;
          const initial=list.find(c=>c.key===picker.value);
          const to=contacts().find(c=>initial && c.key===initial.key && c.channel===initial.channel && c.address===initial.address);
          if(!to){note(result,'اختر جهة متاحة ضمن إعدادات الفرع.');return;}
          log(asFile?'تجهيز مسودة مشاركة PDF':'تجهيز مسودة مشاركة نص',{channel:channels[to.channel] || to.channel,recipient:to.label,delivery:'مسودة محلية'});
          note(result,'مسودة محلية جاهزة · '+to.label+' · '+(channels[to.channel] || to.channel)+' · لم تُرسل.');
        },'dt-primary');
        composition.append(field('جهة الاستلام',picker),confirm);
      } else {
        composition.append(make('p','لا توجد جهة متاحة للمستند وفق صلاحياتك وإعدادات الفرع.','dt-hint'));
      }
      if(allows(api,'contactView') && d.childId) composition.append(button('وسائل اتصال الأسرة',()=>{if(guard()){ui.node.close();api.go('child/'+encodeURIComponent(d.childId)+'/contacts');}}));
      if(allows(api,'contactView') && d.employeeId) composition.append(button('وسائل اتصال الموظف',()=>{if(guard()){ui.node.close();api.go('staff/'+encodeURIComponent(d.employeeId)+'/contacts');}}));
      if(allows(api,'telegramSettings')) composition.append(button('إعدادات تليجرام',()=>{if(guard()){ui.node.close();api.go('telegram');}}));
      composition.append(result,button('رجوع',restore));ui.body.insertBefore(composition,ui.status);heading.tabIndex=-1;heading.focus();
    }
    const printView=async thermal=>{
      if(!guard())return;
      const cb=thermal?context.onThermal:context.onOfficial;
      if(typeof cb==='function') {ui.node.close();cb();return;}
      if(thermal){note(ui.status,'المعاينة الحرارية غير متاحة لهذا المستند.');return;}
      options.hidden=true;composition=make('section',null,'dt-compose');composition.append(make('h2',preview),...documentLines(d,api).map(s=>make('p',s)),button('رجوع',restore));
      ui.body.insertBefore(composition,ui.status);
    };
    const choices=[
      ['مشاركة '+artifact+' (ملف PDF لكل التطبيقات)','share',()=>draft(true)],
      [voucher?'تحميل إيصال PDF':'تحميل '+noun+' بصيغة PDF','download',async()=>{
        if(!guard())return;
        note(ui.status,'جارٍ تجهيز الملف…');
        try {
          const file=await receiptPDF(documentLines(d,api));
          if(!guard())return;
          let url=null,stored=false;
          try {
            const rec=await window.PalmStore?.documentFile?.({branch:keyOf(api),type:d.type,id:d.id,blob:file,name:title+'.pdf'});
            if(rec && rec.url){url=rec.url;stored=Boolean(rec.stored);}
          } catch {}
          if(!guard())return;
          let saved=null;
          if(url){try {const res=await fetch(url);if(res.ok) saved=await res.blob();} catch {}}
          if(!guard())return;
          download(saved || file,title+'.pdf');
          log('تنزيل PDF',stored?'نسخة محفوظة على الخادم':'ملف محلي');
          note(ui.status,stored?'تم تجهيز ملف PDF من النسخة المحفوظة.':'تم تجهيز ملف PDF للتنزيل.');
        }
        catch {if(guard())note(ui.status,'تعذّر تجهيز ملف PDF. حاول مرة أخرى.');}
      }],
      [preview,'preview',()=>printView(false)],
      ['مشاركة '+bodyText+' (كل التطبيقات)','text',()=>draft(false)],
      [voucher?'طباعة إيصال حراري (80mm)':'طباعة '+noun+' (80mm)','thermal',()=>printView(true)],
      ['نسخ '+bodyText,'copy',async()=>{
        if(!guard())return;
        try{await navigator.clipboard.writeText(message);if(guard()){log('نسخ '+bodyText,'نسخ محلي');note(ui.status,'نُسخ '+bodyText+'.');}}
        catch {if(!guard())return;options.hidden=true;composition=make('section',null,'dt-compose');
          const input=make('textarea');input.value=message;input.readOnly=true;composition.append(field('حدّد النص وانسخه',input),button('رجوع',restore));
          ui.body.insertBefore(composition,ui.status);input.select();}
      }]
    ];
    const paths={share:'M18 5a3 3 0 1 0 0 .1M6 12a3 3 0 1 0 0 .1m12 7a3 3 0 1 0 0 .1M8.5 10.5l7-4m-7 7l7 4',
      download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',preview:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
      text:'M3 5h18v12H9l-6 4zm4 4h10M7 13h7',thermal:'M6 3h12v18l-3-2-3 2-3-2-3 2zm3 5h6m-6 4h6',copy:'M9 8h11v13H9zM5 17H3V3h12v2'};
    options=make('div',null,'dt-share');
    for(const [label,key,run] of choices) {
      if(key==='thermal' && ['departure','payroll'].includes(d.type) && typeof context.onThermal!=='function')continue;
      const b=button(label,run,'dt-option');b.dataset.dtAction=key;
      const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
      icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
      const p=document.createElementNS(icon.namespaceURI,'path');p.setAttribute('d',paths[key]);icon.append(p);b.prepend(icon);options.append(b);
    }
    ui.body.prepend(options);return true;
  }
  function docOf(entry) {
    if(entry.document?.id && entry.document?.type) return entry.document;
    for(const snapshot of [entry.after,entry.before]) {
      if(snapshot?.id && Object.hasOwn(voucherGrants,snapshot.flow)) return {type:snapshot.flow,id:String(snapshot.id),number:snapshot.no,permission:voucherGrants[snapshot.flow]};
    }
    return null;
  }
  function actionCode(entry) {
    if(Object.hasOwn(actions,entry.actionCode))return entry.actionCode;
    const text=String(entry.action || '');
    if(/عكس الترحيل|عكس قيد/.test(text))return 'REVERSE';
    if(/حذف|مسح/.test(text))return 'DELETE';
    if(/إلغاء|الغاء/.test(text))return 'VOID';
    if(/ترحيل/.test(text))return 'POST';
    if(/تعديل|تحديث|تصحيح|تغيير|إيقاف|اعتماد/.test(text))return 'UPDATE';
    if(/إنشاء|إنشا|إنضمام|إضافة|إدخال|تسجيل/.test(text))return 'INSERT';
    return 'OTHER';
  }
  function moduleCode(entry) {
    if(Object.hasOwn(modules,entry.module))return entry.module;
    const ref=docOf(entry),perm=entry.permission || ref?.permission || '';
    if(ref?.type==='departure')return 'CARE';
    if(ref?.type==='payroll')return 'HR';
    if(/^(accounts|finance|voucher|journal|opening|periodManage)/.test(perm) || ref && financeType(ref.type) || /سند|قيد مالي/.test(entry.action || ''))return 'ACC';
    if(/^(staff|employee|payroll|device)/.test(perm) || /موظف|بصمة|راتب/.test(entry.label || ''))return 'HR';
    if(/^(settings|security|catalog|audit|telegram|branchRegistry)/.test(perm) || /إعداد|صلاحية/.test(entry.action || ''))return 'APP';
    return perm?'CARE':'APP';
  }
  const sensitive=/password|passwd|secret|token|authorization|base64|filebytes|rawdata|مفتاح التشفير|كلمة المرور/i;
  const contactFields=new Set(['phone','email','address','emergencyName','emergencyPhone','landline','whatsapp','telegram']);
  const canReadField=(api,key)=>!sensitive.test(key) && (!contactFields.has(key) || allows(api,'contactView'));
  const captions={id:'المعرّف',flow:'نوع السند',no:'رقم السند',type:'النوع',date:'التاريخ',branch:'الفرع',employee:'الموظف',actor:'سجّله',
    lastActor:'آخر تعديل',revision:'الإصدار',status:'الحالة',amount:'المبلغ',amountWords:'المبلغ بالحروف',box:'كود الخزينة',boxName:'الخزينة',
    method:'كود طريقة الدفع',methodName:'طريقة الدفع',reference:'المرجع',manual:'الرقم اليدوي',notes:'ملاحظات',lines:'البنود',label:'البيان',
    account:'الحساب',accountName:'اسم الحساب',child:'الطفل',cents:'المبلغ بالقروش',note:'البيان',subscription:'الاشتراك',subscriptionName:'اسم الاشتراك',
    voidReason:'سبب الإلغاء',voidDate:'تاريخ الإلغاء',voidBy:'ألغاه',requestId:'مرجع العملية',permission:'الصلاحية',channel:'القناة',recipient:'الجهة',delivery:'التسليم'};
  function snapshot(value,api) {
    if(value===undefined || value===null || value==='')return '—';
    if(Array.isArray(value)) return value.map((v,i)=>String(i+1)+'. '+snapshot(v,api)).join('\n');
    if(typeof value==='object') return Object.entries(value).filter(([k])=>canReadField(api,k)).map(([k,v])=>(captions[k] || latin(k))+' · '+snapshot(v,api)).join('\n') || '—';
    return latin(value);
  }
  function changeDetails(e,api) {
    if(e.changeDetails || e.reason)return latin(e.changeDetails || e.reason);
    if(!e.before || typeof e.before!=='object' || !e.after || typeof e.after!=='object') {
      if(e.after && typeof e.after==='object') {
        return [e.after.amount!==undefined?'قيمة السند · '+money(e.after.amount):'',e.after.notes || e.after.reason || e.after.voidReason ||
          (e.after.delivery?[e.after.delivery,e.after.recipient].filter(Boolean).join(' · '):'')].filter(Boolean).join('\n') || latin(e.label);
      }
      return [e.before?'قبل · '+snapshot(e.before,api):'',e.after?'بعد · '+snapshot(e.after,api):''].filter(Boolean).join('\n') || '—';
    }
    const changes=[];
    for(const key of new Set([...Object.keys(e.before),...Object.keys(e.after)])) {
      if(!canReadField(api,key) || JSON.stringify(e.before[key])===JSON.stringify(e.after[key]))continue;
      changes.push((captions[key] || latin(key))+' · '+snapshot(e.before[key],api)+' ← '+snapshot(e.after[key],api));
    }
    return changes.join('\n') || '—';
  }
  const headerCols=['التوقيت','المستخدم','الحركة','القسم','العملية','مرجع السجل','الفرع','الجهاز','السبب','قبل','بعد'];
  function values(entry,api) {
    const d=docOf(entry);
    return [entry.time,entry.employee,actions[actionCode(entry)],modules[moduleCode(entry)],[entry.action,entry.label].filter(Boolean).join(' · '),
      d?.number || entry.recordId || '—',entry.branch,entry.device || '—',entry.reason || entry.after?.voidReason || '—',snapshot(entry.before,api),snapshot(entry.after,api)].map(latin);
  }
  function details(entry,api) {
    const node=make('div',null,'dt-detail'),v=values(entry,api);
    for(const i of [5,6,7,8,9,10]) {const sec=make('div');sec.append(make('b',headerCols[i]),make('p',v[i]));node.append(sec);}
    return node;
  }
  function period(name,today) {
    const to=new Date(today+'T12:00:00Z'),from=new Date(to);
    if(name==='yesterday') {from.setUTCDate(from.getUTCDate()-1);to.setUTCDate(to.getUTCDate()-1);}
    if(name==='week') from.setUTCDate(from.getUTCDate()-6);
    if(name==='month') from.setUTCDate(from.getUTCDate()-29);
    if(name==='current') from.setUTCDate(1);
    if(name==='year') from.setUTCMonth(0,1);
    return [from.toISOString().slice(0,10),to.toISOString().slice(0,10)];
  }
  function auditPanel(host,api,source,guard,doc,log) {
    const today=dt.format(new Date()),base=period('month',today);
    const filter={q:'',action:'',module:'',from:doc?'':base[0],to:doc?'':base[1],size:50,page:1,mode:'cards',expand:false};
    const summary=make('div',null,'dt-kpis'),tools=make('div',null,'dt-filters'),results=make('div',null,'dt-results'),pager=make('nav',null,'dt-pager'),
      toolbar=make('div',null,'dt-bar'),feedback=make('p',null,'dt-status');
    feedback.setAttribute('role','status');pager.setAttribute('aria-label','صفحات سجل الرقابة');
    if(doc) {
      const info=make('details',null,'dt-info');info.append(make('summary','بيانات المستند'));
      const facts=[['مرجع '+documentNoun(doc.type),doc.number],['التاريخ',doc.date],['الحالة',doc.status==='void'?'ملغى':doc.status==='active'?'ساري':doc.status],['الطرف',doc.party],
        ['الفرع',api.branch],['الصافي',doc.totals],['أنشئ بواسطة',doc.employee],['آخر تحديث بواسطة',doc.lastActor],['ملاحظات',doc.notes],['سبب الإلغاء',doc.voidReason]];
      for(const [key,v] of facts) if(v)info.append(make('p',key+' · '+printable(v)));host.append(info);
    }
    const q=make('input');q.type='search';q.placeholder=doc?'ابحث في حركات '+documentNoun(doc.type):'رقم المستند أو العملية أو المستخدم';
    const action=select([['',doc?'كل الحركات':'كل العمليات'],...Object.entries(actions).filter(([a])=>!doc || ['INSERT','UPDATE','DELETE','OTHER'].includes(a))]);
    const from=make('input'),to=make('input');from.type=to.type='date';from.value=filter.from;to.value=filter.to;
    const module=select([['','كل الأقسام'],...Object.entries(modules)]);
    if(!doc) {
      const periods=make('div',null,'dt-periods');
      for(const [key,label] of [['today','اليوم'],['yesterday','أمس'],['week','آخر 7 أيام'],['month','آخر 30 يومًا'],['current','هذا الشهر'],['year','هذه السنة']]) {
        const b=button(label,()=>{[from.value,to.value]=period(key,today);runFilter();mark(key);});b.dataset.period=key;periods.append(b);
      }
      function mark(key) {for(const b of periods.children)b.setAttribute('aria-pressed',String(b.dataset.period===key));}
      mark('month');from.addEventListener('change',()=>mark(''));to.addEventListener('change',()=>mark(''));
      host.append(periods);tools.append(field('من تاريخ',from),field('إلى تاريخ',to),field('القسم',module));
    }
    tools.append(field('نوع الحركة',action),field(doc?'بحث في السجل (F3)':'بحث في السجل',q));
    const size=select([['25','25'],['50','50'],['100','100'],['250','250'],['all','الكل']]);size.value='50';
    if(doc) tools.append(field('جلسات في الصفحة',size));
    function runFilter() {
      filter.q=q.value.trim().toLocaleLowerCase();filter.action=action.value;filter.module=doc?'':module.value;
      filter.from=from.value;filter.to=to.value;filter.page=1;filter.size=size.value==='all'?Infinity:Number(size.value);draw();
    }
    q.addEventListener('input',runFilter);
    for(const input of [action,module,from,to,size]) input.addEventListener('change',runFilter);
    if(!doc) tools.append(button('إعادة ضبط',()=>{
      q.value=module.value=action.value='';[from.value,to.value]=base;
      for(const b of host.querySelectorAll('[data-period]'))b.setAttribute('aria-pressed',String(b.dataset.period==='month'));
      runFilter();
    }));
    const modeCards=button('بطاقات',()=>{filter.mode='cards';draw();}),modeTable=button('جدول',()=>{filter.mode='table';draw();});
    const expand=button('فتح الكل',()=>{filter.expand=!filter.expand;draw();});
    toolbar.append(modeCards,modeTable);if(doc) toolbar.append(expand);
    toolbar.append(button('تحديث',()=>{if(guard()){draw();note(feedback,'تم تحديث السجل.');}}));
    const specificAllowed=e=>{
      const ref=docOf(e);
      if(!fileAllowed(api,ref))return false;
      const finance=ref && financeType(ref.type),required=ref && requiredGrant(ref.type);
      return !(e.branch && e.branch!==api.branch) && (!e.permission || allows(api,e.permission)) &&
        (!ref || (!finance || allows(api,'accounts')) && (!ref.permission || allows(api,ref.permission)) && (!required || allows(api,required)));
    };
    const filtered=()=> {
      if(!guard() || filter.from && filter.to && filter.from>filter.to)return [];
      return source().filter(specificAllowed).filter(e=>{
        const code=actionCode(e),group=doc&&!['INSERT','UPDATE','DELETE'].includes(code)?'OTHER':code,day=String(e.time || '').slice(0,10);
        return (!filter.action || group===filter.action) && (!filter.module || moduleCode(e)===filter.module) &&
          (!filter.from || day>=filter.from) && (!filter.to || day<=filter.to) &&
          (!filter.q || values(e,api).join(' ').toLocaleLowerCase().includes(filter.q));
      });
    };
    const canExport=()=>guard() && allows(api,'export');
    if(canExport()) {
      toolbar.append(button('تصدير إكسل',()=>{
        if(!canExport())return;const entries=filtered();if(!entries.length){note(feedback,'لا توجد حركات للتصدير.');return;}
        const title='سجل الرقابة · '+(doc?displayTitle(doc)+' · ':'')+api.branch;
        const sheet=workbook([[title],[...headerCols],...entries.map(e=>values(e,api))]);
        if(!canExport())return;download(sheet,title+'.xlsx');log('تصدير سجل الرقابة',entries.length+' حركة');note(feedback,'تم تجهيز ملف Excel.');
      }));
      if(doc) toolbar.append(button('طباعة / PDF',async()=>{
        if(!canExport())return;
        const entries=filtered();if(!entries.length){note(feedback,'لا توجد حركات للطباعة.');return;}
        const page=dialog('طباعة سجل الرقابة',displayTitle(doc)+' · '+api.branch,true);
        const paper=make('article',null,'dt-print-page');
        const paint=items=>{
          const lines=['رقابة '+displayTitle(doc),api.branch,...items.flatMap(e=>values(e,api).map((v,i)=>headerCols[i]+' · '+v))];
          paper.replaceChildren(...lines.map(text=>make('p',text)));
        };
        paint(entries);
        page.body.prepend(paper,button('طباعة أو حفظ PDF',()=>{
          const current=canExport()?filtered():[];
          if(!current.length){page.node.close();return;}
          paint(current);log('طباعة سجل الرقابة',current.length+' حركة');window.print();
        }));
      }));
    }
    host.classList.add('dt-audit');host.append(tools,summary,toolbar,feedback,results,pager);
    q.dataset.dtSearch='';
    function grouped(list) {
      if(!doc)return list.map(e=>[e]);
      const map=new Map();
      for(const e of list) {const key=e.groupKey || e.sessionId || Symbol();if(!map.has(key))map.set(key,[]);map.get(key).push(e);}
      return Array.from(map.values());
    }
    function showDetails(group) {
      if(!guard())return;
      const allowed=source().filter(specificAllowed),items=group.filter(e=>allowed.includes(e));
      if(!items.length)return;
      const p=dialog('تفاصيل حركة الرقابة',items[0].action+' · '+(items[0].employee || ''),true);
      for(const e of items) {p.body.insertBefore(make('h2',[e.action,e.time].filter(Boolean).join(' · ')),p.status);p.body.insertBefore(details(e,api),p.status);}
    }
    function draw() {
      if(!guard()) {host.replaceChildren(make('p','السجل غير متاح.'));return;}
      const list=filtered(),groups=grouped(list);
      summary.replaceChildren();results.replaceChildren();pager.replaceChildren();
      if(filter.from && filter.to && filter.from>filter.to)note(feedback,'تاريخ النهاية يسبق تاريخ البداية.');
      else note(feedback,'');
      const counters=[['الحركات',list.length],['إضافة',list.filter(e=>actionCode(e)==='INSERT').length],['تعديل',list.filter(e=>actionCode(e)==='UPDATE').length],
        ['حذف',list.filter(e=>actionCode(e)==='DELETE').length],['المستخدمون',new Set(list.map(e=>e.actorId || e.employee).filter(Boolean)).size]];
      if(doc)counters.push(['آخر حركة',list.map(e=>e.time).filter(Boolean).sort().at(-1) || '—']);
      for(const [name,value] of counters){const tile=make('div');tile.append(make('small',name),make('b',value));summary.append(tile);}
      modeCards.setAttribute('aria-pressed',String(filter.mode==='cards'));modeTable.setAttribute('aria-pressed',String(filter.mode==='table'));
      expand.textContent=filter.expand?'طي الكل':'فتح الكل';expand.setAttribute('aria-pressed',String(filter.expand));
      const size=Number.isFinite(filter.size)?filter.size:Math.max(1,groups.length),pages=Math.max(1,Math.ceil(groups.length/size));
      filter.page=Math.min(pages,Math.max(1,filter.page));
      const page=groups.slice((filter.page-1)*size,filter.page*size);
      if(!page.length)results.append(make('p',doc?'لا توجد حركات رقابة مطابقة لهذا المستند.':'لا توجد حركات مطابقة للبحث والفترة المحددة.','dt-hint'));
      else if(filter.mode==='cards'){
        for(const group of page) {
          const e=group[0],v=values(e,api),block=make('details',null,'dt-record'),s=make('summary');
          s.append(make('strong',e.action),make('span',e.label),make('small',[v[1],v[0],group.length>1?group.length+' حركات':''].filter(Boolean).join(' · ')));
          block.append(s);if(doc)block.open=filter.expand;
          for(const item of group)block.append(details(item,api));results.append(block);
        }
      } else {
        const wrap=make('div',null,'dt-table-scroll'),table=make('table');table.append(make('caption',doc?'جلسات الرقابة':'حركات الفرع'));const head=table.createTHead().insertRow();
        for(const name of ['م','التوقيت','المستخدم','الحركة','العملية','المرجع','التفاصيل']) {const th=make('th',name);th.scope='col';head.append(th);}
        const body=table.createTBody();
        for(const [i,group] of page.entries()) {
          const v=values(group[0],api),row=body.insertRow();
          for(const txt of [(filter.page-1)*size+i+1,v[0],v[1],v[2],v[4],v[5]])row.insertCell().textContent=latin(txt);
          row.insertCell().append(button('التفاصيل',()=>showDetails(group)));
          if(doc && filter.expand){const cell=body.insertRow().insertCell();cell.colSpan=7;for(const entry of group)cell.append(details(entry,api));}
        }
        wrap.append(table);results.append(wrap);
      }
      const prev=button('السابق',()=>{filter.page--;draw();}),next=button('التالي',()=>{filter.page++;draw();});
      prev.disabled=filter.page===1;next.disabled=filter.page>=pages;
      pager.append(prev,make('span',filter.page+' / '+pages),next);
    }
    draw();
  }
  function renderAudit(host,api,scopedEntries) {
    const branch=keyOf(api),profile=api.profile;
    const allowed=()=>Boolean(branch) && keyOf(api)===branch && api.profile===profile && allows(api,'audit') && typeof scopedEntries==='function';
    host.replaceChildren();
    if(!allowed()){host.append(make('p','السجل غير متاح.'));return false;}
    const pane=make('section',null,'dt-audit');pane.setAttribute('aria-label','الرقابة الرئيسية');
    const mast=make('div',null,'dt-mast'),heading=make('h1','الرقابة الرئيسية');heading.tabIndex=-1;
    mast.append(heading,make('p',api.branch+' · '+api.employee));host.append(mast,pane);
    auditPanel(pane,api,scopedEntries,allowed,null,(action,after)=>api.log(action,'الرقابة الرئيسية','',after,'audit'));return true;
  }
  document.addEventListener('keydown',event=>{
    if(event.key!=='F3')return;
    const overlay=Array.from(document.querySelectorAll('dialog[open]')).at(-1);
    const input=(overlay || document).querySelector('[data-dt-search]');
    if(input && input.getClientRects().length){event.preventDefault();input.focus();}
  });
  window.PalmDocumentTools={open,renderAudit,exportExcel:(rows,title)=>download(workbook(rows),title+'.xlsx')};
})();
