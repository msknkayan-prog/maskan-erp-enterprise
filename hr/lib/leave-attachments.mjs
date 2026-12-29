// Use only the existing authenticated files endpoint.
const previewTypes=new Set(['application/pdf','image/png','image/jpeg','image/webp']);
export function attachmentUrl(fileId){return '/api/files?id='+encodeURIComponent(String(fileId));}
export function canPreviewAttachment(file){return previewTypes.has(file?.mime);}
async function checkResponse(response){
 if(response.ok)return response;
 const body=await response.json().catch(()=>({}));
 throw Error(response.status===401?'انتهت الجلسة. سجّل الدخول مرة أخرى.':response.status===403?'ليس لديك صلاحية الاطلاع على مرفقات هذا الطلب.':body.error||'تعذر تحميل المرفق. حاول مرة أخرى.');
}
export async function loadLeaveAttachments(recordId,signal,fetcher=fetch){
 const response=await checkResponse(await fetcher('/api/files?record='+encodeURIComponent(String(recordId)),{cache:'no-store',signal}));
 const body=await response.json();
 if(!Array.isArray(body.files))throw Error('تعذر قراءة سجل المرفقات.');
 return body.files.filter(file=>typeof file?.id==='string'&&file.id&&typeof file.name==='string');
}
export async function loadAttachmentPreview(file,signal,fetcher=fetch){
 if(!canPreviewAttachment(file))throw Error('هذا النوع من الملفات متاح للتنزيل فقط.');
 const response=await checkResponse(await fetcher(attachmentUrl(file.id),{cache:'no-store',signal}));
 const blob=await response.blob();
 const mime=blob.type.split(';')[0].trim().toLowerCase();
 if(mime!==file.mime||blob.size===0||blob.size>4*1024*1024)throw Error('تعذرت معاينة الملف. استخدم زر التحميل.');
 const bytes=new Uint8Array(await blob.slice(0,12).arrayBuffer());
 const matches=(offset,signature)=>signature.every((value,i)=>bytes[offset+i]===value);
 const valid=mime==='application/pdf'?matches(0,[37,80,68,70,45]):mime==='image/png'?matches(0,[137,80,78,71,13,10,26,10]):mime==='image/jpeg'?matches(0,[255,216,255]):mime==='image/webp'&&matches(0,[82,73,70,70])&&matches(8,[87,69,66,80]);
 if(!valid)throw Error('تعذر التحقق من صيغة الملف للمعاينة. يمكنك تنزيله.');
 return blob;
}

export const LEAVE_ATTACHMENT_MAX=4*1024*1024;
export function validateLeaveUpload(file,medicalOnly=false){
 if(!file||typeof file.name!=='string'||!file.name.trim()||!Number.isSafeInteger(file.size)||file.size<=0||file.size>LEAVE_ATTACHMENT_MAX)throw Error('اختر ملفًا غير فارغ، حتى 4 ميجابايت لكل ملف.');
 if(medicalOnly&&!previewTypes.has(file.type))throw Error('المستند الطبي يجب أن يكون PDF أو صورة PNG أو JPG أو WebP.');
 return file;
}
export async function uploadLeaveAttachment(recordId,file,medicalOnly=false,fetcher=fetch){
 if(!String(recordId||'').trim())throw Error('رقم طلب الإجازة غير محدد.');
 validateLeaveUpload(file,medicalOnly);
 const data=new FormData();data.append('record',String(recordId));data.append('file',file,file.name);
 const response=await fetcher('/api/files',{method:'POST',body:data,signal:AbortSignal.timeout(60000)});
 if(!response.ok)await checkResponse(response);
 const result=await response.json();
 if(result.ok!==true||typeof result.id!=='string'||!result.id)throw Error('تعذر تأكيد حفظ المرفق؛ راجع القائمة قبل إعادة الرفع.');
 return result;
}

export async function deleteLeaveAttachment(recordId,fileId,fetcher=fetch){
 if(!String(recordId||'').trim()||!String(fileId||'').trim())throw Error('حدد المرفق والطلب.');
 const data=new FormData();data.append('record',String(recordId));data.append('id',String(fileId));data.append('action','delete_attachment');
 const response=await fetcher('/api/files',{method:'POST',body:data,signal:AbortSignal.timeout(30000)});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(response.status===401?'انتهت الجلسة. سجّل الدخول مرة أخرى.':response.status===403?'ليس لديك صلاحية حذف المرفق لهذا الطلب.':result.error||'تعذر حذف المرفق. حدّث القائمة قبل إعادة المحاولة.');
 if(result.ok!==true||result.id!==String(fileId))throw Error('تعذر تأكيد حذف المرفق. حدّث القائمة قبل إعادة المحاولة.');
 return result;
}
