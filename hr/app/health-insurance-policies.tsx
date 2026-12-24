// @ts-nocheck
'use client';
import {useEffect,useState} from 'react';
import {companyDisplayName,saudiDate} from '../lib/modules.mjs';
import {healthInsuranceCompanies,healthInsuranceDefaultSelection,healthInsuranceSponsorMatches,normalizeHealthPolicy} from '../lib/health-insurance.mjs';
const blank={number:'',insurer:'',start:'',end:''};
const label={display:'grid',gap:4,minWidth:160};
export default function HealthInsurancePolicies({user,company,onSaved}){
 const permitted=healthInsuranceCompanies(user),[open,setOpen]=useState(false),[companyKey,setCompanyKey]=useState(''),[snapshot,setSnapshot]=useState(null),[draft,setDraft]=useState(blank),[selected,setSelected]=useState([]),[query,setQuery]=useState(''),[filter,setFilter]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[generation,bump]=useState(0);
 const chosen=permitted.includes(company)?company:permitted.includes(companyKey)?companyKey:permitted[0]||'';
 useEffect(()=>{
  if(!open||!chosen)return;
  let active=true;const controller=new AbortController();
  setLoading(true);setSnapshot(null);setError('');setConfirmed(false);setQuery('');setFilter('');
  fetch('/api/health-insurance?company='+encodeURIComponent(chosen),{cache:'no-store',signal:controller.signal}).then(async r=>{const v=await r.json();if(!r.ok||v.company!==chosen)throw Error(v.error||'تعذر قراءة البوليصة');if(!active)return;setSnapshot(v);const p=v.policy;setDraft(p?{number:p.number||'',insurer:p.insurer||'',start:p.start||'',end:p.end||''}:blank);setSelected(v.employees.filter(e=>healthInsuranceDefaultSelection(e,chosen,p?.id)).map(e=>e.id));}).catch(e=>{if(active&&e.name!=='AbortError')setError(e.message)}).finally(()=>{if(active)setLoading(false)});
  return ()=>{active=false;controller.abort()};
 },[open,chosen,generation]);
 const employees=snapshot?.company===chosen?snapshot.employees:[],ids=new Set(selected);
 const q=query.trim().toLowerCase();
 const visible=employees.filter(e=>(!q||[e.name,e.number,e.workingCompany].join(' ').toLowerCase().includes(q))&&(!filter||filter==='selected'&&ids.has(e.id)||filter==='outside'&&!healthInsuranceSponsorMatches(e,chosen)||filter==='missing'&&!e.expiry||filter==='different'&&e.expiry!==draft.end));
 const dateValid=(()=>{try{normalizeHealthPolicy(draft);return true}catch{return false}})();
 const activePeriod=dateValid&&draft.start<=saudiDate()&&draft.end>=saudiDate();
 const selectedCount=employees.filter(e=>ids.has(e.id)).length;
 const outsideCount=employees.filter(e=>ids.has(e.id)&&!healthInsuranceSponsorMatches(e,chosen)).length;
 const ready=!busy&&!loading&&snapshot?.company===chosen&&dateValid;
 const edit=(key,value)=>{setDraft(p=>({...p,[key]:value}));setConfirmed(false);setMessage('')};
 const changeSelection=(items,checked)=>{const next=new Set(selected);for(const e of items)checked?next.add(e.id):next.delete(e.id);setSelected([...next]);setConfirmed(false)};
 const submit=async(apply)=>{
  if(!ready||apply&&(!activePeriod||!selectedCount||!confirmed))return;
  setBusy(true);setError('');setMessage('');
  try{
   const req={action:'save_health_insurance_policy',company:chosen,policy:draft,revision:snapshot.policy?.revision||0,selected:apply?employees.filter(e=>ids.has(e.id)).map(e=>({id:e.id,revision:e.revision})):[],confirmed:apply&&confirmed};
   const r=await fetch('/api/health-insurance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(req)}),v=await r.json();
   if(!r.ok||!v.ok||v.company!==chosen||v.selected!==req.selected.length)throw Error(v.error||'تعذر تأكيد الحفظ؛ حدّث النافذة قبل إعادة المحاولة');
   setMessage('تم حفظ بوليصة '+companyDisplayName(chosen)+(apply?' · تم تحديث '+v.updated+' من '+v.selected+' موظف (الباقون مطابقون مسبقًا)':' دون تغيير تواريخ الموظفين'));
   setConfirmed(false);bump(n=>n+1);await onSaved?.();
  }catch(e){setError(e.message||'تعذر الحفظ')}finally{setBusy(false)}
 };
 if(!permitted.length)return null;
 return <section className="panel" style={{margin:'0 12px 12px',padding:12,border:'1px solid #d9d9ce'}} dir="rtl">
 <div className="panel-head" style={{marginBottom:0}}><h3 style={{margin:0}}>إدارة بوليصات التأمين الصحي للشركات</h3><button type="button" aria-expanded={open} disabled={busy} onClick={()=>setOpen(v=>!v)}>{open?'إغلاق النافذة':'فتح نافذة البوليصات'}</button></div>
 {open&&<div style={{display:'grid',gap:12,paddingTop:8}}>
 <label style={{...label,maxWidth:450}}>شركة السجل / صاحب البوليصة<select value={chosen} disabled={busy||Boolean(permitted.includes(company))} onChange={e=>{setCompanyKey(e.target.value);setMessage('')}}>{permitted.map(c=><option key={c} value={c}>{companyDisplayName(c)}</option>)}</select></label>
 {error&&<p role="alert" style={{color:'#9c3028',margin:0}}>{error} <button type="button" disabled={busy||loading} onClick={()=>bump(n=>n+1)}>إعادة تحميل</button></p>}
 {message&&<p role="status" style={{color:'#24663d',margin:0}}>{message}</p>}
 {loading&&<p role="status">جارٍ تحميل بيانات الشركة…</p>}
 {snapshot?.company===chosen&&<>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:8}}>
 <label style={label}>رقم البوليصة<input required maxLength={120} value={draft.number} disabled={busy} onChange={e=>edit('number',e.target.value)}/></label>
 <label style={label}>شركة التأمين (اختياري)<input maxLength={160} value={draft.insurer} disabled={busy} onChange={e=>edit('insurer',e.target.value)}/></label>
 <label style={label}>تاريخ البداية<input type="date" required value={draft.start} disabled={busy} onChange={e=>edit('start',e.target.value)}/></label>
 <label style={label}>تاريخ النهاية<input type="date" required min={draft.start||undefined} value={draft.end} disabled={busy} onChange={e=>edit('end',e.target.value)}/></label></div>
 <div style={{display:'flex',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}><small>{snapshot.policy?'آخر تحديث: '+String(snapshot.policy.updated_at||'').slice(0,10):'لا توجد بوليصة مسجلة لهذه الشركة'}</small><button type="button" disabled={!ready} onClick={()=>submit(false)}>حفظ البوليصة فقط</button></div>
 {dateValid&&!activePeriod&&<p role="status">يمكن حفظ بوليصة مستقبلية أو منتهية، لكن تحديث سجلات الموظفين متاح خلال فترة سريانها فقط.</p>}
 <h4 style={{margin:0}}>الموظفون المشمولون بالتأمين</h4>
 <small>الموظفون النشطون وفي الإجازة بشركة السجل فقط. تحقق من الاشتراك الفعلي قبل تحديد أي موظف خارج الكفالة، ولا تتغير بيانات غير المحددين.</small>
 <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}><input type="search" aria-label="بحث المشمولين" placeholder="بحث باسم الموظف أو رقمه" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="فلتر التأمين" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">جميع الموظفين</option><option value="selected">المحددون</option><option value="outside">خارج الكفالة / غير محدد</option><option value="missing">تأمين غير مسجل</option><option value="different">تاريخ مختلف عن البوليصة</option></select><button type="button" disabled={busy||!visible.length} onClick={()=>changeSelection(visible,!visible.every(e=>ids.has(e.id)))}>{visible.length&&visible.every(e=>ids.has(e.id))?'إلغاء تحديد النتائج':'تحديد نتائج البحث'}</button><button type="button" disabled={busy} onClick={()=>{setSelected(employees.filter(e=>healthInsuranceDefaultSelection(e,chosen,snapshot.policy?.id)).map(e=>e.id));setConfirmed(false)}}>تحديد موظفي الكفالة والمرتبطين</button><button type="button" disabled={busy||!selectedCount} onClick={()=>{setSelected([]);setConfirmed(false)}}>مسح التحديد</button></div>
 <div role="status"><strong>{selectedCount} من {employees.length} محدد</strong>{outsideCount>0&&<small style={{color:'#965520'}}> · {outsideCount} خارج الكفالة أو غير محدد؛ تحقق من شمولهم قبل الحفظ</small>}</div>
 <div className="table-wrap" style={{maxHeight:340,overflow:'auto'}}><table style={{minWidth:850}}><thead><tr><th>تحديد</th><th>الموظف / الرقم</th><th>شركة العمل</th><th>الكفالة</th><th>رقم البوليصة الحالية</th><th>البداية الحالية</th><th>انتهاء التأمين الحالي</th><th>النهاية بعد التحديث</th></tr></thead><tbody>{visible.map(e=><tr key={e.id}><td><input type="checkbox" aria-label={'اختيار '+e.name} checked={ids.has(e.id)} disabled={busy} onChange={v=>changeSelection([e],v.target.checked)}/></td><td>{e.name} · {e.number}</td><td>{companyDisplayName(e.workingCompany)}</td><td>{e.sponsorship==='yes'?'على الكفالة':e.sponsorship==='no'?'خارج الكفالة':'غير محدد'}</td><td>{e.policyNumber||'—'}</td><td>{e.policyStart||'—'}</td><td>{e.expiry||'غير مسجل'}</td><td>{ids.has(e.id)&&activePeriod?draft.end:e.expiry||'—'}</td></tr>)}</tbody></table>{!visible.length&&<p style={{padding:10}}>لا توجد أسماء مطابقة.</p>}</div>
 <label style={{display:'flex',alignItems:'center',gap:8}}><input type="checkbox" checked={confirmed} disabled={busy||!selectedCount||!activePeriod} onChange={e=>setConfirmed(e.target.checked)}/>أؤكد أن الموظفين المحددين مشمولون فعليًا بالبوليصة الجديدة.</label>
 <button type="button" className="primary" disabled={!ready||!selectedCount||!activePeriod||!confirmed} onClick={()=>submit(true)}>{busy?'جارٍ الحفظ…':'حفظ البوليصة وتحديث التأمين للموظفين المحددين ('+selectedCount+')'}</button>
 </>}
 </div>}
 </section>;
}
