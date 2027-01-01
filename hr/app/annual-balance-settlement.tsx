// @ts-nocheck
'use client';
import {useMemo,useState,useRef} from 'react';
import {annualSettlementYears} from '../lib/leave-annual-settlement.mjs';
import {annualClaimCandidates,annualSettlementSponsored,annualClaimSalaryReference} from '../lib/annual-wage-claim.mjs';
import {travelTicketBalance} from '../lib/leave-travel-tickets.mjs';
import {isEditableLeaveDues,isFinanceReturnedLeaveDues} from '../lib/leave-dues-payment.mjs';
import {DEFAULT_TRAVEL_TICKET_FARE} from '../lib/travel-ticket-fare.mjs';
import {annualSettlementPreview} from '../lib/annual-settlement-preview.mjs';
const num=n=>Number(n||0).toLocaleString('ar-SA',{maximumFractionDigits:2});
const editable=d=>isEditableLeaveDues(d)&&!d.data?.paid_at&&!d.data?.payment_reference&&!d.data?.payment_receipt;
const active=r=>!r.data?._deleted&&!r.data?._archived&&!['rejected','cancelled'].includes(r.status);
const fareForYear=(y,d=null)=>d?.data?.travel_amount??(y.ticketAvailable?DEFAULT_TRAVEL_TICKET_FARE:0);
const previewForYear=(y,d=null)=>annualSettlementPreview(y.remaining,y.reference?.salary,fareForYear(y,d));
const statusLabel={finance:'لدى المالية للمراجعة',finance_approved:'معتمد للصرف',paid:'تم الصرف',returned:'بانتظار المراجعة',draft:'بانتظار المراجعة',approved:'لدى المالية'};
export default function AnnualBalanceSettlement({rows,employees,today,canPrepare,canFinance,canPay,canPrint,saving,onSubmit,onWageReview,onLegacyReview,onPrint,companyName}){
 const [search,setSearch]=useState(''),[expanded,setExpanded]=useState({}),[allOpen,setAllOpen]=useState(false),[form,setForm]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 const groups=useMemo(()=>employees.filter(annualSettlementSponsored).map(emp=>{
  const leaves=rows.filter(r=>r.module==='leave'&&r.data?.employee_id===emp.id&&active(r));
  const dues=rows.filter(r=>r.module==='leave_dues'&&active(r)&&(r.data?.employee_id===emp.id||leaves.some(l=>l.id===r.data?.leave_id)));
  const account=emp.employee_settlement_years||annualSettlementYears(emp.data,leaves,today);
  const tickets=emp.employee_ticket_summary||travelTicketBalance(emp.data,leaves,dues,today);
  const candidates=canPrepare?annualClaimCandidates(rows,emp,'',today):[];
  const payroll=rows.filter(r=>r.module==='payroll'&&active(r)&&r.data.employee_id===emp.id);
  const years=account.years.filter(y=>y.completed).map(y=>{
   const claim=dues.filter(r=>r.data.source==='balance_settlement'&&r.data.settlement_year===y.date);
   const wageClaims=dues.filter(r=>r.data.annual_claim_year===y.date&&r.data.annual_claim_no);
   const ticket=tickets.year_schedule?.find(t=>t.date===y.date),wages=candidates.filter(c=>c.year===y.date);
   const months=[...new Set(payroll.filter(r=>r.data.month>=y.from.slice(0,7)&&r.data.month<=new Date(Date.parse(y.date)-86400000).toISOString().slice(0,7)).map(r=>r.data.month))].sort().map(month=>({month,salary:annualClaimSalaryReference(payroll,emp.id,month)})).filter(x=>x.salary>0);
   const saved=emp.data.annual_leave_salary_references?.[y.date];
   const recorded=claim.find(d=>Number(d.data.balance_reference_salary)>0)?.data.balance_reference_salary??claim.find(d=>Number(d.data.salary_basis)>0)?.data.salary_basis;
   const oldTicketPaid=d=>d.status==='paid'&&!d.data.financial_balance_settlement&&!Number(d.data.balance_financial_days||d.data.days||0);
   const currentClaims=claim.filter(d=>!oldTicketPaid(d));
   const locked=Number(y.financialSettledDays)>0||currentClaims.some(d=>!editable(d));
   const historical=locked&&recorded?{salary:recorded,source:'البيان المحفوظ'}:Number(saved?.salary)>0?{salary:saved.salary,source:'راتب السنة المعتمد'}:recorded?{salary:recorded,source:'البيان المحفوظ'}:months.at(-1);
   return {...y,claim,currentClaims,wageClaims,ticket,wages,months,reference:historical,locked,ticketAvailable:ticket?.status==='available',available:!currentClaims.length&&!Number(y.financialSettledDays)&&(ticket?.status==='available'||y.remaining>0)};
  }).filter(y=>canPrepare?(y.remaining>0||y.available||y.claim.length||y.wages.length||y.wageClaims.length):(y.claim.length||y.wageClaims.length));
  return {emp,years,account};
 }).filter(g=>g.years.length||canPrepare&&Number(g.account.unallocated)>0),[rows,employees,today,canPrepare]);
 const query=search.trim().toLowerCase(),shown=groups.filter(g=>!query||[g.emp.data.name,g.emp.data.code,companyName(g.emp),...g.years.flatMap(y=>[y.from,y.date])].join(' ').toLowerCase().includes(query));
 const open=(g,y,d=null)=>{setError('');setForm({emp:g.emp,year:y,due:d,salary:String(y.reference?.salary??d?.data?.balance_reference_salary??''),fare:String(d?.data?.travel_amount??(y.ticketAvailable?DEFAULT_TRAVEL_TICKET_FARE:0)),evidence:d?.data?.notes||'',confirmed:false,method:'bank',reference:'',reason:'',mode:'prepare'})};
 const openSalary=(g,y)=>{setError('');setForm({emp:g.emp,year:y,salary:String(y.reference?.salary??''),mode:'salary'})};
 const action=(g,y,d,mode)=>{setError('');setForm({emp:g.emp,year:y,due:d,mode,salary:String(d.data.balance_reference_salary||''),fare:String(d.data.travel_amount||''),method:'bank',reference:'',reason:'',confirmed:false})};
 const submit=async()=>{if(!form||lock.current)return;lock.current=true;setBusy(true);setError('');try{
  const f=form,prepare=f.mode==='prepare';
  if(f.mode==='salary'){
   if(!Number.isFinite(Number(f.salary))||Number(f.salary)<=0||Number(f.salary)>1e9)throw Error('أدخل راتب السنة الصحيح');
   await onSubmit({action:'set_annual_leave_salary_reference',module:'leave_dues',employee_id:f.emp.id,employee_revision:f.emp.revision,year:f.year.date,salary:Number(f.salary)});
   setForm(null);return;
  }
  if(prepare&&(!f.confirmed||!f.evidence.trim()||!(Number(f.salary)>0)||!String(f.fare).trim()||!Number.isFinite(Number(f.fare))||Number(f.fare)<0||!(f.year.remaining*Number(f.salary)/30+Number(f.fare)>0)))throw Error('أدخل الراتب التاريخي والمستحقات ومرجع عدم الصرف وأكد المراجعة');
  if(f.mode==='finance_return'&&!f.reason.trim())throw Error('أدخل سبب الإعادة');
  if(f.mode==='pay'&&(!f.reference.trim()||!f.confirmed))throw Error('أدخل مرجع الدفعة الفعلية وأكد تنفيذها');
  if(f.mode==='finance_approve'&&!f.confirmed)throw Error('أكد مراجعة الاستحقاق وعدم الصرف السابق');
  await onSubmit(prepare?{action:'prepare_independent_annual_settlement',module:'leave_dues',employee_id:f.emp.id,employee_revision:f.emp.revision,year:f.year.date,id:f.due?.id,revision:f.due?.revision,salary:Number(f.salary),expected_balance_days:f.year.remaining,travel_amount:Number(f.fare),evidence:f.evidence,confirmed_unpaid:true}:{action:'independent_annual_settlement_workflow',module:'leave_dues',id:f.due.id,revision:f.due.revision,decision:f.mode,reason:f.reason,reference:f.reference,method:f.method,confirmed:f.confirmed});
  setForm(null);
 }catch(e){setError(e?.message||'تعذر حفظ التسوية')}finally{lock.current=false;setBusy(false)}};
 const formPreview=form&&['salary','prepare'].includes(form.mode)?annualSettlementPreview(form.year.remaining,form.salary,form.mode==='salary'?fareForYear(form.year,form.year.currentClaims.length===1?form.year.currentClaims[0]:null):form.fare):null;
 const previewSummary=(y,d=null)=>{const p=previewForYear(y,d);if(!p)return <small style={{display:'block',color:'#84572f'}}>أدخل راتب السنة لإكمال احتساب قيمة الرصيد والتذكرة</small>;return <div style={{marginTop:4}}><strong style={{color:'#326247'}}>المستحق بعد الاحتساب: {num(p.net)} ر.س</strong><small style={{display:'block'}}>{num(p.days)} يوم = {num(p.wages)} ر.س + تذكرة {num(p.fare)} ر.س</small>{d&&Number(d.data.net)!==p.net&&<small style={{display:'block',color:'#805b36'}}>المبلغ المسجل سابقًا: {num(d.data.net)} ر.س — يُحدّث عند الإحالة</small>}</div>};
 const style={padding:'10px 12px',borderBottom:'1px solid #ddd',verticalAlign:'middle',textAlign:'right'};
 return <section className="panel" dir="rtl" style={{padding:16,marginBottom:14}}>
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}><h2 style={{margin:0}}>تسوية المستحقات السنوية المستقلة</h2><strong>{shown.length} موظف · {shown.reduce((n,g)=>n+g.years.length,0)} سنة استحقاق</strong></div>
  <p>سنوات الخدمة من تاريخ التعيين. يمكن تسوية قيمة الرصيد السنوي ماليًا مع إبقاء الأيام متاحة للإجازة لاحقًا. لا يتغير راتب الموظف أو المسير الحالي.</p>
  <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12}}><input aria-label="بحث بالاسم أو رقم الموظف أو السنة" placeholder="بحث بالاسم أو رقم الموظف أو السنة" value={search} onChange={e=>setSearch(e.target.value)} style={{flex:'1 1 250px'}}/><button onClick={()=>{setAllOpen(true);setExpanded({})}}>+ فتح الكل</button><button onClick={()=>{setAllOpen(false);setExpanded({})}}>− إغلاق الكل</button></div>
  {!shown.length&&<p>لا توجد سنوات أو مطالبات مطابقة.</p>}
  {shown.map(g=>{const opened=expanded[g.emp.id]??(allOpen||Boolean(query));return <article key={g.emp.id} style={{border:'1px solid #d5c5a1',borderRadius:8,marginBottom:10,overflow:'hidden'}}>
   <button type="button" aria-expanded={opened} onClick={()=>setExpanded(p=>({...p,[g.emp.id]:!opened}))} style={{width:'100%',display:'flex',alignItems:'center',justifyContent:'space-between',textAlign:'right',background:'#f4ead4',border:0,padding:12,borderRadius:0}}><strong>{opened?'−':'+'}　{g.emp.data.name} · {g.emp.data.code} · {companyName(g.emp)}</strong><span>{g.years.length} سنة | الرصيد السابق {num(g.years.reduce((n,y)=>n+y.remaining,0))} يوم</span></button>
   {opened&&<><div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',minWidth:850}}><thead><tr style={{background:'#242424',color:'white'}}>{['سنة الخدمة','مستحق','مستهلك','الرصيد المحفوظ','الراتب التاريخي','التذكرة / حالة المطالبة','الإجراء'].map(x=><th style={style} key={x}>{x}</th>)}</tr></thead><tbody>{g.years.map((y,i)=><tr key={y.date} style={{background:i%2?'#f8f7f3':'white'}}><td style={style}>{y.from} — {new Date(Date.parse(y.date)-86400000).toISOString().slice(0,10)}</td><td style={style}>{num(y.earned)} يوم</td><td style={style}>{num(y.consumed)} يوم</td><td style={style}><strong>{num(y.remaining)} يوم</strong>{y.settled>0&&<small> (تسوية سابقة {num(y.settled)} يوم)</small>}{y.financialSettledDays>0&&<small style={{display:'block',color:'#326247'}}>مسوى ماليًا: {num(y.financialSettledDays)} يوم · {num(y.financialSettledAmount)} ر.س</small>}</td><td style={style}>{y.reference?<>{num(y.reference.salary)} ر.س <small> ({y.reference.source||y.reference.month})</small></>:'يحتاج بيان الراتب'}{y.reference&&<small style={{display:'block'}}>قيمة الرصيد: {num(y.remaining*y.reference.salary/30)} ر.س</small>}{canPrepare&&!y.locked&&<button type="button" disabled={saving||busy} onClick={()=>openSalary(g,y)}>تعديل راتب السنة</button>}{y.months.length>0&&<details><summary>الرواتب الشهرية</summary>{y.months.map(m=><div key={m.month}>{m.month}: {num(m.salary)} ر.س</div>)}</details>}</td><td style={style}>{y.ticketAvailable?'متاحة للمراجعة':y.ticket?.status==='used'?'موثقة بالصرف':y.ticket?.status==='reserved'?'محجوزة بمطالبة':'غير متاحة'}{y.claim.map(d=><div key={d.id}><strong>{d.data.document_no}</strong> · {statusLabel[d.status]||d.status}{canPrepare&&editable(d)&&y.currentClaims.length===1?previewSummary(y,d):<> · {num(d.data.net)} ر.س</>}</div>)}{canPrepare&&y.available&&previewSummary(y)}{y.wageClaims.map(d=><div key={d.id}>أجور: {d.data.document_no} · {statusLabel[d.status]||d.status} · {num(d.data.net)} ر.س</div>)}</td><td style={style}>
   {canPrepare&&y.available&&<button className="primary" disabled={saving||busy} onClick={()=>open(g,y)}>مراجعة التسوية وإرسالها للمالية</button>}
   {canPrepare&&y.wages.length>0&&<button disabled={saving||busy} onClick={()=>onWageReview(g.emp,y.date,y.reference?.salary)}>مراجعة أجور مأخوذة ({num(y.wages.reduce((n,c)=>n+c.lines.reduce((m,l)=>m+l.days,0),0))} يوم)</button>}
   {y.claim.map(d=>d.data.independent_year_settlement?<div key={d.id} style={{display:'flex',flexWrap:'wrap',gap:5,marginTop:4}}>
    {canPrepare&&editable(d)&&<button className="primary" disabled={saving||busy} onClick={()=>open(g,y,d)}>مراجعة وإرسال للمالية</button>}
    {canFinance&&['finance','finance_approved'].includes(d.status)&&<button disabled={saving||busy} onClick={()=>action(g,y,d,'finance_return')}>إعادة للمراجعة</button>}
    {canFinance&&d.status==='finance'&&<button className="primary" disabled={saving||busy} onClick={()=>action(g,y,d,'finance_approve')}>مراجعة واعتماد</button>}
    {canPay&&d.status==='finance_approved'&&<button className="primary" disabled={saving||busy} onClick={()=>action(g,y,d,'pay')}>توثيق الصرف</button>}
    {canPrint&&['finance_approved','paid'].includes(d.status)&&<button onClick={()=>onPrint(d)}>عرض وطباعة السند</button>}
   </div>:canPrepare&&editable(d)&&y.currentClaims.length===1?<button key={d.id} className="primary" disabled={saving||busy} onClick={()=>open(g,y,d)}>مراجعة وإرسال للمالية</button>:<button key={d.id} disabled={saving||busy} onClick={()=>['finance_approved','paid'].includes(d.status)&&canPrint?onPrint(d):onLegacyReview(d,leavesFor(rows,d))}>عرض التسوية القائمة</button>)}
   {!y.available&&!y.claim.length&&!y.wages.length&&<small>رصيد محفوظ دون صرف جديد</small>}
   </td></tr>)}</tbody></table></div>{g.account.unallocated>0&&<p style={{padding:'0 12px'}}>رصيد غير موزع: {num(g.account.unallocated)} يوم — يتطلب توزيعًا موثقًا.</p>}</>}
  </article>})}
  {form&&<div role="dialog" aria-label="مراجعة التسوية السنوية" style={{position:'fixed',inset:0,zIndex:1200,background:'#0008',display:'grid',placeItems:'center',padding:16}}><div className="panel" style={{background:'white',width:'min(720px,100%)',maxHeight:'90vh',overflow:'auto',padding:20,borderRadius:12}}>
   <h3>تسوية مستقلة · {form.emp.data.name}</h3><p>{form.year.from} — {form.year.date} | الرصيد المحفوظ: <strong>{num(form.year.remaining)} يوم</strong></p>
   {form.mode==='salary'?<><label>الراتب الشهري التاريخي لهذه السنة (ريال)<input type="number" min="0.01" step="0.01" max="1000000000" value={form.salary} onChange={e=>setForm(p=>({...p,salary:e.target.value}))}/></label><p>قيمة رصيد الأيام: <strong>{formPreview?num(formPreview.wages)+' ر.س':'—'}</strong></p><p>قيمة التذكرة: {formPreview?num(formPreview.fare)+' ر.س':'—'} · <strong>إجمالي المستحق: {formPreview?num(formPreview.net)+' ر.س':'—'}</strong></p><p>يُحفظ راتب سنة الاستحقاق فقط، دون تعديل الراتب الحالي أو المسير أو أي بيان مصروف.</p></>:form.mode==='prepare'?<><label>الراتب الشهري التاريخي (ريال)<input type="number" min="0" value={form.salary} onChange={e=>setForm(p=>({...p,salary:e.target.value}))}/></label><p>مستحقات رصيد الأيام: <strong>{formPreview?num(formPreview.wages)+' ر.س':'—'}</strong> (تظل الأيام متاحة للاستخدام)</p><label>قيمة التذكرة المستحقة (ريال)<input type="number" min="0" disabled={!form.year.ticketAvailable&&!(Number(form.due?.data?.travel_amount)>0)} value={form.fare} onChange={e=>setForm(p=>({...p,fare:e.target.value}))}/></label><label>مرجع إثبات استحقاق الرصيد والتذكرة وعدم صرفهما<textarea value={form.evidence} onChange={e=>setForm(p=>({...p,evidence:e.target.value}))}/></label><p><strong>صافي المطالبة المالية: {formPreview?num(formPreview.net)+' ر.س':'—'}</strong></p>{form.due&&<p>رقم البيان: {form.due.data.document_no} · الصافي السابق: {num(form.due.data.net)} ر.س. سيُعاد استخدام البيان نفسه مع تسوية قيمة الرصيد والتذكرة، وتظل الأيام محفوظة.</p>}</>:<><p>رقم المطالبة: {form.due.data.document_no} | قيمة المطالبة: {num(form.due.data.net)} ر.س</p><p>الراتب التاريخي: {num(form.due.data.balance_reference_salary)} ر.س | أيام مسواة ماليًا: {num(form.due.data.balance_financial_days)} | قيمتها: {num(form.due.data.balance_financial_amount)} ر.س | التذكرة: {num(form.due.data.travel_amount)} ر.س | المرجع: {form.due.data.notes}</p>{form.mode==='finance_return'?<label>سبب الإعادة<textarea value={form.reason} onChange={e=>setForm(p=>({...p,reason:e.target.value}))}/></label>:form.mode==='pay'?<><label>طريقة الصرف<select value={form.method} onChange={e=>setForm(p=>({...p,method:e.target.value}))}><option value="bank">تحويل بنكي</option><option value="cash">نقدًا</option></select></label><label>مرجع الدفعة الفعلية<input value={form.reference} onChange={e=>setForm(p=>({...p,reference:e.target.value}))}/></label></>:null}</>}
   {!['finance_return','salary'].includes(form.mode)&&<label style={{display:'flex',gap:8,alignItems:'center',margin:'12px 0'}}><input type="checkbox" checked={form.confirmed} onChange={e=>setForm(p=>({...p,confirmed:e.target.checked}))}/>{form.mode==='pay'?'أؤكد تنفيذ الدفعة الفعلية بالفعل':'أؤكد مراجعة المستندات وعدم سبق الصرف'}</label>}
   {error&&<p role="alert" style={{color:'#b00020'}}>{error}</p>}
   <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}><button disabled={busy} onClick={()=>setForm(null)}>إغلاق</button><button className="primary" disabled={saving||busy} onClick={submit}>{busy?'جاري الحفظ…':({salary:'حفظ راتب السنة',prepare:'إرسال التسوية للمالية',finance_approve:'اعتماد للصرف',finance_return:'إعادة للمراجعة',pay:'توثيق الصرف'})[form.mode]}</button></div>
  </div></div>}
 </section>
}
const leavesFor=(rows,d)=>rows.find(r=>r.module==='leave'&&r.id===d.data?.leave_id);
