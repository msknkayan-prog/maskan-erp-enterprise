'use client';
import {useMemo,useState,useRef} from 'react';
import {printScopedRecord} from '../lib/single-page-print.mjs';
import {companies,companyDisplayName} from '../lib/modules.mjs';
import {requestDisplayCompany,requestMatchesCompany} from '../lib/request-company-scope.mjs';
const money=(x:any)=>x===null||x===undefined||x===''?'يحتاج التحقق':Number(x).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' ر.س';
const num=(v:any)=>v===null||v===undefined?'':String(v);
const text=(v:any)=>String(v||'').trim();
const approved=(r:any)=>r.status==='finance_approved';
const paid=(r:any)=>r.status==='paid'||Boolean(r.data?.paid_at);
export function settlementStageLabel(r:any){return paid(r)?'تم الصرف / الإغلاق':approved(r)?'اعتماد مالي نهائي — بانتظار الصرف':'بانتظار مراجعة واعتماد المالية';}
export default function ResignationSettlements({records,company,saving,onAction,selectedId='',readOnly=false}:any){
 const selected=selectedId?records.find((r:any)=>r.id===selectedId&&r.module==='settlements'&&r.data?.source==='resignation'):null;
 const [search,setSearch]=useState('');
 const [stage,setStage]=useState(selectedId?'all':'open');
 const [expanded,setExpanded]=useState(selectedId||'');
 const [review,setReview]=useState<any>(()=>selected?{monthly_salary:num(selected.data.monthly_salary),service_amount:num(selected.data.service_amount),leave_days:num(selected.data.leave_days),reason:selected.data.review_reason||''}:{});
 const [reference,setReference]=useState('');
 const [method,setMethod]=useState(selected&&Number(selected.data.net)===0?'none':'bank');
 const [reason,setReason]=useState('');
 const [sponsorFilter,setSponsorFilter]=useState<string|null>(null);
 const selectedSponsor=sponsorFilter??company??'';
 const index=useMemo(()=>new Map(records.map((r:any)=>[r.id,r])),[records]);
 const displayCompany=(r:any)=>requestDisplayCompany(r,index,companies);
 const source=records.filter((r:any)=>r.module==='settlements'&&r.data?.source==='resignation'&&!r.data?._deleted&&!r.data?._archived&&(selectedId?r.id===selectedId:requestMatchesCompany(r,selectedSponsor,index,companies)));
 const linked=new Map(records.filter((r:any)=>r.module==='payroll').map((r:any)=>[r.id,r]));
 const shown=source.filter((r:any)=>(stage==='all'||stage==='open'&&!paid(r)||stage==='paid'&&paid(r)||stage==='finance'&&r.status==='finance'||stage==='finance_approved'&&approved(r))&&(!search.trim()||[r.data.employee_name,r.data.employee_number,r.data.resignation_code,r.code,r.company,displayCompany(r),r.data.date].join(' ').toLowerCase().includes(search.trim().toLowerCase()))).sort((a:any,b:any)=>String(b.data.date).localeCompare(String(a.data.date)));
 const open=(r:any)=>{
  setExpanded(expanded===r.id?'':r.id);
  setReview({monthly_salary:num(r.data.monthly_salary),service_amount:num(r.data.service_amount),leave_days:num(r.data.leave_days),reason:''});
  setReference('');setReason('');setMethod(Number(r.data.net)===0?'none':'bank');
 };
 const count=source.filter((r:any)=>!paid(r)).length;
 return <details dir="rtl" className="panel" open={Boolean(selectedId)||count>0} style={{padding:12,marginBottom:12,border:'1px solid #d8c99d',background:'#fcfaf4'}}>
  <summary style={{cursor:'pointer',color:'#725b24',fontWeight:700}}>مستحقات الاستقالات والمخالصات النهائية ({count} بانتظار المراجعة أو الصرف)</summary>
  <div style={{marginTop:12}}><small>راتب شهر الاستقالة مرتبط بمسيره الأصلي. صرف المخالصة يشمل مكافأة نهاية الخدمة وتعويض الإجازة فقط، دون تكرار الراتب.</small></div>
  {!selectedId&&<div className="form-grid" style={{margin:'12px 0'}}><label>الشركة الكفيلة<select value={selectedSponsor} onChange={e=>{setSponsorFilter(e.target.value);setExpanded('')}}><option value="">جميع الشركات</option>{companies.map((c:string)=><option key={c} value={c}>{companyDisplayName(c)}</option>)}</select></label>
   <label>بحث الموظف أو رقم الاستقالة<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="الاسم أو الرقم أو الشركة"/></label>
   <label>حالة المخالصة<select value={stage} onChange={e=>{setStage(e.target.value);setExpanded('')}}><option value="open">بانتظار المراجعة والصرف</option><option value="finance">للمراجعة المالية</option><option value="finance_approved">معتمدة للصرف</option><option value="paid">المصروفة والمغلقة</option><option value="all">جميع المخالصات</option></select></label>
  </div>}
  {!shown.length?<p>لا توجد مخالصات مطابقة ضمن الشركة والفلاتر المحددة.</p>:<div className="table-wrap"><table style={{width:'100%'}}><thead><tr><th>الموظف / الشركة</th><th>اعتماد الاستقالة</th><th>راتب الشهر المرتبط</th><th>نهاية الخدمة</th><th>رصيد الإجازة</th><th>تعويض الإجازة</th><th>صافي المخالصة</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>
  {shown.map((r:any)=>{
   const d=r.data,p:any=linked.get(d.payroll_id),salaryPaid=p?.status==='paid'||Boolean(p?.data?.paid_at)||d.payroll_sync_state==='previously_paid';
   return <SettlementEntry key={r.id} row={r} displayCompany={displayCompany(r)} expanded={expanded===r.id} salary={p?.data?.net} salaryPaid={salaryPaid} toggle={()=>open(r)}>
    {expanded===r.id&&<div className="panel" style={{padding:12,marginTop:8,background:'#fff'}}>
     <p style={{marginTop:0}}><strong>مرجع الاستقالة:</strong> {d.resignation_code||d.resignation_id} · <strong>مسير الراتب:</strong> {d.payroll_month||'—'}</p>
     <p><strong>تاريخ التعيين:</strong> {d.hire_date||'يحتاج التحقق'} · <strong>مدة الخدمة:</strong> {d.service_days??'غير مكتملة'} يوم · <strong>إجمالي الإجازة:</strong> {d.leave_entitlement??'يحتاج التحقق'} يوم · <strong>المستخدم:</strong> {d.leave_used??'—'} يوم</p>
     <p>تقدير الاستقالة العادية: المكافأة الكاملة {money(d.service_full_amount)}؛ نسبة الاستحقاق {d.service_fraction==null?'تحتاج التحقق':(d.service_fraction*100).toFixed(2)+'%'}.</p>
     {(d.review_flags||[]).map((f:string,i:number)=><p key={i} style={{color:'#8b571d'}}>• {f}</p>)}
     {(d.prior_settlements||[]).length>0&&<p style={{color:'#a43a28'}}>توجد مخالصة أخرى سبق رصدها في الفترة نفسها. راجع السجلات قبل الاعتماد لمنع ازدواج الصرف.</p>}
     {!readOnly&&r.status==='finance'&&<form onSubmit={async e=>{e.preventDefault();if(!window.confirm('اعتماد مالي نهائي للمخالصة بعد مراجعة جميع المستحقات؟ لا يتم الصرف أو قيد الدفع بهذا الإجراء.'))return;if(await onAction(r,'approve',{review}))setExpanded('')}}>
      <div className="form-grid"><label>الأجر الأخير (ريال)<input type="number" min="0.01" max="10000000" step="0.01" required value={review.monthly_salary} onChange={e=>setReview({...review,monthly_salary:e.target.value})}/></label><label>مكافأة نهاية الخدمة (ريال)<input type="number" min="0" step="0.01" required value={review.service_amount} onChange={e=>setReview({...review,service_amount:e.target.value})}/></label><label>أيام الإجازة المستحقة<input type="number" min="0" max="10000" step="0.01" required value={review.leave_days} onChange={e=>setReview({...review,leave_days:e.target.value})}/></label><label>ملاحظة المراجعة / سبب التصحيح<input required minLength={3} maxLength={2000} value={review.reason} onChange={e=>setReview({...review,reason:e.target.value})} placeholder="توثيق الرصيد والأجر وسبب أي تعديل"/></label></div>
      <div style={{margin:'8px 0'}}><strong>التقدير بعد المراجعة:</strong> {review.monthly_salary!==''&&review.service_amount!==''&&review.leave_days!==''?money(Math.round(Number(review.service_amount)+Math.round(Number(review.leave_days)*Number(review.monthly_salary)/30*100)/100)):'أكمل المدخلات'} <small> بعد التقريب إلى أقرب ريال</small></div><button disabled={saving} className="primary" type="submit" >الاعتماد النهائي من المالية</button><small style={{marginInlineStart:8}}>ينقل المخالصة إلى المعتمدة للصرف دون تسجيل صرف فعلي.</small>
     </form>}
     {!readOnly&&approved(r)&&!paid(r)&&<form onSubmit={async e=>{e.preventDefault();if(!window.confirm(Number(d.net)===0?'تأكيد إغلاق المخالصة دون صرف؟':'تأكيد توثيق صرف مبلغ المخالصة فعليًا؟'))return;if(await onAction(r,'pay',{reference,method}))setExpanded('')}}>
      <div className="form-grid"><label>طريقة الصرف<select value={method} onChange={e=>setMethod(e.target.value)}>{Number(d.net)===0?<option value="none">إغلاق دون مبلغ مستحق</option>:<><option value="bank">تحويل بنكي</option><option value="cash">كاش</option></>}</select></label><label>{Number(d.net)===0?'سبب الإغلاق':'مرجع عملية الصرف الفعلية'}<input required minLength={3} maxLength={200} value={reference} onChange={e=>setReference(e.target.value)}/></label></div>
      <button type="submit" className="primary" disabled={saving}>{Number(d.net)===0?'إغلاق دون صرف':'توثيق الصرف الفعلي'}</button>
      <div style={{marginTop:12,display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}><input value={reason} onChange={e=>setReason(e.target.value)} placeholder="سبب إعادة المراجعة"/><button type="button" disabled={saving||reason.trim().length<3} onClick={async()=>{if(await onAction(r,'return',{note:reason}))setExpanded('')}}>إعادة للمراجعة</button></div>
     </form>}
     {approved(r)&&<p><strong>اعتماد المالية:</strong> {String(d.finance_approved_at||'').slice(0,10)||'—'} · بانتظار توثيق الصرف.</p>}{readOnly&&r.status==='finance'&&<p>المخالصة قيد مراجعة المالية. الاعتماد النهائي متاح للمدير المالي المخول فقط.</p>}{paid(r)&&<p>تم {Number(d.net)===0?'الإغلاق دون صرف':'توثيق الصرف'} في {String(d.paid_at||'').slice(0,10)} · المرجع: {d.payment_reference||'—'}</p>}
     {d.review_reason&&<p>ملاحظة المراجعة: {d.review_reason}</p>}
    </div>}
   </SettlementEntry>
  })}
  </tbody></table></div>}
 </details>;
}
function SettlementEntry({row:r,displayCompany,expanded,salary,salaryPaid,toggle,children}:any){
 const d=r.data;
 return <><tr><td><strong>{d.employee_name||d.employee_number||'—'}</strong><div>{companyDisplayName(displayCompany)} · {d.employee_number||'—'}</div>{displayCompany!==r.company&&<small>شركة القيد: {companyDisplayName(r.company)}</small>}</td><td>{d.date}</td><td>{money(salary)}<div><small>{salaryPaid?'مصروف سابقًا':'مسير '+(d.payroll_month||'—')+' – حسب مرحلة المسير'}</small></div></td><td>{money(d.service_amount)}</td><td>{d.leave_days??'يحتاج التحقق'} يوم</td><td>{money(d.leave_amount)}</td><td><strong>{money(d.net)}</strong></td><td><span className={'badge '+r.status}>{settlementStageLabel(r)}</span></td><td><button type="button" onClick={toggle}>{expanded?'إغلاق':paid(r)?'عرض التوثيق':approved(r)?'الصرف / المراجعة':'مراجعة المستحقات'}</button></td></tr>{expanded&&<tr><td colSpan={9}>{children}</td></tr>}</>;
}

/** Register actions use the same finance workflow and immutable revision checks as the finance basket. */
export function SettlementRegisterActions({row,records,saving,canApprove,canPrint,onAction}:any){
 const [mode,setMode]=useState<'review'|'print'|null>(null);
 const printRef=useRef<HTMLElement|null>(null);
 const d=row.data||{},employee=records.find((r:any)=>r.module==='employees'&&r.id===d.employee_id);
 const request=records.find((r:any)=>r.module==='resignations'&&r.id===d.resignation_id);
 const isClosed=paid(row);
 const displayName=d.employee_name||employee?.data?.name||d.employee_number||'غير متاح';
 const reportFields=[
  ['اسم الموظف',displayName],['الرقم الوظيفي',d.employee_number||employee?.data?.code||'—'],
  ['رقم المخالصة',d.document_no||row.code||row.id],['مرجع الاستقالة',d.resignation_code||request?.code||request?.data?.document_no||'—'],
  ['تاريخ التعيين',d.hire_date||employee?.data?.hire_date||'غير مسجل'],['آخر يوم عمل',d.last_work_date||'—'],
  ['تاريخ الطلب',d.date||'—'],['مدة الخدمة',d.service_days==null?'يحتاج التحقق':d.service_days+' يوم'],
  ['الأجر الشهري المرجعي',money(d.monthly_salary)],['مكافأة نهاية الخدمة',money(d.service_amount)],
  ['أيام الإجازة المستحقة',d.leave_days??'يحتاج التحقق'],['تعويض الإجازة',money(d.leave_amount)],
  ['إجمالي المستحقات قبل الخصم',money(d.amount)],['الخصومات',money(d.deductions)],
  ['صافي المخالصة',money(d.net)],['حالة الطلب',settlementStageLabel(row)],
  ['تاريخ الاعتماد المالي النهائي',d.finance_approved_at?String(d.finance_approved_at).slice(0,10):'لم يعتمد بعد'],
  ['مرجع الصرف الفعلي',d.payment_reference||'لم يوثق الصرف']
 ];
 return <><button type="button" className={canApprove&&!isClosed?'primary':undefined} onClick={()=>setMode('review')}>{canApprove&&!isClosed?'مراجعة الطلب':'عرض المراجعة'}</button>{canApprove&&!isClosed&&row.status==='finance'&&<button type="button" onClick={()=>setMode('review')}>الاعتماد النهائي من المالية</button>}{canPrint&&<button type="button" onClick={()=>setMode('print')}>طباعة الطلب</button>}
 {mode&&<div className="modal-backdrop" onClick={()=>!saving&&setMode(null)}><section dir="rtl" role="dialog" aria-modal="true" aria-label={mode==='print'?'معاينة طباعة المخالصة':'مراجعة المخالصة'} className="modal" style={{maxWidth:950,width:'min(950px, 96vw)'}} onClick={e=>e.stopPropagation()}>
  <div className="modal-head"><div><strong>{mode==='print'?'معاينة طباعة المخالصة':'مراجعة المخالصة والاعتماد المالي'}</strong><div>{displayName}</div></div><button type="button" disabled={saving} onClick={()=>setMode(null)}>إغلاق</button></div>
  <div style={{display:'flex',gap:7,margin:'8px 0',flexWrap:'wrap'}}><button type="button" disabled={saving} onClick={()=>setMode('review')}>مراجعة الطلب</button>{canPrint&&<button type="button" disabled={saving} onClick={()=>setMode('print')}>معاينة الطباعة</button>}{mode==='print'&&canPrint&&<button className="primary" type="button" onClick={()=>{if(printRef.current)printScopedRecord(window,printRef.current,{landscape:false,suppressBrowserHeaders:true})}}>طباعة / حفظ PDF</button>}</div>
  {mode==='review'?<ResignationSettlements key={row.id+'|'+row.revision} selectedId={row.id} readOnly={!canApprove} records={records} company={row.company} saving={saving} onAction={onAction}/>:canPrint&&<article ref={printRef} dir="rtl" style={{background:'#fff',color:'#25332b',padding:12,border:'1px solid #d5d6ce',width:'100%',boxSizing:'border-box'}}>
    <header style={{textAlign:'center',borderBottom:'2px solid #b09854',paddingBottom:10,marginBottom:12}}><strong>{companyDisplayName(row.company)}</strong><h2 style={{margin:'8px 0'}}>طلب مخالصة نهائية</h2><p style={{margin:0}}>{settlementStageLabel(row)}</p></header>
    <table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}><tbody>{Array.from({length:Math.ceil(reportFields.length/2)},(_,i)=><tr key={i}>{reportFields.slice(i*2,i*2+2).map(([label,value])=><ReactPair key={label} label={label} value={value}/>)}</tr>)}</tbody></table>
    <div style={{padding:10,marginTop:12,border:'1px solid #ddd8c7',whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}><strong>بيان المراجعة:</strong> {d.review_reason||'بانتظار توثيق نتيجة مراجعة المالية.'}</div>
    <p style={{fontSize:12}}>راتب شهر الاستقالة مرتبط بمسيره الأصلي ولا يُصرف مرة أخرى ضمن المخالصة. طباعة هذا الطلب لا تُعد إثباتًا للصرف.</p>
    <table style={{width:'100%',borderCollapse:'collapse',marginTop:12}}><tbody><tr>{['الإعداد والمراجعة','الاعتماد النهائي — المالية','استلام المستحقات / توثيق الصرف'].map(label=><td key={label} style={{border:'1px solid #aaa',padding:8,height:72,verticalAlign:'top',width:'33%'}}><strong>{label}</strong><p>الاسم: ................................</p>التوقيع: ...............................</td>)}</tr></tbody></table>
   </article>}
 </section></div>}</>;
}
function ReactPair({label,value}:any){return <><th style={{textAlign:'right',whiteSpace:'normal',background:'#f2f1e9',border:'1px solid #c8c9c1',padding:6,width:'22%'}}>{label}</th><td style={{whiteSpace:'normal',border:'1px solid #c8c9c1',padding:6,overflowWrap:'anywhere',width:'28%'}}>{String(value??'—')}</td></>;}
