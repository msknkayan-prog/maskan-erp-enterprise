// @ts-nocheck
'use client';
import {useEffect,useState} from 'react';
import {payrollSelectionKey,selectedReviewedPayroll,togglePayrollSelection,selectAllReviewedPayroll,dispatchPayrollSelection,payrollSelectionIntent} from '../lib/manager-actions.mjs';

export function ManagerEmployeeProfileEditor({row,fields,canEdit,enumOptions,onChange,onSubmit,onView,saving,error}){
 const statusOptions=enumOptions.employment.filter(([key])=>['active','inactive','needs_review'].includes(key));
 return <section dir="rtl" aria-label="تعديل البيانات الإدارية" style={{border:'1px solid #caba92',borderRadius:10,padding:14,margin:'12px 0',background:'#faf8f1'}}>
 <h3 style={{margin:'0 0 6px'}}>تعديل بيانات الموظف: {row.data.name}</h3>
 <small>الحقول المسموح بها حسب تخصيصك فقط. بيانات الراتب والمشروع محفوظة.</small>
 <form onSubmit={onSubmit} style={{marginTop:12}}>
 <fieldset disabled={saving||row.can_edit_employee_profile!==true}>
 <div className="form-grid">{fields.map(([key,label])=>{
  const allowed=canEdit(key),value=String(row.data[key]??''),options=key==='employment_status'?statusOptions:key==='gender'?enumOptions.gender:null;
  const displayed=key==='employment_status'?enumOptions.employment.find(([v])=>v===value)?.[1]||value:key==='gender'?enumOptions.gender.find(([v])=>v===value)?.[1]||value:value;
  return <label key={key}>{label}{!allowed?<><input aria-label={label} readOnly value={displayed}/>{key==='employment_status'&&<small>{row.employee_status_lock_reason||'لا توجد صلاحية لتعديل الحالة'}</small>}</>:options?<select aria-label={label} value={value} onChange={e=>onChange(key,e.target.value)}>{!options.some(([v])=>v===value)&&<option value={value} disabled>{displayed||'اختر الحالة'}</option>}{options.map(([v,name])=><option key={v} value={v}>{name}</option>)}</select>:<input aria-label={label} required={key==='name'} type={key==='email'?'email':['iqama_expiry','health_insurance_expiry'].includes(key)?'date':key==='phone'||key==='home_phone'?'tel':'text'} value={value} onChange={e=>onChange(key,e.target.value)}/>}</label>;
 })}</div>
 </fieldset>
 {error&&<p role="alert" style={{color:'#a42626'}}>{error}</p>}
 <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}}><button className="primary" type="submit" disabled={saving||row.can_edit_employee_profile!==true}>{saving?'جارٍ الحفظ…':'حفظ تعديل بيانات الموظف'}</button><button type="button" disabled={saving} onClick={onView}>العودة للعرض</button></div>
 </form></section>;
}

