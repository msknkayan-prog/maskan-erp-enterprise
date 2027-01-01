import {entitlementRounding} from './financial-entitlement-rounding.mjs';
import {annualClaimLineAmount} from './annual-wage-claim.mjs';
import {leaveDuesTicketCount} from './leave-travel-tickets.mjs';

// Financial corrections never create a statement, change the approved leave,
// employee, entitlement year, eligible days, ticket count, or ticket years.
export function canFinanceEditLeaveDues(row,assignedFinance=false){
 const d=row?.data||{};
 return Boolean(assignedFinance&&row?.module==='leave_dues'&&['finance','approved','finance_approved'].includes(row.status)&&!d._deleted&&!d._archived&&!d.awaiting_leave_approval&&!d.paid_at&&!d.payment_reference&&!d.payment_receipt);
}
export function financeLeaveDuesEditMode(data={}){
 return data.source==='balance_settlement'?'ticket':data.annual_claim_no?'annual':'ordinary';
}
export function financeLeaveDuesEditFields(data={}){
 const mode=financeLeaveDuesEditMode(data),ticket=leaveDuesTicketCount(data);
 return ['travel_amount','ticket_description',...(mode==='annual'?['monthly_salaries']:mode==='ordinary'?['salary_basis','other_amount','deductions','other_description','deduction_reason']:[])].filter(k=>ticket>0||!['travel_amount','ticket_description'].includes(k));
}
export function initialFinanceLeaveDuesEdit(data={}){
 const fields=financeLeaveDuesEditFields(data);
 return Object.fromEntries(fields.map(k=>[k,k==='monthly_salaries'?Object.fromEntries((data.annual_claim_lines||[]).map(l=>[l.month,String(l.salary)])):String(data[k]??(['travel_amount','salary_basis','other_amount','deductions'].includes(k)?0:''))]));
}
const amount=(raw,label,positive=false)=>{
 if(raw===null||raw===undefined||typeof raw==='boolean'||typeof raw==='object'||String(raw).trim()==='')throw Error('أدخل '+label);
 const n=Number(raw),cents=Math.round(n*100);
 if(!Number.isFinite(n)||n<0||n>1e9||positive&&n<=0||Math.abs(n*100-cents)>0.00001)throw Error('راجع '+label+' (رقمان عشريان كحد أقصى)');
 return cents/100;
};
const description=(raw,label)=>{if(raw!=null&&typeof raw!=='string')throw Error('راجع '+label);const s=String(raw??'').trim();if(s.length>1000)throw Error(label+' يتجاوز 1000 حرف');return s};
export function calculateFinanceLeaveDuesEdit(row,changes,reason){
 if(!canFinanceEditLeaveDues(row,true))throw Error('لا يمكن تعديل بيان مصروف أو مؤرشف أو خارج مرحلة المالية');
 if(!changes||typeof changes!=='object'||Array.isArray(changes))throw Error('حدد البيانات المالية المطلوب تعديلها');
 const d=row.data,mode=financeLeaveDuesEditMode(d),allowed=financeLeaveDuesEditFields(d);
 if(Object.keys(changes).some(k=>!allowed.includes(k)))throw Error('لا يجوز تغيير الأيام أو هوية الموظف أو سنة الاستحقاق أو التذاكر أو حالة البيان من شاشة المالية');
 const note=description(reason,'سبب التعديل');if(note.length<3)throw Error('أدخل سبب التعديل (ثلاثة أحرف على الأقل)');
 const saved={...initialFinanceLeaveDuesEdit(d),...changes},count=leaveDuesTicketCount(d);
 const days=Number(d.days);if(d.days==null||String(d.days).trim()===''||!Number.isFinite(days)||days<0)throw Error('أيام الاستحقاق غير صالحة؛ أعد البيان للمدير العام');
 if(!count&&Number(d.travel_amount||0)>0)throw Error('قيمة التذكرة غير مرتبطة بعدد تذاكر مؤكد؛ أعد البيان للمراجعة');
 const travel=count?amount(saved.travel_amount,'قيمة التذكرة'):0;
 const ticket_description=count?description(saved.ticket_description,'بيان التذكرة'):String(d.ticket_description||'');
 if(count&&travel===0&&!ticket_description)throw Error('وضح تسليم التذكرة مباشرة إذا كانت قيمتها صفرًا');
 let patch={travel_amount:travel,ticket_description,ticket_count:count};
 if(mode==='ticket'){
  if(days!==0||!count||Number(d.other_amount||0)!==0||Number(d.deductions||0)!==0)throw Error('تسوية السنة مقصورة على التذكرة المعتمدة دون صرف أيام أو إضافات أخرى');
  patch={...patch,...entitlementRounding(travel)};
 }else if(mode==='annual'){
  if(Number(d.other_amount||0)!==0||Number(d.deductions||0)!==0)throw Error('المطالبة السنوية لا تقبل إضافات أو خصومات مستقلة');
  const lines=d.annual_claim_lines;
  if(!Array.isArray(lines)||!lines.length||!saved.monthly_salaries||typeof saved.monthly_salaries!=='object'||Array.isArray(saved.monthly_salaries)||Object.keys(saved.monthly_salaries).length!==lines.length||lines.some(l=>!Object.hasOwn(saved.monthly_salaries,l.month)))throw Error('راجع رواتب الأشهر المعتمدة');
  const adjusted=lines.map(l=>({...l,salary:amount(saved.monthly_salaries[l.month],'راتب '+l.month,true)}));
  const result=annualClaimLineAmount(adjusted,travel);
  if(result.days!==days)throw Error('تغير عدد الأيام المستحقة؛ أعد البيان للمراجعة');
  patch={...patch,salary_basis:result.salary_basis,annual_claim_lines:adjusted,annual_claim_wages:result.wages,net:result.net,entitlement_rounding:result.entitlement_rounding};
 }else{
  const salary=amount(saved.salary_basis,'راتب الاحتساب',days>0),other=amount(saved.other_amount,'الإضافات'),deductions=amount(saved.deductions,'الخصومات');
  const other_description=description(saved.other_description,'بيان الإضافات'),deduction_reason=description(saved.deduction_reason,'بيان الخصومات');
  if(other>0&&!other_description)throw Error('حدد بيان الإضافات');
  if(deductions>0&&!deduction_reason)throw Error('حدد بيان الخصومات');
  const raw=Math.round((salary/30*days+travel+other-deductions)*100)/100;
  patch={...patch,salary_basis:salary,other_amount:other,other_description,deductions,deduction_reason,...entitlementRounding(raw)};
 }
 return {patch,reason:note,mode};
}
