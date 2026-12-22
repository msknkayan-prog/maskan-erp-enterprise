import {canonicalCompany,companyDisplayName,requestApprovalOwners,isRequestFinanceActor} from './modules.mjs';
export function financeWorkspaceAccess(user,permission){
 return Boolean(user&&user.is_active!==false&&String(user.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email&&isRequestFinanceActor(user)&&[['salary_data','view'],['payroll','view'],['payroll_batches','view'],['payroll','pay'],['payroll_batches','pay']].every(([m,p])=>permission(user,m,p)));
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
// Only consume the already authorized Finance projection; no new account or bank data fetch.
export function financeDisbursementGroups(rows,mode,{identity,employeeFor,approved,eligible}){
 if(!['review','bank','cash'].includes(mode))return [];
 const result=new Map(),seen=new Set();
 for(const row of rows||[]){
  const d=row?.data||{};
  if(!row?.id||seen.has(row.id)||d.excluded||d._deleted||d._archived||d.paid_at||row.status==='paid'||!d.individual_finance_sent_at)continue;
  seen.add(row.id);
  const bank=cents(d.bank_amount),cash=cents(d.cash_amount),net=cents(d.net),amount=mode==='review'?net:mode==='bank'?bank:cash;
  // Show malformed distributions visibly, but never make them executable.
  const valid=[bank,cash,net].every(c=>Number.isSafeInteger(c)&&c>=0)&&bank+cash===net;
  if(mode!=='review'&&amount===0&&valid)continue;
  const company=canonicalCompany(row.company)||row.company,emp=employeeFor(row),person=identity(row);
  const iban=mode==='bank'&&emp&&!emp.data?._deleted&&!emp.data?._archived&&canonicalCompany(emp.data?.working_company||emp.company)===company?validSaudiIban(emp.data?.iban):'';
  const current=Boolean(eligible(row))&&net>0,accepted=Boolean(current&&valid&&approved(row));
  const item={row,name:person.name,number:person.number,company,amount:amount??0,net:net??0,valid,iban,bankName:mode==='bank'&&iban?String(emp?.data?.bank||''):'',mixed:bank>0&&cash>0,approved:accepted,canApprove:current&&valid&&!accepted,executable:accepted&&(mode==='cash'||Boolean(iban))};
  if(!result.has(company))result.set(company,{company,name:companyDisplayName(company),items:[],total:0,approvedTotal:0,executableTotal:0});
  const group=result.get(company);group.items.push(item);if(valid)group.total+=item.amount;if(accepted)group.approvedTotal+=item.amount;if(item.executable)group.executableTotal+=item.amount;
 }
 return [...result.values()].sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
const safe=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export function financeDisbursementPrintHtml(group,mode,month,{execution=false,date='',officialName=group?.name}={}){
 if(!group||!['bank','cash'].includes(mode)||!/^\d{4}-\d{2}$/.test(month))return '';
 const items=execution?group.items.filter(i=>i.approved):group.items;
 if(!items.length)return '';
 const bank=mode==='bank',title=bank?'كشف التحويلات البنكية':'كشف الصرف النقدي',status=execution?'معتمد للصرف – غير مثبت الدفع':'كشف مراجعة – لا يستخدم لتنفيذ الصرف';
 const total=items.reduce((sum,i)=>sum+(i.valid?i.amount:0),0);
 const omitted=group.items.length-items.length,missing=bank?items.filter(i=>!i.iban):[];
 const trs=items.map((i,n)=>'<tr><td>'+ (n+1)+'</td><td>'+safe(i.number)+'</td><td>'+safe(i.name)+'</td>'+(bank?'<td>'+safe(i.bankName||'—')+'</td><td dir="ltr">'+safe(i.iban||'__________________')+'</td>':'')+'<td dir="ltr">'+(i.valid?financeMoney(i.amount):'—')+'</td><td>'+safe(!i.valid?'توزيع غير مطابق':bank&&!i.iban?(i.approved?'معتمد – يستكمل الحساب قبل التحويل':'بانتظار الاعتماد واستكمال الحساب'):i.approved?'معتمد للصرف':'بانتظار الاعتماد')+'</td>'+(bank?'':'<td></td>')+'</tr>').join('');
 return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>'+safe(title+' – '+officialName)+'</title><style>@page{size:A4 landscape;margin:11mm}*{box-sizing:border-box}body{font:12px/1.55 Tahoma,Arial,sans-serif;color:#173d34;margin:0}header{border-bottom:3px solid #a78b53;padding-bottom:10px;margin-bottom:12px}h1{font-size:22px;margin:4px 0}h2{font-size:14px;margin:0}table{width:100%;border-collapse:collapse;table-layout:auto}th,td{border:1px solid #b6c7bf;padding:7px;text-align:right;overflow-wrap:anywhere}th{background:#e9f0eb}thead{display:table-header-group}tr{break-inside:avoid}tfoot{font-weight:bold;background:#e9f0eb}td[dir=ltr]{text-align:center;white-space:nowrap;font-variant-numeric:tabular-nums}footer{display:flex;justify-content:space-around;margin-top:25px;break-inside:avoid}button{margin:14px 0;padding:8px 14px}@media print{button{display:none}body{print-color-adjust:exact}}</style></head><body><header><h2>'+safe(officialName)+'</h2><h1>'+safe(title)+'</h1><strong>'+safe(status)+'</strong><p>شهر '+safe(month)+' · تاريخ الإعداد '+safe(date)+' · عدد الموظفين '+items.length+'</p></header><table><thead><tr><th>م</th><th>الرقم الوظيفي</th><th>اسم الموظف</th>'+(bank?'<th>البنك</th><th>رقم الآيبان</th>':'')+'<th>المبلغ (ريال)</th><th>الحالة</th>'+(bank?'':'<th>توقيع المستلم بعد الدفع</th>')+'</tr></thead><tbody>'+trs+'</tbody><tfoot><tr><td colspan="'+(bank?5:3)+'">إجمالي الكشف</td><td dir="ltr">'+financeMoney(total)+'</td><td colspan="'+(bank?1:2)+'"></td></tr></tfoot></table>'+(omitted?'<p>غير مدرج في كشف التنفيذ: '+omitted+' قيد غير معتمد للصرف.</p>':'')+(missing.length?'<p><strong>يتطلب استكمال بيانات الحساب:</strong> '+missing.length+' موظفًا – المبلغ '+financeMoney(missing.reduce((sum,i)=>sum+i.amount,0))+' ريال. جميعهم مدرجون في الإجمالي؛ استكمل الحساب البنكي وتحقق منه قبل تحويل المبلغ.</p>':'')+'<p>هذا الكشف لا يسجل صرفًا أو تحويلًا فعليًا. تحقق من المستفيد والحساب قبل تنفيذ التحويل.</p><footer><span>إعداد المالية: __________________</span><span>اعتماد المدير المالي: __________________</span></footer><button onclick="window.print()">طباعة / حفظ PDF</button></body></html>';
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