export function ManagerBulkSelectionPanel({ready,pending,saving,identity,onSubmit,destination='projects',managerName,onSingle,onReturn}){
 const [selection,setSelection]=useState([]);
 const readyKeys=JSON.stringify(selectAllReviewedPayroll(ready));
 // A stale revision or a row that leaves this scope cannot stay checked.
 useEffect(()=>{const keys=new Set(JSON.parse(readyKeys));setSelection(old=>{const next=old.filter(key=>keys.has(key));return next.length===old.length?old:next;});},[readyKeys]);
 const stage=destination==='basket',basket=destination==='basket_finance',finance=destination==='finance';
 const selected=selectedReviewedPayroll(ready,selection),allSelected=ready.length>0&&selected.length===ready.length;
 return <section dir="rtl" aria-label="اختيار الرواتب للإرسال الجماعي" style={{padding:12,margin:'10px 0',border:'1px solid #d9c6a0',borderRadius:10,background:'#faf7ed'}}>
 <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
 <strong>{stage?'تحديد الطلبات للاعتماد':basket?'تحديد الرواتب المعتمدة لإرسالها للمالية':finance?'اعتماد وإرسال جماعي للمالية':'إرسال جماعي للرواتب المراجعة إلى إدارة المشاريع'}</strong>
 <button type="button" className="primary" disabled={saving||!selected.length} onClick={()=>onSubmit(selected.map(payrollSelectionKey))}>{stage?'اعتماد المحدد وإضافته للسلة':basket?'اعتماد وإرسال المحدد للمالية':finance?'اعتماد وإرسال المحدد للمالية':'إرسال المحدد'} ({selected.length})</button>
 <button type="button" disabled={saving||!ready.length||allSelected} onClick={()=>setSelection(selectAllReviewedPayroll(ready))}>تحديد الكل ({ready.length})</button>
 <button type="button" disabled={saving||!selected.length} onClick={()=>setSelection([])}>إلغاء التحديد</button>
 <small role="status">المحدد {selected.length} من {ready.length} {stage?'جاهز للاعتماد':'جاهز للإرسال'} · بانتظار المراجعة: {pending} · صافي المحدد: {selected.reduce((n,row)=>n+Number(row.data.net||0),0).toLocaleString('ar-SA',{maximumFractionDigits:2})} ر.س</small>
 </div>
 {ready.length?<div className="table-wrap" style={{maxHeight:260,overflow:'auto',marginTop:10}}><table><thead><tr><th>اختيار</th><th>الموظف</th><th>الرقم الوظيفي</th><th>الشركة</th><th>الصافي</th><th>الحالة</th>{basket&&<><th>كاش</th><th>تحويل</th><th>تاريخ الاعتماد</th><th>المدير المرسل</th><th>الإجراءات</th></>}</tr></thead><tbody>{ready.map(row=>{const emp=identity(row),key=payrollSelectionKey(row);return <tr key={row.id}><td><input type="checkbox" aria-label={'اختيار '+emp.name} disabled={saving} checked={selection.includes(key)} onChange={e=>setSelection(old=>togglePayrollSelection(old,row,e.target.checked))}/></td><td>{emp.name}</td><td>{emp.number}</td><td>{row.company}</td><td>{Number(row.data.net||0).toLocaleString('ar-SA',{maximumFractionDigits:2})}</td><td>{basket?'معتمد · بانتظار الإرسال':'تمت المراجعة'}</td>{basket&&<><td>{Number(row.data.cash_amount||0).toLocaleString('ar-SA',{maximumFractionDigits:2})}</td><td>{Number(row.data.bank_amount||0).toLocaleString('ar-SA',{maximumFractionDigits:2})}</td><td>{String(row.data.projects_basket_approved_at||'').slice(0,10)}</td><td>{managerName?.(row)||'اعتماد مباشر'}</td><td><button type="button" className="primary" disabled={saving} onClick={()=>onSingle(row)}>اعتماد وإرسال للمالية</button><button type="button" disabled={saving} onClick={()=>onReturn(row)}>إعادة للمراجعة</button></td></>}</tr>;})}</tbody></table></div>:<p style={{marginBottom:0}}>لا توجد رواتب مراجعة جاهزة للاختيار.</p>}
 <small style={{display:'block',marginTop:6}}>{stage?'تضاف الطلبات إلى سلة المعتمد فقط، ولا تُحال للمالية في هذه المرحلة.':basket?'تُرسل الرواتب المعتمدة المحددة فقط؛ لا يتم صرفها تلقائيًا.':finance?'تُعتمد الرواتب المحددة وتُحال للمالية فقط؛ لا يتم صرفها تلقائيًا.':'تُرسل الرواتب المحددة فقط إلى إدارة المشاريع؛ تبقى بقية الرواتب دون تغيير.'}</small>
 </section>;
}

