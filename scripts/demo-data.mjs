import fs from 'node:fs';
// Usage: node scripts/demo-data.mjs <template.json> <outDir>
// template.json = a pg result with [{doc: ...}] (select doc from pk_branch_docs where branch_id='nakhil')
const templatePath=process.argv[2]||'/tmp/nakhil.json';
const outDir=process.argv[3]||'/tmp/demo';
const base=JSON.parse(fs.readFileSync(templatePath,'utf8'))[0].doc;
const branches=[
 {id:'yasmin',name:'فرع الياسمين',count:8,groups:['day','day','day','resident','day','day','resident','day'],
  staff:['منى فؤاد','سارة إبراهيم','أميرة نبيل'],
  kids:[['جنى أشرف','أشرف فتحي'],['زياد مصطفى','مصطفى رشاد'],['ملك هشام','هشام لطفي'],['حمزة وليد','وليد سعيد'],
        ['لينا شريف','شريف عادل'],['سيف الدين ياسر','ياسر منير'],['هالة رمضان','رمضان كمال'],['بلال سامي','سامي فوزي']]},
 {id:'zuhur',name:'فرع الزهور',count:12,groups:['day','day','resident','day','day','day','resident','day','day','resident','day','day'],
  staff:['نهى سامر','إيمان عاطف','رنا مجدي'],
  kids:[['رقية أنور','أنور صلاح'],['عبدالله حاتم','حاتم فايز'],['لمار عمرو','عمرو حسان'],['تيم محمود','محمود سعد'],
        ['سلمى نادر','نادر حسين'],['يحيى أيمن','أيمن راضي'],['حلا عصام','عصام شعبان'],['مروان خالد','خالد رمزي'],
        ['دينا وائل','وائل صابر'],['فارس جمال','جمال الدين'],['جودي سمير','سمير عوض'],['أحمد طلعت','طلعت مبروك']]},
 {id:'waha',name:'فرع الواحة',count:6,groups:['day','day','day','day','resident','day'],
  staff:['عبير نصر','سلوى رفعت'],
  kids:[['ياسين محسن','محسن درويش'],['سارة أيمن','أيمن بدر'],['كريم عادل','عادل شوقي'],['نور الدين إيهاب','إيهاب زكي'],
        ['ليلى وليد','وليد نبيل'],['عمر سيف','سيف الدين']]},
 {id:'nada',name:'فرع الندى',count:9,groups:['day','resident','day','day','day','resident','day','day','day'],
  staff:['هند جابر','ريهام سميح','شروق عادل'],
  kids:[['مريم إسلام','إسلام عبدالله'],['يوسف ماهر','ماهر سليمان'],['هنا إبراهيم','إبراهيم زيدان'],['عمار ناصر','ناصر فتحي'],
        ['ملك عاطف','عاطف حجازي'],['زياد شعبان','شعبان مرسي'],['رنا حسام','حسام عرفة'],['آدم وائل','وائل عبدالحميد'],['جنى رامي','رامي قاسم']]}
];
const pad=n=>String(n).padStart(2,'0');
const today='2026-12-04';
const out={};
for(const b of branches){
  const doc=JSON.parse(JSON.stringify(base));
  doc.children=b.kids.slice(0,b.count).map(([name,guardian],i)=>({
    id:'c'+(i+1),name,group:b.groups[i],state:i%4===0?'in':'out',
    guardian,birthDate:`20${19+((i*7)%8)}-0${1+(i%9)}-${pad(2+(i*3)%26)}`,
    admissionDate:`2026-${pad(6+(i%6))}-${pad(3+(i*2)%24)}`,authorizedPersons:[]
  }));
  doc.nextId=Object.assign({},doc.nextId||{},{child:b.count+1});
  const actor=b.staff[0];
  doc.events=[];
  for(const c of doc.children){
    doc.events.push({date:today,kind:'arrival',text:'وصول للرعاية النهارية',time:'08:'+pad(5+Math.floor(Math.random()*40)),actor,person:'',childId:c.id});
    if(c.group==='day'&&c.state==='in') doc.events.push({date:today,kind:'dayEnd',text:'انصراف من الرعاية النهارية',time:'14:'+pad(2+Math.floor(Math.random()*40)),actor,person:c.guardian,childId:c.id});
  }
  const mods={};
  for(const [k,v] of Object.entries(doc.modules||{})){
    const parts=k.split(':');
    if(parts.length>1){ mods[parts[0]+':'+b.name]=JSON.parse(JSON.stringify(v).split('فرع النخيل').join(b.name).split('فرع الياسمين').join(b.name)); }
    else mods[k]=v;
  }
  doc.modules=mods;
  doc.audit=[];
  out[b.id]={name:b.name,doc};
}
fs.writeFileSync(outDir+'/branches.json',JSON.stringify(out));
for(const [id,b] of Object.entries(out)) fs.writeFileSync(`${outDir}/${id}.json`,JSON.stringify(b.doc));
console.log('generated',Object.keys(out).join(','),'children:',Object.entries(out).map(([k,v])=>k+'='+v.doc.children.length).join(' '));
