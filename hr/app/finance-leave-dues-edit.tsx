// @ts-nocheck
'use client';
import {useState} from 'react';
import {calculateFinanceLeaveDuesEdit,financeLeaveDuesEditMode,initialFinanceLeaveDuesEdit} from '../lib/finance-leave-dues-edit.mjs';
const money=n=>Number(n||0).toLocaleString('ar-SA',{maximumFractionDigits:2});
export default function FinanceLeaveDuesEdit({row,employeeName,saving,onSave,onClose}){
 const d=row.data,mode=financeLeaveDuesEditMode(d);
 const [values,setValues]=useState(()=>initialFinanceLeaveDuesEdit(d)),[reason,setReason]=useState('');
 const field=(key,label,type='number')=><label>{label}<input type={type} {...(type==='number'?{min:0,max:1e9,step:'0.01',required:true}:{maxLength:1000})} value={values[key]??''} disabled={saving} onChange={e=>setValues(p=>({...p,[key]:e.target.value}))}/></label>;
 let result=null,error='';try{result=calculateFinanceLeaveDuesEdit(row,values,reason||'معاينة التعديل')}catch(e){error=e.message}
 return <div className="modal-backdrop" onClick={()=>!saving&&onClose()}><section className="modal" role="dialog" aria-modal="true" aria-label="تعديل مستحقات الإجازة لدى المالية" dir="rtl" style={{width:'min(95vw,660px)',maxHeight:'88vh',overflowY:'auto'}} onClick={e=>e.stopPropagation()}>
  <div className="modal-head"><div><h2>تعديل بيان المستحقات — المالية</h2><small>{employeeName} · {d.document_no||row.code||row.id}</small></div><button type="button" disabled={saving} onClick={onClose} aria-label="إغلاق">×</button></div>
  <div className="employee-payout-summary"><div className="employee-payout-grid"><span>الأيام المعتمدة <b>{d.days} يوم</b></span><span>المبلغ السابق <b>{money(d.net)} ر.س</b></span><span>سنة الاستحقاق <b>{d.settlement_year||d.annual_claim_year||'—'}</b></span><span>التذاكر المعتمدة <b>{d.ticket_count??(Number(d.travel_amount)>0?1:0)} · {(d.ticket_years||[]).join('، ')}</b></span></div></div>
  {row.status==='finance_approved'&&<p className="review-warning-box">سيُلغي الحفظ التعميد المالي السابق ويعيد البيان نفسه لقائمة تعميد المالية. لا يتم تنفيذ الصرف.</p>}
  <form style={{display:'grid',gap:12}} onSubmit={e=>{e.preventDefault();if(saving||!result||reason.trim().length<3)return;onSave(values,reason)}}>
   {mode==='annual'&&<div className="employee-payout-summary"><strong>الرواتب التاريخية حسب الشهر</strong><div className="form-grid">{(d.annual_claim_lines||[]).map(l=><label key={l.month}>{l.month} · {l.days} يوم<input type="number" required min="0.01" max={1e9} step="0.01" disabled={saving} value={values.monthly_salaries?.[l.month]??''} onChange={e=>setValues(p=>({...p,monthly_salaries:{...p.monthly_salaries,[l.month]:e.target.value}}))}/></label>)}</div></div>}
   <div className="form-grid">
   {mode==='ordinary'&&field('salary_basis','راتب الاحتساب (ر.س)')}
   {Object.hasOwn(values,'travel_amount')&&<>{field('travel_amount','قيمة التذكرة (ر.س)')}{field('ticket_description','بيان التذكرة','text')}</>}
   {mode==='ordinary'&&<>{field('other_amount','إضافات أخرى (ر.س)')}{field('other_description','بيان الإضافات','text')}{field('deductions','الخصومات (ر.س)')}{field('deduction_reason','بيان الخصومات','text')}</>}
   </div>
   <label>سبب التعديل (إلزامي)<textarea required minLength={3} maxLength={1000} rows={3} disabled={saving} value={reason} onChange={e=>setReason(e.target.value)} placeholder="اذكر سبب تصحيح المبلغ والمرجع المالي عند الحاجة"/></label>
   <div className="employee-payout-summary"><div className="employee-payout-grid"><span>صافي البيان بعد التعديل <b>{result?money(result.patch.net)+' ر.س':'—'}</b></span><span>فرق المبلغ <b>{result?money(result.patch.net-Number(d.net||0))+' ر.س':'—'}</b></span></div></div>
   {error&&<small role="alert" style={{color:'#9b292d'}}>{error}</small>}
   <small>يحفظ التعديل على البيان نفسه، مع سجل تدقيق وسبب التغيير. لا يغير رصيد الإجازات أو عدد التذاكر أو الراتب في سجل الموظف.</small>
   <div className="row-actions" style={{display:'flex',gap:8}}><button type="submit" className="primary" disabled={saving||!result||reason.trim().length<3}>{saving?'جارٍ الحفظ…':'حفظ التعديل للمراجعة المالية'}</button><button type="button" disabled={saving} onClick={onClose}>إلغاء</button></div>
  </form>
 </section></div>
}
