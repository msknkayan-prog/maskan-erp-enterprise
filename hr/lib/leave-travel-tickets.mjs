import {serviceAnniversary} from './service-year.mjs';
import {annualLeave,leaveAccrualAsOf,saudiDate} from './modules.mjs';
import {isFinanceReturnedLeaveDues} from './leave-dues-payment.mjs';

export function leaveDuesTicketCount(data={}){
 const raw=data.ticket_count??data.payment_receipt?.ticket_count;
 if(raw==null||String(raw).trim()==='')return Number(data.travel_amount??data.payment_receipt?.travel_amount??0)>0?1:0;
 const count=Number(raw);
 return Number.isSafeInteger(count)&&count>=0?count:0;
}
export function ticketAnniversary(hire,year){
 return serviceAnniversary(hire,year);
}
const datesOf=data=>Array.isArray(data?.ticket_years)?data.ticket_years:Array.isArray(data?.payment_receipt?.ticket_years)?data.payment_receipt.ticket_years:[];
// Entitlements are identified by the actual service anniversary, not calendar year or leave request.
export function travelTicketBalance(employee={},leaves=[],dues=[],today=saudiDate(),requestId=''){
 const asOf=leaveAccrualAsOf(employee,today),service=annualLeave(employee.hire_date,asOf);
 const earned=service?.years??null,claims=new Map();
 const active=row=>!row?.data?._deleted&&!row?.data?._archived;
 const set=(id,count,paid,dates=[],at='')=>{
  if(!id||(!count&&!paid))return;
  const previous=claims.get(id);
  if(!previous||paid&&!previous.paid||paid===previous.paid&&(count>previous.count||count===previous.count&&dates.length>previous.dates.length))claims.set(id,{id,count,paid,dates,at});
 };
 const paidProof=row=>row.status==='paid'||Boolean(row.data?.paid_at);
 const claimKey=(d,id)=>d.source==='balance_settlement'?'settlement:'+d.leave_id+':'+String(d.settlement_year||d.balance_settlement_year||''):d.leave_id||id;
 for(const row of dues){const d=row.data||{};if(paidProof(row))set(claimKey(d,row.id),leaveDuesTicketCount(d),true,datesOf(d),d.paid_at||d.payment_receipt?.paid_at||'');}
 for(const entry of Array.isArray(employee.leave_payment_ledger)?employee.leave_payment_ledger:[])set(claimKey(entry,entry.dues_id),leaveDuesTicketCount(entry),true,datesOf(entry),entry.at||'');
 for(const row of leaves)if(active(row)&&row.status==='historical_consumed'&&Array.isArray(row.data?.historical_ticket_years)&&row.data.historical_ticket_years.length)set(row.id,row.data.historical_ticket_years.length,true,row.data.historical_ticket_years,row.data.start||'');
 const approved=new Set(leaves.filter(r=>active(r)&&r.status==='approved').map(r=>r.id));
 for(const row of leaves)if(approved.has(row.id)&&row.data?.ticket==='yes')set(row.id,1,false,row.data.ticket_due_date&&earned!==null&&Array.from({length:earned},(_,i)=>ticketAnniversary(employee.hire_date,i+1)).includes(row.data.ticket_due_date)?[row.data.ticket_due_date]:[]);
 for(const row of dues){const d=row.data||{};if(active(row)&&(approved.has(d.leave_id)||d.source==='balance_settlement')&&(['finance','approved','finance_approved','projects_director'].includes(row.status)||isFinanceReturnedLeaveDues(row))){const key=claimKey(d,row.id);if(!claims.get(key)?.paid)claims.delete(key);set(key,leaveDuesTicketCount(d),false,datesOf(d));}}
 let used=0,reserved=0;for(const claim of claims.values())if(claim.paid)used+=claim.count;else reserved+=claim.count;
 const own=claims.get(requestId),ownReservation=own&&!own.paid?own.count:0;
 const remaining=earned===null?null:Math.max(0,earned-used);
 const schedule=earned===null?[]:Array.from({length:earned},(_,i)=>({year:i+1,date:ticketAnniversary(employee.hire_date,i+1),status:'available',owner:''}));
 // Preserve explicitly documented anniversaries first, then deterministically infer undated legacy claims.
 // No two claims can occupy one year, even when their leave requests occur in the same year.
 const ordered=[...claims.values()].sort((a,b)=>Number(b.paid)-Number(a.paid)||String(a.at||asOf).localeCompare(String(b.at||asOf))||String(a.id).localeCompare(String(b.id)));
 let unmatched=0;
 for(const paid of [true,false]){
  const group=ordered.filter(c=>c.paid===paid);
  const assigned=new Map();
  for(const claim of group){
   for(const date of [...new Set(claim.dates)]){
    if((assigned.get(claim.id)||0)>=claim.count)break;
    const slot=schedule.find(s=>s.date===date&&s.status==='available'&&(!claim.at||date<=claim.at.slice(0,10)));
    if(slot){slot.status=paid?'used':'reserved';slot.owner=claim.id;assigned.set(claim.id,(assigned.get(claim.id)||0)+1);}
   }
  }
  for(const claim of group){
   let left=claim.count-(assigned.get(claim.id)||0);
   // A dated claim must not silently consume a different anniversary if its selected date is already taken.
   if(claim.dates.length&&claim.dates.length>=claim.count){unmatched+=left;continue;}
   for(const slot of schedule){if(!left)break;if(slot.status==='available'&&(!claim.at||slot.date<=claim.at.slice(0,10))){slot.status=paid?'used':'reserved';slot.owner=claim.id;left--;}}
   unmatched+=left;
  }
 }
 const forRequest=schedule.filter(s=>s.status==='available'||s.status==='reserved'&&s.owner===requestId).map(s=>s.date);
 const historicalEdit=schedule.filter(s=>s.status==='available'||s.owner===requestId&&s.status==='used').map(s=>s.date);
 const currentClaim=schedule.filter(s=>s.owner===requestId).map(s=>s.date);
 const available=earned===null?null:Math.min(Math.max(0,earned-used-reserved),schedule.filter(s=>s.status==='available').length);
 const availableForRequest=earned===null?null:Math.min(Math.max(0,earned-used-reserved+ownReservation),forRequest.length);
 return {asOf,earned,annual:service?.annual??null,used,reserved,remaining,available,available_for_request:availableForRequest,available_years:forRequest,editable_historical_years:historicalEdit,claim_years:currentClaim,year_schedule:schedule.map(({owner,...s})=>s),next_entitlement_date:earned===null||employee.resignation_final?.date&&employee.resignation_final.date<=today?'':ticketAnniversary(employee.hire_date,earned+1),unmatched,overbooked:earned===null?null:Math.max(0,used+reserved-earned)};
}
export function validateTravelTicketCount(data,balance){
 const raw=data.ticket_count;
 if(raw!=null&&String(raw).trim()!==''&&(!Number.isSafeInteger(Number(raw))||Number(raw)<0))throw Error('عدد تذاكر الذهاب والعودة يجب أن يكون عددًا صحيحًا غير سالب');
 const count=leaveDuesTicketCount(data);
 if(Number(data.travel_amount||0)>0&&!count)throw Error('حدد عدد تذاكر السفر عند إدخال قيمتها');
 if(count>0&&Number(data.travel_amount||0)===0&&!String(data.ticket_description||'').trim())throw Error('وضح تسليم التذكرة مباشرة إذا كانت قيمتها صفرًا');
 if(count>0&&(balance?.earned==null||count>balance.available_for_request))throw Error(balance?.earned==null?'استكمل تاريخ المباشرة الفعلي لاحتساب التذاكر':'عدد التذاكر يتجاوز الرصيد السنوي المتاح لهذا الطلب');
 return count;
}
export function allocateTravelTicketYears(data,balance){
 const count=validateTravelTicketCount(data,balance);
 if(!count)return [];
 const supplied=data.ticket_years;
 if(supplied!==undefined&&(!Array.isArray(supplied)||supplied.length!==count||new Set(supplied).size!==count||supplied.some(d=>!balance.available_years.includes(d))))throw Error('اختر تاريخ استحقاق مستقل لكل تذكرة من السنوات غير المستخدمة');
 return supplied?[...supplied].sort():balance.available_years.slice(0,count);
}
export function buildTravelTicketAccounts(records,today=saudiDate()){
 const byEmployee=new Map(),byLeave=new Map(),leaveOwner=new Map(),leaves=new Map(),dues=new Map();
 const add=(map,key,row)=>{if(!key)return;const list=map.get(key)||[];list.push(row);map.set(key,list);};
 for(const row of records)if(row.module==='leave'){leaveOwner.set(row.id,row.data?.employee_id);add(leaves,row.data?.employee_id,row);}
 for(const row of records)if(row.module==='leave_dues')add(dues,leaveOwner.get(row.data?.leave_id)||row.data?.employee_id,row);
 for(const row of records)if(row.module==='employees'&&!row.data?._deleted){
  const l=leaves.get(row.id)||[],d=dues.get(row.id)||[];
  byEmployee.set(row.id,travelTicketBalance(row.data,l,d,today));
  for(const leave of l)byLeave.set(leave.id,travelTicketBalance(row.data,l,d,today,leave.id));
 }
 return {byEmployee,byLeave};
}
