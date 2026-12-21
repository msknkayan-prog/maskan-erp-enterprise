// @ts-nocheck
'use client';
import {useEffect,useRef,useState,Fragment} from 'react';
import {groupReviewCandidates} from '../lib/payroll-group-preview.mjs';
import {createPortal} from 'react-dom';
const money=value=>value===null||value===undefined||value===''?'—':Number(value).toLocaleString('ar-SA',{minimumFractionDigits:2,maximumFractionDigits:2})+' ر.س';
const val=value=>value===null||value===undefined||value===''?'—':String(value);
const Field=({label,value,amount=false})=><div className="payroll-preview-field"><small>{label}</small><strong>{amount?money(value):val(value)}</strong></div>;
export function PayrollPreviewDialog({queue,loading,saving,error,preview,onConfirm,onSkip,onClose,onEdit,onRetry,onRefresh}){
 const close=useRef(null);
 useEffect(()=>{close.current?.focus()},[queue?.index]);
 if(!queue)return null;
 const dialog=<div className="modal-backdrop payroll-preview-backdrop" role="presentation"><section className="modal payroll-preview-dialog" dir="rtl" role="dialog" aria-modal="true" aria-label="معاينة بيانات الموظف والراتب" onKeyDown={e=>{if(e.key==='Escape'&&!saving){e.stopPropagation();onClose()}}}>
  <header className="payroll-preview-head"><div><h2>معاينة بيانات الموظف والراتب</h2><small>الموظف {queue.index+1} من {queue.items.length} · {queue.kind==='manager'?'مراجعة المدير المباشر':queue.kind==='prep'?'إعداد الراتب':'مراجعة إدارة المشاريع'}</small></div><button ref={close} type="button" onClick={onClose} disabled={saving}>إغلاق</button></header>
  {loading&&<p role="status">جارٍ تحميل النسخة الحالية من سجل الموظف والراتب…</p>}
  {error&&<div className="payroll-preview-error" role="alert"><p>{error}</p><div className="payroll-preview-retry"><button type="button" disabled={saving||loading} onClick={onRetry}>إعادة تحميل المعاينة</button><button type="button" disabled={saving||loading} onClick={onRefresh}>إغلاق وتحديث المسير</button></div></div>}
  {preview&&<PayrollPreviewContent preview={preview}/>}
  <footer className="payroll-preview-footer"><small>التأكيد يسجل الاطلاع على النسخة المعروضة فقط. لا يُرسل الراتب للمالية.</small><div>{onEdit&&<button type="button" disabled={saving||loading} onClick={onEdit}>تعديل البيانات قبل المراجعة</button>}<button type="button" disabled={saving||loading} onClick={onSkip}>{queue.index+1<queue.items.length?'تخطي دون مراجعة':'إغلاق دون مراجعة'}</button><button type="button" className="primary" disabled={!preview||saving||loading||Boolean(error)} onClick={onConfirm}>{saving?'جارٍ الحفظ…':queue.index+1<queue.items.length?'تمت المراجعة · التالي':'تمت المراجعة'}</button></div></footer>
 </section></div>;
 return typeof document==='undefined'?dialog:createPortal(dialog,document.body);
}
export function PayrollPreviewContent({preview}){
 const d=preview?.salary||{},m=preview?.employee||{};
 return <div className="payroll-preview-content">
   <div className="payroll-preview-person"><div><h3>{preview.employee_name||'الموظف'}</h3><small>{preview.employee_number||'—'} · {preview.month} · {preview.company}</small></div><div><small>صافي المستحق</small><strong>{money(d.net)}</strong></div></div>
   <h3>بيانات الموظف والتخصيص</h3><div className="payroll-preview-grid"><Field label="المسمى الوظيفي" value={m.job}/><Field label="حالة الموظف" value={m.employment_status}/><Field label="شركة السجل" value={preview.source_company}/><Field label="شركة العمل" value={m.working_company||preview.company}/><Field label="المشروع" value={preview.project}/><Field label="شركة تحميل الراتب" value={preview.cost_company}/><Field label="مركز التكلفة" value={preview.cost_project}/>{preview.manager_name&&<Field label="المدير المباشر" value={preview.manager_name}/>}</div>
   {preview.allocations?.length>0&&<div className="payroll-preview-allocations">{preview.allocations.map((a,i)=><span key={i}>{a.project} · {val(a.percent)}%</span>)}</div>}
   <h3>مكونات الأجر مقارنة بسجل الموظف</h3><div className="table-wrap payroll-preview-comparison"><table><thead><tr><th>البند</th><th>سجل الموظف</th><th>مسير الشهر</th></tr></thead><tbody>{[['الأساسي','basic'],['السكن','housing'],['النقل','transport'],['إجمالي الأجر','salary']].map(([label,key])=><tr key={key}><td>{label}</td><td>{money(m[key])}</td><td>{money(d[key])}</td></tr>)}</tbody></table></div>
   <h3>الاستحقاقات والخصومات</h3><div className="payroll-preview-grid"><Field label="ساعات إضافية" value={d.overtime_hours}/><Field label="قيمة الإضافي" value={d.overtime} amount/><Field label="المكافآت" value={d.bonus} amount/><Field label="البدلات الإضافية" value={d.extra_allowance} amount/><Field label="أيام الغياب" value={d.absence_days}/><Field label="خصم الغياب" value={d.absence_deduction} amount/><Field label="أيام الإيقاف" value={d.suspension_days}/><Field label="الإيقاف دون أجر" value={d.suspension_unpaid_days}/><Field label="خصم السلف المجدولة" value={Math.max(0,Number(d.advance_deduction||0)-Number(d.unscheduled_advance_deduction||0))} amount/><Field label="خصم سلف غير مجدولة" value={d.unscheduled_advance_deduction??0} amount/><Field label="الخصومات المجدولة" value={d.scheduled_deduction} amount/><Field label="خصومات أخرى" value={d.deductions} amount/></div>
   <h3>توزيع الصرف</h3><div className="payroll-preview-grid payroll-preview-money"><Field label="الصافي" value={d.net} amount/><Field label="كاش" value={d.cash_amount} amount/><Field label="تحويل بنكي" value={d.bank_amount} amount/></div>
   {(d.review_reason||d.exception_note||d.monthly_inputs_pending)&&<div className="payroll-preview-error"><strong>ملاحظات المسير</strong>{d.review_reason&&<p>{d.review_reason}</p>}{d.exception_note&&<p>{d.exception_note}</p>}{d.monthly_inputs_pending&&<p>الاستحقاقات تحتاج مزامنة قبل الاعتماد.</p>}</div>}
  </div>;
}
export function PayrollSelectionBar({items,selection,selected,ready,canStage,canSend,saving,onSelectAll,onSelectReviewed,onClear,onReview,onStage,onSend}){
 if(!items.length)return null;
 const pending=selected.filter(row=>!ready(row)).length,reviewed=selected.length-pending;
 return <div className="payroll-select-bar" dir="rtl"><strong>اختيار الموظفين</strong><button type="button" disabled={saving||selected.length===items.length} onClick={onSelectAll}>تحديد الكل ({items.length})</button><button type="button" disabled={saving||!items.some(ready)} onClick={onSelectReviewed}>تحديد المراجعين</button><button type="button" disabled={saving||!selected.length} onClick={onClear}>إلغاء التحديد</button><button type="button" className="primary" disabled={saving||!selected.length} onClick={canStage?onStage:onReview}>{canStage?'مراجعة واعتماد المحدد للسلة':'فتح بيانات المحدد'} ({selected.length})</button>{canSend&&<button type="button" className="primary" disabled={saving||!selected.length||pending>0} onClick={onSend}>إرسال المحدد لإدارة المشاريع ({reviewed})</button>}<small role="status">{selected.length} محدد · {reviewed} تمت مراجعته · {pending} يحتاج معاينة</small>{canStage&&selected.length>0&&<small className="payroll-review-guidance">تأكيد واحد بعد عرض جميع الرواتب المحددة يراجعها ويضيفها للسلة.</small>}</div>;
}

