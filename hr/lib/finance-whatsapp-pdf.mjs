// Aggregate-only immutable approval notice, never employee names or bank details.
// A4 PDF with fixed, shaped Arabic labels from licensed Noto Sans Arabic outlines.
import {arabicPayrollPaths} from './finance-pdf-arabic-paths.mjs';
import {validPayrollNoticeMonth} from './finance-notice-link.mjs';
const companies=new Map([
 ['رياح الاعمار','رياح الاعمار'],['مسكن الكيان','مسكن الكيان'],['شركة البلد المتحدة','شركة البلد المتحدة'],['شركة احواض الطاقة','شركة احواض الطاقة'],['سمارت برووف','سمارت برووف'],['مشاريع حصن الحضارة','مشاريع حصن الحضارة'],['المعايير العصرية','مؤسسة المعايير العصرية لأعمال التكييف'],['بيت الكيان','بيت الكيان']
]);
const companyName=value=>{const n=String(value||'').trim().replace(/\s+/g,' ');return /^(مؤسسة |شركة )?المعايير العصرية( لأعمال التكييف)?$/.test(n)?'المعايير العصرية':n;};
function cents(v){if(v===null||v===undefined||v==='')throw Error('Missing payroll amount');const n=Number(v),c=Math.round(n*100);if(!Number.isFinite(n)||!Number.isSafeInteger(c)||c<0||Math.abs(n*100-c)>0.00001)throw Error('Invalid payroll amount');return c;}
function add(a,b){const sum=a+b;if(!Number.isSafeInteger(sum))throw Error('Payroll total overflow');return sum;}
export function aggregateFinancePdfRows(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>1000)throw Error('Invalid approval rows');
 const byCompany=new Map(),total={bank:0,cash:0,net:0};
 for(const row of rows){const name=companyName(row.company);if(!companies.has(name))throw Error('Unknown company in PDF approval');const d=row.data||{},bank=cents(d.bank_amount),cash=cents(d.cash_amount),net=cents(d.net);if(add(bank,cash)!==net||net<=0)throw Error('Invalid approval split');const group=byCompany.get(name)||{name:companies.get(name),bank:0,cash:0,net:0};for(const [k,v] of Object.entries({bank,cash,net})){group[k]=add(group[k],v);total[k]=add(total[k],v);}byCompany.set(name,group);}
 return {groups:[...byCompany.values()].sort((a,b)=>a.name.localeCompare(b.name,'ar')),total};
}
const number=n=>(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const rgb=(c)=>c.join(' ');
export async function financeWhatsAppPdf(rows,month){
 if(!validPayrollNoticeMonth(month))throw Error('Invalid month');
 const {groups,total}=aggregateFinancePdfRows(rows),paths=await arabicPayrollPaths(),ops=[];
 const ink=[0.12,0.21,0.23],green=[0.13,0.27,0.22],muted=[0.32,0.40,0.41],white=[1,1,1];
 const rect=(x,y,w,h,c)=>ops.push(rgb(c)+' rg '+[x,y,w,h].join(' ')+' re f');
 const arabic=(label,x,y,size=13,max=210,color=ink)=>{const p=paths[label];if(!p)throw Error('Missing fixed PDF label');const k=Math.min(size,max/p[0]);ops.push('q '+rgb(color)+' rg '+[k,0,0,k,(x-p[0]*k).toFixed(4),y].join(' ')+' cm\n'+p[1]+'\nf Q');};
 const literal=s=>{if(!/^[A-Za-z0-9 ,.:-]+$/.test(s))throw Error('Unsafe PDF literal');return s;};
 const latin=(s,x,y,size=11,color=ink,right=false)=>{const width=[...s].reduce((a,ch)=>a+(ch==='.'||ch===','||ch===' '?0.278:0.556),0)*size;ops.push(rgb(color)+' rg BT /F1 '+size+' Tf '+(right?x-width:x).toFixed(2)+' '+y+' Td ('+literal(s)+') Tj ET');};
 rect(0,0,595,842,[0.96,0.97,0.96]);rect(30,30,535,782,white);rect(30,720,535,92,green);
 arabic('ملخص اعتماد الرواتب للصرف',540,770,25,490,white);
 arabic('الإدارة المالية',540,743,13,200,white);latin('Maskan HR',53,744,15,white);
 arabic('شهر المسير',540,687,15);latin(month,385,687,14,ink,true);
 arabic('المبالغ بالريال السعودي',540,661,11,220,muted);
 rect(45,605,505,42,green);
 arabic('الشركة',535,620,13,200,white);arabic('التحويل البنكي',336,620,12,95,white);arabic('الصرف النقدي',236,620,12,95,white);arabic('الإجمالي',136,620,12,70,white);
 let y=605;
 for(const [i,g] of groups.entries()){y-=45;rect(45,y,505,43,i%2?[0.94,0.96,0.95]:white);arabic(g.name,535,y+17,13,190);latin(number(g.bank),336,y+17,10,ink,true);latin(number(g.cash),236,y+17,10,ink,true);latin(number(g.net),136,y+17,10,ink,true);}
 y-=48;rect(45,y,505,45,green);arabic('الإجمالي العام',535,y+17,14,200,white);latin(number(total.bank),336,y+17,10,white,true);latin(number(total.cash),236,y+17,10,white,true);latin(number(total.net),136,y+17,10,white,true);
 arabic('إشعار اعتماد وليس إثبات صرف',540,y-38,13,490,muted);
 const stream=ops.join('\n')+'\n',objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'];
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const start=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
 return new TextEncoder().encode(pdf);
}
