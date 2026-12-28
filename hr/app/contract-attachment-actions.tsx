// @ts-nocheck
'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {readContractAttachment,downloadContractAttachment} from '../lib/contract-attachment-upload.mjs';

// Both operations use the same authorized, chunked download API.
export default function ContractAttachmentActions({document,review=false,onError=()=>{},showName=true,onDelete=null,deleteDisabled=false}){
 const [preview,setPreview]=useState(null),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const alive=useRef(true),urlRef=useRef('');
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;if(urlRef.current)URL.revokeObjectURL(urlRef.current)}},[]);
 const close=()=>{if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current='';setPreview(null)};
 useEffect(()=>{if(!preview)return;const key=e=>{if(e.key==='Escape')close()};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[preview]);
 const params=()=>new URLSearchParams({[review?'import_download':'download']:document.id});
 const run=async action=>{
  if(busy)return;setBusy(action);setError('');
  try{
   if(action==='download')await downloadContractAttachment(params());
   else {
    const {blob,meta}=await readContractAttachment(params());
    if(!['application/pdf','image/png','image/jpeg'].includes(meta.mime))throw Error('المعاينة غير متاحة لهذا النوع؛ يرجى تنزيل الملف.');
    if(!alive.current)return;
    if(urlRef.current)URL.revokeObjectURL(urlRef.current);
    urlRef.current=URL.createObjectURL(blob);
    setPreview({url:urlRef.current,name:meta.name,mime:meta.mime});
   }
  }catch(e){if(alive.current){const message=e.message||'تعذر فتح المرفق';setError(message);onError(message)}}
  finally{if(alive.current)setBusy('')}
 };
 return <span className="cf-attachment-actions" style={{display:'inline-flex',flexWrap:'wrap',alignItems:'center',gap:4,maxWidth:340}}>
 {showName&&<span className="cf-attachment-file-name" title={document.name} style={{fontSize:11,overflowWrap:'anywhere',whiteSpace:'normal',width:'100%',color:'#285143'}}>{document.name}</span>}
 <button type="button" disabled={!!busy||deleteDisabled} aria-label={'معاينة '+document.name} onClick={()=>run('view')}>{busy==='view'?'جارٍ المعاينة…':'معاينة'}</button>
 <button type="button" disabled={!!busy||deleteDisabled} aria-label={'تنزيل '+document.name} onClick={()=>run('download')}>{busy==='download'?'جارٍ التنزيل…':'تنزيل'}</button>
 {typeof onDelete==='function'&&<button type="button" className="cf-delete-action" style={{color:'#a61b1b',borderColor:'#c78b8b',background:'#fff5f5'}} disabled={!!busy||deleteDisabled} aria-label={'حذف المرفق '+document.name} title="حذف المرفق فقط دون حذف العقد" onClick={()=>onDelete(document)}>حذف المرفق</button>}
 {error&&<small role="alert" title={error} style={{color:'#a61b1b',width:'100%',whiteSpace:'normal'}}>{error}</small>}
 {preview&&createPortal(<div className="cf-overlay" role="presentation" style={{zIndex:99999,position:'fixed',inset:0,background:'rgba(0,0,0,.65)',display:'grid',placeItems:'center'}}><div role="dialog" aria-modal="true" aria-label={'معاينة '+preview.name} dir="rtl" style={{width:'min(1100px,96vw)',height:'92vh',background:'#fff',borderRadius:10,padding:12,display:'flex',flexDirection:'column',gap:8}}><div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}><strong style={{flex:1,overflowWrap:'anywhere'}}>{preview.name}</strong><button type="button" onClick={()=>run('download')} disabled={!!busy}>تنزيل</button><button type="button" autoFocus onClick={close}>إغلاق</button></div>{preview.mime==='application/pdf'?<iframe title={preview.name} src={preview.url} style={{flex:1,width:'100%',border:'1px solid #ddd'}}/>:<div style={{flex:1,minHeight:0,overflow:'auto',textAlign:'center'}}><img src={preview.url} alt={preview.name} style={{maxWidth:'100%',height:'auto'}}/></div>}</div></div>,window.document.body)}
 </span>;
}
