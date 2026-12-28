// @ts-nocheck
'use client';
import {uploadContractAttachment,deleteContractAttachment} from '../lib/contract-attachment-upload.mjs';
import ContractAttachmentActions from './contract-attachment-actions';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

// A missing primary contract is actionable; an empty optional appendix is not.
const attachmentTheme=(primary,count)=>count>0?{state:'attached',color:'#17613b',border:'#79a98a',background:'#e8f5ec',countBackground:'#cfe8d6'}:primary?{state:'missing',color:'#a51c26',border:'#d58b90',background:'#fff0f1',countBackground:'#f7d0d4'}:{state:'optional',color:'#6d674f',border:'#d7cbaa',background:'#fffdf7',countBackground:'#f1ebda'};

// Use the existing scoped upload/download APIs. A supplemental document is
// always a contract_appendix, never a replacement or a financial adjustment.
export default function ContractAppendixCell({targetId,review=false,documents=[],editable=false,disabled=false,onReload,onDeleteReload=onReload,subject='',documentType='contract_appendix'}){
 const inputRef=useRef(null),inFlight=useRef(false),triggerRef=useRef(null),dialogRef=useRef(null),closeRef=useRef(null);
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[filesOpen,setFilesOpen]=useState(false),[removed,setRemoved]=useState([]);
 const primary=documentType==='contract',label=primary?'العقد':'الملحق',buttonLabel=primary?'العقود':'ملحق العقد',dialogLabel=primary?'العقود الأساسية':'ملحقات العقد';
 const files=documents.filter(d=>d.document_type===documentType&&!d.deleted_at&&!removed.includes(d.id));
 const theme=attachmentTheme(primary,files.length);
 const closeFiles=()=>{if(inFlight.current)return;setFilesOpen(false);requestAnimationFrame(()=>triggerRef.current?.focus())};
 useEffect(()=>{
  if(!filesOpen)return;
  closeRef.current?.focus();
  const onKey=e=>{
   const dialogs=Array.from(window.document.querySelectorAll('[role="dialog"][aria-modal="true"]'));
   if(dialogs.at(-1)!==dialogRef.current)return; // The attachment preview has its own Escape handler.
   if(e.key==='Escape'){e.preventDefault();closeFiles();return;}
   if(e.key==='Tab'){
    const nodes=Array.from(dialogRef.current?.querySelectorAll('button:not([disabled]),a[href],input:not([hidden]):not([disabled]),[tabindex="0"]')||[]);
    if(!nodes.length)return;
    const first=nodes[0],last=nodes.at(-1),active=window.document.activeElement;
    if(e.shiftKey&&(active===first||!dialogRef.current?.contains(active))){e.preventDefault();last.focus()}
    else if(!e.shiftKey&&(active===last||!dialogRef.current?.contains(active))){e.preventDefault();first.focus()}
   }
  };
  window.addEventListener('keydown',onKey);
  return ()=>window.removeEventListener('keydown',onKey);
 },[filesOpen]);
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
 // Render only a compact count button in the register cell; the portal is
 // outside the scrollable/sticky table and does not change its row or column size.
 return <div className="cf-contract-inline cf-contract-attachments">
  <button ref={triggerRef} type="button" aria-haspopup="dialog" aria-expanded={filesOpen} aria-label={buttonLabel+' '+subject+' ('+files.length+')'} data-attachment-state={theme.state} title={files.length?files.length+' مرفق محفوظ':primary?'العقد الأساسي غير مرفق':'لا يوجد ملحق (اختياري)'} onClick={()=>{setError('');setNotice('');setFilesOpen(true)}} style={{whiteSpace:'nowrap',display:'inline-flex',gap:5,alignItems:'center',justifyContent:'center',fontSize:12,padding:'4px 8px',color:theme.color,borderColor:theme.border,background:theme.background}}>
   <span>{buttonLabel}</span><span aria-hidden="true" style={{fontWeight:700,minWidth:17,textAlign:'center',borderRadius:4,padding:'0 3px',background:theme.countBackground}}>{files.length}</span>
  </button>
  {filesOpen&&createPortal(<div className="client-finance cf-overlay" dir="rtl" role="presentation" style={{position:'fixed',inset:0,zIndex:99998,display:'grid',placeItems:'center',padding:12,background:'rgba(20,30,23,.55)',overflow:'auto'}} onClick={e=>{if(e.target===e.currentTarget&&!busy)closeFiles()}}>
   <section ref={dialogRef} role="dialog" aria-modal="true" aria-label={dialogLabel+' — '+subject} style={{background:'#fff',border:'1px solid #c4b27d',borderRadius:12,boxShadow:'0 18px 50px #101a1744',width:'min(680px,100%)',maxHeight:'min(84dvh,760px)',display:'flex',flexDirection:'column',overflow:'hidden',color:'#283b32'}}>
    <header style={{background:'#f6efd8',borderBottom:'1px solid #dfd1a8',padding:'12px 16px',display:'flex',alignItems:'center',justifyContent:'space-between',gap:10}}>
     <div style={{minWidth:0}}><strong style={{display:'block',fontSize:17}}>{dialogLabel} ({files.length})</strong><small style={{color:'#6d674f',overflowWrap:'anywhere'}}>رقم العقد: {subject||'—'}</small></div>
     <button type="button" ref={closeRef} disabled={!!busy} onClick={closeFiles}>إغلاق</button>
    </header>
    <div style={{padding:16,overflowY:'auto',minHeight:0,display:'grid',gap:10}}>
     {editable&&<div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',justifyContent:'space-between'}}>
      <input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg" multiple hidden disabled={disabled||!!busy} aria-label={'اختيار '+label+' '+subject} onChange={e=>{const selected=Array.from(e.target.files||[]);e.target.value='';upload(selected)}}/>
      <button type="button" className="cf-primary" disabled={disabled||!!busy} aria-label={'إرفاق '+label+' '+subject} onClick={()=>inputRef.current?.click()}>{busy==='upload'?'جارٍ الرفع…':busy==='delete'?'جارٍ الحذف…':'+ إرفاق '+label}</button><small style={{color:'#777'}}>PDF أو صورة</small>
     </div>}
     {notice&&<div role="status" style={{color:'#285143',background:'#edf5ef',padding:8,borderRadius:6,whiteSpace:'normal'}}>{notice}</div>}
     {error&&<div role="alert" style={{color:'#a52a2a',background:'#fff0ef',padding:8,borderRadius:6,whiteSpace:'normal'}}>{error}</div>}
     {files.length?<div className="cf-contract-inline cf-contract-file-links" style={{display:'grid',gap:8,whiteSpace:'normal'}}>
      {files.map(d=><div key={d.id} style={{border:'1px solid #e0ddd0',borderRadius:8,padding:10,background:'#fafbf8'}}><ContractAttachmentActions document={d} review={review} onError={setError} onDelete={editable?remove:null} deleteDisabled={disabled||!!busy}/></div>)}
     </div>:<div style={{padding:'24px 12px',background:'#fafaf7',border:'1px dashed #d5cbb0',borderRadius:8,textAlign:'center',color:'#777'}}>لا توجد مرفقات محفوظة.</div>}
    </div>
   </section>
  </div>,window.document.body)}
 </div>;
}
