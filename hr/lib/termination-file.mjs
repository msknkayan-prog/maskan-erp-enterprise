// Termination details are administrative; never expose a stored financial snapshot to a
// user without salary_data:view, even if the termination record itself is authorized.
const stringFields=(source,keys)=>Object.fromEntries(keys.filter(key=>typeof source?.[key]==='string').map(key=>[key,source[key]]));
const formFields=['employee_id','date','notes','resignation_id','handover','case_status'];
export function terminationFileProjection(data){
 const safe=stringFields(data,[...formFields,'document_no','project_id','project_name','termination_approved_at','termination_approved_by','termination_approved_role','employee_name']);
 for(const flag of ['_deleted','_archived'])if(typeof data?.[flag]==='boolean')safe[flag]=data[flag];
 for(const key of ['direct_manager','project_manager']){
  const ref=data?.[key];
  if(ref&&typeof ref==='object'&&!Array.isArray(ref))safe[key]=stringFields(ref,['name','email','directory_id','project_name']);
 }
 const snap=data?.employee_snapshot;
 if(snap&&typeof snap==='object'&&safe.employee_id&&snap.employee_id===safe.employee_id){
  safe.employee_snapshot=stringFields(snap,['employee_id','name','code','company','job','department','project_id','direct_manager_id','manager','hire_date']);
 }
 return safe;
}
// Final approval applies to the saved revision, not unsaved or incomplete form values.
export function terminationReviewIssue(row,saved){
 if(!row?.id||!saved||saved.id!==row.id||saved.module!=='terminations'||saved.revision!==row.revision)return 'حدّث سجل إنهاء الخدمة قبل الاعتماد';
 const d=row.data||{},original=saved.data||{},date=String(d.date||'');
 if(!String(d.employee_id||'').trim()||!String(d.notes||'').trim()||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return 'راجع الموظف وتاريخ وسبب إنهاء الخدمة قبل الاعتماد';
 if(String(row.company||'')!==String(saved.company||'')||formFields.some(key=>String(d[key]??'')!==String(original[key]??'')))return 'احفظ تعديلات الملف قبل الاعتماد';
 return '';
}
