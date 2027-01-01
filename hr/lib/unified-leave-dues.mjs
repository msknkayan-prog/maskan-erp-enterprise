import {annualClaimLineAmount} from './annual-wage-claim.mjs';
import {isServiceDate,serviceYearWindow} from './service-year.mjs';
// Forwarded statements are read-only for the preparer. A confirmed independent
// wage or ticket candidate is still allowed without re-opening the prior statement.
export function annualReviewAction(review,plan,canTicketOnly=false){
 const canSend=Boolean(review&&!review.unallocated&&review.year&&(Number(review.taken)>0||canTicketOnly&&plan?.ticketAvailable));
 const forwarded=Boolean(review?.inFinance?.length);
 const returned=Boolean(plan?.returnedSettlement),locked=forwarded&&!canSend&&!returned;
 return {canSend,forwarded,locked,canReview:Boolean(review?.year&&!review.unallocated&&!locked),stage:canSend?'prepare':returned?'returned':forwarded?'finance':'balance'};
}
// 'year' remains the exclusive service anniversary key for workflow and grouping.
export function unifiedEntitlementPeriod(entry){
 const year=entry?.year;
 if(!isServiceDate(year))return year||'—';
 const through=new Date(Date.parse(year)-86400000).toISOString().slice(0,10);
 const service=serviceYearWindow(entry?.hireDate,through);
 const from=isServiceDate(entry?.from)&&entry.from<year?entry.from:service?.date===year?service.from:'';
 return from?from+' — '+through:year;
}
// View-only grouping: each financial statement is represented once, even if it is also in a preparation or batch queue.
export function unifiedDuesGroups(entries=[],filter='all',query=''){
 const words=String(query||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
 const seen=new Set(),groups=new Map();
 for(const e of entries){
  if(!e?.key||seen.has(e.key))continue;
  seen.add(e.key);
  if(filter==='work'?!e.work:filter!=='all'&&e.stage!==filter)continue;
  if(!words.every(w=>[e.company,e.name,e.code,e.year,unifiedEntitlementPeriod(e),e.reference,e.period,e.annualState,e.duesState,e.reason].join(' ').toLowerCase().includes(w)))continue;
  const key=JSON.stringify([e.companyKey,e.employeeId||e.key]);
  if(!groups.has(key))groups.set(key,{key,name:e.name,code:e.code,company:e.company,entries:[]});
  groups.get(key).entries.push(e);
 }
 return [...groups.values()].sort((a,b)=>a.company.localeCompare(b.company,'ar')||a.name.localeCompare(b.name,'ar')).map(g=>({...g,entries:g.entries.sort((a,b)=>String(b.year||'').localeCompare(String(a.year||''))||({year:0,reconciliation:1,statement:2,preparation:3}[a.kind]??9)-({year:0,reconciliation:1,statement:2,preparation:3}[b.kind]??9)||String(a.key).localeCompare(String(b.key)))}));
}
export function unifiedDuesExport(groups=[]){
 return [['الشركة الكفيلة','الموظف','الرقم الوظيفي','سنة الاستحقاق','الطلب / البيان','الفترة','الرصيد المحفوظ','أيام المستحقات','التذكرة (ر.س)','صافي البيان (ر.س)','تسوية السنة','حالة البيان','سبب الإعادة / الملاحظة','راتب الاحتساب المسجل / المرجعي (ر.س)','مصدر الراتب','أيام مأخوذة للتوثيق','أجر موثق سابقًا (ر.س)','أجور تقديرية للمراجعة (ر.س)'],...groups.flatMap(g=>g.entries.map(e=>[e.company,e.name,e.code,unifiedEntitlementPeriod(e),e.reference,e.period,e.balance??'',unifiedDuesPayableDays(e)??'',e.ticketValue??'',e.net??'',e.annualState||'',e.duesState||'',e.reason||'',e.salaryBasis??'',e.salarySource||'',unifiedDuesTakenDays(e)??'',e.verifiedWages??'',e.yearWageEstimate?.wages??'']))];
}

// A year row can preview only the candidate wages with a documented monthly salary.
// This is a read-only estimate, never a new statement or evidence that money is owed.
export function annualReviewWageEstimate(candidates=[]){
 const months=new Set(),missing=new Set();let days=0,wages=0;
 for(const candidate of candidates){
  const lines=candidate.lines||[];
  if(!lines.length)continue;
  const prepared=lines.map(l=>{
   days+=Number(l.days)||0;months.add(l.month);
   const saved=(candidate.draft?.data?.annual_claim_lines||[]).find(x=>x.month===l.month&&Number(x.days)===Number(l.days));
   const raw=saved?.salary??l.salary_reference;
   const salary=raw==null||String(raw).trim()===''?null:Number(raw);
   if(!Number.isFinite(salary)||salary<=0||salary>1e9)missing.add(l.month);
   return {month:l.month,days:l.days,salary};
  });
  if(prepared.every(l=>Number.isFinite(l.salary)&&l.salary>0&&l.salary<=1e9)){
   try{wages+=annualClaimLineAmount(prepared).wages}catch{for(const l of prepared)missing.add(l.month)}
  }
 }
 return {days,months:[...months].sort(),missingMonths:[...missing].sort(),wages:days>0&&!missing.size?Math.round(wages*100)/100:null};
}
export function unifiedDuesTakenDays(entry){
 return entry?.kind==='reconciliation'?(entry.takenDays??entry.days??null):null;
}
export function unifiedDuesPayableDays(entry){
 // Documentary review counts leave actually used, not a new payable day.
 if(entry?.kind==='reconciliation')return null;
 return entry?.days??null;
}
