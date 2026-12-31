import {annualLeave,employeeLeaveBalanceSummary,leaveAccrualAsOf,saudiDate} from './modules.mjs';
import {ticketAnniversary} from './leave-travel-tickets.mjs';
const round=n=>Math.round(n*100)/100;
// Allocate actual consumed and reserved days to the oldest earned service-year
// balances. Paid settlements are attached to their own anniversary, never repeated.
export function annualSettlementYears(employee={},history=[],today=saudiDate()){
 const asOf=leaveAccrualAsOf(employee,today),service=annualLeave(employee.hire_date,asOf);
 if(!service)return {asOf,years:[],unallocated:0,reason:'استكمل تاريخ المباشرة الفعلي'};
 const total=employeeLeaveBalanceSummary(employee,history,asOf),restart=employee.leave_restart_date||'';
 if(employee.leave_balance_mode==='manual'&&employee.contract_expiry_mode!=='manual')return {asOf,years:[],unallocated:Math.max(0,total.remaining||0),reason:'الرصيد اليدوي يحتاج توزيعًا موثقًا على سنوات الخدمة قبل التسوية'};
 const baseline=restart?annualLeave(employee.hire_date,restart)?.accrued??0:0;
 const ledger=(Array.isArray(employee.leave_payment_ledger)?employee.leave_payment_ledger:[]).filter(x=>x.source==='balance_settlement'&&x.balance_settlement_as_of<=asOf&&(!restart||x.balance_settlement_as_of>=restart));
 const seen=new Set(),paid=new Map();
 for(const x of ledger){if(!x.dues_id||seen.has(x.dues_id))continue;seen.add(x.dues_id);const item=paid.get(x.balance_settlement_year)||{days:0};item.days=round(item.days+Math.max(0,Number(x.balance_settlement_days)||0));paid.set(x.balance_settlement_year,item);}
 let consumed=round(Number(total.used||0)+Number(total.reserved||0)),years=[];
 for(let n=1;n<=service.years+1;n++){
  const from=ticketAnniversary(employee.hire_date,n-1),date=ticketAnniversary(employee.hire_date,n);
  const startAccrual=annualLeave(employee.hire_date,from)?.accrued??0;
  const endAccrual=annualLeave(employee.hire_date,date<=asOf?date:asOf)?.accrued??0;
  const earned=round(Math.max(0,endAccrual-Math.max(startAccrual,baseline)));
  const documented=paid.get(date),settled=Number(documented?.days||0);
  const charged=round(Math.min(consumed,Math.max(0,earned-settled)));consumed=round(consumed-charged);
  years.push({year:n,from,date,completed:date<=asOf,earned,consumed:charged,settled,remaining:round(Math.max(0,earned-settled-charged)),paid:Boolean(documented)});
 }
 const actual=Math.max(0,round(total.remaining||0)),bucketTotal=round(years.reduce((n,y)=>n+y.remaining,0));
 // An opening balance may not identify a service year; never manufacture history.
 if(bucketTotal>actual){let excess=round(bucketTotal-actual);for(const row of [...years].reverse()){const cut=Math.min(excess,row.remaining);row.remaining=round(row.remaining-cut);excess=round(excess-cut);}}
 return {asOf,years,unallocated:round(Math.max(0,actual-years.reduce((n,y)=>n+y.remaining,0))),reason:''};
}
