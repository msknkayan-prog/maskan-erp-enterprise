import {annualDuesYear,takenAnnualLeave} from './annual-leave-finance.mjs';
import {parseLeaveHolidayDates,saudiDate} from './modules.mjs';
import {annualSettlementYears} from './leave-annual-settlement.mjs';
import {entitlementRounding} from './financial-entitlement-rounding.mjs';
import {isEditableLeaveDues,isFinanceReturnedLeaveDues} from './leave-dues-payment.mjs';
const DAY=86400000;
const active=r=>r&&!r.data?._deleted&&!r.data?._archived&&!r.data?.excluded;
const money=n=>Math.round(n*100)/100;
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const separatePayment=r=>r?.status==='paid'||Boolean(r?.data?.paid_at||r?.data?.payment_reference||r?.data?.payment_receipt);
export function annualClaimMonthLines(leave,eligibility,today=saudiDate()){
 const d=leave?.data||{},paid=Number(eligibility?.paid),payable=Number(eligibility?.payable_wage_days??eligibility?.paid);
 if(!takenAnnualLeave(leave,today)||leave.status!=='approved'||eligibility?.payroll_review_required||eligibility?.paid==null||!Number.isInteger(paid)||!Number.isInteger(payable)||payable<=0||paid<payable)return [];
 const through=Math.min(Date.parse(d.end),Date.parse(today),validDate(d.actual_return)&&d.actual_return>=d.start&&d.actual_return<=today&&(d.return_record_id||d.return_status==='completed')?Date.parse(d.actual_return)-DAY:Infinity);
 let excluded=new Set();
 try{if(d.holiday_policy==='exclude')excluded=new Set(parseLeaveHolidayDates(d.holiday_dates,d.start,d.end));}catch{return []}
 const already=new Set(eligibility.payroll_paid_months||[]),months=new Map();let elapsed=0;
 for(let n=Date.parse(d.start);n<=through&&elapsed<paid;n+=DAY){
  const date=new Date(n).toISOString().slice(0,10);if(excluded.has(date))continue;elapsed++;
  const month=date.slice(0,7);if(!already.has(month))months.set(month,(months.get(month)||0)+1);
 }
 const lines=[...months].map(([month,days])=>({month,days:days-Number(eligibility.prepaid_wage_month_days?.[month]||0)})).filter(x=>x.days>0);
 return lines.reduce((n,x)=>n+x.days,0)===payable?lines:[];
}
export function annualClaimSalaryReference(records=[],employeeId,month){
 const rows=records.filter(r=>r.module==='payroll'&&active(r)&&!['cancelled','rejected'].includes(r.status)&&r.data.employee_id===employeeId&&r.data.month===month);
 const values=[...new Set(rows.map(r=>Number(r.data.salary)).filter(n=>Number.isFinite(n)&&n>0))];
 return values.length===1?values[0]:null;
}
export function annualClaimCandidates(records,employee,year='',today=saudiDate()){
 if(!employee?.id||!active(employee))return [];
 const leaves=records.filter(r=>r.module==='leave'&&r.company===employee.company&&r.data?.employee_id===employee.id&&active(r)&&r.status==='approved');
 const dues=records.filter(r=>r.module==='leave_dues'&&active(r)&&r.company===employee.company&&!['rejected','cancelled'].includes(r.status));
 const ledger=Array.isArray(employee.data.leave_payment_ledger)?employee.data.leave_payment_ledger:[];
 return leaves.map(leave=>{
  const related=dues.filter(r=>r.data.leave_id===leave.id&&r.data.source!=='balance_settlement');
  const y=annualDuesYear(employee,leave,related.length===1?related[0]:null);if(!y||year&&y!==year||separatePayment(leave)||ledger.some(x=>x.leave_id===leave.id&&x.source!=='balance_settlement'))return null;
  if(related.length>1||related.some(r=>!isEditableLeaveDues(r)||separatePayment(r)||Number(r.data.other_amount||0)!==0||Number(r.data.deductions||0)!==0))return null;
  const lines=annualClaimMonthLines(leave,leave.leave_dues_eligibility,today);
  if(!lines.length)return null;
  return {leave,year:y,draft:related[0]||null,lines:lines.map(x=>({...x,salary_reference:annualClaimSalaryReference(records,employee.id,x.month)}))};
 }).filter(Boolean).sort((a,b)=>a.leave.data.start.localeCompare(b.leave.data.start));
}
export function annualClaimLineAmount(lines,travel=0){
 if(!Array.isArray(lines)||!lines.length||lines.some(x=>!/^\d{4}-(0[1-9]|1[0-2])$/.test(x.month)||!Number.isInteger(x.days)||x.days<=0||!Number.isFinite(x.salary)||x.salary<=0||x.salary>1e9)||new Set(lines.map(x=>x.month)).size!==lines.length)throw Error('راجع راتب كل شهر وأيامه المؤهلة');
 const fare=Number(travel);if(!Number.isFinite(fare)||fare<0||fare>1e9)throw Error('راجع قيمة التذكرة');
 const wages=money(lines.reduce((s,x)=>s+x.salary/30*x.days,0)),days=lines.reduce((s,x)=>s+x.days,0);
 return {wages,days,salary_basis:money(lines.reduce((s,x)=>s+x.salary*x.days,0)/days),...entitlementRounding(money(wages+fare))};
}
export function validateAnnualClaimDues(details,leave,eligibility,today=saudiDate()){
 if(!details.annual_claim_no)return;
 const expected=annualClaimMonthLines(leave,eligibility,today),lines=details.annual_claim_lines;
 if(!Array.isArray(lines)||expected.length!==lines.length||expected.some((x,i)=>x.month!==lines[i].month||x.days!==lines[i].days))throw Error('تغيرت أيام أجور المطالبة السنوية؛ أعد إعدادها للمراجعة');
 const result=annualClaimLineAmount(lines,details.travel_amount);
 if(result.days!==Number(details.days)||result.net!==Number(details.net)||Number(details.other_amount||0)!==0||Number(details.deductions||0)!==0||JSON.stringify(result.entitlement_rounding)!==JSON.stringify(details.entitlement_rounding??null))throw Error('بيان المطالبة السنوية غير متطابق مع تفصيل الأجور');
}

 // Annual review is restricted to explicit sponsorship. A company label alone is
 // not evidence of the sponsorship flag, and an unused day is not a payable wage.
