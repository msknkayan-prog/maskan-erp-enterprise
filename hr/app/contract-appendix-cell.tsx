// @ts-nocheck
'use client';
import {uploadContractAttachment,handleAttachmentDownload} from '../lib/contract-attachment-upload.mjs';
import {useRef,useState} from 'react';

// Use the existing scoped upload/download APIs. A supplemental document is
// always a contract_appendix, never a replacement or a financial adjustment.
export default function ContractAppendixCell({targetId,review=false,documents=[],editable=false,disabled=false,onReload,subject='',documentType='contract_appendix'}){
 const inputRef=useRef(null),inFlight=useRef(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[filesOpen,setFilesOpen]=useState(false);
 const primary=documentType==='contract',label=primary?'العقد':'الملحق',plural=primary?'عقود أساسية':'ملحقات';
 const files=documents.filter(d=>d.document_type===documentType);
 const upload=async filesToUpload=>{
  if(!editable||disabled||inFlight.current||!targetId||!filesToUpload.length)return;
  inFlight.current=true;setBusy(true);setError('');setNotice('');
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
   inFlight.current=false;setBusy(false);
  }
 };
 const downloadKey=review?'import_download':'download';
 return <div className="cf-contract-inline cf-contract-attachments">
  <small style={{color:files.length?'#285143':'#777'}}>{files.length?files.length+' '+plural:'غير مرفق'}</small>
  {files.length>0&&<><button type="button" aria-expanded={filesOpen} onClick={()=>setFilesOpen(v=>!v)} style={{whiteSpace:'nowrap',color:'#285143'}}>{filesOpen?'إخفاء الملفات':'عرض الملفات ('+files.length+')'}</button>{filesOpen&&<span className="cf-contract-inline cf-contract-file-links">{files.map(d=><a key={d.id} href={'/api/client-finance?'+downloadKey+'='+encodeURIComponent(d.id)} onClick={e=>handleAttachmentDownload(e,new URLSearchParams({[downloadKey]:d.id}),setError)} target="_blank" rel="noopener noreferrer">{d.name}</a>)}</span>}</>}
  {editable&&<><input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg" multiple hidden disabled={disabled||busy} aria-label={'اختيار '+label+' '+subject} onChange={e=>{const selected=Array.from(e.target.files||[]);e.target.value='';upload(selected)}}/><button type="button" disabled={disabled||busy} aria-label={'إرفاق '+label+' '+subject} onClick={()=>inputRef.current?.click()} style={{whiteSpace:'nowrap',fontSize:12}}>{busy?'جارٍ الرفع…':'+ إرفاق '+label}</button></>}
  {notice&&<small role="status" style={{color:'#285143'}}>{notice}</small>}{error&&<small role="alert" style={{color:'#a52a2a'}}>{error}</small>}
 </div>;
}
