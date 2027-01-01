'use client';
import {useState} from 'react';
import {zipSync,unzipSync,strFromU8,strToU8} from 'fflate';
import {fillContractXml} from '../lib/hvac-contract.mjs';
import {STRUCTURAL_COMPANY,initialStructuralContract,structuralTotals,structuralValues,projectFields,partyFields,numericFields} from '../lib/structural-contract.mjs';
export default function StructuralContractTemplate({company,project,issuer}){
 const [open,setOpen]=useState(false),[form,setForm]=useState(()=>initialStructuralContract(project,issuer)),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
 if(company!==STRUCTURAL_COMPANY)return null;
 const clear=()=>{setError('');setSuccess('');};
 const update=(k,v)=>{setForm(f=>({...f,[k]:v}));clear();};
 const payment=(i,k,v)=>{setForm(f=>({...f,payments:f.payments.map((p,j)=>i===j?{...p,[k]:v}:p)}));clear();};
 let totals=null;try{totals=structuralTotals(form).display;}catch{}
 const pct=form.payments.every(p=>p.percent!==''&&Number.isFinite(Number(p.percent)))?Math.round(form.payments.reduce((s,p)=>s+Number(p.percent),0)*100)/100:null;
 function fields(entries){return <div className="mep-fields">{entries.map(([k,label])=><label key={k}>{label}<input required maxLength={500} value={form[k]||''} disabled={busy} onChange={e=>update(k,e.target.value)}/></label>)}</div>;}
 async function generate(e){e.preventDefault();clear();let values;try{values=structuralValues(form);}catch(e){setError(e.message);return;}
 if(!confirm('تأكيد مراجعة بنود العقد والتمتير والضريبة والمدة وجدول الدفعات قبل تنزيل مسودة العقد؟'))return;
 setBusy(true);try{
 const r=await fetch('/api/structural-contract-template?company='+encodeURIComponent(company),{cache:'no-store'});
 if(!r.ok){const b=await r.json();throw Error(b.error||'تعذر تحميل القالب');}
 const files=unzipSync(new Uint8Array(await r.arrayBuffer()));if(!files['word/document.xml'])throw Error('ملف القالب غير صالح');
 files['word/document.xml']=strToU8(fillContractXml(strFromU8(files['word/document.xml']),values));
 const bytes=zipSync(files,{level:6});const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));const a=document.createElement('a');
 a.href=url;a.download='عقد مصنعية عظم بدون مواد - '+form.NUMBER.replace(/[\\/:*?"<>|]/g,'-')+'.docx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
 setSuccess('تم تجهيز مسودة Word. افتحها للمراجعة والطباعة أو الحفظ بصيغة PDF.');
 }catch(e){setError(e.message||'تعذر إنشاء العقد');}finally{setBusy(false);}}
 return <div className="mep-block"><div className="mep-heading"><div><h3>عقد مصنعية أعمال العظم بدون مواد</h3><p>نموذج مستقل لمقاولة الهيكل الإنشائي: المواد على الطرف الأول، والعمالة والعدد والمعدات على المقاول.</p></div><button className="primary" type="button" onClick={()=>setOpen(v=>!v)}>{open?'− إغلاق نموذج العقد':'+ إنشاء عقد مصنعية عظم'}</button></div>
 {open&&<form dir="rtl" onSubmit={generate} autoComplete="off">
 <p>العقد مسودة محلية للتنزيل، ولا يضاف تلقائيًا إلى سجل العقود أو المستخلصات. املأ بيانات الأطراف والمشروع الجديد.</p>
 <h4>بيانات العقد والمشروع</h4>{fields(projectFields)}
 <h4>الطرف الأول</h4>{fields(partyFields.slice(0,4))}
 <h4>الطرف الثاني</h4>{fields(partyFields.slice(4))}
 <h4>قيمة المصنعية والمدة</h4><div className="mep-fields">{numericFields.map(([k,label,min,step])=><label key={k}>{label}<input required type="number" min={min} step={step} max={k==='maxPenalty'?100:undefined} value={form[k]} onChange={e=>update(k,e.target.value)} disabled={busy}/></label>)}</div>
 <div className="mep-fields"><label>معاملة الضريبة بالنسبة لسعر المتر<select required value={form.TAX_TERMS} onChange={e=>update('TAX_TERMS',e.target.value)} disabled={busy}><option value="">حدد الاتفاق</option><option value="السعر غير شامل الضريبة إن وجبت">غير شامل الضريبة إن وجبت</option><option value="السعر شامل الضريبة إن وجبت">شامل الضريبة إن وجبت</option><option value="لا تطبق ضريبة وفق حالة التعاقد">لا تطبق الضريبة وفق حالة التعاقد</option></select></label></div>
 <div className="mep-kpis"><div className="mep-kpi"><span>القيمة التقديرية على أساس سعر المتر المدخل</span><strong>{totals?.estimate||'—'}</strong><small>ريال سعودي</small></div><div className="mep-kpi"><span>مجموع نسب الدفعات</span><strong>{pct===null?'—':pct+'%'}</strong></div></div>
 <p>القيمة النهائية حسب التمتير الفعلي؛ لا يضيف النظام ضريبة أخرى إلى هذا الحساب. حدد صراحة مهلة الانقطاع لأن النص المرفق غير واضح فيها.</p>
 <h4>جدول مراحل الإنجاز والمستخلصات</h4><div className="mep-table-scroll"><table><thead><tr><th>م</th><th>شرط استحقاق الدفعة</th><th>النسبة (%)</th><th>القيمة التقديرية (ر.س)</th></tr></thead><tbody>{form.payments.map((p,i)=><tr key={i}><td>{i+1}</td><td><input aria-label={'وصف الدفعة '+(i+1)} required maxLength={500} value={p.description} onChange={e=>payment(i,'description',e.target.value)} disabled={busy}/></td><td><input aria-label={'نسبة الدفعة '+(i+1)} type="number" required min="0" max="100" step=".01" value={p.percent} onChange={e=>payment(i,'percent',e.target.value)} disabled={busy}/></td><td dir="ltr">{totals?.amounts[i]||'—'}</td></tr>)}</tbody></table></div><p>عدّل المراحل حسب نطاق المشروع وتأكد أن مجموعها 100%. استخدم نسبة صفر للمراحل غير المنطبقة، وأعد توزيع النسب على المراحل المتبقية.</p>
 {error&&<p className="mep-error" role="alert">{error}</p>}{success&&<p role="status">{success}</p>}
 <button className="primary" type="submit" disabled={busy}>{busy?'جار تجهيز العقد…':'تنزيل عقد Word جاهز للطباعة'}</button></form>}</div>;
}
