// Exact employee-save replays only; receipts are committed with the original write.
export function isEmployeeSave(body){
 return Boolean(body&&(body.action==='save'&&body.module==='employees'||['save_manager_employee_profile','create_manager_employee_profile'].includes(body.action)));
}
export async function runEmployeeSave(db,actor,body,raw,now,execute){
 const key=body.operation_id;
 if(key!==undefined&&(typeof key!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)))throw Error('معرّف حفظ الموظف غير صالح');
 const digest=key?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join(''):'';
 // Reuse the transaction context across validation queries instead of
 // acquiring the global database lock separately for every statement.
 return db.transaction(async()=>{
  if(key){
   const receipt=await db.prepare('SELECT actor,action,details FROM audit WHERE id=?').bind(key).first();
   if(receipt){
    const detail=JSON.parse(receipt.details||'{}');
    if(receipt.actor!==actor.email||receipt.action!=='employee_save_receipt'||detail.fingerprint!==digest||detail.response?.ok!==true)throw Error('معرّف الحفظ مرتبط بطلب آخر؛ حدّث الصفحة');
    return Response.json(detail.response,{headers:{'Cache-Control':'no-store'}});
   }
  }
  const response=await execute();
  if(key&&response.ok){
   const result=await response.clone().json();
   if(result.ok===true)await db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(key,actor.email,result.id||body.id,'employee_save_receipt',now,JSON.stringify({fingerprint:digest,response:result})).run();
  }
  return response;
 });
}
// Retry only the identical employee save. Payroll/payment actions are not replayed.
export async function postEmployeeSave(body,pending,fetcher=fetch,makeId=()=>crypto.randomUUID(),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
 const payload=JSON.stringify(body);
 if(pending.current&&pending.current.payload!==payload)throw Error('تعذر تأكيد نتيجة الحفظ السابق. أعد المحاولة بنفس البيانات أو افتح السجل بعد التحقق من تحديثه قبل حفظ تعديل جديد.');
 if(!pending.current)pending.current={payload,request:JSON.stringify({...body,operation_id:makeId()})};
 const request=pending.current.request;
 for(let attempt=0;attempt<2;attempt++){
  let response,data;
  try{
   response=await fetcher('/api/erp',{method:'POST',headers:{'Content-Type':'application/json'},body:request,cache:'no-store'});
   if([408,500,502,503,504].includes(response.status))throw Error('connection');
   data=await response.json();
   if(response.ok&&data?.ok!==true)throw Error('unconfirmed');
  }catch{
   if(attempt===0){await pause(750);continue;}
   throw Error('تعذر تأكيد الحفظ بسبب انقطاع الاتصال. بياناتك ما زالت موجودة في النموذج؛ اضغط حفظ السجل مرة أخرى للتحقق دون تكرار العملية.');
  }
  if(!response.ok){
   if([401,403].includes(response.status)&&attempt>0)throw Error('تعذر تأكيد الحفظ؛ تحقق من الاتصال والجلسة ثم أعد فتح السجل.');
   pending.current=null;
   throw Error(data?.error||'تعذر حفظ السجل');
  }
  pending.current=null;
  return data;
 }
}