export const annualSettlementSponsored=employee=>Boolean(employee?.module==='employees'&&active(employee)&&employee.data?.sponsorship==='yes');
export function annualClaimReviewRows(records,employees,today=saudiDate()){
 const result=[],byEmployee=new Map(),byLeave=new Map();
 for(const r of records){if(r.module==='leave'&&r.data?.employee_id){const a=byEmployee.get(r.data.employee_id)||[];a.push(r);byEmployee.set(r.data.employee_id,a);byLeave.set(r.id,r)}}
 for(const employee of employees.filter(annualSettlementSponsored)){
  const leaves=(byEmployee.get(employee.id)||[]).filter(r=>r.company===employee.company&&active(r));
  const candidates=annualClaimCandidates(records,employee,'',today);
  const account=employee.employee_settlement_years||annualSettlementYears(employee.data,leaves,today);
  const dues=records.filter(r=>r.module==='leave_dues'&&r.company===employee.company&&active(r)&&!['cancelled','rejected'].includes(r.status)&&(r.data.employee_id===employee.id||byLeave.get(r.data.leave_id)?.data.employee_id===employee.id));
  const available=new Set(employee.employee_ticket_summary?.available_years||employee.employee_ticket_summary?.year_schedule?.filter(t=>t.status==='available').map(t=>t.date)||[]);
  const anchor=leaves.filter(l=>['approved','historical_consumed'].includes(l.status)&&takenAnnualLeave(l,today)).sort((a,b)=>String(b.data.start).localeCompare(String(a.data.start)))[0]||null;
  const years=new Set([...account.years.filter(y=>y.completed&&(y.remaining>0||available.has(y.date))).map(y=>y.date),...candidates.map(c=>c.year),...dues.filter(d=>d.data.source==='balance_settlement'&&isEditableLeaveDues(d)).map(d=>d.data.settlement_year).filter(Boolean),...leaves.filter(l=>['required','returned','reconciled'].includes(l.annual_wage_reconciliation?.state)).map(l=>l.annual_wage_reconciliation.year)]);
  for(const year of years){
   const balance=account.years.find(y=>y.date===year),items=candidates.filter(c=>c.year===year);
   const related=dues.filter(d=>annualDuesYear(employee,byLeave.get(d.data.leave_id),d)===year);
   const inFinance=related.filter(d=>['finance','approved','finance_approved'].includes(d.status)&&!separatePayment(d));
   const alreadyTicket=related.some(d=>Number(d.data.ticket_count||0)>0||Number(d.data.travel_amount||0)>0);
   const ticketDraft=related.find(d=>d.data.source==='balance_settlement'&&isEditableLeaveDues(d)&&!isFinanceReturnedLeaveDues(d));
   const ticketAnchor=ticketDraft?leaves.find(l=>l.id===ticketDraft.data.leave_id):anchor;
   const ticketAvailable=Boolean(balance?.completed&&!balance.paid&&available.has(year)&&(!alreadyTicket||ticketDraft));
   result.push({employee,year,from:balance?.from||'',remaining:Number(balance?.remaining||0),taken:items.reduce((n,c)=>n+c.lines.reduce((s,l)=>s+l.days,0),0),candidates:items,inFinance,ticketAvailable,ticketAnchor:ticketAvailable?ticketAnchor:null,ticketDraft});
  }
  if(Number(account.unallocated)>0)result.push({employee,year:'',from:'',remaining:Number(account.unallocated),taken:0,candidates:[],inFinance:[],ticketAvailable:false,ticketAnchor:null,unallocated:true});
 }
 return result.sort((a,b)=>String(a.employee.data.name||'').localeCompare(String(b.employee.data.name||''),'ar')||String(a.year).localeCompare(String(b.year)));
}
