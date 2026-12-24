'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Sparkles,X} from 'lucide-react';
import {validDraft,localDraftTemplate} from '../lib/hr-draft.mjs';

function Dialog({title,onCancel,children}) {
  const ref=useRef(null), heading=useId();
  useEffect(()=>{
    const element=ref.current;
    element.showModal();
    return ()=>element.close();
  },[]);
  return createPortal(<dialog ref={ref} className="writing-dialog" dir="rtl" aria-labelledby={heading} onCancel={event=>{event.preventDefault();event.stopPropagation();onCancel()}} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onCancel()}}} onClick={event=>event.stopPropagation()}>
    <div className="writing-dialog-head"><h2 id={heading}>{title}</h2><button type="button" aria-label="إغلاق" onClick={onCancel}><X size={18}/></button></div>
    {children}
  </dialog>,document.body);
}

function DraftReview({label,value,kind,facts,maxLength,onInsert,onClose}) {
  const [original]=useState(value), [instructions,setInstructions]=useState(''), [suggestion,setSuggestion]=useState(null);
  const [busy,setBusy]=useState(false), [error,setError]=useState(''),[local,setLocal]=useState(false);
  const active=useRef(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  const input={kind,label,original,instructions,facts};
  async function generate() {
    if (active.current || !validDraft(input)) return;
    const controller=new AbortController();
    active.current=controller;setError('');setBusy(true);
    try {
      const response=await fetch('/api/hr-draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:controller.signal});
      const result=await response.json();
      if (!response.ok||typeof result.text!=='string'||!result.text.trim()) throw Error(result.error||'تعذّر إعداد المسودة.');
      if (!controller.signal.aborted) {setSuggestion(result.text);setLocal(false);}
    } catch(e) {if (!controller.signal.aborted) setError(e.message||'تعذّر الاتصال.')}
    finally {active.current=null;if (!controller.signal.aborted) setBusy(false)}
  }
  return <Dialog title="مساعد الصياغة" onCancel={onClose}>
    <p className="writing-context">{label}</p>
    {facts&&<p className="writing-facts">{facts}</p>}
    <label>النقاط التي تريد تضمينها<textarea rows={3} autoFocus maxLength={1500} value={instructions} onChange={e=>setInstructions(e.target.value)} placeholder={original?'ما التعديل الذي تريده؟':'اكتب الوقائع أو السبب باختصار'}/></label>
    <small>يُرسل نص الحقل والنقاط وبيانات الطلب المعروضة هنا إلى خدمة الصياغة.</small>
    {original&&<details><summary>النص الحالي</summary><p>{original}</p></details>}
    <button type="button" className="draft-generate" disabled={busy||!validDraft(input)} onClick={generate}><Sparkles size={16}/>{busy?'جارٍ إعداد المسودة…':suggestion!==null?'إعادة الصياغة':'اقتراح صياغة'}</button>
    <span role="status" className="draft-status">{busy?'جارٍ إعداد المسودة…':''}</span>
    {error&&<p role="alert" className="draft-error">{error}</p>}
    {error&&validDraft(input)&&<button type="button" disabled={busy} onClick={()=>{const text=localDraftTemplate(input);if(text){setSuggestion(text);setLocal(true);}}}>استخدام قالب محلي بدون اتصال</button>}
    {local&&<p className="writing-context" role="status">قالب محلي غير مولّد بالذكاء الاصطناعي؛ راجع النص وعدّله وأضف النقاط المطلوبة قبل الإدراج.</p>}
    {suggestion!==null&&<label>مسودة للمراجعة<textarea rows={5} value={suggestion} onChange={e=>setSuggestion(e.target.value)}/></label>}
    {suggestion?.length>maxLength&&<small role="alert">اختصر النص إلى {maxLength} حرفًا لإدراجه.</small>}
    {value!==original&&<p role="alert">تغيّر النص الأصلي. أغلق المساعد وافتحه مجددًا لاستخدام النص الأحدث.</p>}
    <div className="writing-actions">{suggestion!==null&&<button type="button" className="draft-primary" disabled={busy||!suggestion.trim()||suggestion.length>maxLength||original!==value} onClick={()=>{onInsert(suggestion.trim());onClose()}}>إدراج في الحقل</button>}<button type="button" onClick={onClose}>إلغاء</button></div>
  </Dialog>;
}

export function DraftField({label,value='',onChange,kind='comment',assistantLabel=label,facts='',className='',required=false,maxLength=4000,rows=3,placeholder}) {
  const [open,setOpen]=useState(false);
  const id=useId();
  return <div className={'draft-field '+className}><div className="draft-field-head"><label htmlFor={id}>{label}{required&&<span className="required"> *</span>}</label>
    <button type="button" className="draft-trigger" aria-label={'مساعد الصياغة · '+label} onClick={()=>setOpen(true)}><Sparkles size={14} aria-hidden="true"/>مساعد الصياغة</button></div>
    <textarea id={id} required={required} rows={rows} maxLength={maxLength} value={value??''} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/>
    {open&&<DraftReview label={assistantLabel} value={value??''} kind={kind} facts={facts} maxLength={maxLength??5000} onInsert={onChange} onClose={()=>setOpen(false)}/>}
  </div>;
}

// Keep keystrokes inside the modal: the entire payroll workspace must not rerender on every letter.
function CommentEntry({prompt,finish}) {
  const [note,setNote]=useState(prompt.initial);
  return <Dialog title={prompt.title} onCancel={()=>finish(null)}>
    <DraftField label="نص الملاحظة" assistantLabel={prompt.title} value={note} onChange={setNote} maxLength={1000} required/>
    <div className="writing-actions"><button type="button" className="draft-primary" disabled={!note.trim()} onClick={()=>finish(note.trim())}>تأكيد ومتابعة</button><button type="button" onClick={()=>finish(null)}>إلغاء</button></div>
  </Dialog>;
}
export function useCommentPrompt() {
  const [prompt,setPrompt]=useState(null);
  const pending=useRef(null);
  useEffect(()=>()=>pending.current?.(null),[]);
  function finish(value) {const resolve=pending.current;pending.current=null;setPrompt(null);resolve?.(value)}
  function ask(title,initial='') {
    if(pending.current) return Promise.resolve(null);
    return new Promise(resolve=>{pending.current=resolve;setPrompt({title,initial})});
  }
  return [ask,prompt&&<CommentEntry prompt={prompt} finish={finish}/>];
}