// One visible, revision-bound work queue: no salary appears twice between
// direct review, manager review and approved handoffs.
export function UnifiedPayrollBasket({items,stateOf,identity,managerName,saving,canApprove,onSend,onReturn,onShare}){
 const [selection,setSelection]=useState([]);
 const [query,setQuery]=useState('');
 const [manager,setManager]=useState('');
 const [status,setStatus]=useState('');
 const fmt=value=>Number(value||0).toLocaleString('ar-SA',{minimumFractionDigits:2,maximumFractionDigits:2});
 const managerOptions=[...new Set(items.map(managerName))].sort((a,b)=>a.localeCompare(b,'ar'));
 const searched=query.trim().toLocaleLowerCase('ar');
 const visible=items.filter(row=>(!manager||managerName(row)===manager)&&(!status||stateOf(row)===status)&&(!searched||[identity(row).name,identity(row).number,row.company,managerName(row)].some(value=>String(value||'').toLocaleLowerCase('ar').includes(searched))));
 const isReady=row=>stateOf(row)==='approved';
 const ready=visible.filter(isReady);
 const readyKeys=JSON.stringify(selectAllReviewedPayroll(ready));
 useEffect(()=>{const keys=new Set(JSON.parse(readyKeys));setSelection(old=>{const next=old.filter(k=>keys.has(k));return next.length===old.length?old:next;});},[readyKeys]);
 useEffect(()=>{if(manager&&!managerOptions.includes(manager))setManager('');},[manager,JSON.stringify(managerOptions)]);
 const selected=selectedReviewedPayroll(ready,selection),total=rows=>rows.reduce((sum,row)=>sum+Math.round(Number(row.data.net||0)*100),0)/100;
 const allSelected=ready.length>0&&selected.length===ready.length;
 const approved=items.filter(row=>stateOf(row)==='approved').length,blocked=items.length-approved;
 const card={minWidth:140,padding:'12px 14px',border:'1px solid #ddd9ca',borderRadius:10,background:'#fff'};
 const badge={display:'inline-block',padding:'4px 8px',borderRadius:6,fontSize:12,fontWeight:600,whiteSpace:'nowrap'};
 return <div dir="rtl" aria-label="سلة الرواتب الجاهزة للاعتماد والإرسال" style={{color:'#24382e'}}>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(145px,1fr))',gap:10,marginBottom:12}}>
   <div style={{...card,background:'#eef4ef'}}><small>جاهز للإرسال للمالية</small><div style={{fontSize:23,fontWeight:800,marginTop:4}}>{approved}</div></div>
   <div style={card}><small>صافي الرواتب الجاهزة</small><div style={{fontSize:20,fontWeight:800,marginTop:4,fontVariantNumeric:'tabular-nums'}}>{fmt(total(items.filter(isReady)))} <small>ر.س</small></div></div>
  </div>
  {blocked>0&&<p role="status" style={{padding:9,background:'#fff5dc',borderRadius:8,color:'#765925'}}>توجد {blocked} رواتب معتمدة تحتاج إعادة مراجعة أو معالجة الاستحقاقات قبل الإرسال.</p>}
  <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'end',marginBottom:12}}>
   <label style={{flex:'2 1 220px'}}>بحث بالموظف أو الرقم الوظيفي<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="بحث داخل السلة" aria-label="بحث داخل السلة"/></label>
   <label style={{flex:'1 1 160px'}}>المدير المرسل<select value={manager} onChange={e=>setManager(e.target.value)}><option value="">جميع المدراء</option>{managerOptions.map(name=><option key={name} value={name}>{name}</option>)}</select></label>
   <label style={{flex:'1 1 160px'}}>حالة الاعتماد<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">جميع الحالات</option><option value="approved">معتمد إداريًا</option><option value="blocked">يتطلب مراجعة</option></select></label>
  </div>
  {canApprove&&<div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',padding:10,border:'1px solid #dfd4b7',background:'#faf8f0',borderRadius:9,marginBottom:10}}>
   <button type="button" disabled={saving||!ready.length||allSelected} onClick={()=>setSelection(selectAllReviewedPayroll(ready))}>تحديد الكل ({ready.length})</button>
   <button type="button" disabled={saving||!selected.length} onClick={()=>setSelection([])}>إلغاء التحديد</button>
   <button className="primary" type="button" disabled={saving||!selected.length} onClick={()=>onSend(selected.map(payrollSelectionKey))}>إرسال المحدد للمالية ({selected.length})</button>
   <button className="primary" type="button" disabled={saving||!ready.length} onClick={()=>onSend(ready.map(payrollSelectionKey))}>إرسال الكل حسب الفلتر ({ready.length})</button>
   {onShare&&<button type="button" disabled={saving||!ready.length} onClick={()=>onShare((selected.length?selected:ready).map(payrollSelectionKey))} style={{color:'#166b43',borderColor:'#86b69d'}}>مشاركة المسير عبر واتساب ({selected.length||ready.length})</button>}
   <small role="status" style={{marginInlineStart:'auto',fontWeight:700}}>المحدد: {selected.length} · {fmt(total(selected))} ر.س</small>
  </div>}
  <div className="table-wrap" style={{maxHeight:560,overflow:'auto',border:'1px solid #d6ddd7',borderRadius:10}}>
   <table style={{minWidth:1050,width:'100%',borderCollapse:'separate',borderSpacing:0}}>
    <thead style={{position:'sticky',top:0,zIndex:1,background:'#e8efe9'}}><tr>
     {canApprove&&<th><input type="checkbox" aria-label="تحديد جميع الرواتب الجاهزة الظاهرة" checked={allSelected} disabled={saving||!ready.length} onChange={e=>setSelection(e.target.checked?selectAllReviewedPayroll(ready):[])}/></th>}
     <th>الموظف / الرقم الوظيفي</th><th>الشركة</th><th>المدير المرسل</th><th style={{textAlign:'end'}}>الصافي (ر.س)</th><th style={{textAlign:'end'}}>كاش</th><th style={{textAlign:'end'}}>تحويل</th><th>الحالة</th>{canApprove&&<th>الإجراء</th>}
    </tr></thead>
    <tbody>{visible.map(row=>{const employee=identity(row),state=stateOf(row),readyRow=isReady(row),key=payrollSelectionKey(row);return <tr key={row.id} style={selection.includes(key)?{background:'#f0f5e9'}:undefined}>
     {canApprove&&<td><input type="checkbox" aria-label={'اختيار '+employee.name} disabled={saving||!readyRow} checked={selection.includes(key)} onChange={e=>setSelection(old=>togglePayrollSelection(old,row,e.target.checked))}/></td>}
     <td><strong>{employee.name}</strong><small style={{display:'block',fontVariantNumeric:'tabular-nums',color:'#617367'}}>{employee.number||'—'}</small></td>
     <td>{row.company}</td><td>{managerName(row)}</td>
     <td style={{textAlign:'end',fontWeight:700,fontVariantNumeric:'tabular-nums'}}>{fmt(row.data.net)}</td><td style={{textAlign:'end',fontVariantNumeric:'tabular-nums'}}>{fmt(row.data.cash_amount)}</td><td style={{textAlign:'end',fontVariantNumeric:'tabular-nums'}}>{fmt(row.data.bank_amount)}</td>
     <td><span style={{...badge,background:state==='approved'?'#e3f2e7':state==='reviewed'?'#f8edcf':'#fce4d9',color:state==='approved'?'#22623b':state==='reviewed'?'#82601a':'#a44925'}}>{state==='approved'?'معتمد · جاهز للإرسال':state==='reviewed'?'تمت المراجعة · جاهز للاعتماد':'يتطلب مراجعة'}</span></td>
     {canApprove&&<td><div style={{display:'flex',gap:5,flexWrap:'wrap'}}><button type="button" className="primary" disabled={saving||!readyRow} onClick={()=>onSend([key])}>إرسال للمالية</button><button type="button" disabled={saving} onClick={()=>onReturn(row)}>إعادة للمراجعة</button></div></td>}
    </tr>})}{!visible.length&&<tr><td colSpan={canApprove?9:7} style={{padding:24,textAlign:'center',color:'#637269'}}>لا توجد رواتب مطابقة ضمن السلة.</td></tr>}</tbody>
   </table>
  </div>
  <small style={{display:'block',marginTop:8,color:'#637269'}}>المبالغ المعروضة هي صافي الرواتب الفعلي بالهللات. الإرسال لا يعني اعتماد الصرف أو الدفع.</small>
 </div>;
}

