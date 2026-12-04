(() => {
  'use strict';

  const make=(tag,caption,cls)=>{
    const node=document.createElement(tag);
    if(caption!=null)node.textContent=caption;
    if(cls)node.className=cls;
    return node;
  };
  function button(caption,action,cls='vch-action'){
    const node=make('button',caption,cls);node.type='button';node.onclick=action;return node;
  }
  function field(host,caption,control){
    const label=make('label',null,'vch-field');label.append(make('span',caption),control);host.append(label);return control;
  }
  function select(items,value){
    const node=make('select');
    for(const [key,caption] of items)node.add(new Option(caption,key));
    if(value!=null)node.value=value;
    return node;
  }
  const partyLabel=flow=>flow==='receipt'?'حساب الطفل أو الإيراد':'حساب المستفيد أو المصروف';

  function partySelect(flow,accounts,value=''){
    const control=select([['','اختر '+partyLabel(flow)]]);
    const families=make('optgroup'),general=make('optgroup');
    families.label=flow==='receipt'?'حسابات الأطفال والأسر':'استردادات الأسر';
    general.label=flow==='receipt'?'الإيرادات والحسابات الأخرى':'المصروفات والحسابات الأخرى';
    general.dataset.generalAccounts='';
    for(const account of accounts)(account.child?families:general).append(new Option(account.name,account.id));
    if(flow==='receipt')control.append(families,general);
    else control.append(general,families);
    for(const group of [families,general])group.hidden=!group.children.length;
    control.value=value;
    return control;
  }
  function input(type,value=''){
    const node=make('input');node.type=type;node.value=value;return node;
  }
  const fold=value=>String(value??'').normalize('NFKD').replace(/[\p{M}ـ]/gu,'').replace(/[٠-٩۰-۹]/g,n=>String(n.charCodeAt(0)-(n<='٩'?1632:1776))).toLocaleLowerCase('ar').trim();
  const amount=(value,decimals=true)=>new Intl.NumberFormat('en-GB',{minimumFractionDigits:decimals?2:0,maximumFractionDigits:decimals?2:0}).format(Number(value)||0);
  const state=row=>row.status==='void'?'ملغى':row.reviewed===true?'مراجَع':'غير مراجَع';
  const dateKey=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  const matching=(row,key)=>[row.no,row.date,row.boxName,row.methodName,row.reference,row.manual,row.invoiceRef,row.notes,row.assigneeName,
    ...row.lines.flatMap(line=>[line.accountName,line.note,line.assigneeName,line.paper])].some(value=>fold(value).includes(key));

  function search({host,api,data},flow,offerShare){
    const label=flow==='receipt'?'القبض':'الصرف',route='accounts/'+flow,all=data.cash.filter(row=>row.flow===flow),
      can=action=>api.act(route,action),heading=make('header',null,'vch-search-head'),tools=make('section',null,'vch-search-tools'),
      presets=make('div',null,'vch-presets'),fields=make('div',null,'vch-filters'),status=make('p',null,'vch-search-status'),results=make('section',null,'vch-search-results'),
      paging=make('nav',null,'vch-pagination');
    host.classList.add('fin-voucher','fin-search-page',flow);host.replaceChildren(heading,tools,status,results,paging);
    heading.append(button('رجوع للسند',()=>api.go(route)),make('h1','بحث سندات '+label),make('small',api.branch));
    tools.append(presets,fields);status.setAttribute('role','status');paging.setAttribute('aria-label','صفحات نتائج السندات');
    const from=field(fields,'من',input('date')),to=field(fields,'إلى',input('date',api.today)),
      query=field(fields,'بحث',input('search')),order=field(fields,'الترتيب',select([['recent','الأحدث'],['old','الأقدم'],['high','الأعلى مبلغًا'],['low','الأقل مبلغًا']])),
      flag=field(fields,'الحالة',select([['all','الكل'],['reviewed','مراجَع'],['open','غير مراجَع'],['void','ملغى']])),
      limit=field(fields,'لكل صفحة',select([['10','10'],['25','25'],['50','50'],['100','100']],'25')),
      layout=field(fields,'عرض',select([['cards','بطاقات'],['table','جدول']],matchMedia('(min-width:64rem)').matches?'table':'cards')),
      decimals=field(fields,'عرض الكسور',input('checkbox'));
    decimals.checked=true;query.placeholder=flow==='receipt'?'رقم السند، الطفل، الخزينة، المرجع…':'رقم السند، المستفيد، المصروف، المرجع…';
    let page=1,activePreset='month';
    const presetButtons=new Map();
    const usePreset=key=>{
      activePreset=key;
      const date=new Date(api.today+'T12:00:00'),start=new Date(date);
      if(key==='week')start.setDate(date.getDate()-(date.getDay()+1)%7);
      if(key==='month')start.setDate(1);
      if(key==='year')start.setMonth(0,1);
      from.value=key==='all'?'':dateKey(start);
      to.value=key==='all'?'':api.today;
      refresh();
    };
    for(const [id,name] of [['today','اليوم'],['week','الأسبوع'],['month','الشهر'],['year','السنة'],['all','الكل']]){
      const chip=button(name,()=>usePreset(id));presetButtons.set(id,chip);presets.append(chip);
    }
    function filtered(){
      if(from.value && to.value && from.value>to.value)return [];
      const key=fold(query.value);
      return all.filter(row=>(!from.value||row.date>=from.value)&&(!to.value||row.date<=to.value)&&
        (flag.value==='all'||flag.value==='void'&&row.status==='void'||row.status!=='void'&&
         (flag.value==='reviewed'&&row.reviewed===true||flag.value==='open'&&row.reviewed!==true))&&(!key||matching(row,key)))
        .sort((a,b)=>order.value==='high'?b.amount-a.amount||b.no-a.no:order.value==='low'?a.amount-b.amount||a.no-b.no:
          order.value==='old'?a.date.localeCompare(b.date)||a.no-b.no:b.date.localeCompare(a.date)||b.no-a.no);
    }
    const cols=['رقم السند','التاريخ',partyLabel(flow),'الخزينة','المبلغ','الحالة','المرجع'];
    const rowValues=row=>[row.no,row.date,row.lines.map(line=>line.accountName).filter(Boolean).join('، '),row.boxName,
      amount(row.amount,decimals.checked),state(row),row.reference||row.manual||row.invoiceRef||'—'];
    const actions=row=>{
      const group=make('div',null,'vch-row-actions'),show=button('عرض',()=>api.go('accounts/view/'+encodeURIComponent(row.id)),'vch-action vch-accent');
      show.setAttribute('aria-label','عرض سند '+row.no);group.append(show);
      if(can('share')&&can('print'))group.append(button('مشاركة',()=>offerShare(row)));
      return group;
    };
    const tableFor=(rows,interactive)=>{
      const grid=make('table',null,'vch-grid'),head=grid.createTHead().insertRow();
      for(const col of interactive?[...cols,'إجراءات']:cols){const th=make('th',col);th.scope='col';head.append(th);}
      const body=grid.createTBody();
      for(const row of rows){
        const tr=body.insertRow();
        for(const value of rowValues(row))tr.insertCell().textContent=value;
        if(interactive)tr.insertCell().append(actions(row));
      }
      return grid;
    };
    function refresh(){page=1;draw();}
    function draw(){
      const rows=filtered(),size=Number(limit.value),pages=Math.max(1,Math.ceil(rows.length/size));
      page=Math.min(pages,Math.max(1,page));
      const items=rows.slice((page-1)*size,page*size),total=rows.filter(row=>row.status!=='void').reduce((sum,row)=>sum+Math.round(row.amount*100),0);
      status.textContent=from.value&&to.value&&from.value>to.value?'تاريخ البداية بعد تاريخ النهاية.':
        rows.length+' سند · الإجمالي '+amount(total/100,decimals.checked)+' ج.م';
      for(const [key,chip] of presetButtons)chip.setAttribute('aria-pressed',String(key===activePreset));
      results.replaceChildren();paging.replaceChildren();
      if(!rows.length){results.append(make('p','إبحث بتاريخ أو نص مختلف. لا توجد سندات مطابقة.','op-empty'));return;}
      if(layout.value==='table')results.append(tableFor(items,true));
      else for(const row of items){
        const values=rowValues(row),card=make('article',null,'vch-result-card');
        card.append(make('h2','سند '+label.slice(2)+' · '+values[0]),make('strong',values[4]+' ج.م'),make('p',values[2]||'—'),
          make('small',[values[1],values[3],values[5]].join(' · ')),actions(row));
        results.append(card);
      }
      const prev=button('السابق',()=>{page--;draw();}),next=button('التالي',()=>{page++;draw();});
      prev.disabled=page===1;next.disabled=page===pages;paging.append(prev,make('span',page+' / '+pages),next);
    }
    for(const control of [from,to,order,flag,limit,layout,decimals])control.addEventListener('change',()=>{
      if(control===from||control===to)activePreset='';
      refresh();
    });
    query.addEventListener('input',refresh);
    presets.append(button('تفريغ',()=>{query.value='';flag.value='all';usePreset('month');}));
    if(window.PalmDocumentTools && can('export'))presets.append(button('تصدير Excel',()=>{
      if(can('export'))window.PalmDocumentTools.exportExcel([cols,...filtered().map(rowValues)],'بحث سندات '+label);
    }));
    if(can('print'))presets.append(button('طباعة النتائج',()=>{
      if(!can('print'))return;
      const paper=make('article',null,'fin-paper vch-print-results');paper.append(make('h2','بحث سندات '+label+' · '+api.branch),tableFor(filtered(),false));
      host.append(paper);try{window.print();}finally{paper.remove();}
    }));
    usePreset('month');
  }

  function daily({api,data},flow,date,box,open){
    const pane=make('details',null,'vch-insights');pane.open=true;
    const label=flow==='receipt'?'القبض':'الصرف';
    pane.append(make('summary','إحصائيات وحركات '+label));
    const filters=make('div',null,'vch-insight-controls'),metrics=make('dl',null,'vch-insight-metrics'),feed=make('div',null,'vch-insight-feed');
    const scope=field(filters,'النطاق',select([['branch','إجمالي الفرع'],['box','الخزينة المحددة']])),
      review=field(filters,'الحالة',select([['all','الكل'],['reviewed','مراجَع'],['open','غير مراجَع']])),query=field(filters,'تصفية السندات',input('search'));
    pane.append(filters,metrics,feed);
    function draw(){
      const rows=data.cash.filter(r=>r.flow===flow && r.status!=='void' && r.date===date.value && (scope.value==='branch'||r.box===box.value));
      const sum=rows.reduce((a,r)=>a+Math.round(r.amount*100),0);
      metrics.replaceChildren();
      for(const [key,value] of [['إجمالي '+label,amount(sum/100)],['عدد السندات',rows.length],['متوسط السند',amount(rows.length?sum/rows.length/100:0)],['أعلى حركة',amount(rows.reduce((max,r)=>Math.max(max,r.amount),0))]]){
        const item=make('div');item.append(make('dt',key),make('dd',value));metrics.append(item);
      }
      const key=fold(query.value);
      const shown=rows.filter(row=>(review.value==='all'||(review.value==='reviewed')===(row.reviewed===true))&&(!key||matching(row,key)));
      feed.replaceChildren();
      for(const row of shown.sort((a,b)=>b.no-a.no)){
        const item=button('',()=>open(row),'vch-insight-open');
        item.append(make('strong',row.no+' · '+(row.lines[0]?.accountName||'—')),make('span',amount(row.amount)+' ج.م'),make('small',state(row)));
        feed.append(item);
      }
      if(!shown.length)feed.append(make('p','لا توجد حركات مطابقة في هذا اليوم.','op-empty'));
    }
    for(const element of [scope,review,date,box])element.addEventListener('change',draw);
    query.addEventListener('input',draw);draw();
    return pane;
  }

  function lineEditor(env) {
    const {ctx,flow,collection,lines,pools,staffOptions,box,prefs,old,cash,enterMode,hasDraft,error,refresh,changed}=env;
    const {api,data}=ctx,route='accounts/'+flow,isReceipt=flow==='receipt';
    const section=make('div',null,'vch-desktop-lines'),toolbar=make('div',null,'vch-line-tools'),filters=make('div',null,'vch-line-filters'),
      selectedSummary=make('strong',null,'vch-selected'),visibleCount=make('small'),tableWrap=make('div',null,'vch-grid-wrap');
    const filterBy=field(filters,'عمود البحث',select([['all','كل الأعمدة'],['account','الحساب'],['note','البيان'],['staff','المندوب'],['paper','الإيصال']]));
    const query=field(filters,'بحث السطور',input('search'));query.placeholder='بحث داخل السطور…';
    const checked=new Set();
    tableWrap.tabIndex=0;tableWrap.setAttribute('aria-label','جدول سطور السند');
    filters.append(button('تفريغ',()=>{query.value='';filterBy.value='all';draw();}),visibleCount);
    section.append(filters,toolbar,selectedSummary,tableWrap);collection.append(section);
    const nameOf=line=>pools.accounts.find(party=>party.id===line.account)?.name || line.accountName || '';
    const blank=line=>!line.account && !line.cents && !line.note && !line.subscription && !line.assignee && !line.paper;
    const guardAction=callback=>{
      if(hasDraft()){error('أكمل السطر الجاري أو أفرغه أولًا.');return;}
      enterMode();error('');callback();
    };
    function dialog(title,build){
      const panel=make('dialog',null,'fin-dialog'),head=make('header'),body=make('div',null,'fin-dialog-body');
      panel.setAttribute('aria-label',title);head.append(make('h2',title),button('إغلاق',()=>panel.close()));
      panel.append(head,body);ctx.host.append(panel);
      panel.addEventListener('close',()=>panel.remove(),{once:true});
      build(body,panel);panel.showModal();
    }
    function updateSelection(){
      selectedSummary.textContent='تحديد الصفوف · '+checked.size+' · '+cash([...checked].reduce((sum,line)=>sum+(line.cents||0),0));
      changed();
    }
    function draw(){
      const key=fold(query.value), rows=lines.filter(line=>{
        if(!key)return true;
        const cells={account:nameOf(line),note:line.note,staff:line.assigneeName,paper:line.paper};
        return (filterBy.value==='all'?Object.values(cells):[cells[filterBy.value]]).some(value=>fold(value).includes(key));
      });
      for(const line of checked)if(!lines.includes(line))checked.delete(line);
      updateSelection();
      visibleCount.textContent='المعروض '+rows.length+' من '+lines.length;
      const table=make('table',null,'vch-grid vch-entry-grid'),head=table.createTHead().insertRow();
      for(const title of ['تحديد','م','المبلغ',partyLabel(flow),'البيان','المندوب','إيصال ورقي','إجراءات']){
        const th=make('th',title);th.scope='col';head.append(th);
      }
      const body=table.createTBody();
      if(!rows.length){
        const cell=body.insertRow().insertCell();cell.colSpan=8;cell.textContent='لا توجد سطور معروضة.';
      }
      for(const line of rows){
        const row=body.insertRow(),index=lines.indexOf(line)+1;
        row.classList.toggle('vch-line-selected',checked.has(line));
        const check=input('checkbox');check.checked=checked.has(line);check.setAttribute('aria-label','تحديد السطر '+index);
        check.onchange=()=>{check.checked?checked.add(line):checked.delete(line);draw();};
        row.insertCell().append(check);row.insertCell().textContent=index;
        const value=input('number',line.cents?line.cents/100:''), party=partySelect(flow,pools.accounts,line.account||''),
          memo=input('text',line.note||''),staff=select([['','بدون تعيين'],...staffOptions(line.assignee,line.assigneeName)],line.assignee||''),
          paper=input('text',line.paper||'');
        value.min='0.01';value.max='999999999.99';value.step='0.01';value.inputMode='decimal';memo.maxLength=200;paper.maxLength=30;
        for(const [node,label] of [[value,'المبلغ'],[party,'الحساب'],[memo,'البيان'],[staff,'المندوب'],[paper,'الإيصال الورقي']]){
          node.setAttribute('aria-label',label+' في السطر '+index);row.insertCell().append(node);
        }
        value.oninput=()=>{
          if(value.value && (!value.validity.valid || Number(value.value)>999999999.99)){error('راجع مبلغ السطر '+index+'.');return;}
          line.cents=Math.round(Number(value.value)*100)||0;error('');updateSelection();
        };
        party.onchange=()=>{
          if(line.account!==party.value){line.account=party.value;line.accountName=nameOf({account:party.value});line.subscription='';}
          updateSelection();
        };
        memo.oninput=()=>{line.note=memo.value;};
        staff.onchange=()=>{line.assignee=staff.value;line.assigneeName=staff.value?staff.selectedOptions[0]?.textContent:'';};
        paper.oninput=()=>{line.paper=paper.value;};
        const cell=row.insertCell(),actions=make('div',null,'vch-row-actions');
        actions.append(button('تكرار',()=>guardAction(()=>{lines.splice(index,0,{...line,subscription:'',paper:''});refresh();})),
          button('حذف',()=>guardAction(()=>{lines.splice(index-1,1);checked.delete(line);refresh();})));
        if(line.subscription)actions.append(make('small','مرتبط باشتراك'));
        cell.append(actions);
      }
      tableWrap.replaceChildren(table);
    }
    for(const node of [query,filterBy])node.addEventListener(node===query?'input':'change',draw);

    const favoriteRow=make('div',null,'vch-line-tools');
    section.prepend(favoriteRow);
    const key='palmkids.voucher.boxes.'+api.branchKey;
    function favorites(){
      let ids=[];
      try{ids=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(ids))ids=[];}catch{}
      return ids;
    }
    function drawFavorites(){
      favoriteRow.replaceChildren(button('☆ تثبيت الخزينة',()=>{
        if(!box.value)return;
        const ids=favorites(),next=ids.includes(box.value)?ids.filter(id=>id!==box.value):[...ids,box.value];
        try{localStorage.setItem(key,JSON.stringify(next));drawFavorites();}catch{error('تعذّر حفظ المفضلة على الجهاز.');}
      }));
      const ids=favorites();
      for(const option of [...box.options].filter(option=>ids.includes(option.value))){
        const chip=button(option.textContent,()=>{box.value=option.value;box.dispatchEvent(new Event('change',{bubbles:true}));});
        chip.setAttribute('aria-pressed',String(box.value===option.value));favoriteRow.append(chip);
      }
    }
    box.addEventListener('change',drawFavorites);drawFavorites();
    const shortcuts=make('div',null,'vch-line-tools');
    shortcuts.append(make('small','شرائح للسطر المحدد'));
    const setSelectedAmount=addition=>{
      if(checked.size!==1){error('حدّد سطرًا واحدًا لاستخدام الشرائح السريعة.');return;}
      const [line]=checked;
      line.cents=addition?(line.cents||0)+Math.round(addition*100):0;
      error('');refresh();
    };
    for(const value of [50,...prefs.quick.filter(value=>value<=1000)])shortcuts.append(button('+'+value,()=>setSelectedAmount(value)));
    shortcuts.append(button('مسح',()=>setSelectedAmount(0)));section.insertBefore(shortcuts,tableWrap);
    const addLine=()=>guardAction(()=>{lines.push({account:'',cents:0,note:''});query.value='';refresh();
      tableWrap.querySelector('tbody tr:last-child select')?.focus();});
    function addMany(){
      guardAction(()=>dialog('إدراج عدة حسابات',(body,panel)=>{
        const query=field(body,'بحث بالاسم أو الكود',input('search')),defaultAmount=field(body,'مبلغ موحد لكل سطر',input('number'));
        defaultAmount.min='0.01';defaultAmount.step='0.01';defaultAmount.max='999999999.99';
        const list=make('div',null,'vch-pick-list'),selection=new Set();body.append(list);
        const warning=make('p',null,'op-error');warning.setAttribute('role','alert');
        function show(){
          const key=fold(query.value);list.replaceChildren();
          for(const account of pools.accounts.filter(a=>!key||fold(a.name).includes(key)||fold(a.id).includes(key))){
            const tick=input('checkbox');tick.checked=selection.has(account.id);tick.onchange=()=>tick.checked?selection.add(account.id):selection.delete(account.id);
            field(list,account.name,tick);
          }
        }
        query.oninput=show;show();body.append(warning,button('إدراج الحسابات المختارة',()=>{
          if(!selection.size || !defaultAmount.validity.valid){warning.textContent='اختر حسابًا وأدخل مبلغًا صحيحًا إن أردت.';return;}
          for(const account of selection)lines.push({account,cents:Math.round(Number(defaultAmount.value)*100),note:''});
          panel.close();query.value='';refresh();
        },'vch-action vch-accent'));
      }));
    }
    function paste(){
      if(!api.act(route,'import'))return;
      guardAction(()=>dialog('لصق سطور Excel',(body,panel)=>{
        const source=make('textarea');source.rows=6;field(body,'كود أو اسم الحساب ثم المبلغ ثم البيان (أعمدة مفصولة بتبويب)',source);
        const message=make('p',null,'op-error');message.setAttribute('role','alert');
        body.append(message,button('إدراج السطور',()=>{
          const output=[],raw=source.value.trim().split(/\r?\n/);
          if(!source.value.trim() || raw.length>200){message.textContent='الصق من 1 إلى 200 سطر.';return;}
          for(const [index,line] of raw.entries()){
            const [name,value,memo='',...extra]=line.split('	');
            const query=fold(name),parsed=fold(value).replaceAll('٬',',').replaceAll('٫','.');
            const accounts=pools.accounts.filter(a=>a.id===query || fold(a.name)===query);
            if(accounts.length!==1 || !/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(parsed) || extra.length || memo.length>200){
              message.textContent='راجع الحساب أو المبلغ أو البيان في السطر '+(index+1)+'.';return;
            }
            const cents=Math.round(Number(parsed.replaceAll(',',''))*100);
            if(!Number.isSafeInteger(cents)||cents<=0||cents>99999999999){message.textContent='مبلغ غير مقبول في السطر '+(index+1)+'.';return;}
            output.push({account:accounts[0].id,cents,note:memo});
          }
          lines.push(...output);panel.close();refresh();
        },'vch-action vch-accent'));
      }));
    }
    function distribute(){
      guardAction(()=>{
        const selectedLines=[...checked].filter(line=>lines.includes(line));
        if(!selectedLines.length){error('حدّد سطر قبض واحدًا على الأقل لتوزيع مبلغه.');return;}
        const remaining=new Map(data.subscriptions.map(plan=>[plan.id,Math.round((Number(plan.total)-Number(plan.paid))*100)+(old.get(plan.id)||0)]));
        for(const line of lines)if(line.subscription)remaining.set(line.subscription,(remaining.get(line.subscription)||0)-line.cents);
        const cutoff=ctx.host.querySelector('input[name=date]').value, replacements=new Map();
        for(const line of selectedLines){
          if(line.subscription || !line.account?.startsWith('child:') || !line.cents)continue;
          let todo=line.cents;const split=[];
          const plans=data.subscriptions.filter(p=>'child:'+p.child===line.account&&p.date<=cutoff).sort((a,b)=>a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id)));
          for(const plan of plans){
            const cents=Math.min(todo,Math.max(0,remaining.get(plan.id)||0));if(!cents)continue;
            split.push({...line,cents,subscription:plan.id,subscriptionName:plan.plan+' · '+plan.service});
            remaining.set(plan.id,remaining.get(plan.id)-cents);todo-=cents;if(!todo)break;
          }
          if(split.length){if(todo)split.push({...line,cents:todo});replacements.set(line,split);}
        }
        if(!replacements.size){error('مفيش مستحقات أقدم متاحة للسطور المختارة في تاريخ السند.');return;}
        const next=lines.flatMap(line=>replacements.get(line)||[line]);lines.splice(0,lines.length,...next);checked.clear();refresh();
      });
    }
    const templateKey='palmkids.voucher.templates.'+(window.PalmStore.me().email || api.employee)+'.'+api.branchKey+'.'+flow;
    function templates(){
      guardAction(()=>dialog('قوالب السندات المتكررة',(body,panel)=>{
        let items;try{items=JSON.parse(localStorage.getItem(templateKey)||'[]');if(!Array.isArray(items))items=[];}catch{items=[];}
        const picker=field(body,'اختيار قالب على هذا الجهاز',select([['','اختر قالبًا'],...items.map((item,index)=>[String(index),item.title])]));
        const name=field(body,'اسم القالب الجديد',input('text'));name.maxLength=60;
        const status=make('p');status.setAttribute('role','status');
        body.append(button('إدراج القالب',()=>{
          const item=picker.value===''?null:items[Number(picker.value)];
          if(!item){status.textContent='اختر قالبًا.';return;}
          const stored=item.lines.filter(line=>pools.accounts.some(a=>a.id===line.account));
          if(stored.length!==item.lines.length){status.textContent='بعض حسابات القالب غير متاحة في الفرع.';return;}
          lines.push(...stored.map(line=>({...line})));panel.close();refresh();
        }),button('حفظ السطور كقالب',()=>{
          const clean=name.value.trim(),usable=lines.filter(line=>line.account&&line.cents>0);
          if(!clean || !usable.length){status.textContent='أدخل اسمًا وأضف سطرًا صحيحًا على الأقل.';return;}
          const item={title:clean,lines:usable.map(({account,cents})=>({account,cents}))};
          try{items=[item,...items.filter(x=>x.title!==clean)].slice(0,20);localStorage.setItem(templateKey,JSON.stringify(items));}
          catch{status.textContent='تعذّر حفظ القالب على الجهاز.';return;}
          panel.close();
        }),status);
      }));
    }
    toolbar.append(button('سطر جديد',addLine,'vch-action vch-accent'),button('عدة حسابات',addMany),button('قوالب متكررة',templates));
    if(api.act(route,'import'))toolbar.append(button('لصق Excel',paste));
    if(api.act('accounts/config','edit') && api.can('financeSettings',false))toolbar.append(button(isReceipt?'حساب سريع':'حساب مصروف سريع',()=>guardAction(()=>{
      dialog(isReceipt?'حساب تعامل جديد':'حساب مصروف جديد',(body,panel)=>{
        const name=field(body,'اسم الحساب',input('text'));name.maxLength=80;
        const feedback=make('p');feedback.setAttribute('role','alert');
        body.append(feedback,button('حفظ الحساب وإضافته للسند',()=>{
          const value=name.value.trim();
          if(!api.act('accounts/config','edit') || !api.can('financeSettings',false)){feedback.textContent='يتطلب الإجراء صلاحية إعدادات المالية.';return;}
          if(!value || pools.accounts.some(a=>fold(a.name)===fold(value))){feedback.textContent='أدخل اسم حساب جديد غير مكرر.';return;}
          const account={id:'g-'+crypto.randomUUID(),name:value,active:true};
          data.finance.accounts.push(account);pools.accounts.push(account);lines.push({account:account.id,cents:0,note:''});
          const group=ctx.host.querySelector('select[name=account] [data-general-accounts]');
          group.append(new Option(account.name,account.id));group.hidden=false;
          api.log('إضافة حساب تعامل',value,'',account,'financeSettings');panel.close();refresh();
        },'vch-action vch-accent'));
      });
    })));
    if(isReceipt && api.can('subscriptions',false) && api.act('subscriptions','edit'))toolbar.append(button('توزيع على أقدم الاشتراكات',distribute));
    toolbar.append(button('بيان تلقائي',()=>guardAction(()=>{
      if(!checked.size){error('حدد السطور المطلوبة أولًا.');return;}
      for(const line of checked)if(line.account && !line.note)line.note=(isReceipt?'قبض من ':'صرف إلى ')+nameOf(line);
      refresh();
    })),button('تحديد الكل',()=>{if(checked.size===lines.length)checked.clear();else for(const line of lines)checked.add(line);draw();}),
    button('مسح الفارغ',()=>guardAction(()=>{const next=lines.filter(line=>!blank(line));lines.splice(0,lines.length,...next);refresh();})));
    if(api.act(route,'export'))toolbar.append(button('تصدير Excel',()=>{
      if(api.act(route,'export'))window.PalmDocumentTools?.exportExcel([['الحساب','المبلغ','البيان','المندوب','الإيصال'],
        ...lines.filter(line=>!blank(line)).map(line=>[nameOf(line),amount(line.cents/100),line.note,line.assigneeName,line.paper])],
        isReceipt?'سطور سند قبض':'سطور سند صرف');
    }));
    return {draw};
  }

  window.PalmVoucherWorkspace={search,daily,lineEditor,partyLabel,partySelect};
})();
