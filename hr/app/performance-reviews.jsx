'use client';
import {Fragment,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ClipboardList,Printer,RefreshCw} from 'lucide-react';
import {companyDisplayName,saudiDate} from '../lib/modules.mjs';
import {companyLogoPath,companyOfficialName} from '../lib/company-brand.mjs';
import {profiles,stages,scale,reviewCriteria,isExcluded,isDepartmentForm,currentRubric,currentPeriod,periodBounds,departmentForm,results,fieldsFor,validateForm,reviewSigners} from '../lib/performance-review.mjs';
import {departmentNames,reviewDepartment,normalizeReviewText,jobContext,departmentPermissionKey} from '../lib/department-review.mjs';
import {jobModel,customKeys} from '../lib/job-review.mjs';
import {DraftField} from './draft-field';
import {CompanyLetterhead,RecordPrintControls} from './operations';

const roleName=form=>form.rubric===4?(jobModel(form.profile,form.job)?.name||'المهام المحددة للموظف'):isDepartmentForm(form)?jobContext(form.profile,form.job).label:profiles[form.profile];
function CycleDetails({period,manual=false}){
 if(manual)return <p className="review-cycle" aria-label="نوع التقييم وفترته"><strong>نوع التقييم</strong> ☐ سنوي　 ☐ نصف سنوي<span>الفترة</span> من __________ إلى __________</p>;
 const bounds=periodBounds(period);
 return <p className="review-cycle" aria-label="نوع التقييم وفترته"><strong>نوع التقييم</strong> {bounds.type}<span>الفترة</span> {bounds.label}</p>;
}
const profileName=form=>isDepartmentForm(form)?departmentNames[form.profile]:profiles[form.profile];
const num=value=>value==null?'—':value.toLocaleString('ar-SA');
const shortDay=value=>String(value||'').slice(0,10);
const docNumber=review=>review?'PR-'+review.period+'-'+review.id.slice(0,8).toUpperCase():'نموذج فارغ';
function Score({form}){
 const {answered,technical,behavioral,total}=results(form);
 return <div className="review-score" role="status"><span>المعايير المكتملة <b>{num(answered)} / {num(reviewCriteria(form).filter(c=>!isExcluded(form,c)).length)}</b></span><span>الفني <b>{num(technical)} / ٦٠</b></span><span>السلوكي <b>{num(behavioral)} / ٤٠</b></span><span>النتيجة النهائية <b>{total===null?'بعد اكتمال الدرجات':num(total)+'٪'}</b></span></div>;
}
function ReviewPaper({item,period,rows,onClose,manual=false}){
 const {employee,review}=item,form=review?.form||departmentForm(employee),scores=results(form),bounds=periodBounds(period);
 const company=employee.company,brand=companyOfficialName(company,rows),info=rows.find(r=>r.module==='company_profiles'&&r.company===company);
 const labels=reviewCriteria(form);
 return createPortal(<div className="review-paper-layer" role="dialog" aria-modal="true" aria-label="معاينة تقييم الأداء"><section className="record-print-preview review-sheet-window">
  <RecordPrintControls onClose={onClose}/><article dir="rtl" className={'record-paper maskan-standard-paper performance-paper'+(form.rubric>=3?' review-expanded':'')}>
   <CompanyLetterhead company={company} brand={brand} profile={info} companyLogo={companyLogoPath(company,rows)}/>
   <div className="review-paper-title"><h1>تقرير تقييم الأداء{employee.job?' · '+employee.job:''}</h1><small lang="en" dir="ltr">Employee Performance Review</small></div>
   <CycleDetails period={period} manual={manual}/>
   <table className="paper-metadata"><tbody>
    <tr><th>رقم النموذج</th><td dir="ltr">{docNumber(review)}</td><th>النموذج الوظيفي</th><td>{roleName(form)}</td></tr>
    <tr><th>الموظف / الرقم</th><td>{employee.name} · {employee.code||'—'}</td><th>المسمى / القسم</th><td>{[employee.job,employee.department].filter(Boolean).join(' · ')||'—'}</td></tr>
    <tr><th>المشروع / المدير</th><td>{[employee.project,employee.manager].filter(Boolean).join(' · ')||'—'}</td><th>الشركة</th><td>{brand}</td></tr>
    <tr><th>حالة النموذج</th><td>{review?stages[review.status]:'للتعبئة اليدوية'}</td><th>آخر تحديث</th><td>{shortDay(review?.updated_at)||'—'}</td></tr>
   </tbody></table>
   <div className="paper-approval-heading">معايير التقييم ودرجاتها</div>
   <p className="review-scale">{scale.slice(1).map((v,i)=>num(i+1)+' '+v).join(' · ')}</p>
   <table className="review-rating-table"><thead><tr><th>المعيار</th><th>السلوك أو المخرج القابل للملاحظة</th><th>الوزن</th><th>الدرجة / ٥</th></tr></thead>
    <tbody>{['فني','سلوكي'].map(group=><Fragment key={group}><tr className="review-paper-group"><th colSpan={4}>{group==='فني'?'الأداء الفني والوظيفي · ٦٠٪':'السلوك المهني والتعاون · ٤٠٪'}</th></tr>{labels.filter(c=>c.group===group).map(c=><tr key={c.key}><td>{c.label}</td><td>{c.guide}{isExcluded(form,c)&&<div>سبب عدم الانطباق: {form.notApplicable[c.key]||'—'}</div>}</td><td>{num(c.weight)}٪</td><td>{isExcluded(form,c)?'غير منطبق':form.scores[c.key]!=null?num(form.scores[c.key]):'____'}</td></tr>)}</Fragment>)}</tbody></table>
   <p className="review-weight-rule">نقاط المعيار = الدرجة ÷ ٥ × وزنه.{form.rubric>=3&&' يُوزّع وزن البنود غير المنطبقة على بقية البنود الفنية بنسبة أوزانها.'} النتيجة النهائية هي مجموع النقاط.</p>
   <p className="review-paper-total">الفني {num(scores.answered?scores.technical:null)} / ٦٠ · السلوكي {num(scores.answered?scores.behavioral:null)} / ٤٠ · النتيجة النهائية {scores.total===null?'____ / ١٠٠':num(scores.total)+'٪'}</p>
   <div className="review-paper-plan"><div className="review-plan-reference"><b>{brand}</b><span>{docNumber(review)}</span></div><div className="paper-approval-heading">خطة التطوير والتوقيعات · {employee.name} · {manual?'الفترة: __________________':bounds.label}{isDepartmentForm(form)&&' · '+[employee.department,employee.job].filter(Boolean).join(' / ')}</div>
   <table className="paper-data-table"><tbody>{Object.entries(fieldsFor(form)).map(([key,label])=><tr key={key}><th>{label}</th><td>{form[key]||'……………………………………………………………'}</td></tr>)}<tr><th>تاريخ المتابعة</th><td>{form.due||'____ / ____ / ______'}</td></tr></tbody></table></div>
   <div className="review-signatures"><strong>التوقيعات / Signatures</strong><p>توقيع الموظف يفيد الاطّلاع والمناقشة. يُسجَّل رأيه في خانة التعليق.</p>
    <div className="review-signer-grid">{reviewSigners(review).map(([key,label])=>{const sign=review?.endorsements?.[key];return <div key={key}><b>{label}</b><span>الاسم: {sign?.name||(key==='employee'?employee.name:key==='manager'?employee.manager:'')||'____________'}</span><span>تاريخ الإجراء: {shortDay(sign?.at)||'____________'}</span><span>التوقيع: ______________</span></div>})}</div>
    <div className="review-stamp">مكان ختم الشركة</div>
   </div><div className="paper-footer">{brand} · {docNumber(review)}</div>
  </article></section></div>,document.body);
}

