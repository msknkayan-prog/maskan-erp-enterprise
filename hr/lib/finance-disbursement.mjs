import {canonicalCompany,companies,companyDisplayName,requestApprovalOwners,isRequestFinanceActor} from './modules.mjs';
import {financeChannelProof,channelAmount} from './finance-payment-channels.mjs';
// Stable company identity, independent of the current filter, ordering, or statement type.
// Dark shades retain sufficient contrast with white summary text.
const financeCompanyColors=Object.freeze({
 'مسكن الكيان':'#22513e',
 'رياح الاعمار':'#315581',
 'شركة البلد المتحدة':'#755126',
 'شركة احواض الطاقة':'#17565e',
 'سمارت برووف':'#5c4379',
 'مشاريع حصن الحضارة':'#773e50',
 'المعايير العصرية':'#535e2d',
 'بيت الكيان':'#465469'
});
export function financeCompanyColor(value){
 const company=canonicalCompany(value);
 return Object.hasOwn(financeCompanyColors,company)?financeCompanyColors[company]:'#3d4b56';
}
export function financeWorkspaceAccess(user,permission){
 return Boolean(user&&user.is_active!==false&&String(user.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email&&isRequestFinanceActor(user)&&[['salary_data','view'],['payroll','view'],['payroll_batches','view'],['payroll','pay'],['payroll_batches','pay']].every(([m,p])=>permission(user,m,p)));
}
// The designated general manager may adjust deductions without access to finance-only payment/notice controls.
export function financeDeductionAccess(user,permission){
 if(financeWorkspaceAccess(user,permission))return true;
 return Boolean(user&&user.is_active!==false&&user.role==='admin'&&String(user.email||'').trim().toLowerCase()===requestApprovalOwners.projects_director.email&&[['salary_data','view'],['payroll','view'],['payroll_batches','view'],['payroll','pay'],['payroll_batches','pay']].every(([m,p])=>permission(user,m,p)));
}
const cents=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Math.round(Number(v)*100):null;
export const financeMoney=c=>(Number(c)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export function validSaudiIban(value){
 const iban=String(value||'').replace(/\s/g,'').toUpperCase();
 if(!/^SA\d{22}$/.test(iban))return '';
 const rearranged=iban.slice(4)+iban.slice(0,4);
 let remainder=0;
 for(const ch of rearranged){const digits=/[A-Z]/.test(ch)?String(ch.charCodeAt(0)-55):ch;for(const digit of digits)remainder=(remainder*10+Number(digit))%97;}
 return remainder===1?iban:'';
}
// Sponsorship is a display classification only. Never replace the stored payroll company,
// batch, employee allocation, approval revision, beneficiary or payment account.
export const financePayrollCompany=row=>canonicalCompany(row?.company)||row?.company||'';
export function financeSponsoringCompany(row,employee){
 const validEmployee=employee&&(!row?.data?.employee_id||employee.id===row.data.employee_id)&&!employee.data?._deleted;
 const sponsor=canonicalCompany(validEmployee?employee.data?.sponsor_company:'');
 if(sponsor&&companies.some(c=>canonicalCompany(c)===sponsor))return sponsor;
 const recorded=canonicalCompany(validEmployee?employee.company:'');
 if(recorded)return recorded;
 const source=canonicalCompany(row?.data?.source_company);
 return source&&companies.some(c=>canonicalCompany(c)===source)?source:financePayrollCompany(row);
}
// Notices are a display projection only. Never substitute a payer or working
// company when the sponsor/employee register cannot establish a company.
export function financeNoticeSponsorCompany(row,employee){
 const known=value=>{const c=canonicalCompany(value);return companies.includes(c)?c:'';};
 const valid=employee&&employee.id===row?.data?.employee_id&&!employee.data?._deleted&&!employee.data?._archived;
 if(valid)return known(employee.data?.sponsor_company)||known(employee.company)||known(row.data?.source_company);
 return known(row?.data?.source_company);
}
export function financeNoticeSponsorRows(rows,employeeFor){
 return rows.map(row=>{
  const company=financeNoticeSponsorCompany(row,employeeFor?.(row));
  if(!company)throw Error('تعذر تحديد الشركة الكفيلة لأحد الرواتب؛ راجع سجل الموظف قبل إعداد الإشعار');
  return {...row,company};
 });
}
export function financeCompanyMatches(row,company,companyFor=financePayrollCompany){
 return !company||company==='__all__'||companyFor(row)===canonicalCompany(company);
}
// Financial execution documents stay partitioned by the true payroll/payer company.
export function financePayerGroups(group){
 const groups=new Map();
 for(const item of group?.items||[]){
  const company=financePayrollCompany(item.row);
  if(!groups.has(company))groups.set(company,{...group,company,name:companyDisplayName(company),sponsoringCompany:group.company,items:[],total:0,approvedTotal:0,executableTotal:0});
  const g=groups.get(company);g.items.push(item);if(item.valid)g.total+=item.amount;if(item.approved)g.approvedTotal+=item.amount;if(item.executable)g.executableTotal+=item.amount;
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
// Join equally styled, already validated printable statements without opening multiple popups.
export function combineFinancePrintHtml(documents){
 if(!documents.length||documents.some(s=>!s||!s.includes('</body>')))return '';
 if(documents.length===1)return documents[0];
 const first=documents[0],head=first.slice(0,first.indexOf('<body>'));
 const pages=documents.map(s=>'<section class="finance-print-company">'+s.slice(s.indexOf('<body>')+6,s.lastIndexOf('</body>'))+'</section>').join('');
 return head.replace('</head>','<style>.finance-print-company+.finance-print-company{break-before:page;page-break-before:always}</style></head>')+'<body>'+pages+'</body></html>';
}
// Only consume the already authorized Finance projection; no new account or bank data fetch.
// Identity is drawn only from the same linked employee already authorized by the caller.
function financeLinkedIdentityNumber(row,employee){
 return employee&&employee.id===row?.data?.employee_id&&!employee.data?._deleted?String(employee.data?.identity??'').trim():'';
}
export function financeDisbursementGroups(rows,mode,{identity,employeeFor,approved,eligible,companyFor}){
 if(!['review','bank','cash'].includes(mode))return [];
 const result=new Map(),seen=new Set();
 for(const row of rows||[]){
  const d=row?.data||{};
  if(!row?.id||seen.has(row.id)||d.excluded||d._deleted||d._archived||d.paid_at||row.status==='paid'||!d.individual_finance_sent_at)continue;
  seen.add(row.id);
  const bank=channelAmount(row,'bank'),cash=channelAmount(row,'cash'),net=cents(d.net),amount=mode==='review'?net:mode==='bank'?bank:cash;
  // Show malformed distributions visibly, but never make them executable.
  const valid=[bank,cash,net].every(c=>Number.isSafeInteger(c)&&c>=0)&&bank+cash===net;
  if(mode!=='review'&&((amount===0&&valid)||financeChannelProof(row,mode)))continue;
  const payerCompany=financePayrollCompany(row),emp=employeeFor(row),person=identity(row),company=companyFor?companyFor(row):payerCompany;
  const iban=mode==='bank'&&emp&&!emp.data?._deleted&&!emp.data?._archived&&canonicalCompany(emp.data?.working_company||emp.company)===payerCompany?validSaudiIban(emp.data?.iban):'';
  const current=Boolean(eligible(row))&&net>0,accepted=Boolean(current&&valid&&approved(row));
  const identityNumber=financeLinkedIdentityNumber(row,emp);
  const item={row,name:person.name,number:person.number,identityNumber,company,payerCompany,amount:amount??0,net:net??0,valid,iban,bankName:mode==='bank'&&iban?String(emp?.data?.bank||''):'',mixed:bank>0&&cash>0,approved:accepted,canApprove:current&&valid&&!accepted,executable:accepted};
  if(!result.has(company))result.set(company,{company,name:companyDisplayName(company),items:[],total:0,approvedTotal:0,executableTotal:0});
  const group=result.get(company);group.items.push(item);if(valid)group.total+=item.amount;if(accepted)group.approvedTotal+=item.amount;if(item.executable)group.executableTotal+=item.amount;
 }
 return [...result.values()].map(g=>companyFor?{...g,items:g.items.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar')||String(a.number||'').localeCompare(String(b.number||''),'ar'))}:g).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
// Proof history includes both partially paid and fully paid payroll, never inferred legacy payments.
export function financeChannelHistoryGroups(rows,method,{identity,employeeFor=()=>null,companyFor=financePayrollCompany}){
 const groups=new Map(),seen=new Set();
 for(const row of rows||[]){
  const proof=financeChannelProof(row,method);
  if(!row?.id||seen.has(row.id)||!proof||row.data.excluded||row.data._deleted||row.data._archived)continue;
  seen.add(row.id);
  const company=companyFor(row),person=identity(row);
  if(!groups.has(company))groups.set(company,{company,name:companyDisplayName(company),items:[],total:0});
  const g=groups.get(company);g.items.push({row,name:person.name,number:person.number,identityNumber:financeLinkedIdentityNumber(row,employeeFor(row)),company,payerCompany:financePayrollCompany(row),amount:channelAmount(row,method),valid:true,approved:true,executable:false,channelProof:proof});g.total+=proof.amount_cents;
 }
 return [...groups.values()].map(g=>({...g,items:g.items.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'))})).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
// Company-first archive: the same payroll may appear in both channel lists,
// but counts use the union of payroll IDs and amounts use only confirmed proofs.
export function financeCompanyChannelArchive(bankHistory,cashHistory){
 const companies=new Map();
 for(const [method,history] of [['bank',bankHistory],['cash',cashHistory]]){
  for(const channel of history||[]){
   if(!companies.has(channel.company))companies.set(channel.company,{company:channel.company,name:channel.name,bank:0,cash:0,total:0,bankGroup:null,cashGroup:null,employees:new Map()});
   const group=companies.get(channel.company);
   group[method+'Group']=channel;group[method]=channel.total;
   for(const item of channel.items)group.employees.set(item.row.id,item);
  }
 }
 return [...companies.values()].map(({employees,...g})=>({...g,items:[...employees.values()].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar')),total:g.bank+g.cash})).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
// Unified actual-payment archive: one row per payroll, never count a confirmed channel twice.
export function financePaidRegisterGroups(paidRows,historyRows,{identity,employeeFor=()=>null,companyFor=financePayrollCompany}){
 const entries=new Map(),groups=new Map();
 const put=(row,full)=>{
  const d=row?.data||{};
  if(!row?.id||d.excluded||d._deleted||d._archived)return;
  const bankProof=financeChannelProof(row,'bank'),cashProof=financeChannelProof(row,'cash');
  if(!full&&!bankProof&&!cashProof)return;
  if(entries.get(row.id)?.full)return;
  const bank=full?(channelAmount(row,'bank')||0):(bankProof?.amount_cents||0);
  const cash=full?(channelAmount(row,'cash')||0):(cashProof?.amount_cents||0);
  const total=bank+cash,net=cents(d.net);
  if(!total)return;
  const company=companyFor(row),person=identity(row);
  entries.set(row.id,{row,company,payerCompany:financePayrollCompany(row),name:person.name,number:person.number,identityNumber:financeLinkedIdentityNumber(row,employeeFor(row)),bank,cash,total,remaining:Number.isSafeInteger(net)?Math.max(0,net-total):null,bankProof,cashProof,full});
 };
 for(const row of paidRows||[])put(row,true);
 for(const row of historyRows||[])put(row,false);
 for(const item of entries.values()){
  const company=item.company;
  if(!groups.has(company))groups.set(company,{company,name:companyDisplayName(company),items:[],total:0,bank:0,cash:0});
  const g=groups.get(company);g.items.push(item);g.total+=item.total;g.bank+=item.bank;g.cash+=item.cash;
 }
 return [...groups.values()].map(g=>({...g,items:g.items.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'))})).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
const safe=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export function financeDisbursementPrintHtml(group,mode,month,{execution=false,confirmed=false,receipt=false,date='',officialName=group?.name,logoUrl='',fallbackLogoUrl=''}={}){
 if(!group||!['bank','cash'].includes(mode)||!/^\d{4}-\d{2}$/.test(month))return '';
 if(receipt)return confirmed?financeChannelReceiptHtml(group,mode,month,{date,officialName,logoUrl,fallbackLogoUrl}):'';
 if(confirmed)return financeChannelHistoryPrintHtml(group,mode,month,{date,officialName,logoUrl,fallbackLogoUrl});
 const items=execution?group.items.filter(i=>i.approved&&!financeChannelProof(i.row,mode)):group.items;
 if(!items.length)return '';
 const bank=mode==='bank',title=bank?'كشف التحويلات البنكية':'كشف الصرف النقدي وتسليم الرواتب',status=execution?'معتمد للصرف – غير مثبت الدفع':'كشف مراجعة – لا يستخدم لتنفيذ الصرف';
 const total=items.reduce((sum,i)=>sum+(i.valid?i.amount:0),0);
 const omitted=group.items.length-items.length,missing=bank?items.filter(i=>!i.iban):[];
 const trs=items.map((i,n)=>'<tr><td>'+ (n+1)+'</td><td>'+safe(i.number)+'</td><td>' +safe(i.name)+'</td>'+(execution?'<td dir="ltr">'+safe(i.identityNumber||'غير مسجل')+'</td>':'')+(bank?'<td>'+safe(i.bankName||'—')+'</td><td dir="ltr">'+safe(i.iban||'__________________')+'</td>':'')+'<td dir="ltr">'+(i.valid?financeMoney(i.amount):'—')+'</td><td>'+safe(!i.valid?'توزيع غير مطابق':bank&&!i.iban?(i.approved?'معتمد – يستكمل الحساب قبل التحويل':'بانتظار الاعتماد واستكمال الحساب'):i.approved?'معتمد للصرف':'بانتظار الاعتماد')+'</td>'+(bank?'':'<td class="cash-signature"></td><td class="cash-date"></td>')+'</tr>').join('');
 return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>'+safe(title+' – '+officialName)+'</title><style>@page{size:A4 landscape;margin:11mm}*{box-sizing:border-box}body{font:12px/1.55 Tahoma,Arial,sans-serif;color:#173d34;margin:0}header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #a78b53;padding-bottom:10px;margin-bottom:12px}header :is(img,canvas)[data-print-brand="logo"]{order:2;margin-inline-start:auto;flex:0 0 36mm;width:36mm;height:25mm;object-fit:contain}header .brand-copy{flex:1 1 auto;min-width:0;text-align:right}.statement-brand>th{background:#fff;border:0;padding:0}.cash-signature{min-width:45mm;height:10mm}.cash-date{min-width:27mm}h1{font-size:21px;margin:3px 0}h2{font-size:16px;margin:0}table{width:100%;border-collapse:collapse;table-layout:auto}th,td{border:1px solid #b6c7bf;padding:5px 6px;text-align:right;overflow-wrap:anywhere}th{background:#e9f0eb}thead{display:table-header-group}tr{break-inside:avoid}tfoot{font-weight:bold;background:#e9f0eb}td[dir=ltr]{text-align:center;white-space:nowrap;font-variant-numeric:tabular-nums}footer{display:flex;justify-content:space-around;margin-top:25px;break-inside:avoid}button{margin:14px 0;padding:8px 14px}@media print{button{display:none}body{print-color-adjust:exact}th,td{padding:4px 6px;line-height:1.4}header{padding-bottom:6px;margin-bottom:7px}footer{margin-top:12px}tfoot{display:table-row-group}}</style></head><body><table><thead><tr class="statement-brand"><th colspan="'+(execution?8:7)+'"><header>'+(logoUrl?'<img data-print-brand="logo" data-brand-source="'+safe(logoUrl)+'" data-fallback="'+safe(fallbackLogoUrl)+'" alt="شعار الشركة">':'')+'<div class="brand-copy"><h2>'+safe(officialName)+'</h2><h1>'+safe(title)+'</h1><strong>'+safe(status)+'</strong>'+(group.sponsoringCompany&&group.sponsoringCompany!==group.company?'<p>تصنيف العرض: الشركة الكفيلة '+safe(companyDisplayName(group.sponsoringCompany))+' · شركة تحميل المسير: '+safe(officialName)+'</p>':'')+'<p>شهر '+safe(month)+' · تاريخ الإعداد '+safe(date)+' · عدد الموظفين '+items.length+'</p></div></header></th></tr><tr><th>م</th><th>الرقم الوظيفي</th><th>اسم الموظف</th>'+(execution?'<th>رقم الإقامة / الهوية</th>':'')+(bank?'<th>البنك</th><th>رقم الآيبان</th>':'')+'<th>المبلغ (ريال)</th><th>الحالة</th>'+(bank?'':'<th>توقيع المستلم بعد الدفع (نقدًا)</th><th>تاريخ الاستلام</th>')+'</tr></thead><tbody>'+trs+'</tbody><tfoot><tr><td colspan="'+((bank?5:3)+(execution?1:0))+'">إجمالي الكشف</td><td dir="ltr">'+financeMoney(total)+'</td><td colspan="'+(bank?1:3)+'"></td></tr></tfoot></table>'+(omitted?'<p>غير مدرج في كشف التنفيذ: '+omitted+' قيد غير معتمد للصرف.</p>':'')+(missing.length?'<p><strong>يتطلب استكمال بيانات الحساب:</strong> '+missing.length+' موظفًا – المبلغ '+financeMoney(missing.reduce((sum,i)=>sum+i.amount,0))+' ريال. جميعهم مدرجون في الإجمالي؛ استكمل الحساب البنكي وتحقق منه قبل تحويل المبلغ.</p>':'')+'<p>'+(bank?'هذا الكشف لا يسجل تحويلًا فعليًا. تحقق من المستفيد والحساب قبل التنفيذ.':'إقرار المستلم: أقرّ بتوقيعي في الصف الخاص بي بأنني استلمت نقدًا المبلغ الموضح أمام اسمي عن الشهر المحدد فقط، ولا يشمل ذلك الجزء البنكي.')+'</p><footer><span>إعداد المالية: __________________</span><span>مسؤول الصرف: __________________</span><span>اعتماد المدير المالي: __________________</span></footer><button disabled onclick="window.print()">طباعة / حفظ PDF</button></body></html>';
}

// A separate evidence document never re-enters the outstanding payment list.
// One actual payment channel per receipt; never print the other channel or the salary net.
function financeChannelReceiptHtml(group,method,month,{date,officialName,logoUrl,fallbackLogoUrl}){
 if(group.items.length!==1)return '';
 const i=group.items[0],proof=financeChannelProof(i.row,method);
 if(!proof||i.row.data.month!==month)return '';
 const bank=method==='bank',title=bank?'سند التحويل البنكي':'سند الاستلام النقدي',doc='PAY-'+(bank?'BANK':'CASH')+'-'+month+'-'+i.row.id;
 const fields=[['رقم السند',doc],['اسم الموظف',i.name],['الرقم الوظيفي',i.number],['رقم الإقامة / الهوية',i.identityNumber||'غير مسجل'],['شهر الراتب',month],['طريقة الصرف',bank?'تحويل بنكي':'تسليم نقدي'],['مرجع الإثبات',proof.reference],['تاريخ التوثيق',proof.confirmed_at.slice(0,10)]];
 return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>'+safe(title)+'</title><style>@page{size:A4 portrait;margin:16mm}*{box-sizing:border-box}body{font:15px/1.7 Tahoma,Arial,sans-serif;color:#222;margin:0}header{display:flex;align-items:center;gap:18px;border-bottom:3px solid #ad9052;padding-bottom:12px;margin-bottom:20px}header :is(img,canvas)[data-print-brand="logo"]{order:2;margin-inline-start:auto;width:38mm;height:25mm;object-fit:contain}header>div{flex:1;text-align:right}h1{font-size:24px;margin:4px 0}h2{font-size:18px;margin:0}table{width:100%;border-collapse:collapse}th,td{text-align:right;border:1px solid #ddd;padding:9px;overflow-wrap:anywhere}th{width:35%;background:#f7f4ea}.amount{margin:20px 0;padding:18px;border:2px solid #ad9052;background:#faf8f1;font-size:23px;font-weight:bold}.sign{display:flex;gap:30px;margin-top:45px}.sign>div{flex:1;border-top:1px solid #555;padding-top:8px}footer{margin-top:24px;color:#555;font-size:12px}@media print{button{display:none}}</style></head><body><header>'+(logoUrl?'<img data-print-brand="logo" data-brand-source="'+safe(logoUrl)+'" data-fallback="'+safe(fallbackLogoUrl)+'" alt="شعار الشركة">':'')+'<div><h2>'+safe(officialName)+'</h2><h1>'+safe(title)+'</h1><p>صرف موثق · '+safe(month)+'</p></div></header><table>'+fields.map(([label,value])=>'<tr><th>'+safe(label)+'</th><td>'+safe(value||'—')+'</td></tr>').join('')+'</table><div class="amount">المبلغ المصروف بهذه الطريقة: <span dir="ltr">'+financeMoney(proof.amount_cents)+'</span> ر.س</div><p>'+(bank?'تم توثيق مبلغ التحويل البنكي في النظام. هذا السند إثبات داخلي ولا يغني عن مستند البنك.':'تم توثيق تسليم المبلغ النقدي في النظام. يختص هذا السند بالتسليم النقدي فقط.')+'</p><div class="sign"><div>اعتماد الإدارة المالية</div>'+(bank?'':'<div>توقيع المستلم</div>')+'</div><footer>تاريخ إعداد السند: '+safe(date)+' · يخص هذا السند طريقة الصرف المحددة فقط.</footer></body></html>';
}
function financeChannelHistoryPrintHtml(group,method,month,{date,officialName,logoUrl,fallbackLogoUrl}){
 const items=group.items.filter(item=>financeChannelProof(item.row,method));
 if(!items.length)return '';
 const title=method==='bank'?'كشف التحويلات البنكية المؤكدة':'كشف التسليم النقدي الموثق';
 const trs=items.map((i,n)=>{const proof=financeChannelProof(i.row,method);return '<tr><td>'+(n+1)+'</td><td>'+safe(i.number)+'</td><td>'+safe(i.name)+'</td><td dir="ltr">'+safe(i.identityNumber||'غير مسجل')+'</td><td dir="ltr">'+financeMoney(proof.amount_cents)+'</td><td>'+safe(proof.reference)+'</td><td>'+safe(proof.confirmed_at.slice(0,10))+'</td></tr>';}).join('');
 const total=items.reduce((n,i)=>n+financeChannelProof(i.row,method).amount_cents,0);
 return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>'+safe(title)+'</title><style>@page{size:A4 landscape;margin:11mm}*{box-sizing:border-box}body{font:12px/1.5 Tahoma,Arial,sans-serif;color:#263b32;margin:0}header{display:flex;align-items:center;gap:14px;border-bottom:2px solid #b2975e;padding:6px 0;margin-bottom:9px}header :is(img,canvas)[data-print-brand="logo"]{order:2;margin-inline-start:auto;flex:0 0 36mm;width:36mm;height:25mm;object-fit:contain}header>div{flex:1 1 auto;min-width:0;text-align:right}h1{font-size:20px;margin:3px 0}h2{font-size:16px;margin:0}p{margin:5px 0}table{border-collapse:collapse;width:100%}td,th{border:1px solid #d5dfd8;padding:5px 7px;text-align:right;overflow-wrap:anywhere}th,tfoot{background:#f3f6f4;font-weight:700}thead{display:table-header-group}tr{break-inside:avoid}td[dir=ltr]{text-align:center;font-variant-numeric:tabular-nums}footer{margin-top:14px;break-inside:avoid}button{margin:10px 0}@media print{button{display:none}}</style></head><body><header>'+(logoUrl?'<img data-print-brand="logo" data-brand-source="'+safe(logoUrl)+'" data-fallback="'+safe(fallbackLogoUrl)+'" alt="شعار الشركة">':'')+'<div><h2>'+safe(officialName)+'</h2><h1>'+safe(title)+'</h1><p>شهر '+safe(month)+' · تاريخ إعداد الكشف '+safe(date)+' · '+items.length+' موظف</p></div></header><table><thead><tr><th>م</th><th>الرقم الوظيفي</th><th>اسم الموظف</th><th>رقم الإقامة / الهوية</th><th>المبلغ (ر.س)</th><th>مرجع الإثبات</th><th>تاريخ التأكيد</th></tr></thead><tbody>'+trs+'</tbody><tfoot><tr><td colspan="4">الإجمالي الموثق</td><td dir="ltr">'+financeMoney(total)+'</td><td colspan="2"></td></tr></tfoot></table><footer>تم تسجيل إثبات '+(method==='bank'?'التحويل البنكي':'التسليم النقدي')+' في المنصة. لا يشمل الكشف القناة الأخرى ولا يستخدم لتنفيذ دفعة جديدة.</footer><button disabled onclick="window.print()">طباعة / حفظ PDF</button></body></html>';
}

// Printing authorizes no payment. Unpaid vouchers require the exact current approval;
// optional WhatsApp notification has no effect on eligibility.
export function financeVoucherEligible(row,{paid=false}={}){
 const d=row?.data||{};
 if(row?.module!=='payroll'||!row.id||!/^\d{4}-\d{2}$/.test(String(d.month||''))||d.excluded||d._deleted||d._archived)return false;
 const net=cents(d.net),bank=channelAmount(row,'bank'),cash=channelAmount(row,'cash');
 if(![net,bank,cash].every(Number.isSafeInteger)||net<=0||bank+cash!==net)return false;
 return paid?row.status==='paid'&&Boolean(d.paid_at&&String(d.payment_reference||'').trim()):Boolean(row.status!=='paid'&&!d.paid_at&&d.individual_finance_sent_at&&d.split_confirmed&&d.individual_finance_approved_at&&Number(d.individual_finance_revision)===Number(row.revision)&&Number(d.individual_finance_approved_revision)===Number(row.revision));
}
// One signed-form page per employee; company batch printing never changes payment state.
export function financePaymentVoucherHtml(items,month,{paid=false,date='',officialName='',englishName='',commercialRegistration='',vatRegistration='',logoUrl='',fallbackLogoUrl=''}={}){
 if(!Array.isArray(items)||!items.length||!/^\d{4}-\d{2}$/.test(month))return '';
 const seen=new Set(),company=items[0]?.row?.company;
 for(const item of items){const row=item?.row;if(!financeVoucherEligible(row,{paid})||row.company!==company||row.data.month!==month||seen.has(row.id))return '';seen.add(row.id);}
 const title=paid?'سند صرف راتب موثق':'سند صرف راتب – معتمد للصرف',state=paid?'تم توثيق الصرف الفعلي':'معتمد للصرف – لم يتم إثبات الدفع';
 const val=(label,value)=>'<tr><th>'+safe(label)+'</th><td>'+safe(value)+'</td></tr>';
 const pages=items.map(({row,name,number})=>{
  const d=row.data,ref='PV-'+month+'-'+row.id,show=n=>financeMoney(cents(n))+' ر.س';
  return '<article class="voucher"><header><div class="voucher-letterhead">'+(logoUrl?'<img data-print-brand="logo" data-fallback="'+safe(fallbackLogoUrl)+'" data-brand-source="'+safe(logoUrl)+'" alt="شعار '+safe(officialName||company)+'">':'')+'<div class="voucher-brand"><h2>'+safe(officialName||company)+'</h2>'+(englishName?'<p class="brand-english" dir="ltr">'+safe(englishName)+'</p>':'')+'<h1>'+safe(title)+'</h1></div><div class="voucher-registration">'+(commercialRegistration?'<div>السجل التجاري: <b dir="ltr">'+safe(commercialRegistration)+'</b></div>':'')+(vatRegistration?'<div>الرقم الضريبي: <b dir="ltr">'+safe(vatRegistration)+'</b></div>':'')+'</div></div><strong class="state">'+safe(state)+'</strong><p>مرجع السند: '+safe(ref)+' · شهر المسير: '+safe(month)+'</p></header><table>'+val('اسم الموظف',name||d.employee_name)+val('الرقم الوظيفي',number||d.employee_number)+val('الشركة',officialName||company)+val('صافي الراتب المستحق',show(d.net))+val('التحويل البنكي',show(channelAmount(row,'bank')/100))+val('الصرف النقدي',show(channelAmount(row,'cash')/100))+val('مرجع الحوالة أو الصرف',paid?(financeChannelProof(row,'bank')||financeChannelProof(row,'cash')?[financeChannelProof(row,'bank')?'تحويل: '+financeChannelProof(row,'bank').reference:'',financeChannelProof(row,'cash')?'كاش: '+financeChannelProof(row,'cash').reference:''].filter(Boolean).join(' · '):d.payment_reference):'____________________')+val('تاريخ الصرف',paid?String(d.paid_at).slice(0,10):'____________________')+val('تاريخ إعداد السند',date)+'</table><p class="note">'+(paid?'تم تسجيل الصرف في المنصة بالمرجع المذكور. لا يغني هذا السند عن مستند البنك أو توقيع استلام النقد.':'هذا سند إعداد للصرف بعد اعتماد المالية. لا يعد إثباتًا للدفع أو الاستلام، ولا ينفّذ تحويلًا بنكيًا.')+'</p><footer><div>اعتماد المالية: __________________</div><div>مسؤول الصرف: __________________</div><div>المستلم (بعد الدفع): __________________</div></footer></article>';
 }).join('');
 return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>'+safe(title+' – '+(officialName||company))+'</title><style>@page{size:A4 portrait;margin:13mm}*{box-sizing:border-box}body{font:14px/1.55 Tahoma,Arial,sans-serif;color:#193c35;margin:0}header{text-align:center;border-bottom:2px solid #af9459;padding-bottom:8px;margin-bottom:15px;overflow-wrap:anywhere}header :is(img,canvas)[data-print-brand="logo"]{order:2;margin-inline-start:auto;width:34mm;height:25mm;object-fit:contain;flex:0 0 34mm}.voucher-letterhead{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 0 8px;border-bottom:1px solid #c7b27a;margin-bottom:9px;text-align:right}.voucher-brand{flex:1 1 auto;min-width:0;text-align:right}.voucher-brand h2{line-height:1.4}.voucher-brand h1{font-size:20px;line-height:1.35;margin:3px 0}.brand-english{font-size:10px;text-align:right;margin:1px 0;color:#5a5850}.voucher-registration{order:1;font-size:10px;line-height:1.6;flex:0 0 auto;text-align:right;max-width:43mm;overflow-wrap:anywhere}.print-brand-status{margin:10px 0;padding:9px;background:#f7f3e8;color:#5d4722}.print-brand-error{color:#a02020}h1{font-size:23px;margin:2px 0}h2{font-size:17px;margin:3px 0}.state,.note{background:#faf2df;padding:8px;display:block}table{width:100%;border-collapse:collapse;margin:14px 0}th,td{padding:8px;border:1px solid #d6ccb3;text-align:right;overflow-wrap:anywhere}th{width:42%;background:#f5f0e3}footer{display:grid;gap:22px;margin-top:30px}.voucher{break-after:page;page-break-after:always;max-width:185mm;margin:0 auto 18px}.voucher:last-child{break-after:auto;page-break-after:auto}button{padding:8px 14px;margin:10px}@media print{button,.print-brand-status{display:none}.voucher{margin:0;print-color-adjust:exact}header{margin-bottom:8px}th,td{padding:6px}table{margin:9px 0}footer{gap:12px;margin-top:14px}tr,footer{break-inside:avoid}}</style></head><body><p class="print-brand-status" role="status">جاري تجهيز هوية الشركة للطباعة…</p><button disabled onclick="window.print()">طباعة سندات الصرف / حفظ PDF</button>'+pages+'</body></html>';
}

// Separate workflow stages without duplicating employees or moving blocked or paid rows into execution.
export function financeWorkflowGroups(rows,options){
 const all=financeDisbursementGroups(rows,'review',options);
 const accepted=new Set(all.flatMap(g=>g.items.filter(i=>i.approved).map(i=>i.row.id)));
 const reviewRows=rows.filter(r=>!accepted.has(r.id));
 const executionRows=rows.filter(r=>accepted.has(r.id));
 const make=rs=>Object.fromEntries(['review','bank','cash'].map(mode=>[mode,financeDisbursementGroups(rs,mode,options)]));
 return {review:make(reviewRows),execution:make(executionRows)};
}

// Monthly deduction review only uses the exact amounts on the already scoped payroll rows.
// advance_deduction includes unscheduled_advance_deduction; never add it again.
const deductionKeys={advance:'advance_deduction',scheduled:'scheduled_deduction',absence:'absence_deduction',other:'deductions'};
export function payrollDeductionBreakdown(row){
 const data=row?.data||{};
 const parts=Object.fromEntries(Object.entries(deductionKeys).map(([kind,key])=>{
  const v=data[key];
  if(v==null||v==='')return [kind,0]; // legacy optional zero fields
  const value=typeof v==='number'||typeof v==='string'&&v.trim()?cents(v):null;
  return [kind,Number.isSafeInteger(value)?value:null];
 }));
 const valid=Object.values(parts).every(Number.isSafeInteger);
 const sum=valid?Object.values(parts).reduce((n,v)=>n+v,0):null;
 const total=Number.isSafeInteger(sum)?sum:null;
 return {...parts,total,valid:total!==null};
}
export function financeReviewDeductionItems(reviewGroups){
 const result=[],seen=new Set();
 for(const group of reviewGroups||[])for(const item of group.items||[]){
  const row=item.row,d=row?.data||{};
  if(!row?.id||seen.has(row.id)||item.approved||row.status==='paid'||d.paid_at||d.excluded||d._deleted||d._archived||!d.individual_finance_sent_at)continue;
  seen.add(row.id);
  const deduction=payrollDeductionBreakdown(row);
  if(deduction.total===0)continue;
  result.push({...item,companyName:group.name,deduction,canApprove:item.canApprove&&deduction.valid});
 }
 return result;
}
const normalizeDeductionSearch=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('ar').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/[ى]/g,'ي').replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-0x6f0));
// Search only already-authorized rows displayed in a company disclosure.
export function filterFinanceEmployeeItems(items,query='',identify=item=>item){
 const terms=normalizeDeductionSearch(query).trim().split(/\s+/).filter(Boolean);
 if(!terms.length)return items;
 return items.filter(item=>{const person=identify(item)||{};const haystack=normalizeDeductionSearch([person.name,person.number,person.identityNumber].join(' '));return terms.every(term=>haystack.includes(term));});
}
export function filterFinanceReviewDeductionItems(items,query='',kind=''){
 const terms=normalizeDeductionSearch(query).trim().split(/\s+/).filter(Boolean);
 return items.filter(i=>{
  if(kind&&(!Object.hasOwn(deductionKeys,kind)||i.deduction[kind]===0))return false;
  const haystack=normalizeDeductionSearch([i.name,i.number,i.companyName].join(' '));
  return terms.every(term=>haystack.includes(term));
 });
}
// A single review register: search/filter the scoped monthly payroll rows, never a second ledger.
export function filterFinanceReviewGroups(reviewGroups,query='',kind=''){
 const terms=normalizeDeductionSearch(query).trim().split(/\s+/).filter(Boolean),seen=new Set();
 const matches=(item,group,deduction)=>{
  if(kind==='with'&&deduction.total===0)return false;
  if(kind==='none'&&deduction.total!==0)return false;
  if(kind==='invalid'&&deduction.valid)return false;
  if(kind==='additional'&&!(cents(item.row.data?.finance_additional_deduction)>0))return false;
  if(kind&&!['with','none','invalid','additional'].includes(kind)&&(!Object.hasOwn(deductionKeys,kind)||!(deduction[kind]>0)))return false;
  const haystack=normalizeDeductionSearch([item.name,item.number,group.name,group.company].join(' '));
  return terms.every(term=>haystack.includes(term));
 };
 const result=[];
 for(const group of reviewGroups||[]){
  const items=[];
  for(const item of group.items||[]){
   const row=item.row,d=row?.data||{};
   if(!row?.id||seen.has(row.id)||item.approved||row.status==='paid'||d.paid_at||d.excluded||d._deleted||d._archived||!d.individual_finance_sent_at)continue;
   seen.add(row.id);
   const deduction=payrollDeductionBreakdown(row);
   if(matches(item,group,deduction))items.push({...item,deduction,companyName:group.name,canApprove:item.canApprove&&deduction.valid});
  }
  if(!items.length)continue;
  result.push({...group,items,total:items.reduce((n,i)=>n+(i.valid?i.amount:0),0),bankTotal:items.reduce((n,i)=>n+(i.valid?channelAmount(i.row,'bank'):0),0),cashTotal:items.reduce((n,i)=>n+(i.valid?channelAmount(i.row,'cash'):0),0)});
 }
 return result;
}
// Review filters stay within the opened company; company identity is not a search term.
export function filterFinanceCompanyReview(group,query='',kind=''){
 const items=filterFinanceEmployeeItems(group.items||[],query);
 return filterFinanceReviewGroups([{...group,items}],'',kind)[0]||{...group,items:[],total:0,bankTotal:0,cashTotal:0};
}
export function financeDeductionTotals(items){
 const totals={advance:0,scheduled:0,absence:0,other:0,total:0,invalid:0};
 for(const i of items){if(!i.deduction.valid){totals.invalid++;continue;}for(const k of ['advance','scheduled','absence','other','total'])totals[k]+=i.deduction[k];}
 return totals;
}

// Selection is keyed by the exact still-reviewable payroll revision, never by employee name.
export function financeReviewSelectionKey(row){return row.id+'@'+row.revision;}
export function updateFinanceReviewSelection(previous,items,checked){
 const keys=new Set(previous),eligible=new Set((items||[]).filter(i=>i.canApprove&&i.row?.id&&Number.isSafeInteger(i.row.revision)).map(i=>financeReviewSelectionKey(i.row)));
 for(const key of eligible)checked?keys.add(key):keys.delete(key);
 return [...keys];
}
export function selectedFinanceReviewItems(items,selection){const keys=selection instanceof Set?selection:new Set(selection);return (items||[]).filter(i=>i.canApprove&&i.row?.id&&keys.has(financeReviewSelectionKey(i.row)));}
