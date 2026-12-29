// @ts-nocheck
'use client';
import {useId} from 'react';
import ContractAttachmentActions from './contract-attachment-actions';

import {ADDENDUM_MAX,appendAddendumTemplate} from '../lib/contract-addendum-details.mjs';
export default function ContractAddendumSection({value='',onChange,documents=[],review=false,editable=true,disabled=false,onUpload,onDelete,onError}){
 const id=useId(),text=String(value??'');
 const files=documents.filter(d=>d.document_type==='contract_appendix'&&!d.deleted_at);
 return <section className="cf-full cf-addendum-section" aria-labelledby={id+'-heading'} style={{border:'1px solid #d9d2bb',borderRadius:8,margin:'8px 0 12px',padding:12,gridColumn:'1/-1',background:'#fff'}}>
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:6,marginBottom:8}}>
   <h4 id={id+'-heading'} style={{margin:0,color:'#586744'}}>بيانات ملحق العقد ومرفقاته</h4>
   <small style={{color:'#586744',fontWeight:600}}>{files.length} مرفق محفوظ · اختياري</small>
  </div>
  <div className="cf-form" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))',gap:12,alignItems:'start'}}>
   <div style={{display:'grid',gap:5,minWidth:0}}>
    <label htmlFor={id+'-details'}>بيانات ملحق العقد (الرقم، التاريخ، القيمة، نطاق الأعمال والشروط)</label>
    <textarea id={id+'-details'} aria-label="بيانات ملحق العقد" value={text} maxLength={ADDENDUM_MAX} rows={5} disabled={!editable||disabled} onChange={e=>onChange(e.target.value)} placeholder={'رقم الملحق: …\nتاريخ الملحق: …\nالقيمة قبل الضريبة: … ر.س\nوصف الأعمال وشروط الدفعات: …'} style={{width:'100%',resize:'vertical',boxSizing:'border-box'}}/>
    {editable&&<div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6,flexWrap:'wrap'}}><button type="button" disabled={disabled||appendAddendumTemplate(text)===text} onClick={()=>onChange(appendAddendumTemplate(text))}>+ إضافة نموذج بيانات ملحق</button><small>{text.length}/{ADDENDUM_MAX}</small></div>}
    <small style={{color:'#6c674e'}}>توثيق فقط. القيمة والشروط المدونة هنا لا تُعدِّل قيمة العقد أو المطالبات تلقائيًا؛ تعتمد ماليًا من سجل الأعمال الإضافية أو الخصومات.</small>
   </div>
   <div style={{display:'grid',gap:8,minWidth:0,border:'1px solid #e4e1d3',borderRadius:6,padding:9,background:'#fafbf8'}}>
    <strong>مرفقات ملحق العقد</strong>
    {editable&&onUpload&&<label>إرفاق ملحق العقد (اختياري)<input type="file" aria-label="إرفاق ملحق العقد" accept=".pdf,.png,.jpg,.jpeg" multiple disabled={disabled} onChange={e=>{const selected=Array.from(e.target.files||[]);e.target.value='';if(selected.length)onUpload(selected)}}/><small>PDF أو JPG/PNG، حتى 25 ميجابايت لكل ملف.</small></label>}
    {!onUpload&&editable&&<small>يمكن إضافة الملفات بعد حفظ العقد وفتح نافذة مراجعته.</small>}
    {files.length?<div style={{display:'grid',gap:6}}>{files.map(d=><div key={d.id} style={{border:'1px solid #e0ddd0',borderRadius:6,padding:7,background:'#fff',overflowWrap:'anywhere'}}><ContractAttachmentActions document={d} review={review} onError={onError} onDelete={editable?onDelete:null} deleteDisabled={disabled}/></div>)}</div>:<small>لا توجد مرفقات ملحق محفوظة.</small>}
   </div>
  </div>
 </section>;
}
