import {permittedRead,permittedWrite,permission} from './modules.mjs';
// One status vocabulary shared by the leave and advance approval grids.
// Drafts are not an extra approver; the project manager prepares the request.
export const requestApprovalStages=[
 {id:'project_manager',title:'اعتماد المدير المباشر',name:'المدير المباشر'},
 {id:'projects_director',title:'اعتماد إدارة المشاريع',name:'مجدي محجوب — المدير العام'},
 {id:'hr',title:'اعتماد شؤون الموظفين',name:'م. محمد يوسف'}
];

export const advanceFinanceStage={id:'advance_finance',title:'اعتماد المالية للصرف',name:'مصعب عبد القيوم / مدير النظام'};
export const advanceDisbursementStage={id:'advance_disbursement',title:'توثيق صرف السلفة',name:'الإدارة المالية / مدير النظام'};


 // Return only the last completed stage; older records without tracking use the ordered workflow.
export function requestReturnToPrevious(status,data={},actor={},reason='',at=''){
 const stages=requestApprovalStages.map(s=>s.id);
 const current=status==='finance'?stages.length:stages.indexOf(status);
 if(!['draft','returned','finance',...stages].includes(status))throw Error('لا يمكن إعادة طلب مغلق أو معتمد نهائياً');
 const target=current>0?stages[current-1]:'draft';
 const tracking=data.approval_tracking&&typeof data.approval_tracking==='object'&&!Array.isArray(data.approval_tracking)?data.approval_tracking:{};
 const previous=tracking[target]||(target==='project_manager'?{actor:data.manager_submitted_by||data.direct_manager?.email,name:data.direct_manager?.name,at:data.manager_submitted_at}:null);
 const retained=Object.fromEntries(Object.entries(tracking).filter(([key])=>stages.indexOf(key)>=0&&stages.indexOf(key)<stages.indexOf(target)));
 const review={from:status,to:target,actor:String(actor.email||''),name:String(actor.username||actor.displayName||''),reason,at,previous_approver:previous||null};
 const updated={...data,approval_tracking:retained,return_review:review};
 if(target==='draft'||target==='project_manager'){delete updated.manager_submitted_at;delete updated.manager_submitted_by;}
 delete updated.rejected_by;delete updated.rejected_at;delete updated.rejection_reason;
 return {status:target,data:updated,review,previous_tracking:tracking};
}

// Returned requests are editable only by their currently assigned direct manager.
const reviewAccount=value=>String(value||'').trim().toLowerCase();
export function directManagerReturnReview(row){
 return ['leave','advances','resignations'].includes(row?.module)&&['draft','project_manager'].includes(row.status)&&row.data?.return_review?.to===row.status&&!row.data?._deleted&&!row.data?._archived&&!row.data?.paid_at&&!row.data?.payment_reference&&!row.data?.actual_return&&!row.data?.return_record_id;
}
export function canReviewReturnedRequest(user,row,assignedEmail){
 return Boolean(directManagerReturnReview(row)&&user&&user.is_active!==false&&reviewAccount(assignedEmail)&&reviewAccount(user.email)===reviewAccount(assignedEmail)&&permittedWrite(user,row.module)&&permission(user,row.module,'edit'));
}
export function returnedReviewReady(row,assignedEmail){
 const review=row?.data?.return_review;
 return Boolean(directManagerReturnReview(row)&&review?.reviewed_at&&reviewAccount(review.reviewed_by)&&(!assignedEmail||reviewAccount(assignedEmail)===reviewAccount(review.reviewed_by))&&Number(review.reviewed_revision)===Number(row.revision));
}
export function markReturnedRequestReviewed(row,user,at){
 if(!directManagerReturnReview(row))throw Error('الطلب غير معاد للمدير المباشر');
 return {...row.data.return_review,reviewed_by:reviewAccount(user.email),reviewed_at:at,reviewed_revision:Number(row.revision)+1};
}
// Legacy rejected leave is reopened explicitly by an authorized administrator, not automatically.
export function canReopenRejectedLeave(user,row){
 return Boolean(user&&user.is_active!==false&&['admin','hr'].includes(user.role)&&row?.module==='leave'&&row.status==='rejected'&&!row.data?._approved_cancellation&&!row.data?._deleted&&!row.data?._archived&&!row.data?.paid_at&&!row.data?.payment_reference&&!row.data?.actual_return&&!row.data?.return_record_id&&permittedRead(user,'leave')&&permission(user,'leave','approve'));
}
export function reopenRejectedLeave(row,actor,reason,at,manager){
 if(!canReopenRejectedLeave(actor,row)||!String(reason||'').trim()||!reviewAccount(manager?.email))throw Error('الطلب غير قابل للإرجاع للمراجعة');
 const d=row.data||{};
 const review={from:'rejected',to:'project_manager',actor:actor.email,name:actor.username||actor.displayName||'',reason,at,previous_approver:{actor:manager.email,name:manager.name||''},previous_rejection:{reason:d.rejection_reason||'',by:d.rejected_by||'',at:d.rejected_at||''}};
 const data={...d,approval_tracking:{},direct_manager:{...d.direct_manager,email:manager.email,name:manager.name||d.direct_manager?.name||''},return_review:review};
 delete data.manager_submitted_at;delete data.manager_submitted_by;delete data.rejected_by;delete data.rejected_at;delete data.rejection_reason;
 return {status:'project_manager',data,review};
}

