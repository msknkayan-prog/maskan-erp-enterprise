import {parseLeaveHolidayDates,saudiDate} from './modules.mjs';
import {annualSettlementYears} from './leave-annual-settlement.mjs';
import {serviceYearWindow} from './service-year.mjs';
import {hasFinanceChannelEvidence} from './finance-payment-channels.mjs';
const DAY=86400000;
const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const active=r=>r&&!r.data?._deleted&&!r.data?._archived&&!r.data?.excluded;
const paidDate=(value,today)=>valid(String(value||'').slice(0,10))&&String(value).slice(0,10)<=today;
const paidEvidence=(r,b,today)=>Boolean(active(r)&&((r.status==='paid'||r.data.paid_at)&&paidDate(r.data.paid_at,today)&&r.data.payment_reference||active(b)&&b.status==='paid'&&paidDate(b.data.paid_at,today)&&b.data.payment_reference&&b.company===r.company&&b.data.month===r.data.month));
export function buildLeavePayrollIndex(records=[]){
 const batches=new Map(records.filter(r=>r.module==='payroll_batches').map(r=>[r.id,r]));
 const byEmployeeMonth=new Map();
 for(const r of records)if(r.module==='payroll'&&active(r)&&r.data.employee_id&&r.data.month){
  const key=r.data.employee_id+'|'+r.data.month,list=byEmployeeMonth.get(key)||[];
  list.push({row:r,batch:batches.get(r.data.batch_id)});byEmployeeMonth.set(key,list);
 }
 return byEmployeeMonth;
}
// Salary payment is separate from the annual day ledger. Only a documented paid
// salary with no leave/absence wage withholding is counted as already paid.
function monthWageState(rows,month,today){
 const paid=rows.filter(({row,batch})=>paidEvidence(row,batch,today));
 if(paid.length!==1)return paid.length>1||rows.some(({row,batch})=>row.status==='paid'||row.data.paid_at||batch?.status==='paid'||hasFinanceChannelEvidence(row))?'review':'unpaid';
 const d=paid[0].row.data;
 const explicitAbsence=d.absence_deduction!==null&&d.absence_deduction!==undefined&&d.absence_deduction!==''&&Number.isFinite(Number(d.absence_deduction));
 const generic=Number(d.deductions||0),scheduled=Number(d.scheduled_deduction||0);
 const scheduledParts=Array.isArray(d.scheduled_deduction_allocations)?d.scheduled_deduction_allocations:[];
 // A generic withholding cannot be attributed to an annual leave merely by its amount.
 const scheduledUncertain=scheduled>0&&(!scheduledParts.length||scheduledParts.some(p=>!p.deduction_type||/leave|absence|غياب|إجاز|اجاز/i.test(String(p.deduction_type))));
 if(!explicitAbsence||!Number.isFinite(Number(d.salary))||Number(d.salary)<=0||!Number.isFinite(Number(d.net))||Number(d.net)<0||Number(d.absence_deduction)!==0||!Number.isFinite(generic)||generic!==0||scheduledUncertain||Number(d.leave_deduction||d.unpaid_leave_deduction||0)>0)return 'review';
 return 'paid';
}
// Count only entitlement days actually taken. Mixed leave's unpaid tail and
// excluded holidays are not paid entitlement days and are never added to wages.
// Financial prepayments are attached to the entitlement-year balance, not to the leave dates.
export function annualPrepaidWageOffsets(leave,eligibleDays,employee,history=[],today=saudiDate()){
 const d=leave?.data||leave||{},start=d.start,id=String(leave?.id||'');
 if(!employee||d.leave_type!=='annual'||!valid(start)||start>today||!Number.isInteger(eligibleDays)||eligibleDays<=0)return new Set();
 const ledger=(employee.leave_payment_ledger||[]).filter(x=>Number(x.balance_financial_days||0)<=0||String(x.at||'').slice(0,10)<=start);
 if(!ledger.some(x=>Number(x.balance_financial_days||0)>0))return new Set();
 const previous=history.filter(r=>r.id!==id&&((r.data?.start||'')<start||(r.data?.start===start&&String(r.id||'')<id)));
 const account=annualSettlementYears({...employee,leave_payment_ledger:ledger},previous,start);
 const index=(serviceYearWindow(employee.hire_date,start)?.year||1)-1,years=account.years;
 const ordered=[years[index],...years.slice(0,index),...years.slice(index+1)].filter(Boolean);
 let offset=0;const result=new Set();
 for(const y of ordered){
  const charge=Math.min(eligibleDays-offset,Math.floor(y.remaining+1e-8)),covered=Math.min(charge,Math.floor(y.financialSettledDays||0));
  for(let i=0;i<covered;i++)result.add(offset+i);
  offset+=charge;if(offset>=eligibleDays)break;
 }
 return result;
}
export function leavePayrollWageCoverage(leave,eligibleDays,index,today=saudiDate(),employee=null,history=[]){
 const d=leave?.data||leave||{},n=Number(eligibleDays);
 const result={paid_via_salary:0,payroll_review_days:0,payroll_paid_months:[],payroll_review_months:[],payable_wage_days:Number.isFinite(n)?Math.max(0,n):null,payroll_review_required:false,prepaid_wage_days:0,prepaid_wage_month_days:{}};
 if(eligibleDays==null||!Number.isInteger(n)||n<=0||(d.leave_type&&d.leave_type!=='annual')||!valid(d.start)||!valid(d.end)||d.start>d.end||!valid(today))return result;
 const last=Math.min(Date.parse(d.end),Date.parse(today),valid(d.actual_return)&&d.actual_return>=d.start&&d.actual_return<=today&&(d.return_status==='completed'||d.return_record_id)?Date.parse(d.actual_return)-DAY:Infinity);
 if(last<Date.parse(d.start))return result;
 let holidays=new Set();
 try{if(d.holiday_policy==='exclude')holidays=new Set(parseLeaveHolidayDates(d.holiday_dates,d.start,d.end));}catch{result.payroll_review_required=true;result.payroll_review_days=n;return result;}
 const prepaid=annualPrepaidWageOffsets(leave,n,employee,history,today),prepaidMonths=new Map(),months=new Map();let count=0;
 for(let t=Date.parse(d.start);t<=last&&count<n;t+=DAY){
  const date=new Date(t).toISOString().slice(0,10);if(holidays.has(date))continue;const isPrepaid=prepaid.has(count);count++;
  const month=date.slice(0,7);months.set(month,(months.get(month)||0)+1);if(isPrepaid)prepaidMonths.set(month,(prepaidMonths.get(month)||0)+1);
 }
 for(const [month,days] of months){
  const state=monthWageState(index.get(d.employee_id+'|'+month)||[],month,today);
  if(state==='paid'){result.paid_via_salary+=days;result.payroll_paid_months.push(month);}
  else {const prepaidDays=prepaidMonths.get(month)||0;if(prepaidDays){result.prepaid_wage_days+=prepaidDays;result.prepaid_wage_month_days[month]=prepaidDays;}if(state==='review'&&days>prepaidDays){result.payroll_review_days+=days-prepaidDays;result.payroll_review_months.push(month);}}
 }
 result.payable_wage_days=Math.max(0,n-result.paid_via_salary-result.prepaid_wage_days);
 result.payroll_review_required=result.payroll_review_days>0;
 return result;
}
export function applyLeavePayrollWageCoverage(eligibility,leave,index,today=saudiDate(),employee=null,history=[]){
 return {...eligibility,...leavePayrollWageCoverage(leave,eligibility?.paid,index,today,employee,history)};
}
