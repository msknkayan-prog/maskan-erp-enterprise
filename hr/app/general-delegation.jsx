'use client';
import {DraftField} from './draft-field';
import {useCallback,useEffect,useRef,useState} from 'react';

const states={active:'سارٍ',scheduled:'مجدول',ended:'انتهى',revoked:'ملغى',unavailable:'متوقف'};
const types={work_suspensions:'إيقاف موظف',scheduled_deductions:'خصم مجدول',leave:'إجازة',advances:'سلفة',resignations:'استقالة',settlements:'تسوية',leave_dues:'مستحقات إجازة',payroll_batches:'مسير رواتب'};
const scopes=g=>[g.approvals&&'الاعتمادات',g.management&&'إدارة المنصة'].filter(Boolean).join('، ');
const parseResponse=async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'تعذر الاتصال بالمنصة');return d};
const url='/api/general-delegation';

export default function GeneralDelegation(){
 const [view,setView]=useState(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [deputy,setDeputy]=useState(''),[leave,setLeave]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState('');
 const [attest,setAttest]=useState(false),[approvals,setApprovals]=useState(false),[management,setManagement]=useState(false);
 const [operation,setOperation]=useState('employee_manager'),[target,setTarget]=useState(''),[manager,setManager]=useState(''),[note,setNote]=useState({});
 const version=useRef(0);
 const refresh=useCallback(async()=>{
  const token=++version.current;
  try{const next=await fetch(url,{cache:'no-store'}).then(parseResponse);if(token===version.current){setView(next);setError('')}}
  catch(e){if(token===version.current){setView(null);setError(e.message)}}
 },[]);
 useEffect(()=>{
  refresh();
  const focused=()=>{if(document.visibilityState==='visible')refresh()};
  const timer=setInterval(focused,15000);
  window.addEventListener('focus',focused);document.addEventListener('visibilitychange',focused);
  return()=>{version.current++;clearInterval(timer);window.removeEventListener('focus',focused);document.removeEventListener('visibilitychange',focused)};
 },[refresh]);
 async function act(body,success){
  setBusy(true);setMessage('');setError('');
  try{
   await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(parseResponse);
   setMessage(success);await refresh();return true;
  }catch(e){await refresh();setError(e.message);return false}finally{setBusy(false)}
 }
 const active=view?.grants.filter(g=>g.deputy_id===view.actor_id&&g.state==='active')||[];
 const approvalGrant=active.find(g=>g.approvals),managementGrant=active.find(g=>g.management);
 const options=view?.management;
 const records=options?(operation==='account_status'?options.accounts.filter(m=>m.id!==view.actor_id):options.rows.filter(r=>r.module===(operation==='employee_manager'?'employees':'projects'))):[];
 const chosen=records.find(r=>r.id===target);
 async function saveGrant(event){
  event.preventDefault();
  if(await act({action:'create',deputy_id:deputy,leave_id:leave||null,start,end,approvals,management,confirm_leave:attest},'تم حفظ التفويض')){
   setDeputy('');setLeave('');setStart('');setEnd('');setAttest(false);setApprovals(false);setManagement(false);
  }
 }
 function selectLeave(id){
  setLeave(id);setAttest(false);
  const row=view.leaves.find(l=>l.id===id);setStart(row?.start_date||'');setEnd(row?.end_date||'');
 }
 async function manage(event){
  event.preventDefault();if(!chosen)return;
  const label=operation==='account_status'?(chosen.is_active?'إيقاف حساب ':'تفعيل حساب '):'تغيير مدير ';
  if(!window.confirm(label+chosen.name+'؟'))return;
  if(await act({action:'execute',grant_id:managementGrant.id,operation,target,revision:chosen.revision,manager_id:manager,enabled:!chosen.is_active},'تم حفظ الإجراء باسمك ضمن التفويض')){setTarget('');setManager('')}
 }
 return <div className="gm-delegation" dir="rtl">
  {error&&<p role="alert" className="review-warning">{error}</p>}{message&&<p role="status">{message}</p>}
  {!view&&!error&&<p role="status">جارٍ تحميل التفويضات…</p>}
  {view?.owner&&<form className="panel" onSubmit={saveGrant}><h2>تفويض خلال الإجازة</h2><fieldset disabled={busy}><div className="form-grid">
   <label>المستخدم المفوّض<select required value={deputy} onChange={e=>setDeputy(e.target.value)}><option value="">اختر مستخدمًا نشطًا</option>{view.choices.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
   <label>فترة الإجازة<select value={leave} onChange={e=>selectLeave(e.target.value)}><option value="">تحديد فترة الإجازة يدويًا</option>{view.leaves.map(l=><option key={l.id} value={l.id}>إجازة معتمدة من {l.start_date} إلى {l.end_date}</option>)}</select></label>
   <label>بداية التفويض<input required type="date" value={start} onChange={e=>setStart(e.target.value)}/></label>
   <label>نهاية التفويض<input required type="date" min={start||view.today} value={end} onChange={e=>setEnd(e.target.value)}/></label>
   </div><p>تسري الصلاحيات حتى نهاية اليوم المحدد بتوقيت السعودية. عند ربط التفويض بطلب إجازة، توقفه المباشرة المبكرة المسجلة.</p>
   {!leave&&<label><input type="checkbox" required checked={attest} onChange={e=>setAttest(e.target.checked)}/> أؤكد أن المدة المحددة هي فترة إجازتي، وسأنهي التفويض عند العودة المبكرة.</label>}
   <fieldset><legend>الصلاحيات المفوّضة</legend>
    <label><input type="checkbox" checked={approvals} onChange={e=>setApprovals(e.target.checked)}/> اعتماد الطلبات ومستحقات الإجازة والخصومات والإيقافات ومسيرات الرواتب في مرحلة إدارة المشاريع</label>
    <label><input type="checkbox" checked={management} onChange={e=>setManagement(e.target.checked)}/> إدارة المنصة بالتعيين للمدير المباشر وتكليف مديري المشاريع وتفعيل أو إيقاف حسابات المستخدمين</label>
   </fieldset><button className="primary" disabled={!approvals&&!management}>حفظ التفويض</button></fieldset></form>}
  {view&&<section className="panel"><h2>سجل التفويضات</h2>{!view.grants.length?<p>لا توجد تفويضات مسجلة.</p>:<div className="table-wrap"><table><thead><tr>{['المدير العام','المفوّض','من','إلى','الصلاحيات','الحالة',''].map((h,i)=><th key={i}>{h}</th>)}</tr></thead><tbody>
  {view.grants.map(g=><tr key={g.id}><td>{g.owner_name}</td><td>{g.deputy_name}</td><td>{g.starts_on}</td><td>{g.ends_on}</td><td>{scopes(g)}</td><td>{states[g.state]}</td><td>{view.owner&&g.owner_id===view.actor_id&&['active','scheduled','unavailable'].includes(g.state)&&<button disabled={busy} onClick={()=>{if(window.confirm('إنهاء تفويض '+g.deputy_name+' الآن؟'))act({action:'revoke',grant_id:g.id},'تم إنهاء التفويض')}}>إنهاء التفويض</button>}</td></tr>)}</tbody></table></div>}</section>}
  {approvalGrant&&<section className="panel"><h2>طلبات تنتظر اعتمادك بالنيابة</h2>{!view.approvals.length?<p>لا توجد طلبات بانتظار الاعتماد.</p>:view.approvals.map(r=>{
   const decide=decision=>act({action:'execute',grant_id:approvalGrant.id,operation:'decision',target:r.id,revision:r.revision,decision,note:note[r.id]||''},'تم تسجيل القرار باسمك نيابةً عن المدير العام');
   return <article key={r.id}><h3>{types[r.module]} · {r.name||r.company}</h3><p>{[r.company,r.code,r.month,r.start&&('من '+r.start),r.end&&('إلى '+r.end),r.days&&r.days+' يوم',r.amount!=null&&r.amount+' ر.س',r.count&&r.count+' موظف',r.reason].filter(Boolean).join(' · ')}</p>
    <DraftField label="ملاحظة القرار" value={note[r.id]||''} maxLength={1000} onChange={value=>setNote(prev=>({...prev,[r.id]:value}))}/><div className="row-actions">
    <button className="primary" disabled={busy} onClick={()=>{if(window.confirm('اعتماد '+types[r.module]+' نيابةً عن المدير العام؟'))decide('approve')}}>اعتماد بالنيابة</button>
    {!['work_suspensions','scheduled_deductions'].includes(r.module)&&<button disabled={busy||!note[r.id]?.trim()} onClick={()=>decide('return')}>إعادة للمراجعة</button>}{r.module!=='payroll_batches'&&<button disabled={busy||!note[r.id]?.trim()} onClick={()=>decide('reject')}>رفض الطلب</button>}</div></article>
  })}</section>}
  {managementGrant&&options&&<form className="panel" onSubmit={manage}><h2>إدارة المنصة بالنيابة</h2><fieldset disabled={busy}><div className="form-grid">
   <label>الإجراء<select value={operation} onChange={e=>{setOperation(e.target.value);setTarget('');setManager('')}}><option value="employee_manager">تغيير المدير المباشر لموظف</option><option value="project_manager">تعيين مدير مشروع</option><option value="account_status">تفعيل أو إيقاف حساب</option></select></label>
   <label>{operation==='employee_manager'?'الموظف':operation==='project_manager'?'المشروع':'الحساب'}<select required value={target} onChange={e=>setTarget(e.target.value)}><option value="">اختر من القائمة</option>{records.map(r=><option key={r.id} value={r.id}>{[r.name,r.company,r.code].filter(Boolean).join(' · ')}</option>)}</select></label>
   {operation!=='account_status'&&<label>مدير المشروع الجديد<select required value={manager} onChange={e=>setManager(e.target.value)}><option value="">اختر المدير</option>{options.accounts.filter(m=>m.role==='project_manager'&&m.is_active&&m.id!==view.actor_id).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
   </div>{chosen?.manager&&<p>المدير المسجّل حاليًا {chosen.manager}</p>}<button className="primary" disabled={!chosen}>{operation==='account_status'&&chosen?(chosen.is_active?'إيقاف الحساب':'تفعيل الحساب'):'حفظ التعيين'}</button></fieldset></form>}
  {view?.history?.length>0&&<section className="panel"><h2>آخر إجراءات التفويض</h2><div className="table-wrap"><table><thead><tr><th>وقت التنفيذ</th><th>المنفّذ</th><th>الإجراء</th><th>المرجع</th></tr></thead><tbody>{view.history.map(h=><tr key={h.id}><td>{new Date(h.at).toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'})}</td><td>{h.actor}</td><td>{h.label}</td><td>{h.reference}</td></tr>)}</tbody></table></div></section>}
 </div>
}
