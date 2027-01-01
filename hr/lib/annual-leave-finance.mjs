import {serviceYearWindow} from './service-year.mjs';
import {leaveBalanceCharge,saudiDate} from './modules.mjs';
import {isEditableLeaveDues,isFinanceReturnedLeaveDues} from './leave-dues-payment.mjs';
const active=r=>r&&!r.data?._deleted&&!r.data?._archived;
const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const round=n=>Math.round(n*100)/100;
export const annualDuesYear=(employee,leave,due)=>{
 if(due?.data?.source==='balance_settlement')return valid(due.data.settlement_year)?due.data.settlement_year:'';
 // Preserve the service-year identifiers on already issued financial documents.
 const saved=due?.data?.annual_payment_entitlement_year||due?.data?.annual_claim_year;
 if(valid(saved))return saved;
 return serviceYearWindow(employee?.data?.hire_date,leave?.data?.start)?.date||'';
};
export const takenAnnualLeave=(leave,today=saudiDate())=>Boolean(active(leave)&&['approved','historical_consumed'].includes(leave.status)&&(!leave.data.leave_type||leave.data.leave_type==='annual')&&valid(leave.data.start)&&valid(leave.data.end)&&leave.data.start<=leave.data.end&&leave.data.start<=today&&(leave.data.end<today||valid(leave.data.actual_return)&&leave.data.actual_return<=today&&leave.data.actual_return>=leave.data.start&&(leave.data.return_record_id||leave.data.return_status==='completed')));
const actualCalendarDays=(leave,today)=>{const d=leave.data,end=valid(d.actual_return)&&d.actual_return>=d.start&&d.actual_return<=today&&(d.return_record_id||d.return_status==='completed')?Math.min(Date.parse(d.end)+86400000,Date.parse(d.actual_return)):Date.parse(d.end)+86400000;return Math.max(0,(end-Date.parse(d.start))/86400000);};
export const annualDuesBatchEligible=(employee,leave,due,today=saudiDate())=>Boolean(active(due)&&active(employee)&&active(leave)&&due.company===employee.company&&leave.company===employee.company&&leave.data.employee_id===employee.id&&(!due.data.employee_id||due.data.employee_id===employee.id)&&due.data.leave_id===leave.id&&annualDuesYear(employee,leave,due)&&(due.data.source==='balance_settlement'?Number(due.data.days)===0&&['approved','historical_consumed'].includes(leave.status):leave.status==='approved'&&takenAnnualLeave(leave,today)&&!leave.leave_dues_eligibility?.payroll_review_required&&(leave.leave_dues_eligibility?.payable_wage_days==null||Number(due.data.days)===leave.leave_dues_eligibility.payable_wage_days)&&Number.isFinite(Number(due.data.days))&&Number(due.data.days)>=0&&Number(due.data.days)<=actualCalendarDays(leave,today))&&['finance','approved','finance_approved'].includes(due.status)&&!due.data.awaiting_leave_approval&&!due.data.paid_at&&!due.data.payment_reference&&!due.data.payment_receipt&&Number.isFinite(Number(due.data.net))&&Number(due.data.net)>=0);
const evidence=r=>r?.status==='paid'||Boolean(r?.data?.paid_at||r?.data?.payment_reference||r?.data?.payment_receipt);
export function annualDuesFinanceGroups(records=[],today=saudiDate()){
 const employees=new Map(records.filter(r=>r.module==='employees'&&active(r)).map(r=>[r.id,r]));
 const leaves=new Map(records.filter(r=>r.module==='leave'&&active(r)).map(r=>[r.id,r]));
 const dues=records.filter(r=>r.module==='leave_dues'&&active(r)&&!['cancelled','rejected'].includes(r.status));
 const byLeave=new Map();
 for(const d of dues){const list=byLeave.get(d.data.leave_id)||[];list.push(d);byLeave.set(d.data.leave_id,list);}
 const groups=new Map();
 function yearFor(emp,year){
  const key=JSON.stringify([emp.company,emp.id]);if(!groups.has(key))groups.set(key,{key,employee:emp,years:new Map()});
  const g=groups.get(key);if(!g.years.has(year)){
   const account=emp.employee_settlement_years?.years?.find(y=>y.date===year);
   const ticket=emp.employee_ticket_summary?.year_schedule?.find(y=>y.date===year);
   g.years.set(year,{year,from:account?.from||'',earned:account?.earned??null,unused:account?.remaining??null,ticketStatus:ticket?.status||'',items:[],paidDays:0,salaryPaidDays:0,reviewDays:0,unverifiedDays:0,takenDays:0});
  }
  return g.years.get(year);
 }
 for(const l of leaves.values()){
  const emp=employees.get(l.data.employee_id);if(!emp||emp.company!==l.company||!takenAnnualLeave(l,today))continue;
  const ordinary=(byLeave.get(l.id)||[]).filter(d=>d.data.source!=='balance_settlement');
  const year=annualDuesYear(emp,l,ordinary.length===1?ordinary[0]:null);if(!year)continue;
  const account=yearFor(emp,year);
  const ledger=(emp.data.leave_payment_ledger||[]).find(x=>x.leave_id===l.id&&x.source!=='balance_settlement');
  const prior=ordinary.find(evidence);
  const taken=round(Math.min(Math.max(0,Number(l.data.days)||0),l.data.leave_payment==='unpaid'?0:leaveBalanceCharge(l.data,emp.data.leave_restart_date||'')));
  if(ledger||prior||evidence(l)){
   const paid=round(Math.min(taken,Math.max(0,Number(prior?.data.days??ledger?.days??taken)||0)));
   account.paidDays=round(account.paidDays+paid);account.takenDays=round(account.takenDays+paid);continue;
  }
  const viaSalary=Math.min(taken,Math.max(0,Number(l.leave_dues_eligibility?.paid_via_salary)||0));
  account.salaryPaidDays=round(account.salaryPaidDays+viaSalary);account.paidDays=round(account.paidDays+viaSalary);account.takenDays=round(account.takenDays+viaSalary);
  if(ordinary.length===1&&annualDuesBatchEligible(emp,l,ordinary[0],today)){
   const d=ordinary[0],days=Math.max(0,Number(d.data.days)||0);
   account.items.push({kind:'due',leave:l,due:d,days});
   account.reviewDays=round(account.reviewDays+days);account.takenDays=round(account.takenDays+days);
  }
  // No documented unpaid statement: do not list historical or unprepared records as debt.
 }
 for(const d of dues.filter(r=>r.data.source==='balance_settlement')){
  const l=leaves.get(d.data.leave_id),emp=employees.get(d.data.employee_id||l?.data?.employee_id);if(!emp||!l||emp.company!==d.company)continue;
  const year=annualDuesYear(emp,l,d);if(!year)continue;
  const account=yearFor(emp,year);
  if(!evidence(d)&&annualDuesBatchEligible(emp,l,d,today))account.items.push({kind:'due',leave:l,due:d,days:0,ticketOnly:true});
 }
 return [...groups.values()].map(g=>({...g,years:[...g.years.values()].filter(y=>y.items.length).sort((a,b)=>a.year.localeCompare(b.year)).map(y=>({...y,items:y.items.sort((a,b)=>String(a.leave.data.start).localeCompare(String(b.leave.data.start))),dueRows:y.items.filter(i=>i.kind==='due').map(i=>i.due),ticketValue:round(y.items.filter(i=>i.kind==='due').reduce((s,i)=>s+(Number(i.due.data.travel_amount)||0),0)),net:round(y.items.filter(i=>i.kind==='due').reduce((s,i)=>s+(Number(i.due.data.net)||0),0))}))})).filter(g=>g.years.length);
}

