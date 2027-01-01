// @ts-nocheck
'use client';
import {useState} from 'react';
import {returnedBalanceReviewPlan,returnedBalanceReviewChanges} from '../lib/returned-leave-settlement-review.mjs';
const money=n=>Number(n||0).toLocaleString('ar-SA',{maximumFractionDigits:2});
export default function ReturnedLeaveSettlementReview({row,parent,employeeName,saving,onClose,onSubmit}){
 const plan=returnedBalanceReviewPlan(row),d=row.data;
 const [fare,setFare]=useState(String(d.travel_amount??0)),[description,setDescription]=useState(d.ticket_description||''),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
 if(!plan)return null;
 let corrected=null,error='';try{corrected=returnedBalanceReviewChanges(row,{fare,description,reason:reason.trim()||'معاينة',preserveDays:true})}catch(e){error=e.message}
 return <div className="modal-backdrop" onClick={()=>!saving&&onClose()}><section className="modal" role="dialog" aria-modal="true" dir="rtl" aria-label="مراجعة وإعادة إحالة المستحقات المعادة" style={{width:'min(95vw,680px)',maxHeight:'90vh',overflowY:'auto'}} onClick={e=>e.stopPropagation()}>
  <div className="modal-head"><div><h2>مراجعة المستحقات المعادة من المالية</h2><small>{employeeName} · {d.document_no||row.code} / {parent.data?.document_no||parent.code||''}</small></div><button type="button" disabled={saving} aria-label="إغلاق" onClick={onClose}>×</button></div>
  <div className="review-warning-box"><strong>سبب الإعادة من المالية:</strong> {plan.returnReason}</div>
  <div className="employee-payout-summary"><strong>البيان المعاد</strong><div className="employee-payout-grid"><span>سنة استحقاق التذكرة <b>{plan.year||'—'}</b></span><span>فترة الإجازة الأصلية <b>{parent.data?.start} — {parent.data?.end}</b></span><span>الأيام في البيان السابق <b>{plan.days}</b></span><span>راتب الاحتساب السابق <b>{money(plan.salary)} ر.س</b></span><span>قيمة التذكرة السابقة <b>{money(plan.fare)} ر.س</b></span><span>صافي البيان السابق <b>{money(plan.previousNet)} ر.س</b></span></div></div>
  {plan.legacy&&<div className="review-warning-box"><strong>البيان السابق يجمع التذكرة وبنودًا أخرى.</strong> {plan.days>0?<>يتضمن {plan.days} أيام بقيمة {money(plan.previousWages)} ر.س. </>:null}مسار تسوية السنة الحالي يتيح صرف التذكرة فقط، ويحتفظ بالأيام ضمن الرصيد. لن يتغير البيان السابق حتى تؤكد التصحيح وإعادة الإحالة.</div>}
  {!plan.validTicket&&<div className="review-warning-box">لا توجد تذكرة موثقة قابلة للإحالة في هذا البيان. يمكنك الاطلاع على التفاصيل، لكن لا يمكن إنشاء مطالبة جديدة من هذا النموذج.</div>}
  <form style={{display:'grid',gap:12}} onSubmit={e=>{e.preventDefault();if(saving||!corrected||!reason.trim()||plan.legacy&&!confirmed)return;if(!window.confirm('إعادة إحالة البيان نفسه للمالية بمبلغ '+money(corrected.net)+' ر.س؟ لا يتم تنفيذ الصرف الآن.'))return;onSubmit({...corrected,confirm_preserve_days:confirmed})}}>
  <div className="form-grid"><label>قيمة التذكرة المصححة (ر.س)<input type="number" required min="0" max="1000000000" step="0.01" disabled={saving||!plan.validTicket} value={fare} onChange={e=>setFare(e.target.value)}/></label><label>بيان التذكرة<input disabled={saving||!plan.validTicket} maxLength={4000} value={description} onChange={e=>setDescription(e.target.value)}/></label></div>
  {plan.legacy&&<label style={{display:'flex',alignItems:'center',gap:8}}><input type="checkbox" checked={confirmed} disabled={saving} onChange={e=>setConfirmed(e.target.checked)}/> أؤكد إبقاء الأيام في رصيد الإجازة وتصحيح البيان إلى قيمة التذكرة فقط.</label>}
  <label>سبب التصحيح وإعادة الإحالة (إلزامي)<textarea required maxLength={1000} rows={3} disabled={saving||!plan.validTicket} value={reason} onChange={e=>setReason(e.target.value)} placeholder="وضح ما تمت مراجعته وتصحيحه"/></label>
  <div className="employee-payout-summary"><div className="employee-payout-grid"><span>صافي المطالبة بعد التصحيح <b>{corrected?money(corrected.net)+' ر.س':'—'}</b></span><span>فرق المبلغ <b>{corrected?money(corrected.net-plan.previousNet)+' ر.س':'—'}</b></span></div></div>
  {error&&<small role="status">{error}</small>}
  <small>رقم المطالبة ثابت. لا يُعاد اعتماد الإجازة الأصلية ولا ينشأ بيان جديد أو سند صرف. توثّق المراجعة والإحالة في سجل التدقيق.</small>
  <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button type="submit" className="primary" disabled={saving||!corrected||!reason.trim()||plan.legacy&&!confirmed}>{saving?'جارٍ الحفظ…':'حفظ التصحيح واعتماد إعادة الإحالة للمالية'}</button><button type="button" disabled={saving} onClick={onClose}>إلغاء</button></div>
  </form>
 </section></div>;
}
