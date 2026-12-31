import {serviceYearWindow} from './service-year.mjs';
import {leaveBalanceCharge,saudiDate} from './modules.mjs';
import {annualSettlementYears} from './leave-annual-settlement.mjs';
const round=n=>Math.round(n*100)/100;
const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const eligible=r=>['approved','historical_consumed','paid'].includes(r?.status)&&!r.data?._deleted&&!r.data?._archived&&(!r.data?.leave_type||r.data.leave_type==='annual')&&valid(r.data?.start)&&valid(r.data?.end)&&r.data.start<=r.data.end;
const recorded=r=>valid(r.data?.actual_return)&&(r.data.return_record_id||r.data.return_status==='completed');
const daysTaken=(r,today)=>{const d=r.data;const end=recorded(r)?Math.min(Date.parse(d.end)+86400000,Date.parse(d.actual_return)):Date.parse(d.end)+86400000;return Math.max(0,Math.min(end,Date.parse(today)+86400000)-Date.parse(d.start))/86400000;};
// Reconciliation is documentary only: it never changes balances, payroll or payment ledgers.
// Match the existing annual-account attribution (entitlement year at the leave start).
export function annualWageReviews(employee={},history=[],today=saudiDate(),annual=annualSettlementYears(employee,history,today)){
 const groups=new Map(),result=new Map();
 for(const r of history.filter(eligible)){
  const n=serviceYearWindow(employee.hire_date,r.data.start)?.year,year=annual.years.find(y=>y.year===n);
  if(!year?.completed)continue;
  if(!groups.has(year.date))groups.set(year.date,{year,leaves:[]});
  groups.get(year.date).leaves.push(r);
 }
 for(const {year,leaves} of groups.values()){
  leaves.sort((a,b)=>a.data.start.localeCompare(b.data.start)||a.data.end.localeCompare(b.data.end)||String(a.id).localeCompare(String(b.id)));
  const last=leaves.at(-1);
  // A future approved leave in the same entitlement year prevents premature closure.
  if(last.data.start>today||last.data.end>=today&&!recorded(last))continue;
  const items=leaves.map(r=>({id:r.id,start:r.data.start,end:r.data.end,actual_return:recorded(r)?r.data.actual_return:'',taken_paid_days:round(Math.min(daysTaken(r,today),r.data.leave_payment==='unpaid'?0:leaveBalanceCharge(r.data,employee.leave_restart_date||''))),salary_basis:r.data.leave_salary_basis??null}));
  const total=round(items.reduce((s,x)=>s+x.taken_paid_days,0));
  const signature=JSON.stringify({year:year.date,earned:year.earned,remaining:year.remaining,items});
  const saved=last.data.annual_wage_review||{};
  const matches=saved.signature===signature;
  const state=matches&&saved.finance_at&&saved.finalized_at?'closed':matches&&saved.finance_at?'reconciled':matches&&saved.submitted_at&&!saved.returned_at?'finance':matches&&saved.returned_at?'returned':'required';
  result.set(last.id,{required:true,year:year.date,from:year.from,earned:year.earned,remaining:year.remaining,paid_days:total,leave_count:items.length,actual_recorded:Boolean(recorded(last)),state,signature});
 }
 return result;
}
export function annualWageReviewProjection(review){
 if(!review)return null;
 const {signature,...safe}=review;return safe;
}
