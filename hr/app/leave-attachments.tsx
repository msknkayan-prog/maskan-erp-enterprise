// @ts-nocheck
'use client';
import {useEffect,useState} from 'react';
import {Download,FileText,Trash2,X} from 'lucide-react';
import LeaveAmendmentAttachments from './leave-amendment-attachments';
import {attachmentUrl,canPreviewAttachment,loadLeaveAttachments,loadAttachmentPreview,deleteLeaveAttachment} from '../lib/leave-attachments.mjs';

export default function LeaveAttachments({row,employeeName,onClose,canUpload=false,notify,requestLabel='طلب الإجازة'}){
 const [files,setFiles]=useState([]);
 const [uploadBusy,setUploadBusy]=useState(false);
 const [deleting,setDeleting]=useState('');
 const [deleteError,setDeleteError]=useState('');
 const [deleteNotice,setDeleteNotice]=useState('');
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [attempt,setAttempt]=useState(0);
 const [selected,setSelected]=useState(null);
 const [preview,setPreview]=useState(null);
 const [previewError,setPreviewError]=useState('');
 const [previewLoading,setPreviewLoading]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  setLoading(true);setError('');setFiles([]);setSelected(null);
  loadLeaveAttachments(row.id,controller.signal).then(list=>{
   if(!controller.signal.aborted)setFiles(list);
  }).catch(e=>{if(!controller.signal.aborted)setError(e.message||'تعذر تحميل المرفقات.');})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return ()=>controller.abort();
 },[row.id,attempt]);
 useEffect(()=>{
  setPreview(null);setPreviewError('');setPreviewLoading(Boolean(selected));
  if(!selected)return;
  const controller=new AbortController();let url='';
  loadAttachmentPreview(selected,controller.signal).then(blob=>{
   if(controller.signal.aborted)return;
   url=URL.createObjectURL(blob);
   setPreview({id:selected.id,url,mime:selected.mime,name:selected.name});
  }).catch(e=>{if(!controller.signal.aborted)setPreviewError(e.message||'تعذرت المعاينة.');})
   .finally(()=>{if(!controller.signal.aborted)setPreviewLoading(false);});
  return ()=>{controller.abort();if(url)URL.revokeObjectURL(url);};
 },[selected]);
 const remove=async file=>{
  if(!canUpload||!file.canDelete||uploadBusy||deleting)return;
  if(!window.confirm('هل تريد حذف المرفق «'+file.name+'»؟ سيتم حذف الملف فقط دون المساس بالطلب.'))return;
  setDeleting(file.id);setDeleteError('');setDeleteNotice('');
  try{await deleteLeaveAttachment(row.id,file.id);setFiles(prev=>prev.filter(f=>f.id!==file.id));if(selected?.id===file.id)setSelected(null);setDeleteNotice('تم حذف المرفق.');notify?.('تم حذف المرفق.');setAttempt(n=>n+1);}
  catch(e){setDeleteError(e.message||'تعذر حذف المرفق.');}
  finally{setDeleting('');}
 };
 return <div className="modal-backdrop no-print">
  <section className="modal" role="dialog" aria-modal="true" aria-label={"مرفقات "+requestLabel} dir="rtl" style={{width:'min(920px,96vw)',maxHeight:'92vh',overflowY:'auto'}} onKeyDown={e=>{if(e.key==='Escape'&&!uploadBusy&&!deleting)onClose()}}>
   <div className="modal-head">
    <div><h2>مرفقات {requestLabel}</h2><small>{[employeeName,row.company,row.code||row.data?.document_no].filter(Boolean).join(' · ')}</small></div>
    <button type="button" autoFocus disabled={uploadBusy||!!deleting} onClick={onClose} aria-label="إغلاق"><X size={18}/></button>
   </div>
   {canUpload&&<LeaveAmendmentAttachments record={row.id} requestLabel={requestLabel} medicalOnly={row.module==='leave'&&row.data?.leave_type==='sick'} uploadOnly readOnly={!!deleting} refreshKey={attempt} notify={notify} onBusy={busy=>{setUploadBusy(busy);if(!busy)setAttempt(n=>n+1)}}/>}
   {deleteError&&<div role="alert" className="error-box">{deleteError}</div>}
   {deleteNotice&&<p role="status" style={{color:'#28643d'}}>{deleteNotice}</p>}
   {loading?<p role="status">جارٍ تحميل المرفقات…</p>:error?<div role="alert" className="error-box">{error} <button type="button" onClick={()=>setAttempt(n=>n+1)}>إعادة المحاولة</button></div>:!files.length?<p role="status">لا توجد مرفقات مرتبطة بهذا الطلب.</p>:<>
    <p><b>عدد المرفقات: {files.length}</b></p>
    <div style={{display:'grid',gap:8}}>
     {files.map(file=><div key={file.id} style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8,padding:'10px 12px',border:'1px solid #d9d8cf',borderRadius:8}}>
      <FileText size={18}/><div style={{flex:'1 1 180px',minWidth:0,overflowWrap:'anywhere'}}><strong>{file.name}</strong><div><small>{Number.isFinite(Number(file.size))?Math.ceil(Number(file.size)/1024)+' كيلوبايت':''}{file.at?' · '+String(file.at).slice(0,10):''}</small></div></div>
      {canPreviewAttachment(file)?<button type="button" className={selected?.id===file.id?'primary':''} onClick={()=>setSelected({...file})}>معاينة</button>:<small>التنزيل فقط</small>}
      <a className="button-link" href={attachmentUrl(file.id)} download={file.name}><Download size={15}/>تحميل</a>
      {canUpload&&file.canDelete===true&&<button type="button" disabled={uploadBusy||!!deleting} aria-label={'حذف المرفق '+file.name} style={{color:'#a61b1b',borderColor:'#c78b8b',background:'#fff5f5'}} onClick={()=>remove(file)}><Trash2 size={15}/>{deleting===file.id?'جارٍ الحذف…':'حذف'}</button>}
     </div>)}
    </div>
    {selected&&<section aria-label="معاينة المرفق" style={{marginTop:16,border:'1px solid #d9d8cf',borderRadius:8,padding:10}}>
     <div className="tools" style={{justifyContent:'space-between',flexWrap:'wrap'}}><strong style={{overflowWrap:'anywhere'}}>{selected.name}</strong><button type="button" onClick={()=>setSelected(null)}>إغلاق المعاينة</button></div>
     {previewLoading&&<p role="status">جارٍ تجهيز المعاينة…</p>}
     {previewError&&<p role="alert">{previewError}</p>}
     {preview?.id===selected.id&&(preview.mime==='application/pdf'?<iframe title={'معاينة '+preview.name} src={preview.url} style={{border:0,width:'100%',height:'55vh'}}/>:<img src={preview.url} alt={preview.name} style={{display:'block',maxWidth:'100%',maxHeight:'55vh',objectFit:'contain',margin:'0 auto'}}/>)}
     {preview?.id===selected.id&&preview.mime==='application/pdf'&&<small>إذا لم يعرض المتصفح ملف PDF، استخدم زر التحميل.</small>}
    </section>}
   </>}
  </section>
 </div>;
}
