'use client';
import {useEffect,useRef,useState} from 'react';
import {suspensionReasons} from '../lib/suspension-reasons.mjs';

export default function SuspensionReasonPicker({currentText,applyText}){
 const [selected,setSelected]=useState('');
 const [status,setStatus]=useState('');
 const active=useRef(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 async function choose(key){
  const reason=suspensionReasons[key];
  if(reason&&currentText?.trim()&&!window.confirm('استبدال النص الحالي بصياغة السبب المختار؟'))return;
  active.current?.abort();
  setSelected(key);
  setStatus('');
  if(!reason)return;
  applyText(reason.draft,currentText);
  const controller=new AbortController();
  active.current=controller;
  setStatus('جارٍ صياغة السبب…');
  try{
   const response=await fetch('/api/suspension-reason',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reason:key}),signal:controller.signal});
   if(!response.ok)throw Error();
   const result=await response.json();
   if(controller.signal.aborted)return;
   if(typeof result.text!=='string'||!result.text.trim())throw Error();
   applyText(result.text,reason.draft);
   setStatus('');
  }catch{
   if(!controller.signal.aborted)setStatus('تعذرت الصياغة بالذكاء الاصطناعي. يمكنك تعديل النص المبدئي.');
  }
 }
 return <div className="full"><label>اختيار سبب الإيقاف<select value={selected} onChange={event=>choose(event.target.value)}><option value="">اختيار السبب أو الكتابة يدويًا</option>{Object.entries(suspensionReasons).map(([key,item])=><option key={key} value={key}>{item.label}</option>)}</select></label>{status&&<small role="status">{status}</small>}</div>;
}