function Editor({item,period,onClose,onSaved,onPrint}){
 const {employee,review,rights}=item;
 const [form,setForm]=useState(()=>review?.form||departmentForm(employee)),[note,setNote]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const original=useRef(JSON.stringify(form)),pending=useRef(false);
 const dirty=JSON.stringify(form)!==original.current;
 function close(){if(!pending.current&&(!dirty||window.confirm('إغلاق التقييم وترك التعديلات غير المحفوظة؟')))onClose()}
 function change(key,value){setForm(prev=>({...prev,[key]:value}))}
 function grade(c,value){
  setForm(prev=>{
   const scores={...prev.scores};
   if(prev.rubric<3||!prev.rubric)return {...prev,scores:{...scores,[c.key]:value?Number(value):null}};
   const notApplicable={...prev.notApplicable};
   if(value==='na'){delete scores[c.key];notApplicable[c.key]=''}
   else{delete notApplicable[c.key];scores[c.key]=value?Number(value):null}
   return {...prev,scores,notApplicable};
  });
 }
 async function act(action,convert=false){
  if(pending.current)return;
  setError('');
  try{
   let payload=form;
   if(convert){
    if(!window.confirm('تحويل المسودة إلى نموذج الوظيفة؟ ستُحفظ الملاحظات وخطة التطوير، وتبدأ درجات البنود الوظيفية الجديدة فارغة.'))return;
    payload={...departmentForm(employee),...Object.fromEntries(Object.keys(fieldsFor(form)).map(k=>[k,form[k]])),due:form.due};
   }
   if(['submit','save'].includes(action))validateForm(payload,action==='submit');
   if(action==='return'&&!note.trim())throw Error('اكتب سبب الإعادة.');
   pending.current=true;setBusy(true);
   const response=await fetch('/api/performance-reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,employee_id:employee.id,period,revision:review?.revision||0,...(['submit','save'].includes(action)?{form:payload,upgrade:convert}:{}),...(action==='return'?{note}:{})})});
   const result=await response.json();
   if(!response.ok)throw Error(result.error||'تعذّر حفظ التقييم.');
   onSaved(result,employee);
  }catch(e){setError(e.message||'تعذّر الاتصال.')}finally{pending.current=false;setBusy(false)}
 }
 return <div className="modal-backdrop"><section className="modal performance-editor" role="dialog" aria-modal="true" aria-label="نموذج تقييم الأداء">
  <div className="modal-head"><div><h2>{employee.name} · تقييم الأداء</h2><small>{stages[review?.status||'new']} · {companyDisplayName(employee.company)}</small></div><button type="button" disabled={busy} onClick={close}>إغلاق</button></div>
  <CycleDetails period={period}/>
  <p>{[employee.code,employee.job,employee.department,employee.project,employee.manager&&'المدير المباشر '+employee.manager].filter(Boolean).join(' · ')}</p>
  {review?.status==='projects_review'&&<p className="review-feedback">أرسل المدير المسؤول هذا التقييم إلى إدارة المشاريع للاعتماد النهائي.</p>}
  {review?.return_note&&<p className="review-feedback">سبب الإعادة: {review.return_note}</p>}
  <div className="review-context"><strong>{profileName(form)}</strong><span>{roleName(form)}</span>
   {form.rubric!==currentRubric&&rights.edit&&<button type="button" disabled={busy} onClick={()=>act('save',true)}>تحديث المسودة إلى نموذج الوظيفة</button>}
  </div>
  {isDepartmentForm(form)&&(!employee.job||form.profile==='other')&&<p className="review-feedback">راجِع القسم والمسمى في سجل الموظف، ودوّن المهام الفعلية التي يستند إليها التقييم.</p>}
  {isDepartmentForm(form)&&<fieldset disabled={!rights.edit||busy}><DraftField label={fieldsFor(form).duties} value={form.duties} rows={2} maxLength={600} onChange={value=>change('duties',value)}/></fieldset>}
  {form.rubric===4&&!jobModel(form.profile,form.job)&&<fieldset disabled={!rights.edit||busy} className="review-custom"><legend>معايير المهام الفعلية لهذه الوظيفة</legend><p>أدخل أربع مهام من تكليف الموظف، وما يثبت إنجاز كل مهمة.</p>
   {customKeys.map((key,i)=><div key={key}>{[['label','المهمة'],['guide','شاهد الإنجاز']].map(([field,label])=><label key={field}>{label} {num(i+1)}<input maxLength={field==='label'?90:200} value={form.jobDuties?.[key]?.[field]||''} onChange={e=>{const value=e.target.value;setForm(p=>({...p,scores:{...p.scores,[key]:null},jobDuties:{...p.jobDuties,[key]:{...p.jobDuties?.[key],[field]:value}}}))}}/></label>)}</div>)}</fieldset>}
  <fieldset disabled={!rights.edit||busy}>
   {reviewCriteria(form).some(c=>c.optional)&&<p>للبند الذي لم يُكلّف به الموظف، اختر «غير منطبق» ودوّن السبب. يُوزّع وزنه داخل المحور الفني.</p>}
   <p className="review-scale">{scale.slice(1).map((v,i)=>num(i+1)+' '+v).join(' · ')}</p>
   {['فني','سلوكي'].map(group=><section className="review-criteria" key={group}><h3>{group==='فني'?'الأداء الفني والوظيفي · ٦٠٪':'السلوك المهني والتعاون · ٤٠٪'}</h3>{reviewCriteria(form).filter(c=>c.group===group).map(c=><div className="review-criterion" key={c.key}><label htmlFor={'grade-'+c.key}><b>{c.label}</b> <small>{num(c.weight)}٪</small><span>{c.guide}</span></label><div className="review-grade"><select id={'grade-'+c.key} value={isExcluded(form,c)?'na':form.scores[c.key]??''} onChange={e=>grade(c,e.target.value)}><option value="">اختر الدرجة</option>{scale.slice(1).map((name,i)=><option key={i} value={i+1}>{num(i+1)} · {name}</option>)}{c.optional&&<option value="na">غير منطبق على مهام الموظف</option>}</select>
    {isExcluded(form,c)&&<label>سبب عدم الانطباق<input maxLength={180} value={form.notApplicable[c.key]} onChange={e=>{const reason=e.target.value;setForm(p=>({...p,notApplicable:{...p.notApplicable,[c.key]:reason}}))}}/></label>}</div></div>)}</section>)}
  </fieldset><Score form={form}/>
  <fieldset disabled={!rights.edit||busy}><h3>الشواهد وخطة التطوير</h3><div className="review-notes">{Object.entries(fieldsFor(form)).filter(([key])=>key!=='duties').map(([key,label])=><DraftField key={key} label={label} value={form[key]} rows={2} maxLength={600} onChange={val=>change(key,val)}/>)}<label>تاريخ المتابعة<input type="date" value={form.due} onChange={e=>change('due',e.target.value)}/></label></div></fieldset>
  {review?.endorsements&&<div className="review-endorsements">{reviewSigners(review).filter(([key])=>review.endorsements[key]).map(([key,label])=><span key={key}>{label} · {review.endorsements[key].name} · {shortDay(review.endorsements[key].at)}</span>)}</div>}
  {rights.projects&&<DraftField label="سبب الإعادة للتعديل" value={note} maxLength={600} onChange={setNote}/>}
  {error&&<p role="alert" className="error-box">{error}</p>}
  <div className="review-actions">{rights.edit&&<button disabled={busy} onClick={()=>act('save')}>حفظ مسودة</button>}{rights.submit&&<button className="primary" disabled={busy} onClick={()=>act('submit')}>إرسال إلى إدارة المشاريع</button>}
   {rights.projects&&<button className="primary" disabled={busy} onClick={()=>act('approve')}>اعتماد التقييم نهائيًا</button>}
   {rights.projects&&<button disabled={busy||!note.trim()} onClick={()=>act('return')}>إعادة للتعديل</button>}
   {rights.print&&<button disabled={busy||Boolean(review&&dirty)} title={review&&dirty?'احفظ التغييرات قبل الطباعة':undefined} onClick={()=>onPrint()}><Printer size={15}/>{review?'طباعة النسخة المحفوظة':'طباعة نموذج فارغ'}</button>}
  </div>
 </section></div>;
}

export function ReviewPermissions({role,values,setValues,disabled=false}){
 if(!['hr','project_manager','projects_director'].includes(role))return null;
 const actions=[['view','عرض'],['create','إنشاء'],['edit',role==='hr'?'تعديل المسودة':'تعديل وإرسال'],...(role==='projects_director'?[['approve','اعتماد إدارة المشاريع وإعادة التقييم']]:[]),['print','طباعة']];
 return <fieldset className="permission-grid"><legend>تقييم أداء الموظفين</legend><div className="review-permissions">{actions.map(([key,label])=><label key={key}><input type="checkbox" disabled={disabled} checked={values['performance_reviews:'+key]!==false} onChange={e=>setValues(prev=>({...prev,['performance_reviews:'+key]:e.target.checked}))}/>{label}</label>)}</div>
  {role==='project_manager'&&<details><summary>الأقسام المتاحة لتقييم الموظفين التابعين للمدير</summary><div className="review-permissions">
   {Object.entries(departmentNames).map(([id,label])=>{const key=departmentPermissionKey(id);return <label key={key}><input type="checkbox" disabled={disabled} checked={values[key]!==false} onChange={e=>setValues(prev=>({...prev,[key]:e.target.checked}))}/>{label}</label>})}
  </div></details>}
 </fieldset>;
}
export default function PerformanceReviews({company,rows,role}){
 const now=currentPeriod(saudiDate());
 const [period,setPeriod]=useState(now),[query,setQuery]=useState(''),[stage,setStage]=useState(''),[data,setData]=useState(null),[retry,setRetry]=useState(0);
 const [error,setError]=useState(''),[busy,setBusy]=useState(true),[item,setItem]=useState(null),[print,setPrint]=useState(null),[message,setMessage]=useState(''),[blankProfile,setBlankProfile]=useState(''),[blankJob,setBlankJob]=useState('');
 const [department,setDepartment]=useState(''),[focus,setFocus]=useState('');
 useEffect(()=>{setDepartment('');setBlankProfile('');setBlankJob('');setItem(null);setPrint(null)},[company]);
 const [manualBlank,setManualBlank]=useState(false);
 const dialogOpen=Boolean(item||print);
 useEffect(()=>{
  if(dialogOpen)return;
  const controller=new AbortController();
  let reading=false;
  async function refresh(background=false){
   if(reading||controller.signal.aborted||(background&&document.hidden))return;
   reading=true;
   if(!background)setBusy(true);
   try{
    const response=await fetch('/api/performance-reviews?period='+period,{signal:controller.signal,cache:'no-store'});
    const result=await response.json();
    if(!response.ok){
     if(!controller.signal.aborted&&(!background||[401,403].includes(response.status)))setData(null);
     throw Error(result.error||'تعذّر فتح التقييمات.');
    }
    if(!controller.signal.aborted){setData(result);setError('')}
   }catch(e){if(!controller.signal.aborted)setError(e.message||'تعذّر الاتصال.')}
   finally{reading=false;if(!controller.signal.aborted)setBusy(false)}
  }
  const check=()=>refresh(true);
  refresh();
  const timer=window.setInterval(check,30000);
  window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);
  return ()=>{controller.abort();window.clearInterval(timer);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check)};
 },[period,retry,dialogOpen]);
 const scoped=(data?.period===period?data.employees:[]).filter(e=>!company||e.employee.company===company);
 const departments=[...new Set(scoped.map(e=>reviewDepartment(e.employee.department)))];
 const allowedBlank=role==='project_manager'?departments.filter(d=>scoped.some(e=>e.rights.print&&reviewDepartment(e.employee.department)===d)):Object.keys(departmentNames);
 const blank=allowedBlank.includes(blankProfile)?blankProfile:allowedBlank[0]||'';
 const selectedDepartment=departments.includes(department)?department:'';
 const today=saudiDate();
 const needsAction=e=>Boolean(e.rights.edit||e.rights.projects);
 const followUp=e=>e.review?.status==='approved'&&e.review.form?.due&&e.review.form.due<=today;
 const team=scoped.filter(e=>!selectedDepartment||reviewDepartment(e.employee.department)===selectedDepartment);
 const search=normalizeReviewText(query);
 const entries=team.filter(e=>(!stage||(e.review?.status||'new')===stage)&&
  (focus==='action'?needsAction(e):focus==='followup'?followUp(e):true)&&
  (!search||normalizeReviewText([e.employee.name,e.employee.code,e.employee.department,e.employee.job,e.employee.project].join(' ')).includes(search))
 ).sort((a,b)=>a.employee.name.localeCompare(b.employee.name,'ar'));
 const changePeriod=p=>{if(periodBounds(p)?.start&&periodBounds(p).start<=today){setPeriod(p);setMessage('')}};
 const chosenYear=Number(period.slice(0,4)),years=Array.from({length:Number(now.slice(0,4))-2000+1},(_,i)=>Number(now.slice(0,4))-i);
 function saved(result,employee){
  const changed={employee:result.review.snapshot,review:result.review,rights:result.rights};
  setData(p=>({...p,employees:p.employees.map(e=>e.employee.id===employee.id?changed:e)}));
  setItem(null);const status=result.review.status;
  setMessage(status==='projects_review'?'أُرسل تقييم '+employee.name+' إلى إدارة المشاريع.':status==='approved'?'اعتمدت إدارة المشاريع تقييم '+employee.name+'.':result.review.return_note?'أُعيد تقييم '+employee.name+' إلى المدير للتعديل.':'حُفظت مسودة تقييم '+employee.name+'.');
 }
 return <section dir="rtl" className="panel performance-register"><div className="panel-head"><div><h2><ClipboardList size={19}/> سجل تقييم أداء الموظفين</h2></div><button disabled={busy} onClick={()=>setRetry(n=>n+1)}><RefreshCw size={15}/> تحديث السجل</button></div>
  <CycleDetails period={period}/>
  <div className="review-filters"><label>نوع التقييم<select aria-label="نوع التقييم" value={period.endsWith('-A')?'A':'H'} onChange={e=>changePeriod(chosenYear+(e.target.value==='A'?'-A':chosenYear===Number(now.slice(0,4))?now.slice(4):'-H1'))}><option value="H">نصف سنوي</option><option value="A">سنوي</option></select></label>
   <label>السنة<select aria-label="سنة التقييم" value={chosenYear} onChange={e=>{const p=e.target.value+period.slice(4);changePeriod(periodBounds(p).start>today?now:p)}}>{years.map(y=><option key={y}>{y}</option>)}</select></label>
   {!period.endsWith('-A')&&<label>الفترة<select aria-label="نصف السنة" value={period.slice(-2)} onChange={e=>changePeriod(chosenYear+'-'+e.target.value)}><option value="H1">يناير – يونيو</option><option value="H2" disabled={chosenYear+'-H2'>now}>يوليو – ديسمبر</option></select></label>}<label>حالة التقييم<select value={stage} onChange={e=>setStage(e.target.value)}><option value="">جميع الحالات</option>{Object.entries(stages).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>القسم<select aria-label="القسم" value={selectedDepartment} onChange={e=>setDepartment(e.target.value)}><option value="">جميع أقسام فريقي</option>{departments.map(d=><option key={d} value={d}>{departmentNames[d]}</option>)}</select></label><label>المتابعة<select aria-label="المتابعة" value={focus} onChange={e=>setFocus(e.target.value)}><option value="">جميع التقييمات</option><option value="action">تتطلب إجراءً مني</option><option value="followup">حلّ موعد متابعة التطوير</option></select></label><label>بحث بالاسم أو الرقم أو المسمى أو المشروع<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
  {company&&blank&&scoped.some(e=>e.rights.print)&&<details className="review-blank"><summary>نموذج فارغ للتعبئة اليدوية</summary><div>
   <label>قسم النموذج<select value={blank} onChange={e=>setBlankProfile(e.target.value)}>{allowedBlank.map(key=><option key={key} value={key}>{departmentNames[key]}</option>)}</select></label>
   <label>المسمى الوظيفي للنموذج<input value={blankJob} maxLength={120} onChange={e=>setBlankJob(e.target.value)} list="review-job-titles" placeholder="مثال: رسام كهرباء"/></label>
   <label className="review-manual"><input type="checkbox" checked={manualBlank} onChange={e=>setManualBlank(e.target.checked)}/>تعبئة نوع التقييم والفترة يدويًا</label>
   <datalist id="review-job-titles">{[...new Set(scoped.filter(e=>reviewDepartment(e.employee.department)===blank).map(e=>e.employee.job).filter(Boolean))].sort().map(job=><option key={job} value={job}/>)}</datalist>
   <button type="button" disabled={!blankJob.trim()} onClick={()=>setPrint({manual:manualBlank,item:{employee:{company,name:'________________',code:'________',department:departmentNames[blank],job:blankJob.trim()},review:null}})}><Printer size={15}/> طباعة نموذج الشركة الفارغ</button>
  </div></details>}
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}{busy?<p role="status">جارٍ تحميل دورة التقييم…</p>:data&&<><div className="review-counts"><span>ضمن الدورة <b>{num(team.length)}</b></span><span>لم يبدأ <b>{num(team.filter(i=>!i.review).length)}</b></span><span>قيد الإعداد والمراجعة <b>{num(team.filter(i=>i.review&&i.review.status!=='approved').length)}</b></span><span>معتمد <b>{num(team.filter(i=>i.review?.status==='approved').length)}</b></span></div>
  <div className="table-wrap"><table><thead><tr>{['الموظف / المسمى','شركة العمل','المشروع / القسم','حالة التقييم','النتيجة','متابعة التطوير','الإجراء'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{entries.map(e=><tr key={e.employee.id}><td>{e.employee.name}<small>{[e.employee.code,e.employee.job].filter(Boolean).join(' · ')}</small></td><td>{companyDisplayName(e.employee.company)}</td><td>{[e.employee.project,e.employee.department].filter(Boolean).join(' · ')||'—'}</td><td>{stages[e.review?.status||'new']}</td><td>{e.review&&results(e.review.form).total!==null?num(results(e.review.form).total)+'٪':'—'}</td><td>{e.review?.status==='approved'&&e.review.form.due?<span className={followUp(e)?'review-due':''}>{followUp(e)?'حلّ الموعد · ':''}<time dir="ltr">{e.review.form.due}</time></span>:'—'}</td><td><button onClick={()=>{setMessage('');setItem(e)}}>{e.rights.projects?'مراجعة التقييم للاعتماد':e.review?'فتح التقييم':e.rights.edit?'بدء التقييم':'عرض النموذج'}</button></td></tr>)}</tbody></table></div>{!entries.length&&<p>لا يوجد موظفون مطابقون للفترة والفلاتر المحددة.</p>}</>}
  {item&&<Editor key={item.employee.id} item={item} period={period} onClose={()=>setItem(null)} onSaved={saved} onPrint={()=>setPrint({item})}/>}
  {print&&<ReviewPaper item={print.item} manual={print.manual} period={period} rows={rows} onClose={()=>setPrint(null)}/>}
 </section>;
}
