import {scheduledPayrollDeductions} from '../lib/payroll-scheduled-deductions.mjs';
import {advanceCents as cents} from '../lib/payroll-advance-schedule.mjs';

const parse=row=>({...row,data:JSON.parse(row.data)});

export async function scheduledDeductionSnapshot(db,employeeId=''){
 const base="SELECT * FROM records WHERE module='scheduled_deductions' AND status='approved'";
 const requests=(await (employeeId?db.prepare(base+" AND data::jsonb->>'employee_id'=?").bind(employeeId):db.prepare(base)).all()).results.map(parse)
  .filter(r=>!r.data._deleted&&!r.data._archived&&r.data.projects_approval_decision==='approve');
 requests.sort((a,b)=>a.id.localeCompare(b.id));
 const paid=new Map();
 if(requests.length){
  const paidBase="SELECT p.data FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id' AND b.module='payroll_batches' AND b.status='paid' WHERE p.module='payroll' AND jsonb_typeof(p.data::jsonb->'scheduled_deduction_allocations')='array'";
  const rows=(await (employeeId?db.prepare(paidBase+" AND p.data::jsonb->>'employee_id'=?").bind(employeeId):db.prepare(paidBase)).all()).results;
  for(const row of rows.map(parse)){
   if(row.data.excluded)continue;
   for(const item of row.data.scheduled_deduction_allocations){
    const previous=paid.get(item.deduction_id)||{total:0,latest:'',count:0};
    paid.set(item.deduction_id,{total:previous.total+cents(item.amount),count:previous.count+1,latest:previous.latest>row.data.month?previous.latest:row.data.month});
   }
  }
 }
 return {requests,paid};
}

export function scheduledDeductionCalculator(snapshot,newlyApproved=[]){
 const requests=[...snapshot.requests,...newlyApproved].sort((a,b)=>a.id.localeCompare(b.id)),paid=snapshot.paid;
 // Recover approved installments from total eligible net wages. The payout calculation
 // uses cash first and reduces the bank only for the uncovered approved installment.
 return (employee,month,net)=>scheduledPayrollDeductions(requests,paid,employee,month,Math.max(0,cents(net))/100);
}

export async function scheduledDeductionContext(db,newlyApproved=[],employeeId=''){return scheduledDeductionCalculator(await scheduledDeductionSnapshot(db,employeeId),newlyApproved);}
