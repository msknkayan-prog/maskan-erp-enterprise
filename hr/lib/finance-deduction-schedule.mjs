import {advanceCents as cents,calculatePayrollAdvances,loanFirstMonth,advancePayrollEmployeeId,advanceCostAllocation} from './payroll-advance-schedule.mjs';
import {scheduledPayrollDeductions,scheduledDeductionBalance} from './payroll-scheduled-deductions.mjs';

const usable=(row,employee,companyAllowed)=>row&&companyAllowed(row.company)&&!row.data?._deleted&&!row.data?._archived&&row.data?.employee_id===employee;
// Only offer the actual allocated, approved plan records in the exact authorized payroll.
export function financeSchedulePlans(row,loans,scheduled,companyAllowed){
 const d=row.data,plans=[];
 for(const part of d.advance_allocations||[]){
  const loan=loans.loans.find(l=>l.id===part.advance_id);
  if(!loan||!companyAllowed(loan.company)||loan.data._deleted||loan.data._archived||loan.status!=='paid'||!loan.data.paid_at||loan.data.schedule_mode==='manual'||advancePayrollEmployeeId(loan,d.month)!==d.employee_id)continue;
  const balance=cents(loan.data.amount)-(loans.sums.get(loan.id)||0);
  if(balance<=0||cents(part.amount)<=0)continue;
  // Consolidated plans are governed by a separate fixed total; changing an individual component would be misleading.
  if(d.employee_id==='emp-40150'&&['d315c2e3-c389-49d6-bfa2-9d3abf6e0fd8','654cd363-d2e2-4450-b90c-9ca886a72508','1b30d230-a2be-4cec-9bdf-889ce0bd99ff'].includes(loan.id))continue;
  plans.push({id:loan.id,kind:'advance',revision:loan.revision,document:loan.data.document_no||loan.code||'',first_month:loanFirstMonth(loan),amount:cents(loan.data.amount),balance,monthly:cents(loan.data.monthly_deduction||loan.data.installment_amount||part.amount),current:cents(part.amount)});
 }
 for(const part of d.scheduled_deduction_allocations||[]){
  const req=scheduled.requests.find(r=>r.id===part.deduction_id);
  if(!usable(req,d.employee_id,companyAllowed)||req.status!=='approved'||req.data.projects_approval_decision!=='approve')continue;
  const balance=cents(req.data.amount)-(scheduled.paid.get(req.id)?.total||0);
  if(balance<=0||cents(part.amount)<=0)continue;
  plans.push({id:req.id,kind:'scheduled',revision:req.revision,document:req.data.document_no||req.code||'',first_month:req.data.first_month,amount:cents(req.data.amount),balance,monthly:cents(req.data.monthly_deduction||part.amount),current:cents(part.amount)});
 }
 return plans;
}

