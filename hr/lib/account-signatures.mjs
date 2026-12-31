// A reusable image is associated only with the authenticated account and an
// actual, audited decision. Older decisions never receive a newly uploaded signature.
export function accountSignatureEligible(user){
 return Boolean(user&&user.is_active!==false&&['admin','project_manager','projects_director','hr','finance','administrative_manager','administrative_assistant','procurement'].includes(user.role));
}
const activeStatuses=['project_manager','projects_director','hr','finance','approved','finance_approved','paid','completed'];
const signed=(actor,at,name,actions)=>actor&&typeof at==='string'&&Number.isFinite(Date.parse(at))?{actor:String(actor).trim().toLowerCase(),at,name:name||actor,actions}:null;
export function recordApprovalSlots(row){
 if(!row||row.data?._deleted||row.data?._archived)return [];
 const d=row.data||{},status=row.status,valid=activeStatuses.includes(status),slots=[];
 const add=(key,label,entry)=>slots.push({key,label,signer:valid?entry:null});
 const track=(key)=>{const v=d.approval_tracking?.[key];return signed(v?.actor,v?.at,v?.name,['transition']);};
 if(['leave','advances','resignations'].includes(row.module)){
  const order=['project_manager','projects_director','hr','finance','approved','finance_approved','paid','completed'];
  const i=order.indexOf(status);
  add('project_manager','المدير المباشر',i>0?track('project_manager'):null);
  add('projects_director','المدير العام / إدارة المشاريع',i>1?track('projects_director'):null);
  add('hr','شؤون الموظفين',i>2?track('hr'):null);
  if(row.module==='advances')add('finance','اعتماد الصرف',status==='paid'?signed(d.final_approved_by||d.paid_by,d.final_approved_at||d.paid_at,null,['record_disbursement','gm_approve_advance','advance_disbursement']):null);
 }else if(row.module==='leave_dues'){
  const a=d.dues_approval||{},routed=['finance','approved','finance_approved','paid'].includes(status);
  add('preparer','إعداد المدير العام',routed?signed(a.prepared_by,a.prepared_at,null,['leave_dues_submit','leave_dues_approve','leave_dues_save_and_route']):null);
  add('finance','تعميد الإدارة المالية',['finance_approved','paid'].includes(status)?signed(a.finance_by,a.finance_at,a.finance_name,['leave_dues_finance_approve']):null);
  add('payment','توثيق الصرف',status==='paid'?signed(d.paid_by,d.paid_at,null,['leave_dues_pay']):null);
 }else if(row.module==='scheduled_deductions'){
  add('projects_director','اعتماد إدارة المشاريع',['approved','finance','finance_approved','paid'].includes(status)?signed(d.projects_approval_by,d.projects_approval_at,null,['scheduled_deduction_approve']):null);
  add('finance','التعميد المالي',status==='approved'?signed(d.finance_approval_by,d.finance_approval_at,null,['scheduled_deduction_finance_approval']):null);
 }else if(row.module==='work_suspensions'){
  add('projects_director','اعتماد إدارة المشاريع',status==='approved'?signed(d.projects_approval_by,d.projects_approval_at,null,['work_suspension_approve']):null);
 }else if(['appointments','terminations','warnings'].includes(row.module)){
  const prefix={appointments:'appointment',terminations:'termination',warnings:'warning'}[row.module];
  add('approval','الاعتماد النهائي',status==='approved'?signed(d[prefix+'_approved_by'],d[prefix+'_approved_at'],null,[prefix+'_approved',prefix+'_approve']):null);
 }
 return slots;
}
export function auditProvesSignatureDecision(entry,signer,recordId){
 return Boolean(entry&&signer&&entry.record_id===recordId&&String(entry.actor||'').toLowerCase()===signer.actor&&entry.at===signer.at&&signer.actions.includes(entry.action));
}
export function accountSignatureVersionAt(events,actor,at){
 const event=(events||[]).filter(e=>String(e.actor||'').toLowerCase()===String(actor||'').toLowerCase()&&['account_signature_set','account_signature_clear'].includes(e.action)&&e.at<at).sort((a,b)=>String(b.at).localeCompare(String(a.at))||String(b.id).localeCompare(String(a.id)))[0];
 return event?.action==='account_signature_set'?event:null;
}
