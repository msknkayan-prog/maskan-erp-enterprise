// @ts-nocheck
'use client';
import {useEffect,useRef,useState} from 'react';
import {CloudUpload,Download,FileText,Trash2} from 'lucide-react';
import {attachmentUrl,loadLeaveAttachments,uploadLeaveAttachment,deleteLeaveAttachment} from '../lib/leave-attachments.mjs';

// This control only writes files for the exact leave record. It never submits
// the surrounding amendment or modifies the current approval stage.
export default function LeaveAmendmentAttachments({record,medicalOnly=false,readOnly=false,notify=()=>{},onBusy=()=>{},requestLabel='طلب الإجازة',uploadOnly=false,refreshKey=0}){
 const inputRef=useRef(null),running=useRef(false),mounted=useRef(true);
 const [files,setFiles]=useState([]),[loading,setLoading]=useState(true),[listError,setListError]=useState(''),[uploadError,setUploadError]=useState(''),[notice,setNotice]=useState(''),[progress,setProgress]=useState(null),[attempt,setAttempt]=useState(0),[deleting,setDeleting]=useState('');
 useEffect(()=>{
  mounted.current=true;const controller=new AbortController();setLoading(true);setListError('');
  loadLeaveAttachments(record,controller.signal).then(list=>{if(!controller.signal.aborted)setFiles(list)}).catch(error=>{if(!controller.signal.aborted)setListError(error.message||'تعذر قراءة المرفقات')}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>{mounted.current=false;controller.abort()};
 },[record,attempt,refreshKey]);
 const remove=async file=>{
  if(readOnly||running.current||!file.canDelete)return;
  if(!window.confirm('هل تريد حذف المرفق «'+file.name+'»؟ لن يتم حذف الطلب.'))return;
  running.current=true;onBusy(true);setDeleting(file.id);setNotice('');setUploadError('');
  try{await deleteLeaveAttachment(record,file.id);if(mounted.current){setFiles(prev=>prev.filter(f=>f.id!==file.id));setNotice('تم حذف المرفق.');setAttempt(n=>n+1);notify('تم حذف المرفق.');}}
  catch(e){if(mounted.current)setUploadError(e.message||'تعذر حذف المرفق.');}
  finally{running.current=false;onBusy(false);if(mounted.current)setDeleting('');}
 };
 const upload=async selected=>{
  if(readOnly||running.current||!record||!selected.length)return;
  running.current=true;onBusy(true);setNotice('');setUploadError('');setProgress({done:0,total:selected.length});
  let saved=0;const failed=[];
  try{
   for(let i=0;i<selected.length;i++){
    const file=selected[i];
    if(mounted.current)setProgress({done:i,total:selected.length});
    try{const result=await uploadLeaveAttachment(record,file,medicalOnly);saved++;
     if(mounted.current)setFiles(previous=>previous.some(x=>x.id===result.id)?previous:[{id:result.id,name:file.name,mime:file.type,size:file.size},...previous]);
    }catch(error){failed.push(file.name+': '+(error.name==='TimeoutError'?'انتهت مهلة الرفع؛ تأكد من قائمة الملفات قبل إعادة المحاولة.':error.message||'تعذر رفع الملف'));}
   }
   if(!mounted.current)return;
   if(saved){const message='تم حفظ '+saved+' من '+selected.length+' ملف';setNotice(message);notify(message);}
   if(failed.length)setUploadError(failed.join('\n'));
   setLoading(true);setListError('');
   try{const list=await loadLeaveAttachments(record,AbortSignal.timeout(15000));if(mounted.current)setFiles(list)}catch(error){if(mounted.current)setListError(error.message||'تعذر تحديث القائمة')}
  }finally{running.current=false;onBusy(false);if(mounted.current){setProgress(null);setLoading(false);}}
 };
 return <section className="attachments no-print" aria-label={"مرفقات "+requestLabel} style={{border:'1px solid #d7d4c6',borderRadius:8,padding:12,margin:'10px 0',background:'#f8faf7'}}>
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:6}}><h3 style={{margin:0,color:'#586744'}}>إرفاق الملفات والمستندات</h3><small>{files.length} مرفق محفوظ</small></div>
  <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',marginTop:8}}>
   {!readOnly&&<><input ref={inputRef} hidden type="file" multiple accept={medicalOnly?'application/pdf,image/png,image/jpeg,image/webp,.pdf,.png,.jpg,.jpeg,.webp':undefined} disabled={!!progress||!!deleting} aria-label={medicalOnly?'اختيار المستندات الطبية':'اختيار ملفات الطلب'} onChange={e=>{const selected=Array.from(e.target.files||[]);e.target.value='';void upload(selected)}}/><button type="button" className="primary" disabled={!!progress||!!deleting} onClick={()=>inputRef.current?.click()}><CloudUpload size={16}/>{progress?'جارٍ رفع '+(progress.done+1)+' / '+progress.total:medicalOnly?'إضافة مرفق طبي':'إضافة مرفق'}</button></>}
   <small>{medicalOnly?'PDF أو صورة':'يمكن اختيار عدة ملفات'} · حتى 4 ميجابايت لكل ملف</small>
  </div>
  {notice&&<p role="status" style={{color:'#28643d',margin:'6px 0'}}>{notice}</p>}
  {uploadError&&<p role="alert" className="error-box" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',margin:'6px 0'}}>{uploadError}</p>}
  {listError&&<div role="alert" className="error-box" style={{margin:'6px 0'}}>{listError} <button type="button" disabled={!!progress||!!deleting} onClick={()=>setAttempt(n=>n+1)}>تحديث قائمة الملفات</button></div>}
  {!uploadOnly&&(loading&&!files.length?<small role="status">جارٍ تحميل المرفقات…</small>:!files.length&&!listError?<small>لم تُرفق ملفات بهذا الطلب بعد.</small>:null)}
  {!uploadOnly&&files.length>0&&<div style={{display:'grid',gap:5,marginTop:8}}>{files.map(file=><div key={file.id} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,padding:'6px 8px',background:'#fff',border:'1px solid #e3e1d3',borderRadius:5}}><span style={{display:'flex',alignItems:'center',gap:5,minWidth:0,overflowWrap:'anywhere'}}><FileText size={15}/>{file.name}</span><a href={attachmentUrl(file.id)} download={file.name} className="btn" style={{whiteSpace:'nowrap'}}><Download size={14}/> تنزيل</a>{!readOnly&&file.canDelete===true&&<button type="button" disabled={!!progress||!!deleting} aria-label={'حذف المرفق '+file.name} style={{color:'#a61b1b',borderColor:'#c78b8b',background:'#fff5f5'}} onClick={()=>remove(file)}><Trash2 size={14}/>{deleting===file.id?'جارٍ الحذف…':'حذف'}</button>}</div>)}</div>}
  <small style={{display:'block',marginTop:6,color:'#6b674f'}}>تحفظ المرفقات على الطلب الحالي مباشرة دون اعتماده أو تغيير بياناته.</small>
 </section>;
}
