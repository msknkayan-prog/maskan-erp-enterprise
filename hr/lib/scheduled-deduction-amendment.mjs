import {deductionTypes} from './deduction-types.mjs';
import {advanceCents as cents,bankAfterAdvance} from './payroll-advance-schedule.mjs';
import {scheduledPayrollDeductions,scheduledDeductionBalance} from './payroll-scheduled-deductions.mjs';
import {individualFinanceReserved,financeAdvanceReviewRefresh} from './manager-payroll-handoff.mjs';
import {isRequestFinanceActor} from './modules.mjs';
import {hasFinanceChannelEvidence} from './finance-payment-channels.mjs';

const monthPattern=/^\d{4}-(0[1-9]|1[0-2])$/;
const excluded=r=>Boolean(r.data?.excluded||r.data?._archived||r.data?._deleted);
const paidRow=r=>r.status==='paid'||r.batch_status==='paid'||Boolean(r.data?.paid_at);
const safeCents=v=>v!==null&&v!==undefined&&v!==''&&typeof v!=='boolean'&&Number.isFinite(Number(v))&&Number(v)>=0&&Number.isSafeInteger(Math.round(Number(v)*100))?Math.round(Number(v)*100):null;
export function canAmendApprovedDeduction(user,row,permission){
 const authorized=user?.role==='admin'||user?.role==='finance'&&isRequestFinanceActor(user)&&permission(user,'salary_data','view')&&permission(user,'payroll','pay');
 return Boolean(authorized&&user.is_active!==false&&row?.module==='scheduled_deductions'&&row.status==='approved'&&!excluded(row)&&permission(user,'scheduled_deductions','view')&&permission(user,'scheduled_deductions','edit')&&permission(user,'scheduled_deductions','approve'));
}
export function deductionAmendmentDetails(record,settled={}){
 const d=record.data||{},paid=settled.total??0,settlement=scheduledDeductionBalance(d,paid);
 if(!settlement)throw Error('تعذر التحقق من الرصيد السابق؛ راجع سجل الخصومات قبل التعديل');
 const balance=settlement.balance_cents,monthly=safeCents(d.monthly_deduction)||balance;
 const amended=d.amendment_schedule?.at===d.installment_amount_revised_at?d.amendment_schedule:null;
 const legacyCount=Number(d.installments)||1;
 const count=balance===0?0:amended?Math.max(1,Number(amended.count)-Math.floor(Math.max(0,paid-Number(amended.paid_baseline_cents))/monthly)):d.installment_amount_revised_at?Math.ceil(balance/monthly):Math.max(1,legacyCount-Math.floor(paid/monthly));
 return {...settlement,remaining_installments:count,paid_installments:Number(settled.count||0),latest_paid_month:settled.latest||'',monthly_cents:monthly,financially_approved:Boolean(d.finance_approval_at)};
}
export function amendedDeductionData(record,raw,settled,actor,now,reason){
 const d=record.data,details=deductionAmendmentDetails(record,settled);
 if(!raw||typeof raw!=='object'||typeof reason!=='string'||!reason.trim()||reason.trim().length>1000)throw Error('أدخل سبب التعديل الموثق (حتى 1000 حرف)');
 const amount=safeCents(raw.amount),count=Number(raw.remaining_installments),first=String(raw.first_month||''),type=String(raw.deduction_type||''),notes=typeof raw.notes==='string'?raw.notes.trim():'';
 if(amount===null||amount>1e11)throw Error('إجمالي الخصم يجب أن يكون مبلغًا صحيحًا غير سالب');
 if(!monthPattern.test(first)||first<String(d.date||'').slice(0,7))throw Error('حدد شهر أول خصم صحيحًا لا يسبق تاريخ الطلب');
 if(!deductionTypes.some(([key])=>key===type)||!notes||notes.length>4000)throw Error('حدد نوع الخصم وسببه في حدود 4000 حرف');
 const balance=Math.max(0,amount-details.paid_cents),refundDue=Math.max(0,details.paid_cents-amount);
 if(!Number.isInteger(count)||count<0||count>120||balance===0&&count!==0||balance>0&&(count<1||count>balance))throw Error('حدد عدد الأقساط المتبقية من 1 إلى 120 إذا بقي رصيد للخصم، أو صفرًا إذا لم يبق رصيد');
 const material=amount!==details.total_cents||count!==details.remaining_installments||first!==d.first_month;
 if(material&&(d.projects_approval_decision!=='approve'||!d.projects_approval_at))throw Error('بيانات الاعتماد الإداري السابقة غير مكتملة؛ راجع القيد قبل تغيير المبلغ أو الجدولة');
 const next={...d,deduction_type:type,notes};
 if(material){
  const monthly=count?Math.floor(balance/count):0;
  Object.assign(next,{amount:amount/100,first_month:first,installments:details.paid_installments+count,remaining_installments:count,
   monthly_deduction:monthly/100,installment_amount:monthly/100,final_installment:count?(balance-monthly*(count-1))/100:0,
   schedule_mode:'auto',installment_amount_revised_at:now,installment_amount_revised_by:actor,
   amendment_schedule:{at:now,paid_baseline_cents:details.paid_cents,count},
   // This is a payable difference for Finance to settle, not a payment or
   // a negative deduction. Repeated amendments replace the pending amount.
   deduction_overcollection:refundDue?{status:'pending_finance_settlement',paid_cents:details.paid_cents,corrected_total_cents:amount,refund_due_cents:refundDue,recorded_at:now,recorded_by:actor,reason:reason.trim()}:null,
   finance_approval_at:null,finance_approval_by:null,finance_approval_note:null,finance_approval_decision:null});
 }
 const changed=Object.keys(next).filter(k=>JSON.stringify(next[k])!==JSON.stringify(d[k]));
 if(changed.length)next._last_approved_deduction_amendment={at:now,by:actor,reason:reason.trim(),material,paid_cents:details.paid_cents,fields:changed};
 return {next,material,changed,details,refund_due_cents:refundDue};
}
const partsKey=parts=>Array.isArray(parts)?parts.map(p=>String(p?.deduction_id||'')+':'+String(safeCents(p?.amount))).sort().join('|'):null;
const equal=(a,b)=>safeCents(a.scheduled_deduction??0)===safeCents(b.scheduled_deduction??0)&&partsKey(a.scheduled_deduction_allocations??[])===partsKey(b.scheduled_deduction_allocations??[]);
// Only change genuinely affected open payrolls. An exact, unpaid Finance handoff
// may be refreshed in place, requiring a new approval; paid or partial evidence is immutable.
export function deductionAmendmentPayrollChanges(record,next,snapshot,payroll,context={}){
 const requested=snapshot.requests.find(r=>r.id===record.id);
 if(!requested)throw Error('الخصم غير موجود ضمن الخصومات المعتمدة للاحتساب');
 const revised=snapshot.requests.map(r=>r.id===record.id?{...r,data:next}:r);
 const changes=[],months=new Set();
 for(const row of payroll){
  if(excluded(row))continue;
  const d=row.data||{};
  if(paidRow(row)){
   if(row.batch_status!=='paid'&&Array.isArray(d.scheduled_deduction_allocations)&&d.scheduled_deduction_allocations.some(p=>p.deduction_id===record.id))throw Error('يوجد راتب مصروف مرتبط بالخصم دون مسير مدفوع مطابق؛ راجع القيد المالي قبل تعديل الجدولة');
   continue;
  }
  if(d.employee_id!==record.data.employee_id||!monthPattern.test(String(d.month||'')))continue;
  const oldNet=safeCents(d.payout_rounding?.net_before??d.net),oldDeduction=safeCents(d.scheduled_deduction??0);
  const oldBank=safeCents(d.payout_rounding?.bank_before??d.bank_amount);
  if(oldNet===null||oldDeduction===null||oldBank===null||oldBank>oldNet){if(d.month>=String(next.first_month||'')||d.month>=String(record.data.first_month||''))throw Error('بيانات راتب '+d.month+' غير مكتملة؛ راجع المسير قبل التعديل');continue;}
  const gross=(oldNet+oldDeduction)/100;
  const before=scheduledPayrollDeductions(snapshot.requests,snapshot.paid,d.employee_id,d.month,gross);
  const after=scheduledPayrollDeductions(revised,snapshot.paid,d.employee_id,d.month,gross);
  if(equal(before,after)||equal(after,d))continue;
  const lockedError='مسير '+d.month+' مرتبط براتب مرسل أو معتمد أو موثق جزئيًا. أعد الراتب غير المصروف للمراجعة قبل تعديل الخصم؛ لا تتغير الرواتب المصروفة.';
  const financeRefresh=Boolean(context.now&&individualFinanceReserved(row)&&['draft','manager_review','projects_review','finance_review','finance_approved'].includes(row.batch_status)&&['draft','manager_review','approved','finance_review','finance_approved'].includes(row.status));
  if(hasFinanceChannelEvidence(row)||!financeRefresh&&(!['draft','manager_review'].includes(row.batch_status)||!['draft','manager_review'].includes(row.status)||individualFinanceReserved(row)||d.manager_projects_sent_at||d.projects_basket_approved_at||d.payout_rounding))throw Error(lockedError);
  if(!equal(before,d))throw Error('الخصومات في مسير '+d.month+' تحتاج مزامنة قبل التعديل؛ راجع المسير أولًا');
  if(months.has(d.month))throw Error('يوجد أكثر من راتب مفتوح للشهر '+d.month+'؛ راجع المسير قبل التعديل');
  months.add(d.month);
  const net=(cents(gross)-cents(after.scheduled_deduction))/100;
  // Preserve existing bank allocation where possible; reduce cash first.
  const bank=bankAfterAdvance(oldBank/100,net,Math.max(0,Number(after.scheduled_deduction)-oldDeduction/100));
  const data={...d,...after,net,bank_amount:bank,cash_amount:(cents(net)-cents(bank))/100,method:bank===0&&net>0?'cash':bank<net?'mixed':'bank',payout_rounding:null,
   split_confirmed:false,needs_review:true,review_reason:[d.review_reason,'تعديل خصم معتمد؛ يلزم إعادة المراجعة'].filter(Boolean).join('؛ '),
   manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null};
  if(financeRefresh){
   const refreshed=financeAdvanceReviewRefresh(row,data,context.now);
   if(!refreshed)throw Error(lockedError);
   const {finance_advance_review_refreshed_at,finance_advance_review_previous_net,finance_advance_review_reason,...patch}=refreshed;
   Object.assign(data,patch,{finance_deduction_review_refreshed_at:context.now,finance_deduction_review_previous_net:d.net,finance_deduction_review_reason:context.reason||'تعديل خصم معتمد'});
  }
  changes.push({row,data,financeRefresh});
 }
 return changes;
}
