'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {financeNoticePath} from '../../lib/finance-notice-link.mjs';
import AuthShell from '../auth-shell';
import {releaseVersion} from '../../lib/release-version.mjs';

const rememberedEmailKey='maskan-hr-remembered-email';
export default function Login(){
  const [email,setEmail]=useState('');
  const [remember,setRemember]=useState(true);
  const [savePassword,setSavePassword]=useState(true);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    try{const saved=localStorage.getItem(rememberedEmailKey);if(saved){setEmail(saved);setRemember(true);}else setRemember(false);}catch{setRemember(false);}
  },[]);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError('');
    const form=new FormData(e.currentTarget);
    try{
      const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(form))});
      if(!r.ok){const d=await r.json();throw Error(d.error||'تعذر تسجيل الدخول');}
      try{if(remember)localStorage.setItem(rememberedEmailKey,email.trim());else localStorage.removeItem(rememberedEmailKey);}catch{}
      // Use the browser's encrypted/password-manager credential store where supported.
      // Never persist raw passwords to localStorage, cookies or application records.
      if(savePassword&&typeof window!=='undefined'&&(window as any).PasswordCredential&&navigator.credentials?.store){
        try{const credential=new (window as any).PasswordCredential({id:email.trim(),password:String(form.get('password')||''),name:'Maskan HR'});await navigator.credentials.store(credential);}catch{/* Browser/password manager controls saving and permissions. */}
      }
      const query=new URLSearchParams(window.location.search);
      window.location.href=financeNoticePath(query.get('payroll_batch'),query.get('payroll_month'));
    }catch(err){setError(err instanceof Error?err.message:'تعذر تسجيل الدخول');}
    finally{setBusy(false);}
  }
  return <AuthShell title="تسجيل الدخول" version={releaseVersion}>
    <form onSubmit={submit} autoComplete="on">
      <label htmlFor="hr-email">اسم المستخدم أو البريد الإلكتروني</label>
      <input id="hr-email" name="email" type="text" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required dir="auto"/>
      <label htmlFor="hr-password">كلمة المرور</label>
      <input id="hr-password" name="password" type="password" autoComplete="current-password" required minLength={8}/>
      <label className="auth-option">
        <input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>
        تذكّر اسم المستخدم أو البريد الإلكتروني
      </label>
      <label className="auth-option">
        <input type="checkbox" checked={savePassword} onChange={e=>setSavePassword(e.target.checked)}/>
        حفظ كلمة المرور في مدير كلمات المرور بالمتصفح
      </label>
      <small>قد يطلب المتصفح تأكيد حفظ كلمة المرور عند الدخول.</small>
      {error&&<p role="alert">{error}</p>}
      <button disabled={busy} type="submit">{busy?'جارٍ تسجيل الدخول…':'دخول'}</button>
    </form>
    <a href="/reset">إعادة تعيين كلمة المرور</a>
  </AuthShell>;
}