// Finance read-only review: the loan ledger is authoritative for prior repayments.
// A payroll allocation is only a planned deduction until the salary is actually paid.
export function financeAdvanceReviewDetails(row,context,companyAllowed){
 const d=row.data||{},employee=d.employee_id;
 const allocations=new Map(),seen=new Set(),details=[];
 const money=value=>{const n=Number(value);return value!=null&&value!==''&&Number.isFinite(n)&&n>=0&&Number.isSafeInteger(Math.round(n*100))?Math.round(n*100):null;};
 const expected=money(d.advance_deduction??0);
 let complete=expected!==null&&Boolean(employee);
 const totals={original_cents:0,repaid_cents:0,balance_cents:0,open_count:0,total_count:0,current_cents:0};
 if(!Array.isArray(d.advance_allocations??[]))complete=false;
 for(const part of Array.isArray(d.advance_allocations)?d.advance_allocations:[]){
  const id=part?.advance_id,current=money(part?.amount);
  if(typeof id!=='string'||!id||current===null||current<=0||allocations.has(id)){complete=false;continue;}
  allocations.set(id,current);
 }
 for(const loan of context.loans||[]){
  const l=loan.data||{};
  if(!employee||!companyAllowed(loan.company)||loan.status!=='paid'||!l.paid_at||l._deleted||l._archived||advancePayrollEmployeeId(loan,d.month)!==employee)continue;
  if(seen.has(loan.id)){complete=false;continue;}seen.add(loan.id);
  const original=money(l.amount),paid=context.sums.get(loan.id)??0,current=allocations.get(loan.id)??0;
  if(original===null||!Number.isSafeInteger(paid)||paid<0||paid>original){complete=false;continue;}
  const balance=original-paid;
  totals.original_cents+=original;totals.repaid_cents+=paid;totals.balance_cents+=balance;totals.total_count++;if(balance>0)totals.open_count++;totals.current_cents+=current;
  if(!balance&&!current)continue;
  if(current>balance)complete=false;
  const first=loanFirstMonth(loan),manual=l.schedule_mode==='manual';
  const state=current>0?'applied':Array.isArray(l.deferred_months)&&l.deferred_months.includes(d.month)?'deferred':first&&first>d.month?'future':manual?'manual':'not_applied';
  const end=current<=balance?balance-current:null;
  const cost=advanceCostAllocation(loan);
  details.push({id:loan.id,...(companyAllowed(cost.company)?{cost_company:cost.company,cost_project_code:cost.project_code,cost_project_name:cost.project_name}:{}),document:l.document_no||loan.code||'',date:String(l.date||l.paid_at).slice(0,10),first_month:first,original_cents:original,repaid_cents:paid,balance_cents:balance,current_cents:current,projected_balance_cents:end,state});
 }
 const allocated=details.reduce((sum,p)=>sum+p.current_cents,0);
 if(allocated!==expected)complete=false;
 details.sort((a,b)=>b.current_cents-a.current_cents||a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id)));
 return {details,totals,expected_cents:expected,allocated_cents:allocated,complete};
}

// Read-only scheduled deduction ledger, using the same paid-allocation snapshot as the scheduler.
export function financeScheduledReviewDetails(row,context,companyAllowed){
 const d=row.data||{},employee=d.employee_id,allocations=new Map(),seen=new Set(),details=[];
 const money=value=>{const n=Number(value);return value!=null&&value!==''&&typeof value!=='boolean'&&Number.isFinite(n)&&n>=0&&Number.isSafeInteger(Math.round(n*100))?Math.round(n*100):null;};
 const expected=money(d.scheduled_deduction??0);
 let complete=expected!==null&&Boolean(employee)&&Array.isArray(d.scheduled_deduction_allocations??[]);
 for(const part of Array.isArray(d.scheduled_deduction_allocations)?d.scheduled_deduction_allocations:[]){
  const id=part?.deduction_id,current=money(part?.amount);
  if(typeof id!=='string'||!id||current===null||current<=0||allocations.has(id)){complete=false;continue;}
  allocations.set(id,current);
 }
 for(const req of context.requests||[]){
  const r=req.data||{};
  if(!employee||!usable(req,employee,companyAllowed)||req.status!=='approved'||r.projects_approval_decision!=='approve')continue;
  if(seen.has(req.id)){complete=false;continue;}seen.add(req.id);
  const paid=context.paid.get(req.id)?.total??0,current=allocations.get(req.id)??0,settlement=scheduledDeductionBalance(r,paid);
  if(!settlement){complete=false;continue;}
  const {total_cents:original,balance_cents:balance,refund_due_cents:refundDue}=settlement;
  if(!balance&&!current&&!refundDue)continue;
  if(current>balance)complete=false;
  const first=String(r.first_month||'');
  const state=refundDue>0?'refund_due':current>0?'applied':Array.isArray(r.deferred_months)&&r.deferred_months.includes(d.month)?'deferred':first&&first>d.month?'future':'not_applied';
  details.push({id:req.id,deduction_type:r.deduction_type||'unclassified',document:r.document_no||req.code||'',date:String(r.date||r.projects_approval_at||'').slice(0,10),notes:String(r.notes||'').slice(0,1000),first_month:first,original_cents:original,repaid_cents:paid,balance_cents:balance,refund_due_cents:refundDue,current_cents:current,projected_balance_cents:current<=balance?balance-current:null,state});
 }
 const allocated=details.reduce((sum,r)=>sum+r.current_cents,0);
 if(allocated!==expected)complete=false;
 details.sort((a,b)=>b.current_cents-a.current_cents||a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id)));
 return {details,expected_cents:expected,allocated_cents:allocated,complete};
}

