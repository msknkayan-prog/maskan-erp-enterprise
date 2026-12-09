'use client';
import {useEffect,useRef,useState} from 'react';
import {suspensionReasons} from '../lib/suspension-reasons.mjs';

export default function SuspensionReasonPicker({currentText,applyText}){
 const [selected,setSelected]=useState('');
 const [status,setStatus]=useState('');
 const [instructions,setInstructions]=useState('');
 const [busy,setBusy]=useState(false);
 const active=useRef(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 async function choose(key,custom=false){
  const reason=suspensionReasons[key];
  if((reason||custom)&&currentText?.trim()&&!window.confirm('استبدال النص الحالي بصياغة السبب المختار؟'))return;
  active.current?.abort();
  setSelected(key);
  setStatus('');
  if(!reason&&!custom){setBusy(false);return;}
  if(!custom)applyText(reason.draft,currentText);
  setBusy(true);
  const controller=new AbortController();
  active.current=controller;
  setStatus('جارٍ صياغة السبب…');
  try{
   const response=await fetch('/api/suspension-reason',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reason:key,...(custom?{instructions:instructions.trim()}:{})}),signal:controller.signal});
   const result=await response.json();
   if(!response.ok)throw Error(result.error||'تعذرت صياغة الخطاب');
   if(controller.signal.aborted)return;
   if(typeof result.text!=='string'||!result.text.trim())throw Error();
   applyText(result.text,custom?currentText:reason.draft);
   setStatus('');
  }catch(error){
   if(!controller.signal.aborted)setStatus(error.message||'تعذرت صياغة الخطاب');
  }finally{if(!controller.signal.aborted)setBusy(false)}
 }
 return <div className="full"><label>اختيار سبب الإيقاف<select value={selected} onChange={event=>choose(event.target.value)}><option value="">اختيار السبب أو الكتابة يدويًا</option>{Object.entries(suspensionReasons).map(([key,item])=><option key={key} value={key}>{item.label}</option>)}</select></label><label>تعليمات صياغة الخطاب<textarea rows={2} maxLength={1500} value={instructions} onChange={e=>setInstructions(e.target.value)} placeholder="مثال: اذكر انتهاء المشروع واطلب تسليم العهد لمدير المشروع"/></label><button type="button" disabled={busy||!instructions.trim()} onClick={()=>choose(selected,true)}>ملء الخطاب بالذكاء الاصطناعي</button>{status&&<small role="status">{status}</small>}</div>;
}