// Valuation only: unused leave remains a balance, never a payment instruction.
export function leaveBalanceValuation(remaining,salary,requested=remaining){
 const number=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))?Number(v):null;
 const r=number(remaining),s=number(salary),d=number(requested);
 if(r===null||r<0||s===null||s<=0||s>1e9)return null;
 const balance=round(r),selected=d===null?0:round(Math.max(0,Math.min(balance,d)));
 return {balance,selected,fullValue:round(balance*s/30),selectedValue:round(selected*s/30),unselected:round(balance-selected)};
}
export function selectedAnnualDues(dueRows=[],ids=[]){
 const wanted=new Set(ids),seen=new Set();
 const selected=dueRows.filter(d=>wanted.has(d.id)&&!seen.has(d.id)&&seen.add(d.id)&&['finance','approved','finance_approved'].includes(d.status));
 return {selected,waiting:selected.filter(d=>['finance','approved'].includes(d.status)),ready:selected.filter(d=>d.status==='finance_approved'),days:round(selected.reduce((n,d)=>n+Number(d.data.days||0),0)),total:round(selected.reduce((n,d)=>n+Math.round(Number(d.data.net||0)*100),0)/100)};
}

// Display unused balance separately from confirmed, already prepared wage statements.
export function annualYearClaimPlan(records=[],employee,year,today=saudiDate()){
 const years=employee?.employee_settlement_years?.years||[],account=years.find(y=>y.date===year)||null;
 const blank={years,account,anchor:null,ticketAvailable:false,ticketReason:'',wages:[],referenceSalary:null,settlements:[],returnedSettlement:null,ticketDraft:null};
 if(!active(employee)||!account)return blank;
 const leaves=records.filter(r=>r.module==='leave'&&active(r)&&r.company===employee.company&&r.data.employee_id===employee.id);
 const linked=new Map(leaves.map(r=>[r.id,r]));
 const dues=records.filter(r=>r.module==='leave_dues'&&active(r)&&r.company===employee.company&&(r.data.employee_id===employee.id||linked.has(r.data.leave_id)));
 const yearly=dues.filter(r=>r.data.source==='balance_settlement'&&r.data.settlement_year===year&&!['rejected','cancelled'].includes(r.status)),forwarded=yearly.some(r=>['finance','approved','finance_approved','paid'].includes(r.status)||evidence(r)||r.data.dues_approval?.finance_notified_at),conflicting=yearly.length>1,draft=!conflicting&&!forwarded?yearly.find(isEditableLeaveDues):null,returnedSettlement=draft&&isFinanceReturnedLeaveDues(draft)?draft:null;
 const approved=leaves.filter(r=>['approved','historical_consumed'].includes(r.status)).sort((a,b)=>String(b.data.start||'').localeCompare(String(a.data.start||''))||String(a.id).localeCompare(String(b.id)));
 const anchor=draft?approved.find(r=>r.id===draft.data.leave_id):approved.find(r=>annualDuesYear(employee,r,null)===year)||approved[0];
 const tickets=employee.employee_ticket_summary||{},pending=leaves.some(r=>['draft','returned','project_manager','projects_director','hr','finance'].includes(r.status));
 const ticketAvailable=Boolean(account.completed&&!account.paid&&!forwarded&&!conflicting&&!returnedSettlement&&anchor&&!pending&&(tickets.available_years?.includes(year)||draft));
 const ticketReason=conflicting?'توجد عدة تسويات قائمة للسنة؛ يلزم مراجعتها قبل أي إحالة':returnedSettlement?'توجد تسوية معادة من المالية؛ راجع البيان نفسه ولا تنشئ مطالبة أخرى':forwarded||account.paid?'سبق تسجيل أو إحالة تذكرة السنة':!account.completed?'سنة الخدمة لم تكتمل':pending?'اعتمد أو أغلق طلبات الإجازة قيد الإجراء أولًا':!anchor?'لا يوجد طلب إجازة معتمد أو تاريخي مرتبط بالموظف لإسناد المطالبة':!ticketAvailable?'التذكرة مستخدمة أو محجوزة أو غير متاحة':'';
 const ledger=Array.isArray(employee.data.leave_payment_ledger)?employee.data.leave_payment_ledger:[],wages=[];
 for(const leave of approved){
  if(leave.status!=='approved'||annualDuesYear(employee,leave,null)!==year||evidence(leave)||ledger.some(x=>x.leave_id===leave.id&&x.source!=='balance_settlement'))continue;
  const related=dues.filter(d=>d.data.leave_id===leave.id&&d.data.source!=='balance_settlement');if(related.length!==1)continue;
  const due=related[0],d=due.data,e=leave.leave_dues_eligibility;
  if(!(isEditableLeaveDues(due)||due.status==='projects_director')||!e||e.payroll_review_required||!(Number(e.payable_wage_days)>0)||Number(d.days)!==Number(e.payable_wage_days)||Number(d.ticket_count||0)!==0||Number(d.travel_amount||0)!==0||Number(d.other_amount||0)!==0||!(Number(d.net)>0)||!annualDuesBatchEligible(employee,leave,{...due,status:'finance'},today))continue;
  wages.push({leave,due,days:Number(d.days),net:Number(d.net)});
 }
 const historicalSalaries=[...new Set(approved.filter(r=>annualDuesYear(employee,r,null)===year).map(r=>Number(r.data.leave_salary_basis??r.data.employee_snapshot?.salary)).filter(n=>Number.isFinite(n)&&n>0))];
 return {years,account,anchor:anchor||null,ticketAvailable,ticketReason,wages,settlements:yearly,returnedSettlement,ticketDraft:draft&&!returnedSettlement?draft:null,referenceSalary:historicalSalaries.length===1?historicalSalaries[0]:!account.completed&&Number(employee.data.salary)>0?Number(employee.data.salary):null};
}
