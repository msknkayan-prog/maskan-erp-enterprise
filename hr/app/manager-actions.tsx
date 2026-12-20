// @ts-nocheck
'use client';
import {useEffect,useState} from 'react';
import {payrollSelectionKey,selectedReviewedPayroll,togglePayrollSelection,selectAllReviewedPayroll} from '../lib/manager-actions.mjs';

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
