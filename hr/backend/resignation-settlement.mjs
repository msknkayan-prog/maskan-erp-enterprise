import {resignationSettlementSnapshot,reviewedResignationSettlement,validResignationSettlement} from '../lib/resignation-settlement.mjs';
const parse=r=>({...r,data:JSON.parse(r.data||'{}')});
const audit=(db,actor,id,action,now,details)=>db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),actor,id,action,now,JSON.stringify(details));
const checked=async(db,statements)=>{const r=await db.batch(statements);if(r.length!==statements.length||r.some(x=>Number(x.meta?.changes)!==1))throw Error('تعارض في حفظ المخالصة؛ تم إلغاء التغييرات');};
async function relatedSettlements(db,employeeId){
 return (await db.prepare("SELECT * FROM records WHERE module='settlements' AND data::jsonb->>'employee_id'=?").bind(employeeId).all()).results.map(parse).filter(r=>!r.data._deleted&&!r.data._archived&&!['rejected','cancelled'].includes(r.status));
}
function overlaps(r,date,resignationId){
 return r.data.resignation_id===resignationId||[r.data.last_work_date,r.data.date].some(day=>typeof day==='string'&&day.slice(0,7)===date.slice(0,7));
}
// Called only inside the final resignation approval transaction, after the payroll
// and employee changes. No money is disbursed and salary is never part of this payment.
export async function createResignationSettlement(db,request,details,now,actor,mutation){
 const id=String(details.employee_id||''),cutoff=details.resignation_effective_date;
 const raw=await db.prepare("SELECT * FROM records WHERE id=? AND module='employees'").bind(id).first();
 if(!raw)throw Error('سجل الموظف المرتبط بالاستقالة غير موجود');
 const employee=parse(raw),d=employee.data;
 if(!d.resignation_final||d.resignation_final.id!==request.id||d.resignation_final.date!==cutoff||d._deleted||d._archived||employee.company!==request.company)throw Error('تعذر ربط المخالصة بالاستقالة النهائية');
 const existing=await relatedSettlements(db,id);
 if(existing.some(r=>r.data.source==='resignation'&&r.data.resignation_id===request.id))throw Error('تم إنشاء مخالصة لهذه الاستقالة سابقًا؛ راجع سجل المخالصات');
 const leaves=(await db.prepare("SELECT * FROM records WHERE module='leave' AND data::jsonb->>'employee_id'=? AND status IN ('approved','paid','historical_consumed')").bind(id).all()).results.map(parse);
 const snapshot=resignationSettlementSnapshot(employee,leaves,cutoff);
 const conflicts=existing.filter(r=>overlaps(r,cutoff,request.id)).map(r=>({id:r.id,code:r.code,status:r.status}));
 const settlementId=crypto.randomUUID();
 const data={...snapshot,source:'resignation',resignation_id:request.id,resignation_code:request.code||'',employee_id:id,employee_name:d.name||d.employee_name||'',employee_number:d.code||employee.code||'',date:cutoff,rejoining_date:snapshot.hire_date,termination_reason:'استقالة معتمدة',resignation_approved_at:details.resignation_approved_at||now,resignation_approved_by:details.resignation_approved_by||actor,payroll_id:details.resignation_payroll_id||null,payroll_month:details.resignation_payroll_month,payroll_sync_state:details.resignation_payroll_sync_state,beneficiary_name:d.name||d.employee_name||'',beneficiary_identity:d.identity||'',bank_name:d.bank||'',iban:d.iban||'',notes:'مكافأة نهاية الخدمة وتعويض الإجازة المتبقية فقط. راتب الشهر محفوظ في المسير المرتبط، ولا يدخل في مبلغ صرف المخالصة.',prior_settlements:conflicts};
 const employeeData={...d,resignation_settlement_id:settlementId,resignation_leave_days:snapshot.leave_days,resignation_service_days:snapshot.service_days,resignation_leave_settled:false};
 await checked(db,[
  db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,?,?,?,?,'finance',1,?,?,?,?)").bind(settlementId,'settlements',employee.company,'RES-SET-'+request.id,JSON.stringify(data),actor,now,now,mutation),
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?").bind(JSON.stringify(employeeData),now,mutation,id,employee.revision),
  audit(db,actor,settlementId,'resignation_settlement_created',now,{resignation_id:request.id,employee_id:id,cutoff,service_amount:data.service_amount,leave_days:data.leave_days,leave_amount:data.leave_amount,net:data.net,payroll_id:data.payroll_id,conflicts})
 ]);
 return {resignation_settlement_id:settlementId};
}
// Finance authorization and company visibility are checked by the calling endpoint.
// Do not allow generic transitions/saves to bypass this record-specific workflow.
export async function resignationSettlementWorkflow(db,old,body,actor,now,mutation){
 return await db.transaction(async()=>{
  const raw=await db.prepare("SELECT * FROM records WHERE id=? AND module='settlements' FOR UPDATE").bind(old.id).first();
  if(!raw||raw.revision!==old.revision||raw.status!==old.status)throw Error('تغيرت المخالصة؛ حدث الصفحة');
  const row=parse(raw),d=row.data,decision=String(body.decision||'');
  if(d.source!=='resignation'||d._deleted||d._archived||d.paid_at||row.status==='paid')throw Error('المخالصة غير متاحة أو تم صرفها سابقًا');
  const requestRaw=await db.prepare("SELECT * FROM records WHERE id=? AND module='resignations'").bind(d.resignation_id).first();
  const employeeRaw=await db.prepare("SELECT * FROM records WHERE id=? AND module='employees' FOR UPDATE").bind(d.employee_id).first();
  if(!requestRaw||!employeeRaw)throw Error('تعذر التحقق من الموظف وطلب الاستقالة');
  const req=parse(requestRaw),emp=parse(employeeRaw);
  if(req.status!=='approved'||req.company!==row.company||emp.company!==row.company||req.data._deleted||req.data._archived||req.data.employee_id!==emp.id||emp.data.resignation_final?.id!==req.id||emp.data.resignation_final?.date!==d.last_work_date||emp.data.resignation_settlement_id!==row.id||emp.data.resignation_leave_settled===true||req.data.resignation_settlement_id!==row.id||emp.data._archived||emp.data._deleted)throw Error('لم يتطابق ربط المخالصة وطلب الاستقالة وسجل الموظف');
  const previous=(await relatedSettlements(db,emp.id)).filter(r=>r.id!==row.id&&overlaps(r,d.last_work_date,req.id));
  if(previous.length)throw Error('توجد مخالصة أخرى لنفس فترة الاستقالة؛ يجب تسويتها ومراجعة السجل لمنع ازدواج الصرف');
  let next,after,updatedEmployee=null;
  if(decision==='approve'&&row.status==='finance'){
   after=reviewedResignationSettlement(d,body.review||{});
   next='finance_approved';
   after={...after,finance_approved_by:actor,finance_approved_at:now,finance_approved_revision:row.revision+1};
   updatedEmployee={...emp.data,resignation_leave_days:after.leave_days,resignation_leave_settled:false};
  }else if(decision==='return'&&row.status==='finance_approved'){
   const reason=String(body.note||'').trim();if(reason.length<3||reason.length>1000)throw Error('سبب إعادة المخالصة للمراجعة مطلوب');
   next='finance';after={...d,finance_approved_by:null,finance_approved_at:null,finance_approved_revision:null,finance_return_note:reason,finance_returned_at:now};
  }else if(decision==='pay'&&row.status==='finance_approved'){
   if(!validResignationSettlement(d)||d.finance_approved_revision!==row.revision||!d.finance_approved_by||!d.finance_approved_at)throw Error('اعتماد المخالصة أو مبلغها غير متطابق؛ أعد المراجعة');
   const ref=String(body.reference||'').trim(),method=String(body.method||'');
   if(ref.length<3||ref.length>200||(d.net===0?method!=='none':!['bank','cash'].includes(method)))throw Error('وثق مرجع وطريقة الصرف، أو سبب إغلاق المخالصة الصفرية');
   const ledger=Array.isArray(emp.data.resignation_settlement_ledger)?emp.data.resignation_settlement_ledger:[];
   if(ledger.some(x=>x.settlement_id===row.id||x.resignation_id===req.id))throw Error('المخالصة مقيدة مسبقًا في سجل الموظف');
   next='paid';after={...d,paid_at:now,paid_by:actor,payment_reference:ref,payment_method:method};
   updatedEmployee={...emp.data,resignation_leave_days:d.leave_days,resignation_leave_settled:true,resignation_settlement_ledger:[...ledger,{settlement_id:row.id,resignation_id:req.id,service_amount:d.service_amount,leave_days:d.leave_days,leave_amount:d.leave_amount,amount:d.net,reference:ref,method,at:now,by:actor}]};
  }else throw Error('الإجراء غير متاح في المرحلة الحالية');
  await checked(db,[
   db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='settlements' AND revision=? AND status=?").bind(next,JSON.stringify(after),now,mutation,row.id,row.revision,row.status),
   ...(updatedEmployee?[db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?").bind(JSON.stringify(updatedEmployee),now,mutation,emp.id,emp.revision)]:[]),
   audit(db,actor,row.id,'resignation_settlement_'+decision,now,{resignation_id:req.id,employee_id:emp.id,from:row.status,to:next,previous:{service_amount:d.service_amount,leave_days:d.leave_days,net:d.net},service_amount:after.service_amount,leave_days:after.leave_days,net:after.net,reason:after.review_reason||after.finance_return_note||null,reference:after.payment_reference||null})
  ]);
  return {ok:true,status:next,employee_id:emp.id};
 });
}