export function PayrollGroupPreviewDialog({queue,entries={},loading,saving,error='',onConfirm,onClose,onRefresh,onEdit,canEdit}){
 const close=useRef(null);
 const [selected,setSelected]=useState(()=>queue.items.filter(item=>queue.stage||!item.already_reviewed).map(item=>item.row_id));
 const [expanded,setExpanded]=useState([]);
 useEffect(()=>{close.current?.focus()},[]);
 const pending=queue.items.filter(item=>(queue.stage||!item.already_reviewed)&&!entries[item.row_id]?.confirmed);
 const ids=selected.filter(id=>pending.some(item=>item.row_id===id));
 const confirmable=pending.filter(item=>Boolean(groupReviewCandidates(queue,entries,[item.row_id])));
 const loaded=queue.items.filter(item=>entries[item.row_id]?.preview).length;
 const reviewed=queue.stage?queue.items.filter(item=>item.already_reviewed).length:queue.items.length-pending.length;
 const failures=queue.items.filter(item=>entries[item.row_id]?.error).length;
 const allExpanded=queue.items.every(item=>expanded.includes(item.row_id));
 const canConfirm=!saving&&!loading&&!queue.reconcileRequired&&Boolean(groupReviewCandidates(queue,entries,ids));
 const role=queue.kind==='manager'?'مراجعة المدير المباشر':queue.kind==='prep'?'إعداد الراتب':'مراجعة إدارة المشاريع';
 const dialog=<div className="modal-backdrop payroll-preview-backdrop" role="presentation"><section className="modal payroll-preview-dialog payroll-group-preview-dialog" dir="rtl" role="dialog" aria-modal="true" aria-label="معاينة جماعية لرواتب الموظفين" onKeyDown={e=>{if(e.key==='Escape'&&!saving){e.stopPropagation();onClose()}}}>
  <header className="payroll-preview-head"><div><h2>معاينة جماعية لرواتب الموظفين ({queue.items.length})</h2><small>{queue.stage?'مراجعة واعتماد إلى السلة · جميع الموظفين المحددين في نافذة واحدة':role+' · جميع الموظفين المحددين في نافذة واحدة'}</small></div><button ref={close} type="button" onClick={onClose} disabled={saving}>إغلاق</button></header>
  <div className="payroll-group-preview-toolbar"><div className="payroll-group-preview-stat"><strong>{loaded} / {queue.items.length}</strong><small>{loading?'جارٍ تحميل البيانات':'تم تحميل البيانات'}</small></div><div className="payroll-group-preview-stat"><strong>{reviewed}</strong><small>تمت المراجعة</small></div><div className="payroll-group-preview-stat"><strong>{ids.length}</strong><small>محدد للمراجعة</small></div>{failures>0&&<span className="payroll-group-preview-failure" role="alert">{failures} تحتاج إجراءً منفصلًا؛ راجع سبب التعذر أمام كل موظف</span>}<div className="payroll-group-preview-tools"><button type="button" disabled={saving||!pending.length} onClick={()=>setSelected(pending.map(item=>item.row_id))}>{queue.stage?'تحديد الكل':'تحديد غير المراجعين'}</button>{failures>0&&<button type="button" disabled={saving||!confirmable.length} onClick={()=>setSelected(confirmable.map(item=>item.row_id))}>تحديد الجاهزين فقط ({confirmable.length})</button>}<button type="button" disabled={saving||!ids.length} onClick={()=>setSelected([])}>إلغاء التحديد</button><button type="button" onClick={()=>setExpanded(allExpanded?[]:queue.items.map(item=>item.row_id))}>{allExpanded?'طي جميع التفاصيل':'عرض جميع التفاصيل'}</button></div></div>
  {saving&&queue.stage&&<div role="status" aria-live="polite" className="payroll-group-preview-toolbar"><strong>جارٍ الاعتماد والتحقق من انتقال الرواتب إلى السلة…</strong><small>انتظر النتيجة؛ لا تُعِد التأكيد.</small></div>}
  {error&&<div className="payroll-preview-error" role="alert"><p>{error}</p>{queue.reconcileRequired&&<button type="button" disabled={saving} onClick={onRefresh}>إغلاق وتحديث المسير</button>}</div>}
  <div className="payroll-group-preview-body">
   <table className="payroll-group-preview-table"><thead><tr><th>اختيار</th><th>الموظف / الرقم الوظيفي</th><th>الشركة</th><th>الأساسي</th><th>السكن</th><th>النقل</th><th>قسط السلفة</th><th>خصومات مجدولة</th><th>صافي المستحق</th><th>كاش</th><th>تحويل</th><th>الحالة والتفاصيل</th></tr></thead><tbody>{queue.items.map(item=>{
    const id=item.row_id,entry=entries[id],preview=entry?.preview,d=preview?.salary||{},done=(!queue.stage&&item.already_reviewed)||entry?.confirmed,open=expanded.includes(id);
    return <Fragment key={id}><tr className={done?'payroll-group-reviewed':ids.includes(id)?'payroll-group-selected':''}><td><input type="checkbox" checked={!done&&ids.includes(id)} disabled={saving||done} aria-label={'اختيار '+item.employee_name} onChange={e=>setSelected(old=>e.target.checked?[...new Set([...old,id])]:old.filter(x=>x!==id))}/></td><td><strong>{preview?.employee_name||item.employee_name||'الموظف'}</strong><small>{preview?.employee_number||item.employee_number||'—'}</small></td><td>{preview?.company||item.company||'—'}</td><td>{money(d.basic)}</td><td>{money(d.housing)}</td><td>{money(d.transport)}</td><td>{money(d.advance_deduction)}</td><td>{money(d.scheduled_deduction)}</td><td className="payroll-group-net">{money(d.net)}</td><td>{money(d.cash_amount)}</td><td>{money(d.bank_amount)}</td><td><span className={'payroll-group-state '+(done?'done':entry?.error?'failed':'')}>{done?'تمت المراجعة':entry?.error?'تعذر التحقق':preview?item.already_reviewed?'تمت مراجعتها سابقًا':'جاهز للمراجعة':'جارٍ التحميل'}</span>{entry?.error&&<small role="alert" className="payroll-group-preview-failure">{entry.error}</small>}<div className="payroll-group-row-actions">{preview&&<button type="button" aria-expanded={open} onClick={()=>setExpanded(old=>open?old.filter(x=>x!==id):[...old,id])}>{open?'طي البيانات':'فتح بيانات الموظف'}</button>}{!done&&!saving&&canEdit?.(item)&&<button type="button" disabled={loading} onClick={()=>onEdit(item)}>تعديل</button>}</div></td></tr>
    {open&&preview&&<tr className="payroll-group-detail"><td colSpan={12}><PayrollPreviewContent preview={preview}/></td></tr>}</Fragment>;
   })}</tbody></table>
  </div>
  <footer className="payroll-preview-footer"><small>{queue.stage?'راجع جميع القيم؛ تأكيد واحد يعتمد المحدد ويضيفه للسلة. إذا تعذّر أي راتب فلن يعتمد أي راتب من المجموعة حتى تصحيحه أو إلغاء تحديده. لا إرسال للمالية.':'راجع القيم وتفاصيل الموظفين المحددين. التأكيد يسجل المراجعة فقط؛ الاعتماد للسلة والإرسال للمالية مرحلتان منفصلتان.'}</small><div>{failures>0&&<button type="button" disabled={saving} onClick={onRefresh}>إغلاق وتحديث المسير</button>}<button type="button" onClick={onClose} disabled={saving}>{queue.stage?'إلغاء':reviewed?'العودة للاعتماد':'إغلاق'}</button><button type="button" className="primary" disabled={!canConfirm} onClick={()=>onConfirm(ids)}>{saving?(queue.stage?'جارٍ الاعتماد الجماعي…':'جارٍ حفظ المراجعات…'):(queue.stage?'تأكيد المراجعة والاعتماد للسلة (':'تمت مراجعة المحدد (')+ids.length+')'}</button></div></footer>
 </section></div>;
 return typeof document==='undefined'?dialog:createPortal(dialog,document.body);
}
