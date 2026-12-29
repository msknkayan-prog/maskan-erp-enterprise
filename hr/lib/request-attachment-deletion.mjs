// Remove only the selected request attachment. Metadata, bytes and audit are
// written in the same existing database transaction; the request is never edited.
const finalStates=new Set(['approved','finance_approved','paid','completed']);
const medicalMimes=new Set(['application/pdf','image/png','image/jpeg','image/webp']);
export async function deleteScopedRequestAttachment({db,user,recordId,fileId,recordAccess,canDelete}){
 if(!recordId||!fileId)throw Error('حدد الطلب والمرفق المطلوب حذفه.');
 return db.transaction(async()=>{
  const row=await recordAccess(user,recordId);
  if(!canDelete(user,row))throw Error('403');
  const file=await db.prepare('SELECT id,record_id,name,key,mime,size,sha FROM files WHERE id=? AND record_id=?').bind(fileId,recordId).first();
  if(!file||file.key!=='attachments/'+file.id)throw Error('المرفق غير موجود في هذا الطلب أو لا يمكن حذفه.');
  // A finalized sick leave must retain supporting medical evidence. Upload a
  // replacement before removing its last PDF/image.
  if(row.module==='leave'&&row.data?.leave_type==='sick'&&finalStates.has(row.status)&&medicalMimes.has(file.mime)){
   const other=await db.prepare("SELECT count(*) AS n FROM files WHERE record_id=? AND id<>? AND mime IN ('application/pdf','image/png','image/jpeg','image/webp')").bind(recordId,fileId).first();
   if(!Number(other?.n))throw Error('أضف مستنداً طبياً بديلاً قبل حذف آخر مستند لطلب الإجازة المرضية المعتمد.');
  }
  const removed=await db.prepare('DELETE FROM files WHERE id=? AND record_id=?').bind(fileId,recordId).run();
  if(removed.meta?.changes!==1)throw Error('تغير سجل المرفق؛ حدّث القائمة وأعد المحاولة.');
  await db.prepare('DELETE FROM blobs WHERE key=? AND NOT EXISTS(SELECT 1 FROM files WHERE key=?)').bind(file.key,file.key).run();
  await db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),user.email,recordId,'attachment_delete',new Date().toISOString(),JSON.stringify({file_id:file.id,name:file.name,size:file.size,sha:file.sha})).run();
  return {ok:true,id:file.id};
 });
}