export function financeNewPlanData(record,plan,nextCents,actor,now){
 if(record.id!==plan.id||record.revision!==plan.revision||!Number.isSafeInteger(nextCents)||nextCents<=0||nextCents>plan.balance||nextCents===plan.monthly)throw Error('القسط الجديد غير صالح أو لم يتغير، أو يتجاوز الرصيد المتبقي');
 const count=Math.ceil(plan.balance/nextCents);
 if(count>120)throw Error('عدد الأقساط المتبقية يتجاوز 120 قسطًا');
 return {...record.data,monthly_deduction:nextCents/100,installment_amount:nextCents/100,remaining_installments:count,final_installment:(plan.balance-nextCents*(count-1))/100,...(plan.amount===plan.balance?{installments:count}:{}),installment_amount_revised_at:now,installment_amount_revised_by:actor};
}
export function financeScheduleRecalculation(row,loans,scheduled,plan,record,nextData){
 const d=row.data;
 const newLoans={...loans,loans:loans.loans.map(l=>plan.kind==='advance'&&l.id===record.id?{...l,data:nextData}:l)};
 const newRequests=scheduled.requests.map(r=>plan.kind==='scheduled'&&r.id===record.id?{...r,data:nextData}:r);
 const cap=cents(d.salary)+cents(d.bonus)+cents(d.extra_allowance)+cents(d.overtime)-cents(d.absence_deduction)-cents(d.deductions);
 if(cap<=0)throw Error('لا توجد مستحقات كافية للخصم');
 const advances=calculatePayrollAdvances(newLoans,d.employee_id,d.month,cap,d.unscheduled_advance_deduction);
 const advance=advances.reduce((n,a)=>n+cents(a.amount),0);
 const approved=scheduledPayrollDeductions(newRequests,scheduled.paid,d.employee_id,d.month,(cap-advance)/100);
 const newParts=plan.kind==='advance'?advances:approved.scheduled_deduction_allocations;
 const key=plan.kind==='advance'?'advance_id':'deduction_id';
 const applied=newParts.find(p=>p[key]===plan.id);
 if(!applied||cents(applied.amount)!==cents(nextData.monthly_deduction))throw Error('القسط الجديد لا يتسع في مسير هذا الشهر؛ راجع مبلغ القسط');
 const net=cap-advance-cents(approved.scheduled_deduction);
 if(net<=0)throw Error('يجب أن يبقى صافي الراتب موجبًا؛ راجع قيمة القسط');
 // Preserve the current channel allocation where possible: reductions consume cash before bank.
 const oldBank=d.payout_rounding?.bank_before??d.bank_amount;
 const bank=Math.min(net,cents(oldBank));
 return {...d,...approved,advance_deduction:advance/100,advance_allocations:advances,net:net/100,bank_amount:bank/100,cash_amount:(net-bank)/100,method:bank===0?'cash':bank===net?'bank':'mixed',payout_rounding:null};
}

// One-off deduction for this payroll only. Replace the prior finance-entered amount
// rather than accumulating it on repeated saves; preserve all original wage items.
export function financeAdditionalDeduction(row,netCents,nextCents){
 const d=row.data||{},previous=cents(d.finance_additional_deduction),other=cents(d.deductions);
 if(!Number.isSafeInteger(nextCents)||nextCents<0||nextCents===previous||previous<0||previous>other||!Number.isSafeInteger(netCents)||netCents<=0)
  throw Error('الخصم الإضافي غير صالح أو لم يتغير');
 const net=netCents+previous-nextCents;
 if(net<=0||Math.round(net/100)<=0)throw Error('يجب أن يبقى صافي الراتب بعد الخصم موجبًا');
 const bank=Math.min(net,cents(d.payout_rounding?.bank_before??d.bank_amount));
 return {...d,deductions:(other-previous+nextCents)/100,finance_additional_deduction:nextCents/100,net:net/100,bank_amount:bank/100,cash_amount:(net-bank)/100,method:bank===0?'cash':bank===net?'bank':'mixed',payout_rounding:null};
}