// A manager's request window, independent of the finance-dispatch basket.
export function ManagerGroupReviewPanel({items,identity,saving,canApprove,onApprove,onReject,onReview,selection=[],onSelectionChange,isReviewed=()=>false,onPreviewSelection}){
 const setSelection=onSelectionChange;
 const [result,setResult]=useState(null);
 const selected=selectedReviewedPayroll(items,selection),ready=items.filter(isReviewed),selectedReady=selected.filter(isReviewed),allSelected=items.length>0&&selected.length===items.length;
 const fmt=n=>Number(n||0).toLocaleString('ar-SA',{minimumFractionDigits:2,maximumFractionDigits:2});
 const total=selected.reduce((sum,row)=>sum+Math.round(Number(row.data.net||0)*100),0)/100;
 async function approve(keys){const response=await onApprove(keys);if(response){setResult(response);if(response.submitted>0)setSelection(old=>old.filter(key=>!keys.includes(key)||response.blocked?.some(b=>b.id===JSON.parse(key)[0])));}}
 async function reject(keys){const response=await onReject(keys);if(response){setResult(null);setSelection([]);}}
 return <section dir="rtl" aria-label="مراجعة واعتماد طلبات المدير">
 {canApprove&&<div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',padding:10,border:'1px solid #ddd0b0',background:'#faf8f1',borderRadius:9,margin:'10px 0'}}>
  <button type="button" disabled={saving||!items.length||allSelected} onClick={()=>setSelection(selectAllReviewedPayroll(items))}>تحديد الكل</button>
  <button type="button" disabled={saving||!selected.length} onClick={()=>setSelection([])}>إلغاء التحديد</button>
  <button type="button" disabled={saving||!ready.length} onClick={()=>setSelection(selectAllReviewedPayroll(ready))}>تحديد المراجعين</button><button type="button" className="primary" disabled={saving||!selected.length} onClick={()=>onPreviewSelection(selected.map(payrollSelectionKey))}>فتح بيانات المحدد للمراجعة ({selected.length})</button><button type="button" className="primary" disabled={payrollSelectionIntent(selected,isReviewed,saving)==='disabled'} onClick={()=>dispatchPayrollSelection(selected,isReviewed,saving,onPreviewSelection,approve)}>اعتماد المحدد وإضافة للسلة ({selected.length})</button>
  <button type="button" style={{color:'#a13e32',borderColor:'#d9a8a0'}} disabled={saving||!selected.length} onClick={()=>reject(selected.map(payrollSelectionKey))}>رفض المحدد للمراجعة ({selected.length})</button>
  <small role="status" style={{marginInlineStart:'auto'}}>المحدد {selected.length} · تمت المراجعة {selectedReady.length} · {fmt(total)} ر.س</small>{selected.length>selectedReady.length&&<small className="payroll-review-guidance" style={{flexBasis:'100%'}}>يحتاج {selected.length-selectedReady.length} موظف إلى المعاينة. عند الضغط على الاعتماد تُفتح بياناتهم أولًا؛ بعد إتمام المراجعة اضغط اعتماد المحدد مرة أخرى لإضافتهم إلى السلة.</small>}
 </div>}
 {result&&<div role="status" style={{background:'#edf4ed',border:'1px solid #b5cdb8',borderRadius:8,padding:10,marginBottom:10}}>
  <strong>أضيف إلى السلة: {result.submitted||0} · يحتاج مراجعة فردية: {result.blocked?.length||0}</strong>
  {result.blocked?.length>0&&<details open style={{marginTop:6}}><summary>أسباب عدم اعتماد الرواتب</summary><ul style={{marginBlock:6}}>{result.blocked.map((b,i)=><li key={b.id||i}>{b.name||'الموظف'} — {b.reasons.join('، ')}</li>)}</ul></details>}
 </div>}
 {!items.length?<p style={{color:'#68776b'}}>لا توجد طلبات تحت المراجعة لهذا المدير.</p>:<div className="table-wrap" style={{maxHeight:440,overflow:'auto',marginTop:10,border:'1px solid #d8e0d9',borderRadius:8}}><table>
  <thead style={{position:'sticky',top:0,zIndex:1}}><tr>{canApprove&&<th><input type="checkbox" aria-label="تحديد جميع طلبات المدير" disabled={saving||!items.length} checked={allSelected} onChange={e=>setSelection(e.target.checked?selectAllReviewedPayroll(items):[])}/></th>}<th>الموظف / الرقم الوظيفي</th><th>الشركة</th><th>صافي الراتب (ر.س)</th><th>الحالة</th><th>الإجراء</th></tr></thead>
  <tbody>{items.map(row=>{const emp=identity(row),key=payrollSelectionKey(row),rejected=row.data.projects_manager_review_rejected_at&&!row.data.split_confirmed;return <tr key={row.id} style={selection.includes(key)?{background:'#f0f5e9'}:undefined}>
   {canApprove&&<td><input type="checkbox" aria-label={'اختيار '+emp.name} disabled={saving} checked={selection.includes(key)} onChange={e=>setSelection(old=>togglePayrollSelection(old,row,e.target.checked))}/></td>}<td><strong>{emp.name}</strong><small style={{display:'block'}}>{emp.number}</small></td><td>{row.company}</td><td style={{fontVariantNumeric:'tabular-nums',fontWeight:600}}>{fmt(row.data.net)}</td><td>{isReviewed(row)?<strong style={{color:'#236240'}}>✓ تمت معاينة ومراجعة البيانات</strong>:rejected?<><span style={{color:'#a13e32',fontWeight:600}}>مرفوض · بانتظار مراجعة فردية</span><small style={{display:'block'}}>{row.data.projects_manager_review_reject_note}</small></>:row.data.manager_projects_sent_at?'بانتظار مراجعة إعداد الراتب':'بانتظار المراجعة المباشرة'}</td>
   <td><div style={{display:'flex',gap:6,flexWrap:'wrap'}}>{onReview(row)}{canApprove&&<button type="button" style={{color:'#a13e32',borderColor:'#d9a8a0'}} disabled={saving} onClick={()=>reject([key])}>رفض وإعادة للمراجعة</button>}</div></td>
  </tr>})}</tbody>
 </table></div>}
 {canApprove&&items.length>0&&<small style={{display:'block',marginTop:6,color:'#637269'}}>لا يُعتمد إلا راتب تمت معاينته ومراجعته صراحةً في نسخته الحالية. الإرسال للمالية من السلة فقط.</small>}
 </section>;
}
