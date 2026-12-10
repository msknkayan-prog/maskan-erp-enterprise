'use client';
import {useEffect,useRef,useState} from 'react';
import {suspensionReasons} from '../lib/suspension-reasons.mjs';

export default function SuspensionReasonPicker({currentText,applyText,employeeId,decisionDate,startDate,salaryInstruction,applyFinancial}){
 const [selected,setSelected]=useState('');
 const [status,setStatus]=useState('');
 const [preview,setPreview]=useState(null);
 const [busy,setBusy]=useState(false);
 const active=useRef(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 async function choose(key){
  const reason=suspensionReasons[key];
  if(reason&&currentText?.trim()&&!window.confirm('استبدال النص الحالي بصياغة السبب المختار؟'))return;
  active.current?.abort();
  setSelected(key);
  setStatus('');setPreview(null);
  if(!reason){setBusy(false);return;}
  const probation=key==='probation_end';
  if(probation&&!employeeId){setBusy(false);setStatus('اختر الموظف أولًا لقراءة تاريخ انتهاء التجربة من سجله.');return;}
  if(!probation)applyText(reason.draft,currentText);
  setBusy(true);
  const controller=new AbortController();
  active.current=controller;
  setStatus('جارٍ صياغة السبب…');
  try{
   const response=await fetch('/api/suspension-reason',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reason:key,...(probation?{employeeId,decisionDate,startDate,salaryInstruction}:{})}),signal:controller.signal});
   const result=await response.json();
   if(!response.ok)throw Error(result.error||'تعذرت صياغة الخطاب');
   if(controller.signal.aborted)return;
   if(typeof result.text!=='string'||!result.text.trim())throw Error();
   setPreview({text:result.text,expected:probation?currentText:reason.draft,financial:probation?result.financial:null});
   setStatus(result.notice||'');
  }catch(error){
   if(!controller.signal.aborted)setStatus(error.message||'تعذرت صياغة الخطاب');
  }finally{if(!controller.signal.aborted)setBusy(false)}
 }
 return <div className="full"><label>اختيار سبب الإيقاف<select value={selected} onChange={event=>choose(event.target.value)}><option value="">اختيار السبب أو الكتابة يدويًا</option>{Object.entries(suspensionReasons).map(([key,item])=><option key={key} value={key}>{item.label}</option>)}</select></label>{busy&&<small role="status">جارٍ إعداد المسودة…</small>}{preview&&<div className="suspension-preview"><label>مسودة الخطاب للمراجعة<textarea rows={4} value={preview.text} onChange={e=>setPreview({...preview,text:e.target.value})}/></label><button type="button" disabled={currentText!==preview.expected||!preview.text.trim()} onClick={()=>{applyText(preview.text,preview.expected);if(preview.financial)applyFinancial(preview.financial);setPreview(null)}}>إدراج مسودة الخطاب</button><button type="button" onClick={()=>setPreview(null)}>تجاهل</button></div>}{status&&!busy&&<small role="status">{status}</small>}</div>;
}
