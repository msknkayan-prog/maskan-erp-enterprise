import {financeChannelProof} from './finance-payment-channels.mjs';
// Read-only register amounts. The ledger net already includes scheduled deductions.
const cents=value=>Number.isFinite(Number(value))?Math.round(Number(value)*100):0;
const flag=value=>value===true||value===1||value==='true'||value==='1';
export function payrollRegisterAmounts(row,batch){
 const d=row?.data||{};
 const excluded=flag(d.excluded)||flag(d._excluded)||flag(d._deleted)||flag(d._archived);
 const net=excluded?0:cents(d.net);
 const scheduled=excluded?0:cents(d.scheduled_deduction);
 const paid=!excluded&&batch?.status==='paid';
 const confirmed=excluded?0:paid?net:Math.min(net,(financeChannelProof(row,'bank')?.amount_cents||0)+(financeChannelProof(row,'cash')?.amount_cents||0));
 return {excluded,paid,net:net/100,scheduled:scheduled/100,beforeScheduled:(net+scheduled)/100,
  paidAmount:confirmed/100,remaining:(net-confirmed)/100};
}
export function payrollRegisterTotals(rows,batchFor){
 const sum={paidCount:0,paidAmount:0,remaining:0,scheduled:0};
 for(const row of rows){
  const a=payrollRegisterAmounts(row,batchFor(row));
  if(a.excluded)continue;
  sum.paidCount+=a.paid?1:0;
  sum.paidAmount+=cents(a.paidAmount);sum.remaining+=cents(a.remaining);sum.scheduled+=cents(a.scheduled);
 }
 return {...sum,paidAmount:sum.paidAmount/100,remaining:sum.remaining/100,scheduled:sum.scheduled/100};
}
export function payrollRegisterIdentity(row,batch,employee){
 const d=row.data||{},master=employee?.data;
 const live=batch?.status!=='paid'&&master&&employee.in_manager_register!==false;
 return {name:live?master.name||d.employee_name:d.employee_name,
  number:live?master.code||d.employee_number:d.employee_number,
  job:live?master.job||master.job_title||d.job||d.job_title:d.job||d.job_title,
  employmentStatus:live?master.employment_status||master.employee_status||d.employment_status:d.employment_status,
  workingCompany:live?master.working_company||employee.company||d.working_company:d.working_company};
}
export function individualPaymentsFromSource(rows,batchFor,sourceId){
 return rows.filter(row=>row.data?.individual_payment&&row.data?.individual_source_batch_id===sourceId&&
  row.data?.batch_id!==sourceId&&payrollRegisterAmounts(row,batchFor(row)).paid);
}
