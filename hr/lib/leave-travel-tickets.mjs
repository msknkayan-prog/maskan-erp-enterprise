import {annualLeave,leaveAccrualAsOf,saudiDate} from './modules.mjs';

// One round trip for each completed service year; independent of leave-day tiers.
export function leaveDuesTicketCount(data={}){
 const raw=data.ticket_count??data.payment_receipt?.ticket_count;
 if(raw==null||String(raw).trim()==='')return Number(data.travel_amount??data.payment_receipt?.travel_amount??0)>0?1:0;
 const count=Number(raw);
 return Number.isSafeInteger(count)&&count>=0?count:0;
}
export function travelTicketBalance(employee={},leaves=[],dues=[],today=saudiDate(),requestId=''){
 const asOf=leaveAccrualAsOf(employee,today),service=annualLeave(employee.hire_date,asOf);
 const earned=service?.years??null, claims=new Map();
 const active=row=>!row?.data?._deleted&&!row?.data?._archived;
 const set=(id,count,paid)=>{if(!id||(!count&&!paid))return;const previous=claims.get(id);if(!previous||paid&&!previous.paid||paid===previous.paid&&count>previous.count)claims.set(id,{count,paid});};
 const paidProof=(row)=>row.status==='paid'||Boolean(row.data?.paid_at);
 // Paid statements and the employee's payment ledger are two records of the same claim.
 for(const row of dues){const d=row.data||{};if(paidProof(row))set(d.leave_id||row.id,leaveDuesTicketCount(d),true);}
 for(const entry of Array.isArray(employee.leave_payment_ledger)?employee.leave_payment_ledger:[])set(entry.leave_id||entry.dues_id,leaveDuesTicketCount(entry),true);
 // Only approved requests reserve tickets; drafts and historical leave days do not consume tickets.
 const approved=new Set(leaves.filter(r=>active(r)&&r.status==='approved').map(r=>r.id));
 for(const row of leaves)if(approved.has(row.id)&&row.data?.ticket==='yes')set(row.id,1,false);
 for(const row of dues){const d=row.data||{};if(active(row)&&approved.has(d.leave_id)&&['finance','approved','finance_approved','projects_director'].includes(row.status))set(d.leave_id,leaveDuesTicketCount(d),false);}
 let used=0,reserved=0;for(const claim of claims.values())if(claim.paid)used+=claim.count;else reserved+=claim.count;
 const own=claims.get(requestId),ownReservation=own&&!own.paid?own.count:0;
 const remaining=earned===null?null:Math.max(0,earned-used);
 return {asOf,earned,annual:service?.annual??null,used,reserved,remaining,available:earned===null?null:Math.max(0,earned-used-reserved),available_for_request:earned===null?null:Math.max(0,earned-used-reserved+ownReservation),overbooked:earned===null?null:Math.max(0,used+reserved-earned)};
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
