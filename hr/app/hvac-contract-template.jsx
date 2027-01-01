'use client';
import {useState} from 'react';
import {zipSync,unzipSync,strFromU8,strToU8} from 'fflate';
import {initialContract,contractTotals,contractValues,fillContractXml,textFields,numericFields,HVAC_COMPANY} from '../lib/hvac-contract.mjs';
export default function HvacContractTemplate({company,project,issuer}){
 const [open,setOpen]=useState(false),[form,setForm]=useState(()=>initialContract(project,issuer)),[error,setError]=useState(''),[busy,setBusy]=useState(false),[success,setSuccess]=useState('');
 if(company!==HVAC_COMPANY)return null;
 const update=(k,v)=>{setForm(f=>({...f,[k]:v}));setError('');setSuccess('');};
 const payment=(i,k,v)=>{setForm(f=>({...f,payments:f.payments.map((p,j)=>j===i?{...p,[k]:v}:p)}));setError('');setSuccess('');};
 let totals=null;try{totals=contractTotals(form).display}catch{}
 async function generate(e){e.preventDefault();setError('');setSuccess('');let values;try{values=contractValues(form)}catch(e){setError(e.message);return;}
 if(!confirm('تأكيد مراجعة بيانات العقد والمبلغ كتابةً وجدول الدفعات والشروط الواردة بالقالب قبل تنزيله؟'))return;
 setBusy(true);try{
 const r=await fetch('/api/hvac-contract-template?company='+encodeURIComponent(company),{cache:'no-store'});
 if(!r.ok){const b=await r.json();throw Error(b.error||'تعذر تحميل القالب');}
 const files=unzipSync(new Uint8Array(await r.arrayBuffer()));if(!files['word/document.xml'])throw Error('ملف القالب غير صالح');
 files['word/document.xml']=strToU8(fillContractXml(strFromU8(files['word/document.xml']),values));
 const bytes=zipSync(files,{level:6});const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));const a=document.createElement('a');a.href=url;a.download='عقد تكييف - '+form.NUMBER.replace(/[\\/:*?"<>|]/g,'-')+'.docx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);setSuccess('تم تجهيز ملف Word على ورقة العقد الأصلية. افتحه للطباعة أو الحفظ PDF بعد المراجعة.');
 }catch(e){setError(e.message||'تعذر إنشاء العقد')}finally{setBusy(false);}}
 function fields(entries){return <div className="mep-fields">{entries.map(([k,label])=><label key={k}>{label}<input maxLength={500} value={form[k]||''} onChange={e=>update(k,e.target.value)} disabled={busy} required/></label>)}</div>;}
 return <div className="mep-block">
 <div className="mep-heading"><div><h3>عقود أعمال التكييف — المعايير العصرية</h3><p>إنشاء عقد توريد وتركيب باستخدام نموذج Word المعتمد بنفس ورقته وشعاره وبنوده الأصلية.</p></div><button className="primary" type="button" onClick={()=>setOpen(v=>!v)}>{open?'− إغلاق نموذج العقد':'+ إنشاء عقد تكييف'}</button></div>
 {open&&<form dir="rtl" onSubmit={generate} autoComplete="off"><p>بيانات الإدخال تخص ملف العقد الجديد فقط؛ لا تُحفظ في سجل العقود تلقائيًا. قيمة البيع مستقلة عن تقدير التكلفة.</p>
 <h4>بيانات العقد والمشروع</h4>{fields(textFields.slice(0,8))}
 <h4>الطرف الأول — العميل</h4>{fields(textFields.slice(8,17))}
 <h4>الطرف الثاني — شركة المعايير العصرية</h4>{fields(textFields.slice(17,24))}
 <h4>قيمة العقد وشروطه</h4><div className="mep-fields">{numericFields.map(([k,label])=><label key={k}>{label}<input type="number" min="0" step={['duration','paymentWindow','warranty'].includes(k)?'1':'0.01'} inputMode="decimal" value={form[k]} onChange={e=>update(k,e.target.value)} disabled={busy} required/></label>)}</div>
 {fields(textFields.slice(24))}
 <div className="mep-kpis">{[['قبل الضريبة',totals?.net],['الضريبة',totals?.vat],['شامل الضريبة',totals?.total]].map(([label,value])=><div className="mep-kpi" key={label}><span>{label}</span><strong>{value||'—'}</strong><small>ريال سعودي</small></div>)}</div>
 <h4>جدول الدفعات</h4><div className="mep-table-scroll"><table><thead><tr><th>الوصف</th><th>أيام الإنجاز</th><th>النسبة (%)</th><th>القيمة (ر.س)</th></tr></thead><tbody>{form.payments.map((p,i)=><tr key={i}><td><input aria-label={'وصف الدفعة '+(i+1)} value={p.description} maxLength={500} disabled={busy} required onChange={e=>payment(i,'description',e.target.value)}/></td><td><input aria-label={'أيام الدفعة '+(i+1)} type="number" value={p.days} min="0" step="1" disabled={busy} required onChange={e=>payment(i,'days',e.target.value)}/></td><td><input aria-label={'نسبة الدفعة '+(i+1)} type="number" min="0" max="100" step=".01" value={p.percent} disabled={busy} required onChange={e=>payment(i,'percent',e.target.value)}/></td><td dir="ltr">{totals?.amounts[i]||'—'}</td></tr>)}</tbody></table></div>
 <p>يجب إكمال نسب الدفعات إلى 100% ومطابقة مجموع الأيام لمدة التنفيذ. راجع النص والمبلغ كتابةً قبل التوقيع.</p>
 {error&&<p className="mep-error" role="alert">{error}</p>}{success&&<p role="status">{success}</p>}
 <button className="primary" type="submit" disabled={busy}>{busy?'جار تجهيز العقد…':'تنزيل عقد Word جاهز للطباعة'}</button>
 </form>}</div>;
}
