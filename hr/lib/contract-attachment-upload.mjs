// Contract attachments: transport in small requests, preserve the original PDF byte-for-byte.
export const CONTRACT_ATTACHMENT_MAX=25*1024*1024;
export const CONTRACT_ATTACHMENT_PART=2*1024*1024;
export function contractAttachmentMime(file){
 const ext=String(file?.name||'').toLowerCase().match(/\.(pdf|png|jpe?g)$/)?.[1];
 if(!ext)throw Error('يسمح بإرفاق PDF أو صورة JPG/PNG فقط');
 if(!file.size||file.size>CONTRACT_ATTACHMENT_MAX)throw Error('الملف فارغ أو يتجاوز 25 ميجابايت');
 const expected=ext==='pdf'?'application/pdf':ext==='png'?'image/png':'image/jpeg';
 if(file.type&&file.type!=='application/octet-stream'&&file.type!==expected)throw Error('نوع الملف غير مطابق للامتداد');
 return expected;
}
export async function uploadContractAttachment(file,params,fetcher=fetch){
 const mime=contractAttachmentMime(file);
 const send=async(p,body)=>{
  const r=await fetcher('/api/client-finance?'+p,{method:'POST',headers:{'Content-Type':mime},body,signal:AbortSignal.timeout(60000)});
  const j=await r.json().catch(()=>({}));
  if(!r.ok||!j.ok)throw Error(j.error||'تعذر حفظ المرفق (HTTP '+r.status+')');
  return j;
 };
 if(file.size<=CONTRACT_ATTACHMENT_PART)return send(params,file);
 const base=new URLSearchParams(params);
 base.set('upload_id',Date.now()+'-'+crypto.randomUUID());
 base.set('upload_size',String(file.size));
 try{
  for(let i=0;i<Math.ceil(file.size/CONTRACT_ATTACHMENT_PART);i++){
   const p=new URLSearchParams(base);p.set('upload_phase','part');p.set('upload_part',String(i));
   await send(p,file.slice(i*CONTRACT_ATTACHMENT_PART,Math.min(file.size,(i+1)*CONTRACT_ATTACHMENT_PART),mime));
  }
  const p=new URLSearchParams(base);p.set('upload_phase','commit');
  return await send(p,new Blob([],{type:mime}));
 }catch(err){
  const p=new URLSearchParams(base);p.set('upload_phase','abort');
  try{await send(p,new Blob([],{type:mime}));}catch{}
  throw err;
 }
}

export async function readContractAttachment(params,fetcher=fetch){
 const infoParams=new URLSearchParams(params);infoParams.set('download_info','1');
 const info=await fetcher('/api/client-finance?'+infoParams,{cache:'no-store'});
 const meta=await info.json();if(!info.ok||!Number.isSafeInteger(meta.size)||meta.size<=0)throw Error(meta.error||'تعذر قراءة المرفق');
 // Files created by earlier import jobs may be larger than the UI upload limit.
 const chunks=[];
 for(let i=0;i<Math.ceil(meta.size/CONTRACT_ATTACHMENT_PART);i++){
  const p=new URLSearchParams(params);p.set('download_part',String(i));
  const r=await fetcher('/api/client-finance?'+p,{cache:'no-store'});
  if(!r.ok)throw Error('تعذر تنزيل المرفق');
  const part=await r.arrayBuffer();
  if(part.byteLength!==Math.min(CONTRACT_ATTACHMENT_PART,meta.size-i*CONTRACT_ATTACHMENT_PART))throw Error('المرفق غير مكتمل');
  chunks.push(part);
 }
 return {blob:new Blob(chunks,{type:meta.mime}),meta};
}
export async function downloadContractAttachment(params,fetcher=fetch){
 const {blob,meta}=await readContractAttachment(params,fetcher);
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=url;link.download=meta.name;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function handleAttachmentDownload(event,params,error){
 if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 event.preventDefault();
 void downloadContractAttachment(params).catch(e=>error(e.message||'تعذر تنزيل المرفق'));
}

// Remove only the selected attachment using the authorized contract-specific API.
export async function deleteContractAttachment({targetId,documentId,review=false},fetcher=fetch){
 if(!targetId||!documentId)throw Error('لم يحدد العقد والمرفق المطلوب حذفه');
 const payload={action:review?'delete_import_review_document':'delete_document',[review?'review_id':'contract_id']:targetId,document_id:documentId};
 const r=await fetcher('/api/client-finance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(45000)});
 const result=await r.json().catch(()=>({}));
 if(!r.ok||!result.ok)throw Error(result.error||'تعذر حذف المرفق (HTTP '+r.status+')');
 return result;
}
