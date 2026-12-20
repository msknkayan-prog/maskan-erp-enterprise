// @ts-nocheck
'use client';
import {useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {dispatchPayrollSelection,payrollSelectionIntent} from '../lib/manager-actions.mjs';
const money=value=>value===null||value===undefined||value===''?'—':Number(value).toLocaleString('ar-SA',{minimumFractionDigits:2,maximumFractionDigits:2})+' ر.س';
const val=value=>value===null||value===undefined||value===''?'—':String(value);
const Field=({label,value,amount=false})=><div className="payroll-preview-field"><small>{label}</small><strong>{amount?money(value):val(value)}</strong></div>;
export function PayrollPreviewDialog({queue,loading,saving,error,preview,onConfirm,onSkip,onClose,onEdit,onRetry,onRefresh}){
 const close=useRef(null);
 useEffect(()=>{close.current?.focus()},[queue?.index]);
 if(!queue)return null;
 const d=preview?.salary||{},m=preview?.employee||{};
 const dialog=<div className="modal-backdrop payroll-preview-backdrop" role="presentation"><section className="modal payroll-preview-dialog" dir="rtl" role="dialog" aria-modal="true" aria-label="معاينة بيانات الموظف والراتب" onKeyDown={e=>{if(e.key==='Escape'&&!saving){e.stopPropagation();onClose()}}}>
  <header className="payroll-preview-head"><div><h2>معاينة بيانات الموظف والراتب</h2><small>الموظف {queue.index+1} من {queue.items.length} · {queue.kind==='manager'?'مراجعة المدير المباشر':queue.kind==='prep'?'إعداد الراتب':'مراجعة إدارة المشاريع'}</small></div><button ref={close} type="button" onClick={onClose} disabled={saving}>إغلاق</button></header>
  {loading&&<p role="status">جارٍ تحميل النسخة الحالية من سجل الموظف والراتب…</p>}
  {error&&<div className="payroll-preview-error" role="alert"><p>{error}</p><div className="payroll-preview-retry"><button type="button" disabled={saving||loading} onClick={onRetry}>إعادة تحميل المعاينة</button><button type="button" disabled={saving||loading} onClick={onRefresh}>إغلاق وتحديث المسير</button></div></div>}
  {preview&&<div className="payroll-preview-content">
   <div className="payroll-preview-person"><div><h3>{preview.employee_name||'الموظف'}</h3><small>{preview.employee_number||'—'} · {preview.month} · {preview.company}</small></div><div><small>صافي المستحق</small><strong>{money(d.net)}</strong></div></div>
   <h3>بيانات الموظف والتخصيص</h3><div className="payroll-preview-grid"><Field label="المسمى الوظيفي" value={m.job}/><Field label="حالة الموظف" value={m.employment_status}/><Field label="شركة السجل" value={preview.source_company}/><Field label="شركة العمل" value={m.working_company||preview.company}/><Field label="المشروع" value={preview.project}/><Field label="شركة تحميل الراتب" value={preview.cost_company}/><Field label="مركز التكلفة" value={preview.cost_project}/>{preview.manager_name&&<Field label="المدير المباشر" value={preview.manager_name}/>}</div>
   {preview.allocations?.length>0&&<div className="payroll-preview-allocations">{preview.allocations.map((a,i)=><span key={i}>{a.project} · {val(a.percent)}%</span>)}</div>}
   <h3>مكونات الأجر مقارنة بسجل الموظف</h3><div className="table-wrap payroll-preview-comparison"><table><thead><tr><th>البند</th><th>سجل الموظف</th><th>مسير الشهر</th></tr></thead><tbody>{[['الأساسي','basic'],['السكن','housing'],['النقل','transport'],['إجمالي الأجر','salary']].map(([label,key])=><tr key={key}><td>{label}</td><td>{money(m[key])}</td><td>{money(d[key])}</td></tr>)}</tbody></table></div>
   <h3>الاستحقاقات والخصومات</h3><div className="payroll-preview-grid"><Field label="ساعات إضافية" value={d.overtime_hours}/><Field label="قيمة الإضافي" value={d.overtime} amount/><Field label="المكافآت" value={d.bonus} amount/><Field label="البدلات الإضافية" value={d.extra_allowance} amount/><Field label="أيام الغياب" value={d.absence_days}/><Field label="خصم الغياب" value={d.absence_deduction} amount/><Field label="أيام الإيقاف" value={d.suspension_days}/><Field label="الإيقاف دون أجر" value={d.suspension_unpaid_days}/><Field label="السلف" value={d.advance_deduction} amount/><Field label="الخصومات المجدولة" value={d.scheduled_deduction} amount/><Field label="خصومات أخرى" value={d.deductions} amount/></div>
   <h3>توزيع الصرف</h3><div className="payroll-preview-grid payroll-preview-money"><Field label="الصافي" value={d.net} amount/><Field label="كاش" value={d.cash_amount} amount/><Field label="تحويل بنكي" value={d.bank_amount} amount/></div>
   {(d.review_reason||d.exception_note||d.monthly_inputs_pending)&&<div className="payroll-preview-error"><strong>ملاحظات المسير</strong>{d.review_reason&&<p>{d.review_reason}</p>}{d.exception_note&&<p>{d.exception_note}</p>}{d.monthly_inputs_pending&&<p>الاستحقاقات تحتاج مزامنة قبل الاعتماد.</p>}</div>}
  </div>}
  <footer className="payroll-preview-footer"><small>التأكيد يسجل الاطلاع على النسخة المعروضة فقط. لا يُرسل الراتب للمالية.</small><div>{onEdit&&<button type="button" disabled={saving||loading} onClick={onEdit}>تعديل البيانات قبل المراجعة</button>}<button type="button" disabled={saving||loading} onClick={onSkip}>{queue.index+1<queue.items.length?'تخطي دون مراجعة':'إغلاق دون مراجعة'}</button><button type="button" className="primary" disabled={!preview||saving||loading||Boolean(error)} onClick={onConfirm}>{saving?'جارٍ الحفظ…':queue.index+1<queue.items.length?'تمت المراجعة · التالي':'تمت المراجعة'}</button></div></footer>
 </section></div>;
 return typeof document==='undefined'?dialog:createPortal(dialog,document.body);
}
export function PayrollSelectionBar({items,selection,selected,ready,canStage,canSend,saving,onSelectAll,onSelectReviewed,onClear,onReview,onStage,onSend}){
 if(!items.length)return null;
 const pending=selected.filter(row=>!ready(row)).length,reviewed=selected.length-pending;
 return <div className="payroll-select-bar" dir="rtl"><strong>اختيار الموظفين</strong><button type="button" disabled={saving||selected.length===items.length} onClick={onSelectAll}>تحديد الكل ({items.length})</button><button type="button" disabled={saving||!items.some(ready)} onClick={onSelectReviewed}>تحديد المراجعين</button><button type="button" disabled={saving||!selected.length} onClick={onClear}>إلغاء التحديد</button><button type="button" className="primary" disabled={saving||!selected.length} onClick={onReview}>فتح بيانات المحدد ({selected.length})</button>{canStage&&<button type="button" className="primary" disabled={payrollSelectionIntent(selected,ready,saving)==='disabled'} onClick={()=>dispatchPayrollSelection(selected,ready,saving,()=>onReview(),()=>onStage())}>اعتماد المحدد وإضافة للسلة ({selected.length})</button>}{canSend&&<button type="button" className="primary" disabled={saving||!selected.length||pending>0} onClick={onSend}>إرسال المحدد لإدارة المشاريع ({reviewed})</button>}<small role="status">{selected.length} محدد · {reviewed} تمت مراجعته · {pending} يحتاج معاينة</small>{canStage&&pending>0&&<small className="payroll-review-guidance">يفتح الاعتماد بيانات الموظفين غير المراجعين أولًا، ثم يُضاف المحدد للسلة بعد تأكيد المراجعة.</small>}</div>;
}
