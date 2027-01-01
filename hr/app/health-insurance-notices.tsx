// @ts-nocheck
'use client';
import {useEffect,useState} from 'react';
import {companyDisplayName,canonicalCompany} from '../lib/modules.mjs';
import {healthInsuranceNoticeCompanies} from '../lib/health-insurance.mjs';
export function useHealthInsuranceNotices(user,today,version){
 const scope=healthInsuranceNoticeCompanies(user),owner=scope.length?JSON.stringify([user.email,user.role,scope]):'';
 const [result,setResult]=useState({owner:'',notices:[],error:'',loading:false});
 useEffect(()=>{
  if(!owner){setResult({owner:'',notices:[],error:'',loading:false});return;}
  let active=true,controller=null;
  const load=async()=>{
   if(controller)return;
   controller=new AbortController();setResult(p=>p.owner===owner?{...p,loading:true}:{owner,notices:[],error:'',loading:true});
   try{
    const r=await fetch('/api/health-insurance?action=notices',{cache:'no-store',signal:controller.signal}),v=await r.json();
    if(!r.ok||!Array.isArray(v.notices))throw Error('تعذر تحديث تنبيهات بوليصات التأمين');
    if(active)setResult({owner,notices:v.notices,error:'',loading:false});
   }catch(e){if(active&&e.name!=='AbortError')setResult(p=>({owner,notices:p.owner===owner?p.notices:[],error:e.message||'تعذر تحديث التنبيهات',loading:false}));}
   finally{controller=null}
  };
  load();const timer=setInterval(load,120000);
  return ()=>{active=false;clearInterval(timer);controller?.abort()};
 },[owner,today,version]);
 return result.owner===owner&&owner?{...result,allowed:true}:{notices:[],error:'',loading:Boolean(owner),allowed:Boolean(owner)};
}
export default function HealthInsuranceNotices({state,company,onOpen,onRefresh}){
 if(!state.allowed)return null;
 const items=state.notices.filter(n=>!company||canonicalCompany(n.company)===canonicalCompany(company));
 return <section className="panel" dir="rtl" style={{padding:12}}>
 <div className="panel-head"><h3 style={{margin:0}}>تنبيهات انتهاء بوليصات التأمين الصحي ({items.length})</h3><button type="button" disabled={state.loading} onClick={onRefresh}>تحديث</button></div>
 {state.error&&<p role="alert" style={{color:'#9e322b'}}>{state.error}؛ أعد التحديث.</p>}
 {state.loading&&!items.length?<small>جارٍ مراجعة تواريخ البوليصات…</small>:!items.length&&!state.error?<small>لا توجد بوليصات مسجلة تنتهي خلال 30 يومًا ضمن نطاقك.</small>:null}
 {items.length>0&&<div className="table-wrap"><table><thead><tr><th>الشركة</th><th>رقم البوليصة</th><th>الانتهاء</th><th>المدة المتبقية</th><th>المشمولون على الكفالة</th><th>الإجراء</th></tr></thead><tbody>{items.map(n=><tr key={n.id} className="expiry-row" data-expiry={n.daysRemaining<0?'expired':'due-soon'}><td>{companyDisplayName(n.company)}</td><td>{n.number}</td><td>{n.end}</td><td style={{color:n.daysRemaining<0?'#a92525':'#8a5a19',fontWeight:700}}>{n.daysRemaining<0?'منتهية منذ '+Math.abs(n.daysRemaining)+' يوم':n.daysRemaining===0?'تنتهي اليوم':n.daysRemaining+' يوم'}</td><td><strong>{n.covered}</strong> من {n.eligible}</td><td><button type="button" onClick={()=>onOpen(n)}>فتح الإقامات والتأمين</button></td></tr>)}</tbody></table></div>}
 </section>;
}