export function requestStageView(row,stage){
 if(stage==='advance_disbursement'){
  if(row?.module!=='advances')return {kind:'future',label:'غير مطبق'};
  const status=String(row?.status||'draft');
  if(status==='rejected'||status==='cancelled')return {kind:'stopped',label:'مرفوض'};
  if(status==='paid')return {kind:'done',label:'تم الصرف وربط الأقساط'};
  if(status==='finance_approved')return {kind:'waiting',label:'بانتظار توثيق الصرف'};
  return {kind:'future',label:'لم يصل بعد'};
 }
 if(stage==='advance_finance'){
  if(row?.module!=='advances')return {kind:'future',label:'غير مطبق'};
  const status=String(row?.status||'draft');
  if(status==='rejected'||status==='cancelled')return {kind:'stopped',label:'مرفوض'};
  if(status==='finance_approved'||status==='paid')return {kind:'done',label:'معتمد مالياً'};
  if(status==='approved'||status==='finance')return {kind:'waiting',label:'بانتظار المالية'};
  return {kind:'future',label:'لم يصل بعد'};
 }
 const current=String(row?.status||'draft');
 const index=requestApprovalStages.findIndex(item=>item.id===stage);
 if(index<0)return {kind:'future',label:'—'};
 if(current==='rejected')return {kind:'stopped',label:'مرفوض'};
 if(current==='returned')return index===0?{kind:'returned',label:'معاد للتصحيح'}:{kind:'future',label:'معلّق'};
 if(row?.data?.return_review?.to===current&&(stage===current||current==='draft'&&index===0))return {kind:'returned',label:returnedReviewReady(row)?'تمت المراجعة — بانتظار الإرسال':'معاد للمراجعة'};
 if(current==='draft')return index===0?{kind:'waiting',label:'إعداد الطلب'}:{kind:'future',label:'لم يبدأ'};
 const next=['approved','paid','finance','finance_approved'].includes(current)?requestApprovalStages.length:requestApprovalStages.findIndex(item=>item.id===current);
 if(next<0)return {kind:'future',label:'لم يبدأ'};
 if(index<next)return {kind:'done',label:'تم الاعتماد'};
 if(index===next)return {kind:'waiting',label:'بانتظار الاعتماد'};
 return {kind:'future',label:'لم يصل بعد'};
}

export function requestStageTimestamp(row,stage){
 if(stage==='advance_disbursement')return String(row?.data?.paid_at||'');
 if(stage==='advance_finance')return String(row?.data?.finance_approved_at||'');
 const tracking=row?.data?.approval_tracking;
 const event=tracking&&typeof tracking==='object'&&!Array.isArray(tracking)?tracking[stage]:null;
 return String(event?.at||(stage==='project_manager'?row?.data?.manager_submitted_at:'')||'');
}

// Administrative actions are independent of the department's ordered approval stage.
// Final approved leave cancellation is reserved for the general manager; the server validates all financial and return links.
export const pendingLeaveStatuses=['draft','returned','project_manager','projects_director','hr','finance'];
// The general manager may review a saved leave without deciding its approval stage.
export function canReviewLeaveAsDirector(user,row){
 if(!user||user.is_active===false||user.role!=='admin'||row?.module!=='leave'||row.data?._deleted||row.data?._archived||row.data?._approved_cancellation||!permittedRead(user,'leave')||!permittedWrite(user,'leave')||!permission(user,'leave','edit'))return false;
 if(row.status==='approved')return true;
 return pendingLeaveStatuses.includes(row.status)&&!row.data?.paid_at&&!row.data?.payment_reference&&!row.data?.actual_return&&!row.data?.return_record_id;
}
export function leaveAdministrativeActions(user,row){
 const unavailable={approveAll:false,reject:false,remove:false};
 if(!user||user.is_active===false||!['admin','hr'].includes(user.role)||row?.module!=='leave'||row.data?._archived||row.data?._deleted||!permittedRead(user,'leave'))return unavailable;
 const linked=!!(row.data?.paid_at||row.data?.payment_reference||row.data?.actual_return||row.data?.return_record_id);
 const pending=pendingLeaveStatuses.includes(row.status);
 const final=row.status==='approved';
 const paid=Boolean(row.data?.paid_at||row.data?.payment_reference);
 const finalAccess=user.role==='admin'&&!paid&&permittedWrite(user,'leave');
 if(final)return {approveAll:false,reject:false,remove:finalAccess&&permission(user,'leave','delete')};
 if(row.data?._approved_cancellation||row.status==='historical_consumed')return unavailable;
 const approve=permission(user,'leave','approve');
 return {
  approveAll:!linked&&user.role==='admin'&&approve&&pending&&row.status!=='returned'&&(!directManagerReturnReview(row)||returnedReviewReady(row)),
  reject:false,
  remove:!linked&&!['paid','cancelled','completed'].includes(row.status)&&permittedWrite(user,'leave')&&permission(user,'leave','delete')
 };
}
