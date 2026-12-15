import {payrollMonthDays,salaryAbsenceDeduction} from './payroll-attendance.mjs';

const open=r=>r?.data&&['draft','manager_review'].includes(r.status)&&
 !r.data._deleted&&!r.data._archived&&!r.data.paid_at&&!r.data.approved_at&&
 !r.data.projects_approved_at&&!r.data.finance_approved_at;
const cents=v=>Math.round((Number(v)+Number.EPSILON)*100);

// No new attendance, suspension decisions, loan allocations, or changes to reviewed rows.
// The client only detects work. The server derives every patch from a fresh, locked row.
export function calendarPatch(row,batch){
 if(row?.module!=='payroll'||batch?.module!=='payroll_batches'||!open(row)||!open(batch))return null;
 const d=row.data,month=batch.data.month;
 if(!batch.id||d.batch_id!==batch.id||row.company!==batch.company||month!==d.month||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return null;
 if(d.excluded||d.split_confirmed||d.reviewed_at||d.reviewed_by||d.manager_reviewed||
    d.manager_reviewed_at||d.manager_reviewed_by||d.individual_finance_sent_at||
    d.individual_finance_revision||Number(d.suspension_pending_days||0)>0)return null;
 const days=payrollMonthDays(month),absent=Number(d.absence_days??0);
 if(!Number.isFinite(absent)||absent<0||absent>days)return null;
 const sum=k=>cents(d[k]??0);
 const fields=['basic','housing','transport','overtime','bonus','extra_allowance','advance_deduction',
   'scheduled_deduction','deductions','absence_deduction','bank_amount','cash_amount','net'];
 if(['basic','net','bank_amount','cash_amount'].some(k=>d[k]==null||d[k]==='')||
    fields.some(k=>!Number.isSafeInteger(sum(k))||sum(k)<0))return null;
 const wage=sum('basic')+sum('housing')+sum('transport');
 if(d.salary!=null&&sum('salary')!==wage)return null;
 const deduction=cents(salaryAbsenceDeduction(wage/100,absent,month));
 const subtotal=wage+sum('overtime')+sum('bonus')+sum('extra_allowance')-
   sum('advance_deduction')-sum('deductions')-sum('scheduled_deduction');
 const net=subtotal-deduction,bank=sum('bank_amount'),patch={};
 if(!Number.isSafeInteger(net)||net<bank)return null;
 const payable=days-absent;
 if(d.return_payable_days==null||Number(d.return_payable_days)!==payable)patch.return_payable_days=payable;
 if(deduction!==sum('absence_deduction')||net!==sum('net')||net!==bank+sum('cash_amount')){
  // Only amounts explained by the current or legacy calendar calculation may change.
  const legacy=Math.round(wage*Math.min(30,absent)/30);
  const valid=[net,subtotal-sum('absence_deduction'),subtotal-legacy];
  if(!valid.includes(sum('net'))||!valid.includes(sum('cash_amount')+bank))return null;
  patch.absence_deduction=deduction/100;
  patch.net=net/100;
  patch.cash_amount=(net-bank)/100;
  patch.method=bank===0&&net>0?'cash':bank<net?'mixed':'bank';
 }
 return Object.keys(patch).length?patch:null;
}

export function calendarBatches(rows){
 const batches=new Map(rows.filter(r=>r.module==='payroll_batches'&&open(r)).map(b=>[b.id,b]));
 const pending=new Map();
 for(const row of rows){
  if(row.module!=='payroll')continue;
  const b=batches.get(row.data?.batch_id);
  if(b&&!pending.has(b.id)&&calendarPatch(row,b))pending.set(b.id,b);
 }
 return [...pending.values()];
}
