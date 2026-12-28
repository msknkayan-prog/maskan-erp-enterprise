// @ts-nocheck
'use client';
import {uploadContractAttachment,deleteContractAttachment} from '../lib/contract-attachment-upload.mjs';
import ContractAttachmentActions from './contract-attachment-actions';
import {useRef,useState} from 'react';

// Use the existing scoped upload/download APIs. A supplemental document is
// always a contract_appendix, never a replacement or a financial adjustment.
export default function ContractAppendixCell({targetId,review=false,documents=[],editable=false,disabled=false,onReload,onDeleteReload=onReload,subject='',documentType='contract_appendix'}){
 const inputRef=useRef(null),inFlight=useRef(false);
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[filesOpen,setFilesOpen]=useState(false),[removed,setRemoved]=useState([]);
 const primary=documentType==='contract',label=primary?'العقد':'الملحق',plural=primary?'عقود أساسية':'ملحقات';
 const files=documents.filter(d=>d.document_type===documentType&&!d.deleted_at&&!removed.includes(d.id));
 const upload=async filesToUpload=>{
  if(!editable||disabled||inFlight.current||!targetId||!filesToUpload.length)return;
  inFlight.current=true;setBusy('upload');setError('');setNotice('');
  let saved=0,duplicates=0;
  try{
   for(const file of filesToUpload){
    const params=new URLSearchParams({action:review?'upload_import_review':'upload',[review?'review_id':'contract_id']:targetId,name:file.name,document_type:documentType});
    const result=await uploadContractAttachment(file,params);
    if(result.duplicate)duplicates++;else saved++;
   }
   if(saved||duplicates)setNotice((saved?'تم حفظ '+saved+' مرفق':'')+(saved&&duplicates?' · ':'')+(duplicates?duplicates+' ملف مرفق سابقًا':''));
  }catch(e){
   setError((saved?'تم حفظ '+saved+' مرفق قبل التعذر. ':'')+(e.name==='TimeoutError'?'انتهت مهلة الطلب؛ حدّث السجل قبل إعادة المحاولة.':e.message||'تعذر حفظ المرفق'));
  }finally{
   try{await onReload?.()}catch{setError('تعذر تحديث القائمة؛ حدّث السجل للتحقق من الملفات المحفوظة.')}
   inFlight.current=false;setBusy('');
  }
 };
 const remove=async doc=>{
  if(!editable||disabled||inFlight.current||!targetId||!files.some(d=>d.id===doc.id))return;
  if(!window.confirm('حذف المرفق «'+doc.name+'» من العقد '+subject+'؟ لن يُحذف العقد أو تتغير بياناته ومستحقاته.'))return;
  inFlight.current=true;setBusy('delete');setError('');setNotice('');
  try{
   await deleteContractAttachment({targetId,documentId:doc.id,review});
   setRemoved(prev=>[...prev,doc.id]);setNotice('تم حذف المرفق فقط.');
   try{await onDeleteReload?.()}catch{setError('حُذف المرفق، لكن تعذر تحديث السجل؛ حدّث الصفحة.')}
  }catch(e){setError(e.name==='TimeoutError'?'انتهت مهلة الطلب؛ حدّث السجل للتحقق قبل إعادة المحاولة.':e.message||'تعذر حذف المرفق')}
  finally{inFlight.current=false;setBusy('')}
 };
 return <div className="cf-contract-inline cf-contract-attachments">
  <small style={{color:files.length?'#285143':'#777'}}>{files.length?files.length+' '+plural:'غير مرفق'}</small>
  {files.length>0&&<>{files.length>1&&<button type="button" aria-expanded={filesOpen} onClick={()=>setFilesOpen(v=>!v)} style={{whiteSpace:'nowrap',color:'#285143'}}>{filesOpen?'إخفاء الملفات':'عرض الملفات ('+files.length+')'}</button>}{(files.length===1||filesOpen)&&<span className="cf-contract-inline cf-contract-file-links">{files.map(d=><ContractAttachmentActions key={d.id} document={d} review={review} onError={setError} onDelete={editable?remove:null} deleteDisabled={disabled||!!busy}/>)}</span>}</>}
  {editable&&<><input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg" multiple hidden disabled={disabled||busy} aria-label={'اختيار '+label+' '+subject} onChange={e=>{const selected=Array.from(e.target.files||[]);e.target.value='';upload(selected)}}/><button type="button" disabled={disabled||busy} aria-label={'إرفاق '+label+' '+subject} onClick={()=>inputRef.current?.click()} style={{whiteSpace:'nowrap',fontSize:12}}>{busy==='upload'?'جارٍ الرفع…':busy==='delete'?'جارٍ الحذف…':'+ إرفاق '+label}</button></>}
  {notice&&<small role="status" title={notice} style={{color:'#285143'}}>{notice}</small>}{error&&<small role="alert" title={error} style={{color:'#a52a2a'}}>{error}</small>}
 </div>;
}
