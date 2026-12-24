// Detailed payroll approval PDF, generated from the exact authorized notice snapshot.
// Font outlines are local; no external calls, no names in URLs or third-party rendering.
import {detailedNoticeGlyphs} from './finance-pdf-dynamic-glyphs.mjs';
import {aggregateFinancePdfRows} from './finance-whatsapp-pdf.mjs';
import {validPayrollNoticeMonth} from './finance-notice-link.mjs';
import {financeNoticeAccent} from './finance-review.mjs';

const W=842,H=595,margin=32,green='#234638',ink='#26382f',muted='#65776a',pale='#edf3ee',white='#ffffff';
const cp=s=>s.codePointAt(0),ar=c=>/\p{Script=Arabic}/u.test(c),mark=c=>/\p{M}/u.test(c);
const safeText=v=>String(v??'').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/g,' ').trim().slice(0,180);
const number=v=>(v/100).toLocaleString('en-US',{maximumFractionDigits:2});
const cents=v=>{const n=Number(v??0);if(!Number.isFinite(n)||n<0||!Number.isSafeInteger(Math.round(n*100)))throw Error('مبلغ غير صالح في الكشف');return Math.round(n*100);};
const col=v=>[1,3,5].map(i=>(parseInt(v.slice(i,i+2),16)/255).toFixed(4)).join(' ');
function hexText(s){return 'FEFF'+Array.from({length:s.length},(_,i)=>s.charCodeAt(i).toString(16).padStart(4,'0')).join('').toUpperCase();}
// Shape Arabic words using Unicode contextual forms from OFL font outlines.
// Numeric and Latin runs preserve their reading direction; Arabic words run RTL.
function shapeWord(word,forms){
 const units=[];
 for(const ch of word){if(mark(ch)&&units.length){units.at(-1).marks.push(cp(ch));continue;}units.push({c:cp(ch),marks:[]});}
 const out=[],joinPrev=x=>Boolean(forms[x]?.final||forms[x]?.medial),joinNext=x=>Boolean(forms[x]?.initial||forms[x]?.medial);
 for(let i=0;i<units.length;i++){
  const {c,marks}=units[i],prev=units[i-1]?.c,next=units[i+1]?.c,linkedPrev=joinNext(prev)&&joinPrev(c),linkedNext=joinNext(c)&&joinPrev(next);
  const lig={1570:0xFEF5,1571:0xFEF7,1573:0xFEF9,1575:0xFEFB}[next];
  if(c===1604&&lig){out.push({c:lig+(linkedPrev?1:0),marks:[...marks,...units[i+1].marks]});i++;continue;}
  const f=forms[c]||{},value=f[linkedPrev&&linkedNext?'medial':linkedPrev?'final':linkedNext?'initial':'isolated']||c;
  out.push({c:value,marks});
 }
 return out.reverse();
}
function visualGlyphs(s,forms){
 const rtl=[...s].some(ar),tokens=s.match(/\p{Script=Arabic}+[\p{M}]*(?:\p{Script=Arabic}|\p{M})*|[^\p{Script=Arabic}\s]+|\s+/gu)||[];
 if(!rtl)return [...s].map(c=>({c:cp(c),marks:[]}));
 // Group contiguous LTR tokens, including intervening spaces in Latin names.
 const runs=[];for(const token of tokens){const kind=/^\s+$/u.test(token)?'space':ar(token[0])?'ar':'ltr';const last=runs.at(-1);
  if(kind==='ltr'&&last?.kind==='ltr')last.text+=token;
  else if(kind==='ltr'&&last?.kind==='space'&&runs.at(-2)?.kind==='ltr'){runs.at(-2).text+=last.text+token;runs.pop();}
  else runs.push({kind,text:token});
 }
 return runs.reverse().flatMap(run=>run.kind==='ar'?shapeWord(run.text,forms):[...run.text].map(c=>({c:cp(c),marks:[]})));
}
const emptyTotals=()=>({gross:0,advance:0,other:0,bank:0,cash:0,net:0,count:0});
function detailGroups(rows){
 // Reuse canonical company and exact split validation from the existing notice.
 const check=aggregateFinancePdfRows(rows),groups=new Map(),seen=new Set(),total=emptyTotals();
 for(const row of rows){
  const d=row.data||{};if(!row.id||seen.has(row.id))throw Error('راتب مكرر أو غير معروف في الكشف');seen.add(row.id);
  const company=row.company,name=safeText(d.employee_name),code=safeText(d.employee_number);
  if(!name)throw Error('اسم الموظف غير متاح في النسخة المعتمدة');
  const item={name,code:code||'-',gross:cents(d.salary)+cents(d.bonus)+cents(d.extra_allowance)+cents(d.overtime),advance:cents(d.advance_deduction),other:cents(d.scheduled_deduction)+cents(d.absence_deduction)+cents(d.deductions),bank:cents(d.bank_amount),cash:cents(d.cash_amount),net:cents(d.net)};
  const group=groups.get(company)||{company,items:[],totals:emptyTotals()};group.items.push(item);
  for(const k of ['gross','advance','other','bank','cash','net']){group.totals[k]+=item[k];total[k]+=item[k];}group.totals.count++;total.count++;groups.set(company,group);
 }
 if(total.net!==check.total.net||total.bank!==check.total.bank||total.cash!==check.total.cash)throw Error('لم تتطابق إجماليات الكشف');
 return {groups:[...groups.values()].sort((a,b)=>a.company.localeCompare(b.company,'ar')),total};
}
export async function financeDetailedNoticePdf(rows,month){
 if(!validPayrollNoticeMonth(month))throw Error('شهر المسير غير صالح');
 const {groups,total}=detailGroups(rows),{g:font,f:forms}=await detailedNoticeGlyphs(),pages=[],used=new Set();
 let ops=[];
 const rect=(x,y,w,h,color)=>ops.push(col(color)+' rg '+[x,y,w,h].join(' ')+' re f');
 function text(value,x,y,size,max=500,color=ink,align='right'){
  const original=safeText(value),glyphs=visualGlyphs(original,forms),fallback=63;
  const get=c=>font[c]||font[fallback],width=glyphs.reduce((n,v)=>n+get(v.c)[0],0);
  const scale=Math.min(size/1000,max/Math.max(1,width)),actual=width*scale;
  let xx=align==='right'?x-actual:align==='center'?x-actual/2:x;
  ops.push('/Span << /ActualText <'+hexText(original)+'> >> BDC',col(color)+' rg');
  for(const item of glyphs){const c=font[item.c]?item.c:fallback,entry=get(c);if(entry[1]){used.add(c);ops.push('q '+[scale,0,0,scale,xx,y].map(n=>Number(n.toFixed(5))).join(' ')+' cm /G'+c+' Do Q');}
   for(const m of item.marks)if(font[m]?.[1]){used.add(m);ops.push('q '+[scale,0,0,scale,xx+entry[0]*scale/2,y].map(n=>Number(n.toFixed(5))).join(' ')+' cm /G'+m+' Do Q');}
   xx+=entry[0]*scale;
  }
  ops.push('EMC');
 }
 const title=(company=null,subtitle='')=>{
  rect(0,0,W,H,'#f4f7f4');rect(margin,margin,W-2*margin,H-2*margin,white);
  const color=company?financeNoticeAccent(company).color:green;
  rect(margin,H-100,W-2*margin,68,color);text(company||'كشف اعتماد الرواتب',W-margin-15,H-61,23,610,white);
  text(subtitle,W-margin-15,H-83,11,650,white);
  text('MASKAN HR',margin+14,H-61,13,155,white,'left');
 };
 const footer=()=>{rect(margin,margin,W-2*margin,24,pale);text('إشعار اعتماد وليس إثبات صرف - سري للإدارات المخولة',W-margin-12,margin+8,10,560,muted);};
 const finish=()=>{footer();pages.push(ops);ops=[];};
 const summaries=[['الشركة الكفيلة',W-50],['عدد الموظفين',535],['التحويل البنكي',415],['الصرف النقدي',273],['صافي الرواتب',126]];
 title(null,'شهر المسير: '+month+' - حسب الشركة الكفيلة');
 text('ملخص المبالغ المعتمدة بالريال السعودي',W-51,H-129,16,650,green);
 rect(margin+12,H-172,W-2*margin-24,26,green);
 summaries.forEach(([label,x])=>text(label,x,H-163,11,150,white));
 let y=H-172;
 for(const g of groups){y-=30;rect(margin+12,y,W-2*margin-24,29,pale);rect(W-margin-17,y,5,29,financeNoticeAccent(g.company).color);
  text(g.company,W-53,y+9,13,255);text(g.totals.count,535,y+9,12,90);text(number(g.totals.bank),415,y+9,12,120);text(number(g.totals.cash),273,y+9,12,120);text(number(g.totals.net),126,y+9,12,90);}
 y-=39;rect(margin+12,y,W-2*margin-24,36,green);
 text('الإجمالي العام',W-53,y+12,15,250,white);text(total.count,535,y+12,13,90,white);for(const [k,x] of [['bank',415],['cash',273],['net',126]])text(number(total[k]),x,y+12,13,120,white);
 finish();
 const cols=[['اسم الموظف',W-48,205],['الرقم الوظيفي',575,70],['إجمالي الراتب',488,75],['السلف',412,65],['خصومات أخرى',335,69],['التحويل',257,69],['الكاش',180,69],['الصافي',104,65]];
 const figures=['gross','advance','other','bank','cash','net'];
 for(const g of groups){
  const pageSize=17,numPages=Math.ceil(g.items.length/pageSize);
  for(let page=0;page<numPages;page++){
   title(g.company,'شهر '+month+' - '+g.items.length+' موظف - كشف '+(page+1)+' من '+numPages+' - المبالغ بالريال');
   let yy=H-137;rect(margin+10,yy,W-2*margin-20,26,financeNoticeAccent(g.company).color);
   cols.forEach(([label,x,width])=>text(label,x,yy+9,10,width,white));
   const part=g.items.slice(page*pageSize,(page+1)*pageSize);
   part.forEach((item,i)=>{yy-=21;rect(margin+10,yy,W-2*margin-20,20,i%2?pale:white);
    text(item.name,cols[0][1],yy+7,11,cols[0][2]);text(item.code,cols[1][1],yy+7,10,cols[1][2]);figures.forEach((k,j)=>text(number(item[k]),cols[j+2][1],yy+7,10,cols[j+2][2]));});
   if(page===numPages-1){yy-=30;rect(margin+10,yy,W-2*margin-20,27,financeNoticeAccent(g.company).color);
    text('إجمالي الشركة',cols[0][1],yy+9,12,cols[0][2],white);text(g.totals.count,cols[1][1],yy+9,11,70,white);figures.forEach((k,j)=>text(number(g.totals[k]),cols[j+2][1],yy+9,11,cols[j+2][2],white));}
   finish();
  }
 }
 // Page objects use reusable glyph XObjects and ASCII-only PDF syntax.
 // ActualText preserves Arabic names when copying from the file.
 for(let i=0;i<pages.length;i++){ops=pages[i];text((i+1)+' / '+pages.length,margin+14,margin+8,10,100,muted,'left');}
 const objects=['',''];const reserve=()=>{objects.push('');return objects.length;};const put=(id,obj)=>objects[id-1]=obj;
 const glyphRefs={};
 for(const c of used){const id=reserve(),stream=font[c][1]+' f\n';glyphRefs[c]=id;put(id,'<< /Type /XObject /Subtype /Form /BBox [-1800 -1500 2500 2500] /Resources << >> /Length '+stream.length+' >>\nstream\n'+stream+'endstream');}
 const resources='<< /XObject << '+Object.entries(glyphRefs).map(([c,id])=>'/G'+c+' '+id+' 0 R').join(' ')+' >> >>';
 const pageIds=[];
 const encodeStream=async value=>{const compressed=new Uint8Array(await new Response(new Blob([value]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());return Array.from(compressed,b=>b.toString(16).padStart(2,'0')).join('')+'>\n';};
 for(let i=0;i<pages.length;i++){
  ops=pages[i];
  const stream=await encodeStream(ops.join('\n')+'\n'),content=reserve(),page=reserve();
  put(content,'<< /Length '+stream.length+' /Filter [/ASCIIHexDecode /FlateDecode] >>\nstream\n'+stream+'endstream');put(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources '+resources+' /Contents '+content+' 0 R >>');pageIds.push(page);
 }
 put(1,'<< /Type /Catalog /Pages 2 0 R >>');put(2,'<< /Type /Pages /Kids ['+pageIds.map(i=>i+' 0 R').join(' ')+'] /Count '+pageIds.length+' >>');
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const xref=pdf.length;
 pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 const bytes=new TextEncoder().encode(pdf);if(bytes.length>2000000)throw Error('حجم الكشف التفصيلي يتجاوز حد المرفق');return bytes;
}
export function financePdfBase64(bytes){let out='';for(let i=0;i<bytes.length;i+=24576)out+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));return out;}
