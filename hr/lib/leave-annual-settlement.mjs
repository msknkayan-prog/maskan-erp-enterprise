import {serviceYearWindow} from './service-year.mjs';
import {annualLeave,employeeLeaveBalanceSummary,leaveAccrualAsOf,leaveBalanceCharge,leaveLedgerRecord,saudiDate} from './modules.mjs';
import {ticketAnniversary} from './leave-travel-tickets.mjs';
const round=n=>Math.round(n*100)/100;
// Attribute each leave to the entitlement year associated with its actual start;
// use older carryover if that year's entitlement does not cover it. Paid settlements remain fixed.
export function annualSettlementYears(employee={},history=[],today=saudiDate(),allocation='date'){
 const asOf=leaveAccrualAsOf(employee,today),service=annualLeave(employee.hire_date,asOf);
 if(!service||!serviceYearWindow(employee.hire_date,asOf))return {asOf,years:[],unallocated:0,reason:'استكمل تاريخ التعيين الفعلي الصحيح'};
 const total=employeeLeaveBalanceSummary(employee,history,asOf),restart=employee.leave_restart_date||'';
 if(employee.leave_balance_mode==='manual'&&employee.contract_expiry_mode!=='manual')return {asOf,years:[],unallocated:Math.max(0,total.remaining||0),reason:'الرصيد اليدوي يحتاج توزيعًا موثقًا على سنوات الخدمة قبل التسوية'};
 const baseline=restart?annualLeave(employee.hire_date,restart)?.accrued??0:0;
 const ledger=(Array.isArray(employee.leave_payment_ledger)?employee.leave_payment_ledger:[]).filter(x=>x.source==='balance_settlement'&&x.balance_settlement_as_of<=asOf&&(!restart||x.balance_settlement_as_of>=restart));
 const seen=new Set(),paid=new Map();
 for(const x of ledger){if(!x.dues_id||seen.has(x.dues_id))continue;seen.add(x.dues_id);const item=paid.get(x.balance_settlement_year)||{days:0,financialDays:0,financialAmount:0};item.days=round(item.days+Math.max(0,Number(x.balance_settlement_days)||0));item.financialDays=round(item.financialDays+Math.max(0,Number(x.balance_financial_days)||0));item.financialAmount=round(item.financialAmount+Math.max(0,Number(x.balance_financial_amount)||0));paid.set(x.balance_settlement_year,item);}
 let consumed=round(Number(total.used||0)+Number(total.reserved||0)),years=[];
 for(let n=1;n<=service.years+1;n++){
  const from=ticketAnniversary(employee.hire_date,n-1),date=ticketAnniversary(employee.hire_date,n);
  const startAccrual=annualLeave(employee.hire_date,from)?.accrued??0;
  const endAccrual=annualLeave(employee.hire_date,date<=asOf?date:asOf)?.accrued??0;
  const earned=round(Math.max(0,endAccrual-Math.max(startAccrual,baseline)));
  const documented=paid.get(date),settled=Number(documented?.days||0);
  years.push({year:n,from,date,completed:date<=asOf,earned,consumed:0,settled,financialSettledDays:Number(documented?.financialDays||0),financialSettledAmount:Number(documented?.financialAmount||0),remaining:round(Math.max(0,earned-settled)),paid:Boolean(documented)});
 }
 const use=(row,left)=>{const charge=round(Math.min(left,row.remaining));row.consumed=round(row.consumed+charge);row.remaining=round(row.remaining-charge);return round(left-charge);};
 if(allocation==='fifo'){for(const y of years)consumed=use(y,consumed);}
 else{
  for(const leave of [...history].filter(leaveLedgerRecord).sort((a,b)=>String(a.data?.start||'').localeCompare(String(b.data?.start||''))||String(a.id||'').localeCompare(String(b.id||'')))){
   const data=leave.data||leave,left=leaveBalanceCharge(data,restart);
   let days=round(Math.min(consumed,left));
   if(days<=0)continue;
   const date=String(data.start||'');
   const at=serviceYearWindow(employee.hire_date,date&&date<asOf?date:asOf);
   const bucket=Math.min(years.length-1,Math.max(0,(at?.year||1)-1));
   const ordered=[years[bucket],...years.slice(0,bucket),...years.slice(bucket+1)];
   for(const row of ordered){if(days<=0)break;const previous=days;days=use(row,days);consumed=round(consumed-(previous-days));}
  }
  for(const row of years)if(consumed>0)consumed=use(row,consumed);
 }
 const actual=Math.max(0,round(total.remaining||0)),bucketTotal=round(years.reduce((n,y)=>n+y.remaining,0));
 // An opening balance may not identify a service year; never manufacture history.
 if(bucketTotal>actual){let excess=round(bucketTotal-actual);for(const row of [...years].reverse()){const cut=Math.min(excess,row.remaining);row.remaining=round(row.remaining-cut);excess=round(excess-cut);}}
 return {asOf,years,unallocated:round(Math.max(0,actual-years.reduce((n,y)=>n+y.remaining,0))),reason:''};
}
