import {advanceCents as cents} from './payroll-advance-schedule.mjs';

// A downward amendment of an already collected deduction does not rewrite
// paid payroll. Its excess is a separate, documented amount due for settlement.
const validTotal=value=>value!=null&&value!==''&&typeof value!=='boolean'&&Number.isFinite(Number(value))&&Number(value)>=0&&Number.isSafeInteger(Math.round(Number(value)*100))?Math.round(Number(value)*100):null;
export function scheduledDeductionBalance(data,paid=0){
 const total=validTotal(data?.amount);
 if(total===null||!Number.isSafeInteger(paid)||paid<0)return null;
 const refund=Math.max(0,paid-total),credit=data?.deduction_overcollection;
 if(refund>0&&(!credit||credit.status!=='pending_finance_settlement'||credit.paid_cents!==paid||credit.corrected_total_cents!==total||credit.refund_due_cents!==refund))return null;
 return {total_cents:total,paid_cents:paid,balance_cents:Math.max(0,total-paid),refund_due_cents:refund};
}

export function scheduledPayrollDeductions(requests, paid, employeeId, month, availablePay) {
 const allocations=[];
 let available=Math.max(0,cents(availablePay));
 for(const {id,data} of requests){
  if(available===0)break;
  const approvalMonth=String(data.projects_approval_at||'').slice(0,7);
  if(data.employee_id!==employeeId||!approvalMonth||approvalMonth>month||data.first_month>month)continue;
  const total=cents(data.amount);
  const settled=paid.get(id)||{total:0,latest:''};
  if(settled.latest>=month)continue;
  const revised=data.amendment_schedule?.at===data.installment_amount_revised_at?data.amendment_schedule:null;
  const lastRevised=revised&&Number.isSafeInteger(revised.paid_baseline_cents)&&Number.isInteger(revised.count)&&revised.count>0&&settled.total>=revised.paid_baseline_cents+cents(data.monthly_deduction)*(revised.count-1);
  const installment=lastRevised?total-settled.total:data.installment_amount_revised_at?cents(data.monthly_deduction):settled.total>=cents(data.monthly_deduction)*(Number(data.installments)-1)
   ?total-settled.total:cents(data.monthly_deduction);
  const amount=Math.min(available,total-settled.total,installment);
  if(amount<=0)continue;
  allocations.push({deduction_id:id,amount:amount/100});
  available-=amount;
 }
 return {scheduled_deduction_allocations:allocations,scheduled_deduction:(Math.max(0,cents(availablePay))-available)/100};
}
