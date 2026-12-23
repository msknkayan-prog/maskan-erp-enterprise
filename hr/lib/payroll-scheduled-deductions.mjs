import {advanceCents as cents} from './payroll-advance-schedule.mjs';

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
  const installment=data.installment_amount_revised_at?cents(data.monthly_deduction):settled.total>=cents(data.monthly_deduction)*(Number(data.installments)-1)
   ?total-settled.total:cents(data.monthly_deduction);
  const amount=Math.min(available,total-settled.total,installment);
  if(amount<=0)continue;
  allocations.push({deduction_id:id,amount:amount/100});
  available-=amount;
 }
 return {scheduled_deduction_allocations:allocations,scheduled_deduction:(Math.max(0,cents(availablePay))-available)/100};
}
