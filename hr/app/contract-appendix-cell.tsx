// @ts-nocheck
'use client';
import {useRef,useState} from 'react';

// Use the existing scoped upload/download APIs. A supplemental document is
// always a contract_appendix, never a replacement or a financial adjustment.
export default function ContractAppendixCell({targetId,review=false,documents=[],editable=false,disabled=false,onReload,subject=''}){
 const inputRef=useRef(null),inFlight=useRef(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const files=documents.filter(d=>d.document_type==='contract_appendix');
 const upload=async filesToUpload=>{
  if(!editable||disabled||inFlight.current||!targetId||!filesToUpload.length)return;
  inFlight.current=true;setBusy(true);setError('');setNotice('');
  let saved=0,duplicates=0;
  try{
   for(const file of filesToUpload){
    if(!file.size||file.size>8388608)throw Error('الملف '+file.name+' فارغ أو يتجاوز 8 ميجابايت');
    if(!/\.(pdf|png|jpe?g)$/i.test(file.name))throw Error('يسمح بإرفاق PDF أو صورة JPG/PNG فقط');
    const mime=file.type||(/\.pdf$/i.test(file.name)?'application/pdf':/\.png$/i.test(file.name)?'image/png':'image/jpeg');
    const params=new URLSearchParams({action:review?'upload_import_review':'upload',[review?'review_id':'contract_id']:targetId,name:file.name,document_type:'contract_appendix'});
    const response=await fetch('/api/client-finance?'+params,{method:'POST',headers:{'Content-Type':mime},body:file,signal:AbortSignal.timeout(45000)});
    const result=await response.json();if(!response.ok||!result.ok)throw Error(result.error||'تعذر حفظ الملحق');
    if(result.duplicate)duplicates++;else saved++;
   }
   if(saved||duplicates)setNotice((saved?'تم حفظ '+saved+' ملحق':'')+(saved&&duplicates?' · ':'')+(duplicates?duplicates+' ملف مرفق سابقًا':''));
  }catch(e){
   setError((saved?'تم حفظ '+saved+' ملحق قبل التعذر. ':'')+(e.name==='TimeoutError'?'انتهت مهلة الطلب؛ حدّث السجل قبل إعادة المحاولة.':e.message||'تعذر إرفاق الملحق'));
  }finally{
   try{await onReload?.()}catch{setError('تعذر تحديث القائمة؛ حدّث السجل للتحقق من الملفات المحفوظة.')}
   inFlight.current=false;setBusy(false);
  }
 };
 const downloadKey=review?'import_download':'download';
 return <div style={{display:'grid',gap:5,minWidth:145,maxWidth:245,whiteSpace:'normal'}}>
  <small style={{color:files.length?'#285143':'#777'}}>{files.length?files.length+' ملحق محفوظ':'لا توجد ملحقات'}</small>
  {files.length>0&&<details><summary style={{cursor:'pointer',color:'#285143'}}>عرض الملفات ({files.length})</summary><ul style={{paddingInlineStart:16,margin:'4px 0',overflowWrap:'anywhere'}}>{files.map(d=><li key={d.id}><a href={'/api/client-finance?'+downloadKey+'='+encodeURIComponent(d.id)} target="_blank" rel="noopener noreferrer">{d.name}</a></li>)}</ul></details>}
  {editable&&<><input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg" multiple hidden disabled={disabled||busy} aria-label={'اختيار ملحق العقد '+subject} onChange={e=>{const selected=Array.from(e.target.files||[]);e.target.value='';upload(selected)}}/><button type="button" disabled={disabled||busy} aria-label={'إرفاق ملحق العقد '+subject} onClick={()=>inputRef.current?.click()} style={{whiteSpace:'nowrap',fontSize:12}}>{busy?'جارٍ رفع الملحق…':'+ إرفاق ملحق'}</button></>}
  {notice&&<small role="status" style={{color:'#285143'}}>{notice}</small>}{error&&<small role="alert" style={{color:'#a52a2a',overflowWrap:'anywhere'}}>{error}</small>}
 </div>;
}
