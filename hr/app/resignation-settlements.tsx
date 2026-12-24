'use client';
import {useMemo,useState} from 'react';
import {companies,companyDisplayName} from '../lib/modules.mjs';
import {requestDisplayCompany,requestMatchesCompany} from '../lib/request-company-scope.mjs';
const money=(x:any)=>x===null||x===undefined||x===''?'يحتاج التحقق':Number(x).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' ر.س';
const num=(v:any)=>v===null||v===undefined?'':String(v);
const text=(v:any)=>String(v||'').trim();
const approved=(r:any)=>r.status==='finance_approved';
const paid=(r:any)=>r.status==='paid'||Boolean(r.data?.paid_at);
export default function ResignationSettlements({records,company,saving,onAction}:any){
 const [search,setSearch]=useState('');
 const [stage,setStage]=useState('open');
 const [expanded,setExpanded]=useState('');
 const [review,setReview]=useState<any>({});
 const [reference,setReference]=useState('');
 const [method,setMethod]=useState('bank');
 const [reason,setReason]=useState('');
 const [sponsorFilter,setSponsorFilter]=useState<string|null>(null);
 const selectedSponsor=sponsorFilter??company??'';
 const index=useMemo(()=>new Map(records.map((r:any)=>[r.id,r])),[records]);
 const displayCompany=(r:any)=>requestDisplayCompany(r,index,companies);
 const source=records.filter((r:any)=>r.module==='settlements'&&r.data?.source==='resignation'&&!r.data?._deleted&&!r.data?._archived&&requestMatchesCompany(r,selectedSponsor,index,companies));
 const linked=new Map(records.filter((r:any)=>r.module==='payroll').map((r:any)=>[r.id,r]));
 const shown=source.filter((r:any)=>(stage==='all'||stage==='open'&&!paid(r)||stage==='paid'&&paid(r)||stage==='finance'&&r.status==='finance'||stage==='finance_approved'&&approved(r))&&(!search.trim()||[r.data.employee_name,r.data.employee_number,r.data.resignation_code,r.code,r.company,displayCompany(r),r.data.date].join(' ').toLowerCase().includes(search.trim().toLowerCase()))).sort((a:any,b:any)=>String(b.data.date).localeCompare(String(a.data.date)));
 const open=(r:any)=>{
  setExpanded(expanded===r.id?'':r.id);
  setReview({monthly_salary:num(r.data.monthly_salary),service_amount:num(r.data.service_amount),leave_days:num(r.data.leave_days),reason:''});
  setReference('');setReason('');setMethod(Number(r.data.net)===0?'none':'bank');
 };
 const count=source.filter((r:any)=>!paid(r)).length;
 return <details dir="rtl" className="panel" open={count>0} style={{padding:12,marginBottom:12,border:'1px solid #d8c99d',background:'#fcfaf4'}}>
  <summary style={{cursor:'pointer',color:'#725b24',fontWeight:700}}>مستحقات الاستقالات والمخالصات النهائية ({count} بانتظار المراجعة أو الصرف)</summary>
  <div style={{marginTop:12}}><small>راتب شهر الاستقالة مرتبط بمسيره الأصلي. صرف المخالصة يشمل مكافأة نهاية الخدمة وتعويض الإجازة فقط، دون تكرار الراتب.</small></div>
  <div className="form-grid" style={{margin:'12px 0'}}><label>الشركة الكفيلة<select value={selectedSponsor} onChange={e=>{setSponsorFilter(e.target.value);setExpanded('')}}><option value="">جميع الشركات</option>{companies.map((c:string)=><option key={c} value={c}>{companyDisplayName(c)}</option>)}</select></label>
   <label>بحث الموظف أو رقم الاستقالة<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="الاسم أو الرقم أو الشركة"/></label>
   <label>حالة المخالصة<select value={stage} onChange={e=>{setStage(e.target.value);setExpanded('')}}><option value="open">بانتظار المراجعة والصرف</option><option value="finance">للمراجعة المالية</option><option value="finance_approved">معتمدة للصرف</option><option value="paid">المصروفة والمغلقة</option><option value="all">جميع المخالصات</option></select></label>
  </div>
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
     {r.status==='finance'&&<form onSubmit={async e=>{e.preventDefault();if(!window.confirm('اعتماد مبالغ المخالصة بعد مراجعة الأجر ومدة الخدمة ورصيد الإجازة والاستثناءات النظامية؟'))return;if(await onAction(r,'approve',{review}))setExpanded('')}}>
      <div className="form-grid"><label>الأجر الأخير (ريال)<input type="number" min="0.01" max="10000000" step="0.01" required value={review.monthly_salary} onChange={e=>setReview({...review,monthly_salary:e.target.value})}/></label><label>مكافأة نهاية الخدمة (ريال)<input type="number" min="0" step="0.01" required value={review.service_amount} onChange={e=>setReview({...review,service_amount:e.target.value})}/></label><label>أيام الإجازة المستحقة<input type="number" min="0" max="10000" step="0.01" required value={review.leave_days} onChange={e=>setReview({...review,leave_days:e.target.value})}/></label><label>ملاحظة المراجعة / سبب التصحيح<input required minLength={3} maxLength={2000} value={review.reason} onChange={e=>setReview({...review,reason:e.target.value})} placeholder="توثيق الرصيد والأجر وسبب أي تعديل"/></label></div>
      <div style={{margin:'8px 0'}}><strong>التقدير بعد المراجعة:</strong> {review.monthly_salary!==''&&review.service_amount!==''&&review.leave_days!==''?money(Math.round(Number(review.service_amount)+Math.round(Number(review.leave_days)*Number(review.monthly_salary)/30*100)/100)):'أكمل المدخلات'} <small> بعد التقريب إلى أقرب ريال</small></div><button disabled={saving} className="primary" type="submit">اعتماد المخالصة للصرف</button>
     </form>}
     {approved(r)&&!paid(r)&&<form onSubmit={async e=>{e.preventDefault();if(!window.confirm(Number(d.net)===0?'تأكيد إغلاق المخالصة دون صرف؟':'تأكيد توثيق صرف مبلغ المخالصة فعليًا؟'))return;if(await onAction(r,'pay',{reference,method}))setExpanded('')}}>
      <div className="form-grid"><label>طريقة الصرف<select value={method} onChange={e=>setMethod(e.target.value)}>{Number(d.net)===0?<option value="none">إغلاق دون مبلغ مستحق</option>:<><option value="bank">تحويل بنكي</option><option value="cash">كاش</option></>}</select></label><label>{Number(d.net)===0?'سبب الإغلاق':'مرجع عملية الصرف الفعلية'}<input required minLength={3} maxLength={200} value={reference} onChange={e=>setReference(e.target.value)}/></label></div>
      <button type="submit" className="primary" disabled={saving}>{Number(d.net)===0?'إغلاق دون صرف':'توثيق الصرف الفعلي'}</button>
      <div style={{marginTop:12,display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}><input value={reason} onChange={e=>setReason(e.target.value)} placeholder="سبب إعادة المراجعة"/><button type="button" disabled={saving||reason.trim().length<3} onClick={async()=>{if(await onAction(r,'return',{note:reason}))setExpanded('')}}>إعادة للمراجعة</button></div>
     </form>}
     {paid(r)&&<p>تم {Number(d.net)===0?'الإغلاق دون صرف':'توثيق الصرف'} في {String(d.paid_at||'').slice(0,10)} · المرجع: {d.payment_reference||'—'}</p>}
     {d.review_reason&&<p>ملاحظة المراجعة: {d.review_reason}</p>}
    </div>}
   </SettlementEntry>
  })}
  </tbody></table></div>}
 </details>;
}
function SettlementEntry({row:r,displayCompany,expanded,salary,salaryPaid,toggle,children}:any){
 const d=r.data;
 return <><tr><td><strong>{d.employee_name||d.employee_number||'—'}</strong><div>{companyDisplayName(displayCompany)} · {d.employee_number||'—'}</div>{displayCompany!==r.company&&<small>شركة القيد: {companyDisplayName(r.company)}</small>}</td><td>{d.date}</td><td>{money(salary)}<div><small>{salaryPaid?'مصروف سابقًا':'مسير '+(d.payroll_month||'—')+' – حسب مرحلة المسير'}</small></div></td><td>{money(d.service_amount)}</td><td>{d.leave_days??'يحتاج التحقق'} يوم</td><td>{money(d.leave_amount)}</td><td><strong>{money(d.net)}</strong></td><td><span className={'badge '+r.status}>{paid(r)?'مغلقة / مصروفة':approved(r)?'معتمدة للصرف':'مراجعة المالية'}</span></td><td><button type="button" onClick={toggle}>{expanded?'إغلاق':paid(r)?'عرض التوثيق':approved(r)?'الصرف / المراجعة':'مراجعة المستحقات'}</button></td></tr>{expanded&&<tr><td colSpan={9}>{children}</td></tr>}</>;
}
