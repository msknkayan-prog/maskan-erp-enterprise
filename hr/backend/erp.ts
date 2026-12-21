import {normalizedJobTitle} from '../lib/job-titles.mjs';
import {leaveAdministrativeActions,requestReturnToPrevious,directManagerReturnReview,canReviewReturnedRequest,returnedReviewReady,markReturnedRequestReviewed,canReopenRejectedLeave,reopenRejectedLeave} from '../lib/request-approval.mjs';
import {departmentChoices} from '../lib/department-review.mjs';
import {scopeIncludes} from '../lib/employee-manager-scope.mjs';
import {isEmployeeAllocationEligible,employeeManagerAssignment,employeeAssignmentLocked,employeeRequestManager,managerRegisterIncludes,effectiveEmployeeManagerDisplay} from '../lib/employee-manager-scope.mjs';
import {missingPaidLeavePayrollRows,syncSuspensionPayroll} from './payroll-cycle.ts';
import {payrollAttendanceFromRecords} from '../lib/payroll-month-bridges.mjs';
import {isFullyPaidLeave,approvedPaidLeaves,eligibleForPayroll,effectiveSuspensionEmployee,suspensionPayrollInfo} from '../lib/paid-leave.mjs';
import {managerPayrollScope,payrollManagerReviewStatus} from '../lib/manager-payroll-scope.mjs';
import {managerPayrollHandoffLocked,payrollReviewClosed,individualFinanceReserved} from '../lib/manager-payroll-handoff.mjs';
// @ts-nocheck
import {saveEmployeeDelegations} from './employee-delegations.mjs';
import {employeeProjectCompanyMatches,allocationRequiredCompanies,sameEmployeeProjectAllocation} from '../lib/employee-project-company.mjs';
import {mayAssignEmployee,saveManagerAssignment} from './manager-project-assignment.mjs';
import {scheduledDeductionContext} from './scheduled-deductions.mjs';
import {leaveEntitlement,leaveBalanceCharge} from '../lib/modules.mjs';
import {operationalActor} from './gm-execution.mjs';
import {env} from './runtime.ts';
import {currentUser} from './runtime.ts';
import {validatedProjectAllocation} from './project-allocation.mjs';
import {modules,companies,canonicalCompany,normalize,leaveChargedDays,workflow,canWrite,canRead,operationalModules,relationModules,visible,permission,saudiDate,permittedRead,permittedWrite,isRequestStageActor,isRequestFinanceActor,requestApprovalOwners,assignedPayrollScopeRequired,restrictedDirectorPayroll,assignedEmployeeScopeRequired} from './modules.mjs';
import {isReturnEligibleLeave,employeeOnLeave,payrollReturnHoldIndex,payrollReturnHoldForMonth,payrollRowReturnHold,payrollReturnHold} from '../lib/return-to-work.mjs';
import {employeeStatusLockReason,managerEmployeeStatusPatch,manualEmployeeStatusPayrollReview} from '../lib/manager-employee-status.mjs';
import {calculateScheduledAdvances,calculatePayrollAdvances,advanceCents,bankAfterAdvance} from '../lib/payroll-advance-schedule.mjs';
import {returnPeriodAttendance,salaryAbsenceDeduction,payrollMonthDays} from '../lib/payroll-attendance.mjs';
import {employeeDirectManagerOptions,managerOptionMatchesName,resolveDirectManagerChoice,normalizeManagerName,magdiGeneralManagerEmail,magdiProjectManagerName,isMagdiGeneralManagerAccount,isAuthorizedProjectManagerAccount,preferredManagerForName,managerAccountDisplayName} from './project-manager-roster.mjs';
export const dynamic='force-dynamic';
async function usedAnnualLeave(db:any,employeeId:string,company:string,restart:string,excludeId=''){
 const approved=(await db.prepare("SELECT id,data FROM records WHERE module='leave' AND status='approved' AND company=? AND json_extract(data,'$.employee_id')=?").bind(company,employeeId).all()).results.filter((row:any)=>row.id!==excludeId);
 return approved.reduce((sum:number,row:any)=>sum+leaveBalanceCharge(JSON.parse(row.data||'{}'),restart),0);
}
async function assertUmrahAvailable(db:any,employeeId:string,start:string,excludeId:string=''){
 const year=String(start||'').slice(0,4);
 if(!/^\d{4}$/.test(year))throw Error('حدد تاريخ إجازة العمرة');
 const records=(await db.prepare("SELECT id,status,data FROM records WHERE module='leave' AND status NOT IN ('rejected','cancelled')").all()).results;
 if(records.some((r:any)=>{const d=JSON.parse(r.data||'{}');return r.id!==excludeId&&!d._deleted&&!d._archived&&d.employee_id===employeeId&&d.leave_type==='umrah'&&String(d.start||'').slice(0,4)===year}))throw Error('إجازة العمرة متاحة مرة واحدة في السنة الميلادية؛ يوجد طلب قائم أو معتمد لهذا الموظف');
}
function departmentSupervisor(user,employeeId,employee){
 if(!user||user.role!=='project_manager'||user.employee_id===employeeId||employee._archived||employee._deleted)return false;
 const grants=typeof user.permissions==='string'?JSON.parse(user.permissions||'{}'):user.permissions||{};
 const department=grants.department_request_submission;
 const direct=String(employee.delegated_manager_email||employee.manager_email||employee.supervisor_account||'').toLowerCase();
 return typeof department==='string'&&!!department&&department===employee.department&&direct===user.email.toLowerCase();
}
async function calculateAnnualLeaveSplit(db:any,employeeId:string,company:string,total:number,payment:string,draftActor=null){
 if(!['paid','unpaid'].includes(payment))throw Error('اختر إجازة مدفوعة الأجر أو مخصومة من الراتب');
 const record=await db.prepare("SELECT data FROM records WHERE id=? AND module='employees' AND company=?").bind(employeeId,company).first<any>();
 if(!record)throw Error('الموظف المحدد غير موجود');
 if(payment==='unpaid')return {paid_days:0,unpaid_days:total,leave_payment:'unpaid',balance_deducted:false};
 const e=JSON.parse(record.data||'{}');
 const entitled=leaveEntitlement(e);
 if(entitled===null){
  if(departmentSupervisor(draftActor,employeeId,e))return null;
  throw Error('أكمل تاريخ التعيين أو اعتمد رصيد الإجازات المرحّل');
 }
 const used=await usedAnnualLeave(db,employeeId,company,e.leave_restart_date);
 const available=Math.max(0,entitled-used);
 if(total>Math.floor(available+1e-8))throw Error('رصيد الإجازة غير كافٍ؛ قلل المدة أو اختر إجازة مخصومة من الراتب بعد الموافقة');
 return {paid_days:total,unpaid_days:0,leave_payment:'paid',balance_deducted:true,available:entitled-used};
}
async function validateAdvanceRetroMonth(db,employeeId,month,referenceMonth){
 if(!month||month>=referenceMonth)return false;
 const employee=await db.prepare("SELECT company,data FROM records WHERE module='employees' AND id=?").bind(employeeId).first();
 if(!employee)throw Error('سجل الموظف غير موجود');
 const ed=JSON.parse(employee.data||'{}'),company=canonicalCompany(ed.working_company||employee.company);
 const batches=(await db.prepare("SELECT status,data FROM records WHERE module='payroll_batches' AND company=?").bind(company).all()).results.map(b=>({...b,data:JSON.parse(b.data||'{}')})).filter(b=>!b.data._deleted);
 if(!batches.some(b=>b.data.month===month&&['draft','manager_review'].includes(b.status))||batches.some(b=>b.data.month>month))throw Error('شهر أول قسط سابق ولا يوجد مسير مفتوح قابل للتعديل أو تم توليد مسير أحدث');
 return true;
}
const json=(v:any,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}});
const projectManagerContactEmail='mskn.kayan@gmail.com';
async function linkedManagerName(db:any,account:any,directoryName=''){
 const linked=account?.employee_id?await db.prepare("SELECT id,data FROM records WHERE id=? AND module='employees'").bind(account.employee_id).first<any>():null;
 const records=linked?[{...linked,module:'employees',data:JSON.parse(linked.data||'{}')}]:[];
 return managerAccountDisplayName(account,records,directoryName);
}
async function resolveEmployeeDirectManager(db:any,company:string,emailValue:string,fallbackName='',requireActive=true){
 const email=String(emailValue||'').trim().toLowerCase();
 if(!email)return {email:'',name:fallbackName,phone:'',directory_id:''};
 const account=await db.prepare("SELECT email,username,role,is_active,companies,employee_id FROM members WHERE lower(email)=?").bind(email).first<any>();
 if(!isAuthorizedProjectManagerAccount(account,fallbackName)){
  if(!requireActive)return {email:'',name:fallbackName,phone:'',directory_id:''};
  throw Error('المدير المباشر المختار ليس حساب مدير مشروع نشطًا');
 }
 if(account.companies&&account.companies!=='*'){
  let scope:any=[];try{scope=JSON.parse(account.companies||'[]')}catch{}
  if(!Array.isArray(scope)||!scope.includes(company)){
   if(!requireActive)return {email:'',name:fallbackName,phone:'',directory_id:''};
   throw Error('حساب المدير المباشر لا يملك صلاحية شركة الموظف');
  }
 }
 const directory=(await db.prepare("SELECT id,data FROM records WHERE module='project_managers' AND company=?").bind(company).all()).results.find((r:any)=>{
  const data=JSON.parse(r.data||'{}');return !data._deleted&&!data._archived&&String(data.email||'').trim().toLowerCase()===email;
 });
 const details=directory?JSON.parse(directory.data||'{}'):{};
 const name=await linkedManagerName(db,account,isMagdiGeneralManagerAccount(account,fallbackName)?magdiProjectManagerName:String(details.name||fallbackName||account.username||email));
 return {email,name,phone:String(details.phone||''),directory_id:directory?.id||''};
}
async function validateLinkedEmployee(db:any,employeeId:any,email:string){
 const id=String(employeeId||'').trim();
 if(!id)return;
 const r=await db.prepare("SELECT data FROM records WHERE id=? AND module='employees'").bind(id).first<any>();
 if(!r)throw Error('اختر سجل موظف صحيحًا من القائمة');
 const data=JSON.parse(r.data||'{}');
 if(data._deleted||data._archived)throw Error('سجل الموظف محذوف أو مؤرشف');
 const other=await db.prepare("SELECT email FROM members WHERE employee_id=? AND lower(email)<>?").bind(id,email.toLowerCase()).first<any>();
 if(other)throw Error('هذا الموظف مرتبط بحساب مستخدم آخر');
}
async function availableEmployeeDirectManagers(db:any,company:string){
 const records=(await db.prepare("SELECT id,module,company,data FROM records WHERE module IN ('projects','employees','project_managers')").all()).results.map(parse);
 const members=(await db.prepare("SELECT email,username,role,is_active,companies,employee_id FROM members WHERE (role IN ('project_manager','admin','hr','projects_director') OR (role='finance' AND lower(email)='altoom1900@gmail.com' AND employee_id IS NOT NULL)) AND is_active=true").all()).results;
 return employeeDirectManagerOptions(records,members,company);
}
function setEmployeeDirectManager(data:any,manager:any,manual:boolean){
 data.manager=manager.name;data.manager_email=manager.email;data.manager_phone=manager.phone;
 data.direct_manager_id=manager.directory_id;data.supervisor_account=manager.email;
 data._direct_manager_manual=manual;
 delete data._manager_assignment_excluded;
 delete data._selected_project_manager;
}
export async function identity(){const u=currentUser();if(!u)throw Error('401');const row=await env.DB.prepare('SELECT * FROM members WHERE email=?').bind(u.email.toLowerCase()).first();if(!row||row.is_active===false)throw Error('403');return {...u,...row};}
const parse=(r:any)=>({...r,data:JSON.parse(r.data)});
// Move only open, unsubmitted salary drafts when the employee's actual working company changes.
// All writes are in the employee-save transaction. Paid/archived history is immutable.
export async function syncWorkingCompanyDrafts(db:any,old:any,previous:any,data:any,owner:string,actor:string,now:string,mutation:string,salaryFieldsChanged=false){
 const from=canonicalCompany(previous.working_company||old.company),to=canonicalCompany(data.working_company||owner);
 if(from===to)return [];
 if(!companies.includes(to))throw Error('شركة العمل الجديدة غير معتمدة');
 const records=(await db.prepare("SELECT * FROM records WHERE module IN ('payroll','payroll_batches')").all()).results.map(parse);
 const batches=records.filter((r:any)=>r.module==='payroll_batches'&&!r.data._deleted&&!r.data._archived);
 const rows=records.filter((r:any)=>r.module==='payroll'&&!r.data._deleted&&!r.data._archived);
 const moved:string[]=[];
 for(const r of rows.filter((r:any)=>r.data.employee_id===old.id&&!r.data.excluded&&canonicalCompany(r.company)!==to)){
  const d=r.data,src=batches.find((b:any)=>b.id===d.batch_id);
  if(r.status==='paid'||d.paid_at||src?.status==='paid')continue;
  if(canonicalCompany(r.company)!==from||!src||src.status!=='draft'||r.status!=='draft'||d.manager_projects_sent_at||d.individual_finance_sent_at )throw Error('راتب '+d.month+' ليس مسودة قابلة للنقل؛ راجع إدارة المشاريع والمالية أولًا');
  if(salaryFieldsChanged)throw Error('احفظ نقل شركة العمل أولًا ثم عدّل الراتب في إجراء مستقل');
  const destinations=batches.filter((b:any)=>canonicalCompany(b.company)===to&&b.data.month===d.month&&b.data.source!=='individual_finance');
  if(destinations.length!==1||destinations[0].status!=='draft')throw Error('يلزم وجود مسودة مفتوحة لشركة العمل الجديدة لشهر '+d.month+' قبل نقل الموظف');
  const dst=destinations[0];
  if(rows.some((x:any)=>x.id!==r.id&&x.data.employee_id===old.id&&x.data.month===d.month&&!x.data.excluded))throw Error('يوجد راتب آخر للموظف في الشهر نفسه؛ راجع المسير قبل النقل');
  const allocations=Array.isArray(d.cost_allocations)?d.cost_allocations:[];
  if(d.cost_project_override||(!d.employee_allocation_inherited&&(allocations.length>1||allocations.some((a:any)=>a.project_id!==(d.cost_project_id||d.project_id)))))throw Error('راجع توزيع تكلفة الراتب اليدوي قبل نقل شركة العمل');
  if(!data.project_id)throw Error('حدد مركز تكلفة الموظف في شركة العمل الجديدة قبل نقل مسودة الراتب');
  const next={...d,batch_id:dst.id,source_company:owner,working_company:to,cost_company:to,project_id:data.project_id,cost_project_id:data.project_id,cost_allocations:data.cost_allocations?.length?data.cost_allocations:[{project_id:data.project_id,percent:100}],employee_allocation_inherited:Boolean(data.cost_allocations?.length),manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null,split_confirmed:false,needs_review:true,review_reason:[d.review_reason,'تغيرت شركة العمل؛ يلزم إعادة مراجعة المسودة'].filter(Boolean).join('؛ ')};
  delete next.manager_payroll_review_at;delete next.manager_payroll_review_by;delete next.manager_payroll_review_revision;
  const srcCount=rows.filter((x:any)=>x.data.batch_id===src.id).length,dstCount=rows.filter((x:any)=>x.data.batch_id===dst.id).length;
  const changed=await db.batch([
   db.prepare("UPDATE records SET company=?,code=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND status='draft'").bind(to,old.id+':'+d.month+':'+dst.id,JSON.stringify(next),now,mutation,r.id,r.revision),
   db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll_batches' AND revision=? AND status='draft'").bind(JSON.stringify({...src.data,employee_count:srcCount-1}),now,mutation,src.id,src.revision),
   db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll_batches' AND revision=? AND status='draft'").bind(JSON.stringify({...dst.data,employee_count:dstCount+1}),now,mutation,dst.id,dst.revision),
   db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),actor,r.id,'payroll_draft_company_transfer',now,JSON.stringify({employee_id:old.id,month:d.month,from_company:from,to_company:to,from_batch:src.id,to_batch:dst.id,net_unchanged:true}))
  ]);
  if(changed.some((x:any)=>x?.meta?.changes!==1))throw Error('تغير المسير أثناء النقل؛ حدّث الصفحة وأعد المحاولة');
  moved.push(d.month);
 }
 return moved;
}

// Manager profile edits require the employee's current individual assignment, not project edit rights.
const managerProfileFields=['name','job','department','nationality','phone','gender','home_phone','email','identity','iqama_expiry','health_insurance_expiry','employment_status','notes'];
function assignedEmployeeProfileActor(u){
 if(['project_manager','projects_director'].includes(u.role))return true;
 if(u.role==='finance')return isAuthorizedProjectManagerAccount(u,magdiProjectManagerName)&&permittedWrite(u,'employees');
 if(u.role!=='hr'||!permittedWrite(u,'employees'))return false;
 try{return (typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{}).assigned_payroll_only===true;}catch{return false;}
}
function canCreateManagerEmployeeProfile(u){
 return ['project_manager','projects_director'].includes(u.role)&&permittedRead(u,'employees')&&permission(u,'employees','edit')&&permission(u,'manager_employee_profile','edit')&&permission(u,'manager_employee_profile','create');
}
function canEditAssignedEmployeeProfile(u,employee,records){
 if(!assignedEmployeeProfileActor(u)||!permittedRead(u,'employees')||!permission(u,'manager_employee_profile','edit')||!permission(u,'employees','edit')||!employee||employee.data?._archived||employee.data?._deleted)return false;
 return managerRegisterIncludes(u,employee,employeeManagerAssignment(employee,records));
}
export async function GET(req:Request){try{const u=await identity();const db=env.DB!;const query=new URL(req.url).searchParams;const mod=query.get('module');if(mod==='probation_letter'){
 if(!permittedWrite(u,'work_suspensions')||!permittedRead(u,'employees'))throw Error('403');
 const staff=(await db.prepare("SELECT id,module,company,data FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
 const employee=staff.find((r:any)=>r.module==='employees'&&r.id===query.get('employee'));
 if(!employee||employee.data._deleted||employee.data._archived||!visible(u,employee,staff))throw Error('403');
 const d=employee.data;
 return json({name:d.name,code:d.code,job:d.job,department:d.department,probation_start:d.probation_start,probation_end:d.probation_end});
}
if(mod==='drafting_access')return json({actor:u.userId});
if(mod==='suspension_drafting'){if(!permittedWrite(u,'work_suspensions'))throw Error('403');return json({allowed:true});}if(!permission(u,'salary_data','view')&&mod==='record_history')throw Error('403');if(mod==='audit'){if(u.role!=='admin')throw Error('403');return json({rows:(await db.prepare('SELECT * FROM audit ORDER BY at DESC LIMIT 100').all()).results});}if(mod==='record_history'){const all=(await db.prepare('SELECT * FROM records').all()).results.map(parse);const row=all.find((r:any)=>r.id===query.get('id'));if(!row||!permittedRead(u,row.module)||!visible(u,row,all)||(row.module==='payroll_batches'&&!permittedRead(u,'payroll')))throw Error('403');const current=(await db.prepare('SELECT * FROM audit WHERE record_id=? ORDER BY at').bind(row.id).all()).results.map((r:any)=>({at:r.at,actor:r.actor,action:r.action,details:assignedPayrollScopeRequired(u)&&row.module==='payroll_batches'||assignedEmployeeScopeRequired(u)&&row.module!=='employees'&&!row.data?.employee_id&&!row.data?.leave_id&&!row.data?.advance_id?'{}':r.details,source:'cloud'}));const old=row.data._legacy;if(old){const archive=(await db.prepare('SELECT table_name,payload FROM legacy WHERE source=?').bind(old.source).all()).results.map((r:any)=>({...r,payload:JSON.parse(r.payload)}));const users=Object.fromEntries(archive.filter((r:any)=>r.table_name==='users').map((r:any)=>[r.payload.id,r.payload.display_name]));for(const item of archive){const r=item.payload;let match=item.table_name==='approval_events'&&((old.table==='leave_requests'&&r.leave_request_id===old.id)||(old.table==='advance_requests'&&r.advance_request_id===old.id))||item.table_name==='resignation_events'&&old.table==='resignation_requests'&&r.resignation_id===old.id;if(match)current.push({at:r.decided_at,actor:users[r.actor_user_id]||'مستخدم مرحّل',action:r.decision,details:JSON.stringify({step:r.step,note:r.note}),source:'python'});}}return json({rows:current.sort((a:any,b:any)=>String(a.at).localeCompare(String(b.at)))});}if(mod==='project_manager_choices'){
 if(!['admin','hr','projects_director'].includes(u.role))throw Error('403');
 const result=(await db.prepare("SELECT email,username,contact_email,role,is_active,companies,employee_id,(SELECT e.data::jsonb->>'name' FROM records e WHERE e.id=members.employee_id AND e.module='employees' AND coalesce(e.data::jsonb->>'_deleted','false') NOT IN ('true','1') AND coalesce(e.data::jsonb->>'_archived','false') NOT IN ('true','1')) AS employee_name FROM members WHERE is_active=true AND (role IN ('project_manager','admin','hr','projects_director') OR (role='finance' AND lower(email)='altoom1900@gmail.com' AND employee_id IS NOT NULL))").all()).results.filter((m:any)=>isAuthorizedProjectManagerAccount(m,magdiProjectManagerName));
 return json({rows:result.filter((m:any)=>{
  const userScope=u.companies==='*'||!u.companies?null:(()=>{try{return JSON.parse(u.companies)}catch{return []}})();
  const managerScope=m.companies==='*'||!m.companies?null:(()=>{try{return JSON.parse(m.companies)}catch{return []}})();
  return (!assignedEmployeeScopeRequired(u)||String(m.email||'').trim().toLowerCase()===String(u.email||'').trim().toLowerCase())&&(!userScope||!managerScope||userScope.some((company:string)=>managerScope.includes(company)));
 })});
}
if(mod==='integrity_report'){
 if(u.role!=='admin')throw Error('403');
 const records=(await db.prepare("SELECT id,module,company,code,data FROM records WHERE module IN ('projects','employees','project_managers','leave','advances','payroll','payroll_batches')").all()).results.map((r:any)=>({...r,data:JSON.parse(r.data||'{}')})).filter((r:any)=>!r.data._deleted);
 const projects=records.filter((r:any)=>r.module==='projects');
 const employees=records.filter((r:any)=>r.module==='employees'&&!r.data._archived);
 const directory=records.filter((r:any)=>r.module==='project_managers');
 const requests=records.filter((r:any)=>['leave','advances'].includes(r.module));
 const payrolls=records.filter((r:any)=>r.module==='payroll');
 const batches=records.filter((r:any)=>r.module==='payroll_batches');
 const issues:any[]=[];
 const add=(type:string,record:any,message:string)=>{if(issues.length<500)issues.push({type,record_id:record.id,module:record.module,company:record.company,code:record.data.code||record.code||'',name:record.data.name||'',message})};
 for(const e of employees){
  if(!e.data.project_id)continue;
  const p=projects.find((x:any)=>x.id===e.data.project_id);
  if(!p){add('missing_project',e,'الموظف مرتبط بمشروع غير موجود');continue}
  if(p.company!==e.company&&!(Array.isArray(p.data._shared_companies)&&p.data._shared_companies.includes(e.company)))add('company_mismatch',e,'شركة الموظف غير مرتبطة بشركة المشروع');
  const manager=String(p.data.manager_email||'').trim().toLowerCase();
  if(!manager)add('unassigned_manager',e,'لا يوجد مدير معتمد للمشروع');
  else if(!e.data._direct_manager_manual&&String(e.data.manager_email||'').trim().toLowerCase()!==manager)add('manager_mismatch',e,'التعيين التلقائي للمدير المباشر لا يطابق مدير المشروع');
 }
 for(const p of projects){
  const manager=String(p.data.manager_email||'').trim().toLowerCase();
  if(!manager)continue;
  if(!directory.some((d:any)=>d.company===p.company&&String(d.data.email||'').trim().toLowerCase()===manager))add('missing_manager_directory',p,'مدير المشروع غير مسجل في دليل الشركة');
 }
 for(const r of requests){
  const employee=employees.find((x:any)=>x.id===r.data.employee_id&&x.company===r.company);
  if(!employee)add('missing_request_employee',r,'طلب مرتبط بموظف غير موجود أو مؤرشف');
 }
 for(const p of payrolls){
  if(!batches.some((b:any)=>b.id===p.data.batch_id&&b.company===p.company))add('missing_payroll_batch',p,'سطر راتب غير مرتبط بمسير شهري موجود');
 }
 return json({ok:true,generated_at:new Date().toISOString(),counts:{projects:projects.length,employees:employees.length,directory:directory.length,requests:requests.length,payroll:payrolls.length,batches:batches.length},issues,issue_count:issues.length,truncated:issues.length===500});
}
if(mod==='members'){if(u.role!=='admin')throw Error('403');return json({rows:(await db.prepare(`SELECT m.*, (SELECT e.data::jsonb->>'name' FROM records e WHERE e.id=m.employee_id AND e.module='employees' AND coalesce(e.data::jsonb->>'_deleted','false') NOT IN ('true','1') AND coalesce(e.data::jsonb->>'_archived','false') NOT IN ('true','1')) AS employee_name, EXISTS(SELECT 1 FROM auth.users a WHERE lower(a.email)=lower(m.email)) AS auth_ready, EXISTS(SELECT 1 FROM auth.users a WHERE lower(a.email)=lower(m.email) AND a.email_confirmed_at IS NOT NULL) AS auth_confirmed FROM members m ORDER BY m.email`).all()).results});}
const sourceRows=(await db.prepare('SELECT * FROM records ORDER BY updated_at DESC LIMIT 10000').all()).results.map(parse);const suspensionRows=sourceRows.filter(r=>r.module==='work_suspensions');const all=sourceRows.map(r=>r.module==='employees'?effectiveSuspensionEmployee(r,suspensionRows,saudiDate()):r);
 // Reconcile newly effective or lifted approved decisions on authenticated refresh.
 // Only the status derived from the existing approved decision may change; no financial record is altered here.
 for(let i=0;i<all.length;i++){
  const raw=sourceRows[i],next=all[i];
  if(raw.module!=='employees'||next===raw||(raw.status===next.status&&JSON.stringify(raw.data)===JSON.stringify(next.data)))continue;
  const stamp=new Date().toISOString(),marker=crypto.randomUUID();
  const result=await db.batch([db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?").bind(next.status,JSON.stringify(next.data),stamp,marker,raw.id,raw.revision),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),'system:suspension-status',raw.id,'suspension_employment_sync',stamp,JSON.stringify({previous_status:raw.status,status:next.status,suspension_id:next.data.suspension_status_id||raw.data.suspension_status_id}),raw.id,marker)]);
  if(result[0]?.meta?.changes)all[i]={...next,revision:raw.revision+1,updated_at:stamp,mutation:marker};
 }const assignedPayrollOnly=u.role==='hr'&&JSON.parse(u.permissions||'{}').assigned_payroll_only===true;const payrollScope=assignedPayrollScopeRequired(u)?managerPayrollScope(u,all):null;const handoffScope=isAuthorizedProjectManagerAccount(u,magdiProjectManagerName)?(payrollScope||managerPayrollScope(u,all)):null;const dashboardDecisions=all.filter((r:any)=>['work_suspensions','terminations'].includes(r.module));const dashboardDate=saudiDate();
 // One immutable manager directory per authenticated request. Preserve the same record order and assignment rules.
 const managerReviewDirectory=all.filter((r:any)=>r.module==='projects'||r.module==='project_managers');
 const assignmentCache=new WeakMap();
 const assignmentFor=(employee:any)=>{let assignment=assignmentCache.get(employee);if(!assignment){assignment=employeeManagerAssignment(employee,managerReviewDirectory);assignmentCache.set(employee,assignment);}return assignment;};
 const rows=all.filter((r:any)=>!r.data?._deleted&&(modules as any)[r.module]&&permittedRead(u,r.module)&&visible(u,r,all,false,payrollScope)).map((r:any)=>{
 if(r.module==='employees')r={...r,dashboard_active:isEmployeeAllocationEligible(r,dashboardDecisions,dashboardDate),...(assignedPayrollOnly?{assigned_payroll_visible:managerRegisterIncludes(u,r,assignmentFor(r)),can_edit_employee_profile:canEditAssignedEmployeeProfile(u,r,all)}:{})};
 if(r.module==='employees'&&['project_manager','projects_director'].includes(u.role)){
  const inRegister=managerRegisterIncludes(u,r,assignmentFor(r));
  if(!inRegister)throw Error('403'); // visibility must reject rather than return another employee's name or code
  const assigned=mayAssignEmployee(u,r,all);
  r={...r,in_manager_register:inRegister,can_assign_projects:assigned,can_edit_employee_profile:inRegister&&canEditAssignedEmployeeProfile(u,r,all)};
 }
 if(r.module==='employees'&&assignedEmployeeProfileActor(u)){
  const canEdit=canEditAssignedEmployeeProfile(u,r,all);
  const reason=canEdit?(r.data.manager_profile_pending_finance===true?'بانتظار استكمال البيانات المالية من شؤون الموظفين أو مدير النظام':employeeStatusLockReason(r,all,dashboardDate)):'';
  r={...r,can_edit_employee_profile:canEdit,can_edit_employee_status:canEdit&&permission(u,'employee_status','edit')&&!reason,employee_status_lock_reason:reason};
 }
 if(u.role==='project_manager'&&['payroll','payroll_batches','leave','advances','resignations'].includes(r.module)){
  r={...r,assigned_for_review:visible(u,r,all,true,payrollScope)};
  if(r.module==='payroll_batches')r={...r,data:{month:r.data.month,employee_count:payrollScope.count(r)}};
 }
 // Assignment metadata describes this account's own employees, regardless of its other role.
 if(r.module==='payroll'&&handoffScope)r={...r,assigned_for_review:handoffScope.includes(r)};
 if(assignedPayrollScopeRequired(u)&&r.module==='payroll_batches')return {...r,data:{month:r.data.month,employee_count:payrollScope.count(r)}};
 if(assignedPayrollOnly&&r.module==='payroll')return r;
 if(r.module==='payroll_batches'&&!permittedRead(u,'payroll'))return {id:r.id,module:r.module,company:r.company,status:r.status,updated_at:r.updated_at,data:{month:r.data?.month}};
if(!permission(u,'salary_data','view')){if(r.module==='employees'){const allowed=['name','code','_archived',...(assignedPayrollOnly&&r.assigned_payroll_visible?['basic','housing','transport','salary','bank_amount','cash_amount','payment_method']:[]),...(r.can_edit_employee_profile?[...managerProfileFields,'document_no','probation','probation_start','probation_end','contract_expiry_mode']:[]),...(r.can_assign_projects?['cost_allocations','delegated_manager_email']:[]),'job','department','project_id','manager','direct_manager_id','working_company','employment_status','nationality','gender','hire_date','contract_start','contract_expiry','iqama_expiry','health_insurance_expiry','sponsorship','sponsor_company'];return {...r,data:Object.fromEntries(Object.entries(r.data||{}).filter(([k])=>allowed.includes(k)))};}if(u.role==='hr'&&isRequestStageActor(u,'hr')&&['advances','repayments'].includes(r.module)&&permission(u,r.module,'view')){
 const allowed=r.module==='advances'?['employee_id','amount','date','installments','monthly_deduction','installment_amount','first_month','schedule_mode','notes','document_no','paid_at','remaining_installments','deferred_months']:['advance_id','amount','date','code','payroll_month','payroll_reference','method','notes','_opening_balance'];
 return {...r,data:Object.fromEntries(Object.entries(r.data||{}).filter(([k])=>allowed.includes(k)))};
} if(r.module==='leave_dues'&&permittedWrite(u,'leave_dues')){
 const fields=['leave_id','travel_amount','ticket_description','other_amount','other_description','deductions','deduction_reason','payment_note','notes','awaiting_leave_approval'];
 return {...r,data:Object.fromEntries(Object.entries(r.data||{}).filter(([key])=>fields.includes(key)))};
} if(['leave','resignations'].includes(r.module)&&permittedRead(u,r.module)){
 const fields=(modules as any)[r.module].fields.map((f:any)=>f.key);
 const allowed=new Set([...fields,'document_no','project_id','direct_manager','manager_approved_at','projects_approved_at','hr_approved_at','balance_deducted','annual_balance_pending','return_review','rejection_reason']);
 const safe=Object.fromEntries(Object.entries(r.data||{}).filter(([k])=>allowed.has(k)));
 if(safe.direct_manager&&typeof safe.direct_manager==='object'){const d:any=safe.direct_manager;safe.direct_manager={name:d.name,email:d.email};}
 return {...r,data:safe};
} if(!['projects','project_managers','company_profiles'].includes(r.module))return {...r,data:{}};}
if(!['project_manager','projects_director'].includes(u.role))return r;if(r.module==='employees')return {...r,data:{...(r.can_edit_employee_profile?Object.fromEntries(Object.entries(r.data||{}).filter(([key])=>managerProfileFields.includes(key)||['document_no','hire_date','contract_start','probation','probation_start','probation_end','contract_expiry_mode'].includes(key))):{}),name:r.data.name,code:r.data.code,job:r.data.job,project_id:r.data.project_id,cost_allocations:r.data.cost_allocations||[],delegated_manager_email:r.data.delegated_manager_email||'',manager:r.data.manager||'',employment_status:r.data.employment_status,employee_status:r.data.employee_status,_archived:r.data._archived,sponsorship:r.data.sponsorship,sponsor_company:r.data.sponsor_company,working_company:r.data.working_company,department:r.data.department,nationality:r.data.nationality,gender:r.data.gender,iqama_expiry:r.data.iqama_expiry,health_insurance_expiry:r.data.health_insurance_expiry,contract_expiry:r.data.contract_expiry}};if(r.data?.employee_snapshot){const {employee_snapshot,...safeData}=r.data;return {...r,data:safeData};}return r;});
const rawById=new Map(all.map((r:any)=>[r.id,r]));
 const mgrAccounts=(await db.prepare("SELECT email,employee_id FROM members WHERE is_active=true AND employee_id IS NOT NULL AND role IN ('project_manager','projects_director','admin','hr','finance')").all()).results;
 const canonicalManagerNames=new Map(mgrAccounts.map((m:any)=>{const employee:any=rawById.get(m.employee_id);return [String(m.email||'').trim().toLowerCase(),employee?.module==='employees'&&!employee.data?._deleted&&!employee.data?._archived?String(employee.data.name||''):'' ]}).filter((pair:any)=>pair[1]));
 const managerLabel=(email:any)=>canonicalManagerNames.get(String(email||'').trim().toLowerCase())||'';
 const visibleProjects=new Map(rows.filter((p:any)=>p.module==='projects'&&!p.data?._deleted&&!p.data?._archived).map((p:any)=>[p.id,p]));
 const labelFor=(id:any)=>String(visibleProjects.get(String(id||''))?.data?.name||'');
 const withProjectNames=(r:any)=>{
  const d=r.data||{};
  const projectName=labelFor(d.project_id),costName=labelFor(d.cost_project_id);
  const next={...d};
  if(r.module==='project_managers'&&d.email&&managerLabel(d.email))next.name=managerLabel(d.email);
  if(r.module==='projects'&&d.manager_email&&managerLabel(d.manager_email))next.manager_name=managerLabel(d.manager_email);
  if(r.module==='employees'&&Object.prototype.hasOwnProperty.call(d,'project_id')){const raw:any=rawById.get(r.id);const assignment=assignmentFor(raw);const name=managerLabel(assignment.email);if(name)next.manager=name;}
  if(d.direct_manager&&typeof d.direct_manager==='object'&&managerLabel(d.direct_manager.email))next.direct_manager={...d.direct_manager,name:managerLabel(d.direct_manager.email)};
  if(projectName&&!(r.module==='payroll'&&d.project_name)){if(r.module==='employees'&&d.project_name&&d.project_name!==projectName)next._project_name_review=d.project_name;next.project_name=projectName;if(r.module==='employees')next.project_number=String(visibleProjects.get(String(d.project_id))?.data?.project_number||'');}
  if(costName&&!(r.module==='payroll'&&d.cost_project_name))next.cost_project_name=costName;
  if(projectName&&d.project_manager&&typeof d.project_manager==='object')next.project_manager={...d.project_manager,project_name:projectName};
  if(projectName&&d.direct_manager&&typeof d.direct_manager==='object')next.direct_manager={...next.direct_manager,project_name:projectName};
  if(Array.isArray(d.cost_allocations))next.cost_allocations=d.cost_allocations.map((part:any)=>{const name=labelFor(part?.project_id);return name?{...part,project_name:name}:part});
  if(d.employee_snapshot&&typeof d.employee_snapshot==='object'){
   const name=labelFor(d.employee_snapshot.project_id||d.project_id);
   if(name)next.employee_snapshot={...d.employee_snapshot,project_name:name};
  }
  return {...r,data:next};
 };

 const managerDisplayCache=new WeakMap();
 const canReviewUnassigned=!assignedEmployeeScopeRequired(u)&&!['project_manager','employee'].includes(u.role)&&permittedRead(u,'employees')&&permittedRead(u,'payroll')&&permittedRead(u,'payroll_batches')&&permission(u,'salary_data','view');
 const payrollPaidIdsByMonth=new Map();
 const payrollAttendanceRows=all.filter((row:any)=>['leave','returns','work_suspensions','employees'].includes(row.module));
 const returnHoldIndex=payrollReturnHoldIndex(payrollAttendanceRows,dashboardDate);
 const currentRows=rows.map(withProjectNames).map((r:any)=>{
  const raw:any=rawById.get(r.id),d=raw?.data||{};
  const parent:any=rawById.get(d.leave_id||d.advance_id);
  const employee:any=raw?.module==='employees'?raw:rawById.get(d.employee_id||parent?.data?.employee_id);
  // Derive status only for employee records already authorized by the server.
  if(canReviewUnassigned&&r.module==='employees'&&r.in_manager_register!==false&&raw?.module==='employees'){
   const work=canonicalCompany(d.working_company)||canonicalCompany(raw.company);
   if(u.role==='admin'||scopeIncludes(u.companies,work,canonicalCompany))r={...r,current_manager_review_status:payrollManagerReviewStatus(raw,managerReviewDirectory)};
  }
  // Only enrich already-authorized requests; never return the private employee record or financial snapshot.
  if(['leave','advances','resignations','warnings','returns','terminations','leave_dues','settlements','work_suspensions','scheduled_deductions'].includes(r.module)&&r.data?.employee_id&&r.data.employee_id===d.employee_id){
   const snapshot=d.employee_snapshot;
   const historical=snapshot&&snapshot.employee_id===d.employee_id?snapshot.name:'';
   const current=employee?.module==='employees'&&employee.id===d.employee_id?employee.data?.name:'';
   const employeeName=[current,historical].find(v=>typeof v==='string'&&v.trim());
   if(employeeName)r={...r,data:{...r.data,employee_name:employeeName}};
  }
  if(r.module==='employees'&&raw?.module==='employees'&&!d._deleted&&!d._archived&&r.in_manager_register!==false)r={...r,payroll_return_hold:returnHoldIndex.get(raw.id)||null};
  // Only return salary amounts for individually assigned employees with an existing financial view grant.
  if(r.module==='employees'&&raw?.module==='employees'&&!d._deleted&&!d._archived&&r.in_manager_register!==false){
   const isManager=['project_manager','projects_director'].includes(u.role);
   const assigned=isManager&&managerRegisterIncludes(u,raw,assignmentFor(raw));
   const assignedHr=assignedPayrollOnly&&r.assigned_payroll_visible===true&&permittedRead(u,'payroll');
   if((isManager&&assigned&&permission(u,'salary_data','view'))||assignedHr){
    const summary=Object.fromEntries(['salary','basic','housing','transport','bank_amount','cash_amount'].filter(k=>d[k]!==null&&d[k]!==undefined&&d[k]!==''&&Number.isFinite(Number(d[k]))).map(k=>[k,Number(d[k])]));
    r={...r,employee_finance_summary:summary};
   }
  }
  const project:any=rawById.get(employee?.data?.project_id||d.project_id||parent?.data?.project_id);
  // Employee-related records follow the effective direct assignment, not project ownership.
  if(r.module==='employees'&&r.in_manager_register===false)return r;
  if(employee?.module==='employees'){
   if(r.module==='payroll'){const month=String(d.month||'');if(!payrollPaidIdsByMonth.has(month))payrollPaidIdsByMonth.set(month,new Set(approvedPaidLeaves(all,month).map(x=>x.data.employee_id)));r={...r,payroll_return_hold:payrollRowReturnHold(raw,rawById.get(d.batch_id),returnHoldIndex),payroll_employee_eligible:eligibleForPayroll({...employee,payroll_return_hold:returnHoldIndex.get(employee.id)||null},payrollPaidIdsByMonth.get(month),payrollAttendanceRows,month),payroll_suspension_due:suspensionPayrollInfo(employee,suspensionRows,month).due,payroll_status_review_pending:manualEmployeeStatusPayrollReview(employee,suspensionRows,month)};}
   const assignment=assignmentFor(employee);
   let name=managerDisplayCache.get(assignment);if(name===undefined){name=effectiveEmployeeManagerDisplay(assignment,managerReviewDirectory,managerLabel);managerDisplayCache.set(assignment,name);}
   const registerProjection=r.module==='employees'&&u.role!=='employee'&&(u.role==='admin'||scopeIncludes(u.companies,assignment.company,canonicalCompany))?{current_employee_manager_email:assignment.email,current_employee_manager_source:assignment.source}:{};
   const currentProject=visibleProjects.get(String(employee.data?.project_id||''));
   const siteProjection=currentProject?{current_employee_project_id:currentProject.id,current_employee_project_name:String(currentProject.data?.name||''),current_employee_project_code:String(currentProject.data?.code||currentProject.code||''),...(r.module==='payroll'?{payroll_project_stale:String(d.project_id||'')!==String(currentProject.id)}:{})}:{};
   const reviewProjection=directManagerReturnReview(raw)?{can_review_returned_request:!employee.data?._deleted&&!employee.data?._archived&&managerRegisterIncludes(u,employee,assignment)&&canReviewReturnedRequest(u,raw,assignment.email),returned_review_ready:Boolean(assignment.email)&&returnedReviewReady(raw,assignment.email)}:{};
   return {...r,current_employee_manager_name:name,current_project_manager_name:name,...registerProjection,...reviewProjection,...siteProjection};
  }
  if(!project||project.module!=='projects'||project.data?._deleted||project.data?._archived||!project.data?.manager_email)return r;
  const key=String(project.data.manager_email).trim().toLowerCase();
  const directory=managerReviewDirectory.find((m:any)=>m.module==='project_managers'&&!m.data?._deleted&&!m.data?._archived&&canonicalCompany(m.company)===canonicalCompany(project.company)&&String(m.data?.email||'').trim().toLowerCase()===key);
  return {...r,current_project_manager_name:managerLabel(project.data.manager_email)||directory?.data?.name||project.data.manager_name||''};
 });
 const hasDelegation=u.role!=='admin'&&u.userId&&Boolean(await db.prepare("SELECT 1 FROM gm_delegations WHERE deputy_id=?::uuid AND revoked_at IS NULL AND ends_on>=?::date LIMIT 1").bind(u.userId,saudiDate()).first());
const jobClassification=permittedRead(u,'employees')?await db.prepare("SELECT data,revision FROM records WHERE id='global-job-classification-v1' AND module='job_classification_settings'").first():null;
return json({jobClassification:jobClassification?{...JSON.parse(jobClassification.data),revision:jobClassification.revision}:{rules:[],revision:0},user:{employee_profile_restricted:assignedEmployeeProfileActor(u),can_create_manager_employee_profile:canCreateManagerEmployeeProfile(u),has_gm_delegation:!!hasDelegation,name:u.username||u.displayName,email:u.email,role:u.role,employee_id:u.employee_id,companies:u.companies,projects:u.projects,permissions:u.permissions},rows:currentRows,companies});}catch(e:any){return json({error:e.message==='401'?'يرجى تسجيل الدخول':e.message==='403'?'الحساب غير مخوّل':'تعذر قراءة البيانات'},['401','403'].includes(e.message)?Number(e.message):500);}}

async function pendingManagerUpdates(db:any,employees:any[],now:string,mutation:string){
 const byId=new Map(employees.map(e=>[e.record.id,e.data]));
 if(!byId.size)return [];
 const pending=(await db.prepare("SELECT id,module,status,data,revision FROM records WHERE module IN ('leave','advances','resignations') AND status IN ('draft','project_manager')").all()).results;
 const updates:any[]=[];
 for(const r of pending){
  const d=JSON.parse(r.data||'{}'),employee:any=byId.get(d.employee_id);
  if(!employee||d._deleted||d._archived)continue;
  const direct={...d.direct_manager,name:employee.manager||'',email:employee.manager_email||'',phone:employee.manager_phone||'',directory_id:employee.direct_manager_id||''};
  if(String(d.direct_manager?.email||'').toLowerCase()!==String(direct.email||'').toLowerCase())delete direct.admin_override;
  const next={...d,direct_manager:direct};
  if(d.employee_snapshot)next.employee_snapshot={...d.employee_snapshot,manager:employee.manager||'',manager_email:employee.manager_email||'',manager_phone:employee.manager_phone||'',direct_manager_id:employee.direct_manager_id||''};
  if(JSON.stringify(next)===JSON.stringify(d))continue;
  updates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status IN ('draft','project_manager')").bind(JSON.stringify(next),now,mutation,r.id,r.revision));
 }
 return updates;
}


// Register an employee as a manager without assigning any project or subordinate.
async function prepareManagerRegistration(db:any,employeeId:string,email:string,actor:string,now:string,mutation:string){
 const record=await db.prepare("SELECT id,company,data,revision FROM records WHERE id=? AND module='employees'").bind(employeeId).first<any>();
 if(!record)throw Error('سجل الموظف غير موجود');
 const d=JSON.parse(record.data||'{}');
 if(d._deleted||d._archived||!['active','نشط','على رأس العمل','علي راس العمل'].includes(String(d.employment_status||d.employee_status||'').trim()))throw Error('اختر موظفًا نشطًا');
 const company=canonicalCompany(d.working_company||record.company);
 if(!companies.includes(company))throw Error('شركة عمل الموظف غير معتمدة');
 const name=String(d.name||'').trim();
 if(name.length<3||name.length>160)throw Error('اسم الموظف غير مكتمل');
 const other=await db.prepare('SELECT email FROM members WHERE employee_id=? AND lower(email)<>?').bind(employeeId,email).first();
 if(other)throw Error('هذا الموظف لديه حساب آخر؛ اربطه بالحساب الحالي');
 const employeeAccount=String(d.project_manager_account||'').trim().toLowerCase();
 if(employeeAccount&&employeeAccount!==email)throw Error('الموظف مرتبط مسبقًا بحساب مدير مختلف');
 const contact=String(d.email||'').trim().toLowerCase();
 if(contact&&contact!==email&&await db.prepare('SELECT email FROM members WHERE lower(email)=?').bind(contact).first())throw Error('بريد الموظف مرتبط بحساب موجود؛ استخدم الحساب الحالي');
 const all=(await db.prepare("SELECT id,company,data,revision FROM records WHERE module='project_managers'").all()).results.map(parse).filter((r:any)=>!r.data?._deleted&&!r.data?._archived);
 const emailOf=(v:any)=>String(v||'').trim().toLowerCase();
 const sameCompany=all.filter((r:any)=>canonicalCompany(r.company)===company);
 const conflicts=all.filter((r:any)=>r.data?.employee_id===employeeId&&emailOf(r.data?.email)&&emailOf(r.data?.email)!==email);
 if(conflicts.length)throw Error('الموظف مسجل في دليل المدراء بحساب مختلف');
 const sameIdentity=sameCompany.filter((r:any)=>emailOf(r.data?.email)===email||r.data?.employee_id===employeeId);
 if(sameIdentity.length>1||sameIdentity.some((r:any)=>r.data?.employee_id&&r.data.employee_id!==employeeId))throw Error('يوجد سجل مدير متكرر أو مرتبط بموظف آخر؛ راجع الدليل');
 const profile=preferredManagerForName(name);
 const sameName=sameCompany.filter((r:any)=>normalizeManagerName(r.data?.name)===normalizeManagerName(name)||profile&&preferredManagerForName(r.data?.name)?.id===profile.id);
 if(sameName.some((r:any)=>emailOf(r.data?.email)&&emailOf(r.data?.email)!==email))throw Error('يوجد مدير مطابق للاسم بحساب آخر؛ راجع الحساب قبل إنشاء مدير جديد');
 const available=sameName.filter((r:any)=>!emailOf(r.data?.email)&&(!r.data?.employee_id||r.data.employee_id===employeeId));
 if(!sameIdentity.length&&available.length>1)throw Error('يوجد أكثر من سجل للاسم؛ راجع دليل المدراء');
 const directory=sameIdentity[0]||available[0];
 const managerName=name;
 const payload={...(directory?.data||{}),name:managerName,email,employee_id:employeeId,phone:String(d.phone||directory?.data?.phone||''),job:'مدير مشروع',department:String(d.department||directory?.data?.department||'إدارة المشاريع')};
 const commands:any[]=[];
 if(directory)commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='project_managers' AND revision=?").bind(JSON.stringify(payload),now,mutation,directory.id,directory.revision));
 else commands.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'project_managers',?,?,?,'draft',1,?,?,?,?)").bind(crypto.randomUUID(),company,null,JSON.stringify(payload),actor,now,now,mutation));
 commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?").bind(JSON.stringify({...d,is_project_manager:true,project_manager_account:email}),now,mutation,employeeId,record.revision));
 commands.push(db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),actor,employeeId,'project_manager_registered',now,JSON.stringify({email,company,project_assignment_unchanged:true})));
 return {commands,company,name:managerName};
}

export async function POST(req:Request){try{// Same-origin CSRF checks occur at the Next.js proxy before forwarding.
// Supabase edge routing rewrites req.url, so its origin is not the browser origin.
// JWT, active session, and module/role permission checks remain mandatory.
const u=operationalActor(await identity());const db=env.DB!;const raw=await req.text();if(raw.length>1000000)throw Error('الطلب كبير');const body=JSON.parse(raw);const now=new Date().toISOString();const mutation=crypto.randomUUID();
// Explicit action: payroll suspension never changes employment or salary amounts.
if(body.action==='set_employee_salary_hold'){
 if(!['admin','hr'].includes(u.role)||!permittedWrite(u,'employees')||!permission(u,'employee_status','edit'))throw Error('403');
 if(typeof body.held!=='boolean'||typeof body.id!=='string'||!Number.isInteger(body.revision))throw Error('بيانات إيقاف الراتب غير صالحة');
 return await db.transaction(async()=>{
  const directory=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
  const employee=directory.find(r=>r.module==='employees'&&r.id===body.id);
  if(!employee||employee.data._archived||employee.data._deleted||!visible(u,employee,directory))throw Error('403');
  if(employee.revision!==body.revision)throw Error('تغير سجل الموظف؛ أعد فتحه قبل التعديل');
  if((employee.data.salary_hold_active===true)===body.held)return json({ok:true,revision:employee.revision});
  const next={...employee.data,salary_hold_active:body.held,salary_hold_at:body.held?now:employee.data.salary_hold_at||null,salary_hold_changed_at:now,salary_hold_changed_by:u.email};
  const label=body.held?'إيقاف الراتب':'رفع إيقاف الراتب';
  const commands=[db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?").bind(JSON.stringify(next),now,mutation,employee.id,employee.revision)];
  // Invalidate existing unpaid review/finance stamps, never modify amounts or paid history.
  const payroll=(await db.prepare("SELECT * FROM records WHERE module IN ('payroll','payroll_batches')").all()).results.map(parse);
  const batches=new Map(payroll.filter(r=>r.module==='payroll_batches').map(r=>[r.id,r]));
  for(const row of payroll){
   const d=row.data,batch=batches.get(d.batch_id);
   if(row.module!=='payroll'||d.employee_id!==employee.id||row.status==='paid'||d.paid_at||d._deleted||d._archived||d.excluded||!batch||batch.status==='paid')continue;
   const changed={...d,split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null,
    manager_payroll_review_at:null,manager_payroll_review_by:null,manager_payroll_review_revision:null,
    projects_basket_approved_at:null,projects_basket_approved_by:null,projects_basket_revision:null,
    projects_preview_reviewed_at:null,projects_preview_reviewed_by:null,projects_preview_reviewed_revision:null,projects_preview_batch_revision:null,projects_preview_employee_revision:null,
    individual_finance_sent_at:null,individual_finance_sent_by:null,individual_finance_revision:null,individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,
    ...(d.manager_projects_sent_at?{manager_projects_sent_at:null,manager_projects_sent_by:null,manager_projects_sent_revision:null,manager_projects_returned_at:now,manager_projects_returned_by:u.email,manager_projects_return_note:label+'؛ يلزم المراجعة من جديد'}:{}),
    needs_review:true,review_reason:label+'؛ يلزم مراجعة الراتب قبل الإرسال'};
   commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND status<>'paid' AND EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND revision=? AND status=?)").bind(JSON.stringify(changed),now,mutation,row.id,row.revision,batch.id,batch.revision,batch.status));
  }
  commands.push(db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,employee.id,body.held?'employee_salary_hold':'employee_salary_hold_released',now,JSON.stringify({held:body.held,payroll_amounts_unchanged:true}),employee.id,mutation));
  const result=await db.batch(commands);
  if(result.some(r=>r?.meta?.changes!==1))throw Error('تغير سجل الموظف أو المسير؛ حدّث القائمة ثم أعد المحاولة');
  return json({ok:true,revision:employee.revision+1,held_at:next.salary_hold_at});
 });
}
if(body.action==='save_job_classification'){
 if(u.role!=='admin'||!permittedWrite(u,'employees'))throw Error('403');
 const rules=body.rules;
 if(!Array.isArray(rules)||rules.length>1000||rules.some(r=>!r||typeof r.title!=='string'||typeof r.category!=='string'||!r.title.trim()||!r.category.trim()||r.title.length>160||r.category.length>80))throw Error('راجع التصنيفات الوظيفية');
 const clean=rules.map(r=>({title:r.title.trim(),category:r.category.trim()}));
 if(new Set(clean.map(r=>r.title)).size!==clean.length||new Set(clean.map(r=>r.category)).size>40)throw Error('لا يجوز تكرار المسمى في أكثر من تصنيف');
 return await db.transaction(async()=>{
  const id='global-job-classification-v1';
  const old=await db.prepare("SELECT revision,data FROM records WHERE id=? AND module='job_classification_settings'").bind(id).first();
  if(Number(body.revision)!==Number(old?.revision||0))throw Error('تغيرت التصنيفات؛ حدّث الصفحة وأعد المحاولة');
  const data=JSON.stringify({rules:clean});
  const command=old?db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='job_classification_settings' AND revision=?").bind(data,now,mutation,id,old.revision):db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'job_classification_settings',?,?,?,'draft',1,?,?,?,?)").bind(id,companies[0],null,data,u.email,now,now,mutation);
  const result=await db.batch([command,db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),u.email,id,'job_classification_saved',now,JSON.stringify({count:clean.length}))]);
  if(result.some(r=>r?.meta?.changes!==1))throw Error('تعذر حفظ التصنيفات؛ حدّث الصفحة');
  return json({ok:true,revision:Number(old?.revision||0)+1});
 });
}
if(body.action==='merge_job_titles'){
 if(u.role!=='admin'||!permittedWrite(u,'employees'))throw Error('403');
 const source=Array.isArray(body.sources)?body.sources:[];
 const target=typeof body.target==='string'?body.target.normalize('NFKC').trim().replace(/\s+/g,' '):'';
 if(!source.length||source.length>100||source.some(x=>typeof x!=='string'||!x.trim()||x.length>160)||!target||target.length>160)throw Error('حدد المسميات والمسمى النهائي بصورة صحيحة');
 const sourceSet=new Set(source);
 return await db.transaction(async()=>{
  const all=(await db.prepare("SELECT id,module,company,data,revision FROM records WHERE module='employees'").all()).results.map(parse);
  const selected=all.filter(r=>!r.data?._deleted&&!r.data?._archived&&sourceSet.has(String(r.data?.job||r.data?.job_title||'')));
  if(!selected.length)throw Error('لم تعد المسميات موجودة؛ حدّث القائمة');
  if(selected.length!==Number(body.expected_count))throw Error('تغير عدد الموظفين؛ حدّث القائمة قبل الدمج');
  const revisions=body.revisions||{};
  if(selected.some(r=>Number(revisions[r.id])!==r.revision))throw Error('تغير سجل موظف؛ حدّث القائمة قبل الدمج');
  const changes=selected.filter(r=>r.data.job!==target||('job_title' in r.data&&r.data.job_title!==target));
  const statements=changes.map(r=>db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?").bind(JSON.stringify({...r.data,job:target,...('job_title' in r.data?{job_title:target}:{})}),now,mutation,r.id,r.revision));
  if(!statements.length)return json({ok:true,changed:0});
  statements.push(db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),u.email,changes[0].id,'employee_job_titles_merge',now,JSON.stringify({sources:source,target,employee_ids:changes.map(r=>r.id)})));
  const result=await db.batch(statements);
  if(result.some(r=>r?.meta?.changes!==1))throw Error('تغيرت السجلات أثناء الحفظ؛ حدّث القائمة');
  return json({ok:true,changed:changes.length});
 });
}
if(body.action==='create_manager_employee_profile'){
 if(!canCreateManagerEmployeeProfile(u))throw Error('403');
 const company=String(body.company||'').trim(),projectId=String(body.project_id||'').trim();
 if(!companies.includes(company)||!scopeIncludes(u.companies,company,canonicalCompany))throw Error('403');
 const values=body.profile,fields=managerProfileFields.filter(k=>k!=='employment_status').concat('hire_date');
 if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).some(k=>!fields.includes(k)))throw Error('يسمح بإدخال البيانات الإدارية فقط');
 const input:Record<string,string>={};
 for(const [key,value] of Object.entries(values)){
  if(typeof value!=='string'||value.length>4000)throw Error('راجع بيانات الموظف');
  input[key]=value.trim();
 }
 if(!input.name||!input.job||!input.identity||input.identity.length>40)throw Error('أكمل اسم الموظف والمسمى الوظيفي ورقم الهوية أو الإقامة');
 if(input.hire_date&&input.hire_date>saudiDate())throw Error('تاريخ التعيين لا يتجاوز اليوم');
 // Normalize only the allowlisted administrative fields, never persist the temporary salary placeholders.
 const validated=normalize('employees',{company,data:{...input,code:'AUTO',salary:'0',sponsorship:'unknown',working_company:company,employment_status:'needs_review'}});
 const records=(await db.prepare("SELECT id,module,company,status,data,revision FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
 const project=records.find(r=>r.module==='projects'&&r.id===projectId);
 if(!project||project.data._deleted||project.data._archived||!employeeProjectCompanyMatches(project.company,project.data._shared_companies,company,company)||!visible(u,project,records))throw Error('اختر مشروعًا من المشاريع المخصصة لك في الشركة');
 if(records.some(r=>r.module==='employees'&&r.company===company&&!r.data._archived&&String(r.data.identity||'').trim()===input.identity))throw Error('يوجد موظف بنفس الهوية لدى الشركة؛ افتح سجله بدل تكراره');
 const email=String(u.email||'').trim().toLowerCase();
 const directory=records.find(r=>r.module==='project_managers'&&r.company===company&&!r.data._deleted&&!r.data._archived&&String(r.data.email||'').trim().toLowerCase()===email);
 const linked=records.find(r=>r.module==='employees'&&r.id===u.employee_id);
 const employee={...Object.fromEntries(fields.filter(k=>Object.prototype.hasOwnProperty.call(input,k)).map(k=>[k,validated[k]])),code:'AUTO',working_company:company,project_id:project.id,project_name:String(project.data.name||''),project_number:String(project.data.project_number||''),manager:String(linked?.data.name||directory?.data.name||u.username||u.displayName||email),manager_email:email,manager_phone:String(directory?.data.phone||''),direct_manager_id:directory?.id||'',supervisor_account:email,_direct_manager_manual:true,employment_status:'needs_review',sponsorship:'unknown',manager_profile_pending_finance:true,leave_balance_mode:'auto',contract_expiry_mode:'auto',opening_leave:0,opening_leave_confirmed:'no',contract_expiry:validated.contract_expiry||''};
 const id=crypto.randomUUID();
 const serial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
 if(!/^\d{4,12}$/.test(String(serial||'')))throw Error('تعذر توليد رقم النموذج');
 employee.document_no='EMP-'+saudiDate().slice(0,4)+'-'+String(serial).padStart(6,'0');
 const insertSql=[
  "INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation)",
  "SELECT ?, 'employees', ?, next_code.code,",
  "replace(?::text, '\"code\":\"AUTO\"', '\"code\":\"' || next_code.code || '\"')::jsonb::text,",
  "'draft',1,?,?,?,? FROM (SELECT (COALESCE(MAX(CASE WHEN code ~ '^[0-9]{1,12}
 if(!assignedEmployeeProfileActor(u)||!permission(u,'manager_employee_profile','edit'))throw Error('403');
 const records=(await db.prepare("SELECT id,module,company,status,data,revision FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
 const employee=records.find((r:any)=>r.module==='employees'&&r.id===body.id);
 if(!canEditAssignedEmployeeProfile(u,employee,records))throw Error('403');
 if(employee.revision!==body.revision)throw Error('تغير سجل الموظف؛ أعد فتحه قبل التعديل');
 const values=body.changes,fields=managerProfileFields;
 if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).some(k=>!fields.includes(k)))throw Error('حقول تعديل الموظف غير صالحة');
 const patch:Record<string,string>={};
 for(const [key,value] of Object.entries(values)){
  if(typeof value!=='string'||value.length>4000||key==='name'&&!value.trim())throw Error('راجع بيانات الموظف');
  if(key==='name'&&!permission(u,'employee_name','edit'))throw Error('403');
   if(['iqama_expiry','health_insurance_expiry'].includes(key)&&value.trim()&&!/^\d{4}-\d{2}-\d{2}$/.test(value.trim()))throw Error('تاريخ غير صالح');
  if(value.trim()!==String(employee.data[key]||''))patch[key]=value.trim();
 }
 if(!Object.keys(patch).length)return json({ok:true});
 const changingStatus=Object.prototype.hasOwnProperty.call(patch,'employment_status');
 let nextStatus=employee.status,statusAudit=null;
 if(changingStatus){
  if(employee.data.manager_profile_pending_finance===true)throw Error('حالة الموظف بانتظار استكمال البيانات المالية');
  if(!permission(u,'employee_status','edit'))throw Error('403');
  const lifecycle=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations','leave','returns') AND data::jsonb->>'employee_id'=?").bind(employee.id).all()).results.map(parse);
  const changed=managerEmployeeStatusPatch(employee,patch.employment_status,lifecycle,saudiDate(),u.email,now);
  Object.assign(patch,changed);statusAudit=changed.manager_employment_status_change;
  nextStatus=changed.employment_status==='inactive'?'inactive':changed.employment_status==='active'?'active':'draft';
 }
 const assignment=employeeManagerAssignment(employee,records);
 const project=assignment.project;
 const statements=[db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=?"+(changingStatus?",status=?":"")+" WHERE id=? AND module='employees' AND revision=?"+(project?" AND EXISTS(SELECT 1 FROM records p WHERE p.id=? AND p.module='projects' AND p.revision=?)":"")).bind(JSON.stringify({...employee.data,...patch}),now,mutation,...(changingStatus?[nextStatus]:[]),employee.id,employee.revision,...(project?[project.id,project.revision]:[])),db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,employee.id,'manager_employee_profile_update',now,JSON.stringify({fields:Object.keys(patch),...(statusAudit?{status_change:statusAudit,payroll_amounts_unchanged:true}:{})}),employee.id,mutation)];
 const result=await db.batch(statements);
 if(!result[0]?.meta?.changes)throw Error('تغير سجل الموظف أو تخصيصه؛ أعد فتحه قبل التعديل');
 return json({ok:true});
}
if(body.action==='save_manager_assignment'){
 await saveManagerAssignment(db,u,body,now,mutation);
 return json({ok:true});
}
if(body.action==='monthly_inputs_list'||body.action==='monthly_inputs_save'){
 const perms=typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{};
 const fields=[["overtime_hours","monthly_overtime:edit","الساعات الإضافية",300],["absence_days","monthly_absence:edit","أيام الغياب",31],["bonus","monthly_bonus:edit","المكافآت",1000000],["extra_allowance","monthly_allowance:edit","الاستحقاقات الإضافية",1000000],["deductions","monthly_deductions:edit","الخصومات الشهرية",1000000]];
 const enabled=fields.filter(f=>u.role==='admin'||perms[f[1]]===true);
 if((!enabled.length&&!(body.action==='monthly_inputs_list'&&u.role==='administrative_assistant'&&perms['monthly_submit:approve']===true))||!permittedRead(u,'employees')||!permittedRead(u,'payroll_batches'))throw Error('403');
 const all=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers','payroll','payroll_batches','leave','returns')").all()).results.map(parse);
 const requestedMonth=String(body.month||saudiDate().slice(0,7));if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth))throw Error('شهر غير صالح');
 const payrollScope=assignedPayrollScopeRequired(u)?managerPayrollScope(u,all):null;
 const handoffScope=isAuthorizedProjectManagerAccount(u,magdiProjectManagerName)?(payrollScope||managerPayrollScope(u,all)):null;
 const handoffLocked=row=>managerPayrollHandoffLocked({...row,assigned_for_review:handoffScope?.includes(row)===true},u,permission);
 const batches=new Map(all.filter(r=>r.module==='payroll_batches'&&!r.data?._deleted&&r.data?.month===requestedMonth&&visible(u,r,all,false,payrollScope)).map(r=>[r.id,r]));
 const returnHolds=payrollReturnHoldIndex(all,saudiDate());
 const rows=all.filter(r=>r.module==='payroll'&&!r.data?.excluded&&!r.data?._deleted&&batches.has(r.data.batch_id)&&!payrollRowReturnHold(r,batches.get(r.data.batch_id),returnHolds)&&visible(u,r,all,true,payrollScope)).filter(r=>{
 const emp=all.find(e=>e.module==='employees'&&e.id===r.data.employee_id);
 return !!emp&&!emp.data?._deleted&&!emp.data?._archived&&visible(u,emp,all);
 });
 const reviewableRows=rows.filter(r=>!payrollReviewClosed(r,batches.get(r.data.batch_id)));
 if(body.action==='monthly_inputs_list')return json({batches:[...batches.values()].map(b=>{const scoped=reviewableRows.filter(r=>r.data.batch_id===b.id);const allIncluded=all.filter(r=>r.module==='payroll'&&r.data?.batch_id===b.id&&!r.data?.excluded&&!r.data?._deleted);return {id:b.id,code:b.code||b.id,revision:b.revision,company:b.company,month:b.data.month,status:b.status,reviewed:scoped.filter(r=>r.data.split_confirmed).length,total:scoped.length,can_submit:u.role==='administrative_assistant'&&perms['monthly_submit:approve']===true&&b.status==='draft'&&scoped.length>0&&scoped.length===allIncluded.length&&scoped.every(r=>r.data.split_confirmed)}}),fields:enabled.map(f=>({key:f[0],label:f[2],max:f[0]==='absence_days'?payrollMonthDays(requestedMonth):f[3]})),rows:reviewableRows.map(r=>({id:r.id,batch_id:r.data.batch_id,revision:r.revision,company:r.company,month:batches.get(r.data.batch_id).data.month,editable:['draft','manager_review'].includes(batches.get(r.data.batch_id).status)&&!handoffLocked(r),reviewed:!!r.data.split_confirmed,name:all.find(e=>e.module==='employees'&&e.id===r.data.employee_id)?.data?.name||r.data.employee_name||'',data:Object.fromEntries(enabled.map(f=>[f[0],Number(r.data[f[0]]||0)]))}))});
 const row=rows.find(r=>r.id===body.id);
 if(!row||row.revision!==body.revision)throw Error('السجل غير متاح أو تغير؛ حدّث البيانات');
 if(payrollReviewClosed(row,batches.get(row.data.batch_id)))throw Error('الراتب محال للمالية أو مغلق؛ أعده للمراجعة قبل التعديل');
 if(handoffLocked(row))throw Error('تم إرسال راتب الموظف لإدارة المشاريع؛ لا يمكن تعديله أو مراجعته');
 const input=body.data||{};
 if(!Object.keys(input).length||Object.keys(input).some(k=>!enabled.some(f=>f[0]===k)))throw Error('403');
 const patch:any={};for(const f of enabled){if(!Object.prototype.hasOwnProperty.call(input,f[0]))continue;const n=Number(input[f[0]]);if(!Number.isFinite(n)||n<0||n>(f[0]==='absence_days'?payrollMonthDays(requestedMonth):f[3]))throw Error('قيمة غير صالحة');patch[f[0]]=Math.round(n*100)/100;}
 const d={...row.data,...patch,split_confirmed:false,needs_review:true,reviewed_by:null,reviewed_at:null,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,monthly_inputs_pending:true,monthly_inputs_updated_at:now};
 const master=all.find(e=>e.module==='employees'&&e.id===row.data.employee_id);
 const primary=master&&all.find(p=>p.module==='projects'&&p.id===master.data.project_id);
 const result=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.status IN ('draft','manager_review')) AND (?<>'project_manager' OR (EXISTS(SELECT 1 FROM records e WHERE e.module='employees' AND e.id=? AND e.revision=?) AND (?='' OR EXISTS(SELECT 1 FROM records p WHERE p.module='projects' AND p.id=? AND p.revision=?))))").bind(JSON.stringify(d),now,mutation,row.id,row.revision,row.data.batch_id,u.role,master?.id||'',master?.revision??-1,primary?.id||'',primary?.id||'',primary?.revision??-1),db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,row.id,'monthly_inputs_draft',now,JSON.stringify({fields:Object.keys(patch)}),row.id,mutation)]);
 if(!result[0]?.meta?.changes)throw Error('تغير المسير؛ حدّث البيانات');
 return json({ok:true,pending_review:true});
}

if(!permission(u,'project_changes','edit')&&['assign_project_manager','assign_manager_employees','onboard_project_manager','delete_project','delete_project_manager'].includes(body.action))throw Error('403');
if(!permission(u,'cost_changes','edit')&&['assign_project_manager','assign_manager_employees','onboard_project_manager','set_employee_direct_manager','hire_from_appointment'].includes(body.action))throw Error('403');
if(body.action==='set_company_logo'){
 if(u.role!=='admin')throw Error('403');
 const recordId=String(body.record_id||'');
 const fileId=String(body.file_id||'');
 const record=await db.prepare("SELECT id,module,company,data,revision FROM records WHERE id=?").bind(recordId).first<any>();
 if(!record||record.module!=='company_profiles')throw Error('هوية الشركة غير موجودة');
 if(record.revision!==Number(body.revision))throw Error('تغير سجل هوية الشركة؛ أعد فتحه');
 const file=await db.prepare('SELECT id,record_id,mime,size FROM files WHERE id=?').bind(fileId).first<any>();
 if(!file||file.record_id!==recordId||!['image/png','image/jpeg','image/webp'].includes(file.mime)||file.size>1024*1024)throw Error('شعار غير صالح، ارفع PNG أو JPG أو WebP بحجم لا يزيد على 1 ميجابايت');
 const details={...JSON.parse(record.data),logo_file_id:fileId};
 const result=await db.batch([
  db.prepare('UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?').bind(JSON.stringify(details),now,mutation,recordId,record.revision),
  db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,recordId,'company_logo_updated',now,JSON.stringify({company:record.company,file_id:fileId}))
 ]);
 if(!result[0].meta.changes)throw Error('تغير السجل؛ أعد المحاولة');
 return json({ok:true});
}
if(body.action==='generate_temporary_password'){
 if(u.role!=='admin')throw Error('403');
 const email=String(body.email||'').trim().toLowerCase();
 const member=await db.prepare('SELECT email,username,role FROM members WHERE email=?').bind(email).first();
 if(!member||!member.username)throw Error('احفظ اسم المستخدم في سجل الصلاحيات أولاً');
 if(member.role==='admin'||email===u.email.toLowerCase())throw Error('لا يمكن توليد كلمة مرور حساب المدير من إدارة المستخدمين');
 const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!service)throw Error('تعذر توليد كلمة المرور: مفتاح إدارة المصادقة غير مهيأ على الخادم');
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*';
 const values=new Uint8Array(24);crypto.getRandomValues(values);
 const password=Array.from(values,x=>alphabet[x%alphabet.length]).join('');
 const base=Deno.env.get('SUPABASE_URL')!;
 const headers={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'};
 const existing=await db.prepare('SELECT id FROM auth.users WHERE lower(email)=? LIMIT 1').bind(email).first();
 const url=base+'/auth/v1/admin/users'+(existing?'/'+encodeURIComponent(existing.id):'');
 const response=await fetch(url,{method:existing?'PUT':'POST',headers,body:JSON.stringify({email,password,...(!existing?{email_confirm:true}:{})}),cache:'no-store'});
 if(!response.ok)throw Error('فشل توليد كلمة المرور في خدمة المصادقة. راجع إعدادات مدير الحسابات');
 await db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,email,'temporary_password',now,JSON.stringify({generated:true})).run();
 return json({ok:true,username:member.username,password});
}
if(body.action==='send_password_link'){
 if(u.role!=='admin')throw Error('403');
 const email=String(body.email||'').trim().toLowerCase();
 const target=await db.prepare('SELECT email,username FROM members WHERE email=?').bind(email).first();
 if(!target)throw Error('المستخدم غير موجود');
 if(!target.username)throw Error('يرجى إدخال وحفظ اسم المستخدم أولاً');
 const base=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!;
 const account=await db.prepare('SELECT id FROM auth.users WHERE lower(email)=? LIMIT 1').bind(email).first();
 let response;
 if(account){
   response=await fetch(base+'/auth/v1/recover',{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({email}),cache:'no-store'});
 }else{
   const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
   if(!service)throw Error('خدمة دعوات الحسابات غير مهيأة؛ راجع إعدادات المصادقة');
   response=await fetch(base+'/auth/v1/invite?redirect_to='+encodeURIComponent('https://maskan-hr-cloud.vercel.app/reset'),{
     method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
     body:JSON.stringify({email}),cache:'no-store'
   });
 }
 if(!response.ok)throw Error(account?'تعذر إرسال رابط إعادة تعيين كلمة المرور':'تعذر إرسال دعوة إنشاء كلمة المرور؛ تحقق من إعدادات المصادقة والبريد');
 await db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,email,'password_link',now,JSON.stringify({method:account?'recovery_email':'invite_email'})).run();
 return json({ok:true,method:account?'recovery':'invitation'});
}
if(body.action==='update_member'){
 if(u.role!=='admin')throw Error('403');
 const oldEmail=String(body.original_email||'').trim().toLowerCase();
 const email=oldEmail;
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('البريد الإلكتروني غير صالح');const contactEmail=String(body.contact_email||'').trim().toLowerCase();
 if(contactEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))throw Error('بريد التواصل غير صالح');
 const row=await db.prepare('SELECT * FROM members WHERE email=?').bind(oldEmail).first();
 if(!row)throw Error('المستخدم المراد تعديله غير موجود');
 await validateLinkedEmployee(db,body.employee_id,oldEmail);
 if(row.employee_id&&['admin','project_manager','projects_director'].includes(row.role)&&!body.employee_id)throw Error('اختر سجل المدير المرتبط بدل إلغاء الربط');
 if(row.role==='admin'||oldEmail===u.email.toLowerCase()){
 if(row.role!=='admin'||oldEmail!==u.email.toLowerCase()||email!==oldEmail||body.role!=='admin'||body.companies!=='*'||body.projects!=='*')throw Error('حساب المدير محمي: لا يمكن تغيير بريده أو دوره أو نطاق صلاحياته من هذه النافذة');
 const currentPermissions=typeof row.permissions==='string'?JSON.parse(row.permissions||'{}'):row.permissions||{};
 if(JSON.stringify(body.permissions||{})!==JSON.stringify(currentPermissions))throw Error('لا يمكن تعديل صلاحيات المدير الأساسية');
 const adminUsername=String(body.username||'').trim().replace(/\s+/g,' ').toLowerCase();
 if(adminUsername&&(!/^[\p{L}][\p{L}\p{N} ._-]{2,63}$/u.test(adminUsername)||adminUsername.includes('  ')))throw Error('اسم المستخدم غير صالح');
 await db.batch([
  db.prepare('UPDATE members SET username=?,employee_id=? WHERE email=? AND role=\'admin\'').bind(adminUsername||null,body.employee_id||null,oldEmail),
  db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,oldEmail,'member',now,JSON.stringify({admin_profile:true,username_changed:adminUsername!==row.username}))
 ]);
 return json({ok:true,admin_profile:true});
}
 const username=String(body.username||'').trim().replace(/\s+/g,' ').toLowerCase();
 if(username&&(!/^[\p{L}][\p{L}\p{N} ._-]{2,63}$/u.test(username)||username.includes('  ')))throw Error('اسم المستخدم من 3 إلى 64 حرفًا، ويمكن استخدام الاسم العربي أو الإنجليزي مع المسافات');
 if(!['hr','administrative_assistant','finance','procurement','administrative_manager','project_manager','projects_director','employee'].includes(body.role))throw Error('الدور غير صالح');
 // Department request delegation is server-managed and may already exist on this account.
 const existingGrants=typeof row.permissions==='string'?JSON.parse(row.permissions||'{}'):row.permissions||{};
 if(body.permissions&&(typeof body.permissions!=='object'||Array.isArray(body.permissions)))throw Error('صلاحيات غير صالحة');
 const editableGrants={...(body.permissions||{})};
 // Preserve an existing individual-only director restriction on unrelated account edits.
 if(existingGrants['assigned_employee_only:view']===true&&!Object.hasOwn(editableGrants,'assigned_employee_only:view'))editableGrants['assigned_employee_only:view']=true;
 if(Object.hasOwn(editableGrants,'department_request_submission')&&editableGrants.department_request_submission!==existingGrants.department_request_submission)throw Error('لا يمكن تغيير تفويض القسم من صلاحيات التقييم.');
 delete editableGrants.department_request_submission;
 if(Object.entries(editableGrants).some(([k,v])=>typeof v!=='boolean'||!/^([a-z_]+):(view|create|edit|delete|approve|print|export)$/.test(k)))throw Error('صلاحيات غير صالحة');
 if(body.role==='project_manager'&&existingGrants.department_request_submission)editableGrants.department_request_submission=existingGrants.department_request_submission;
 body.permissions=editableGrants;
 if(body.companies!=='*'&&(!Array.isArray(body.companies)||body.companies.some(c=>!companies.includes(c))))throw Error('نطاق الشركات غير صالح');
 if(body.projects!=='*'&&(!Array.isArray(body.projects)||body.projects.some(id=>typeof id!=='string')))throw Error('نطاق المشاريع غير صالح');
 if(body.role==='project_manager'&&body.projects!=='*'){
 if(!Array.isArray(body.projects)||!body.projects.length)throw Error('حدد مشروعًا واحدًا على الأقل لمدير المشروع');
 if(new Set(body.projects).size!==body.projects.length)throw Error('لا يجوز تكرار نفس المشروع ضمن صلاحيات مدير المشروع');
 const projectRows=(await db.prepare("SELECT id,company,data FROM records WHERE module='projects'").all()).results;
 const allowedCompanies=body.companies==='*'||body.companies===undefined?null:body.companies;
 if(body.projects.some((id:string)=>!projectRows.some((r:any)=>{
  if(r.id!==id)return false;
  const d=JSON.parse(r.data||'{}');
  const shared=Array.isArray(d._shared_companies)?d._shared_companies:[];
  const allowed=!allowedCompanies||allowedCompanies.includes(r.company)||allowedCompanies.some((c:string)=>shared.includes(c));
  return allowed&&String(d.manager_email||'').trim().toLowerCase()===email;
 })))throw Error('يمكن منح المدير صلاحية المشاريع المعيّن مديرًا لها فقط، وضمن شركاته المسموحة');
}

 if(email!==oldEmail&&await db.prepare('SELECT email FROM members WHERE email=?').bind(email).first())throw Error('البريد الجديد مسجل لمستخدم آخر');
 const oldAuth=await db.prepare('SELECT id FROM auth.users WHERE lower(email)=? LIMIT 1').bind(oldEmail).first();
 if(email!==oldEmail&&await db.prepare('SELECT id FROM auth.users WHERE lower(email)=? LIMIT 1').bind(email).first())throw Error('البريد الجديد مستخدم بالفعل في نظام الدخول');
 const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 let authChanged=false;
 if(email!==oldEmail&&oldAuth){
   if(!service)throw Error('خدمة تعديل بريد الحساب غير مهيأة');
   const changed=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/admin/users/'+encodeURIComponent(oldAuth.id),{
     method:'PUT',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
     body:JSON.stringify({email,email_confirm:true}),cache:'no-store'
   });
   if(!changed.ok)throw Error('تعذر تحديث بريد حساب الدخول؛ لم يتم تعديل صلاحيات المستخدم');
   authChanged=true;
 }
 try{
  await db.batch([
   db.prepare('UPDATE members SET email=?,role=?,employee_id=?,companies=?,projects=?,permissions=?,username=?,contact_email=? WHERE email=?').bind(
    email,body.role,body.employee_id||null,
    body.companies==='*'?'*':JSON.stringify(body.companies),
    body.projects==='*'?'*':JSON.stringify(body.projects),
    JSON.stringify(body.permissions||{}),username||null,contactEmail||null,oldEmail),
   db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,oldEmail,'member',now,JSON.stringify({new_email:email,role:body.role,updated:true}))
  ]);
 }catch(error){
  if(authChanged)await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/admin/users/'+encodeURIComponent(oldAuth.id),{
    method:'PUT',headers:{apikey:service!,Authorization:'Bearer '+service,'Content-Type':'application/json'},
    body:JSON.stringify({email:oldEmail,email_confirm:true}),cache:'no-store'
  }).catch(()=>{});
  throw error;
 }
 return json({ok:true,requires_relogin:email!==oldEmail});
}

if(body.action==='rename_project_manager'){
 if(u.role!=='admin'||!permission(u,'project_changes','edit'))throw Error('403');
 return await db.transaction(async()=>{
  const name=String(body.name||'').trim().replace(/\s+/g,' ');
  if(name.length<3||name.length>160)throw Error('أدخل الاسم الصحيح للمدير');
  const records=(await db.prepare("SELECT id,module,company,data,revision FROM records WHERE module IN ('project_managers','projects','employees')").all()).results.map(parse);
  const selected=records.find((r:any)=>r.module==='project_managers'&&r.id===body.id&&!r.data?._deleted&&!r.data?._archived);
  if(!selected||selected.revision!==body.revision)throw Error('تغير سجل المدير؛ حدّث الصفحة');
  const key=(value:any)=>String(value||'').trim().toLowerCase();
  const email=key(selected.data.email);
  const account=await db.prepare('SELECT email,role,is_active,employee_id FROM members WHERE lower(email)=?').bind(email).first<any>();
  if(account?.employee_id){const staff=records.find((r:any)=>r.module==='employees'&&r.id===account.employee_id&&!r.data?._deleted&&!r.data?._archived);if(staff&&name!==String(staff.data.name||'').trim())throw Error('اسم المدير مرتبط بسجل الموظف؛ عدّل الاسم من قائمة الموظفين أولًا');}
  if(!email||!isAuthorizedProjectManagerAccount(account,selected.data.name)||isMagdiGeneralManagerAccount(account))throw Error('هذا الحساب الإداري محمي أو غير نشط');
  const directories=records.filter((r:any)=>r.module==='project_managers'&&!r.data._deleted&&!r.data._archived&&key(r.data.email)===email);
  const directoryIds=new Set(directories.map((r:any)=>r.id));
  const projects=records.filter((r:any)=>r.module==='projects'&&!r.data._deleted&&!r.data._archived&&key(r.data.manager_email)===email);
  const employees=records.filter((r:any)=>r.module==='employees'&&!r.data._deleted&&!r.data._archived&&(key(r.data.manager_email||r.data.supervisor_account)===email||(!key(r.data.manager_email||r.data.supervisor_account)&&directoryIds.has(r.data.direct_manager_id))));
  const changes:any[]=[...directories.map((record:any)=>({record,data:{...record.data,name}})),...projects.map((record:any)=>({record,data:{...record.data,manager_name:name}})),...employees.map((record:any)=>({record,data:{...record.data,manager:name}}))];
  const linked=changes.filter(c=>c.record.module==='employees'&&key(c.data.manager_email||c.data.supervisor_account)===email&&!c.data.delegated_manager_email);
  const statements=changes.filter(c=>JSON.stringify(c.data)!==JSON.stringify(c.record.data)).map(c=>db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?").bind(JSON.stringify(c.data),now,mutation,c.record.id,c.record.revision));
  statements.push(...await pendingManagerUpdates(db,linked,now,mutation));
  statements.push(db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,selected.id,'project_manager_rename',now,JSON.stringify({email,from:selected.data.name,to:name,projects:projects.length,employees:employees.length})));
  const results=await db.batch(statements);
  if(results.some((r:any)=>r?.meta?.changes!==1))throw Error('تغير أحد السجلات أثناء المزامنة؛ أعد المحاولة');
  return json({ok:true,projects:projects.length,employees:employees.length});
 });
}

if(body.action==='assign_project_manager'){
 if(u.role!=='admin')throw Error('403');
 return await db.transaction(async()=>{
 const projectId=String(body.project_id||'').trim();
 const email=String(body.manager_email||'').trim().toLowerCase();
 if(!projectId||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('حدد المشروع ومديرًا مسجلًا بصلاحيات صحيحة');
 const project=await db.prepare("SELECT id,company,data,revision FROM records WHERE id=? AND module='projects'").bind(projectId).first<any>();
 if(!project)throw Error('المشروع غير موجود');
 if(project.revision!==Number(body.revision))throw Error('تغير المشروع بواسطة مستخدم آخر؛ حدّث السجل قبل إعادة التعيين');
 const manager=await db.prepare('SELECT email,role,is_active,companies,projects,employee_id FROM members WHERE lower(email)=?').bind(email).first<any>();
 if(!isAuthorizedProjectManagerAccount(manager,magdiProjectManagerName))throw Error('يجب اختيار حساب مدير مشروع نشط');
 if(manager.companies!=='*'){
  let companyScope:any=[];try{companyScope=JSON.parse(manager.companies||'[]')}catch{}
  if(!Array.isArray(companyScope)||!companyScope.includes(project.company))throw Error('المدير غير مخوّل لشركة المشروع');
 }
 const directoryRow=(await db.prepare("SELECT id,data FROM records WHERE module='project_managers' AND company=?").bind(project.company).all()).results.find((r:any)=>{const d=JSON.parse(r.data||'{}');return !d._deleted&&!d._archived&&String(d.email||'').trim().toLowerCase()===email;});
 const adminMagdi=isMagdiGeneralManagerAccount(manager);
 if(!directoryRow&&!adminMagdi)throw Error('أضف المدير إلى دليل مدراء المشاريع لهذه الشركة أولًا');
 const directory=directoryRow?JSON.parse(directoryRow.data):{name:magdiProjectManagerName,phone:''};
 if(adminMagdi&&preferredManagerForName(directory.name)?.id!=='magdi')throw Error('حساب المدير العام مرتبط حصريًا بم. مجدي محجوب');
 const managerName=await linkedManagerName(db,manager,adminMagdi?magdiProjectManagerName:String(directory.name||''));
 const prior=JSON.parse(project.data||'{}');
 const previousManager=String(prior.manager_email||'').trim().toLowerCase();
 if(previousManager===email&&(!adminMagdi||(preferredManagerForName(prior.manager_name)?.id==='magdi'&&directoryRow)))return json({ok:true,unchanged:true});
 const updated={...prior,manager_email:email,manager_name:managerName,manager_phone:String(directory.phone||'')};
 let scope:any=[];
 if(manager.projects!=='*'){try{scope=JSON.parse(manager.projects||'[]')}catch{};if(!Array.isArray(scope))scope=[];}
 const statements:any[]=[
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='projects' AND revision=?")
    .bind(JSON.stringify(updated),now,mutation,projectId,project.revision)
 ];
 const newDirectoryId=directoryRow?.id||crypto.randomUUID();
 if(adminMagdi&&!directoryRow)statements.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'project_managers',?,?,?,'draft',1,?,?,?,?)")
  .bind(newDirectoryId,project.company,null,JSON.stringify({name:managerName,email,phone:'',job:'مدير مشاريع',department:'إدارة المشاريع'}),u.email,now,now,mutation));
 if(!adminMagdi&&manager.projects!=='*'&&!scope.includes(projectId)){
  statements.push(db.prepare("UPDATE members SET projects=? WHERE lower(email)=? AND role='project_manager' AND is_active=true").bind(JSON.stringify([...new Set([...scope,projectId])]),email));
 }
 if(previousManager&&previousManager!==email){
  const priorMember=await db.prepare("SELECT projects FROM members WHERE lower(email)=? AND role='project_manager'").bind(previousManager).first<any>();
  if(priorMember&&priorMember.projects!=='*'){
   let oldScope:any=[];try{oldScope=JSON.parse(priorMember.projects||'[]')}catch{}
   if(Array.isArray(oldScope)&&oldScope.includes(projectId))statements.push(db.prepare("UPDATE members SET projects=? WHERE lower(email)=? AND role='project_manager'").bind(JSON.stringify(oldScope.filter((id:string)=>id!==projectId)),previousManager));
  }
 }
 const allocationDecisions=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations')").all()).results.map(parse);
 const affected=(await db.prepare("SELECT id,company,data,revision,status FROM records WHERE module='employees'").all()).results.filter((r:any)=>{
  const d=JSON.parse(r.data||'{}');
  return isEmployeeAllocationEligible({...r,module:'employees',data:d},allocationDecisions)&&employeeProjectCompanyMatches(project.company,prior._shared_companies,r.company,d.working_company)&&String(d.project_id||'')===projectId;
 });
 if(affected.length>1500)throw Error('عدد الموظفين في المشروع كبير؛ راجع إدارة المشاريع قبل إعادة التعيين');
 const syncedStaff:any[]=[];
 for(const employee of affected){
  const d=JSON.parse(employee.data||'{}');
  const updatedEmployee={...d,manager:managerName,manager_email:email,manager_phone:String(directory.phone||''),supervisor_account:email,direct_manager_id:newDirectoryId,_direct_manager_manual:false};
  delete updatedEmployee.delegated_manager_email;
  syncedStaff.push({record:employee,data:updatedEmployee});
  statements.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?")
   .bind(JSON.stringify(updatedEmployee),now,mutation,employee.id,employee.revision));
 }
 statements.push(...await pendingManagerUpdates(db,syncedStaff,now,mutation));
 statements.push(db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)")
  .bind(crypto.randomUUID(),u.email,projectId,'assign_project_manager',now,JSON.stringify({company:project.company,from:previousManager||null,to:email,employees_linked:affected.length})));
 const result=await db.batch(statements);
 if(result.slice(0,-1).some((item:any)=>item?.meta?.changes!==1))throw Error('تعذر تحديث المشروع أو الصلاحيات؛ أعد تحديث الصفحة');
 return json({ok:true,manager_name:updated.manager_name,project_id:projectId,employees_linked:affected.length});
 });
}
if(body.action==='assign_manager_employees'&&body.assignment_mode==='direct_selection'){
 if(u.role!=='admin')throw Error('403');
 return await db.transaction(async()=>{
  const email=String(body.email||'').trim().toLowerCase();
  const manager=await db.prepare('SELECT * FROM members WHERE lower(email)=?').bind(email).first<any>();
  if(!manager||manager.is_active===false||!['project_manager','projects_director'].includes(manager.role)&&!(manager.role==='finance'&&isAuthorizedProjectManagerAccount(manager)))throw Error('اختر مدير مشروع نشطًا');
  const edits=body.edits;
  if(!Array.isArray(edits)||!edits.length||edits.length>1000||new Set(edits.map((e:any)=>e?.id)).size!==edits.length)throw Error('اختيار الموظفين غير صالح');
  const records=(await db.prepare("SELECT id,module,company,data,revision FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
  const allocationDecisions=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations')").all()).results.map(parse);
  const scope=manager.companies==='*'?null:JSON.parse(manager.companies||'[]');
  const changes:any[]=[];
  for(const edit of edits){
   const row=records.find((r:any)=>r.module==='employees'&&r.id===edit?.id);
   if(!row||row.revision!==edit.revision||typeof edit.assigned!=='boolean'||row.data?._deleted||row.data?._archived)throw Error('تغير سجل الموظف؛ حدّث القائمة');
   if(!isEmployeeAllocationEligible(row,allocationDecisions))throw Error('الموظف غير نشط أو موقوف أو انتهت خدمته؛ حدّث القائمة');
   const a=employeeManagerAssignment(row,records);
   if(!a.validProject||scope&&(!Array.isArray(scope)||!scope.some((co:string)=>canonicalCompany(co)===a.company)))throw Error('شركة عمل الموظف خارج صلاحية المدير');
   if(edit.assigned&&employeeAssignmentLocked(a,email))throw Error('الموظف مخصص لمدير آخر؛ ألغ تخصيصه لدى المدير الحالي أولًا');
   if(edit.assigned===(a.email===email))continue;
   const data={...row.data};
   delete data.delegated_manager_email;
   delete data._manager_assignment_excluded;
   if(edit.assigned){
    const directory=records.find((r:any)=>r.module==='project_managers'&&!r.data?._deleted&&!r.data?._archived&&canonicalCompany(r.company)===a.company&&String(r.data?.email||'').toLowerCase()===email);
    Object.assign(data,{manager:managerAccountDisplayName(manager,records,directory?.data?.name||email),manager_email:email,supervisor_account:email,manager_phone:directory?.data?.phone||'',direct_manager_id:directory?.id||'',_direct_manager_manual:true,_selected_project_manager:true});
   }else{
    // Release the employee, not the project: do not silently allocate to a third manager.
    Object.assign(data,{manager:'',manager_email:'',supervisor_account:'',manager_phone:'',direct_manager_id:'',_direct_manager_manual:true,_manager_assignment_excluded:true});
    delete data._selected_project_manager;
   }
   changes.push({record:row,data});
  }
  if(!changes.length)return json({ok:true,changed:0});
  const commands=changes.map(e=>db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?").bind(JSON.stringify(e.data),now,mutation,e.record.id,e.record.revision));
  commands.push(...await pendingManagerUpdates(db,changes,now,mutation));
  commands.push(db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,email,'independent_employee_manager_assignment',now,JSON.stringify({edits,project_ownership_unchanged:true})));
  const done=await db.batch(commands);
  if(done.slice(0,-1).some((result:any)=>result?.meta?.changes!==1))throw Error('تغير سجل أثناء الحفظ؛ أعد المحاولة');
  return json({ok:true,changed:changes.length});
 });
}
if(body.action==='assign_manager_employees')return json(await saveEmployeeDelegations(db,u,body,now,mutation));
if(body.action==='onboard_project_manager'){
 if(u.role!=='admin')throw Error('403');
 return await db.transaction(async()=>{
 const email=String(body.email||'').trim().toLowerCase();
 let name=String(body.name||'').trim();
 const phone=String(body.phone||'').trim();
 const username=String(body.username||'').trim().replace(/\s+/g,' ').toLowerCase();
 const ids=body.project_ids;
 const employeeId=String(body.employee_id||'').trim();
 let employeeRow:any=null;
 let employeeData:any=null;
 if(employeeId){
  employeeRow=await db.prepare("SELECT id,company,data,revision FROM records WHERE id=? AND module='employees'").bind(employeeId).first<any>();
  if(!employeeRow)throw Error('سجل الموظف المحدد غير موجود');
  employeeData=JSON.parse(employeeRow.data||'{}');
  if(employeeData._archived||!['active','نشط','على رأس العمل','علي راس العمل'].includes(String(employeeData.employment_status||employeeData.employee_status||'').trim()))throw Error('يمكن تعيين الموظفين النشطين فقط كمدراء مشاريع');
  if(String(employeeData.name||'').trim()!==name)throw Error('اسم المدير يجب أن يطابق الموظف المختار من السجل');
  const storedEmail=String(employeeData.email||'').trim().toLowerCase();
  if(storedEmail&&storedEmail!==email)throw Error('بريد المدير لا يطابق البريد المحفوظ في سجل الموظف؛ صحح سجل الموظف أولاً');
 }
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||name.length<3||name.length>160)throw Error('الاسم والبريد الإلكتروني مطلوبان وبصيغة صحيحة');
 if(username&&!/^[\p{L}][\p{L}\p{N} ._-]{2,63}$/u.test(username))throw Error('اسم المستخدم غير صالح');
 if(!Array.isArray(ids)||!ids.length||ids.length>500||ids.some((id:any)=>typeof id!=='string')||new Set(ids).size!==ids.length)throw Error('حدد مشاريع غير مكررة لمدير المشروع');
 const allProjects=(await db.prepare("SELECT id,company,data,revision FROM records WHERE module='projects'").all()).results;
 const selected=ids.map((id:string)=>allProjects.find((p:any)=>p.id===id));
 if(selected.some((p:any)=>!p||JSON.parse(p.data||'{}')._archived||JSON.parse(p.data||'{}')._deleted))throw Error('أحد المشاريع المحددة غير موجود أو مؤرشف');
 const existing=await db.prepare('SELECT * FROM members WHERE lower(email)=?').bind(email).first<any>();
 const adminMagdi=isMagdiGeneralManagerAccount(existing,name);
 const existingDirector=existing?.role==='projects_director'&&isAuthorizedProjectManagerAccount(existing,name);
 const existingHrManager=existing?.role==='hr'&&Boolean(existing.employee_id)&&isAuthorizedProjectManagerAccount(existing,name);
 const existingFinanceManager=existing?.role==='finance'&&isAuthorizedProjectManagerAccount(existing,name);
 const preserveAdministrativeRole=existingDirector||existingHrManager||existingFinanceManager;
 if(preserveAdministrativeRole&&!Array.isArray(body.employee_selections))throw Error('حدد الموظفين أو نقل إدارة المشروع صراحةً للحساب الإداري الحالي');
 if(existing&&!adminMagdi&&!existingDirector&&!existingHrManager&&!existingFinanceManager&&(existing.is_active===false||!['project_manager',...(employeeId?['employee']:[])].includes(existing.role)))throw Error('البريد مرتبط بحساب آخر لا يمكن تحويله إلى مدير مشروع نشط');
 if(email===magdiGeneralManagerEmail&&!adminMagdi)throw Error('حساب المدير العام يمكن ربطه باسم م. مجدي محجوب فقط دون تغيير صلاحياته');
 if(adminMagdi&&employeeId)throw Error('ربط حساب المدير العام بسجل موظف يحتاج مراجعة مستقلة؛ اربطه بالمشاريع مباشرة');
 if(employeeId&&existing?.employee_id&&existing.employee_id!==employeeId)throw Error('هذا الحساب مرتبط بموظف آخر، ولا يمكن إعادة استخدامه');
 if(employeeId){
  const other=await db.prepare('SELECT email FROM members WHERE employee_id=? AND lower(email)<>?').bind(employeeId,email).first();
  if(other)throw Error('الموظف مرتبط بحساب دخول آخر؛ استخدم حسابه الحالي بدل إنشاء حساب مكرر');
 }
 if(existing)name=await linkedManagerName(db,{...existing,employee_id:employeeId||existing.employee_id},adminMagdi?magdiProjectManagerName:name);
 const allocationDecisions=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations')").all()).results.map(parse);
 const linkedEmployees=(await db.prepare("SELECT id,company,data,revision,status FROM records WHERE module='employees'").all()).results;
 const transferProjectIds=new Set<string>(ids);
 const chosenEmployeeIds=new Set<string>();
 const confirmedEmployeeTransfers:any[]=[];
 const assignmentDirectory=[...allProjects.map((p:any)=>({...p,module:'projects',data:JSON.parse(p.data||'{}')})),...(await db.prepare("SELECT id,module,company,data FROM records WHERE module='project_managers'").all()).results.map(parse)];
 if(body.employee_selections!==undefined){
  const selections=body.employee_selections;
  if(!Array.isArray(selections)||selections.length!==ids.length||new Set(selections.map((x:any)=>x?.project_id)).size!==ids.length)throw Error('قائمة اختيار الموظفين غير صالحة');
  transferProjectIds.clear();
  for(const selection of selections){
   const project=selected.find((p:any)=>p.id===selection?.project_id);
   if(!project||!['all','partial','staff'].includes(selection.mode)||!Array.isArray(selection.employees)||new Set(selection.employees.map((e:any)=>e?.id)).size!==selection.employees.length)throw Error('قائمة موظفي المشروع غير صالحة');
   const projectData=JSON.parse(project.data||'{}');
   const staff=linkedEmployees.filter((employee:any)=>{const d=JSON.parse(employee.data||'{}');return isEmployeeAllocationEligible({...employee,module:'employees',data:d},allocationDecisions)&&d.project_id===project.id&&employeeProjectCompanyMatches(project.company,projectData._shared_companies,employee.company,d.working_company)});
   if(selection.mode==='all'&&selection.employees.length!==staff.length||selection.mode==='partial'&&(!selection.employees.length||selection.employees.length>=staff.length)||selection.mode==='staff'&&!selection.employees.length)throw Error('تغير عدد موظفي المشروع؛ حدّث القائمة وأعد الاختيار');
   for(const e of selection.employees){
    const row=staff.find((r:any)=>r.id===e?.id);
    if(!row||row.revision!==e.revision||chosenEmployeeIds.has(e.id))throw Error('تغير سجل موظف محدد أو لا ينتمي للمشروع؛ حدّث القائمة');
    const assignment=employeeManagerAssignment({...row,module:'employees',data:JSON.parse(row.data||'{}')},assignmentDirectory);
    if(selection.mode!=='all'&&employeeAssignmentLocked(assignment,email)){
     const confirmed=body.confirmed_employee_reassignments;
     if(!Array.isArray(confirmed)||!confirmed.some((entry:any)=>entry?.id===e.id&&entry.from_email===assignment.email))throw Error('يلزم تأكيد نقل الموظف من مديره الحالي؛ حدّث القائمة وراجع الأسماء');
     confirmedEmployeeTransfers.push({id:e.id,from_email:assignment.email});
    }
    chosenEmployeeIds.add(e.id);
   }
   if(selection.mode==='all')transferProjectIds.add(project.id);
  }
 }
 const fullProjectIds=ids.filter((id:string)=>transferProjectIds.has(id));
 const sharedProjectCompanies=[...new Set(selected.flatMap((p:any)=>{const d=JSON.parse(p.data||'{}');return [p.company,...(Array.isArray(d._shared_companies)?d._shared_companies:[])].filter((co:any)=>typeof co==='string'&&co.trim());}))];
 const selectedStaff=linkedEmployees.filter((e:any)=>chosenEmployeeIds.has(e.id)).map((e:any)=>({...e,data:JSON.parse(e.data||'{}')}));
 const allowedCompanies=preserveAdministrativeRole?allocationRequiredCompanies(selected,fullProjectIds,selectedStaff):sharedProjectCompanies;

 const transferredProjects=new Map<string,string[]>();
 for(const p of selected){
  const data=JSON.parse(p.data||'{}');
  const assigned=String(data.manager_email||'').trim().toLowerCase();
  if(assigned&&assigned!==email&&!body.confirm_reassign)throw Error('المشروع '+(data.name||p.id)+' مرتبط بمدير آخر؛ يلزم تأكيد إعادة التكليف');
  if(assigned&&assigned!==email&&transferProjectIds.has(p.id))transferredProjects.set(assigned,[...(transferredProjects.get(assigned)||[]),p.id]);
 }
 const currentScope=existing?.role==='employee'?[]:existing?.companies==='*'?'*':(()=>{try{return JSON.parse(existing?.companies||'[]')}catch{return []}})();
 if(preserveAdministrativeRole&&currentScope!=='*'){
  const outsideCompanies=allowedCompanies.filter(co=>!Array.isArray(currentScope)||!currentScope.map(canonicalCompany).includes(canonicalCompany(co)));
  if(outsideCompanies.length)throw Error('التخصيص يتطلب صلاحية الشركات التالية: '+outsideCompanies.join('، ')+'؛ اختر موظفين ضمن النطاق الحالي أو راجع نطاق الشركات من الصلاحيات أولًا');
 }
 const nextCompanies=currentScope==='*'?'*':[...new Set([...(Array.isArray(currentScope)?currentScope:[]),...allowedCompanies])];
 const currentProjects=existing?.role==='employee'?[]:existing?.projects==='*'?'*':(()=>{try{return JSON.parse(existing?.projects||'[]')}catch{return []}})();
 const nextProjects=currentProjects==='*'?'*':[...new Set([...(Array.isArray(currentProjects)?currentProjects:[]),...fullProjectIds])];
 const duplicateDirectory=(await db.prepare("SELECT id,company,data FROM records WHERE module='project_managers'").all()).results;
 const accountDirectories=duplicateDirectory.map((r:any)=>JSON.parse(r.data||'{}')).filter((d:any)=>!d._deleted&&!d._archived&&String(d.email||'').trim().toLowerCase()===email);
 if(existing&&!adminMagdi&&accountDirectories.length&&accountDirectories.some((d:any)=>String(d.name||'').trim()!==name))throw Error('اسم الحساب يختلف عن دليل المدراء؛ استخدم زر تعديل اسم المدير أولًا لمزامنة جميع المشاريع والموظفين');
 const directoryIds=new Map(allowedCompanies.map(co=>{
  const matching=duplicateDirectory.find((r:any)=>r.company===co&&String(JSON.parse(r.data||'{}').email||'').trim().toLowerCase()===email);
  return [co,matching?.id||crypto.randomUUID()];
 }));
 const syncEmployees:any[]=[];
 for(const employee of linkedEmployees){
  const d=JSON.parse(employee.data||'{}');
  if(!isEmployeeAllocationEligible({...employee,module:'employees',data:d},allocationDecisions)||!ids.includes(String(d.project_id||''))||body.employee_selections!==undefined&&!chosenEmployeeIds.has(employee.id))continue;
  const project=selected.find((p:any)=>p.id===d.project_id);
  const projectData=JSON.parse(project.data||'{}');
  if(!employeeProjectCompanyMatches(project.company,projectData._shared_companies,employee.company,d.working_company))continue;
  const employeeWorkCompany=allowedCompanies.find(co=>canonicalCompany(co)===canonicalCompany(d.working_company||employee.company));
  const updated={...d,manager:name,manager_email:email,manager_phone:phone,supervisor_account:email,direct_manager_id:directoryIds.get(project.company)||'',_direct_manager_manual:false};
  if(directoryIds.has(employeeWorkCompany))updated.direct_manager_id=directoryIds.get(employeeWorkCompany);
  delete updated.delegated_manager_email;
  delete updated._manager_assignment_excluded;
  if(!transferProjectIds.has(project.id)){updated._direct_manager_manual=true;updated._selected_project_manager=true;}else delete updated._selected_project_manager;
  syncEmployees.push({record:employee,data:updated});
 }
 if(syncEmployees.length>1500)throw Error('عدد الموظفين كبير؛ قسّم ربط المشاريع إلى دفعات أصغر');
 const commands:any[]=[];
 if(!existing){
  if(!username)throw Error('اسم مستخدم مطلوب لإنشاء حساب مدير المشروع');
  const clash=await db.prepare('SELECT email FROM members WHERE lower(username)=?').bind(username).first();
  if(clash)throw Error('اسم المستخدم مستخدم بالفعل');
  commands.push(db.prepare('INSERT INTO members(email,role,employee_id,companies,projects,permissions,username,contact_email) VALUES(?,?,?,?,?,?,?,?)')
   .bind(email,'project_manager',employeeId||null,JSON.stringify(allowedCompanies),JSON.stringify(fullProjectIds),'{}',username,projectManagerContactEmail));
 }else if(existingFinanceManager){
  // Keep the existing finance account, credentials and permissions unchanged.
  // The employee assignment is the direct-approval scope, not a new finance role.
  if(fullProjectIds.length&&currentProjects!=='*'&&fullProjectIds.some(id=>!currentProjects.includes(id)))throw Error('المشروع خارج نطاق الحساب المالي الحالي؛ راجع نطاق الصلاحيات أولًا');
 }else if(existingHrManager){
  // The approved HR/direct-manager account keeps HR permissions and credentials.
  if(nextProjects!=='*'&&Array.isArray(nextProjects)&&JSON.stringify(nextProjects)!==existing.projects&&fullProjectIds.length){
   commands.push(db.prepare("UPDATE members SET projects=? WHERE lower(email)=? AND role='hr' AND is_active=true AND projects IS NOT DISTINCT FROM ?")
    .bind(JSON.stringify(nextProjects),email,existing.projects));
  }
 }else if(existingDirector){
  // Existing director account: explicit transferred projects only, no role,
  // permissions, employee link, company scope or credential changes.
  if(nextProjects!=='*'&&Array.isArray(nextProjects)&&JSON.stringify(nextProjects)!==existing.projects&&fullProjectIds.length){
   commands.push(db.prepare("UPDATE members SET projects=? WHERE lower(email)=? AND role='projects_director' AND is_active=true AND projects IS NOT DISTINCT FROM ?")
    .bind(JSON.stringify(nextProjects),email,existing.projects));
  }
 }else if(!adminMagdi){
  if(username&&username!==existing.username){
   const clash=await db.prepare('SELECT email FROM members WHERE lower(username)=? AND lower(email)<>?').bind(username,email).first();
   if(clash)throw Error('اسم المستخدم مستخدم بالفعل');
  }
  commands.push(db.prepare("UPDATE members SET role='project_manager',employee_id=?,companies=?,projects=?,username=?,contact_email=? WHERE email=? AND role IN ('project_manager','employee') AND is_active=true")
    .bind(employeeId||existing.employee_id||null,nextCompanies==='*'?'*':JSON.stringify(nextCompanies),nextProjects==='*'?'*':JSON.stringify(nextProjects),username||existing.username,projectManagerContactEmail,email));
 }
 // Reassigned projects must also be removed from the previous managers'
 // explicit scopes; '*' scopes are checked against live project ownership.
 for(const [previousEmail,projectIds] of transferredProjects){
  const previous=await db.prepare("SELECT projects FROM members WHERE lower(email)=? AND role='project_manager'").bind(previousEmail).first<any>();
  if(!previous||previous.projects==='*')continue;
  let scope:any=[];try{scope=JSON.parse(previous.projects||'[]')}catch{}
  if(!Array.isArray(scope)||!scope.some((id:string)=>projectIds.includes(id)))continue;
  commands.push(db.prepare("UPDATE members SET projects=? WHERE lower(email)=? AND role='project_manager'")
   .bind(JSON.stringify(scope.filter((id:string)=>!projectIds.includes(id))),previousEmail));
 }
 for(const co of allowedCompanies){
  const recorded=duplicateDirectory.find((r:any)=>r.company===co&&String(JSON.parse(r.data||'{}').email||'').trim().toLowerCase()===email);
  if(recorded){
   const d=JSON.parse(recorded.data);
   if(adminMagdi&&preferredManagerForName(d.name)?.id!=='magdi')throw Error('ملف المدير العام يحتوي على اسم غير مطابق؛ يلزم مراجعته أولًا');
   commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='project_managers'")
   .bind(JSON.stringify({...d,name,email,phone:phone||d.phone||'',employee_id:employeeId||d.employee_id||(preserveAdministrativeRole?existing.employee_id:null)||null}),now,mutation,recorded.id));
  }else{
   commands.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'project_managers',?,?,?,'draft',1,?,?,?,?)")
    .bind(directoryIds.get(co),co,null,JSON.stringify({name,email,phone,job:'مدير مشروع',department:adminMagdi?'إدارة المشاريع':'',employee_id:employeeId||(preserveAdministrativeRole?existing.employee_id:null)||null}),u.email,now,now,mutation));
  }
 }
 if(employeeId){
  const linkedManagerRecord=syncEmployees.find(e=>e.record.id===employeeId);
  const revised={...(linkedManagerRecord?.data||employeeData),email:employeeData.email||email,project_manager_account:email,is_project_manager:true};
  commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?")
   .bind(JSON.stringify(revised),now,mutation,employeeId,employeeRow.revision));
 }
 for(const project of selected){
  if(!transferProjectIds.has(project.id))continue;
  const data=JSON.parse(project.data||'{}');
  commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='projects' AND revision=?")
   .bind(JSON.stringify({...data,manager_email:email,manager_name:name,manager_phone:phone}),now,mutation,project.id,project.revision));
 }
 for(const employee of syncEmployees.filter(e=>e.record.id!==employeeId)){
  commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?")
   .bind(JSON.stringify(employee.data),now,mutation,employee.record.id,employee.record.revision));
 }
 commands.push(...await pendingManagerUpdates(db,syncEmployees,now,mutation));
 commands.push(db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)')
  .bind(crypto.randomUUID(),u.email,email,'project_manager_onboarding',now,JSON.stringify({project_ids:ids,transferred_projects:fullProjectIds,selected_employee_ids:body.employee_selections===undefined?undefined:[...chosenEmployeeIds],companies:allowedCompanies,employee_id:employeeId||null,existing_account:!!existing,employees_linked:syncEmployees.length,reassigned_from:[...transferredProjects.keys()],confirmed_employee_reassignments:confirmedEmployeeTransfers})));
 const applied=await db.batch(commands);
 if(applied.slice(0,-1).some((result:any)=>result?.meta?.changes!==1))throw Error('تغير أحد المشاريع أثناء الربط؛ أعد تحديث البيانات');
 return json({ok:true,email,username:username||existing?.username||'',created:!existing,employee_id:employeeId||null,projects:ids.length,transferred_projects:fullProjectIds.length,employees_linked:syncEmployees.length});
 });
}
if(body.action==='register_project_manager'){
 if(u.role!=='admin')throw Error('403');
 return await db.transaction(async()=>{
  const employeeId=String(body.employee_id||'').trim(),email=String(body.email||'').trim().toLowerCase();
  const account=await db.prepare('SELECT * FROM members WHERE lower(email)=?').bind(email).first<any>();
  if(!account||account.is_active===false)throw Error('اختر حساب دخول نشطًا');
  if(account.employee_id&&account.employee_id!==employeeId)throw Error('الحساب مرتبط بموظف آخر');
  if(!['project_manager','projects_director','employee'].includes(account.role))throw Error('دور الحساب الحالي محمي؛ راجع صلاحياته أولًا دون إنشاء حساب مكرر');
  if(account.role==='employee'&&body.confirm_promote!==true)throw Error('يلزم تأكيد ترقية حساب الموظف إلى مدير مشروع');
  const plan=await prepareManagerRegistration(db,employeeId,email,u.email,now,mutation);
  if(account.role!=='employee'&&account.companies!=='*'){
   let scope:any=[];try{scope=JSON.parse(account.companies||'[]')}catch{}
   if(!Array.isArray(scope)||!scope.some((co:string)=>canonicalCompany(co)===plan.company))throw Error('شركة عمل الموظف خارج صلاحيات الحساب؛ راجع نطاق الشركات أولًا');
  }
  const commands=[account.role==='employee'?db.prepare("UPDATE members SET role='project_manager',employee_id=?,companies=?,projects='*' WHERE email=? AND role='employee' AND is_active=true").bind(employeeId,JSON.stringify([plan.company]),email):db.prepare("UPDATE members SET employee_id=? WHERE email=? AND role IN ('project_manager','projects_director') AND is_active=true").bind(employeeId,email),...plan.commands];
  const result=await db.batch(commands);
  if(result.some((r:any)=>r.meta?.changes!==1))throw Error('تغير سجل أثناء التعيين؛ حدّث الصفحة وأعد المحاولة');
  return json({ok:true,email,name:plan.name});
 });
}
if(body.action==='member'){if(u.role!=='admin')throw Error('403');const suppliedEmail=String(body.email||'').trim().toLowerCase();const email=suppliedEmail||('hr-'+crypto.randomUUID()+'@accounts.maskan.invalid');await validateLinkedEmployee(db,body.employee_id,email);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['hr','administrative_assistant','finance','procurement','administrative_manager','project_manager','projects_director','employee'].includes(body.role))throw Error('بيانات المستخدم غير صالحة');const username=String(body.username||'').trim().replace(/\s+/g,' ').toLowerCase();if(!username||(!/^[\p{L}][\p{L}\p{N} ._-]{2,63}$/u.test(username)||username.includes('  ')))throw Error('اسم المستخدم من 3 إلى 64 حرفًا ويقبل الحروف العربية والإنجليزية والمسافات');if(body.permissions&&(typeof body.permissions!=='object'||Array.isArray(body.permissions)||Object.entries(body.permissions).some(([k,v])=>typeof v!=='boolean'||!/^([a-z_]+):(view|create|edit|delete|approve|print|export)$/.test(k))))throw Error('صلاحيات غير صالحة');if(body.projects!=='*'&&body.projects!==undefined&&(!Array.isArray(body.projects)||body.projects.some((id:any)=>typeof id!=='string')))throw Error('نطاق مشاريع غير صالح');
if(body.role==='project_manager'&&body.projects!=='*'){
 if(!Array.isArray(body.projects)||!body.projects.length)throw Error('حدد مشروعًا واحدًا على الأقل لمدير المشروع');
 if(new Set(body.projects).size!==body.projects.length)throw Error('لا يجوز تكرار نفس المشروع ضمن صلاحيات مدير المشروع');
 const projectRows=(await db.prepare("SELECT id,company,data FROM records WHERE module='projects'").all()).results;
 const allowedCompanies=body.companies==='*'||body.companies===undefined?null:body.companies;
 if(body.projects.some((id:string)=>!projectRows.some((r:any)=>{
  if(r.id!==id)return false;
  const d=JSON.parse(r.data||'{}');
  const shared=Array.isArray(d._shared_companies)?d._shared_companies:[];
  const allowed=!allowedCompanies||allowedCompanies.includes(r.company)||allowedCompanies.some((c:string)=>shared.includes(c));
  return allowed&&String(d.manager_email||'').trim().toLowerCase()===email;
 })))throw Error('يمكن منح المدير صلاحية المشاريع المعيّن مديرًا لها فقط، وضمن شركاته المسموحة');
}
if(body.companies!=='*'&&body.companies!==undefined&&(!Array.isArray(body.companies)||body.companies.some((c:any)=>!companies.includes(c))))throw Error('نطاق شركات غير صالح');const contactEmail=String(body.contact_email||'').trim().toLowerCase();
if(contactEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))throw Error('بريد التواصل غير صالح');
if(await db.prepare('SELECT 1 FROM members WHERE email=?').bind(email).first())throw Error('بريد الدخول مسجل مسبقًا؛ استخدم بريد دخول مختلفًا واسم مستخدم فريدًا، ويمكن تكرار بريد التواصل');
if(await db.prepare('SELECT 1 FROM auth.users WHERE lower(email)=? LIMIT 1').bind(email).first())throw Error('بريد الدخول مستخدم في حساب مصادقة آخر');
if(body.register_project_manager===true&&(body.role!=='project_manager'||!body.employee_id||body.projects!=='*'||!Array.isArray(body.companies)||body.companies.length!==1))throw Error('تهيئة حساب مدير المشروع غير صالحة');if(typeof body.password!=='string'||body.password.length<8||body.password.length>256||body.password!==body.password_confirmation)throw Error('كلمة المرور وتأكيدها مطلوبان ومتطابقان (8 أحرف على الأقل)');if(await db.prepare('SELECT 1 FROM members WHERE lower(username)=?').bind(username).first())throw Error('اسم المستخدم مستخدم بالفعل');const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!service)throw Error('خدمة المصادقة غير مهيأة');const authUrl=Deno.env.get('SUPABASE_URL')+'/auth/v1/admin/users';const headers={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'};const authResponse=await fetch(authUrl,{method:'POST',headers,body:JSON.stringify({email,password:body.password,email_confirm:true}),cache:'no-store'});if(!authResponse.ok)throw Error('تعذر إنشاء حساب المصادقة؛ تحقق من سياسة كلمة المرور');const authUser=await authResponse.json();try{await db.transaction(async()=>{const managerPlan=body.register_project_manager===true?await prepareManagerRegistration(db,String(body.employee_id),email,u.email,now,mutation):null;if(managerPlan&&canonicalCompany(body.companies[0])!==managerPlan.company)throw Error('شركة عمل المدير لا تطابق نطاق الحساب');const applied=await db.batch([db.prepare('INSERT INTO members(email,role,employee_id,companies,projects,permissions,username,contact_email) VALUES(?,?,?,?,?,?,?,?)').bind(email,body.role,body.employee_id||null,body.companies==='*'||body.companies===undefined?'*':JSON.stringify(body.companies),body.projects==='*'||body.projects===undefined?'*':JSON.stringify(body.projects),JSON.stringify(body.permissions||{}),username||null,contactEmail||null),db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,email,'member',now,JSON.stringify({role:body.role})),...(managerPlan?.commands||[])]);if(applied.some((r:any)=>r.meta?.changes!==1))throw Error('تعذر حفظ بيانات الحساب؛ أعد المحاولة');});}catch(error){if(authUser.id)await fetch(authUrl+'/'+encodeURIComponent(authUser.id),{method:'DELETE',headers}).catch(()=>{});throw error;}return json({ok:true,email,username});}
if(body.action==='set_member_status'){
 if(u.role!=='admin')throw Error('403');
 const email=String(body.email||'').trim().toLowerCase();
 const target=await db.prepare('SELECT email,role,is_active FROM members WHERE email=?').bind(email).first();
 if(!target)throw Error('المستخدم غير موجود');
 if(target.role==='admin'||email===u.email.toLowerCase())throw Error('لا يمكن تعطيل حساب المدير');
 if(typeof body.is_active!=='boolean')throw Error('حالة المستخدم غير صالحة');
 await db.batch([
 db.prepare('UPDATE members SET is_active=? WHERE email=? AND role<>\'admin\'').bind(body.is_active,email),
 db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,email,'member_status',now,JSON.stringify({is_active:body.is_active}))
 ]);
 return json({ok:true,is_active:body.is_active});
}
if(body.action==='remove_member'){if(u.role!=='admin')throw Error('403');const target=String(body.email||'').trim().toLowerCase();const existing=await db.prepare('SELECT role FROM members WHERE email=?').bind(target).first();if(!existing||existing.role==='admin'||target===u.email.toLowerCase())throw Error('لا يمكن إزالة حساب المدير');await db.prepare('DELETE FROM members WHERE email=?').bind(target).run();return json({ok:true});}
if(body.action==='hire_from_appointment'){
 if(!permittedWrite(u,'appointments')||!permission(u,'appointments','edit')||!permittedWrite(u,'employees')||!permission(u,'employees','edit'))throw Error('ليس لديك صلاحية التعيين وإنشاء سجل الموظف');
 const company=String(body.company||'').trim();
 if(!companies.includes(company))throw Error('شركة التعيين غير معتمدة');
 const rawHire=body.new_employee||{},rawForm=body.data||{};
 if(body.id||rawForm.employee_id)throw Error('التعيين الجديد لا يرتبط برقم موظف سابق؛ استخدم تعديل التعيين للموظف الموجود');
 const formDate=String(rawForm.date||saudiDate()),start=String(rawForm.actual_start||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||new Date(start).toISOString().slice(0,10)!==start)throw Error('تاريخ المباشرة غير صالح');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(formDate))throw Error('تاريخ النموذج غير صالح');
 const identity=String(rawHire.identity||'').trim();
 if(!identity||identity.length>40)throw Error('أدخل رقم هوية الموظف أو الإقامة لمنع تكرار السجل');
 const duplicate=await db.prepare("SELECT id FROM records WHERE module='employees' AND company=? AND data::jsonb->>'identity'=? AND COALESCE(data::jsonb->>'_archived','false')<>'true' LIMIT 1").bind(company,identity).first();
 if(duplicate)throw Error('يوجد موظف بنفس رقم الهوية لدى الشركة؛ افتح ملفه بدل إنشاء سجل مكرر');
 if(!String(rawHire.name||'').trim()||!String(rawHire.job||'').trim())throw Error('اسم الموظف ومسمّاه الوظيفي مطلوبان');
 if(!(Number(rawHire.salary)>0))throw Error('حدد الراتب الشهري الجديد بقيمة أكبر من صفر');
 const projectId=String(rawHire.project_id||'').trim();
 const scopedRows=(await db.prepare("SELECT * FROM records").all()).results.map(parse);
 if(!visible(u,{module:'employees',company,data:{project_id:projectId}},scopedRows)
 ||!visible(u,{module:'appointments',company,data:{project_id:projectId}},scopedRows))throw Error('403');

 if(projectId){
  const project=await db.prepare("SELECT company,data FROM records WHERE module='projects' AND id=?").bind(projectId).first();
  if(!project)throw Error('المشروع المختار غير موجود');
  const projectData=JSON.parse(project.data||'{}');
  if(project.company!==company&&!(projectData._shared_companies||[]).includes(company))throw Error('المشروع لا يتبع شركة التعيين');
 }
 const duration=String(rawForm.probation||'بدون فترة تجربة').trim();
 const days=({'بدون فترة تجربة':0,'30 يومًا':30,'60 يومًا':60,'90 يومًا':90,'180 يومًا':180,'3 شهور':90,'6 شهور':180} as Record<string,number>)[duration];
 if(days===undefined)throw Error('اختر مدة فترة التجربة من القائمة المعتمدة');
 const d=new Date(start+'T00:00:00.000Z');
 if(days)d.setUTCDate(d.getUTCDate()+days-1);
 const probationEnd=days?d.toISOString().slice(0,10):'';
 const employeeId=crypto.randomUUID(),appointmentId=crypto.randomUUID();
 const employeeInput={...rawHire,name:String(rawHire.name).trim(),identity,code:'AUTO',hire_date:start,employment_status:'active',working_company:company,sponsorship:rawHire.sponsorship||'unknown',leave_balance_mode:'auto',contract_expiry_mode:rawForm.contract_end?'manual':'auto',contract_expiry:rawForm.contract_end||'',opening_leave:'0',opening_leave_confirmed:'no',probation:duration,probation_start:start,probation_end:probationEnd,appointment_record_id:appointmentId};
 const employee=normalize('employees',{company,data:employeeInput,salary_edit_source:'salary'});
 employee.employment_status='active';employee.working_company=company;
 employee.probation=duration;employee.probation_start=start;employee.probation_end=probationEnd;employee.appointment_record_id=appointmentId;
 if(projectId)employee.project_id=projectId;
 const managerLabel=String(rawHire.manager||rawForm.direct_manager||'').trim();
 if(managerLabel){
  const choices=await availableEmployeeDirectManagers(db,company);
  const manager=choices.find((m:any)=>normalizeManagerName(m.name)===normalizeManagerName(managerLabel));
  if(!manager)throw Error('المدير المباشر غير موجود في القائمة المسجلة؛ اختره من نتائج البحث');
  if(manager.hasLogin&&manager.email){
   const verified=await resolveEmployeeDirectManager(db,company,manager.email,manager.name,true);
   setEmployeeDirectManager(employee,verified,true);
  }else{
   employee.manager=manager.name;
   employee.manager_email='';
   employee.manager_phone='';
   employee.direct_manager_id=manager.directory_id||'';
   employee.supervisor_account='';
   employee._direct_manager_manual=true;
   employee.direct_manager_pending_approval_link=true;
  }
 }

 const empSerial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
 const aptSerial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
 if(!/^\d{4,12}$/.test(String(empSerial||''))||!/^\d{4,12}$/.test(String(aptSerial||'')))throw Error('تعذر توليد رقم النموذج');
 employee.document_no='EMP-'+saudiDate().slice(0,4)+'-'+String(empSerial).padStart(6,'0');
 const form=normalize('appointments',{company,data:{...rawForm,employee_id:employeeId,date:formDate,actual_start:start,probation:duration}});
 form.document_no='APT-'+saudiDate().slice(0,4)+'-'+String(aptSerial).padStart(6,'0');
 form.probation_start=start;form.probation_end=probationEnd;
 form.employee_snapshot={employee_id:employeeId,company,name:employee.name,job:employee.job,identity:employee.identity,project_id:projectId,hire_date:start,salary:Number(employee.salary),probation:duration,probation_end:probationEnd};
 const employeeInsertSql=[
  "INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation)",
  "SELECT ?, 'employees', ?, next_code.code,",
 "replace(?::text, '\"code\":\"AUTO\"', '\"code\":\"' || next_code.code || '\"')::jsonb::text,",
  "'draft',1,?,?,?,? FROM (SELECT (COALESCE(MAX(CASE WHEN code ~ '^[0-9]{1,12}$' THEN code::bigint END),70000)+1)::text AS code FROM records WHERE module='employees') next_code RETURNING code"
 ].join(' ');
 const result=await db.batch([
  db.prepare(employeeInsertSql).bind(employeeId,company,JSON.stringify(employee),u.email,now,now,mutation),
  db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'appointments',?,?,?,'draft',1,?,?,?,?)").bind(appointmentId,company,null,JSON.stringify(form),u.email,now,now,mutation),
  db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),u.email,employeeId,'employee_created_from_appointment',now,JSON.stringify({appointment_id:appointmentId,document_no:employee.document_no,probation_days:days})),
  db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),u.email,appointmentId,'appointment_hire_created',now,JSON.stringify({employee_id:employeeId,document_no:form.document_no}))
 ]);
 if(!result[0]?.meta?.changes||!result[1]?.meta?.changes)throw Error('تعذر حفظ التعيين والموظف معاً');
 return json({ok:true,id:appointmentId,employee_id:employeeId,employee_code:result[0]?.results?.[0]?.code,appointment_no:form.document_no,probation_end:probationEnd});
}
if(body.action==='backfill_appointment_numbers'){
 if(u.role!=='admin')throw Error('403');
 const legacy=(await db.prepare("SELECT id,company,data,revision,created_at FROM records WHERE module='appointments' ORDER BY created_at ASC,id ASC").all()).results;
 const missing=legacy.filter((r:any)=>!String(JSON.parse(r.data||'{}').document_no||'').trim());
 if(!missing.length)return json({ok:true,updated:0,message:'جميع نماذج التعيين مرقمة بالفعل'});
 if(missing.length>250)throw Error('عدد نماذج التعيين غير المرقمة يتجاوز حد الدفعة الآمنة؛ تواصل مع مسؤول النظام');
 const statements:any[]=[];
 for(const row of missing){
  const serial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
  if(!serial||!/^\d{4,12}$/.test(String(serial)))throw Error('تعذر توليد الرقم التسلسلي للتعيين');
  const documentNo='APT-'+saudiDate().slice(0,4)+'-'+String(serial).padStart(6,'0');
  const data={...JSON.parse(row.data||'{}'),document_no:documentNo,document_no_backfilled_at:now,document_no_backfilled_by:u.email};
  statements.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='appointments' AND revision=? AND COALESCE(NULLIF(TRIM(data::jsonb->>'document_no'),''),'')=''").bind(JSON.stringify(data),now,mutation,row.id,row.revision));
  statements.push(db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,row.id,'appointment_number_backfill',now,JSON.stringify({document_no:documentNo,company:row.company}),row.id,mutation));
 }
 const result=await db.batch(statements);
 if(result.some((item:any,i:number)=>i%2===0&&!item.meta?.changes))throw Error('تغيرت نماذج التعيين أثناء الترقيم؛ حدّث الصفحة وأعد المحاولة');
 return json({ok:true,updated:missing.length});
}
const mod=body.module;if(u.role==='project_manager'&&['scheduled_deductions','payroll','payroll_batches'].includes(mod)||restrictedDirectorPayroll(u)&&['payroll','payroll_batches'].includes(mod))throw Error('403');if(!(modules as any)[mod])throw Error('نافذة غير معروفة');const old=body.id?await db.prepare('SELECT * FROM records WHERE id=? AND module=?').bind(body.id,mod).first<any>():null;if(body.id&&!old)throw Error('السجل غير موجود');if(old&&!visible(u,parse(old),(await db.prepare('SELECT * FROM records').all()).results.map(parse)))throw Error('403');if(old&&old.revision!==body.revision)throw Error('تغير السجل؛ حدّث الصفحة');
if(old&&JSON.parse(old.data)?._deleted)throw Error('هذا الطلب محذوف ولا يمكن تعديله أو إرساله للاعتماد');
if(old&&mod==='payroll'&&(individualFinanceReserved(parse(old))||old.status==='paid'||JSON.parse(old.data)?.paid_at))throw Error('الراتب محال للمالية أو مصروف؛ لا يمكن تعديله من السجل العام');
if(old&&mod==='payroll'&&JSON.parse(old.data)?.manager_projects_sent_at){
 const row=parse(old);
 const directory=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
 if(managerPayrollHandoffLocked({...row,assigned_for_review:managerPayrollScope(u,directory).includes(row)},u,permission))throw Error('تم إرسال راتب الموظف لإدارة المشاريع؛ لا يمكن تعديله أو مراجعته');
}
if(mod==='warnings'&&old&&u.role!=='admin'&&body.action!=='transition')throw Error('تعديل أو إلغاء الإنذار من صلاحية المدير العام فقط');


if(body.action==='configure_advance_schedule'){
 if(mod!=='advances'||!old||!isRequestFinanceActor(u)||!permission(u,'advances','edit'))throw Error('ليس لديك صلاحية تعديل جدولة السلف');
 if(!['approved','finance_approved','paid'].includes(old.status))throw Error('تعديل الجدولة متاح للسلف المعتمدة أو المصروفة فقط');
 const data=JSON.parse(old.data||'{}'),kind=String(body.kind||''),month=String(body.month||'');
 const todayMonth=saudiDate().slice(0,7);
 const syncStatements:any[]=[],syncedMonths:string[]=[],lockedMonths:string[]=[];
 const previousAmount=data.monthly_deduction??data.installment_amount??0;
 if(!['set_mode','set_amount','defer_installment','defer_loan','resume'].includes(kind))throw Error('إجراء الجدولة غير صالح');
 if(kind==='set_amount'){
   if(!isRequestStageActor(u,'projects_director'))throw Error('تعديل القسط الشهري المجدول متاح للمدير العام فقط');
   const cents=advanceCents(body.monthly_deduction),original=advanceCents(data.amount);
   if(!Number.isFinite(Number(body.monthly_deduction))||cents<=0||cents>original||!Number.isSafeInteger(cents))throw Error('مبلغ الاستقطاع الشهري غير صالح');
   const repayments=(await db.prepare("SELECT * FROM records WHERE module='repayments'").all()).results.map(parse).filter((r:any)=>!r.data?._deleted);
   const sums=new Map();
   for(const r of repayments)sums.set(r.data.advance_id,(sums.get(r.data.advance_id)||0)+advanceCents(r.data.amount));
   const balance=Math.max(0,original-(sums.get(old.id)||0));
   if(!balance||cents>balance)throw Error('القسط الجديد يجب ألا يتجاوز الرصيد المتبقي من السلفة');
   data.monthly_deduction=cents/100;
   data.installment_amount=cents/100;
   data.installment_amount_revised_at=now;
   data.installment_amount_revised_by=u.email;
   data.remaining_installments=Math.ceil(balance/cents);
   if(old.status==='paid'){
    const loans=(await db.prepare("SELECT * FROM records WHERE module='advances' AND status='paid'").all()).results.map(parse).filter((r:any)=>!r.data?._deleted).map((r:any)=>r.id===old.id?{...r,data}:r);
    const context={loans,sums};
    const calculateScheduled=await scheduledDeductionContext(db);
    const deductionWorker=await db.prepare("SELECT data FROM records WHERE module='employees' AND id=?").bind(data.payroll_deduction_employee_id||data.employee_id).first<any>();
    const configuredBank=deductionWorker?JSON.parse(deductionWorker.data||'{}').bank_amount:null;
    const payrollRows=(await db.prepare("SELECT * FROM records WHERE module='payroll'").all()).results.map(parse).filter((r:any)=>r.data?.employee_id===(data.payroll_deduction_employee_id||data.employee_id)&&!r.data.excluded&&!r.data._deleted);
    const batches=(await db.prepare("SELECT id,status,data,revision FROM records WHERE module='payroll_batches'").all()).results;
    for(const row of payrollRows){
     const d=row.data,batch=batches.find((b:any)=>b.id===d.batch_id);
     if(!batch||batch.status==='paid')continue;
     if(!['draft','manager_review','projects_review','admin_review','finance_review','finance_approved','finance'].includes(batch.status)){lockedMonths.push(d.month);continue;}
     const before=Math.max(0,advanceCents(Number(d.salary||0)+Number(d.bonus||0)+Number(d.extra_allowance||0)+Number(d.overtime||0)-Number(d.absence_deduction||0)-Number(d.deductions||0)));
     const allocations=calculatePayrollAdvances(context,data.payroll_deduction_employee_id||data.employee_id,d.month,before,d.unscheduled_advance_deduction);
     const discount=allocations.reduce((n:number,a:any)=>n+advanceCents(a.amount),0);
     if(discount===advanceCents(d.advance_deduction)&&JSON.stringify(allocations)===JSON.stringify(d.advance_allocations||[]))continue;
     const beforeScheduled=(before-discount)/100,bank=bankAfterAdvance(Number(configuredBank??d.bank_amount??0),beforeScheduled,discount/100);
     const scheduled=calculateScheduled(data.payroll_deduction_employee_id||data.employee_id,d.month,beforeScheduled,bank);
     const net=(before-discount-advanceCents(scheduled.scheduled_deduction))/100;
     const updated={...d,...scheduled,advance_deduction:discount/100,advance_allocations:allocations,net,bank_amount:bank,cash_amount:Math.round(Math.max(0,net-bank)*100)/100,split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null,needs_review:true,review_reason:[d.review_reason,'تعديل القسط الشهري للسلفة؛ يلزم إعادة مراجعة الراتب'].filter(Boolean).join('؛ '),advance_schedule_synced_at:now};
     syncStatements.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND module='payroll' AND EXISTS(SELECT 1 FROM records WHERE id=? AND status=? AND revision=?) AND EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(JSON.stringify(updated),now,mutation,row.id,row.revision,batch.id,batch.status,batch.revision,old.id,mutation));
     if(!['draft','manager_review'].includes(batch.status)){
      const bd=JSON.parse(batch.data||'{}');
      const reopened={...bd,projects_approved_at:null,projects_approved_by:null,finance_approved_at:null,finance_approved_by:null,returned_at:now,return_note:'تعديل القسط الشهري للسلفة؛ إعادة المراجعة قبل الصرف'};
      syncStatements.push(db.prepare("UPDATE records SET status='draft',data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(JSON.stringify(reopened),now,mutation,batch.id,batch.revision,batch.status,old.id,mutation));
     }
     syncedMonths.push(d.month);
    }
   }
 }else if(kind==='set_mode'){
  if(!['auto','manual'].includes(body.schedule_mode))throw Error('اختر جدولة تلقائية أو سدادًا يدويًا');
  if(body.schedule_mode==='auto'&&(!Number(data.installments)||!data.first_month))throw Error('حدد عدد الأقساط وشهر أول قسط قبل تفعيل الجدولة');
  data.schedule_mode=body.schedule_mode;
 }else{
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<todayMonth)throw Error('حدد شهرًا حاليًا أو مستقبلًا صحيحًا');
  const endIndex=Number(month.slice(0,4))*12+Number(month.slice(5,7));
  const startIndex=Number(todayMonth.slice(0,4))*12+Number(todayMonth.slice(5,7));
  if(endIndex-startIndex>24)throw Error('لا يمكن جدولة التأجيل لأكثر من 24 شهرًا مقدمًا');
  const toMonth=n=>String(Math.floor((n-1)/12)).padStart(4,'0')+'-'+String((n-1)%12+1).padStart(2,'0');
  const requested=kind==='defer_loan'||kind==='resume'?Array.from({length:endIndex-startIndex+1},(_,i)=>toMonth(startIndex+i)):[month];
  const inPayroll=(await db.prepare("SELECT data FROM records WHERE module='payroll' AND data::jsonb->>'employee_id'=? AND data::jsonb->>'month'>=? AND data::jsonb->>'month'<=?").bind(String(data.employee_id||''),todayMonth,month).all()).results;
  const batchIds=[...new Set(inPayroll.map((r:any)=>JSON.parse(r.data||'{}').batch_id).filter(Boolean))];
  if(batchIds.length){
   const batches=(await db.prepare("SELECT id,status FROM records WHERE module='payroll_batches'").all()).results;
   if(batches.some((b:any)=>batchIds.includes(b.id)&&b.status!=='paid'))throw Error('يوجد مسير شهري منشأ للفترة المطلوبة؛ عدّل أو أجّل الخصم من المسير الحالي أولًا');
   if(kind!=='resume'&&inPayroll.some((r:any)=>{const x=JSON.parse(r.data||'{}');return !x.excluded&&Number(x.advance_deduction||0)>0&&Array.isArray(x.advance_allocations)&&x.advance_allocations.some((a:any)=>a.advance_id===old.id)}))throw Error('لا يمكن تأجيل قسط سبق خصمه بمسير معتمد');
  }
  const prior=new Set(Array.isArray(data.deferred_months)?data.deferred_months:[]);
  if(kind==='resume')requested.forEach((m:string)=>prior.delete(m));
  else requested.forEach((m:string)=>prior.add(m));
  data.deferred_months=[...prior].sort();
 }
 const res=await db.batch([
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='advances' AND revision=? AND status IN ('paid','approved','finance_approved')").bind(JSON.stringify(data),now,mutation,old.id,old.revision),
  ...syncStatements,
  db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'advance_schedule_change',now,JSON.stringify({kind,month:month||null,schedule_mode:data.schedule_mode,previous_monthly_deduction:previousAmount,monthly_deduction:data.monthly_deduction,deferred_months:data.deferred_months||[],synced_months:syncedMonths,locked_months:lockedMonths}),old.id,mutation)
 ]);
 if(!res[0].meta.changes||res.slice(1,-1).some((r:any)=>!r.meta.changes))throw Error('تم تعديل السلفة من مستخدم آخر؛ حدث الصفحة');
 return json({ok:true,synced_months:syncedMonths,locked_months:lockedMonths,deferred_months:data.deferred_months||[],schedule_mode:data.schedule_mode||'auto',monthly_deduction:data.monthly_deduction||data.installment_amount||0});
}

if(body.action==='record_opening_advance_repayment'){
 if(mod!=='repayments'||!['admin','finance','hr'].includes(u.role))throw Error('403');
 const companyName=String(body.company||'').trim();
 const employeeId=String(body.employee_id||'').trim();
 const amount=Number(body.amount);
 const paidDate=String(body.date||'').trim();
 const reference=String(body.reference||'').trim();
 if(!employeeId||!companies.includes(companyName))throw Error('حدد الموظف والشركة');
 if(!Number.isFinite(amount)||amount<=0||Math.round(amount*100)!==amount*100&&Math.abs(amount*100-Math.round(amount*100))>0.000001)throw Error('مبلغ السداد يجب أن يكون موجبًا بخانتين عشريتين كحد أقصى');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(paidDate)||Number.isNaN(Date.parse(paidDate))||paidDate>saudiDate())throw Error('تاريخ السداد غير صالح أو في المستقبل');
 if(reference.length<3||reference.length>120)throw Error('أدخل مرجع السداد الافتتاحي (3 إلى 120 حرفًا) لمنع التسجيل المكرر');
 const records=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','advances','repayments') AND company=?").bind(companyName).all()).results;
 const employee=records.find((r:any)=>r.module==='employees'&&r.id===employeeId);
 if(!employee||!visible(u,parse(employee),records.map(parse)))throw Error('الموظف غير متاح ضمن صلاحياتك');
 const repayments=records.filter((r:any)=>r.module==='repayments'&&!JSON.parse(r.data||'{}')._deleted).map((r:any)=>({id:r.id,data:JSON.parse(r.data||'{}')}));
 const loans=records.filter((r:any)=>r.module==='advances'&&['approved','paid'].includes(r.status)).map((r:any)=>({id:r.id,created_at:r.created_at,data:JSON.parse(r.data||'{}')})).filter((r:any)=>r.data.employee_id===employeeId&&!r.data._deleted).sort((a:any,b:any)=>String(a.data.date||a.created_at).localeCompare(String(b.data.date||b.created_at)));
 if(repayments.some((r:any)=>r.data._opening_employee_id===employeeId&&r.data._opening_reference===reference))throw Error('مرجع السداد الافتتاحي مسجل مسبقًا لهذا الموظف');
 const allocations=loans.map((loan:any)=>{const settled=repayments.filter((r:any)=>r.data.advance_id===loan.id).reduce((sum:number,r:any)=>sum+Number(r.data.amount||0),0);return {...loan,available:Math.max(0,Math.round((Number(loan.data.amount||0)-settled)*100)/100)}}).filter((r:any)=>r.available>0);
 const availableCents=allocations.reduce((sum:number,r:any)=>sum+Math.round(r.available*100),0);
 let remainingCents=Math.round(amount*100);
 if(!availableCents)throw Error('لا توجد سلف معتمدة أو مصروفة برصيد مستحق لهذا الموظف');
 if(remainingCents>availableCents)throw Error('السداد الافتتاحي يتجاوز المتبقي الفعلي من السلف');
 const group=crypto.randomUUID();
 const statements:any[]=[];
 let segments=0;
 for(const loan of allocations){
  if(remainingCents<=0)break;
  const part=Math.min(remainingCents,Math.round(loan.available*100));
  remainingCents-=part;
  const recordId=crypto.randomUUID();
  const repayment={advance_id:loan.id,amount:part/100,date:paidDate,code:'OPEN-'+group.slice(0,8)+'-'+(++segments),method:'opening',notes:'سداد افتتاحي سابق — '+reference,_opening_balance:true,_opening_reference:reference,_opening_employee_id:employeeId,_opening_group:group,_opening_created_by:u.email};
  statements.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'repayments',?,?,?,'draft',1,?,?,?,?)").bind(recordId,companyName,repayment.code,JSON.stringify(repayment),u.email,now,now,mutation));
 }
 statements.push(db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,group,'opening_advance_repayment',now,JSON.stringify({company:companyName,employee_id:employeeId,amount,reference,date:paidDate,allocations:segments})));
 await db.batch(statements);
 return json({ok:true,recorded:amount,allocations:segments,reference});
}

 if(body.action==='set_employee_direct_manager'){
  if(mod!=='employees'||!old||!['admin','hr'].includes(u.role)||!permittedWrite(u,'employees')||!permission(u,'employees','edit'))throw Error('403');
  const original=JSON.parse(old.data||'{}');
  if(original._archived||original._deleted)throw Error('لا يمكن تعديل مدير موظف مؤرشف أو محذوف');
  {const decisions=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations')").all()).results.map(parse);if(!isEmployeeAllocationEligible({...old,module:'employees',data:original},decisions))throw Error('الموظف غير نشط أو موقوف أو انتهت خدمته؛ حدّث القائمة');}
  const mode=String(body.direct_manager_mode||'');
  if(!['selected','project','unassigned'].includes(mode))throw Error('اختر مديرًا مباشرًا أو ارجع إلى مدير المشروع');
  let resolved:any={email:'',name:'',phone:'',directory_id:''};
  if(mode==='selected'){
   const key=String(body.manager_key||'').trim();
   const email=String(body.manager_email||'').trim().toLowerCase();
   const options=await availableEmployeeDirectManagers(db,canonicalCompany(original.working_company||old.company));
   const match=resolveDirectManagerChoice(options,key,email);
   if(!match)throw Error('المدير المباشر غير موجود ضمن المدراء المسجلين؛ حدّث القائمة');
   resolved=match;
  }else if(mode==='project'&&original.project_id){
   const project=await db.prepare("SELECT company,data FROM records WHERE id=? AND module='projects'").bind(original.project_id).first<any>();
   if(!project)throw Error('مشروع الموظف غير مسجل');
   const projectData=JSON.parse(project.data||'{}');
   if(!employeeProjectCompanyMatches(project.company,projectData._shared_companies,old.company,original.working_company))throw Error('المشروع لا يتبع شركة الموظف');
   resolved=await resolveEmployeeDirectManager(db,canonicalCompany(original.working_company||old.company),String(projectData.manager_email||''),String(projectData.manager_name||''),false);
  }
  const updated={...original};setEmployeeDirectManager(updated,resolved,mode==='selected');
  delete updated.delegated_manager_email;
  if(mode==='unassigned'){updated._direct_manager_manual=true;updated._manager_assignment_excluded=true;}
  return await db.transaction(async()=>{
  const managerUpdates=await pendingManagerUpdates(db,[{record:old,data:updated}],now,mutation);
  const result=await db.batch([
   db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?")
    .bind(JSON.stringify(updated),now,mutation,old.id,old.revision),
   ...managerUpdates,
   db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)')
    .bind(crypto.randomUUID(),u.email,old.id,'employee_direct_manager_updated',now,JSON.stringify({company:old.company,employee_id:old.id,previous_name:original.manager||'',next_name:resolved.name,previous_email:original.manager_email||'',next_email:resolved.email,manual:mode==='selected'}),old.id,mutation)
  ]);
  if(result.slice(0,1+managerUpdates.length).some((entry:any)=>entry?.meta?.changes!==1))throw Error('تغير الموظف أثناء الحفظ؛ حدّث السجل وأعد المحاولة');
  return json({ok:true,manager_name:resolved.name,manager_email:resolved.email,mode});
  });
 }
 if(body.action==='delete_project'){
 if(!permission(u,mod,body.action==='restore_employee'?'edit':'delete'))throw Error('403');
  if(mod!=='projects'||!old||u.role!=='admin')throw Error('403');
  const reason=String(body.reason||'').trim().slice(0,1000);
  if(!reason)throw Error('سبب حذف المشروع مطلوب');
  const dependentRows=(await db.prepare('SELECT id,module,company,data FROM records WHERE id<>?').bind(old.id).all()).results;
  const linked=dependentRows.find((r:any)=>{
   const data=JSON.parse(r.data||'{}');
   return !data._deleted&&(String(data.project_id||'')===old.id||Array.isArray(data.project_ids)&&data.project_ids.includes(old.id));
  });
  if(linked)throw Error('لا يمكن حذف المشروع لوجود سجلات مرتبطة به ('+linked.module+'). انقل الموظفين والمعاملات إلى مشروع آخر أولًا');
  const original=JSON.parse(old.data||'{}');
  const updated={...original,_deleted:true,_deleted_at:now,_deleted_by:u.email,_delete_reason:reason};
  const accounts=(await db.prepare('SELECT email,projects FROM members WHERE projects IS NOT NULL AND projects<>?').bind('*').all()).results;
  const statements:any[]=[db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='projects' AND revision=?")
   .bind(JSON.stringify(updated),now,mutation,old.id,old.revision)];
  for(const account of accounts){
   let scope:any=[];try{scope=JSON.parse(account.projects||'[]')}catch{}
   if(!Array.isArray(scope)||!scope.includes(old.id))continue;
   statements.push(db.prepare('UPDATE members SET projects=? WHERE email=?').bind(JSON.stringify(scope.filter((id:string)=>id!==old.id)),account.email));
  }
  statements.push(db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)')
   .bind(crypto.randomUUID(),u.email,old.id,'project_deleted',now,JSON.stringify({project:original.name||old.code,company:old.company,reason}),old.id,mutation));
  const result=await db.batch(statements);
  if(result[0]?.meta?.changes!==1)throw Error('تغير المشروع؛ حدّث السجل قبل الحذف');
  return json({ok:true,deleted:true});
 }
 if(body.action==='delete_project_manager'){
 if(!permission(u,mod,body.action==='restore_employee'?'edit':'delete'))throw Error('403');
  if(mod!=='project_managers'||!old||u.role!=='admin')throw Error('403');
  const reason=String(body.reason||'').trim().slice(0,1000);
  if(!reason)throw Error('سبب حذف سجل المدير مطلوب');
  const previous=JSON.parse(old.data||'{}');
  const email=String(previous.email||'').trim().toLowerCase();
  const related=(await db.prepare("SELECT id,module,data FROM records WHERE company=? AND module IN ('projects','employees')").bind(old.company).all()).results;
  const linked=related.find((record:any)=>{
   const data=JSON.parse(record.data||'{}');
   if(data._deleted)return false;
   if(record.module==='projects')return !!email&&String(data.manager_email||'').trim().toLowerCase()===email;
   return String(data.direct_manager_id||'')===old.id||(!!email&&String(data.manager_email||'').trim().toLowerCase()===email);
  });
  if(linked)throw Error('لا يمكن حذف مدير المشروع قبل نقل '+(linked.module==='projects'?'المشاريع':'الموظفين')+' المرتبطين به إلى مدير آخر');
  const updated={...previous,_deleted:true,_deleted_at:now,_deleted_by:u.email,_delete_reason:reason};
  const result=await db.batch([
   db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='project_managers' AND revision=?")
    .bind(JSON.stringify(updated),now,mutation,old.id,old.revision),
   db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)')
    .bind(crypto.randomUUID(),u.email,old.id,'project_manager_deleted',now,JSON.stringify({name:previous.name||'',email,company:old.company,reason}),old.id,mutation)
  ]);
  if(result[0]?.meta?.changes!==1)throw Error('تغير سجل المدير؛ حدّث الصفحة قبل الحذف');
  return json({ok:true,deleted:true});
 }
 if(body.action==='delete_draft_request'){
 if(!permission(u,mod,body.action==='restore_employee'?'edit':'delete'))throw Error('403');
  if(!['leave','advances','resignations','warnings'].includes(mod))throw Error('حذف الطلب غير متاح لهذه النافذة');
  if(!old||old.status!=='draft')throw Error('يمكن حذف الطلبات المسودة فقط؛ الطلبات المعتمدة تتطلب إجراء إلغاء رسمي');
  if(!['admin','hr'].includes(u.role)||!permittedWrite(u,mod)||!permission(u,mod,'edit'))throw Error('403');
  const previous=JSON.parse(old.data);
  const updated={...previous,_deleted:true,_deleted_at:now,_deleted_by:u.email};
  const result=await db.batch([
   db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module=? AND status='draft' AND revision=?").bind(JSON.stringify(updated),now,mutation,old.id,mod,old.revision),
   db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'draft_request_deleted',now,JSON.stringify({module:mod,company:old.company,employee_id:previous.employee_id||null}),old.id,mutation)
  ]);
  if(!result[0].meta.changes)throw Error('تغير الطلب؛ حدّث الصفحة قبل الحذف');
  return json({ok:true,deleted:true});
 }
 if(body.action==='approve_advance_finance')throw Error('تم إلغاء مرحلة المالية المنفصلة؛ يعتمد المدير العام السلفة ويقيدها مباشرة في سجل الموظف');
 if(body.action==='gm_approve_advance'||body.action==='disburse'){
 // The GM and named finance officer can finalize administratively approved advances; historical finance-approved rows remain supported.
 if(mod!=='advances'||!old||!isRequestFinanceActor(u)||!['approved','finance_approved'].includes(old.status))throw Error('السلفة قيد العمل حتى اكتمال اعتمادها الإداري، ويعتمد صرفها المدير العام أو مسؤول المالية المخول فقط');
 const source=JSON.parse(old.data||'{}');
 const reference='ADV-'+String(old.code||old.id).replace(/[^\p{L}\p{N}-]/gu,'').slice(0,40);
 if(!(Number(source.amount)>0)||!Number.isFinite(Number(source.amount)))throw Error('مبلغ السلفة غير صالح للاعتماد');
 const employee=await db.prepare("SELECT id,company,data,revision FROM records WHERE id=? AND module='employees'").bind(String(source.employee_id||'')).first<any>();
 if(!employee)throw Error('سجل الموظف المستفيد غير موجود');
 if(!visible(u,parse({...employee,module:'employees'}),[]))throw Error('سجل الموظف خارج نطاق صلاحياتك');
 const employeeData=JSON.parse(employee.data||'{}');
 if(employeeData._archived||employeeData._deleted)throw Error('لا يجوز اعتماد سلفة لموظف مؤرشف أو محذوف');
 const existingLedger=Array.isArray(employeeData.advance_disbursement_ledger)?employeeData.advance_disbursement_ledger:[];
 if(existingLedger.some((entry:any)=>String(entry.advance_id)===String(old.id)))throw Error('تم قيد هذه السلفة مسبقاً في حساب الموظف');
 const amount=Math.round(Number(source.amount)*100)/100;
 const entry={advance_id:old.id,amount,reference,approved_at:now,approved_by:u.email,company:old.company,project_id:source.project_id||employeeData.project_id||''};
 const updatedEmployee={...employeeData,advance_disbursement_ledger:[...existingLedger,entry],advance_total_received:Math.round((Number(employeeData.advance_total_received||0)+amount)*100)/100,last_advance_receipt_reference:reference,last_advance_receipt_at:now};
 const retroMonth=await validateAdvanceRetroMonth(db,String(source.payroll_deduction_employee_id||source.employee_id||''),String(source.first_month||''),saudiDate().slice(0,7));
 const data={...source,retro_payroll_month:retroMonth?source.first_month:null,payment_reference:reference,paid_at:now,paid_by:u.email,final_approved_at:now,final_approved_by:u.email,...(u.role==='admin'?{gm_approved_at:now,gm_approved_by:u.email}:{finance_approved_at:now,finance_approved_by:u.email}),advance_receipt_no:reference,advance_receipt_date:saudiDate(),advance_receipt_amount:amount,approval_accounting_type:u.role==='admin'?'general_manager_direct':'authorized_finance_direct',advance_recorded_in_employee_ledger:true};
 const paidLoans=(await db.prepare("SELECT * FROM records WHERE module='advances' AND status='paid'").all()).results.map(parse).filter((r:any)=>!r.data?._deleted);
 const repayments=(await db.prepare("SELECT * FROM records WHERE module='repayments'").all()).results.map(parse).filter((r:any)=>!r.data?._deleted);
 const sums=new Map();
 for(const payment of repayments)sums.set(payment.data.advance_id,(sums.get(payment.data.advance_id)||0)+advanceCents(payment.data.amount));
 const context={loans:[...paidLoans,{...old,status:'paid',data}],sums};
 const calculateScheduled=await scheduledDeductionContext(db);
 const batches=(await db.prepare("SELECT id,status FROM records WHERE module='payroll_batches'").all()).results;
 const drafts=new Set(batches.filter((b:any)=>['draft','manager_review'].includes(b.status)).map((b:any)=>b.id));
 const payrollRows=(await db.prepare("SELECT * FROM records WHERE module='payroll'").all()).results;
 const synced:any[]=[];
 const statements=[
  db.prepare("UPDATE records SET data=?,status='paid',revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status IN ('approved','finance_approved')")
    .bind(JSON.stringify(data),now,mutation,old.id,old.revision),
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND company=? AND revision=?")
    .bind(JSON.stringify(updatedEmployee),now,mutation,employee.id,employee.company,employee.revision)
 ];
 for(const row of payrollRows){
  const current=JSON.parse(row.data||'{}');
  if(current.employee_id!==data.employee_id||current.excluded||!drafts.has(current.batch_id))continue;
  const month=String(current.month||'');
  const gross=Number(current.salary||0)+Number(current.bonus||0)+Number(current.extra_allowance||0)+Number(current.overtime||0);
  const beforeLoan=Math.max(0,Math.round((gross-Number(current.absence_deduction||0)-Number(current.deductions||0))*100));
  const allocations=calculatePayrollAdvances(context,data.payroll_deduction_employee_id||data.employee_id,month,beforeLoan,current.unscheduled_advance_deduction);
  const discount=allocations.reduce((sum:number,a:any)=>sum+advanceCents(a.amount),0);
  const previousDiscount=advanceCents(current.advance_deduction);
  if(discount===previousDiscount&&JSON.stringify(allocations)===JSON.stringify(current.advance_allocations||[]))continue;
  const beforeScheduled=(beforeLoan-discount)/100;
  const bank=bankAfterAdvance(Number(employeeData.bank_amount??current.bank_amount??0),beforeScheduled,discount/100);
  const scheduled=calculateScheduled(data.payroll_deduction_employee_id||data.employee_id,month,beforeScheduled,bank);
  const net=(beforeLoan-discount-advanceCents(scheduled.scheduled_deduction))/100;
  const updated={...current,...scheduled,advance_deduction:discount/100,advance_allocations:allocations,net,
    bank_amount:bank,cash_amount:Math.round(Math.max(0,net-bank)*100)/100,split_confirmed:false,
    manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,
    reviewed_by:null,reviewed_at:null,needs_review:true,
    review_reason:[current.review_reason,'تحديث تلقائي لقسط السلفة بعد توثيق صرفها؛ تجب مراجعة توزيع الراتب'].filter(Boolean).join('؛ '),
    advance_schedule_synced_at:now};
  statements.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=?")
  .bind(JSON.stringify(updated),now,mutation,row.id,row.revision));
  synced.push({row_id:row.id,month,discount:discount/100});
 }
 statements.push(db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)')
 .bind(crypto.randomUUID(),u.email,old.id,'record_disbursement',now,JSON.stringify({reference,payroll_synced:synced,employee_id:employee.id,amount,approved_by:u.email,approver_role:u.role}),old.id,mutation));
 const result=await db.batch(statements);
 if(result.slice(0,-1).some((v:any)=>!v.meta?.changes))throw Error('تغير سجل السلفة أو مسير الرواتب أثناء الحفظ؛ حدّث الصفحة ثم أعد المحاولة');
 const existingPayrollMonths=payrollRows.filter((row:any)=>{const d=JSON.parse(row.data||'{}');return String(d.employee_id)===String(data.employee_id)&&!d.excluded;}).map((row:any)=>{const d=JSON.parse(row.data||'{}');return {month:String(d.month||''),batch_id:d.batch_id,status:batches.find((b:any)=>b.id===d.batch_id)?.status||'unknown'};});
 const nextMonth=String(data.first_month||saudiDate().slice(0,7));
 return json({ok:true,status:'paid',employee_id:employee.id,receipt_no:reference,payroll_synced:synced.length,first_deduction_month:nextMonth,open_payroll_updated:synced,existing_payroll_months:existingPayrollMonths.filter((x:any)=>x.month>=nextMonth).slice(0,12),note:synced.length?'تم تحديث المسير المفتوح ويحتاج مراجعة جديدة قبل الصرف':'تم قيد السلفة؛ سيُحسب القسط عند توليد المسير القادم أو مزامنة مسير مفتوح. المسيرات المعتمدة لا تُعدل تلقائياً'});
}

if(body.action==='leave_dues_workflow'){
 if(mod!=='leave_dues'||!old)throw Error('بيان مستحقات الإجازة غير موجود');
 const decision=String(body.decision||'');
 const state=old.status;
 const details=JSON.parse(old.data||'{}');
 const canSubmit=permittedWrite(u,'leave_dues')&&permission(u,'leave_dues','edit');
 const isDirector=u.role==='projects_director'||u.role==='admin';
 const isFinance=isRequestFinanceActor(u)&&permission(u,'leave_dues','approve');
 const isAssignedFinance=isFinance&&String(u.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email;
 let next='';
 if(decision==='submit'&&state==='draft'&&canSubmit)next='projects_director';
 else if(decision==='approve'&&state==='projects_director'&&isDirector&&permission(u,'leave_dues','approve'))next='finance';
 else if(decision==='return'&&state==='projects_director'&&isDirector&&permission(u,'leave_dues','approve'))next='draft';
 else if(decision==='reject'&&state==='projects_director'&&isDirector&&permission(u,'leave_dues','approve'))next='rejected';
 else if(decision==='finance_approve'&&['finance','approved'].includes(state)&&isAssignedFinance)next='finance_approved';
 else if(decision==='pay'&&state==='finance_approved'&&isFinance&&details.dues_approval?.finance_at&&details.dues_approval?.finance_by===requestApprovalOwners.finance.email)next='paid';
 else throw Error('لا تملك صلاحية القرار أو أن البيان ليس في مرحلة الاعتماد المناسبة');
 const reason=String(body.note||'').trim().slice(0,1000);
 if(['return','reject'].includes(decision)&&!reason)throw Error('أدخل سبب الإعادة أو الرفض');
 const reference=String(body.reference||'').trim();
 const method=String(body.method||'bank');
 if(decision==='pay'&&(reference.length<3||reference.length>200||!['bank','cash'].includes(method)))throw Error('أدخل مرجع الصرف وطريقته قبل اعتماد الصرف');
 if(!details.leave_id)throw Error('بيان المستحقات غير مرتبط بطلب إجازة');
 const leave=await db.prepare("SELECT status,company,data FROM records WHERE module='leave' AND id=?").bind(String(details.leave_id)).first<any>();
 if(!leave||leave.company!==old.company||leave.status!=='approved')throw Error('يجب أن يرتبط المستحق بطلب إجازة معتمد من نفس الشركة');
 if(details.awaiting_leave_approval)throw Error('راجع مسودة المستحقات واحفظها بعد اعتماد الإجازة قبل إرسالها');
 if(!Number.isFinite(Number(details.net))||Number(details.net)<0)throw Error('صافي المستحقات غير صالح');
 const tracking=details.dues_approval&&typeof details.dues_approval==='object'?details.dues_approval:{};
 if(decision==='submit')details.dues_approval={...tracking,submitted_by:u.email,submitted_at:now};
 if(decision==='finance_approve')details.dues_approval={...tracking,finance_at:now,finance_by:requestApprovalOwners.finance.email,finance_name:requestApprovalOwners.finance.name};
 if(decision==='approve')details.dues_approval={...tracking,director_by:u.email,director_at:now,director_name:magdiProjectManagerName};
 if(decision==='return'||decision==='reject')details.dues_approval={...tracking,decision_by:u.email,decision_at:now,decision_reason:reason,...(decision==='return'?{director_by:null,director_at:null}:{})};
 if(decision==='pay'){details.payment_reference=reference;details.payment_method=method;details.paid_at=now;details.paid_by=u.email;}
 // Atomically record approved payouts in the employee's monetary ledger, not the leave-days balance.
 const employeeId=String(JSON.parse(leave.data||'{}').employee_id||'');
 let employeeLedgerStatement:any=null;
 if(decision==='pay'){
  if(!employeeId)throw Error('طلب الإجازة غير مرتبط بموظف؛ لا يمكن توثيق الصرف');
  const employeeRecord=await db.prepare("SELECT id,data,revision FROM records WHERE id=? AND module='employees' AND company=?").bind(employeeId,old.company).first<any>();
  if(!employeeRecord)throw Error('سجل الموظف المستفيد غير موجود في الشركة');
  const employeeData=JSON.parse(employeeRecord.data||'{}');
  const paidAmount=Math.round(Number(details.net)*100)/100;
  const ledger=Array.isArray(employeeData.leave_payment_ledger)?employeeData.leave_payment_ledger:[];
  if(ledger.some((entry:any)=>String(entry.dues_id)===String(old.id)))throw Error('تم تسجيل صرف هذه المستحقات سابقًا في رصيد الموظف');
  const ledgerEntry={dues_id:old.id,leave_id:details.leave_id,amount:paidAmount,reference,method,at:now,by:u.email};
  const updatedEmployee={...employeeData,leave_payment_ledger:[...ledger,ledgerEntry],leave_dues_paid_total:Math.round((Number(employeeData.leave_dues_paid_total||0)+paidAmount)*100)/100,last_leave_payment_amount:paidAmount,last_leave_payment_at:now,last_leave_payment_reference:reference};
  employeeLedgerStatement=db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND company=? AND revision=?")
    .bind(JSON.stringify(updatedEmployee),now,mutation,employeeId,old.company,employeeRecord.revision);
 }
 const result=await db.batch([
  db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=?").bind(next,JSON.stringify(details),now,mutation,old.id,old.revision,state),
  ...(employeeLedgerStatement?[employeeLedgerStatement]:[]),
  db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'leave_dues_'+decision,now,JSON.stringify({from:state,to:next,reason,reference:decision==='pay'?reference:undefined,amount:details.net}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes||(employeeLedgerStatement&&!result[1]?.meta?.changes))throw Error('لم يكتمل حفظ مستحقات الإجازة ورصيد الموظف؛ أعد تحديث السجلات وتحقق من مرجع الصرف');
 return json({ok:true,status:next,employee_id:decision==='pay'?employeeId:undefined,employee_ledger_updated:decision==='pay'});
}
if(body.action==='return_rejected_leave_to_manager'){
 if(mod!=='leave'||!old)throw Error('403');
 const details=JSON.parse(old.data||'{}');
 if(!canReopenRejectedLeave(u,{...old,data:details}))throw Error('لا يمكن إرجاع الطلب المرفوض في حالته الحالية');
 const reason=String(body.note||'').trim();if(!reason||reason.length>2000)throw Error('أدخل سبب الإرجاع (حتى 2000 حرف)');
 const directory=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
 const employee=directory.find(r=>r.module==='employees'&&r.id===details.employee_id);
 if(!employee||employee.data?._deleted||employee.data?._archived||canonicalCompany(employee.company)!==canonicalCompany(old.company))throw Error('راجع ربط الموظف بالطلب');
 const assignment=employeeManagerAssignment(employee,directory);
 if(!assignment.email)throw Error('يجب تخصيص مدير مباشر نشط أولًا');
 const manager=await db.prepare('SELECT email,role,is_active,companies,projects,username,employee_id FROM members WHERE lower(email)=?').bind(assignment.email).first<any>();
 if(!manager||manager.is_active===false||!isAuthorizedProjectManagerAccount(manager)||!managerRegisterIncludes(manager,employee,assignment))throw Error('المدير المباشر لا يملك حسابًا فعالًا ضمن تخصيص الموظف');
 const returned=reopenRejectedLeave({...old,data:details},u,reason,now,{email:assignment.email,name:assignment.directName||manager.username});
 const result=await db.batch([
  db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='leave' AND status='rejected' AND revision=? AND NOT EXISTS(SELECT 1 FROM records child WHERE child.module IN ('leave_dues','returns') AND child.data::jsonb->>'leave_id'=? AND COALESCE(child.data::jsonb->>'_deleted','false')<>'true')").bind(returned.status,JSON.stringify(returned.data),now,mutation,old.id,old.revision,old.id),
  db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'return_rejected_leave_to_manager',now,JSON.stringify({return_review:returned.review,previous_tracking:details.approval_tracking||{}}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('لا يمكن الإرجاع لوجود مستحقات أو مباشرة مرتبطة أو لتغير الطلب');
 return json({ok:true,status:returned.status});
}
if(body.action==='reject_leave_request'){
 if(mod!=='leave'||!old)throw Error('403');
 const details=JSON.parse(old.data||'{}');
 if(!leaveAdministrativeActions(u,{...old,data:details}).reject)throw Error('لا يمكن رفض هذا الطلب في حالته الحالية أو خارج صلاحياتك');
 const reason=String(body.note||'').trim();
 if(!reason||reason.length>2000)throw Error('أدخل سبب الرفض (حتى 2000 حرف)');
 const returned=requestReturnToPrevious(old.status,details,u,reason,now);
  const updated=returned.data;
 const result=await db.batch([
  db.prepare(`UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='leave' AND status=? AND revision=?
   AND NOT EXISTS(SELECT 1 FROM records child WHERE child.module IN ('leave_dues','returns') AND child.data::jsonb->>'leave_id'=? AND COALESCE(child.data::jsonb->>'_deleted','false')<>'true')`).bind(returned.status,JSON.stringify(updated),now,mutation,old.id,old.status,old.revision,old.id),
  db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'transition',now,JSON.stringify({from:old.status,to:returned.status,note:reason,administrative_rejection:true,return_review:returned.review,previous_tracking:returned.previous_tracking}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('تعذر الرفض لوجود مستحقات أو مباشرة مرتبطة أو لتغير الطلب؛ حدّث السجل وراجع الارتباطات');
 return json({ok:true});
}
if(body.action==='delete_leave_request'){
 if(mod!=='leave'||!old||!['admin','hr'].includes(u.role)||!permittedWrite(u,mod)||!permission(u,mod,'delete'))throw Error('403');
 const details=JSON.parse(old.data||'{}');
 if(old.status==='paid'||details.paid_at||details.payment_reference||details.actual_return||details.return_record_id)throw Error('الإجازة مرتبطة بصرف أو مباشرة مسجلة');
 if(!leaveAdministrativeActions(u,{...old,data:details}).remove)throw Error('الحذف غير متاح في حالة هذا الطلب أو خارج صلاحياتك');
 const updated={...details,_deleted:true,_deleted_at:now,_deleted_by:u.email,_previous_status:old.status};
 const sql=`UPDATE records SET status='cancelled',data=?,revision=revision+1,updated_at=?,mutation=?
 WHERE id=? AND module='leave' AND revision=? AND status=?
 AND NOT EXISTS (SELECT 1 FROM records child WHERE child.module IN ('leave_dues','returns')
 AND child.data::jsonb->>'leave_id'=? AND COALESCE(child.data::jsonb->>'_deleted','false')<>'true')`;
 const result=await db.batch([
  db.prepare(sql).bind(JSON.stringify(updated),now,mutation,old.id,old.revision,old.status,old.id),
  db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'leave_request_deleted',now,JSON.stringify({company:old.company,previous_status:old.status}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('تعذر الحذف لوجود بيان مستحقات أو محضر مباشرة مرتبط، أو لتغير الطلب. حدّث السجل.');
 return json({ok:true,deleted:true});
}
if(body.action==='amend_approved_leave'){
 if(mod!=='leave'||!old||u.role!=='admin'||!permittedWrite(u,mod)||!permission(u,mod,'edit'))throw Error('403');
 const reason=String(body.reason||'').trim();
 if(!reason||reason.length>1000)throw Error('أدخل سبب التعديل الموثق في حدود 1000 حرف');
 return await db.transaction(async()=>{
  const fresh=await db.prepare("SELECT * FROM records WHERE id=? AND module='leave' AND status='approved' AND revision=?").bind(old.id,old.revision).first();
  if(!fresh)throw Error('تغير الطلب أو لم يعد معتمدًا؛ حدّث السجل');
  const previous=JSON.parse(fresh.data||'{}');
  if(previous._deleted||previous._archived)throw Error('الطلب غير متاح للتعديل');
  const raw=body.changes||{};
  // No reassignment, status, financial ledger, approvals or return fields from the client.
  const materialFields=['leave_type','leave_payment','start','end','holiday_policy','holiday_dates','ticket','ticket_due_date','last_work_day'];
  const administrativeFields=['contact_phone','replacement','request_date','last_return','conduct','other_reason','notes'];
  const patch:any={};
  for(const key of [...materialFields,...administrativeFields]){
   if(!Object.hasOwn(raw,key))continue;
   if(typeof raw[key]!=='string'||raw[key].length>4000)throw Error('بيانات التعديل غير صالحة');
   patch[key]=raw[key].trim();
  }
  const material=materialFields.some(k=>Object.hasOwn(patch,k)&&String(previous[k]??'')!==patch[k]);
  let next={...previous,...patch};
  for(const k of ['request_date','last_return','last_work_day'])if(next[k]&&(!/^\d{4}-\d{2}-\d{2}$/.test(next[k])||!Number.isFinite(Date.parse(next[k]))||new Date(next[k]).toISOString().slice(0,10)!==next[k]))throw Error('أدخل تاريخًا صحيحًا');
  const dues=(await db.prepare("SELECT * FROM records WHERE module='leave_dues' AND data::jsonb->>'leave_id'=?").bind(fresh.id).all()).results.map(parse).filter(r=>!r.data._deleted&&!r.data._archived);
  const employeeRecord=await db.prepare("SELECT * FROM records WHERE module='employees' AND id=? AND company=?").bind(previous.employee_id,fresh.company).first();
  if(!employeeRecord)throw Error('سجل الموظف غير موجود');
  const employee=JSON.parse(employeeRecord.data||'{}');
  const paidDues=dues.some(r=>r.status==='paid'||r.data.paid_at||r.data.payment_reference)||Boolean((Array.isArray(employee.leave_payment_ledger)?employee.leave_payment_ledger:[]).some(x=>x.leave_id===fresh.id));
  const commands=[];
  let duesReset=0,payrollReview=0,payrollRecalculated=0;
  if(material){
   if(paidDues)throw Error('تم صرف مستحقات الإجازة؛ يسمح بتعديل الملاحظات والبيانات الإدارية فقط. التصحيح المالي يتطلب تسوية مستقلة');
   const datesChanged=String(next.start||'')!==String(previous.start||'')||String(next.end||'')!==String(previous.end||'');
   const linkedReturn=previous.return_record_id||previous.actual_return||await db.prepare("SELECT id FROM records WHERE module='returns' AND data::jsonb->>'leave_id'=? AND COALESCE(data::jsonb->>'_deleted','false')<>'true' LIMIT 1").bind(fresh.id).first();
   // Reclassify the same leave period without changing the recorded actual return.
   // A change to the approved dates, however, requires the return to be corrected explicitly.
   if(linkedReturn&&datesChanged)throw Error('توجد مباشرة مسجلة؛ لا يمكن تغيير تاريخ بداية أو نهاية الإجازة قبل تصحيح المباشرة. يمكن تعديل نوع الإجازة مع إبقاء التاريخين.');

   next.holiday_policy=next.holiday_policy||'include';
   if(next.leave_type==='annual'&&!['paid','unpaid'].includes(next.leave_payment))throw Error('اختر إجازة سنوية مدفوعة أو غير مدفوعة');
   const charged=leaveChargedDays(next.start,next.end,next.holiday_dates||'',next.holiday_policy);
   if(charged===null||charged<1)throw Error('راجع فترة الإجازة والعطلات');
   const normalized=normalize('leave',{company:fresh.company,data:{...next,days:charged}});
   next={...previous,...Object.fromEntries([...materialFields,...administrativeFields,'days','unpaid_days','paid_days','balance_deducted','expected_return'].map(k=>[k,normalized[k]]))};
   if(next.last_work_day&&next.last_work_day>=next.start&&(datesChanged||Object.hasOwn(patch,'last_work_day')))throw Error('آخر يوم عمل يجب أن يسبق بداية الإجازة؛ صحح التاريخ ثم احفظ');
   if(next.leave_type==='annual'&&next.leave_payment==='paid'){
    const entitlement=leaveEntitlement(employee);
    const used=await usedAnnualLeave(db,previous.employee_id,fresh.company,employee.leave_restart_date||'',fresh.id);
    if(entitlement===null||leaveBalanceCharge(next,employee.leave_restart_date||'')>Math.max(0,Math.floor(entitlement-used+1e-8)))throw Error('رصيد الإجازة غير كافٍ بعد استبعاد المدة القديمة');
    delete next.annual_balance_pending;
   }
   if(next.leave_type==='umrah')await assertUmrahAvailable(db,previous.employee_id,next.start,fresh.id);
   if(next.leave_type==='sick'){
    const files=await db.prepare("SELECT count(*) n FROM files WHERE record_id=?").bind(fresh.id).first();
    if(!Number(files?.n)||body.medical_verified!==true)throw Error('يجب إرفاق المستند الطبي وتأكيد مراجعته');
   }
   // Reject overlapping active approved leave intervals for the same employee.
   const otherLeaves=(await db.prepare("SELECT id,data FROM records WHERE module='leave' AND status='approved' AND data::jsonb->>'employee_id'=?").bind(previous.employee_id).all()).results;
   if(otherLeaves.some(r=>{const d=JSON.parse(r.data);return r.id!==fresh.id&&!d._deleted&&!d._archived&&d.start<=next.end&&d.end>=next.start}))throw Error('الفترة الجديدة تتداخل مع إجازة معتمدة أخرى');
   const from=[String(previous.start||next.start),String(next.start)].sort()[0].slice(0,7),to=[String(previous.end||next.end),String(next.end)].sort().at(-1).slice(0,7);
   const payroll=(await db.prepare("SELECT p.*,b.status AS batch_status FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id' AND b.module='payroll_batches' WHERE p.module='payroll' AND p.data::jsonb->>'employee_id'=? AND p.data::jsonb->>'month' BETWEEN ? AND ?").bind(previous.employee_id,from,to).all()).results.map(parse).filter(r=>!r.data.excluded&&!r.data._deleted&&!r.data._archived);
   if(payroll.some(r=>r.status==='paid'||r.data.paid_at||individualFinanceReserved(r)||r.data.manager_projects_sent_at||r.data.projects_basket_approved_at||!['draft','manager_review'].includes(r.batch_status)))throw Error('توجد رواتب معتمدة أو مرسلة أو مصروفة للفترة المتأثرة؛ أعد غير المصروف للمراجعة أو وثّق التسوية المالية أولًا');
   const paidDays=next.leave_type==='annual'?Math.max(0,Number(next.days)-Number(next.unpaid_days||0)):next.leave_type==='unpaid'?0:Number(next.days);
   for(const r of dues){
    if(r.status==='rejected')continue;
    const d=r.data,travel=next.ticket==='no'?0:Number(d.travel_amount||0);
    const net=Math.round((Number(d.salary_basis||0)/30*paidDays+travel+Number(d.other_amount||0)-Number(d.deductions||0))*100)/100;
    if(!Number.isFinite(net)||net<0)throw Error('راجع خصومات مستحقات الإجازة قبل تعديل المدة');
    const revised={...d,days:paidDays,travel_amount:travel,net,awaiting_leave_approval:false,dues_approval:{},leave_amended_at:now,leave_amended_by:u.email};
    commands.push(db.prepare("UPDATE records SET status='draft',data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=?").bind(JSON.stringify(revised),now,mutation,r.id,r.revision,r.status));
    commands.push(db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,r.id,'leave_dues_recalculated_after_amendment',now,JSON.stringify({leave_id:fresh.id,old_days:d.days,new_days:paidDays,old_net:d.net,new_net:net,previous_status:r.status,previous_approval:d.dues_approval||null,reason}),r.id,mutation));
    duesReset++;
   }
   const attendance=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND json_extract(data,'$.employee_id')=?) OR (module='employees' AND id=?)").bind(previous.employee_id,previous.employee_id).all()).results.map(parse);
   const corrected=attendance.map(r=>r.id===fresh.id?{...r,data:next}:r);
   for(const r of payroll){
    const d=r.data;
    const beforeAttendance=payrollAttendanceFromRecords(attendance,previous.employee_id,d.month);
    const afterAttendance=payrollAttendanceFromRecords(corrected,previous.employee_id,d.month);
    const recorded=Number(d.return_absence_days??(d.return_to_work_at?d.absence_days:0));
    const absence=Number(d.absence_days||0),wage=Number(d.salary||0),oldDeduction=Number(d.absence_deduction||0),delta=afterAttendance.absence_days-beforeAttendance.absence_days;
    let payrollPatch:any={},adjusted=false;
    // Only change a deduction when the old automatically recorded days and wage formula agree exactly.
    // Keep other manual days, loans, scheduled deductions and the historical project intact.
    // Allocation-heavy payrolls must be explicitly synchronized before final approval.
    const hasFinancialAllocations=Number(d.advance_deduction||0)!==0||Number(d.scheduled_deduction||0)!==0||(d.advance_allocations||[]).length>0||(d.scheduled_deduction_allocations||[]).length>0;
    if(delta!==0&&Number.isFinite(recorded)&&recorded===beforeAttendance.absence_days&&absence>=recorded&&Number.isFinite(wage)&&wage>=0&&Math.round(oldDeduction*100)===Math.round(salaryAbsenceDeduction(wage,absence,d.month)*100)&&!hasFinancialAllocations){
     const newDays=Math.min(payrollMonthDays(d.month),Math.max(0,absence+delta));
     const deduction=salaryAbsenceDeduction(wage,newDays,d.month),net=Math.round((Number(d.net)+oldDeduction-deduction)*100)/100;
     const bank=Math.min(net,Math.max(0,Number(d.bank_amount||0)));
     if(Number.isFinite(net)&&net>=0&&Number.isFinite(bank)){
      payrollPatch={absence_days:newDays,absence_deduction:deduction,return_absence_days:afterAttendance.absence_days,return_payable_days:payrollMonthDays(d.month)-newDays,return_parts:afterAttendance.return_parts,return_unpaid_leave_days:afterAttendance.return_parts.reduce((n,x)=>n+Number(x.unpaid_leave_days||0),0),return_late_days:afterAttendance.return_parts.reduce((n,x)=>n+Number(x.late_days||0),0),net,bank_amount:bank,cash_amount:Math.round((net-bank)*100)/100,method:bank===0&&net>0?'cash':bank<net?'mixed':'bank'};
      adjusted=true;payrollRecalculated++;
     }
    }
    const oldReason=adjusted?String(d.review_reason||'').split('؛').map(x=>x.trim()).filter(x=>x&&!['الكاش غير كافٍ أو الصافي سالب','يجب تصحيح توزيع الصرف قبل الاعتماد'].includes(x)).join('؛ '):d.review_reason;
    const revised={...d,...payrollPatch,split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_at:null,reviewed_by:null,needs_review:true,review_reason:[oldReason,adjusted?'تصحيح خصم الإجازة المعتمدة؛ يلزم إعادة المراجعة':'تغير طلب إجازة معتمد؛ يلزم مزامنة الغياب وإعادة المراجعة'].filter(Boolean).join('؛ '),leave_amendment_review_at:now};
    commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?").bind(JSON.stringify(revised),now,mutation,r.id,r.revision));
    commands.push(db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,r.id,'payroll_review_after_leave_amendment',now,JSON.stringify({leave_id:fresh.id,month:d.month,amounts_preserved:!adjusted,previous_absence:absence,current_absence:revised.absence_days,previous_deduction:oldDeduction,current_deduction:revised.absence_deduction,previous_net:d.net,current_net:revised.net}),r.id,mutation));
    payrollReview++;
   }
  }
  const changed=Object.keys(next).filter(k=>JSON.stringify(next[k])!==JSON.stringify(previous[k]));
  if(!changed.length)return json({ok:true,unchanged:true,dues_reset:0,payroll_review:0});
  const before=Object.fromEntries(changed.map(k=>[k,previous[k]??null])),after=Object.fromEntries(changed.map(k=>[k,next[k]??null]));
  next._last_approved_amendment={at:now,by:u.email,reason,fields:changed};
  const result=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='leave' AND revision=? AND status='approved'").bind(JSON.stringify(next),now,mutation,fresh.id,fresh.revision),
   db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,fresh.id,'approved_leave_amended',now,JSON.stringify({reason,before,after,dues_reset:duesReset,payroll_review:payrollReview,payroll_recalculated:payrollRecalculated,paid_amounts_preserved:true}),fresh.id,mutation),...commands]);
  if(result.some(r=>r.meta?.changes!==1))throw Error('تغيرت السجلات المرتبطة؛ أعد فتح الطلب قبل الحفظ');
  return json({ok:true,dues_reset:duesReset,payroll_review:payrollReview,payroll_recalculated:payrollRecalculated});
 });
}
if(body.action==='amend_suspension'){
 const grants=typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{};
 if(mod!=='work_suspensions'||!old||!permittedWrite(u,mod)||(u.role!=='admin'&&grants['approved_suspension:edit']!==true))throw Error('403');
 const previous=JSON.parse(old.data||'{}');
 if(old.status!=='approved'||previous._deleted||previous._archived)throw Error('التعديل متاح لقرار إيقاف ساري فقط');
 const changes:any={};
 for(const field of ['date','last_work_day','start_date','notes','salary_instruction']){
  if(typeof body[field]!=='string')throw Error('بيانات القرار غير مكتملة');
  changes[field]=body[field].trim();
 }
 for(const day of [changes.date,changes.last_work_day,changes.start_date]){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)throw Error('أدخل تاريخًا صحيحًا');
 }
 if(changes.last_work_day>=changes.start_date)throw Error('تاريخ آخر يوم عمل يجب أن يسبق بداية الإيقاف');
 if(!changes.notes||changes.notes.length>5000||changes.salary_instruction.length>5000)throw Error('أكمل نص الخطاب في حدود ٥٠٠٠ حرف لكل حقل');
 if(body.salary_treatment!==undefined&&body.salary_treatment!==(previous.salary_treatment||'')){
  if(u.role!=='admin'||!['paid','unpaid','through_last_work_day'].includes(body.salary_treatment))throw Error('تحديد معاملة الراتب للقرار المعتمد من صلاحية المدير العام');
  changes.salary_treatment=body.salary_treatment;
 }
 const before=Object.fromEntries(Object.keys(changes).map(k=>[k,previous[k]||'']));
 if(Object.keys(changes).every(k=>changes[k]===before[k]))return json({ok:true});
 const result=await db.batch([
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='work_suspensions' AND status='approved' AND revision=?").bind(JSON.stringify({...previous,...changes,salary_review_required:true}),now,mutation,old.id,old.revision),
  db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'amend_suspension',now,JSON.stringify({before,after:changes}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('تغير القرار؛ حدّث الصفحة قبل إعادة التعديل');
 const payroll_synced=await syncSuspensionPayroll(previous.employee_id,now,u.email,mutation);
 return json({ok:true,payroll_synced});
}
if(body.action==='delete_suspension_request'){
 if(mod!=='work_suspensions'||!old||!permittedWrite(u,mod)||!permission(u,mod,'delete'))throw Error('403');
 if(!['draft','rejected'].includes(old.status))throw Error('لا يمكن حذف قرار إيقاف معتمد أو مرفوع يؤثر في تاريخ الرواتب');
 const details={...JSON.parse(old.data),_deleted:true,_deleted_at:now,_deleted_by:u.email};
 const result=await db.batch([
  db.prepare('UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module=? AND revision=? AND status=?').bind(JSON.stringify(details),now,mutation,old.id,mod,old.revision,old.status),
  db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'suspension_request_deleted',now,JSON.stringify({status:old.status,company:old.company}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('تغير الطلب؛ حدّث الصفحة قبل الحذف');
 return json({ok:true,deleted:true});
}
if(body.action==='transition'&&mod==='terminations'){
 if(!old||!['admin','hr'].includes(u.role)||u.is_active===false||!permittedRead(u,mod)||!permission(u,mod,'approve'))throw Error('403');
 if(!['draft','returned','project_manager','projects_director','hr','finance'].includes(old.status)||String(body.decision||'approve')!=='approve')throw Error('الإجراء غير متاح في الحالة الحالية');
 const details=JSON.parse(old.data||'{}');
 if(details._deleted||details._archived||!details.employee_id||!String(details.notes||'').trim())throw Error('راجع الموظف وسبب إنهاء الخدمة');
 const date=String(details.date||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('حدد تاريخ إنهاء الخدمة الصحيح');
 return await db.transaction(async()=>{
 const employee=await db.prepare("SELECT * FROM records WHERE id=? AND module='employees'").bind(String(details.employee_id)).first();
 if(!employee||!visible(u,parse(employee),[])||canonicalCompany(employee.company)!==canonicalCompany(old.company))throw Error('سجل الموظف غير موجود أو خارج نطاق الصلاحيات');
 const ed=JSON.parse(employee.data||'{}');
 if(ed._deleted||ed._archived||ed.hire_date&&date<ed.hire_date)throw Error('راجع حالة الموظف وتاريخ التعيين');
 if(details.resignation_id){const resignation=await db.prepare("SELECT data FROM records WHERE module='resignations' AND (id=? OR code=?) AND status='approved'").bind(details.resignation_id,details.resignation_id).first();if(!resignation||JSON.parse(resignation.data).employee_id!==details.employee_id)throw Error('مرجع الاستقالة غير معتمد لهذا الموظف');}
 const updated={...details,termination_approved_at:now,termination_approved_by:u.email,termination_approved_role:u.role};
 const result=await db.batch([db.prepare("UPDATE records SET status='approved',data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='terminations' AND revision=? AND status=?").bind(JSON.stringify(updated),now,mutation,old.id,old.revision,old.status),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'termination_approved',now,JSON.stringify({from:old.status,to:'approved',date,role:u.role}),old.id,mutation)]);
 if(!result[0]?.meta?.changes||!result[1]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 return json({ok:true,status:'approved'});
 });
}
if(body.action==='transition'&&mod==='warnings'){
 if(!old||u.is_active===false||!permittedRead(u,mod))throw Error('403');
 const decision=String(body.decision||'approve'),note=String(body.note||'').trim();
 if(decision==='approve'){if(!['admin','hr','project_manager','projects_director','administrative_manager'].includes(u.role)||!permission(u,mod,'approve'))throw Error('403');}
 else if(decision==='cancel'){if(u.role!=='admin'||!note)throw Error('إلغاء الإنذار متاح للمدير العام مع تسجيل السبب');}
 else throw Error('قرار غير صالح');
 if(!['draft','returned','project_manager','projects_director','hr','finance'].includes(old.status))throw Error('الطلب غير معلق');
 const details=JSON.parse(old.data||'{}');
 if(details._deleted||details._archived)throw Error('الطلب غير متاح');
 const next=decision==='approve'?'approved':'cancelled';
 const updated={...details,...(decision==='approve'?{warning_approved_at:now,warning_approved_by:u.email,warning_approved_role:u.role}:{cancelled_at:now,cancelled_by:u.email,cancel_reason:note})};
 return await db.transaction(async()=>{
 const result=await db.batch([db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='warnings' AND revision=? AND status=?").bind(next,JSON.stringify(updated),now,mutation,old.id,old.revision,old.status),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'warning_'+decision,now,JSON.stringify({from:old.status,to:next,note}),old.id,mutation)]);
 if(!result[0]?.meta?.changes||!result[1]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 return json({ok:true,status:next});
 });
}
if(body.action==='transition'&&mod==='appointments'){
 if(!old||!['admin','hr'].includes(u.role)||u.is_active===false||!permittedRead(u,mod)||!permission(u,mod,'approve'))throw Error('403');
 if(!['draft','returned','project_manager','projects_director','hr','finance'].includes(old.status)||String(body.decision||'approve')!=='approve')throw Error('الإجراء غير متاح في الحالة الحالية');
 const details=JSON.parse(old.data||'{}');
 if(details._deleted||details._archived||!details.employee_id)throw Error('راجع بيانات الموظف المرتبط بالنموذج');
 const validDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(!validDay(details.date)||!validDay(details.actual_start))throw Error('حدد تاريخ النموذج وتاريخ المباشرة قبل الاعتماد');
 const employee=await db.prepare("SELECT * FROM records WHERE id=? AND module='employees'").bind(String(details.employee_id)).first();
 if(!employee||!visible(u,parse(employee),[]))throw Error('سجل الموظف غير موجود أو خارج نطاق الصلاحيات');
 const employeeData=JSON.parse(employee.data||'{}');
 if(employeeData._deleted||employeeData._archived)throw Error('الموظف محذوف أو مؤرشف');
 const updated={...details,appointment_approved_at:now,appointment_approved_by:u.email,appointment_approved_role:u.role};
 return await db.transaction(async()=>{
 const result=await db.batch([db.prepare("UPDATE records SET status='approved',data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='appointments' AND revision=? AND status=?").bind(JSON.stringify(updated),now,mutation,old.id,old.revision,old.status),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'appointment_approved',now,JSON.stringify({from:old.status,to:'approved',role:u.role}),old.id,mutation)]);
 if(!result[0]?.meta?.changes||!result[1]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 return json({ok:true,status:'approved'});
 });
}
if(body.action==='transition'&&mod==='work_suspensions'){
 if(!old||!permittedRead(u,mod)||!permission(u,mod,'approve')||!['admin','projects_director'].includes(u.role))throw Error('اعتماد الإيقاف ورفعه من صلاحيات إدارة المشاريع');
 const decision=String(body.decision||'approve'),note=String(body.note||'').trim();
 if(!(old.status==='draft'&&['approve','reject'].includes(decision)||old.status==='approved'&&decision==='return'))throw Error('الإجراء غير متاح في الحالة الحالية');
 if(decision!=='approve'&&!note)throw Error('السبب مطلوب');
 const details=JSON.parse(old.data||'{}');
 if(details._deleted||details._archived)throw Error('القرار غير متاح');
 const next=decision==='approve'?'approved':decision==='reject'?'rejected':'completed';
 if(decision==='approve'&&details.salary_treatment!=='through_last_work_day')throw Error('اعتمد استحقاق الأجر حتى آخر يوم عمل وحدد تاريخه قبل اعتماد الإيقاف');
 if(decision==='approve'&&details.salary_treatment==='through_last_work_day'){
  const last=String(details.last_work_day||''),start=String(details.start_date||'');
  const validDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
  if(!validDay(last)||!validDay(start)||last>=start)throw Error('أدخل تاريخ آخر يوم عمل قبل بداية الإيقاف');
 }
 const resumeDate=decision==='return'?String(body.resume_date||''):'';
 if(decision==='return'&&(!/^\d{4}-\d{2}-\d{2}$/.test(resumeDate)||!Number.isFinite(Date.parse(resumeDate))||new Date(resumeDate).toISOString().slice(0,10)!==resumeDate||resumeDate<details.start_date||resumeDate>saudiDate()))throw Error('حدد تاريخ المباشرة الفعلي الصحيح');
 const updated={...details,...(decision==='return'?{resumed_at:now,resume_date:resumeDate,resumed_by:u.email,resume_note:note}:{projects_approval_at:now,projects_approval_by:u.email,projects_approval_note:note}),salary_review_required:true};
 const result=await db.batch([db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=?").bind(next,JSON.stringify(updated),now,mutation,old.id,old.revision,old.status),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'work_suspension_'+decision,now,JSON.stringify({from:old.status,to:next,note}),old.id,mutation)]);
 if(!result[0]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 const payroll_synced=decision==='reject'?0:await syncSuspensionPayroll(details.employee_id,now,u.email,mutation);
 return json({ok:true,status:next,payroll_synced});
}
if(body.action==='transition'&&mod==='scheduled_deductions'){
 if(!old||!permittedRead(u,mod)||!permission(u,mod,'approve')||!(u.role==='admin'||u.role==='projects_director'))throw Error('اعتماد الخصم من صلاحية إدارة المشاريع فقط');
 if(old.status!=='draft')throw Error('تم اتخاذ قرار بشأن هذا الخصم مسبقاً');
 const decision=String(body.decision||'approve'),note=String(body.note||'').trim();
 if(!['approve','reject'].includes(decision)||decision==='reject'&&!note)throw Error('حدد القرار وسبب الرفض');
 const details=JSON.parse(old.data||'{}');
 if(details._archived||details._deleted||!(Number(details.amount)>0)||!Number.isInteger(Number(details.installments))||Number(details.installments)<1||Number(details.installments)>120)throw Error('بيانات الخصم غير صالحة');
 const next=decision==='approve'?'approved':'rejected';
 const updated={...details,projects_approval_by:u.email,projects_approval_at:now,projects_approval_decision:decision,projects_approval_note:note};
 const payrollUpdates=[];
 if(decision==='approve'){
  const calculate=await scheduledDeductionContext(db,[{id:old.id,data:updated}]);
  const payroll=(await db.prepare("SELECT p.* FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id' AND b.module='payroll_batches' AND b.status IN ('draft','manager_review') WHERE p.module='payroll' AND p.data::jsonb->>'employee_id'=?").bind(details.employee_id).all()).results.map(parse);
  for(const row of payroll){
   const d=row.data;
   if(d.excluded||d._deleted)continue;
   const bank=Number(d.bank_amount||0);
   const gross=Number(d.net)+Number(d.scheduled_deduction||0);
   if(!Number.isFinite(gross)||gross<bank)continue;
   const approved=calculate(d.employee_id,d.month,gross,bank);
   if(JSON.stringify(approved.scheduled_deduction_allocations)===JSON.stringify(d.scheduled_deduction_allocations||[]))continue;
   const net=(advanceCents(gross)-advanceCents(approved.scheduled_deduction))/100;
   const data={...d,...approved,net,cash_amount:(advanceCents(net)-advanceCents(bank))/100,
    method:bank===0&&net>0?'cash':bank<net?'mixed':'bank',split_confirmed:false,
    manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null};
   payrollUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND status IN ('draft','manager_review')) AND EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)")
    .bind(JSON.stringify(data),now,mutation,row.id,row.revision,d.batch_id,old.id,mutation));
  }
 }
 const result=await db.batch([db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status='draft'").bind(next,JSON.stringify(updated),now,mutation,old.id,old.revision),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'scheduled_deduction_'+decision,now,JSON.stringify({from:old.status,to:next,note,amount:details.amount}),old.id,mutation),...payrollUpdates]);
 if(!result[0]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 return json({ok:true,status:next});
}
if(body.action==='transition'){if(mod==='leave_dues')throw Error('مستحقات الإجازة تعتمد حصريًا من المدير العام قبل المالية');if(['payroll','payroll_batches'].includes(mod))throw Error('اعتماد المسيرات الشهرية يتم حصريًا من نافذة المسير الشهري');const departmentDraft=old?.status==='draft'&&['leave','advances','resignations'].includes(mod)&&u.role==='project_manager'&&(body.decision||'approve')==='approve'&&permittedWrite(u,mod);
 if(!permission(u,mod,'approve')&&!departmentDraft)throw Error('403');if(!old)throw Error('السجل غير موجود');if(operationalModules.includes(mod)||['repayments'].includes(mod))throw Error('هذا السجل لا يتطلب مسار اعتماد');const current=old.status;const routedRequest=['leave','advances','resignations'].includes(mod);let next=mod==='payroll'?(current==='draft'?'hr':current==='hr'?'finance':current==='finance'?'approved':null):(routedRequest&&current==='finance'?'approved':current==='draft'?workflow[1]:workflow[workflow.indexOf(current)+1]);const decision=body.decision||'approve';if(decision==='return')next='draft';if(decision==='reject')next='rejected';if(!['approve','return','reject'].includes(decision))throw Error('قرار غير صالح');if(decision!=='approve'&&!String(body.note||'').trim())throw Error('سبب الإعادة أو الرفض مطلوب');if(!next)throw Error('السجل مغلق');if(current==='draft'&&decision!=='approve')throw Error('القرار غير متاح للمسودة');if(current==='draft'){if(!permittedWrite(u,mod))throw Error('403');}else if(current==='finance'&&routedRequest&&!['admin','hr'].includes(u.role))throw Error('هذه مرحلة قديمة؛ ترحيل الطلب متاح لشؤون الموظفين أو المدير العام فقط');else if(current==='finance'&&!routedRequest&&!isRequestFinanceActor(u))throw Error('403');else if(routedRequest&&current==='project_manager'&&u.role==='projects_director'&&u.is_active!==false){/* Direct assignment is verified below, not inferred from role. */}else if(routedRequest&&current==='projects_director'&&u.role==='projects_director'&&u.is_active!==false){/* Scoped projects approval; existing record visibility and approve permission were checked above. */}else if(routedRequest?(u.role!=='admin'&&!isRequestStageActor(u,current)):(u.role!=='admin'&&u.role!==current))throw Error('403');const details=JSON.parse(old.data);
if(routedRequest&&!details.employee_id)throw Error('لا يمكن توجيه طلب دون موظف مرتبط بمشروع');
if(routedRequest&&details.employee_id&&(current==='draft'||current==='project_manager')){
 const employeeRecord=mod==='advances'?await db.prepare("SELECT id,company,data FROM records WHERE id=? AND module='employees'").bind(String(details.employee_id)).first<any>():await db.prepare("SELECT id,company,data FROM records WHERE id=? AND module='employees' AND company=?").bind(String(details.employee_id),old.company).first<any>();
 if(!employeeRecord)throw Error('الموظف المرتبط بالطلب غير موجود');
 if(mod==='advances'&&!visible(u,parse({...employeeRecord,module:'employees'}),[]))throw Error('سجل الموظف خارج نطاق صلاحياتك');
 const employeeData=JSON.parse(employeeRecord.data||'{}');
 const officeSubmission=departmentDraft&&departmentSupervisor(u,details.employee_id,employeeData);
 if(!permission(u,mod,'approve')&&!officeSubmission)throw Error('403');
 if(employeeData._archived||employeeData._deleted)throw Error('الموظف مؤرشف أو محذوف');
 const projectId=String(employeeData.project_id||details.project_id||'').trim();
 const allowUnassignedAdvance=mod==='advances'&&u.role==='admin'&&u.is_active!==false&&decision==='approve';
 if(!projectId&&!allowUnassignedAdvance)throw Error('يجب تحديد مشروع الموظف ومركز تكلفته');
 // The request stays with the employee's registration company, but its cost center belongs to the actual working company.
 const projectRecord=projectId?await db.prepare("SELECT id,company,data FROM records WHERE id=? AND module='projects'").bind(projectId).first<any>():null;
 if(!projectRecord&&!allowUnassignedAdvance)throw Error('مشروع الموظف غير موجود');
 const projectData=projectRecord?JSON.parse(projectRecord.data||'{}'):{};
 if(mod!=='advances'&&projectRecord&&(projectData._deleted||projectData._archived||!employeeProjectCompanyMatches(projectRecord.company,projectData._shared_companies,employeeRecord.company,employeeData.working_company)))throw Error('المشروع غير نشط أو لا يتبع شركة العمل الفعلية للموظف؛ راجع مركز التكلفة');
 if(officeSubmission&&(projectId!==employeeData.project_id||projectData._archived||projectData._deleted))throw Error('راجع المشروع المرتبط بسجل الموظف');
 if(mod==='advances'&&projectRecord&&(projectData._deleted||projectData._archived||!visible(u,parse({...projectRecord,module:'projects'}),[parse({...employeeRecord,module:'employees'})])))throw Error('المشروع غير نشط أو خارج نطاق صلاحياتك');
 if(mod==='advances'&&decision==='approve'){
  if(!projectRecord)details.project_assignment_exception={reason:projectId?'missing_project_reference':'unassigned_project',original_project_id:projectId,actor:u.email,at:now,requires_cost_center_review:true};
  else delete details.project_assignment_exception;
 }
 // Approval follows the employee's explicitly assigned direct manager, independently of the project manager.
 const directory=(await db.prepare("SELECT id,module,company,data FROM records WHERE module IN ('projects','project_managers')").all()).results.map(parse);
 const assignment=employeeManagerAssignment({...employeeRecord,data:employeeData},directory);
 const managerEmail=employeeRequestManager(assignment,details.direct_manager?.email);
 if(decision==='approve'&&directManagerReturnReview({...old,data:details})&&(!managerEmail||!returnedReviewReady({...old,data:details},managerEmail)))throw Error('يجب أن يراجع المدير المباشر الطلب ويحفظ المراجعة قبل إعادة الإرسال');
 const managerName=assignment.source==='delegated'?'':String(employeeData.manager||'').trim();
 const adminOverride=u.role==='admin'&&u.is_active!==false;
 if(!managerEmail&&!adminOverride)throw Error('المدير المباشر للموظف لا يمتلك بريد اعتماد محدداً؛ حدّث سجل الموظف');
 const manager=managerEmail?await db.prepare('SELECT email,role,is_active,companies,projects,username,employee_id FROM members WHERE lower(email)=?').bind(managerEmail).first<any>():null;
 if(!adminOverride&&(!manager||manager.is_active===false||!['project_manager','hr','admin','projects_director'].includes(manager.role)&&!(manager.role==='finance'&&isAuthorizedProjectManagerAccount(manager))))throw Error('المدير المباشر لا يملك حساب اعتماد نشطاً');
 if(!adminOverride&&manager?.companies&&manager.companies!=='*'){
  let scope:any=[];try{scope=JSON.parse(manager.companies)}catch{}
  if(!Array.isArray(scope)||!scope.some(co=>canonicalCompany(co)===assignment.company))throw Error('المدير المباشر لا يملك صلاحية شركة الموظف');
 }
 if(!adminOverride&&assignment.source==='project'&&manager?.role==='project_manager'&&manager.projects&&manager.projects!=='*'){
  let scope:any=[];try{scope=JSON.parse(manager.projects)}catch{}
  if(!Array.isArray(scope)||!scope.includes(projectId))throw Error('المدير المباشر لا يملك صلاحية مشروع الموظف');
 }
 const actorEmail=String(u.email||'').trim().toLowerCase();
 const isDirector=u.role==='admin'&&u.is_active!==false;
 const isManager=actorEmail===managerEmail&&(u.role!=='finance'||assignment.source!=='project'&&assignment.validProject&&isAuthorizedProjectManagerAccount(manager));
 if(u.role==='finance'&&current==='project_manager'&&!isManager)throw Error('اعتماد المدير المباشر متاح للموظفين المخصصين لحسابك فقط');
 if(current==='draft'){
  details.project_id=projectId;
  details.direct_manager={name:managerName||manager?.username||managerEmail||'المدير العام — اعتماد استثنائي',email:managerEmail||u.email,project_name:projectData.name||'',approval_role:'project_manager',...(adminOverride?{admin_override:true}: {})};
  if(isManager||isDirector){
   next='projects_director';
   details.manager_submitted_by=u.email;
   details.manager_submitted_at=now;
  }
 }else if(!isManager&&!isDirector){
  throw Error('هذا الطلب بانتظار اعتماد المدير المباشر المحدد في سجل الموظف');
 }
}

 if(routedRequest&&decision!=='approve'){
  const reason=String(body.note||'').trim();
  if(!reason||reason.length>2000||details._deleted||details._archived||details.paid_at||details.payment_reference||details.actual_return||details.return_record_id)throw Error('سبب الإعادة مطلوب والطلب يجب أن يكون غير مصروف أو مغلق');
  const returned=requestReturnToPrevious(current,details,u,reason,now);
  const linkedGuard=mod==='leave'?" AND NOT EXISTS(SELECT 1 FROM records child WHERE child.module IN ('leave_dues','returns') AND child.data::jsonb->>'leave_id'=? AND COALESCE(child.data::jsonb->>'_deleted','false')<>'true')":"";
  const result=await db.batch([
   db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=?"+linkedGuard).bind(returned.status,JSON.stringify(returned.data),now,mutation,old.id,old.revision,current,...(mod==='leave'?[old.id]:[])),
   db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'transition',now,JSON.stringify({from:current,to:returned.status,note:reason,decision,return_review:returned.review,previous_tracking:returned.previous_tracking}),old.id,mutation)
  ]);
  if(!result[0]?.meta?.changes)throw Error('تغير الطلب أو وجدت مستحقات مرتبطة؛ حدّث السجل');
  return json({ok:true,status:returned.status});
 }


if(routedRequest&&current==='finance'&&decision==='approve'){details.legacy_finance_stage_migrated_at=now;details.legacy_finance_stage_migrated_by=u.email;}
if(routedRequest){
 // Save verified approver and timestamp for the horizontal status register.
 // Audit entries below remain the authoritative history of all decisions.
 if(decision==='approve'){
  delete details.return_review;
  const completed=current==='draft'?(next==='projects_director'?'project_manager':null):current;
  if(completed&&['project_manager','projects_director','hr'].includes(completed)){
   const tracking=details.approval_tracking&&typeof details.approval_tracking==='object'&&!Array.isArray(details.approval_tracking)?details.approval_tracking:{};
   details.approval_tracking={...tracking,[completed]:{actor:u.email,name:String(u.username||u.displayName||''),at:now,...(u.role==='admin'?{admin_override:true,stage:completed}: {})}};
  }
 }
}
if(current==='finance'&&!routedRequest&&u.role==='admin'&&!isRequestFinanceActor(u))throw Error('الإدارة المالية وحدها مخولة بالاعتماد المالي');
if(mod==='payroll'&&decision==='approve'){
 const rounded=n=>Math.round(Number(n||0)*100);
 if(!Number.isFinite(Number(details.net))||rounded(details.cash_amount)+rounded(details.bank_amount)!==rounded(details.net))throw Error('لا يمكن اعتماد مسير غير موزع بالكامل بين الكاش والتحويل البنكي');
 if(next==='approved'&&u.role!=='admin'&&u.role!=='finance')throw Error('الاعتماد النهائي للمالية فقط');
}
if(mod==='leave'&&details.leave_type==='umrah'&&next!=='rejected'&&next!=='draft'){await assertUmrahAvailable(db,details.employee_id,details.start,old.id);details.leave_payment='paid';details.unpaid_days=0;details.balance_deducted=false;details.paid_days=0;}
if(mod==='leave'&&next==='approved'&&isFullyPaidLeave(details.leave_type)){
 Object.assign(details,{leave_payment:'paid',unpaid_days:0,paid_days:0,balance_deducted:false});
}
if(mod==='leave'&&next==='approved'&&details.leave_type==='annual'){
 const split=await calculateAnnualLeaveSplit(db,details.employee_id,old.company,Number(details.days||0),details.leave_payment||'paid');
 delete details.annual_balance_pending;
 Object.assign(details,{paid_days:split.paid_days,unpaid_days:split.unpaid_days,leave_payment:split.leave_payment,balance_deducted:split.balance_deducted});
}
let balanceCondition='';let balanceArgs:any[]=[];
if(mod==='leave'&&current==='hr'&&JSON.parse(old.data).leave_type==='sick'&&next!=='draft'&&next!=='rejected'){const count=await db.prepare('SELECT count(*) n FROM files WHERE record_id=?').bind(old.id).first<any>();if(!count?.n||body.medical_verified!==true)throw Error('تحقق من المرفق الطبي وأكّد مراجعته قبل الاعتماد');}if(mod==='leave'&&next==='approved'){const employee=await db.prepare('SELECT data FROM records WHERE id=? AND module=? AND company=?').bind(details.employee_id,'employees',old.company).first<any>();if(!employee)throw Error('الموظف غير موجود');const e=JSON.parse(employee.data);if(details.balance_deducted??(!details.leave_type||details.leave_type==='annual')){
 const available=leaveEntitlement(e);
 if(available===null)throw Error('استكمل تاريخ التعيين أو اعتمد رصيد الإجازة المرحّل');
 const restart=e.leave_restart_date||'';
 const used=await usedAnnualLeave(db,details.employee_id,old.company,restart);
 const charge=leaveBalanceCharge(details,restart);
 if(charge>available-used)throw Error('رصيد الإجازة غير كاف');
 balanceCondition=` AND (COALESCE((SELECT SUM(GREATEST(0,COALESCE(CAST(json_extract(data,'$.paid_days') AS NUMERIC),COALESCE(CAST(json_extract(data,'$.days') AS NUMERIC),0)-COALESCE(CAST(json_extract(data,'$.unpaid_days') AS NUMERIC),0)))) FROM records WHERE module='leave' AND status='approved' AND company=? AND json_extract(data,'$.employee_id')=? AND COALESCE(json_extract(data,'$._deleted'),'false') NOT IN ('true','1') AND COALESCE(json_extract(data,'$.leave_type'),'annual') NOT IN ('sick','annual_personal_day','umrah') AND COALESCE(json_extract(data,'$.balance_deducted'),CASE WHEN COALESCE(json_extract(data,'$.leave_type'),'annual')='annual' THEN 1 ELSE 0 END)=1 AND COALESCE(NULLIF(json_extract(data,'$.end'),''),?)>=?),0)+?<=?)`;
 balanceArgs=[old.company,details.employee_id,restart,restart,charge,available];
}}
const coveredApproval=mod==='leave'&&next==='approved'&&isFullyPaidLeave(details.leave_type);
const saveTransition=async()=>{
const paidLeaveUpdates=[];
if(coveredApproval){
 const attendanceRows=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND json_extract(data,'$.employee_id')=?) OR (module='employees' AND id=?)").bind(details.employee_id,details.employee_id).all()).results.map(parse);
 const afterApproval=attendanceRows.map(row=>row.id===old.id?{...row,status:next,data:details}:row);
 paidLeaveUpdates.push(...await missingPaidLeavePayrollRows({id:old.id,data:details},afterApproval,now,u.email,mutation));
 const openRows=(await db.prepare(`SELECT p.id,p.data,p.revision FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id'
 WHERE p.module='payroll' AND b.module='payroll_batches' AND b.status IN ('draft','manager_review')
 AND p.data::jsonb->>'employee_id'=? AND p.data::jsonb->>'month' BETWEEN ? AND ?`).bind(details.employee_id,details.start.slice(0,7),details.end.slice(0,7)).all()).results;
 for(const row of openRows){
  const d=JSON.parse(row.data);
  if(d.excluded||!Number(d.absence_days))continue;
  const after=payrollAttendanceFromRecords(afterApproval,details.employee_id,d.month);
  const before=payrollAttendanceFromRecords(attendanceRows,details.employee_id,d.month);
  const recorded=Number(d.return_absence_days??(d.return_to_work_at?d.absence_days:0));
  const restore=Math.min(Number(d.absence_days),recorded-after.absence_days,before.absence_days-after.absence_days);
  if(!(restore>0))continue;
  const days=Number(d.absence_days)-restore;
  const deduction=salaryAbsenceDeduction(d.salary,days,d.month);
  const credit=Math.round((Number(d.absence_deduction)-deduction)*100)/100;
  if(credit<0)continue;
  const net=Math.round((Number(d.net)+credit)*100)/100;
  const updated={...d,absence_days:days,absence_deduction:deduction,return_absence_days:recorded-restore,
   return_payable_days:payrollMonthDays(d.month)-days,return_parts:after.return_parts,net,cash_amount:Math.round((net-Number(d.bank_amount||0))*100)/100,
   split_confirmed:false,manager_reviewed:false,reviewed_by:null,reviewed_at:null,manager_reviewed_by:null,manager_reviewed_at:null};
  // Guard the request and its payroll snapshot in the same transaction.
  balanceCondition+=" AND EXISTS(SELECT 1 FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id' WHERE p.id=? AND p.revision=? AND b.status IN ('draft','manager_review'))";
  balanceArgs.push(row.id,row.revision);
  paidLeaveUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(JSON.stringify(updated),now,mutation,row.id,row.revision,old.id,mutation));
  paidLeaveUpdates.push(db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,row.id,'paid_leave_payroll_adjustment',now,JSON.stringify({leave_id:old.id,credited_days:restore,credited_amount:credit}),row.id,mutation));
 }
}
const result=await db.batch([db.prepare('UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?'+balanceCondition).bind(next,JSON.stringify(details),now,mutation,old.id,old.revision,...balanceArgs),...paidLeaveUpdates,db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'transition',now,JSON.stringify({from:current,to:next,note:String(body.note||'').slice(0,2000),...(mod==='advances'&&details.project_assignment_exception?{project_assignment_exception:details.project_assignment_exception}:{})}),old.id,mutation)]);if(!result[0].meta.changes)throw Error('تغير السجل أو الرصيد؛ حدّث الصفحة وأعد المحاولة');return json({ok:true});
};
return await (coveredApproval?db.transaction(saveTransition):saveTransition());
}
if(mod==='employees'&&['archive_employee','restore_employee'].includes(body.action)){
 if(!permission(u,mod,body.action==='restore_employee'?'edit':'delete'))throw Error('403');
 if(!permittedWrite(u,'employees')||!permission(u,'employees','edit')||!['admin','hr'].includes(u.role))throw Error('403');
 if(!old)throw Error('الموظف غير موجود');
 if(!visible(u,parse(old),(await db.prepare("SELECT * FROM records").all()).results.map(parse)))throw Error('403');
 if(old.revision!==Number(body.revision))throw Error('تغير سجل الموظف؛ أعد تحميل الصفحة');
 const prior=JSON.parse(old.data),archived=body.action==='archive_employee';
 if(Boolean(prior._archived)===archived)throw Error(archived?'الموظف مؤرشف بالفعل':'الموظف غير مؤرشف');
 const reason=String(body.reason||'').trim().slice(0,1000);
 if(archived&&!reason)throw Error('سبب حذف الموظف من القائمة مطلوب');
 if(archived){
  const batches=(await db.prepare("SELECT id,status,data FROM records WHERE module='payroll_batches' AND status<>'paid'").all()).results;
  const activeBatchIds=new Set(batches.map((b:any)=>b.id));
  const payrolls=(await db.prepare("SELECT data FROM records WHERE module='payroll'").all()).results;
  if(payrolls.some((r:any)=>{const x=JSON.parse(r.data);return x.employee_id===old.id&&activeBatchIds.has(x.batch_id)&&!x.excluded}))throw Error('الموظف مدرج في مسير لم يصرف بعد؛ استبعده من المسير أو أكمل إجراءات المسير أولًا');
 }
 const changed={...prior,_archived:archived,_archived_at:archived?now:null,_archived_by:archived?u.email:null,_archive_reason:archived?reason:null,
  _previous_employment_status:archived?(prior.employment_status||prior.employee_status||'active'):prior._previous_employment_status,
  employment_status:archived?'inactive':(prior._previous_employment_status||prior.employment_status||'active')};
 const res=await db.batch([
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?").bind(JSON.stringify(changed),now,mutation,old.id,old.revision),
  db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,body.action,now,JSON.stringify({reason,company:old.company}),old.id,mutation)
 ]);
 if(!res[0].meta.changes)throw Error('تعذر تعديل السجل؛ حدّث الصفحة');
 return json({ok:true,archived,employee_id:old.id});
}
if(['payroll','payroll_batches'].includes(mod))throw Error('إنشاء وتعديل مسيرات الرواتب الشهرية يتم حصريًا من نافذة المسير الشهري');
if(old&&mod==='repayments'&&JSON.parse(old.data||'{}')._payroll_batch_id)throw Error('سداد السلفة المرتبط بمسير مدفوع مقفل؛ أي تصحيح يتم بسجل تسوية مالي مستقل');
if(mod==='employees'&&['project_manager','projects_director'].includes(u.role)&&!old)throw Error('حدّث الصفحة واستخدم زر إضافة موظف الإداري؛ إعداد الراتب من شؤون الموظفين أو مدير النظام');
if(mod==='employees'&&old&&assignedEmployeeProfileActor(u))throw Error('استخدم تعديل بيانات الموظف من سجل الموظفين؛ التعديل العام غير متاح لحساب المدير المخصص');
 const returnedRecord=old?{...old,data:JSON.parse(old.data||'{}')}:null;
 const directReview=directManagerReturnReview(returnedRecord);
 if(directReview){
  const staff=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
  const employee=staff.find(r=>r.module==='employees'&&r.id===returnedRecord.data.employee_id);
  const assignment=employee?employeeManagerAssignment(employee,staff):null;
  if(!employee||employee.data?._deleted||employee.data?._archived||!managerRegisterIncludes(u,employee,assignment)||!canReviewReturnedRequest(u,returnedRecord,assignment?.email))throw Error('مراجعة الطلب المعاد متاحة للمدير المباشر المخصص فقط');
  if(body.company!==old.company||String(body.data?.employee_id||'')!==String(returnedRecord.data.employee_id||''))throw Error('لا يمكن تغيير الموظف أو الشركة أثناء مراجعة الطلب المعاد');
  if(mod==='leave'&&await db.prepare("SELECT id FROM records WHERE module IN ('leave_dues','returns') AND data::jsonb->>'leave_id'=? AND COALESCE(data::jsonb->>'_deleted','false')<>'true' LIMIT 1").bind(old.id).first())throw Error('الطلب مرتبط بمستحقات أو مباشرة؛ لا يمكن تعديله');
 }
 if(!permittedWrite(u,mod)||!permission(u,mod,'edit'))throw Error('403');if(old&&old.status!=='draft'&&!directReview&&mod!=='employees'&&!(mod==='returns'&&u.role==='admin'&&old.status==='completed'))throw Error('التعديل متاح للمسودات أو الطلب المعاد للمدير المباشر؛ ويجوز لمدير النظام تصحيح مباشرة مكتملة بسبب موثق');if(mod==='employees'&&old&&JSON.parse(old.data)._archived)throw Error('يجب استعادة الموظف من الأرشيف قبل تعديل بياناته');const previous=old?JSON.parse(old.data):null;
if(!permission(u,mod,old?'edit':'create'))throw Error('403');
// Restricted employee editors may update only explicitly administrative fields.
if(mod==='employees'&&(!permission(u,'salary_data','view')||!permission(u,'cost_changes','edit'))){
 if(!old||!previous||body.company!==old.company)throw Error('403');
 const editable=['name','job','department','nationality','gender','phone','home_phone','email','identity','iqama_expiry'];
 const patch:any={};
 for(const key of editable){
  if(!Object.prototype.hasOwnProperty.call(body.data||{},key))continue;
  const value=String(body.data[key]??'').trim();
  if(value.length>4000||key==='name'&&!value||key==='iqama_expiry'&&value&&!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('بيانات إدارية غير صالحة');
  patch[key]=value;
 }
 // Keep all financial, assignment, legacy and internal values unchanged.
 if(Object.prototype.hasOwnProperty.call(patch,'name')&&String(patch.name)!==String(previous.name||'')&&u.role!=='admin'&&((typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{})['employee_name:edit']===false))throw Error('403');
 if(Object.prototype.hasOwnProperty.call(body.data||{},'sponsorship')&&permission(u,'employees','edit')){
  const status=String(body.data.sponsorship||'').trim();
  if(!['yes','no','unknown'].includes(status))throw Error('حالة الكفالة غير صالحة');
  const sponsor=String(body.data.sponsor_company??previous.sponsor_company??'').trim();
  if(sponsor.length>300)throw Error('اسم الشركة الكفيلة غير صالح');
  patch.sponsorship=status;
  patch.sponsor_company=status==='yes'?old.company:status==='unknown'||canonicalCompany(sponsor)===canonicalCompany(old.company)?'':sponsor;
 }
 const next={...previous,...patch};
 const commands=[db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND module='employees'").bind(JSON.stringify(next),now,mutation,old.id,old.revision),
 db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'employee_admin_update',now,JSON.stringify({fields:Object.keys(patch)}),old.id,mutation)];
 const result=await db.batch(commands);
 if(!result[0]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 return json({ok:true,id:old.id,administrative_only:true});
}
if(mod==='employees'&&!old)body.data={...(body.data||{}),code:'AUTO'};
if(mod==='projects'&&!old)body.data={...(body.data||{}),code:'AUTO'};
const allowRetroAdvance=mod==='advances'&&await validateAdvanceRetroMonth(db,String(body.data?.employee_id||''),String(body.data?.first_month||''),String(body.data?.date||'').slice(0,7));
if(mod==='leave'&&body.data?.leave_type==='annual'&&!['paid','unpaid'].includes(body.data.leave_payment))throw Error('اختر إجازة مدفوعة الأجر أو مخصومة من الراتب');
 const data={...(previous||{}),...normalize(mod,body,allowRetroAdvance)};
 if(mod==='employees'&&previous?.manager_profile_pending_finance===true){
  if(!['admin','hr'].includes(u.role)||!permission(u,'salary_data','edit'))throw Error('استكمال البيانات المالية من شؤون الموظفين أو مدير النظام');
  if(Number(data.salary)>0){
   data.manager_profile_pending_finance=false;
   data.manager_profile_finance_completed_at=now;
   data.manager_profile_finance_completed_by=u.email;
  }else if(data.employment_status==='active')throw Error('استكمل الراتب قبل تنشيط الموظف وإدراجه في المسير');
 }
 if(mod==='employees'){
  const projectId=String(data.project_id||'').trim();
  const legacyName=String(previous?.project_name||previous?.['اسم المشروع']||body.data?.project_name||body.data?.['اسم المشروع']||'').trim();
  if(!projectId&&(legacyName||previous?.project_id))throw Error('اختر مشروع الموظف من قائمة المشاريع والتكاليف؛ لا يمكن حفظ اسم مشروع يدويًا');
  if(projectId){
   const selectedProject=await db.prepare("SELECT id,data FROM records WHERE id=? AND module='projects'").bind(projectId).first<any>();
   const projectData=selectedProject?JSON.parse(selectedProject.data||'{}'):null;
   if(!projectData||projectData._deleted||projectData._archived)throw Error('اختر مشروعًا موجودًا ونشطًا من السجل المركزي');
   data.project_id=projectId;
   data.project_name=String(projectData.name||'');
   data.project_number=String(projectData.project_number||'');
  }else{delete data.project_name;delete data.project_number;}
 }

if(mod==='leave'&&data.leave_type==='umrah'){await assertUmrahAvailable(db,data.employee_id,data.start,old?.id||'');data.leave_payment='paid';data.unpaid_days=0;data.balance_deducted=false;data.paid_days=0;data.ticket='no';data.ticket_due_date='';}
if(mod==='advances')data.retro_payroll_month=allowRetroAdvance?data.first_month:null;
if(mod==='employees'&&previous&&!Object.hasOwn(body.data||{},'leave_restart_date'))data.leave_restart_date=previous.leave_restart_date||'';
if(mod==='employees' && (data.leave_restart_date||'')!==(previous?.leave_restart_date||'')){
 if(u.role!=='admin')throw Error('تعديل تاريخ تسوية الإجازة من صلاحيات المدير العام');
 const date=data.leave_restart_date;
 if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!data.hire_date||date<data.hire_date||date>saudiDate()))throw Error('أدخل تاريخ تسوية صحيحًا بين تاريخ التعيين واليوم');
}
if(mod==='appointments'&&!data.employee_id)throw Error('اختر الموظف الموجود أو استخدم خيار تعيين موظف جديد لإنشاء سجل الموظف تلقائيًا');
if(mod==='employees'&&!old){data.opening_leave='0';data.opening_leave_confirmed='no';}
if(mod==='employees'&&old&&previous?.opening_leave_confirmed==='yes'&&!Object.prototype.hasOwnProperty.call(body.data||{},'opening_leave')){data.opening_leave=previous.opening_leave;data.opening_leave_confirmed='yes';}
if(mod==='employees'&&typeof body.data?._direct_manager_manual==='boolean'){
 data._direct_manager_manual=body.data._direct_manager_manual;
 if(data._direct_manager_manual)data.manager_email=String(body.data.manager_email||'').trim().toLowerCase();
 if(typeof body.data._manager_assignment_excluded==='boolean')data._manager_assignment_excluded=body.data._manager_assignment_excluded&&data._direct_manager_manual&&!data.manager_email&&!String(data.manager||'').trim();
}
if(mod==='projects'&&old)data.code=String(previous.code||old.code||'');
if(mod==='projects'&&old&&String(data.manager_email||'').trim().toLowerCase()!==String(previous.manager_email||'').trim().toLowerCase())throw Error('احفظ تعيين مدير المشروع من نافذة المشروع باستخدام إجراء الربط المعتمد');

if(mod==='employees'&&previous&&body.salary_edit_source!=='basic'&&Number(previous.salary??previous.total_monthly_salary)===Number(data.salary))for(const key of ['basic','housing','transport'])if(previous[key]!==undefined)data[key]=previous[key];if(mod==='employees'){data._review_flags=[...(!data.hire_date?['تاريخ التعيين يحتاج استكمال']:[]),...(data.company==='غير محددة'?['الشركة تحتاج مراجعة']:[])];}if(mod==='warnings'&&data.warning_type!=='notice'&&!Number(data.sequence)){data.sequence=({first:1,second:2,final:3} as any)[data.warning_type];}if(!visible(u,{module:mod,company:body.company,data},(await db.prepare('SELECT * FROM records').all()).results.map(parse)))throw Error('403');if(mod==='project_managers'){
 if(!['admin','hr'].includes(u.role))throw Error('403');
 data.email=String(data.email||'').trim().toLowerCase();
 const member=await db.prepare('SELECT email,role,is_active,companies,username,employee_id FROM members WHERE lower(email)=?').bind(data.email).first<any>();
 if(!isAuthorizedProjectManagerAccount(member,data.name))throw Error('يجب ربط بيانات المدير بحساب نشط بصلاحية مدير مشروع');
 if(member.companies&&member.companies!=='*'){
  let valid=false;try{valid=JSON.parse(member.companies).includes(body.company)}catch{}
  if(!valid)throw Error('حساب المدير لا يملك صلاحية الشركة المحددة');
 }
 const records=(await db.prepare("SELECT id,company,data FROM records WHERE module='project_managers' AND company=?").bind(body.company).all()).results;
 const employees=(await db.prepare("SELECT data FROM records WHERE module='employees' AND company=?").bind(body.company).all()).results.map((r:any)=>JSON.parse(r.data||'{}')).filter((e:any)=>!e._archived);
 const currentEntry=records.find((r:any)=>r.id===old?.id);
 const matchingEmployee=employees.find((e:any)=>String(e.email||'').trim().toLowerCase()===data.email);
 const managedEmployee=employees.find((e:any)=>String(e.manager_email||'').trim().toLowerCase()===data.email);
 const recordData=currentEntry?JSON.parse(currentEntry.data||'{}'):null;
 if(recordData&&String(recordData.email||'').trim().toLowerCase()!==data.email)throw Error('لا يمكن تغيير حساب مدير مشروع مسجل إلى حساب آخر؛ افتح سجل المدير الآخر أو أنشئ سجلًا جديدًا');
 const canonicalName=await linkedManagerName(db,member,isMagdiGeneralManagerAccount(member,data.name)?magdiProjectManagerName:String(recordData?.name||matchingEmployee?.name||managedEmployee?.manager||member.username||data.email).trim());
 if(!canonicalName||String(data.name||'').trim()!==canonicalName)throw Error('يجب اختيار اسم المدير من القائمة المعتمدة، ولا يمكن إدخال اسم مختلف');
 const department=String(data.department||'').trim();
 const registeredDepartments=new Set([...departmentChoices(),...departmentChoices([...employees.map((e:any)=>e.department),...records.map((r:any)=>JSON.parse(r.data||'{}').department)])]);
 if(!department||!registeredDepartments.has(department))throw Error('اختر الإدارة أو القسم من القائمة المسجلة');
 data.name=canonicalName;data.department=department;
 data.job=String(recordData?.job||matchingEmployee?.job||data.job||'مدير مشاريع');
 if(records.some((r:any)=>r.id!==old?.id&&String(JSON.parse(r.data).email||'').trim().toLowerCase()===data.email))throw Error('مدير المشروع مسجل مسبقًا لدى الشركة؛ عدّل سجله الموجود');
}
if(mod==='projects'&&String(data.manager_email||'').trim()&&(!old||old.company!==body.company||String(previous?.manager_email||'').trim().toLowerCase()!==String(data.manager_email||'').trim().toLowerCase())){
 const managerEmail=String(data.manager_email).trim().toLowerCase();
 const manager=await db.prepare('SELECT email,role,is_active,companies,employee_id FROM members WHERE email=?').bind(managerEmail).first<any>();
 if(!isAuthorizedProjectManagerAccount(manager,data.manager_name||magdiProjectManagerName))throw Error('اختر مدير مشروع يمتلك حساب دخول نشط بصلاحية مدير مشروع');
 if(manager.companies&&manager.companies!=='*'){
  let authorized=false;
  try{authorized=JSON.parse(manager.companies).includes(body.company)}catch{}
  if(!authorized)throw Error('مدير المشروع لا يمتلك صلاحية الشركة المحددة؛ عدّل نطاق حسابه أولًا');
 }
 const managerRecord=(await db.prepare("SELECT data FROM records WHERE module='project_managers' AND company=?").bind(body.company).all()).results.map((r:any)=>JSON.parse(r.data)).find((r:any)=>!r._deleted&&!r._archived&&String(r.email||'').trim().toLowerCase()===managerEmail);
 if(!managerRecord&&!isMagdiGeneralManagerAccount(manager,data.manager_name))throw Error('سجّل بيانات مدير المشروع أولًا في دليل مدراء المشاريع للشركة');
 if(isMagdiGeneralManagerAccount(manager,data.manager_name)&&managerRecord&&preferredManagerForName(managerRecord.name)?.id!=='magdi')throw Error('اسم حساب المدير العام غير متطابق مع ملف مجدي محجوب');
 data.manager_name=await linkedManagerName(db,manager,isMagdiGeneralManagerAccount(manager,data.manager_name)?magdiProjectManagerName:managerRecord.name);
 data.manager_phone=managerRecord?.phone||'';
 data.manager_email=managerEmail;
}
if(mod==='projects'&&old&&old.company===body.company&&String(data.manager_email||'').trim()&&String(previous?.manager_email||'').trim().toLowerCase()===String(data.manager_email||'').trim().toLowerCase()){
 const manager=await db.prepare('SELECT email,role,is_active,employee_id FROM members WHERE lower(email)=?').bind(String(data.manager_email).trim().toLowerCase()).first<any>();
 data.manager_name=await linkedManagerName(db,manager,String(previous?.manager_name||data.manager_name||''));
}
const transferringEmployee=mod==='employees'&&Boolean(old)&&old.company!==body.company;
let retainingLegacyEmployeeProject=false;
if(mod==='employees'){
 const parts=body.data?.cost_allocations??previous?.cost_allocations??undefined;
 if(parts!==undefined){
  if(!Array.isArray(parts))throw Error('توزيع تكلفة الموظف غير صالح');
  if(JSON.stringify(parts)!==JSON.stringify(previous?.cost_allocations||[])&&!permission(u,'project_changes','edit'))throw Error('403');
  if(parts.length&&!data.project_id)throw Error('حدد المشروع الأساسي للموظف قبل توزيع التكلفة');

 }
 const changingProject=Boolean(old)&&String(previous?.project_id||'')!==String(data.project_id||'');
 // The approval delegate is tied to this exact employment/project assignment.
 if(old&&(transferringEmployee||changingProject))delete data.delegated_manager_email;
 if(transferringEmployee)data._direct_manager_manual=false;
 let projectOwnerEmail='',projectOwnerName='',projectCompanyMismatch=false;
 if(data.project_id){
  const project=await db.prepare("SELECT data,company FROM records WHERE module='projects' AND id=?").bind(data.project_id).first<any>();
  if(!project)throw Error('مشروع الموظف غير موجود');
  const details=JSON.parse(project.data||'{}');
  projectCompanyMismatch=!employeeProjectCompanyMatches(project.company,details._shared_companies,body.company,data.working_company);
  projectOwnerEmail=String(details.manager_email||'').trim().toLowerCase();
  projectOwnerName=String(details.manager_name||'').trim();
 }
 let resolved:any=null;
 // Preserve the explicit individual manager across a working-company change only
 // when that very account is still authorized in the new company.
 const workChanged=Boolean(old)&&canonicalCompany(previous?.working_company||old.company)!==canonicalCompany(data.working_company||body.company);
 const priorExplicit=String(previous?.delegated_manager_email||(previous?._direct_manager_manual?previous?.manager_email:'' )||'').trim().toLowerCase();
 if(workChanged&&priorExplicit&&!projectCompanyMismatch&&(!body.data?._direct_manager_manual||!body.data?.manager_email||String(body.data.manager_email).trim().toLowerCase()===priorExplicit)){
  const retained=await resolveEmployeeDirectManager(db,canonicalCompany(data.working_company||body.company),priorExplicit,previous?.manager||'',false);
  if(retained.email){data._direct_manager_manual=true;data.manager_email=retained.email;data.manager=retained.name;data.direct_manager_id=retained.directory_id;}
 }
 // Imported employee assignments may reference legacy managers no longer present in
 // the active directory. Keep the already saved assignment on unrelated edits.
 const managerAssignmentUnchanged=Boolean(old&&old.company===body.company&&canonicalCompany(previous?.working_company||old.company)===canonicalCompany(data.working_company||body.company)
  &&String(previous?.project_id||'')===String(data.project_id||'')
  &&String(previous?.manager||'')===String(data.manager||'')
  &&String(previous?.manager_email||'').trim().toLowerCase()===String(data.manager_email||'').trim().toLowerCase()
  &&String(previous?.direct_manager_id||'')===String(data.direct_manager_id||'')
  &&Boolean(previous?._direct_manager_manual)===Boolean(data._direct_manager_manual)
  &&Boolean(previous?._manager_assignment_excluded)===Boolean(data._manager_assignment_excluded)
  &&(!Object.hasOwn(body.data||{},'delegated_manager_email')||String(previous?.delegated_manager_email||'')===String(body.data.delegated_manager_email||'')));
 if(projectCompanyMismatch){
  retainingLegacyEmployeeProject=managerAssignmentUnchanged&&sameEmployeeProjectAllocation(previous,old?.company,data,body.company,parts);
  if(!retainingLegacyEmployeeProject)throw Error('المشروع المحدد لا يتبع شركة العمل الحالية؛ اختر مشروعًا من شركة العمل أو مشروعًا مشتركًا معتمدًا');
  data._review_flags=[...(data._review_flags||[]),'المشروع السابق لا يتبع شركة العمل؛ يلزم مراجعة التخصيص قبل اعتماد التكلفة'];
 }
 if(managerAssignmentUnchanged){
  for(const key of ['manager','manager_email','manager_phone','supervisor_account','direct_manager_id','_direct_manager_manual','_manager_assignment_excluded','_selected_project_manager','delegated_manager_email']){
   if(Object.prototype.hasOwnProperty.call(previous,key))data[key]=previous[key];
  }
 }else if(data._manager_assignment_excluded&&data._direct_manager_manual&&!data.manager_email&&!String(data.manager||'').trim()){
  setEmployeeDirectManager(data,{email:'',name:'',phone:'',directory_id:''},true);data._manager_assignment_excluded=true;
 }else if(data._direct_manager_manual){
  const choices=await availableEmployeeDirectManagers(db,canonicalCompany(data.working_company||body.company));
  resolved=choices.find(m=>m.email&&m.email===String(data.manager_email||'').trim().toLowerCase())||choices.find(m=>managerOptionMatchesName(m,data.manager));
  if(!resolved)throw Error('المدير المباشر المحدد غير مسجل ضمن قائمة المدراء؛ أعد اختياره');
 }else if(data.project_id){
  resolved=await resolveEmployeeDirectManager(db,canonicalCompany(data.working_company||body.company),projectOwnerEmail,projectOwnerName,false);
 }else if(data.direct_manager_id){
  const directory=await db.prepare("SELECT data FROM records WHERE id=? AND module='project_managers' AND company=?").bind(data.direct_manager_id,canonicalCompany(data.working_company||body.company)).first<any>();
  if(!directory)throw Error('المدير المباشر غير مسجل لهذه الشركة');
  const details=JSON.parse(directory.data||'{}');
  resolved=await resolveEmployeeDirectManager(db,canonicalCompany(data.working_company||body.company),String(details.email||''),String(details.name||''),false);
  data._direct_manager_manual=true;
 }
 // Delegation is written only by the manager-assignment action.
 if(old&&managerAssignmentUnchanged&&!transferringEmployee&&!changingProject&&previous?.delegated_manager_email)data.delegated_manager_email=previous.delegated_manager_email;
 else delete data.delegated_manager_email;
 if(retainingLegacyEmployeeProject){
  if(Object.hasOwn(previous,'cost_allocations'))data.cost_allocations=previous.cost_allocations;
  else delete data.cost_allocations;
 }else if(parts!==undefined)data.cost_allocations=parts.length?await validatedProjectAllocation(db,parts,data.project_id,canonicalCompany(data.working_company||body.company),null,data):[];
 if(resolved){
  setEmployeeDirectManager(data,resolved,Boolean(data._direct_manager_manual));
  if(old&&(String(previous?.manager_email||'').trim().toLowerCase()!==resolved.email||normalizeManagerName(previous?.manager)!==normalizeManagerName(resolved.name)))delete data.delegated_manager_email;
 }
}
let linkedAccount=false;
if(old&&old.company!==body.company){
 if(mod!=='employees')throw Error('لا تغيّر شركة المعاملة بعد إنشائها');
 if(!companies.includes(body.company))throw Error('الشركة الجديدة غير معتمدة');
 if(!['admin','hr'].includes(u.role))throw Error('نقل الموظف بين الشركات يتطلب صلاحية مدير المنصة أو شؤون الموظفين');
 if(!visible(u,parse(old),(await db.prepare('SELECT * FROM records').all()).results.map(parse)))throw Error('غير مصرح بالوصول إلى شركة الموظف الحالية');
 if(!String(body.transfer_reason||'').trim())throw Error('سبب تغيير الشركة مطلوب لحفظ سجل النقل');
 const activeBatches=(await db.prepare("SELECT id,company,status FROM records WHERE module='payroll_batches' AND status<>'paid'").all()).results;
 const pendingIds=new Set(activeBatches.map((b:any)=>b.id));
 const payrollRows=(await db.prepare("SELECT company,data FROM records WHERE module='payroll'").all()).results;
 const activePayroll=payrollRows.some((r:any)=>{
  const d=JSON.parse(r.data||'{}');
  return d.employee_id===old.id&&!d.excluded&&pendingIds.has(d.batch_id);
 });
 if(activePayroll)throw Error('الموظف مدرج في مسير رواتب غير مصروف؛ استبعده من المسير أولًا أو أكمل الصرف ثم أعد تغيير الشركة');
 linkedAccount=Boolean(await db.prepare("SELECT 1 FROM members WHERE employee_id=? LIMIT 1").bind(old.id).first());
 if(linkedAccount&&u.role!=='admin')throw Error('الموظف مرتبط بحساب دخول؛ نقل الشركة يتطلب مدير المنصة لمراجعة نطاق صلاحيات الحساب');
 const history=Array.isArray(previous?._company_transfers)?previous._company_transfers:[];
 data._company_transfers=[...history,{from:old.company,to:body.company,at:now,by:u.email,reason:String(body.transfer_reason||'تصحيح بيانات الشركة').trim().slice(0,500)}];
 data._previous_company=old.company;
 data._linked_account_review_required=linkedAccount;
}
let returnLeaveRecord:any=null;
for(const field of (modules as any)[mod].fields){if((relationModules as any)[field.type]&&data[field.key]){const target=(relationModules as any)[field.type];const linked=await db.prepare('SELECT * FROM records WHERE id=? AND module=?').bind(data[field.key],target).first<any>();if(!linked||(linked.company!==body.company&&!(target==='projects'&&employeeProjectCompanyMatches(linked.company,JSON.parse(linked.data)._shared_companies,body.company,mod==='employees'?data.working_company:null))&&!(retainingLegacyEmployeeProject&&mod==='employees'&&target==='projects'&&field.key==='project_id'&&linked.id===previous?.project_id))||!visible(u,parse(linked),(await db.prepare('SELECT * FROM records').all()).results.map(parse)))throw Error('المرجع لا يتبع الشركة أو النطاق المختار');if(field.type==='employee')data.project_id=JSON.parse(linked.data).project_id||'';if(field.type==='employee'&&mod==='terminations'){const employeeData=JSON.parse(linked.data);if(employeeData.hire_date&&data.date<employeeData.hire_date)throw Error('إنهاء الخدمة لا يسبق تاريخ التعيين');if(data.case_status==='completed'&&data.date>saudiDate())throw Error('لا يكتمل التسجيل بتاريخ مستقبلي');if(data.resignation_id){const resignation=await db.prepare("SELECT data FROM records WHERE module='resignations' AND (id=? OR code=?) AND status='approved'").bind(data.resignation_id,data.resignation_id).first<any>();if(!resignation||JSON.parse(resignation.data).employee_id!==data.employee_id)throw Error('مرجع الاستقالة غير معتمد لهذا الموظف');}}if(field.type==='leave'){const leave=JSON.parse(linked.data);data.employee_id=leave.employee_id;data.project_id=leave.project_id||'';if(mod==='returns'){
 returnLeaveRecord=linked;
 if(!isReturnEligibleLeave({...linked,data:leave})||leave.start>saudiDate()||data.actual_return<leave.start||data.actual_return>saudiDate())throw Error('المباشرة تتطلب إجازة معتمدة بدأت بالفعل، وتاريخ حضور فعلي بين بدايتها واليوم');
 if(old&&!String(data.notes||'').trim())throw Error('سبب تصحيح تاريخ المباشرة مطلوب عند تعديل محضر قائم');
 data.leave_start=String(leave.start||'');
 data.leave_end=String(leave.end||'');
 data.expected_return=String(leave.expected_return||'');
 if(data.actual_return&&data.expected_return)data.return_difference_days=Math.round((Date.parse(data.actual_return)-Date.parse(data.expected_return))/86400000);
}if(mod==='leave_dues'){
 if(![...['draft','project_manager','projects_director','hr','finance'],'approved'].includes(linked.status)||leave._deleted||leave._archived)throw Error('حالة الإجازة لا تسمح بإعداد المستحقات');
 data.awaiting_leave_approval=linked.status!=='approved';
 // The request, not a manually entered field, owns the eligible paid-day count.
 const paidDays=leave.leave_type==='annual'?Number(leave.days||0)-Number(leave.unpaid_days??(leave.leave_payment==='unpaid'?leave.days:leave.paid_days!=null?Number(leave.days)-Number(leave.paid_days):0)):leave.leave_type==='unpaid'?0:Number(leave.days||0);
 data.days=Math.max(0,paidDays);
 if(!old){const linkedExisting=await db.prepare("SELECT id FROM records WHERE module='leave_dues' AND company=? AND json_extract(data,'$.leave_id')=? LIMIT 1").bind(body.company,linked.id).first<any>();if(linkedExisting)throw Error('مستحقات هذه الإجازة مسجلة بالفعل؛ افتح السجل الحالي لتعديله');}
 data.net=Math.round((data.salary_basis/30*data.days+data.travel_amount+data.other_amount-data.deductions)*100)/100;

}}if(field.type==='advance'){if(linked.status!=='paid')throw Error('يجب توثيق صرف السلفة قبل تسجيل السداد');data.employee_id=JSON.parse(linked.data).employee_id;data.project_id=JSON.parse(linked.data).project_id||'';const repayments=(await db.prepare("SELECT id,data FROM records WHERE module='repayments'").all()).results.map((r:any)=>({...JSON.parse(r.data),id:r.id})).filter((r:any)=>r.advance_id===linked.id&&r.id!==old?.id);if(data.amount+repayments.reduce((n:number,r:any)=>n+Number(r.amount||0),0)>Number(JSON.parse(linked.data).amount)+.001)throw Error('السداد يتجاوز الرصيد المتبقي');}if(field.type==='employee'&&mod==='payroll'){const e=JSON.parse(linked.data);data.salary=Number(e.salary??e.total_monthly_salary??0);data.basic=Number(e.basic??e.basic_salary??0);data.housing=Number(e.housing??e.housing_allowance??0);data.transport=Number(e.transport??e.transport_allowance??0);
data.overtime=Math.round(Number(data.overtime_hours||0)*(data.salary*0.65/30/8*1.5)*100)/100;
data.net=Math.round((data.salary+Number(data.bonus||0)+Number(data.extra_allowance||0)+data.overtime-Number(data.deductions||0)-Number(data.absence_deduction||0)-Number(data.advance_deduction||0))*100)/100;
if(data.net<0)throw Error('صافي الراتب سالب');
const cents=x=>Math.round(Number(x||0)*100);
if(cents(data.cash_amount)+cents(data.bank_amount)!==cents(data.net))throw Error('مجموع الكاش والتحويل البنكي يجب أن يساوي صافي الراتب');
data.method=cents(data.cash_amount)>0&&cents(data.bank_amount)>0?'mixed':cents(data.cash_amount)>0?'cash':'bank';}}}
if(mod==='leave'&&data.leave_type==='annual'){
 const split=await calculateAnnualLeaveSplit(db,data.employee_id,body.company,Number(data.days||0),data.leave_payment,u);
 if(split){
  delete data.annual_balance_pending;
  Object.assign(data,{paid_days:split.paid_days,unpaid_days:split.unpaid_days,leave_payment:split.leave_payment,balance_deducted:split.balance_deducted});
 }else Object.assign(data,{annual_balance_pending:true,paid_days:0,unpaid_days:0,leave_payment:'paid',balance_deducted:false});
}
// Persist a compact historical snapshot from the canonical employee record,
// not from values supplied by the browser. Reviewable payout fields stay editable.
if(mod!=='employees'&&['leave','advances','warnings','resignations','returns','terminations','leave_dues','settlements','appointments','payroll'].includes(mod)&&data.employee_id){
 const employeeRecord=await db.prepare("SELECT id,company,data FROM records WHERE id=? AND module='employees' AND company=?").bind(data.employee_id,body.company).first<any>();
 if(!employeeRecord)throw Error('الموظف المختار غير موجود في الشركة');
 const employee=JSON.parse(employeeRecord.data);
 const snapshot={employee_id:employeeRecord.id,company:body.company,name:String(employee.name||''),code:String(employee.code||''),job:String(employee.job||''),department:String(employee.department||''),project_id:String(employee.project_id||''),manager:String(employee.manager||''),direct_manager_id:String(employee.direct_manager_id||''),manager_email:String(employee.manager_email||''),manager_phone:String(employee.manager_phone||''),identity:String(employee.identity||''),nationality:String(employee.nationality||''),hire_date:String(employee.hire_date||''),salary:Number(employee.salary||0),basic:Number(employee.basic||0),housing:Number(employee.housing||0),transport:Number(employee.transport||0),bank_amount:Number(employee.bank_amount||0),cash_amount:Number(employee.cash_amount||0),bank:String(employee.bank||''),iban:String(employee.iban||'')};
 snapshot.working_company=String(employee.working_company||body.company);
 if(!old||previous?.employee_id!==data.employee_id||!previous?.employee_snapshot)data.employee_snapshot=snapshot;
  data.direct_manager={name:snapshot.manager,email:snapshot.manager_email,phone:snapshot.manager_phone,directory_id:snapshot.direct_manager_id};
 if(employee.project_id){
  const project=await db.prepare("SELECT company,data FROM records WHERE module='projects' AND id=?").bind(employee.project_id).first<any>();
  if(project){
   const projectDetails=JSON.parse(project.data);
   const managerEmail=String(projectDetails.manager_email||'').trim().toLowerCase();
   const manager=(await db.prepare("SELECT data FROM records WHERE module='project_managers' AND company=?").bind(body.company).all()).results.map((r:any)=>JSON.parse(r.data)).find((r:any)=>String(r.email||'').trim().toLowerCase()===managerEmail);
   if(managerEmail){
    data.project_id=employee.project_id;
    data.project_manager={name:manager?.name||projectDetails.manager_name||'',email:managerEmail,phone:manager?.phone||'',project_name:projectDetails.name||''};
   }
  }
 }
 if(mod==='leave_dues'){
  if(!Number(data.salary_basis))data.salary_basis=snapshot.salary;
  data.net=Math.round((Number(data.salary_basis)/30*Number(data.days)+Number(data.travel_amount||0)+Number(data.other_amount||0)-Number(data.deductions||0))*100)/100;
  if(data.net<0)throw Error('صافي مستحقات الإجازة سالب');
 }
 if(mod==='settlements'){
  if(!data.monthly_salary)data.monthly_salary=snapshot.salary;
  if(!data.beneficiary_name)data.beneficiary_name=snapshot.name;
  if(!data.beneficiary_identity)data.beneficiary_identity=snapshot.identity;
  if(!data.bank_name)data.bank_name=snapshot.bank;
  if(!data.iban)data.iban=snapshot.iban;
 }
}
if(mod==='payroll'&&(Number(data.absence_days)>payrollMonthDays(data.month)||Number(data.overtime_hours)>300))throw Error('الغياب أو ساعات الإضافي تتجاوز الحدود');if(mod==='settlements'){data.net=Math.round((Number(data.amount)-Number(data.deductions))*100)/100;if(data.net<0)throw Error('الخصم يتجاوز المستحقات');}if(mod==='payroll'&&!old){
 const duplicate=await db.prepare("SELECT id FROM records WHERE module='payroll' AND company=? AND code=?").bind(body.company,`${data.employee_id}:${data.month}`).first();
 if(duplicate)throw Error('مسير الموظف لهذا الشهر موجود بالفعل؛ افتحه للتعديل بدل إنشاء سجل مكرر');
}
const id=old?.id||crypto.randomUUID();
const returnSyncUpdates:any[]=[];
const returnPayrollSync={updated:0,created:0,status:'none'};
if(mod==='returns'){
 if(!returnLeaveRecord)throw Error('اختر إجازة معتمدة لتسجيل المباشرة');
 const leaveData=JSON.parse(returnLeaveRecord.data||'{}');
 const existingReturn=await db.prepare("SELECT id FROM records WHERE module='returns' AND company=? AND code=? LIMIT 1").bind(body.company,String(data.leave_id)).first<any>();
 if(existingReturn&&String(existingReturn.id)!==String(id))throw Error('تم تسجيل مباشرة هذه الإجازة مسبقًا؛ افتح محضر المباشرة الموجود');
 if(leaveData.return_record_id&&String(leaveData.return_record_id)!==String(id))throw Error('الإجازة مرتبطة مسبقًا بمحضر مباشرة آخر');
 const employeeRecord=await db.prepare("SELECT id,data,revision FROM records WHERE id=? AND module='employees' AND company=?").bind(data.employee_id,body.company).first<any>();
 if(!employeeRecord)throw Error('تعذر الوصول إلى سجل الموظف المرتبط بالإجازة');
 const employeeData=JSON.parse(employeeRecord.data||'{}');
 const currentPayrollMonth=String(data.actual_return||'').slice(0,7);
 const paidPeriods=(await db.prepare("SELECT data FROM records WHERE module='leave' AND status IN ('approved','finance','paid') AND json_extract(data,'$.employee_id')=? AND json_extract(data,'$.leave_type') IN ('sick','annual_personal_day','umrah')").bind(data.employee_id).all()).results.map(row=>JSON.parse(row.data)).filter(period=>!period._deleted);
 const returnAttendance=returnPeriodAttendance(leaveData,data.actual_return,currentPayrollMonth,paidPeriods);
 if(!returnAttendance.valid)throw Error('لا يمكن احتساب المباشرة؛ تحقق من بداية الإجازة ونهايتها وتاريخ العودة الفعلي');
 const referenceSalary=Number(employeeData.salary||Number(employeeData.basic||0)+Number(employeeData.housing||0)+Number(employeeData.transport||0));
 const updatedLeave={...leaveData,return_record_id:id,return_status:'completed',actual_return:data.actual_return,return_recorded_at:now,return_recorded_by:u.email,return_last_updated_by:u.email,return_last_updated_at:now};
 returnSyncUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='leave' AND revision=? AND COALESCE(data::jsonb->>'return_record_id','') IN ('',?)")
 .bind(JSON.stringify(updatedLeave),now,mutation,returnLeaveRecord.id,returnLeaveRecord.revision,id));
 // Older returns must not overwrite a later actual return on the employee profile.
 if(!employeeData.last_return_date||String(employeeData.last_return_leave_id||'')===String(data.leave_id)||data.actual_return>=employeeData.last_return_date){
  const updatedEmployee={...employeeData,last_return_date:data.actual_return,last_return_leave_id:data.leave_id,last_return_absence_days:returnAttendance.absence_days,last_return_payable_days:returnAttendance.payable_days,last_return_absence_amount:salaryAbsenceDeduction(referenceSalary,returnAttendance.absence_days,currentPayrollMonth),last_return_payroll_month:currentPayrollMonth,employment_status:employeeData.employment_status==='terminated'||employeeData.employment_status==='inactive'?employeeData.employment_status:'active',employee_status:employeeData.employee_status==='terminated'||employeeData.employee_status==='inactive'?employeeData.employee_status:'active',return_recorded_at:now};
  returnSyncUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?")
   .bind(JSON.stringify(updatedEmployee),now,mutation,employeeRecord.id,employeeRecord.revision));
 }
 // The return-to-work event updates the current open payroll in the same transaction.
 // Approved, paid, and prior-month batches remain untouched.
 const month=String(data.actual_return).slice(0,7);
 const attendance=returnAttendance;
 const returnHistory=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND json_extract(data,'$.employee_id')=?) OR (module='employees' AND id=?)").bind(data.employee_id,data.employee_id).all()).results.map(parse);
 const afterReturnHistory=[...returnHistory.filter(r=>r.id!==id&&r.id!==returnLeaveRecord.id),
  {id:returnLeaveRecord.id,module:'leave',status:returnLeaveRecord.status,data:updatedLeave},
  {id,module:'returns',status:'completed',data:{...data,leave_id:returnLeaveRecord.id}}];
 const resetReturnReview=(prior:any)=>({split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null,
  manager_payroll_review_at:null,manager_payroll_review_by:null,manager_payroll_review_revision:null,
  projects_basket_approved_at:null,projects_basket_approved_by:null,projects_basket_revision:null,
  projects_preview_reviewed_at:null,projects_preview_reviewed_by:null,projects_preview_reviewed_revision:null,
  projects_preview_batch_revision:null,projects_preview_employee_revision:null,
  individual_finance_sent_at:null,individual_finance_sent_by:null,individual_finance_revision:null,
  individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,
  ...(prior.manager_projects_sent_at?{manager_projects_sent_at:null,manager_projects_sent_by:null,manager_projects_sent_revision:null,manager_projects_returned_at:now,manager_projects_returned_by:u.email,manager_projects_return_note:'تسجيل المباشرة؛ يلزم مراجعة الراتب من جديد'}:{}),
  needs_review:true});
 data.absence_days=attendance.absence_days;
 data.payable_days=attendance.payable_days;
 data.unpaid_leave_days=attendance.unpaid_leave_days;
 data.late_days=attendance.late_days;
 const workCompany=String(employeeData.working_company||body.company);
 const openBatches=(await db.prepare("SELECT * FROM records WHERE module='payroll_batches' AND company=?").bind(workCompany).all()).results;
 const monthlyBatch=openBatches.find((b:any)=>{const d=JSON.parse(b.data||'{}');return d.month===month&&!d.source_batch_id});
 const payrollRows=(await db.prepare("SELECT * FROM records WHERE module='payroll'").all()).results;
 const matched=payrollRows.filter((r:any)=>{const d=JSON.parse(r.data||'{}');return String(d.employee_id)===String(data.employee_id)&&String(d.month)===month});
 const current=matched.find((r:any)=>monthlyBatch&&JSON.parse(r.data||'{}').batch_id===monthlyBatch.id);
 data.payroll_sync_month=month;
 // Reconcile the month of actual attendance; never rewrite a different (current) payroll month.
 if(monthlyBatch&&['draft','manager_review','projects_review'].includes(monthlyBatch.status)&&current&&current.status!=='paid'&&!JSON.parse(current.data||'{}').paid_at){
  const prior=JSON.parse(current.data||'{}');
  if(prior.excluded){
   data.payroll_sync_status='excluded_needs_restore';returnPayrollSync.status='excluded_needs_restore';
  }else{
   const monthlySalary=Number(prior.basic||0)+Number(prior.housing||0)+Number(prior.transport||0);
   let payrollDays=attendance.absence_days;
   let automaticDays=payrollDays;
   if(isFullyPaidLeave(leaveData.leave_type)){
    const history=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND json_extract(data,'$.employee_id')=?) OR (module='employees' AND id=?)").bind(data.employee_id,data.employee_id).all()).results.map(parse);
    const otherHistory=history.filter(r=>r.id!==id&&r.id!==returnLeaveRecord.id);
    automaticDays=payrollAttendanceFromRecords([...otherHistory,{id:returnLeaveRecord.id,module:'leave',status:returnLeaveRecord.status,data:updatedLeave}],data.employee_id,month).absence_days;
    const tracked=Number(prior.return_absence_days??(prior.return_to_work_at?prior.absence_days:0));
    payrollDays=Math.min(payrollMonthDays(month),automaticDays+Math.max(0,Number(prior.absence_days||0)-tracked));
   }
   const newAbsenceDeduction=salaryAbsenceDeduction(monthlySalary,payrollDays,month);
   const newNet=Math.round((monthlySalary+Number(prior.bonus||0)+Number(prior.extra_allowance||0)+Number(prior.overtime||0)-newAbsenceDeduction-Number(prior.advance_deduction||0)-Number(prior.deductions||0)-Number(prior.scheduled_deduction||0))*100)/100;
   if(newNet<0)throw Error('الخصومات تتجاوز المستحق بعد المباشرة؛ يلزم تصحيح المسير');
   const bank=Math.max(0,Number(prior.bank_amount||0));
   const updated={...prior,...resetReturnReview(prior),employment_status:'active',return_to_work_at:data.actual_return,return_record_id:id,
    cost_project_id:employeeData.project_id||prior.project_id||'',
    absence_days:payrollDays,return_absence_days:automaticDays,absence_deduction:newAbsenceDeduction,
    return_payable_days:payrollMonthDays(month)-payrollDays,return_unpaid_leave_days:attendance.unpaid_leave_days,
    return_late_days:attendance.late_days,net:newNet,bank_amount:bank,cash_amount:Math.round(Math.max(0,newNet-bank)*100)/100,
    split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,
    reviewed_by:null,reviewed_at:null,
    review_reason:[prior.review_reason,'اعتماد مباشرة الموظف؛ يلزم مراجعة حضور الشهر وتوزيع الراتب'].filter(Boolean).join('؛ ')};
   returnSyncUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=?")
    .bind(JSON.stringify(updated),now,mutation,current.id,current.revision));
   returnPayrollSync.updated++;returnPayrollSync.status='updated';
   data.payroll_sync_status='updated';
  }
 }else if(monthlyBatch&&monthlyBatch.status==='draft'&&!payrollReturnHold(afterReturnHistory,data.employee_id,month)&&!matched.some((r:any)=>!JSON.parse(r.data||'{}').excluded)){
  const basic=Number(employeeData.basic??employeeData.basic_salary??0);
  const housing=Number(employeeData.housing??employeeData.housing_allowance??0);
  const transport=Number(employeeData.transport??employeeData.transport_allowance??0);
  const salary=Math.round(Number(employeeData.salary??employeeData.total_monthly_salary??basic+housing+transport)*100)/100;
  const loans=(await db.prepare("SELECT * FROM records WHERE module='advances' AND status='paid'").all()).results.map((r:any)=>({...r,data:JSON.parse(r.data||'{}')})).filter((r:any)=>!r.data._deleted);
  const repayments=(await db.prepare("SELECT * FROM records WHERE module='repayments'").all()).results;
  const sums=new Map();
  for(const r of repayments){const d=JSON.parse(r.data||'{}');if(!d._deleted)sums.set(d.advance_id,(sums.get(d.advance_id)||0)+advanceCents(d.amount));}
  const allocations=calculateScheduledAdvances({loans,sums},data.employee_id,month,Math.max(0,advanceCents(salary)-advanceCents(salaryAbsenceDeduction(salary,attendance.absence_days,month))));
  const loanDeduction=allocations.reduce((n:number,a:any)=>n+advanceCents(a.amount),0)/100;
  const employeePayrollId=crypto.randomUUID();
  const line={batch_id:monthlyBatch.id,employee_id:data.employee_id,source_company:body.company,working_company:workCompany,month,
   employee_name:employeeData.name||'',employee_number:employeeData.code||employeeRecord.id,
   employment_status:'active',project_id:employeeData.project_id||'',cost_company:workCompany,cost_project_id:employeeData.project_id||'',
   manager_reviewed:false,manager_notes:'',basic,housing,transport,salary,bonus:0,extra_allowance:0,overtime_hours:0,overtime:0,
   absence_days:attendance.absence_days,absence_deduction:salaryAbsenceDeduction(salary,attendance.absence_days,month),return_payable_days:attendance.payable_days,return_unpaid_leave_days:attendance.unpaid_leave_days,return_late_days:attendance.late_days,advance_deduction:loanDeduction,advance_allocations:allocations,deductions:0,
   net:Math.round((salary-salaryAbsenceDeduction(salary,attendance.absence_days,month)-loanDeduction)*100)/100,cash_amount:0,bank_amount:0,split_confirmed:false,excluded:false,
   exception_note:'',needs_review:false,review_reason:'أضيف إلى المسير بعد تسجيل المباشرة؛ راجع استحقاق الشهر والغياب والسلف والتوزيع',
   notes:'',method:'bank',return_to_work_at:data.actual_return,return_record_id:id,
   added_to_batch_at:now,added_to_batch_by:u.email,added_reason:'approved_return_to_work'};
  const batchData=JSON.parse(monthlyBatch.data||'{}');
  returnSyncUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll_batches' AND revision=? AND status='draft'")
    .bind(JSON.stringify({...batchData,employee_count:Number(batchData.employee_count||0)+1}),now,mutation,monthlyBatch.id,monthlyBatch.revision));
  returnSyncUpdates.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) SELECT ?,'payroll',?,?,?,'draft',1,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM records WHERE module='payroll' AND data::jsonb->>'employee_id'=? AND data::jsonb->>'month'=? AND COALESCE(data::jsonb->>'excluded','false')<>'true')")
    .bind(employeePayrollId,workCompany,data.employee_id+':'+month+':'+monthlyBatch.id,JSON.stringify(line),u.email,now,now,mutation,data.employee_id,month));
  returnPayrollSync.created++;returnPayrollSync.status='created';data.payroll_sync_status='created';
 }else{
  data.payroll_sync_status=monthlyBatch?monthlyBatch.status==='paid'?'paid_batch_unchanged':monthlyBatch.status==='draft'?'excluded_needs_restore':'requires_payroll_return_to_draft':'next_payroll_generation';
  returnPayrollSync.status=data.payroll_sync_status;
 }
 // A late return can release an earlier open month; never silently reuse the
 // prior review on that month. Attendance synchronization recalculates the exact
 // historical month before another approval, without touching paid rows.
 for(const row of payrollRows){
  const prior=JSON.parse(row.data||'{}');
  if(prior.employee_id!==data.employee_id||prior.month===month||prior.month<leaveData.start.slice(0,7)||prior.month>month||prior.excluded||prior._deleted||prior._archived||prior.paid_at||row.status==='paid')continue;
  const batch=openBatches.find((b:any)=>b.id===prior.batch_id);
  if(!batch||!['draft','manager_review','projects_review'].includes(batch.status)||payrollReturnHold(afterReturnHistory,data.employee_id,prior.month))continue;
  const updated={...prior,...resetReturnReview(prior),review_reason:[prior.review_reason,'اعتماد مباشرة الموظف؛ يلزم مراجعة حضور الشهر وتوزيع الراتب'].filter(Boolean).join('؛ ')};
  returnSyncUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.status IN ('draft','manager_review','projects_review'))").bind(JSON.stringify(updated),now,mutation,row.id,row.revision,batch.id));
  returnPayrollSync.updated++;
 }
}

const centsOf=(value:any)=>Math.round(Number(value||0)*100);
const salaryFieldsChanged=mod==='employees'&&Boolean(old)&&(['basic','housing','transport','salary','bank_amount','cash_amount'].some(k=>centsOf(previous?.[k])!==centsOf(data[k]))||String(previous?.payment_method||'')!==String(data.payment_method||''));
const changingWorkingCompany=mod==='employees'&&Boolean(old)&&canonicalCompany(previous?.working_company||old.company)!==canonicalCompany(data.working_company||body.company);
const linkedPayrollUpdates:any[]=[];
const synchronizedMonths:string[]=[];
if(mod==='employees'&&old&&!changingWorkingCompany){
 const calculateScheduled=salaryFieldsChanged?await scheduledDeductionContext(db):null;
 const salaryLoans=salaryFieldsChanged?(await db.prepare("SELECT * FROM records WHERE module='advances' AND status='paid'").all()).results.map(parse).filter((r:any)=>!r.data._deleted):[];
 const salaryRepayments=salaryFieldsChanged?(await db.prepare("SELECT * FROM records WHERE module='repayments'").all()).results.map(parse).filter((r:any)=>!r.data._deleted):[];
 const salaryLoanSums=new Map();for(const p of salaryRepayments)salaryLoanSums.set(p.data.advance_id,(salaryLoanSums.get(p.data.advance_id)||0)+advanceCents(p.data.amount));
 const active=(await db.prepare("SELECT * FROM records WHERE module='payroll_batches'").all()).results;
 const batches=new Map(active.map((r:any)=>[r.id,r]));
 const rows=(await db.prepare("SELECT * FROM records WHERE module='payroll'").all()).results;
 for(const r of rows){
  const d=JSON.parse(r.data||'{}');
  if(d.employee_id!==old.id||d.excluded||d._deleted||d._archived||d.paid_at||r.status==='paid')continue;
  const batch:any=batches.get(d.batch_id);
  if(!batch){if(!salaryFieldsChanged)continue;throw Error('تعذر تحديد مسير الرواتب المرتبط بالموظف، يرجى مراجعة المالية');}
  if(batch.status==='paid'||(!salaryFieldsChanged&&!['draft','manager_review'].includes(batch.status)))continue;
  if(!['draft','manager_review'].includes(batch.status))throw Error('تغيير الراتب يتطلب إعادة مسير '+(JSON.parse(batch.data||'{}').month||'')+' إلى مرحلة التجهيز أو مراجعة مدراء المشاريع قبل حفظه');
  const identityPatch={employee_name:data.name||d.employee_name,employee_number:data.code||d.employee_number,job:data.job||data.job_title||'',job_title:data.job||data.job_title||'',employment_status:data.employment_status||data.employee_status||d.employment_status};
  const identityChanged=Object.entries(identityPatch).some(([key,value])=>String(d[key]??'')!==String(value??''));
  const masterProject=String(data.project_id||'');
  const oldProject=String(d.project_id||'');
  const projectChanged=!oldProject&&Boolean(masterProject);
  const allocations=Array.isArray(d.cost_allocations)?d.cost_allocations:[];
  const manualCost=Boolean(d.cost_project_override)||(!d.employee_allocation_inherited&&(allocations.length>1||allocations.some((part:any)=>String(part.project_id||'')!==String(d.cost_project_id||oldProject))));
  const distributionChanged=!oldProject&&!manualCost&&Boolean(masterProject);
  // A submitted/basket/finance payroll must be returned explicitly before changing its cost allocation.
  if(!salaryFieldsChanged&&(projectChanged||distributionChanged)&&(d.manager_projects_sent_at||d.projects_basket_approved_at||individualFinanceReserved({data:d})))continue;
  const projectPatch=(projectChanged||distributionChanged)?{project_id:masterProject,project_name:data.project_name||'',project_number:data.project_number||'',...(manualCost?{}:{cost_project_id:masterProject,cost_project_name:data.project_name||'',employee_allocation_inherited:Boolean(data.cost_allocations?.length),cost_allocations:data.cost_allocations?.length?data.cost_allocations:masterProject?[{project_id:masterProject,percent:100}]:[]}),employee_project_synced_at:now}: {};
  if((projectChanged||distributionChanged)&&!salaryFieldsChanged){
   const revised={...d,...projectPatch,...identityPatch,split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null,needs_review:true,review_reason:[d.review_reason,'تغير مشروع الموظف؛ يلزم إعادة المراجعة'].filter(Boolean).join('؛ ')};
   linkedPayrollUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.status IN ('draft','manager_review'))").bind(JSON.stringify(revised),now,mutation,r.id,r.revision,batch.id));
   linkedPayrollUpdates.push(db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,r.id,'payroll_employee_project_sync',now,JSON.stringify({employee_id:old.id,month:d.month,from_project:oldProject,to_project:masterProject,manual_cost_preserved:manualCost,requires_review:true}),r.id,mutation));
   synchronizedMonths.push(d.month||JSON.parse(batch.data||'{}').month||'');
   continue;
  }
  if(!salaryFieldsChanged){
   if(!identityChanged)continue;
   const net=Number(d.net),bank=bankAfterAdvance(Number(data.bank_amount??d.bank_amount??0),net,d.advance_deduction);
   if(!Number.isFinite(net)||!Number.isFinite(bank))throw Error('مبالغ المسير غير صالحة');
   if(centsOf(bank)===centsOf(d.bank_amount)&&Math.max(0,centsOf(net)-centsOf(bank))===centsOf(d.cash_amount)&&!identityChanged)continue;
  }
  const base=salaryFieldsChanged?Number(data.basic):Number(d.basic),housing=salaryFieldsChanged?Number(data.housing):Number(d.housing),transport=salaryFieldsChanged?Number(data.transport):Number(d.transport),salary=salaryFieldsChanged?Number(data.salary):Number(d.salary);
  const hours=Number(d.overtime_hours||0),bonus=Number(d.bonus||0),additional=Number(d.extra_allowance||0);
  const overtime=salaryFieldsChanged?Math.round(hours*(salary*0.65/30/8*1.5)*100)/100:Number(d.overtime||0);
  const absence=salaryFieldsChanged?salaryAbsenceDeduction(salary,Number(d.absence_days||0),d.month):Number(d.absence_deduction||0);
  let bank=Math.max(0,Number(data.bank_amount??d.bank_amount??0));
  // Recalculate advances against the available wage, then recover from cash and bank if needed.
  const beforeLoans=salary+bonus+additional+overtime-absence-Number(d.deductions||0);
  const advances=salaryFieldsChanged?calculatePayrollAdvances({loans:salaryLoans,payments:salaryRepayments,sums:salaryLoanSums},old.id,d.month,Math.max(0,centsOf(beforeLoans)),d.unscheduled_advance_deduction):d.advance_allocations||[];
  const advanceDeduction=salaryFieldsChanged?advances.reduce((total:number,part:any)=>total+centsOf(part.amount),0)/100:Number(d.advance_deduction||0);
  const beforeScheduled=(centsOf(beforeLoans)-centsOf(advanceDeduction))/100;
  bank=bankAfterAdvance(bank,beforeScheduled,advanceDeduction);
  const scheduled=salaryFieldsChanged?calculateScheduled!(old.id,d.month,beforeScheduled,bank):{scheduled_deduction:d.scheduled_deduction||0,scheduled_deduction_allocations:d.scheduled_deduction_allocations||[]};
  const net=salaryFieldsChanged?(centsOf(beforeScheduled)-centsOf(scheduled.scheduled_deduction))/100:Number(d.net);
  if(!Number.isFinite(net)||!Number.isFinite(bank))throw Error('مبالغ المسير غير صالحة');
  const paymentConflict=net<0||centsOf(bank)>centsOf(net);
  const cash=Math.max(0,centsOf(net)-centsOf(bank))/100;
  const revised={...d,...projectPatch,...identityPatch,basic:base,housing,transport,salary,overtime,absence_deduction:absence,advance_allocations:advances,advance_deduction:advanceDeduction,...scheduled,net,bank_amount:bank,cash_amount:cash,method:bank===0&&cash>0?'cash':cash>0?'mixed':'bank',
    split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,
    reviewed_by:null,reviewed_at:null,needs_review:true,
    review_reason:[d.review_reason,'تغير الراتب أو توزيع الصرف من سجل الموظفين؛ يلزم إعادة المراجعة',paymentConflict?'الكاش غير كافٍ أو الصافي سالب؛ يجب تصحيح توزيع الصرف قبل الاعتماد':''].filter(Boolean).join('؛ '),
    employee_salary_synced_at:now,employee_salary_synced_by:u.email,employee_salary_source_revision:old.revision+1};
  linkedPayrollUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.status IN ('draft','manager_review'))")
    .bind(JSON.stringify(revised),now,mutation,r.id,r.revision,batch.id));
  linkedPayrollUpdates.push(db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)")
    .bind(crypto.randomUUID(),u.email,r.id,'payroll_salary_sync',now,JSON.stringify({employee_id:old.id,month:d.month,old_basic:d.basic,new_basic:base,old_salary:d.salary,new_salary:salary,old_net:d.net,new_net:net,old_bank:d.bank_amount,new_bank:bank,old_cash:d.cash_amount,new_cash:cash,requires_review:true}),r.id,mutation));
  synchronizedMonths.push(d.month||JSON.parse(batch.data||'{}').month||'');
 }
 if(salaryFieldsChanged)data._last_salary_change={at:now,by:u.email,from_basic:previous?.basic,to_basic:data.basic,from_salary:previous?.salary,to_salary:data.salary,synchronized_payroll_months:synchronizedMonths};
}
if(mod==='projects'&&!old){
 const serial=await db.prepare("SELECT nextval('hr.project_code_seq')::text AS code").first<any>();
 if(!serial?.code||!/^\d{4,8}$/.test(String(serial.code)))throw Error('تعذر توليد رمز تسلسلي للمشروع');
 data.code=String(serial.code);
}
// Allocate one database-backed serial for every newly saved HR form. The sequence is
// shared across modules so concurrent writes cannot reuse a document number.
// Existing records retain their original references; business keys (leave id, payroll
// period, employee number) continue to serve their existing lookup semantics.
if(old){
 const originalNo=String(previous?.document_no||'').trim();
 if(originalNo)data.document_no=originalNo;
 if(['appointments','employees'].includes(mod)&&!originalNo){
  const serial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
  if(!serial||!/^\d{4,12}$/.test(String(serial)))throw Error('تعذر توليد رقم النموذج');
  data.document_no=(mod==='employees'?'EMP':'APT')+'-'+saudiDate().slice(0,4)+'-'+String(serial).padStart(6,'0');
 }
}else{
 const serial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
 if(!serial||!/^\d{4,12}$/.test(String(serial)))throw Error('تعذر توليد رقم النموذج؛ أعد المحاولة');
 const prefix=({work_suspensions:'SUS',appointments:'APT',leave:'LEV',advances:'ADV',warnings:'WRN',resignations:'RES',returns:'RTW',leave_dues:'LDU',settlements:'SET',terminations:'TER',repayments:'RPA',payroll:'PAY',payroll_batches:'PBA',employees:'EMP',projects:'PRJ',project_managers:'MGR',company_profiles:'CMP',vehicles:'VEH',office_rents:'RENT'} as Record<string,string>)[mod]||'HR';
 data.document_no=prefix+'-'+saudiDate().slice(0,4)+'-'+String(serial).padStart(6,'0');
}
if(directReview)data.return_review=markReturnedRequestReviewed(returnedRecord,u,now);
const code=mod==='office_rents'?`${body.company}:${data.contract_no}:${data.start}`:mod==='warnings'&&data.warning_type!=='notice'?data.employee_id+':'+data.sequence:['returns','leave_dues'].includes(mod)?data.leave_id:mod==='company_profiles'?body.company:mod==='payroll'?`${data.employee_id}:${data.month}`:data.code||null;
const employeeInsertSql=[
 "INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation)",
 "SELECT ?, 'employees', ?, next_code.code,",
 "replace(?::text, '\"code\":\"AUTO\"', '\"code\":\"' || next_code.code || '\"')::jsonb::text,",
 "'draft', 1, ?, ?, ?, ?",
 "FROM (SELECT (COALESCE(MAX(CASE WHEN code ~ '^[0-9]{1,12}$'",
 "THEN code::bigint END),70000)+1)::text AS code",
 "FROM records WHERE module='employees') next_code RETURNING code"
].join(' ');
const stmt=old
 ?db.prepare(mod==='returns'?'UPDATE records SET company=?,data=?,code=?,status=\'completed\',revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?':'UPDATE records SET company=?,data=?,code=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?')
   .bind(body.company,JSON.stringify(data),code,now,mutation,id,old.revision)
 :mod==='employees'
  ?db.prepare(employeeInsertSql).bind(id,body.company,JSON.stringify(data),u.email,now,now,mutation)
  :db.prepare('INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id,mod,body.company,code,JSON.stringify(data),mod==='returns'?'completed':'draft',1,u.email,now,now,mutation);
const result=await db.transaction(async()=>{
 if(changingWorkingCompany)synchronizedMonths.push(...await syncWorkingCompanyDrafts(db,old,previous,data,body.company,u.email,now,mutation,salaryFieldsChanged));
 // Renaming a contract cost center updates only that record's employee labels.
 // Other contracts and their cost centers remain independent, even in a legacy group.
 if(mod==='projects'&&old&&(String(previous?.name)!==String(data.name)||String(previous?.project_number||'')!==String(data.project_number||''))){
  if(previous?._project_group_id&&u.role!=='admin'&&String(previous?.name)!==String(data.name))throw Error('تعديل اسم المشروع من صلاحيات المدير العام؛ يمكن تعديل بيانات مركز التكلفة الأخرى دون تغيير الاسم');
  await db.prepare("UPDATE records SET data=(data::jsonb || jsonb_build_object('project_name',?::text,'project_number',?::text))::text,revision=revision+1,updated_at=?,mutation=? WHERE module='employees' AND json_extract(data,'$.project_id')=? AND COALESCE(data::jsonb->>'_deleted','false')<>'true' AND COALESCE(data::jsonb->>'_archived','false')<>'true' AND (data::jsonb->>'project_name' IS DISTINCT FROM ?::text OR data::jsonb->>'project_number' IS DISTINCT FROM ?::text)").bind(String(data.name||''),String(data.project_number||''),now,mutation,old.id,String(data.name||''),String(data.project_number||'')).run();
 }
 const managerFieldsChanged=mod==='employees'&&old&&['manager','manager_email','manager_phone','direct_manager_id','delegated_manager_email','_manager_assignment_excluded'].some(k=>String(previous?.[k]??'')!==String(data[k]??''));
 const managerUpdates=managerFieldsChanged?await pendingManagerUpdates(db,[{record:old,data}],now,mutation):[];
 const result=await db.batch([...returnSyncUpdates,stmt,...linkedPayrollUpdates,...managerUpdates,db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,id,directReview?'returned_request_reviewed':old?'update':'create',now,JSON.stringify({module:mod,company:body.company,leave_id:mod==='returns'?data.leave_id:undefined,actual_return:mod==='returns'?data.actual_return:undefined,return_payroll_sync:mod==='returns'?returnPayrollSync:undefined,salary_changed:salaryFieldsChanged,synced_payroll_count:synchronizedMonths.length,...(transferringEmployee?{transfer_from:old.company,transfer_to:body.company,historical_records_preserved:true,linked_account_review_required:linkedAccount}:{})}),id,mutation)]);if(returnSyncUpdates.some((_:any,i:number)=>!result[i]?.meta?.changes)||!result[returnSyncUpdates.length]?.meta?.changes||linkedPayrollUpdates.some((_:any,i:number)=>i%2===0&&!result[returnSyncUpdates.length+1+i]?.meta?.changes)||managerUpdates.some((_:any,i:number)=>result[returnSyncUpdates.length+1+linkedPayrollUpdates.length+i]?.meta?.changes!==1))throw Error('تغير سجل الموظف أو المعاملة أثناء الحفظ؛ حدّث الصفحة وأعد المحاولة');return result;});return json({ok:true,id,...(mod==='employees'&&!old?{employee_code:result[0]?.results?.[0]?.code}:{}),payroll_synced:synchronizedMonths.length,return_payroll_sync:mod==='returns'?returnPayrollSync:undefined,company_transferred:transferringEmployee,linked_account_review_required:linkedAccount});}catch(e:any){return json({error:['401','403'].includes(e.message)?'غير مصرح':e.constraint_name==='hr_personal_day_employee_year' || e.message?.includes('hr_personal_day_employee_year')?'يوجد طلب يوم شخصي لهذا الموظف في السنة الميلادية المحددة':e.message?.includes('UNIQUE')?'الرقم أو السجل موجود مسبقًا':e.message||'تعذر الحفظ'},['401','403'].includes(e.message)?Number(e.message):400);}}


 THEN code::bigint END),70000)+1)::text AS code FROM records WHERE module='employees') next_code",
  "WHERE EXISTS(SELECT 1 FROM records p WHERE p.id=? AND p.module='projects' AND p.revision=?) RETURNING code"
 ].join(' ');
 const result=await db.batch([
  db.prepare(insertSql).bind(id,company,JSON.stringify(employee),u.email,now,now,mutation,project.id,project.revision),
  db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,id,'manager_employee_profile_created',now,JSON.stringify({project_id:project.id,financial_review_pending:true}),id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('تغير تخصيص المشروع أثناء الحفظ؛ حدّث الصفحة وأعد المحاولة');
 return json({ok:true,id,code:result[0]?.results?.[0]?.code,financial_review_pending:true});
}
if(body.action==='save_manager_employee_profile'){
 if(!assignedEmployeeProfileActor(u)||!permission(u,'manager_employee_profile','edit'))throw Error('403');
 const records=(await db.prepare("SELECT id,module,company,status,data,revision FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
 const employee=records.find((r:any)=>r.module==='employees'&&r.id===body.id);
 if(!canEditAssignedEmployeeProfile(u,employee,records))throw Error('403');
 if(employee.revision!==body.revision)throw Error('تغير سجل الموظف؛ أعد فتحه قبل التعديل');
 const values=body.changes,fields=managerProfileFields;
 if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).some(k=>!fields.includes(k)))throw Error('حقول تعديل الموظف غير صالحة');
 const patch:Record<string,string>={};
 for(const [key,value] of Object.entries(values)){
  if(typeof value!=='string'||value.length>4000||key==='name'&&!value.trim())throw Error('راجع بيانات الموظف');
  if(key==='name'&&!permission(u,'employee_name','edit'))throw Error('403');
   if(['iqama_expiry','health_insurance_expiry'].includes(key)&&value.trim()&&!/^\d{4}-\d{2}-\d{2}$/.test(value.trim()))throw Error('تاريخ غير صالح');
  if(value.trim()!==String(employee.data[key]||''))patch[key]=value.trim();
 }
 if(!Object.keys(patch).length)return json({ok:true});
 const changingStatus=Object.prototype.hasOwnProperty.call(patch,'employment_status');
 let nextStatus=employee.status,statusAudit=null;
 if(changingStatus){
  if(!permission(u,'employee_status','edit'))throw Error('403');
  const lifecycle=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations','leave','returns') AND data::jsonb->>'employee_id'=?").bind(employee.id).all()).results.map(parse);
  const changed=managerEmployeeStatusPatch(employee,patch.employment_status,lifecycle,saudiDate(),u.email,now);
  Object.assign(patch,changed);statusAudit=changed.manager_employment_status_change;
  nextStatus=changed.employment_status==='inactive'?'inactive':changed.employment_status==='active'?'active':'draft';
 }
 const assignment=employeeManagerAssignment(employee,records);
 const project=assignment.project;
 const statements=[db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=?"+(changingStatus?",status=?":"")+" WHERE id=? AND module='employees' AND revision=?"+(project?" AND EXISTS(SELECT 1 FROM records p WHERE p.id=? AND p.module='projects' AND p.revision=?)":"")).bind(JSON.stringify({...employee.data,...patch}),now,mutation,...(changingStatus?[nextStatus]:[]),employee.id,employee.revision,...(project?[project.id,project.revision]:[])),db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,employee.id,'manager_employee_profile_update',now,JSON.stringify({fields:Object.keys(patch),...(statusAudit?{status_change:statusAudit,payroll_amounts_unchanged:true}:{})}),employee.id,mutation)];
 const result=await db.batch(statements);
 if(!result[0]?.meta?.changes)throw Error('تغير سجل الموظف أو تخصيصه؛ أعد فتحه قبل التعديل');
 return json({ok:true});
}
if(body.action==='save_manager_assignment'){
 await saveManagerAssignment(db,u,body,now,mutation);
 return json({ok:true});
}
if(body.action==='monthly_inputs_list'||body.action==='monthly_inputs_save'){
 const perms=typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{};
 const fields=[["overtime_hours","monthly_overtime:edit","الساعات الإضافية",300],["absence_days","monthly_absence:edit","أيام الغياب",31],["bonus","monthly_bonus:edit","المكافآت",1000000],["extra_allowance","monthly_allowance:edit","الاستحقاقات الإضافية",1000000],["deductions","monthly_deductions:edit","الخصومات الشهرية",1000000]];
 const enabled=fields.filter(f=>u.role==='admin'||perms[f[1]]===true);
 if((!enabled.length&&!(body.action==='monthly_inputs_list'&&u.role==='administrative_assistant'&&perms['monthly_submit:approve']===true))||!permittedRead(u,'employees')||!permittedRead(u,'payroll_batches'))throw Error('403');
 const all=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers','payroll','payroll_batches','leave','returns')").all()).results.map(parse);
 const requestedMonth=String(body.month||saudiDate().slice(0,7));if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth))throw Error('شهر غير صالح');
 const payrollScope=assignedPayrollScopeRequired(u)?managerPayrollScope(u,all):null;
 const handoffScope=isAuthorizedProjectManagerAccount(u,magdiProjectManagerName)?(payrollScope||managerPayrollScope(u,all)):null;
 const handoffLocked=row=>managerPayrollHandoffLocked({...row,assigned_for_review:handoffScope?.includes(row)===true},u,permission);
 const batches=new Map(all.filter(r=>r.module==='payroll_batches'&&!r.data?._deleted&&r.data?.month===requestedMonth&&visible(u,r,all,false,payrollScope)).map(r=>[r.id,r]));
 const returnHolds=payrollReturnHoldIndex(all,saudiDate());
 const rows=all.filter(r=>r.module==='payroll'&&!r.data?.excluded&&!r.data?._deleted&&batches.has(r.data.batch_id)&&!payrollRowReturnHold(r,batches.get(r.data.batch_id),returnHolds)&&visible(u,r,all,true,payrollScope)).filter(r=>{
 const emp=all.find(e=>e.module==='employees'&&e.id===r.data.employee_id);
 return !!emp&&!emp.data?._deleted&&!emp.data?._archived&&visible(u,emp,all);
 });
 const reviewableRows=rows.filter(r=>!payrollReviewClosed(r,batches.get(r.data.batch_id)));
 if(body.action==='monthly_inputs_list')return json({batches:[...batches.values()].map(b=>{const scoped=reviewableRows.filter(r=>r.data.batch_id===b.id);const allIncluded=all.filter(r=>r.module==='payroll'&&r.data?.batch_id===b.id&&!r.data?.excluded&&!r.data?._deleted);return {id:b.id,code:b.code||b.id,revision:b.revision,company:b.company,month:b.data.month,status:b.status,reviewed:scoped.filter(r=>r.data.split_confirmed).length,total:scoped.length,can_submit:u.role==='administrative_assistant'&&perms['monthly_submit:approve']===true&&b.status==='draft'&&scoped.length>0&&scoped.length===allIncluded.length&&scoped.every(r=>r.data.split_confirmed)}}),fields:enabled.map(f=>({key:f[0],label:f[2],max:f[0]==='absence_days'?payrollMonthDays(requestedMonth):f[3]})),rows:reviewableRows.map(r=>({id:r.id,batch_id:r.data.batch_id,revision:r.revision,company:r.company,month:batches.get(r.data.batch_id).data.month,editable:['draft','manager_review'].includes(batches.get(r.data.batch_id).status)&&!handoffLocked(r),reviewed:!!r.data.split_confirmed,name:all.find(e=>e.module==='employees'&&e.id===r.data.employee_id)?.data?.name||r.data.employee_name||'',data:Object.fromEntries(enabled.map(f=>[f[0],Number(r.data[f[0]]||0)]))}))});
 const row=rows.find(r=>r.id===body.id);
 if(!row||row.revision!==body.revision)throw Error('السجل غير متاح أو تغير؛ حدّث البيانات');
 if(payrollReviewClosed(row,batches.get(row.data.batch_id)))throw Error('الراتب محال للمالية أو مغلق؛ أعده للمراجعة قبل التعديل');
 if(handoffLocked(row))throw Error('تم إرسال راتب الموظف لإدارة المشاريع؛ لا يمكن تعديله أو مراجعته');
 const input=body.data||{};
 if(!Object.keys(input).length||Object.keys(input).some(k=>!enabled.some(f=>f[0]===k)))throw Error('403');
 const patch:any={};for(const f of enabled){if(!Object.prototype.hasOwnProperty.call(input,f[0]))continue;const n=Number(input[f[0]]);if(!Number.isFinite(n)||n<0||n>(f[0]==='absence_days'?payrollMonthDays(requestedMonth):f[3]))throw Error('قيمة غير صالحة');patch[f[0]]=Math.round(n*100)/100;}
 const d={...row.data,...patch,split_confirmed:false,needs_review:true,reviewed_by:null,reviewed_at:null,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,monthly_inputs_pending:true,monthly_inputs_updated_at:now};
 const master=all.find(e=>e.module==='employees'&&e.id===row.data.employee_id);
 const primary=master&&all.find(p=>p.module==='projects'&&p.id===master.data.project_id);
 const result=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.status IN ('draft','manager_review')) AND (?<>'project_manager' OR (EXISTS(SELECT 1 FROM records e WHERE e.module='employees' AND e.id=? AND e.revision=?) AND (?='' OR EXISTS(SELECT 1 FROM records p WHERE p.module='projects' AND p.id=? AND p.revision=?))))").bind(JSON.stringify(d),now,mutation,row.id,row.revision,row.data.batch_id,u.role,master?.id||'',master?.revision??-1,primary?.id||'',primary?.id||'',primary?.revision??-1),db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,row.id,'monthly_inputs_draft',now,JSON.stringify({fields:Object.keys(patch)}),row.id,mutation)]);
 if(!result[0]?.meta?.changes)throw Error('تغير المسير؛ حدّث البيانات');
 return json({ok:true,pending_review:true});
}

if(!permission(u,'project_changes','edit')&&['assign_project_manager','assign_manager_employees','onboard_project_manager','delete_project','delete_project_manager'].includes(body.action))throw Error('403');
if(!permission(u,'cost_changes','edit')&&['assign_project_manager','assign_manager_employees','onboard_project_manager','set_employee_direct_manager','hire_from_appointment'].includes(body.action))throw Error('403');
if(body.action==='set_company_logo'){
 if(u.role!=='admin')throw Error('403');
 const recordId=String(body.record_id||'');
 const fileId=String(body.file_id||'');
 const record=await db.prepare("SELECT id,module,company,data,revision FROM records WHERE id=?").bind(recordId).first<any>();
 if(!record||record.module!=='company_profiles')throw Error('هوية الشركة غير موجودة');
 if(record.revision!==Number(body.revision))throw Error('تغير سجل هوية الشركة؛ أعد فتحه');
 const file=await db.prepare('SELECT id,record_id,mime,size FROM files WHERE id=?').bind(fileId).first<any>();
 if(!file||file.record_id!==recordId||!['image/png','image/jpeg','image/webp'].includes(file.mime)||file.size>1024*1024)throw Error('شعار غير صالح، ارفع PNG أو JPG أو WebP بحجم لا يزيد على 1 ميجابايت');
 const details={...JSON.parse(record.data),logo_file_id:fileId};
 const result=await db.batch([
  db.prepare('UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?').bind(JSON.stringify(details),now,mutation,recordId,record.revision),
  db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,recordId,'company_logo_updated',now,JSON.stringify({company:record.company,file_id:fileId}))
 ]);
 if(!result[0].meta.changes)throw Error('تغير السجل؛ أعد المحاولة');
 return json({ok:true});
}
if(body.action==='generate_temporary_password'){
 if(u.role!=='admin')throw Error('403');
 const email=String(body.email||'').trim().toLowerCase();
 const member=await db.prepare('SELECT email,username,role FROM members WHERE email=?').bind(email).first();
 if(!member||!member.username)throw Error('احفظ اسم المستخدم في سجل الصلاحيات أولاً');
 if(member.role==='admin'||email===u.email.toLowerCase())throw Error('لا يمكن توليد كلمة مرور حساب المدير من إدارة المستخدمين');
 const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!service)throw Error('تعذر توليد كلمة المرور: مفتاح إدارة المصادقة غير مهيأ على الخادم');
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*';
 const values=new Uint8Array(24);crypto.getRandomValues(values);
 const password=Array.from(values,x=>alphabet[x%alphabet.length]).join('');
 const base=Deno.env.get('SUPABASE_URL')!;
 const headers={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'};
 const existing=await db.prepare('SELECT id FROM auth.users WHERE lower(email)=? LIMIT 1').bind(email).first();
 const url=base+'/auth/v1/admin/users'+(existing?'/'+encodeURIComponent(existing.id):'');
 const response=await fetch(url,{method:existing?'PUT':'POST',headers,body:JSON.stringify({email,password,...(!existing?{email_confirm:true}:{})}),cache:'no-store'});
 if(!response.ok)throw Error('فشل توليد كلمة المرور في خدمة المصادقة. راجع إعدادات مدير الحسابات');
 await db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,email,'temporary_password',now,JSON.stringify({generated:true})).run();
 return json({ok:true,username:member.username,password});
}
if(body.action==='send_password_link'){
 if(u.role!=='admin')throw Error('403');
 const email=String(body.email||'').trim().toLowerCase();
 const target=await db.prepare('SELECT email,username FROM members WHERE email=?').bind(email).first();
 if(!target)throw Error('المستخدم غير موجود');
 if(!target.username)throw Error('يرجى إدخال وحفظ اسم المستخدم أولاً');
 const base=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!;
 const account=await db.prepare('SELECT id FROM auth.users WHERE lower(email)=? LIMIT 1').bind(email).first();
 let response;
 if(account){
   response=await fetch(base+'/auth/v1/recover',{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({email}),cache:'no-store'});
 }else{
   const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
   if(!service)throw Error('خدمة دعوات الحسابات غير مهيأة؛ راجع إعدادات المصادقة');
   response=await fetch(base+'/auth/v1/invite?redirect_to='+encodeURIComponent('https://maskan-hr-cloud.vercel.app/reset'),{
     method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
     body:JSON.stringify({email}),cache:'no-store'
   });
 }
 if(!response.ok)throw Error(account?'تعذر إرسال رابط إعادة تعيين كلمة المرور':'تعذر إرسال دعوة إنشاء كلمة المرور؛ تحقق من إعدادات المصادقة والبريد');
 await db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,email,'password_link',now,JSON.stringify({method:account?'recovery_email':'invite_email'})).run();
 return json({ok:true,method:account?'recovery':'invitation'});
}
if(body.action==='update_member'){
 if(u.role!=='admin')throw Error('403');
 const oldEmail=String(body.original_email||'').trim().toLowerCase();
 const email=oldEmail;
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('البريد الإلكتروني غير صالح');const contactEmail=String(body.contact_email||'').trim().toLowerCase();
 if(contactEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))throw Error('بريد التواصل غير صالح');
 const row=await db.prepare('SELECT * FROM members WHERE email=?').bind(oldEmail).first();
 if(!row)throw Error('المستخدم المراد تعديله غير موجود');
 await validateLinkedEmployee(db,body.employee_id,oldEmail);
 if(row.employee_id&&['admin','project_manager','projects_director'].includes(row.role)&&!body.employee_id)throw Error('اختر سجل المدير المرتبط بدل إلغاء الربط');
 if(row.role==='admin'||oldEmail===u.email.toLowerCase()){
 if(row.role!=='admin'||oldEmail!==u.email.toLowerCase()||email!==oldEmail||body.role!=='admin'||body.companies!=='*'||body.projects!=='*')throw Error('حساب المدير محمي: لا يمكن تغيير بريده أو دوره أو نطاق صلاحياته من هذه النافذة');
 const currentPermissions=typeof row.permissions==='string'?JSON.parse(row.permissions||'{}'):row.permissions||{};
 if(JSON.stringify(body.permissions||{})!==JSON.stringify(currentPermissions))throw Error('لا يمكن تعديل صلاحيات المدير الأساسية');
 const adminUsername=String(body.username||'').trim().replace(/\s+/g,' ').toLowerCase();
 if(adminUsername&&(!/^[\p{L}][\p{L}\p{N} ._-]{2,63}$/u.test(adminUsername)||adminUsername.includes('  ')))throw Error('اسم المستخدم غير صالح');
 await db.batch([
  db.prepare('UPDATE members SET username=?,employee_id=? WHERE email=? AND role=\'admin\'').bind(adminUsername||null,body.employee_id||null,oldEmail),
  db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,oldEmail,'member',now,JSON.stringify({admin_profile:true,username_changed:adminUsername!==row.username}))
 ]);
 return json({ok:true,admin_profile:true});
}
 const username=String(body.username||'').trim().replace(/\s+/g,' ').toLowerCase();
 if(username&&(!/^[\p{L}][\p{L}\p{N} ._-]{2,63}$/u.test(username)||username.includes('  ')))throw Error('اسم المستخدم من 3 إلى 64 حرفًا، ويمكن استخدام الاسم العربي أو الإنجليزي مع المسافات');
 if(!['hr','administrative_assistant','finance','procurement','administrative_manager','project_manager','projects_director','employee'].includes(body.role))throw Error('الدور غير صالح');
 // Department request delegation is server-managed and may already exist on this account.
 const existingGrants=typeof row.permissions==='string'?JSON.parse(row.permissions||'{}'):row.permissions||{};
 if(body.permissions&&(typeof body.permissions!=='object'||Array.isArray(body.permissions)))throw Error('صلاحيات غير صالحة');
 const editableGrants={...(body.permissions||{})};
 // Preserve an existing individual-only director restriction on unrelated account edits.
 if(existingGrants['assigned_employee_only:view']===true&&!Object.hasOwn(editableGrants,'assigned_employee_only:view'))editableGrants['assigned_employee_only:view']=true;
 if(Object.hasOwn(editableGrants,'department_request_submission')&&editableGrants.department_request_submission!==existingGrants.department_request_submission)throw Error('لا يمكن تغيير تفويض القسم من صلاحيات التقييم.');
 delete editableGrants.department_request_submission;
 if(Object.entries(editableGrants).some(([k,v])=>typeof v!=='boolean'||!/^([a-z_]+):(view|create|edit|delete|approve|print|export)$/.test(k)))throw Error('صلاحيات غير صالحة');
 if(body.role==='project_manager'&&existingGrants.department_request_submission)editableGrants.department_request_submission=existingGrants.department_request_submission;
 body.permissions=editableGrants;
 if(body.companies!=='*'&&(!Array.isArray(body.companies)||body.companies.some(c=>!companies.includes(c))))throw Error('نطاق الشركات غير صالح');
 if(body.projects!=='*'&&(!Array.isArray(body.projects)||body.projects.some(id=>typeof id!=='string')))throw Error('نطاق المشاريع غير صالح');
 if(body.role==='project_manager'&&body.projects!=='*'){
 if(!Array.isArray(body.projects)||!body.projects.length)throw Error('حدد مشروعًا واحدًا على الأقل لمدير المشروع');
 if(new Set(body.projects).size!==body.projects.length)throw Error('لا يجوز تكرار نفس المشروع ضمن صلاحيات مدير المشروع');
 const projectRows=(await db.prepare("SELECT id,company,data FROM records WHERE module='projects'").all()).results;
 const allowedCompanies=body.companies==='*'||body.companies===undefined?null:body.companies;
 if(body.projects.some((id:string)=>!projectRows.some((r:any)=>{
  if(r.id!==id)return false;
  const d=JSON.parse(r.data||'{}');
  const shared=Array.isArray(d._shared_companies)?d._shared_companies:[];
  const allowed=!allowedCompanies||allowedCompanies.includes(r.company)||allowedCompanies.some((c:string)=>shared.includes(c));
  return allowed&&String(d.manager_email||'').trim().toLowerCase()===email;
 })))throw Error('يمكن منح المدير صلاحية المشاريع المعيّن مديرًا لها فقط، وضمن شركاته المسموحة');
}

 if(email!==oldEmail&&await db.prepare('SELECT email FROM members WHERE email=?').bind(email).first())throw Error('البريد الجديد مسجل لمستخدم آخر');
 const oldAuth=await db.prepare('SELECT id FROM auth.users WHERE lower(email)=? LIMIT 1').bind(oldEmail).first();
 if(email!==oldEmail&&await db.prepare('SELECT id FROM auth.users WHERE lower(email)=? LIMIT 1').bind(email).first())throw Error('البريد الجديد مستخدم بالفعل في نظام الدخول');
 const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 let authChanged=false;
 if(email!==oldEmail&&oldAuth){
   if(!service)throw Error('خدمة تعديل بريد الحساب غير مهيأة');
   const changed=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/admin/users/'+encodeURIComponent(oldAuth.id),{
     method:'PUT',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
     body:JSON.stringify({email,email_confirm:true}),cache:'no-store'
   });
   if(!changed.ok)throw Error('تعذر تحديث بريد حساب الدخول؛ لم يتم تعديل صلاحيات المستخدم');
   authChanged=true;
 }
 try{
  await db.batch([
   db.prepare('UPDATE members SET email=?,role=?,employee_id=?,companies=?,projects=?,permissions=?,username=?,contact_email=? WHERE email=?').bind(
    email,body.role,body.employee_id||null,
    body.companies==='*'?'*':JSON.stringify(body.companies),
    body.projects==='*'?'*':JSON.stringify(body.projects),
    JSON.stringify(body.permissions||{}),username||null,contactEmail||null,oldEmail),
   db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,oldEmail,'member',now,JSON.stringify({new_email:email,role:body.role,updated:true}))
  ]);
 }catch(error){
  if(authChanged)await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/admin/users/'+encodeURIComponent(oldAuth.id),{
    method:'PUT',headers:{apikey:service!,Authorization:'Bearer '+service,'Content-Type':'application/json'},
    body:JSON.stringify({email:oldEmail,email_confirm:true}),cache:'no-store'
  }).catch(()=>{});
  throw error;
 }
 return json({ok:true,requires_relogin:email!==oldEmail});
}

if(body.action==='rename_project_manager'){
 if(u.role!=='admin'||!permission(u,'project_changes','edit'))throw Error('403');
 return await db.transaction(async()=>{
  const name=String(body.name||'').trim().replace(/\s+/g,' ');
  if(name.length<3||name.length>160)throw Error('أدخل الاسم الصحيح للمدير');
  const records=(await db.prepare("SELECT id,module,company,data,revision FROM records WHERE module IN ('project_managers','projects','employees')").all()).results.map(parse);
  const selected=records.find((r:any)=>r.module==='project_managers'&&r.id===body.id&&!r.data?._deleted&&!r.data?._archived);
  if(!selected||selected.revision!==body.revision)throw Error('تغير سجل المدير؛ حدّث الصفحة');
  const key=(value:any)=>String(value||'').trim().toLowerCase();
  const email=key(selected.data.email);
  const account=await db.prepare('SELECT email,role,is_active,employee_id FROM members WHERE lower(email)=?').bind(email).first<any>();
  if(account?.employee_id){const staff=records.find((r:any)=>r.module==='employees'&&r.id===account.employee_id&&!r.data?._deleted&&!r.data?._archived);if(staff&&name!==String(staff.data.name||'').trim())throw Error('اسم المدير مرتبط بسجل الموظف؛ عدّل الاسم من قائمة الموظفين أولًا');}
  if(!email||!isAuthorizedProjectManagerAccount(account,selected.data.name)||isMagdiGeneralManagerAccount(account))throw Error('هذا الحساب الإداري محمي أو غير نشط');
  const directories=records.filter((r:any)=>r.module==='project_managers'&&!r.data._deleted&&!r.data._archived&&key(r.data.email)===email);
  const directoryIds=new Set(directories.map((r:any)=>r.id));
  const projects=records.filter((r:any)=>r.module==='projects'&&!r.data._deleted&&!r.data._archived&&key(r.data.manager_email)===email);
  const employees=records.filter((r:any)=>r.module==='employees'&&!r.data._deleted&&!r.data._archived&&(key(r.data.manager_email||r.data.supervisor_account)===email||(!key(r.data.manager_email||r.data.supervisor_account)&&directoryIds.has(r.data.direct_manager_id))));
  const changes:any[]=[...directories.map((record:any)=>({record,data:{...record.data,name}})),...projects.map((record:any)=>({record,data:{...record.data,manager_name:name}})),...employees.map((record:any)=>({record,data:{...record.data,manager:name}}))];
  const linked=changes.filter(c=>c.record.module==='employees'&&key(c.data.manager_email||c.data.supervisor_account)===email&&!c.data.delegated_manager_email);
  const statements=changes.filter(c=>JSON.stringify(c.data)!==JSON.stringify(c.record.data)).map(c=>db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?").bind(JSON.stringify(c.data),now,mutation,c.record.id,c.record.revision));
  statements.push(...await pendingManagerUpdates(db,linked,now,mutation));
  statements.push(db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,selected.id,'project_manager_rename',now,JSON.stringify({email,from:selected.data.name,to:name,projects:projects.length,employees:employees.length})));
  const results=await db.batch(statements);
  if(results.some((r:any)=>r?.meta?.changes!==1))throw Error('تغير أحد السجلات أثناء المزامنة؛ أعد المحاولة');
  return json({ok:true,projects:projects.length,employees:employees.length});
 });
}

if(body.action==='assign_project_manager'){
 if(u.role!=='admin')throw Error('403');
 return await db.transaction(async()=>{
 const projectId=String(body.project_id||'').trim();
 const email=String(body.manager_email||'').trim().toLowerCase();
 if(!projectId||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('حدد المشروع ومديرًا مسجلًا بصلاحيات صحيحة');
 const project=await db.prepare("SELECT id,company,data,revision FROM records WHERE id=? AND module='projects'").bind(projectId).first<any>();
 if(!project)throw Error('المشروع غير موجود');
 if(project.revision!==Number(body.revision))throw Error('تغير المشروع بواسطة مستخدم آخر؛ حدّث السجل قبل إعادة التعيين');
 const manager=await db.prepare('SELECT email,role,is_active,companies,projects,employee_id FROM members WHERE lower(email)=?').bind(email).first<any>();
 if(!isAuthorizedProjectManagerAccount(manager,magdiProjectManagerName))throw Error('يجب اختيار حساب مدير مشروع نشط');
 if(manager.companies!=='*'){
  let companyScope:any=[];try{companyScope=JSON.parse(manager.companies||'[]')}catch{}
  if(!Array.isArray(companyScope)||!companyScope.includes(project.company))throw Error('المدير غير مخوّل لشركة المشروع');
 }
 const directoryRow=(await db.prepare("SELECT id,data FROM records WHERE module='project_managers' AND company=?").bind(project.company).all()).results.find((r:any)=>{const d=JSON.parse(r.data||'{}');return !d._deleted&&!d._archived&&String(d.email||'').trim().toLowerCase()===email;});
 const adminMagdi=isMagdiGeneralManagerAccount(manager);
 if(!directoryRow&&!adminMagdi)throw Error('أضف المدير إلى دليل مدراء المشاريع لهذه الشركة أولًا');
 const directory=directoryRow?JSON.parse(directoryRow.data):{name:magdiProjectManagerName,phone:''};
 if(adminMagdi&&preferredManagerForName(directory.name)?.id!=='magdi')throw Error('حساب المدير العام مرتبط حصريًا بم. مجدي محجوب');
 const managerName=await linkedManagerName(db,manager,adminMagdi?magdiProjectManagerName:String(directory.name||''));
 const prior=JSON.parse(project.data||'{}');
 const previousManager=String(prior.manager_email||'').trim().toLowerCase();
 if(previousManager===email&&(!adminMagdi||(preferredManagerForName(prior.manager_name)?.id==='magdi'&&directoryRow)))return json({ok:true,unchanged:true});
 const updated={...prior,manager_email:email,manager_name:managerName,manager_phone:String(directory.phone||'')};
 let scope:any=[];
 if(manager.projects!=='*'){try{scope=JSON.parse(manager.projects||'[]')}catch{};if(!Array.isArray(scope))scope=[];}
 const statements:any[]=[
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='projects' AND revision=?")
    .bind(JSON.stringify(updated),now,mutation,projectId,project.revision)
 ];
 const newDirectoryId=directoryRow?.id||crypto.randomUUID();
 if(adminMagdi&&!directoryRow)statements.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'project_managers',?,?,?,'draft',1,?,?,?,?)")
  .bind(newDirectoryId,project.company,null,JSON.stringify({name:managerName,email,phone:'',job:'مدير مشاريع',department:'إدارة المشاريع'}),u.email,now,now,mutation));
 if(!adminMagdi&&manager.projects!=='*'&&!scope.includes(projectId)){
  statements.push(db.prepare("UPDATE members SET projects=? WHERE lower(email)=? AND role='project_manager' AND is_active=true").bind(JSON.stringify([...new Set([...scope,projectId])]),email));
 }
 if(previousManager&&previousManager!==email){
  const priorMember=await db.prepare("SELECT projects FROM members WHERE lower(email)=? AND role='project_manager'").bind(previousManager).first<any>();
  if(priorMember&&priorMember.projects!=='*'){
   let oldScope:any=[];try{oldScope=JSON.parse(priorMember.projects||'[]')}catch{}
   if(Array.isArray(oldScope)&&oldScope.includes(projectId))statements.push(db.prepare("UPDATE members SET projects=? WHERE lower(email)=? AND role='project_manager'").bind(JSON.stringify(oldScope.filter((id:string)=>id!==projectId)),previousManager));
  }
 }
 const allocationDecisions=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations')").all()).results.map(parse);
 const affected=(await db.prepare("SELECT id,company,data,revision,status FROM records WHERE module='employees'").all()).results.filter((r:any)=>{
  const d=JSON.parse(r.data||'{}');
  return isEmployeeAllocationEligible({...r,module:'employees',data:d},allocationDecisions)&&employeeProjectCompanyMatches(project.company,prior._shared_companies,r.company,d.working_company)&&String(d.project_id||'')===projectId;
 });
 if(affected.length>1500)throw Error('عدد الموظفين في المشروع كبير؛ راجع إدارة المشاريع قبل إعادة التعيين');
 const syncedStaff:any[]=[];
 for(const employee of affected){
  const d=JSON.parse(employee.data||'{}');
  const updatedEmployee={...d,manager:managerName,manager_email:email,manager_phone:String(directory.phone||''),supervisor_account:email,direct_manager_id:newDirectoryId,_direct_manager_manual:false};
  delete updatedEmployee.delegated_manager_email;
  syncedStaff.push({record:employee,data:updatedEmployee});
  statements.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?")
   .bind(JSON.stringify(updatedEmployee),now,mutation,employee.id,employee.revision));
 }
 statements.push(...await pendingManagerUpdates(db,syncedStaff,now,mutation));
 statements.push(db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)")
  .bind(crypto.randomUUID(),u.email,projectId,'assign_project_manager',now,JSON.stringify({company:project.company,from:previousManager||null,to:email,employees_linked:affected.length})));
 const result=await db.batch(statements);
 if(result.slice(0,-1).some((item:any)=>item?.meta?.changes!==1))throw Error('تعذر تحديث المشروع أو الصلاحيات؛ أعد تحديث الصفحة');
 return json({ok:true,manager_name:updated.manager_name,project_id:projectId,employees_linked:affected.length});
 });
}
if(body.action==='assign_manager_employees'&&body.assignment_mode==='direct_selection'){
 if(u.role!=='admin')throw Error('403');
 return await db.transaction(async()=>{
  const email=String(body.email||'').trim().toLowerCase();
  const manager=await db.prepare('SELECT * FROM members WHERE lower(email)=?').bind(email).first<any>();
  if(!manager||manager.is_active===false||!['project_manager','projects_director'].includes(manager.role)&&!(manager.role==='finance'&&isAuthorizedProjectManagerAccount(manager)))throw Error('اختر مدير مشروع نشطًا');
  const edits=body.edits;
  if(!Array.isArray(edits)||!edits.length||edits.length>1000||new Set(edits.map((e:any)=>e?.id)).size!==edits.length)throw Error('اختيار الموظفين غير صالح');
  const records=(await db.prepare("SELECT id,module,company,data,revision FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
  const allocationDecisions=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations')").all()).results.map(parse);
  const scope=manager.companies==='*'?null:JSON.parse(manager.companies||'[]');
  const changes:any[]=[];
  for(const edit of edits){
   const row=records.find((r:any)=>r.module==='employees'&&r.id===edit?.id);
   if(!row||row.revision!==edit.revision||typeof edit.assigned!=='boolean'||row.data?._deleted||row.data?._archived)throw Error('تغير سجل الموظف؛ حدّث القائمة');
   if(!isEmployeeAllocationEligible(row,allocationDecisions))throw Error('الموظف غير نشط أو موقوف أو انتهت خدمته؛ حدّث القائمة');
   const a=employeeManagerAssignment(row,records);
   if(!a.validProject||scope&&(!Array.isArray(scope)||!scope.some((co:string)=>canonicalCompany(co)===a.company)))throw Error('شركة عمل الموظف خارج صلاحية المدير');
   if(edit.assigned&&employeeAssignmentLocked(a,email))throw Error('الموظف مخصص لمدير آخر؛ ألغ تخصيصه لدى المدير الحالي أولًا');
   if(edit.assigned===(a.email===email))continue;
   const data={...row.data};
   delete data.delegated_manager_email;
   delete data._manager_assignment_excluded;
   if(edit.assigned){
    const directory=records.find((r:any)=>r.module==='project_managers'&&!r.data?._deleted&&!r.data?._archived&&canonicalCompany(r.company)===a.company&&String(r.data?.email||'').toLowerCase()===email);
    Object.assign(data,{manager:managerAccountDisplayName(manager,records,directory?.data?.name||email),manager_email:email,supervisor_account:email,manager_phone:directory?.data?.phone||'',direct_manager_id:directory?.id||'',_direct_manager_manual:true,_selected_project_manager:true});
   }else{
    // Release the employee, not the project: do not silently allocate to a third manager.
    Object.assign(data,{manager:'',manager_email:'',supervisor_account:'',manager_phone:'',direct_manager_id:'',_direct_manager_manual:true,_manager_assignment_excluded:true});
    delete data._selected_project_manager;
   }
   changes.push({record:row,data});
  }
  if(!changes.length)return json({ok:true,changed:0});
  const commands=changes.map(e=>db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?").bind(JSON.stringify(e.data),now,mutation,e.record.id,e.record.revision));
  commands.push(...await pendingManagerUpdates(db,changes,now,mutation));
  commands.push(db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,email,'independent_employee_manager_assignment',now,JSON.stringify({edits,project_ownership_unchanged:true})));
  const done=await db.batch(commands);
  if(done.slice(0,-1).some((result:any)=>result?.meta?.changes!==1))throw Error('تغير سجل أثناء الحفظ؛ أعد المحاولة');
  return json({ok:true,changed:changes.length});
 });
}
if(body.action==='assign_manager_employees')return json(await saveEmployeeDelegations(db,u,body,now,mutation));
if(body.action==='onboard_project_manager'){
 if(u.role!=='admin')throw Error('403');
 return await db.transaction(async()=>{
 const email=String(body.email||'').trim().toLowerCase();
 let name=String(body.name||'').trim();
 const phone=String(body.phone||'').trim();
 const username=String(body.username||'').trim().replace(/\s+/g,' ').toLowerCase();
 const ids=body.project_ids;
 const employeeId=String(body.employee_id||'').trim();
 let employeeRow:any=null;
 let employeeData:any=null;
 if(employeeId){
  employeeRow=await db.prepare("SELECT id,company,data,revision FROM records WHERE id=? AND module='employees'").bind(employeeId).first<any>();
  if(!employeeRow)throw Error('سجل الموظف المحدد غير موجود');
  employeeData=JSON.parse(employeeRow.data||'{}');
  if(employeeData._archived||!['active','نشط','على رأس العمل','علي راس العمل'].includes(String(employeeData.employment_status||employeeData.employee_status||'').trim()))throw Error('يمكن تعيين الموظفين النشطين فقط كمدراء مشاريع');
  if(String(employeeData.name||'').trim()!==name)throw Error('اسم المدير يجب أن يطابق الموظف المختار من السجل');
  const storedEmail=String(employeeData.email||'').trim().toLowerCase();
  if(storedEmail&&storedEmail!==email)throw Error('بريد المدير لا يطابق البريد المحفوظ في سجل الموظف؛ صحح سجل الموظف أولاً');
 }
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||name.length<3||name.length>160)throw Error('الاسم والبريد الإلكتروني مطلوبان وبصيغة صحيحة');
 if(username&&!/^[\p{L}][\p{L}\p{N} ._-]{2,63}$/u.test(username))throw Error('اسم المستخدم غير صالح');
 if(!Array.isArray(ids)||!ids.length||ids.length>500||ids.some((id:any)=>typeof id!=='string')||new Set(ids).size!==ids.length)throw Error('حدد مشاريع غير مكررة لمدير المشروع');
 const allProjects=(await db.prepare("SELECT id,company,data,revision FROM records WHERE module='projects'").all()).results;
 const selected=ids.map((id:string)=>allProjects.find((p:any)=>p.id===id));
 if(selected.some((p:any)=>!p||JSON.parse(p.data||'{}')._archived||JSON.parse(p.data||'{}')._deleted))throw Error('أحد المشاريع المحددة غير موجود أو مؤرشف');
 const existing=await db.prepare('SELECT * FROM members WHERE lower(email)=?').bind(email).first<any>();
 const adminMagdi=isMagdiGeneralManagerAccount(existing,name);
 const existingDirector=existing?.role==='projects_director'&&isAuthorizedProjectManagerAccount(existing,name);
 const existingHrManager=existing?.role==='hr'&&Boolean(existing.employee_id)&&isAuthorizedProjectManagerAccount(existing,name);
 const existingFinanceManager=existing?.role==='finance'&&isAuthorizedProjectManagerAccount(existing,name);
 const preserveAdministrativeRole=existingDirector||existingHrManager||existingFinanceManager;
 if(preserveAdministrativeRole&&!Array.isArray(body.employee_selections))throw Error('حدد الموظفين أو نقل إدارة المشروع صراحةً للحساب الإداري الحالي');
 if(existing&&!adminMagdi&&!existingDirector&&!existingHrManager&&!existingFinanceManager&&(existing.is_active===false||!['project_manager',...(employeeId?['employee']:[])].includes(existing.role)))throw Error('البريد مرتبط بحساب آخر لا يمكن تحويله إلى مدير مشروع نشط');
 if(email===magdiGeneralManagerEmail&&!adminMagdi)throw Error('حساب المدير العام يمكن ربطه باسم م. مجدي محجوب فقط دون تغيير صلاحياته');
 if(adminMagdi&&employeeId)throw Error('ربط حساب المدير العام بسجل موظف يحتاج مراجعة مستقلة؛ اربطه بالمشاريع مباشرة');
 if(employeeId&&existing?.employee_id&&existing.employee_id!==employeeId)throw Error('هذا الحساب مرتبط بموظف آخر، ولا يمكن إعادة استخدامه');
 if(employeeId){
  const other=await db.prepare('SELECT email FROM members WHERE employee_id=? AND lower(email)<>?').bind(employeeId,email).first();
  if(other)throw Error('الموظف مرتبط بحساب دخول آخر؛ استخدم حسابه الحالي بدل إنشاء حساب مكرر');
 }
 if(existing)name=await linkedManagerName(db,{...existing,employee_id:employeeId||existing.employee_id},adminMagdi?magdiProjectManagerName:name);
 const allocationDecisions=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations')").all()).results.map(parse);
 const linkedEmployees=(await db.prepare("SELECT id,company,data,revision,status FROM records WHERE module='employees'").all()).results;
 const transferProjectIds=new Set<string>(ids);
 const chosenEmployeeIds=new Set<string>();
 const confirmedEmployeeTransfers:any[]=[];
 const assignmentDirectory=[...allProjects.map((p:any)=>({...p,module:'projects',data:JSON.parse(p.data||'{}')})),...(await db.prepare("SELECT id,module,company,data FROM records WHERE module='project_managers'").all()).results.map(parse)];
 if(body.employee_selections!==undefined){
  const selections=body.employee_selections;
  if(!Array.isArray(selections)||selections.length!==ids.length||new Set(selections.map((x:any)=>x?.project_id)).size!==ids.length)throw Error('قائمة اختيار الموظفين غير صالحة');
  transferProjectIds.clear();
  for(const selection of selections){
   const project=selected.find((p:any)=>p.id===selection?.project_id);
   if(!project||!['all','partial','staff'].includes(selection.mode)||!Array.isArray(selection.employees)||new Set(selection.employees.map((e:any)=>e?.id)).size!==selection.employees.length)throw Error('قائمة موظفي المشروع غير صالحة');
   const projectData=JSON.parse(project.data||'{}');
   const staff=linkedEmployees.filter((employee:any)=>{const d=JSON.parse(employee.data||'{}');return isEmployeeAllocationEligible({...employee,module:'employees',data:d},allocationDecisions)&&d.project_id===project.id&&employeeProjectCompanyMatches(project.company,projectData._shared_companies,employee.company,d.working_company)});
   if(selection.mode==='all'&&selection.employees.length!==staff.length||selection.mode==='partial'&&(!selection.employees.length||selection.employees.length>=staff.length)||selection.mode==='staff'&&!selection.employees.length)throw Error('تغير عدد موظفي المشروع؛ حدّث القائمة وأعد الاختيار');
   for(const e of selection.employees){
    const row=staff.find((r:any)=>r.id===e?.id);
    if(!row||row.revision!==e.revision||chosenEmployeeIds.has(e.id))throw Error('تغير سجل موظف محدد أو لا ينتمي للمشروع؛ حدّث القائمة');
    const assignment=employeeManagerAssignment({...row,module:'employees',data:JSON.parse(row.data||'{}')},assignmentDirectory);
    if(selection.mode!=='all'&&employeeAssignmentLocked(assignment,email)){
     const confirmed=body.confirmed_employee_reassignments;
     if(!Array.isArray(confirmed)||!confirmed.some((entry:any)=>entry?.id===e.id&&entry.from_email===assignment.email))throw Error('يلزم تأكيد نقل الموظف من مديره الحالي؛ حدّث القائمة وراجع الأسماء');
     confirmedEmployeeTransfers.push({id:e.id,from_email:assignment.email});
    }
    chosenEmployeeIds.add(e.id);
   }
   if(selection.mode==='all')transferProjectIds.add(project.id);
  }
 }
 const fullProjectIds=ids.filter((id:string)=>transferProjectIds.has(id));
 const sharedProjectCompanies=[...new Set(selected.flatMap((p:any)=>{const d=JSON.parse(p.data||'{}');return [p.company,...(Array.isArray(d._shared_companies)?d._shared_companies:[])].filter((co:any)=>typeof co==='string'&&co.trim());}))];
 const selectedStaff=linkedEmployees.filter((e:any)=>chosenEmployeeIds.has(e.id)).map((e:any)=>({...e,data:JSON.parse(e.data||'{}')}));
 const allowedCompanies=preserveAdministrativeRole?allocationRequiredCompanies(selected,fullProjectIds,selectedStaff):sharedProjectCompanies;

 const transferredProjects=new Map<string,string[]>();
 for(const p of selected){
  const data=JSON.parse(p.data||'{}');
  const assigned=String(data.manager_email||'').trim().toLowerCase();
  if(assigned&&assigned!==email&&!body.confirm_reassign)throw Error('المشروع '+(data.name||p.id)+' مرتبط بمدير آخر؛ يلزم تأكيد إعادة التكليف');
  if(assigned&&assigned!==email&&transferProjectIds.has(p.id))transferredProjects.set(assigned,[...(transferredProjects.get(assigned)||[]),p.id]);
 }
 const currentScope=existing?.role==='employee'?[]:existing?.companies==='*'?'*':(()=>{try{return JSON.parse(existing?.companies||'[]')}catch{return []}})();
 if(preserveAdministrativeRole&&currentScope!=='*'){
  const outsideCompanies=allowedCompanies.filter(co=>!Array.isArray(currentScope)||!currentScope.map(canonicalCompany).includes(canonicalCompany(co)));
  if(outsideCompanies.length)throw Error('التخصيص يتطلب صلاحية الشركات التالية: '+outsideCompanies.join('، ')+'؛ اختر موظفين ضمن النطاق الحالي أو راجع نطاق الشركات من الصلاحيات أولًا');
 }
 const nextCompanies=currentScope==='*'?'*':[...new Set([...(Array.isArray(currentScope)?currentScope:[]),...allowedCompanies])];
 const currentProjects=existing?.role==='employee'?[]:existing?.projects==='*'?'*':(()=>{try{return JSON.parse(existing?.projects||'[]')}catch{return []}})();
 const nextProjects=currentProjects==='*'?'*':[...new Set([...(Array.isArray(currentProjects)?currentProjects:[]),...fullProjectIds])];
 const duplicateDirectory=(await db.prepare("SELECT id,company,data FROM records WHERE module='project_managers'").all()).results;
 const accountDirectories=duplicateDirectory.map((r:any)=>JSON.parse(r.data||'{}')).filter((d:any)=>!d._deleted&&!d._archived&&String(d.email||'').trim().toLowerCase()===email);
 if(existing&&!adminMagdi&&accountDirectories.length&&accountDirectories.some((d:any)=>String(d.name||'').trim()!==name))throw Error('اسم الحساب يختلف عن دليل المدراء؛ استخدم زر تعديل اسم المدير أولًا لمزامنة جميع المشاريع والموظفين');
 const directoryIds=new Map(allowedCompanies.map(co=>{
  const matching=duplicateDirectory.find((r:any)=>r.company===co&&String(JSON.parse(r.data||'{}').email||'').trim().toLowerCase()===email);
  return [co,matching?.id||crypto.randomUUID()];
 }));
 const syncEmployees:any[]=[];
 for(const employee of linkedEmployees){
  const d=JSON.parse(employee.data||'{}');
  if(!isEmployeeAllocationEligible({...employee,module:'employees',data:d},allocationDecisions)||!ids.includes(String(d.project_id||''))||body.employee_selections!==undefined&&!chosenEmployeeIds.has(employee.id))continue;
  const project=selected.find((p:any)=>p.id===d.project_id);
  const projectData=JSON.parse(project.data||'{}');
  if(!employeeProjectCompanyMatches(project.company,projectData._shared_companies,employee.company,d.working_company))continue;
  const employeeWorkCompany=allowedCompanies.find(co=>canonicalCompany(co)===canonicalCompany(d.working_company||employee.company));
  const updated={...d,manager:name,manager_email:email,manager_phone:phone,supervisor_account:email,direct_manager_id:directoryIds.get(project.company)||'',_direct_manager_manual:false};
  if(directoryIds.has(employeeWorkCompany))updated.direct_manager_id=directoryIds.get(employeeWorkCompany);
  delete updated.delegated_manager_email;
  delete updated._manager_assignment_excluded;
  if(!transferProjectIds.has(project.id)){updated._direct_manager_manual=true;updated._selected_project_manager=true;}else delete updated._selected_project_manager;
  syncEmployees.push({record:employee,data:updated});
 }
 if(syncEmployees.length>1500)throw Error('عدد الموظفين كبير؛ قسّم ربط المشاريع إلى دفعات أصغر');
 const commands:any[]=[];
 if(!existing){
  if(!username)throw Error('اسم مستخدم مطلوب لإنشاء حساب مدير المشروع');
  const clash=await db.prepare('SELECT email FROM members WHERE lower(username)=?').bind(username).first();
  if(clash)throw Error('اسم المستخدم مستخدم بالفعل');
  commands.push(db.prepare('INSERT INTO members(email,role,employee_id,companies,projects,permissions,username,contact_email) VALUES(?,?,?,?,?,?,?,?)')
   .bind(email,'project_manager',employeeId||null,JSON.stringify(allowedCompanies),JSON.stringify(fullProjectIds),'{}',username,projectManagerContactEmail));
 }else if(existingFinanceManager){
  // Keep the existing finance account, credentials and permissions unchanged.
  // The employee assignment is the direct-approval scope, not a new finance role.
  if(fullProjectIds.length&&currentProjects!=='*'&&fullProjectIds.some(id=>!currentProjects.includes(id)))throw Error('المشروع خارج نطاق الحساب المالي الحالي؛ راجع نطاق الصلاحيات أولًا');
 }else if(existingHrManager){
  // The approved HR/direct-manager account keeps HR permissions and credentials.
  if(nextProjects!=='*'&&Array.isArray(nextProjects)&&JSON.stringify(nextProjects)!==existing.projects&&fullProjectIds.length){
   commands.push(db.prepare("UPDATE members SET projects=? WHERE lower(email)=? AND role='hr' AND is_active=true AND projects IS NOT DISTINCT FROM ?")
    .bind(JSON.stringify(nextProjects),email,existing.projects));
  }
 }else if(existingDirector){
  // Existing director account: explicit transferred projects only, no role,
  // permissions, employee link, company scope or credential changes.
  if(nextProjects!=='*'&&Array.isArray(nextProjects)&&JSON.stringify(nextProjects)!==existing.projects&&fullProjectIds.length){
   commands.push(db.prepare("UPDATE members SET projects=? WHERE lower(email)=? AND role='projects_director' AND is_active=true AND projects IS NOT DISTINCT FROM ?")
    .bind(JSON.stringify(nextProjects),email,existing.projects));
  }
 }else if(!adminMagdi){
  if(username&&username!==existing.username){
   const clash=await db.prepare('SELECT email FROM members WHERE lower(username)=? AND lower(email)<>?').bind(username,email).first();
   if(clash)throw Error('اسم المستخدم مستخدم بالفعل');
  }
  commands.push(db.prepare("UPDATE members SET role='project_manager',employee_id=?,companies=?,projects=?,username=?,contact_email=? WHERE email=? AND role IN ('project_manager','employee') AND is_active=true")
    .bind(employeeId||existing.employee_id||null,nextCompanies==='*'?'*':JSON.stringify(nextCompanies),nextProjects==='*'?'*':JSON.stringify(nextProjects),username||existing.username,projectManagerContactEmail,email));
 }
 // Reassigned projects must also be removed from the previous managers'
 // explicit scopes; '*' scopes are checked against live project ownership.
 for(const [previousEmail,projectIds] of transferredProjects){
  const previous=await db.prepare("SELECT projects FROM members WHERE lower(email)=? AND role='project_manager'").bind(previousEmail).first<any>();
  if(!previous||previous.projects==='*')continue;
  let scope:any=[];try{scope=JSON.parse(previous.projects||'[]')}catch{}
  if(!Array.isArray(scope)||!scope.some((id:string)=>projectIds.includes(id)))continue;
  commands.push(db.prepare("UPDATE members SET projects=? WHERE lower(email)=? AND role='project_manager'")
   .bind(JSON.stringify(scope.filter((id:string)=>!projectIds.includes(id))),previousEmail));
 }
 for(const co of allowedCompanies){
  const recorded=duplicateDirectory.find((r:any)=>r.company===co&&String(JSON.parse(r.data||'{}').email||'').trim().toLowerCase()===email);
  if(recorded){
   const d=JSON.parse(recorded.data);
   if(adminMagdi&&preferredManagerForName(d.name)?.id!=='magdi')throw Error('ملف المدير العام يحتوي على اسم غير مطابق؛ يلزم مراجعته أولًا');
   commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='project_managers'")
   .bind(JSON.stringify({...d,name,email,phone:phone||d.phone||'',employee_id:employeeId||d.employee_id||(preserveAdministrativeRole?existing.employee_id:null)||null}),now,mutation,recorded.id));
  }else{
   commands.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'project_managers',?,?,?,'draft',1,?,?,?,?)")
    .bind(directoryIds.get(co),co,null,JSON.stringify({name,email,phone,job:'مدير مشروع',department:adminMagdi?'إدارة المشاريع':'',employee_id:employeeId||(preserveAdministrativeRole?existing.employee_id:null)||null}),u.email,now,now,mutation));
  }
 }
 if(employeeId){
  const linkedManagerRecord=syncEmployees.find(e=>e.record.id===employeeId);
  const revised={...(linkedManagerRecord?.data||employeeData),email:employeeData.email||email,project_manager_account:email,is_project_manager:true};
  commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?")
   .bind(JSON.stringify(revised),now,mutation,employeeId,employeeRow.revision));
 }
 for(const project of selected){
  if(!transferProjectIds.has(project.id))continue;
  const data=JSON.parse(project.data||'{}');
  commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='projects' AND revision=?")
   .bind(JSON.stringify({...data,manager_email:email,manager_name:name,manager_phone:phone}),now,mutation,project.id,project.revision));
 }
 for(const employee of syncEmployees.filter(e=>e.record.id!==employeeId)){
  commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?")
   .bind(JSON.stringify(employee.data),now,mutation,employee.record.id,employee.record.revision));
 }
 commands.push(...await pendingManagerUpdates(db,syncEmployees,now,mutation));
 commands.push(db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)')
  .bind(crypto.randomUUID(),u.email,email,'project_manager_onboarding',now,JSON.stringify({project_ids:ids,transferred_projects:fullProjectIds,selected_employee_ids:body.employee_selections===undefined?undefined:[...chosenEmployeeIds],companies:allowedCompanies,employee_id:employeeId||null,existing_account:!!existing,employees_linked:syncEmployees.length,reassigned_from:[...transferredProjects.keys()],confirmed_employee_reassignments:confirmedEmployeeTransfers})));
 const applied=await db.batch(commands);
 if(applied.slice(0,-1).some((result:any)=>result?.meta?.changes!==1))throw Error('تغير أحد المشاريع أثناء الربط؛ أعد تحديث البيانات');
 return json({ok:true,email,username:username||existing?.username||'',created:!existing,employee_id:employeeId||null,projects:ids.length,transferred_projects:fullProjectIds.length,employees_linked:syncEmployees.length});
 });
}
if(body.action==='register_project_manager'){
 if(u.role!=='admin')throw Error('403');
 return await db.transaction(async()=>{
  const employeeId=String(body.employee_id||'').trim(),email=String(body.email||'').trim().toLowerCase();
  const account=await db.prepare('SELECT * FROM members WHERE lower(email)=?').bind(email).first<any>();
  if(!account||account.is_active===false)throw Error('اختر حساب دخول نشطًا');
  if(account.employee_id&&account.employee_id!==employeeId)throw Error('الحساب مرتبط بموظف آخر');
  if(!['project_manager','projects_director','employee'].includes(account.role))throw Error('دور الحساب الحالي محمي؛ راجع صلاحياته أولًا دون إنشاء حساب مكرر');
  if(account.role==='employee'&&body.confirm_promote!==true)throw Error('يلزم تأكيد ترقية حساب الموظف إلى مدير مشروع');
  const plan=await prepareManagerRegistration(db,employeeId,email,u.email,now,mutation);
  if(account.role!=='employee'&&account.companies!=='*'){
   let scope:any=[];try{scope=JSON.parse(account.companies||'[]')}catch{}
   if(!Array.isArray(scope)||!scope.some((co:string)=>canonicalCompany(co)===plan.company))throw Error('شركة عمل الموظف خارج صلاحيات الحساب؛ راجع نطاق الشركات أولًا');
  }
  const commands=[account.role==='employee'?db.prepare("UPDATE members SET role='project_manager',employee_id=?,companies=?,projects='*' WHERE email=? AND role='employee' AND is_active=true").bind(employeeId,JSON.stringify([plan.company]),email):db.prepare("UPDATE members SET employee_id=? WHERE email=? AND role IN ('project_manager','projects_director') AND is_active=true").bind(employeeId,email),...plan.commands];
  const result=await db.batch(commands);
  if(result.some((r:any)=>r.meta?.changes!==1))throw Error('تغير سجل أثناء التعيين؛ حدّث الصفحة وأعد المحاولة');
  return json({ok:true,email,name:plan.name});
 });
}
if(body.action==='member'){if(u.role!=='admin')throw Error('403');const suppliedEmail=String(body.email||'').trim().toLowerCase();const email=suppliedEmail||('hr-'+crypto.randomUUID()+'@accounts.maskan.invalid');await validateLinkedEmployee(db,body.employee_id,email);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['hr','administrative_assistant','finance','procurement','administrative_manager','project_manager','projects_director','employee'].includes(body.role))throw Error('بيانات المستخدم غير صالحة');const username=String(body.username||'').trim().replace(/\s+/g,' ').toLowerCase();if(!username||(!/^[\p{L}][\p{L}\p{N} ._-]{2,63}$/u.test(username)||username.includes('  ')))throw Error('اسم المستخدم من 3 إلى 64 حرفًا ويقبل الحروف العربية والإنجليزية والمسافات');if(body.permissions&&(typeof body.permissions!=='object'||Array.isArray(body.permissions)||Object.entries(body.permissions).some(([k,v])=>typeof v!=='boolean'||!/^([a-z_]+):(view|create|edit|delete|approve|print|export)$/.test(k))))throw Error('صلاحيات غير صالحة');if(body.projects!=='*'&&body.projects!==undefined&&(!Array.isArray(body.projects)||body.projects.some((id:any)=>typeof id!=='string')))throw Error('نطاق مشاريع غير صالح');
if(body.role==='project_manager'&&body.projects!=='*'){
 if(!Array.isArray(body.projects)||!body.projects.length)throw Error('حدد مشروعًا واحدًا على الأقل لمدير المشروع');
 if(new Set(body.projects).size!==body.projects.length)throw Error('لا يجوز تكرار نفس المشروع ضمن صلاحيات مدير المشروع');
 const projectRows=(await db.prepare("SELECT id,company,data FROM records WHERE module='projects'").all()).results;
 const allowedCompanies=body.companies==='*'||body.companies===undefined?null:body.companies;
 if(body.projects.some((id:string)=>!projectRows.some((r:any)=>{
  if(r.id!==id)return false;
  const d=JSON.parse(r.data||'{}');
  const shared=Array.isArray(d._shared_companies)?d._shared_companies:[];
  const allowed=!allowedCompanies||allowedCompanies.includes(r.company)||allowedCompanies.some((c:string)=>shared.includes(c));
  return allowed&&String(d.manager_email||'').trim().toLowerCase()===email;
 })))throw Error('يمكن منح المدير صلاحية المشاريع المعيّن مديرًا لها فقط، وضمن شركاته المسموحة');
}
if(body.companies!=='*'&&body.companies!==undefined&&(!Array.isArray(body.companies)||body.companies.some((c:any)=>!companies.includes(c))))throw Error('نطاق شركات غير صالح');const contactEmail=String(body.contact_email||'').trim().toLowerCase();
if(contactEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))throw Error('بريد التواصل غير صالح');
if(await db.prepare('SELECT 1 FROM members WHERE email=?').bind(email).first())throw Error('بريد الدخول مسجل مسبقًا؛ استخدم بريد دخول مختلفًا واسم مستخدم فريدًا، ويمكن تكرار بريد التواصل');
if(await db.prepare('SELECT 1 FROM auth.users WHERE lower(email)=? LIMIT 1').bind(email).first())throw Error('بريد الدخول مستخدم في حساب مصادقة آخر');
if(body.register_project_manager===true&&(body.role!=='project_manager'||!body.employee_id||body.projects!=='*'||!Array.isArray(body.companies)||body.companies.length!==1))throw Error('تهيئة حساب مدير المشروع غير صالحة');if(typeof body.password!=='string'||body.password.length<8||body.password.length>256||body.password!==body.password_confirmation)throw Error('كلمة المرور وتأكيدها مطلوبان ومتطابقان (8 أحرف على الأقل)');if(await db.prepare('SELECT 1 FROM members WHERE lower(username)=?').bind(username).first())throw Error('اسم المستخدم مستخدم بالفعل');const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!service)throw Error('خدمة المصادقة غير مهيأة');const authUrl=Deno.env.get('SUPABASE_URL')+'/auth/v1/admin/users';const headers={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'};const authResponse=await fetch(authUrl,{method:'POST',headers,body:JSON.stringify({email,password:body.password,email_confirm:true}),cache:'no-store'});if(!authResponse.ok)throw Error('تعذر إنشاء حساب المصادقة؛ تحقق من سياسة كلمة المرور');const authUser=await authResponse.json();try{await db.transaction(async()=>{const managerPlan=body.register_project_manager===true?await prepareManagerRegistration(db,String(body.employee_id),email,u.email,now,mutation):null;if(managerPlan&&canonicalCompany(body.companies[0])!==managerPlan.company)throw Error('شركة عمل المدير لا تطابق نطاق الحساب');const applied=await db.batch([db.prepare('INSERT INTO members(email,role,employee_id,companies,projects,permissions,username,contact_email) VALUES(?,?,?,?,?,?,?,?)').bind(email,body.role,body.employee_id||null,body.companies==='*'||body.companies===undefined?'*':JSON.stringify(body.companies),body.projects==='*'||body.projects===undefined?'*':JSON.stringify(body.projects),JSON.stringify(body.permissions||{}),username||null,contactEmail||null),db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,email,'member',now,JSON.stringify({role:body.role})),...(managerPlan?.commands||[])]);if(applied.some((r:any)=>r.meta?.changes!==1))throw Error('تعذر حفظ بيانات الحساب؛ أعد المحاولة');});}catch(error){if(authUser.id)await fetch(authUrl+'/'+encodeURIComponent(authUser.id),{method:'DELETE',headers}).catch(()=>{});throw error;}return json({ok:true,email,username});}
if(body.action==='set_member_status'){
 if(u.role!=='admin')throw Error('403');
 const email=String(body.email||'').trim().toLowerCase();
 const target=await db.prepare('SELECT email,role,is_active FROM members WHERE email=?').bind(email).first();
 if(!target)throw Error('المستخدم غير موجود');
 if(target.role==='admin'||email===u.email.toLowerCase())throw Error('لا يمكن تعطيل حساب المدير');
 if(typeof body.is_active!=='boolean')throw Error('حالة المستخدم غير صالحة');
 await db.batch([
 db.prepare('UPDATE members SET is_active=? WHERE email=? AND role<>\'admin\'').bind(body.is_active,email),
 db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,email,'member_status',now,JSON.stringify({is_active:body.is_active}))
 ]);
 return json({ok:true,is_active:body.is_active});
}
if(body.action==='remove_member'){if(u.role!=='admin')throw Error('403');const target=String(body.email||'').trim().toLowerCase();const existing=await db.prepare('SELECT role FROM members WHERE email=?').bind(target).first();if(!existing||existing.role==='admin'||target===u.email.toLowerCase())throw Error('لا يمكن إزالة حساب المدير');await db.prepare('DELETE FROM members WHERE email=?').bind(target).run();return json({ok:true});}
if(body.action==='hire_from_appointment'){
 if(!permittedWrite(u,'appointments')||!permission(u,'appointments','edit')||!permittedWrite(u,'employees')||!permission(u,'employees','edit'))throw Error('ليس لديك صلاحية التعيين وإنشاء سجل الموظف');
 const company=String(body.company||'').trim();
 if(!companies.includes(company))throw Error('شركة التعيين غير معتمدة');
 const rawHire=body.new_employee||{},rawForm=body.data||{};
 if(body.id||rawForm.employee_id)throw Error('التعيين الجديد لا يرتبط برقم موظف سابق؛ استخدم تعديل التعيين للموظف الموجود');
 const formDate=String(rawForm.date||saudiDate()),start=String(rawForm.actual_start||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||new Date(start).toISOString().slice(0,10)!==start)throw Error('تاريخ المباشرة غير صالح');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(formDate))throw Error('تاريخ النموذج غير صالح');
 const identity=String(rawHire.identity||'').trim();
 if(!identity||identity.length>40)throw Error('أدخل رقم هوية الموظف أو الإقامة لمنع تكرار السجل');
 const duplicate=await db.prepare("SELECT id FROM records WHERE module='employees' AND company=? AND data::jsonb->>'identity'=? AND COALESCE(data::jsonb->>'_archived','false')<>'true' LIMIT 1").bind(company,identity).first();
 if(duplicate)throw Error('يوجد موظف بنفس رقم الهوية لدى الشركة؛ افتح ملفه بدل إنشاء سجل مكرر');
 if(!String(rawHire.name||'').trim()||!String(rawHire.job||'').trim())throw Error('اسم الموظف ومسمّاه الوظيفي مطلوبان');
 if(!(Number(rawHire.salary)>0))throw Error('حدد الراتب الشهري الجديد بقيمة أكبر من صفر');
 const projectId=String(rawHire.project_id||'').trim();
 const scopedRows=(await db.prepare("SELECT * FROM records").all()).results.map(parse);
 if(!visible(u,{module:'employees',company,data:{project_id:projectId}},scopedRows)
 ||!visible(u,{module:'appointments',company,data:{project_id:projectId}},scopedRows))throw Error('403');

 if(projectId){
  const project=await db.prepare("SELECT company,data FROM records WHERE module='projects' AND id=?").bind(projectId).first();
  if(!project)throw Error('المشروع المختار غير موجود');
  const projectData=JSON.parse(project.data||'{}');
  if(project.company!==company&&!(projectData._shared_companies||[]).includes(company))throw Error('المشروع لا يتبع شركة التعيين');
 }
 const duration=String(rawForm.probation||'بدون فترة تجربة').trim();
 const days=({'بدون فترة تجربة':0,'30 يومًا':30,'60 يومًا':60,'90 يومًا':90,'180 يومًا':180,'3 شهور':90,'6 شهور':180} as Record<string,number>)[duration];
 if(days===undefined)throw Error('اختر مدة فترة التجربة من القائمة المعتمدة');
 const d=new Date(start+'T00:00:00.000Z');
 if(days)d.setUTCDate(d.getUTCDate()+days-1);
 const probationEnd=days?d.toISOString().slice(0,10):'';
 const employeeId=crypto.randomUUID(),appointmentId=crypto.randomUUID();
 const employeeInput={...rawHire,name:String(rawHire.name).trim(),identity,code:'AUTO',hire_date:start,employment_status:'active',working_company:company,sponsorship:rawHire.sponsorship||'unknown',leave_balance_mode:'auto',contract_expiry_mode:rawForm.contract_end?'manual':'auto',contract_expiry:rawForm.contract_end||'',opening_leave:'0',opening_leave_confirmed:'no',probation:duration,probation_start:start,probation_end:probationEnd,appointment_record_id:appointmentId};
 const employee=normalize('employees',{company,data:employeeInput,salary_edit_source:'salary'});
 employee.employment_status='active';employee.working_company=company;
 employee.probation=duration;employee.probation_start=start;employee.probation_end=probationEnd;employee.appointment_record_id=appointmentId;
 if(projectId)employee.project_id=projectId;
 const managerLabel=String(rawHire.manager||rawForm.direct_manager||'').trim();
 if(managerLabel){
  const choices=await availableEmployeeDirectManagers(db,company);
  const manager=choices.find((m:any)=>normalizeManagerName(m.name)===normalizeManagerName(managerLabel));
  if(!manager)throw Error('المدير المباشر غير موجود في القائمة المسجلة؛ اختره من نتائج البحث');
  if(manager.hasLogin&&manager.email){
   const verified=await resolveEmployeeDirectManager(db,company,manager.email,manager.name,true);
   setEmployeeDirectManager(employee,verified,true);
  }else{
   employee.manager=manager.name;
   employee.manager_email='';
   employee.manager_phone='';
   employee.direct_manager_id=manager.directory_id||'';
   employee.supervisor_account='';
   employee._direct_manager_manual=true;
   employee.direct_manager_pending_approval_link=true;
  }
 }

 const empSerial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
 const aptSerial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
 if(!/^\d{4,12}$/.test(String(empSerial||''))||!/^\d{4,12}$/.test(String(aptSerial||'')))throw Error('تعذر توليد رقم النموذج');
 employee.document_no='EMP-'+saudiDate().slice(0,4)+'-'+String(empSerial).padStart(6,'0');
 const form=normalize('appointments',{company,data:{...rawForm,employee_id:employeeId,date:formDate,actual_start:start,probation:duration}});
 form.document_no='APT-'+saudiDate().slice(0,4)+'-'+String(aptSerial).padStart(6,'0');
 form.probation_start=start;form.probation_end=probationEnd;
 form.employee_snapshot={employee_id:employeeId,company,name:employee.name,job:employee.job,identity:employee.identity,project_id:projectId,hire_date:start,salary:Number(employee.salary),probation:duration,probation_end:probationEnd};
 const employeeInsertSql=[
  "INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation)",
  "SELECT ?, 'employees', ?, next_code.code,",
 "replace(?::text, '\"code\":\"AUTO\"', '\"code\":\"' || next_code.code || '\"')::jsonb::text,",
  "'draft',1,?,?,?,? FROM (SELECT (COALESCE(MAX(CASE WHEN code ~ '^[0-9]{1,12}$' THEN code::bigint END),70000)+1)::text AS code FROM records WHERE module='employees') next_code RETURNING code"
 ].join(' ');
 const result=await db.batch([
  db.prepare(employeeInsertSql).bind(employeeId,company,JSON.stringify(employee),u.email,now,now,mutation),
  db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'appointments',?,?,?,'draft',1,?,?,?,?)").bind(appointmentId,company,null,JSON.stringify(form),u.email,now,now,mutation),
  db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),u.email,employeeId,'employee_created_from_appointment',now,JSON.stringify({appointment_id:appointmentId,document_no:employee.document_no,probation_days:days})),
  db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),u.email,appointmentId,'appointment_hire_created',now,JSON.stringify({employee_id:employeeId,document_no:form.document_no}))
 ]);
 if(!result[0]?.meta?.changes||!result[1]?.meta?.changes)throw Error('تعذر حفظ التعيين والموظف معاً');
 return json({ok:true,id:appointmentId,employee_id:employeeId,employee_code:result[0]?.results?.[0]?.code,appointment_no:form.document_no,probation_end:probationEnd});
}
if(body.action==='backfill_appointment_numbers'){
 if(u.role!=='admin')throw Error('403');
 const legacy=(await db.prepare("SELECT id,company,data,revision,created_at FROM records WHERE module='appointments' ORDER BY created_at ASC,id ASC").all()).results;
 const missing=legacy.filter((r:any)=>!String(JSON.parse(r.data||'{}').document_no||'').trim());
 if(!missing.length)return json({ok:true,updated:0,message:'جميع نماذج التعيين مرقمة بالفعل'});
 if(missing.length>250)throw Error('عدد نماذج التعيين غير المرقمة يتجاوز حد الدفعة الآمنة؛ تواصل مع مسؤول النظام');
 const statements:any[]=[];
 for(const row of missing){
  const serial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
  if(!serial||!/^\d{4,12}$/.test(String(serial)))throw Error('تعذر توليد الرقم التسلسلي للتعيين');
  const documentNo='APT-'+saudiDate().slice(0,4)+'-'+String(serial).padStart(6,'0');
  const data={...JSON.parse(row.data||'{}'),document_no:documentNo,document_no_backfilled_at:now,document_no_backfilled_by:u.email};
  statements.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='appointments' AND revision=? AND COALESCE(NULLIF(TRIM(data::jsonb->>'document_no'),''),'')=''").bind(JSON.stringify(data),now,mutation,row.id,row.revision));
  statements.push(db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,row.id,'appointment_number_backfill',now,JSON.stringify({document_no:documentNo,company:row.company}),row.id,mutation));
 }
 const result=await db.batch(statements);
 if(result.some((item:any,i:number)=>i%2===0&&!item.meta?.changes))throw Error('تغيرت نماذج التعيين أثناء الترقيم؛ حدّث الصفحة وأعد المحاولة');
 return json({ok:true,updated:missing.length});
}
const mod=body.module;if(u.role==='project_manager'&&['scheduled_deductions','payroll','payroll_batches'].includes(mod)||restrictedDirectorPayroll(u)&&['payroll','payroll_batches'].includes(mod))throw Error('403');if(!(modules as any)[mod])throw Error('نافذة غير معروفة');const old=body.id?await db.prepare('SELECT * FROM records WHERE id=? AND module=?').bind(body.id,mod).first<any>():null;if(body.id&&!old)throw Error('السجل غير موجود');if(old&&!visible(u,parse(old),(await db.prepare('SELECT * FROM records').all()).results.map(parse)))throw Error('403');if(old&&old.revision!==body.revision)throw Error('تغير السجل؛ حدّث الصفحة');
if(old&&JSON.parse(old.data)?._deleted)throw Error('هذا الطلب محذوف ولا يمكن تعديله أو إرساله للاعتماد');
if(old&&mod==='payroll'&&(individualFinanceReserved(parse(old))||old.status==='paid'||JSON.parse(old.data)?.paid_at))throw Error('الراتب محال للمالية أو مصروف؛ لا يمكن تعديله من السجل العام');
if(old&&mod==='payroll'&&JSON.parse(old.data)?.manager_projects_sent_at){
 const row=parse(old);
 const directory=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
 if(managerPayrollHandoffLocked({...row,assigned_for_review:managerPayrollScope(u,directory).includes(row)},u,permission))throw Error('تم إرسال راتب الموظف لإدارة المشاريع؛ لا يمكن تعديله أو مراجعته');
}
if(mod==='warnings'&&old&&u.role!=='admin'&&body.action!=='transition')throw Error('تعديل أو إلغاء الإنذار من صلاحية المدير العام فقط');


if(body.action==='configure_advance_schedule'){
 if(mod!=='advances'||!old||!isRequestFinanceActor(u)||!permission(u,'advances','edit'))throw Error('ليس لديك صلاحية تعديل جدولة السلف');
 if(!['approved','finance_approved','paid'].includes(old.status))throw Error('تعديل الجدولة متاح للسلف المعتمدة أو المصروفة فقط');
 const data=JSON.parse(old.data||'{}'),kind=String(body.kind||''),month=String(body.month||'');
 const todayMonth=saudiDate().slice(0,7);
 const syncStatements:any[]=[],syncedMonths:string[]=[],lockedMonths:string[]=[];
 const previousAmount=data.monthly_deduction??data.installment_amount??0;
 if(!['set_mode','set_amount','defer_installment','defer_loan','resume'].includes(kind))throw Error('إجراء الجدولة غير صالح');
 if(kind==='set_amount'){
   if(!isRequestStageActor(u,'projects_director'))throw Error('تعديل القسط الشهري المجدول متاح للمدير العام فقط');
   const cents=advanceCents(body.monthly_deduction),original=advanceCents(data.amount);
   if(!Number.isFinite(Number(body.monthly_deduction))||cents<=0||cents>original||!Number.isSafeInteger(cents))throw Error('مبلغ الاستقطاع الشهري غير صالح');
   const repayments=(await db.prepare("SELECT * FROM records WHERE module='repayments'").all()).results.map(parse).filter((r:any)=>!r.data?._deleted);
   const sums=new Map();
   for(const r of repayments)sums.set(r.data.advance_id,(sums.get(r.data.advance_id)||0)+advanceCents(r.data.amount));
   const balance=Math.max(0,original-(sums.get(old.id)||0));
   if(!balance||cents>balance)throw Error('القسط الجديد يجب ألا يتجاوز الرصيد المتبقي من السلفة');
   data.monthly_deduction=cents/100;
   data.installment_amount=cents/100;
   data.installment_amount_revised_at=now;
   data.installment_amount_revised_by=u.email;
   data.remaining_installments=Math.ceil(balance/cents);
   if(old.status==='paid'){
    const loans=(await db.prepare("SELECT * FROM records WHERE module='advances' AND status='paid'").all()).results.map(parse).filter((r:any)=>!r.data?._deleted).map((r:any)=>r.id===old.id?{...r,data}:r);
    const context={loans,sums};
    const calculateScheduled=await scheduledDeductionContext(db);
    const deductionWorker=await db.prepare("SELECT data FROM records WHERE module='employees' AND id=?").bind(data.payroll_deduction_employee_id||data.employee_id).first<any>();
    const configuredBank=deductionWorker?JSON.parse(deductionWorker.data||'{}').bank_amount:null;
    const payrollRows=(await db.prepare("SELECT * FROM records WHERE module='payroll'").all()).results.map(parse).filter((r:any)=>r.data?.employee_id===(data.payroll_deduction_employee_id||data.employee_id)&&!r.data.excluded&&!r.data._deleted);
    const batches=(await db.prepare("SELECT id,status,data,revision FROM records WHERE module='payroll_batches'").all()).results;
    for(const row of payrollRows){
     const d=row.data,batch=batches.find((b:any)=>b.id===d.batch_id);
     if(!batch||batch.status==='paid')continue;
     if(!['draft','manager_review','projects_review','admin_review','finance_review','finance_approved','finance'].includes(batch.status)){lockedMonths.push(d.month);continue;}
     const before=Math.max(0,advanceCents(Number(d.salary||0)+Number(d.bonus||0)+Number(d.extra_allowance||0)+Number(d.overtime||0)-Number(d.absence_deduction||0)-Number(d.deductions||0)));
     const allocations=calculatePayrollAdvances(context,data.payroll_deduction_employee_id||data.employee_id,d.month,before,d.unscheduled_advance_deduction);
     const discount=allocations.reduce((n:number,a:any)=>n+advanceCents(a.amount),0);
     if(discount===advanceCents(d.advance_deduction)&&JSON.stringify(allocations)===JSON.stringify(d.advance_allocations||[]))continue;
     const beforeScheduled=(before-discount)/100,bank=bankAfterAdvance(Number(configuredBank??d.bank_amount??0),beforeScheduled,discount/100);
     const scheduled=calculateScheduled(data.payroll_deduction_employee_id||data.employee_id,d.month,beforeScheduled,bank);
     const net=(before-discount-advanceCents(scheduled.scheduled_deduction))/100;
     const updated={...d,...scheduled,advance_deduction:discount/100,advance_allocations:allocations,net,bank_amount:bank,cash_amount:Math.round(Math.max(0,net-bank)*100)/100,split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null,needs_review:true,review_reason:[d.review_reason,'تعديل القسط الشهري للسلفة؛ يلزم إعادة مراجعة الراتب'].filter(Boolean).join('؛ '),advance_schedule_synced_at:now};
     syncStatements.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND module='payroll' AND EXISTS(SELECT 1 FROM records WHERE id=? AND status=? AND revision=?) AND EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(JSON.stringify(updated),now,mutation,row.id,row.revision,batch.id,batch.status,batch.revision,old.id,mutation));
     if(!['draft','manager_review'].includes(batch.status)){
      const bd=JSON.parse(batch.data||'{}');
      const reopened={...bd,projects_approved_at:null,projects_approved_by:null,finance_approved_at:null,finance_approved_by:null,returned_at:now,return_note:'تعديل القسط الشهري للسلفة؛ إعادة المراجعة قبل الصرف'};
      syncStatements.push(db.prepare("UPDATE records SET status='draft',data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(JSON.stringify(reopened),now,mutation,batch.id,batch.revision,batch.status,old.id,mutation));
     }
     syncedMonths.push(d.month);
    }
   }
 }else if(kind==='set_mode'){
  if(!['auto','manual'].includes(body.schedule_mode))throw Error('اختر جدولة تلقائية أو سدادًا يدويًا');
  if(body.schedule_mode==='auto'&&(!Number(data.installments)||!data.first_month))throw Error('حدد عدد الأقساط وشهر أول قسط قبل تفعيل الجدولة');
  data.schedule_mode=body.schedule_mode;
 }else{
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<todayMonth)throw Error('حدد شهرًا حاليًا أو مستقبلًا صحيحًا');
  const endIndex=Number(month.slice(0,4))*12+Number(month.slice(5,7));
  const startIndex=Number(todayMonth.slice(0,4))*12+Number(todayMonth.slice(5,7));
  if(endIndex-startIndex>24)throw Error('لا يمكن جدولة التأجيل لأكثر من 24 شهرًا مقدمًا');
  const toMonth=n=>String(Math.floor((n-1)/12)).padStart(4,'0')+'-'+String((n-1)%12+1).padStart(2,'0');
  const requested=kind==='defer_loan'||kind==='resume'?Array.from({length:endIndex-startIndex+1},(_,i)=>toMonth(startIndex+i)):[month];
  const inPayroll=(await db.prepare("SELECT data FROM records WHERE module='payroll' AND data::jsonb->>'employee_id'=? AND data::jsonb->>'month'>=? AND data::jsonb->>'month'<=?").bind(String(data.employee_id||''),todayMonth,month).all()).results;
  const batchIds=[...new Set(inPayroll.map((r:any)=>JSON.parse(r.data||'{}').batch_id).filter(Boolean))];
  if(batchIds.length){
   const batches=(await db.prepare("SELECT id,status FROM records WHERE module='payroll_batches'").all()).results;
   if(batches.some((b:any)=>batchIds.includes(b.id)&&b.status!=='paid'))throw Error('يوجد مسير شهري منشأ للفترة المطلوبة؛ عدّل أو أجّل الخصم من المسير الحالي أولًا');
   if(kind!=='resume'&&inPayroll.some((r:any)=>{const x=JSON.parse(r.data||'{}');return !x.excluded&&Number(x.advance_deduction||0)>0&&Array.isArray(x.advance_allocations)&&x.advance_allocations.some((a:any)=>a.advance_id===old.id)}))throw Error('لا يمكن تأجيل قسط سبق خصمه بمسير معتمد');
  }
  const prior=new Set(Array.isArray(data.deferred_months)?data.deferred_months:[]);
  if(kind==='resume')requested.forEach((m:string)=>prior.delete(m));
  else requested.forEach((m:string)=>prior.add(m));
  data.deferred_months=[...prior].sort();
 }
 const res=await db.batch([
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='advances' AND revision=? AND status IN ('paid','approved','finance_approved')").bind(JSON.stringify(data),now,mutation,old.id,old.revision),
  ...syncStatements,
  db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'advance_schedule_change',now,JSON.stringify({kind,month:month||null,schedule_mode:data.schedule_mode,previous_monthly_deduction:previousAmount,monthly_deduction:data.monthly_deduction,deferred_months:data.deferred_months||[],synced_months:syncedMonths,locked_months:lockedMonths}),old.id,mutation)
 ]);
 if(!res[0].meta.changes||res.slice(1,-1).some((r:any)=>!r.meta.changes))throw Error('تم تعديل السلفة من مستخدم آخر؛ حدث الصفحة');
 return json({ok:true,synced_months:syncedMonths,locked_months:lockedMonths,deferred_months:data.deferred_months||[],schedule_mode:data.schedule_mode||'auto',monthly_deduction:data.monthly_deduction||data.installment_amount||0});
}

if(body.action==='record_opening_advance_repayment'){
 if(mod!=='repayments'||!['admin','finance','hr'].includes(u.role))throw Error('403');
 const companyName=String(body.company||'').trim();
 const employeeId=String(body.employee_id||'').trim();
 const amount=Number(body.amount);
 const paidDate=String(body.date||'').trim();
 const reference=String(body.reference||'').trim();
 if(!employeeId||!companies.includes(companyName))throw Error('حدد الموظف والشركة');
 if(!Number.isFinite(amount)||amount<=0||Math.round(amount*100)!==amount*100&&Math.abs(amount*100-Math.round(amount*100))>0.000001)throw Error('مبلغ السداد يجب أن يكون موجبًا بخانتين عشريتين كحد أقصى');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(paidDate)||Number.isNaN(Date.parse(paidDate))||paidDate>saudiDate())throw Error('تاريخ السداد غير صالح أو في المستقبل');
 if(reference.length<3||reference.length>120)throw Error('أدخل مرجع السداد الافتتاحي (3 إلى 120 حرفًا) لمنع التسجيل المكرر');
 const records=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','advances','repayments') AND company=?").bind(companyName).all()).results;
 const employee=records.find((r:any)=>r.module==='employees'&&r.id===employeeId);
 if(!employee||!visible(u,parse(employee),records.map(parse)))throw Error('الموظف غير متاح ضمن صلاحياتك');
 const repayments=records.filter((r:any)=>r.module==='repayments'&&!JSON.parse(r.data||'{}')._deleted).map((r:any)=>({id:r.id,data:JSON.parse(r.data||'{}')}));
 const loans=records.filter((r:any)=>r.module==='advances'&&['approved','paid'].includes(r.status)).map((r:any)=>({id:r.id,created_at:r.created_at,data:JSON.parse(r.data||'{}')})).filter((r:any)=>r.data.employee_id===employeeId&&!r.data._deleted).sort((a:any,b:any)=>String(a.data.date||a.created_at).localeCompare(String(b.data.date||b.created_at)));
 if(repayments.some((r:any)=>r.data._opening_employee_id===employeeId&&r.data._opening_reference===reference))throw Error('مرجع السداد الافتتاحي مسجل مسبقًا لهذا الموظف');
 const allocations=loans.map((loan:any)=>{const settled=repayments.filter((r:any)=>r.data.advance_id===loan.id).reduce((sum:number,r:any)=>sum+Number(r.data.amount||0),0);return {...loan,available:Math.max(0,Math.round((Number(loan.data.amount||0)-settled)*100)/100)}}).filter((r:any)=>r.available>0);
 const availableCents=allocations.reduce((sum:number,r:any)=>sum+Math.round(r.available*100),0);
 let remainingCents=Math.round(amount*100);
 if(!availableCents)throw Error('لا توجد سلف معتمدة أو مصروفة برصيد مستحق لهذا الموظف');
 if(remainingCents>availableCents)throw Error('السداد الافتتاحي يتجاوز المتبقي الفعلي من السلف');
 const group=crypto.randomUUID();
 const statements:any[]=[];
 let segments=0;
 for(const loan of allocations){
  if(remainingCents<=0)break;
  const part=Math.min(remainingCents,Math.round(loan.available*100));
  remainingCents-=part;
  const recordId=crypto.randomUUID();
  const repayment={advance_id:loan.id,amount:part/100,date:paidDate,code:'OPEN-'+group.slice(0,8)+'-'+(++segments),method:'opening',notes:'سداد افتتاحي سابق — '+reference,_opening_balance:true,_opening_reference:reference,_opening_employee_id:employeeId,_opening_group:group,_opening_created_by:u.email};
  statements.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'repayments',?,?,?,'draft',1,?,?,?,?)").bind(recordId,companyName,repayment.code,JSON.stringify(repayment),u.email,now,now,mutation));
 }
 statements.push(db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,group,'opening_advance_repayment',now,JSON.stringify({company:companyName,employee_id:employeeId,amount,reference,date:paidDate,allocations:segments})));
 await db.batch(statements);
 return json({ok:true,recorded:amount,allocations:segments,reference});
}

 if(body.action==='set_employee_direct_manager'){
  if(mod!=='employees'||!old||!['admin','hr'].includes(u.role)||!permittedWrite(u,'employees')||!permission(u,'employees','edit'))throw Error('403');
  const original=JSON.parse(old.data||'{}');
  if(original._archived||original._deleted)throw Error('لا يمكن تعديل مدير موظف مؤرشف أو محذوف');
  {const decisions=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations')").all()).results.map(parse);if(!isEmployeeAllocationEligible({...old,module:'employees',data:original},decisions))throw Error('الموظف غير نشط أو موقوف أو انتهت خدمته؛ حدّث القائمة');}
  const mode=String(body.direct_manager_mode||'');
  if(!['selected','project','unassigned'].includes(mode))throw Error('اختر مديرًا مباشرًا أو ارجع إلى مدير المشروع');
  let resolved:any={email:'',name:'',phone:'',directory_id:''};
  if(mode==='selected'){
   const key=String(body.manager_key||'').trim();
   const email=String(body.manager_email||'').trim().toLowerCase();
   const options=await availableEmployeeDirectManagers(db,canonicalCompany(original.working_company||old.company));
   const match=resolveDirectManagerChoice(options,key,email);
   if(!match)throw Error('المدير المباشر غير موجود ضمن المدراء المسجلين؛ حدّث القائمة');
   resolved=match;
  }else if(mode==='project'&&original.project_id){
   const project=await db.prepare("SELECT company,data FROM records WHERE id=? AND module='projects'").bind(original.project_id).first<any>();
   if(!project)throw Error('مشروع الموظف غير مسجل');
   const projectData=JSON.parse(project.data||'{}');
   if(!employeeProjectCompanyMatches(project.company,projectData._shared_companies,old.company,original.working_company))throw Error('المشروع لا يتبع شركة الموظف');
   resolved=await resolveEmployeeDirectManager(db,canonicalCompany(original.working_company||old.company),String(projectData.manager_email||''),String(projectData.manager_name||''),false);
  }
  const updated={...original};setEmployeeDirectManager(updated,resolved,mode==='selected');
  delete updated.delegated_manager_email;
  if(mode==='unassigned'){updated._direct_manager_manual=true;updated._manager_assignment_excluded=true;}
  return await db.transaction(async()=>{
  const managerUpdates=await pendingManagerUpdates(db,[{record:old,data:updated}],now,mutation);
  const result=await db.batch([
   db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?")
    .bind(JSON.stringify(updated),now,mutation,old.id,old.revision),
   ...managerUpdates,
   db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)')
    .bind(crypto.randomUUID(),u.email,old.id,'employee_direct_manager_updated',now,JSON.stringify({company:old.company,employee_id:old.id,previous_name:original.manager||'',next_name:resolved.name,previous_email:original.manager_email||'',next_email:resolved.email,manual:mode==='selected'}),old.id,mutation)
  ]);
  if(result.slice(0,1+managerUpdates.length).some((entry:any)=>entry?.meta?.changes!==1))throw Error('تغير الموظف أثناء الحفظ؛ حدّث السجل وأعد المحاولة');
  return json({ok:true,manager_name:resolved.name,manager_email:resolved.email,mode});
  });
 }
 if(body.action==='delete_project'){
 if(!permission(u,mod,body.action==='restore_employee'?'edit':'delete'))throw Error('403');
  if(mod!=='projects'||!old||u.role!=='admin')throw Error('403');
  const reason=String(body.reason||'').trim().slice(0,1000);
  if(!reason)throw Error('سبب حذف المشروع مطلوب');
  const dependentRows=(await db.prepare('SELECT id,module,company,data FROM records WHERE id<>?').bind(old.id).all()).results;
  const linked=dependentRows.find((r:any)=>{
   const data=JSON.parse(r.data||'{}');
   return !data._deleted&&(String(data.project_id||'')===old.id||Array.isArray(data.project_ids)&&data.project_ids.includes(old.id));
  });
  if(linked)throw Error('لا يمكن حذف المشروع لوجود سجلات مرتبطة به ('+linked.module+'). انقل الموظفين والمعاملات إلى مشروع آخر أولًا');
  const original=JSON.parse(old.data||'{}');
  const updated={...original,_deleted:true,_deleted_at:now,_deleted_by:u.email,_delete_reason:reason};
  const accounts=(await db.prepare('SELECT email,projects FROM members WHERE projects IS NOT NULL AND projects<>?').bind('*').all()).results;
  const statements:any[]=[db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='projects' AND revision=?")
   .bind(JSON.stringify(updated),now,mutation,old.id,old.revision)];
  for(const account of accounts){
   let scope:any=[];try{scope=JSON.parse(account.projects||'[]')}catch{}
   if(!Array.isArray(scope)||!scope.includes(old.id))continue;
   statements.push(db.prepare('UPDATE members SET projects=? WHERE email=?').bind(JSON.stringify(scope.filter((id:string)=>id!==old.id)),account.email));
  }
  statements.push(db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)')
   .bind(crypto.randomUUID(),u.email,old.id,'project_deleted',now,JSON.stringify({project:original.name||old.code,company:old.company,reason}),old.id,mutation));
  const result=await db.batch(statements);
  if(result[0]?.meta?.changes!==1)throw Error('تغير المشروع؛ حدّث السجل قبل الحذف');
  return json({ok:true,deleted:true});
 }
 if(body.action==='delete_project_manager'){
 if(!permission(u,mod,body.action==='restore_employee'?'edit':'delete'))throw Error('403');
  if(mod!=='project_managers'||!old||u.role!=='admin')throw Error('403');
  const reason=String(body.reason||'').trim().slice(0,1000);
  if(!reason)throw Error('سبب حذف سجل المدير مطلوب');
  const previous=JSON.parse(old.data||'{}');
  const email=String(previous.email||'').trim().toLowerCase();
  const related=(await db.prepare("SELECT id,module,data FROM records WHERE company=? AND module IN ('projects','employees')").bind(old.company).all()).results;
  const linked=related.find((record:any)=>{
   const data=JSON.parse(record.data||'{}');
   if(data._deleted)return false;
   if(record.module==='projects')return !!email&&String(data.manager_email||'').trim().toLowerCase()===email;
   return String(data.direct_manager_id||'')===old.id||(!!email&&String(data.manager_email||'').trim().toLowerCase()===email);
  });
  if(linked)throw Error('لا يمكن حذف مدير المشروع قبل نقل '+(linked.module==='projects'?'المشاريع':'الموظفين')+' المرتبطين به إلى مدير آخر');
  const updated={...previous,_deleted:true,_deleted_at:now,_deleted_by:u.email,_delete_reason:reason};
  const result=await db.batch([
   db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='project_managers' AND revision=?")
    .bind(JSON.stringify(updated),now,mutation,old.id,old.revision),
   db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)')
    .bind(crypto.randomUUID(),u.email,old.id,'project_manager_deleted',now,JSON.stringify({name:previous.name||'',email,company:old.company,reason}),old.id,mutation)
  ]);
  if(result[0]?.meta?.changes!==1)throw Error('تغير سجل المدير؛ حدّث الصفحة قبل الحذف');
  return json({ok:true,deleted:true});
 }
 if(body.action==='delete_draft_request'){
 if(!permission(u,mod,body.action==='restore_employee'?'edit':'delete'))throw Error('403');
  if(!['leave','advances','resignations','warnings'].includes(mod))throw Error('حذف الطلب غير متاح لهذه النافذة');
  if(!old||old.status!=='draft')throw Error('يمكن حذف الطلبات المسودة فقط؛ الطلبات المعتمدة تتطلب إجراء إلغاء رسمي');
  if(!['admin','hr'].includes(u.role)||!permittedWrite(u,mod)||!permission(u,mod,'edit'))throw Error('403');
  const previous=JSON.parse(old.data);
  const updated={...previous,_deleted:true,_deleted_at:now,_deleted_by:u.email};
  const result=await db.batch([
   db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module=? AND status='draft' AND revision=?").bind(JSON.stringify(updated),now,mutation,old.id,mod,old.revision),
   db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'draft_request_deleted',now,JSON.stringify({module:mod,company:old.company,employee_id:previous.employee_id||null}),old.id,mutation)
  ]);
  if(!result[0].meta.changes)throw Error('تغير الطلب؛ حدّث الصفحة قبل الحذف');
  return json({ok:true,deleted:true});
 }
 if(body.action==='approve_advance_finance')throw Error('تم إلغاء مرحلة المالية المنفصلة؛ يعتمد المدير العام السلفة ويقيدها مباشرة في سجل الموظف');
 if(body.action==='gm_approve_advance'||body.action==='disburse'){
 // The GM and named finance officer can finalize administratively approved advances; historical finance-approved rows remain supported.
 if(mod!=='advances'||!old||!isRequestFinanceActor(u)||!['approved','finance_approved'].includes(old.status))throw Error('السلفة قيد العمل حتى اكتمال اعتمادها الإداري، ويعتمد صرفها المدير العام أو مسؤول المالية المخول فقط');
 const source=JSON.parse(old.data||'{}');
 const reference='ADV-'+String(old.code||old.id).replace(/[^\p{L}\p{N}-]/gu,'').slice(0,40);
 if(!(Number(source.amount)>0)||!Number.isFinite(Number(source.amount)))throw Error('مبلغ السلفة غير صالح للاعتماد');
 const employee=await db.prepare("SELECT id,company,data,revision FROM records WHERE id=? AND module='employees'").bind(String(source.employee_id||'')).first<any>();
 if(!employee)throw Error('سجل الموظف المستفيد غير موجود');
 if(!visible(u,parse({...employee,module:'employees'}),[]))throw Error('سجل الموظف خارج نطاق صلاحياتك');
 const employeeData=JSON.parse(employee.data||'{}');
 if(employeeData._archived||employeeData._deleted)throw Error('لا يجوز اعتماد سلفة لموظف مؤرشف أو محذوف');
 const existingLedger=Array.isArray(employeeData.advance_disbursement_ledger)?employeeData.advance_disbursement_ledger:[];
 if(existingLedger.some((entry:any)=>String(entry.advance_id)===String(old.id)))throw Error('تم قيد هذه السلفة مسبقاً في حساب الموظف');
 const amount=Math.round(Number(source.amount)*100)/100;
 const entry={advance_id:old.id,amount,reference,approved_at:now,approved_by:u.email,company:old.company,project_id:source.project_id||employeeData.project_id||''};
 const updatedEmployee={...employeeData,advance_disbursement_ledger:[...existingLedger,entry],advance_total_received:Math.round((Number(employeeData.advance_total_received||0)+amount)*100)/100,last_advance_receipt_reference:reference,last_advance_receipt_at:now};
 const retroMonth=await validateAdvanceRetroMonth(db,String(source.payroll_deduction_employee_id||source.employee_id||''),String(source.first_month||''),saudiDate().slice(0,7));
 const data={...source,retro_payroll_month:retroMonth?source.first_month:null,payment_reference:reference,paid_at:now,paid_by:u.email,final_approved_at:now,final_approved_by:u.email,...(u.role==='admin'?{gm_approved_at:now,gm_approved_by:u.email}:{finance_approved_at:now,finance_approved_by:u.email}),advance_receipt_no:reference,advance_receipt_date:saudiDate(),advance_receipt_amount:amount,approval_accounting_type:u.role==='admin'?'general_manager_direct':'authorized_finance_direct',advance_recorded_in_employee_ledger:true};
 const paidLoans=(await db.prepare("SELECT * FROM records WHERE module='advances' AND status='paid'").all()).results.map(parse).filter((r:any)=>!r.data?._deleted);
 const repayments=(await db.prepare("SELECT * FROM records WHERE module='repayments'").all()).results.map(parse).filter((r:any)=>!r.data?._deleted);
 const sums=new Map();
 for(const payment of repayments)sums.set(payment.data.advance_id,(sums.get(payment.data.advance_id)||0)+advanceCents(payment.data.amount));
 const context={loans:[...paidLoans,{...old,status:'paid',data}],sums};
 const calculateScheduled=await scheduledDeductionContext(db);
 const batches=(await db.prepare("SELECT id,status FROM records WHERE module='payroll_batches'").all()).results;
 const drafts=new Set(batches.filter((b:any)=>['draft','manager_review'].includes(b.status)).map((b:any)=>b.id));
 const payrollRows=(await db.prepare("SELECT * FROM records WHERE module='payroll'").all()).results;
 const synced:any[]=[];
 const statements=[
  db.prepare("UPDATE records SET data=?,status='paid',revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status IN ('approved','finance_approved')")
    .bind(JSON.stringify(data),now,mutation,old.id,old.revision),
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND company=? AND revision=?")
    .bind(JSON.stringify(updatedEmployee),now,mutation,employee.id,employee.company,employee.revision)
 ];
 for(const row of payrollRows){
  const current=JSON.parse(row.data||'{}');
  if(current.employee_id!==data.employee_id||current.excluded||!drafts.has(current.batch_id))continue;
  const month=String(current.month||'');
  const gross=Number(current.salary||0)+Number(current.bonus||0)+Number(current.extra_allowance||0)+Number(current.overtime||0);
  const beforeLoan=Math.max(0,Math.round((gross-Number(current.absence_deduction||0)-Number(current.deductions||0))*100));
  const allocations=calculatePayrollAdvances(context,data.payroll_deduction_employee_id||data.employee_id,month,beforeLoan,current.unscheduled_advance_deduction);
  const discount=allocations.reduce((sum:number,a:any)=>sum+advanceCents(a.amount),0);
  const previousDiscount=advanceCents(current.advance_deduction);
  if(discount===previousDiscount&&JSON.stringify(allocations)===JSON.stringify(current.advance_allocations||[]))continue;
  const beforeScheduled=(beforeLoan-discount)/100;
  const bank=bankAfterAdvance(Number(employeeData.bank_amount??current.bank_amount??0),beforeScheduled,discount/100);
  const scheduled=calculateScheduled(data.payroll_deduction_employee_id||data.employee_id,month,beforeScheduled,bank);
  const net=(beforeLoan-discount-advanceCents(scheduled.scheduled_deduction))/100;
  const updated={...current,...scheduled,advance_deduction:discount/100,advance_allocations:allocations,net,
    bank_amount:bank,cash_amount:Math.round(Math.max(0,net-bank)*100)/100,split_confirmed:false,
    manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,
    reviewed_by:null,reviewed_at:null,needs_review:true,
    review_reason:[current.review_reason,'تحديث تلقائي لقسط السلفة بعد توثيق صرفها؛ تجب مراجعة توزيع الراتب'].filter(Boolean).join('؛ '),
    advance_schedule_synced_at:now};
  statements.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=?")
  .bind(JSON.stringify(updated),now,mutation,row.id,row.revision));
  synced.push({row_id:row.id,month,discount:discount/100});
 }
 statements.push(db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)')
 .bind(crypto.randomUUID(),u.email,old.id,'record_disbursement',now,JSON.stringify({reference,payroll_synced:synced,employee_id:employee.id,amount,approved_by:u.email,approver_role:u.role}),old.id,mutation));
 const result=await db.batch(statements);
 if(result.slice(0,-1).some((v:any)=>!v.meta?.changes))throw Error('تغير سجل السلفة أو مسير الرواتب أثناء الحفظ؛ حدّث الصفحة ثم أعد المحاولة');
 const existingPayrollMonths=payrollRows.filter((row:any)=>{const d=JSON.parse(row.data||'{}');return String(d.employee_id)===String(data.employee_id)&&!d.excluded;}).map((row:any)=>{const d=JSON.parse(row.data||'{}');return {month:String(d.month||''),batch_id:d.batch_id,status:batches.find((b:any)=>b.id===d.batch_id)?.status||'unknown'};});
 const nextMonth=String(data.first_month||saudiDate().slice(0,7));
 return json({ok:true,status:'paid',employee_id:employee.id,receipt_no:reference,payroll_synced:synced.length,first_deduction_month:nextMonth,open_payroll_updated:synced,existing_payroll_months:existingPayrollMonths.filter((x:any)=>x.month>=nextMonth).slice(0,12),note:synced.length?'تم تحديث المسير المفتوح ويحتاج مراجعة جديدة قبل الصرف':'تم قيد السلفة؛ سيُحسب القسط عند توليد المسير القادم أو مزامنة مسير مفتوح. المسيرات المعتمدة لا تُعدل تلقائياً'});
}

if(body.action==='leave_dues_workflow'){
 if(mod!=='leave_dues'||!old)throw Error('بيان مستحقات الإجازة غير موجود');
 const decision=String(body.decision||'');
 const state=old.status;
 const details=JSON.parse(old.data||'{}');
 const canSubmit=permittedWrite(u,'leave_dues')&&permission(u,'leave_dues','edit');
 const isDirector=u.role==='projects_director'||u.role==='admin';
 const isFinance=isRequestFinanceActor(u)&&permission(u,'leave_dues','approve');
 const isAssignedFinance=isFinance&&String(u.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email;
 let next='';
 if(decision==='submit'&&state==='draft'&&canSubmit)next='projects_director';
 else if(decision==='approve'&&state==='projects_director'&&isDirector&&permission(u,'leave_dues','approve'))next='finance';
 else if(decision==='return'&&state==='projects_director'&&isDirector&&permission(u,'leave_dues','approve'))next='draft';
 else if(decision==='reject'&&state==='projects_director'&&isDirector&&permission(u,'leave_dues','approve'))next='rejected';
 else if(decision==='finance_approve'&&['finance','approved'].includes(state)&&isAssignedFinance)next='finance_approved';
 else if(decision==='pay'&&state==='finance_approved'&&isFinance&&details.dues_approval?.finance_at&&details.dues_approval?.finance_by===requestApprovalOwners.finance.email)next='paid';
 else throw Error('لا تملك صلاحية القرار أو أن البيان ليس في مرحلة الاعتماد المناسبة');
 const reason=String(body.note||'').trim().slice(0,1000);
 if(['return','reject'].includes(decision)&&!reason)throw Error('أدخل سبب الإعادة أو الرفض');
 const reference=String(body.reference||'').trim();
 const method=String(body.method||'bank');
 if(decision==='pay'&&(reference.length<3||reference.length>200||!['bank','cash'].includes(method)))throw Error('أدخل مرجع الصرف وطريقته قبل اعتماد الصرف');
 if(!details.leave_id)throw Error('بيان المستحقات غير مرتبط بطلب إجازة');
 const leave=await db.prepare("SELECT status,company,data FROM records WHERE module='leave' AND id=?").bind(String(details.leave_id)).first<any>();
 if(!leave||leave.company!==old.company||leave.status!=='approved')throw Error('يجب أن يرتبط المستحق بطلب إجازة معتمد من نفس الشركة');
 if(details.awaiting_leave_approval)throw Error('راجع مسودة المستحقات واحفظها بعد اعتماد الإجازة قبل إرسالها');
 if(!Number.isFinite(Number(details.net))||Number(details.net)<0)throw Error('صافي المستحقات غير صالح');
 const tracking=details.dues_approval&&typeof details.dues_approval==='object'?details.dues_approval:{};
 if(decision==='submit')details.dues_approval={...tracking,submitted_by:u.email,submitted_at:now};
 if(decision==='finance_approve')details.dues_approval={...tracking,finance_at:now,finance_by:requestApprovalOwners.finance.email,finance_name:requestApprovalOwners.finance.name};
 if(decision==='approve')details.dues_approval={...tracking,director_by:u.email,director_at:now,director_name:magdiProjectManagerName};
 if(decision==='return'||decision==='reject')details.dues_approval={...tracking,decision_by:u.email,decision_at:now,decision_reason:reason,...(decision==='return'?{director_by:null,director_at:null}:{})};
 if(decision==='pay'){details.payment_reference=reference;details.payment_method=method;details.paid_at=now;details.paid_by=u.email;}
 // Atomically record approved payouts in the employee's monetary ledger, not the leave-days balance.
 const employeeId=String(JSON.parse(leave.data||'{}').employee_id||'');
 let employeeLedgerStatement:any=null;
 if(decision==='pay'){
  if(!employeeId)throw Error('طلب الإجازة غير مرتبط بموظف؛ لا يمكن توثيق الصرف');
  const employeeRecord=await db.prepare("SELECT id,data,revision FROM records WHERE id=? AND module='employees' AND company=?").bind(employeeId,old.company).first<any>();
  if(!employeeRecord)throw Error('سجل الموظف المستفيد غير موجود في الشركة');
  const employeeData=JSON.parse(employeeRecord.data||'{}');
  const paidAmount=Math.round(Number(details.net)*100)/100;
  const ledger=Array.isArray(employeeData.leave_payment_ledger)?employeeData.leave_payment_ledger:[];
  if(ledger.some((entry:any)=>String(entry.dues_id)===String(old.id)))throw Error('تم تسجيل صرف هذه المستحقات سابقًا في رصيد الموظف');
  const ledgerEntry={dues_id:old.id,leave_id:details.leave_id,amount:paidAmount,reference,method,at:now,by:u.email};
  const updatedEmployee={...employeeData,leave_payment_ledger:[...ledger,ledgerEntry],leave_dues_paid_total:Math.round((Number(employeeData.leave_dues_paid_total||0)+paidAmount)*100)/100,last_leave_payment_amount:paidAmount,last_leave_payment_at:now,last_leave_payment_reference:reference};
  employeeLedgerStatement=db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND company=? AND revision=?")
    .bind(JSON.stringify(updatedEmployee),now,mutation,employeeId,old.company,employeeRecord.revision);
 }
 const result=await db.batch([
  db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=?").bind(next,JSON.stringify(details),now,mutation,old.id,old.revision,state),
  ...(employeeLedgerStatement?[employeeLedgerStatement]:[]),
  db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'leave_dues_'+decision,now,JSON.stringify({from:state,to:next,reason,reference:decision==='pay'?reference:undefined,amount:details.net}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes||(employeeLedgerStatement&&!result[1]?.meta?.changes))throw Error('لم يكتمل حفظ مستحقات الإجازة ورصيد الموظف؛ أعد تحديث السجلات وتحقق من مرجع الصرف');
 return json({ok:true,status:next,employee_id:decision==='pay'?employeeId:undefined,employee_ledger_updated:decision==='pay'});
}
if(body.action==='return_rejected_leave_to_manager'){
 if(mod!=='leave'||!old)throw Error('403');
 const details=JSON.parse(old.data||'{}');
 if(!canReopenRejectedLeave(u,{...old,data:details}))throw Error('لا يمكن إرجاع الطلب المرفوض في حالته الحالية');
 const reason=String(body.note||'').trim();if(!reason||reason.length>2000)throw Error('أدخل سبب الإرجاع (حتى 2000 حرف)');
 const directory=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
 const employee=directory.find(r=>r.module==='employees'&&r.id===details.employee_id);
 if(!employee||employee.data?._deleted||employee.data?._archived||canonicalCompany(employee.company)!==canonicalCompany(old.company))throw Error('راجع ربط الموظف بالطلب');
 const assignment=employeeManagerAssignment(employee,directory);
 if(!assignment.email)throw Error('يجب تخصيص مدير مباشر نشط أولًا');
 const manager=await db.prepare('SELECT email,role,is_active,companies,projects,username,employee_id FROM members WHERE lower(email)=?').bind(assignment.email).first<any>();
 if(!manager||manager.is_active===false||!isAuthorizedProjectManagerAccount(manager)||!managerRegisterIncludes(manager,employee,assignment))throw Error('المدير المباشر لا يملك حسابًا فعالًا ضمن تخصيص الموظف');
 const returned=reopenRejectedLeave({...old,data:details},u,reason,now,{email:assignment.email,name:assignment.directName||manager.username});
 const result=await db.batch([
  db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='leave' AND status='rejected' AND revision=? AND NOT EXISTS(SELECT 1 FROM records child WHERE child.module IN ('leave_dues','returns') AND child.data::jsonb->>'leave_id'=? AND COALESCE(child.data::jsonb->>'_deleted','false')<>'true')").bind(returned.status,JSON.stringify(returned.data),now,mutation,old.id,old.revision,old.id),
  db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'return_rejected_leave_to_manager',now,JSON.stringify({return_review:returned.review,previous_tracking:details.approval_tracking||{}}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('لا يمكن الإرجاع لوجود مستحقات أو مباشرة مرتبطة أو لتغير الطلب');
 return json({ok:true,status:returned.status});
}
if(body.action==='reject_leave_request'){
 if(mod!=='leave'||!old)throw Error('403');
 const details=JSON.parse(old.data||'{}');
 if(!leaveAdministrativeActions(u,{...old,data:details}).reject)throw Error('لا يمكن رفض هذا الطلب في حالته الحالية أو خارج صلاحياتك');
 const reason=String(body.note||'').trim();
 if(!reason||reason.length>2000)throw Error('أدخل سبب الرفض (حتى 2000 حرف)');
 const returned=requestReturnToPrevious(old.status,details,u,reason,now);
  const updated=returned.data;
 const result=await db.batch([
  db.prepare(`UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='leave' AND status=? AND revision=?
   AND NOT EXISTS(SELECT 1 FROM records child WHERE child.module IN ('leave_dues','returns') AND child.data::jsonb->>'leave_id'=? AND COALESCE(child.data::jsonb->>'_deleted','false')<>'true')`).bind(returned.status,JSON.stringify(updated),now,mutation,old.id,old.status,old.revision,old.id),
  db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'transition',now,JSON.stringify({from:old.status,to:returned.status,note:reason,administrative_rejection:true,return_review:returned.review,previous_tracking:returned.previous_tracking}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('تعذر الرفض لوجود مستحقات أو مباشرة مرتبطة أو لتغير الطلب؛ حدّث السجل وراجع الارتباطات');
 return json({ok:true});
}
if(body.action==='delete_leave_request'){
 if(mod!=='leave'||!old||!['admin','hr'].includes(u.role)||!permittedWrite(u,mod)||!permission(u,mod,'delete'))throw Error('403');
 const details=JSON.parse(old.data||'{}');
 if(old.status==='paid'||details.paid_at||details.payment_reference||details.actual_return||details.return_record_id)throw Error('الإجازة مرتبطة بصرف أو مباشرة مسجلة');
 if(!leaveAdministrativeActions(u,{...old,data:details}).remove)throw Error('الحذف غير متاح في حالة هذا الطلب أو خارج صلاحياتك');
 const updated={...details,_deleted:true,_deleted_at:now,_deleted_by:u.email,_previous_status:old.status};
 const sql=`UPDATE records SET status='cancelled',data=?,revision=revision+1,updated_at=?,mutation=?
 WHERE id=? AND module='leave' AND revision=? AND status=?
 AND NOT EXISTS (SELECT 1 FROM records child WHERE child.module IN ('leave_dues','returns')
 AND child.data::jsonb->>'leave_id'=? AND COALESCE(child.data::jsonb->>'_deleted','false')<>'true')`;
 const result=await db.batch([
  db.prepare(sql).bind(JSON.stringify(updated),now,mutation,old.id,old.revision,old.status,old.id),
  db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'leave_request_deleted',now,JSON.stringify({company:old.company,previous_status:old.status}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('تعذر الحذف لوجود بيان مستحقات أو محضر مباشرة مرتبط، أو لتغير الطلب. حدّث السجل.');
 return json({ok:true,deleted:true});
}
if(body.action==='amend_approved_leave'){
 if(mod!=='leave'||!old||u.role!=='admin'||!permittedWrite(u,mod)||!permission(u,mod,'edit'))throw Error('403');
 const reason=String(body.reason||'').trim();
 if(!reason||reason.length>1000)throw Error('أدخل سبب التعديل الموثق في حدود 1000 حرف');
 return await db.transaction(async()=>{
  const fresh=await db.prepare("SELECT * FROM records WHERE id=? AND module='leave' AND status='approved' AND revision=?").bind(old.id,old.revision).first();
  if(!fresh)throw Error('تغير الطلب أو لم يعد معتمدًا؛ حدّث السجل');
  const previous=JSON.parse(fresh.data||'{}');
  if(previous._deleted||previous._archived)throw Error('الطلب غير متاح للتعديل');
  const raw=body.changes||{};
  // No reassignment, status, financial ledger, approvals or return fields from the client.
  const materialFields=['leave_type','leave_payment','start','end','holiday_policy','holiday_dates','ticket','ticket_due_date','last_work_day'];
  const administrativeFields=['contact_phone','replacement','request_date','last_return','conduct','other_reason','notes'];
  const patch:any={};
  for(const key of [...materialFields,...administrativeFields]){
   if(!Object.hasOwn(raw,key))continue;
   if(typeof raw[key]!=='string'||raw[key].length>4000)throw Error('بيانات التعديل غير صالحة');
   patch[key]=raw[key].trim();
  }
  const material=materialFields.some(k=>Object.hasOwn(patch,k)&&String(previous[k]??'')!==patch[k]);
  let next={...previous,...patch};
  for(const k of ['request_date','last_return','last_work_day'])if(next[k]&&(!/^\d{4}-\d{2}-\d{2}$/.test(next[k])||!Number.isFinite(Date.parse(next[k]))||new Date(next[k]).toISOString().slice(0,10)!==next[k]))throw Error('أدخل تاريخًا صحيحًا');
  const dues=(await db.prepare("SELECT * FROM records WHERE module='leave_dues' AND data::jsonb->>'leave_id'=?").bind(fresh.id).all()).results.map(parse).filter(r=>!r.data._deleted&&!r.data._archived);
  const employeeRecord=await db.prepare("SELECT * FROM records WHERE module='employees' AND id=? AND company=?").bind(previous.employee_id,fresh.company).first();
  if(!employeeRecord)throw Error('سجل الموظف غير موجود');
  const employee=JSON.parse(employeeRecord.data||'{}');
  const paidDues=dues.some(r=>r.status==='paid'||r.data.paid_at||r.data.payment_reference)||Boolean((Array.isArray(employee.leave_payment_ledger)?employee.leave_payment_ledger:[]).some(x=>x.leave_id===fresh.id));
  const commands=[];
  let duesReset=0,payrollReview=0,payrollRecalculated=0;
  if(material){
   if(paidDues)throw Error('تم صرف مستحقات الإجازة؛ يسمح بتعديل الملاحظات والبيانات الإدارية فقط. التصحيح المالي يتطلب تسوية مستقلة');
   const datesChanged=String(next.start||'')!==String(previous.start||'')||String(next.end||'')!==String(previous.end||'');
   const linkedReturn=previous.return_record_id||previous.actual_return||await db.prepare("SELECT id FROM records WHERE module='returns' AND data::jsonb->>'leave_id'=? AND COALESCE(data::jsonb->>'_deleted','false')<>'true' LIMIT 1").bind(fresh.id).first();
   // Reclassify the same leave period without changing the recorded actual return.
   // A change to the approved dates, however, requires the return to be corrected explicitly.
   if(linkedReturn&&datesChanged)throw Error('توجد مباشرة مسجلة؛ لا يمكن تغيير تاريخ بداية أو نهاية الإجازة قبل تصحيح المباشرة. يمكن تعديل نوع الإجازة مع إبقاء التاريخين.');

   next.holiday_policy=next.holiday_policy||'include';
   if(next.leave_type==='annual'&&!['paid','unpaid'].includes(next.leave_payment))throw Error('اختر إجازة سنوية مدفوعة أو غير مدفوعة');
   const charged=leaveChargedDays(next.start,next.end,next.holiday_dates||'',next.holiday_policy);
   if(charged===null||charged<1)throw Error('راجع فترة الإجازة والعطلات');
   const normalized=normalize('leave',{company:fresh.company,data:{...next,days:charged}});
   next={...previous,...Object.fromEntries([...materialFields,...administrativeFields,'days','unpaid_days','paid_days','balance_deducted','expected_return'].map(k=>[k,normalized[k]]))};
   if(next.last_work_day&&next.last_work_day>=next.start&&(datesChanged||Object.hasOwn(patch,'last_work_day')))throw Error('آخر يوم عمل يجب أن يسبق بداية الإجازة؛ صحح التاريخ ثم احفظ');
   if(next.leave_type==='annual'&&next.leave_payment==='paid'){
    const entitlement=leaveEntitlement(employee);
    const used=await usedAnnualLeave(db,previous.employee_id,fresh.company,employee.leave_restart_date||'',fresh.id);
    if(entitlement===null||leaveBalanceCharge(next,employee.leave_restart_date||'')>Math.max(0,Math.floor(entitlement-used+1e-8)))throw Error('رصيد الإجازة غير كافٍ بعد استبعاد المدة القديمة');
    delete next.annual_balance_pending;
   }
   if(next.leave_type==='umrah')await assertUmrahAvailable(db,previous.employee_id,next.start,fresh.id);
   if(next.leave_type==='sick'){
    const files=await db.prepare("SELECT count(*) n FROM files WHERE record_id=?").bind(fresh.id).first();
    if(!Number(files?.n)||body.medical_verified!==true)throw Error('يجب إرفاق المستند الطبي وتأكيد مراجعته');
   }
   // Reject overlapping active approved leave intervals for the same employee.
   const otherLeaves=(await db.prepare("SELECT id,data FROM records WHERE module='leave' AND status='approved' AND data::jsonb->>'employee_id'=?").bind(previous.employee_id).all()).results;
   if(otherLeaves.some(r=>{const d=JSON.parse(r.data);return r.id!==fresh.id&&!d._deleted&&!d._archived&&d.start<=next.end&&d.end>=next.start}))throw Error('الفترة الجديدة تتداخل مع إجازة معتمدة أخرى');
   const from=[String(previous.start||next.start),String(next.start)].sort()[0].slice(0,7),to=[String(previous.end||next.end),String(next.end)].sort().at(-1).slice(0,7);
   const payroll=(await db.prepare("SELECT p.*,b.status AS batch_status FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id' AND b.module='payroll_batches' WHERE p.module='payroll' AND p.data::jsonb->>'employee_id'=? AND p.data::jsonb->>'month' BETWEEN ? AND ?").bind(previous.employee_id,from,to).all()).results.map(parse).filter(r=>!r.data.excluded&&!r.data._deleted&&!r.data._archived);
   if(payroll.some(r=>r.status==='paid'||r.data.paid_at||individualFinanceReserved(r)||r.data.manager_projects_sent_at||r.data.projects_basket_approved_at||!['draft','manager_review'].includes(r.batch_status)))throw Error('توجد رواتب معتمدة أو مرسلة أو مصروفة للفترة المتأثرة؛ أعد غير المصروف للمراجعة أو وثّق التسوية المالية أولًا');
   const paidDays=next.leave_type==='annual'?Math.max(0,Number(next.days)-Number(next.unpaid_days||0)):next.leave_type==='unpaid'?0:Number(next.days);
   for(const r of dues){
    if(r.status==='rejected')continue;
    const d=r.data,travel=next.ticket==='no'?0:Number(d.travel_amount||0);
    const net=Math.round((Number(d.salary_basis||0)/30*paidDays+travel+Number(d.other_amount||0)-Number(d.deductions||0))*100)/100;
    if(!Number.isFinite(net)||net<0)throw Error('راجع خصومات مستحقات الإجازة قبل تعديل المدة');
    const revised={...d,days:paidDays,travel_amount:travel,net,awaiting_leave_approval:false,dues_approval:{},leave_amended_at:now,leave_amended_by:u.email};
    commands.push(db.prepare("UPDATE records SET status='draft',data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=?").bind(JSON.stringify(revised),now,mutation,r.id,r.revision,r.status));
    commands.push(db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,r.id,'leave_dues_recalculated_after_amendment',now,JSON.stringify({leave_id:fresh.id,old_days:d.days,new_days:paidDays,old_net:d.net,new_net:net,previous_status:r.status,previous_approval:d.dues_approval||null,reason}),r.id,mutation));
    duesReset++;
   }
   const attendance=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND json_extract(data,'$.employee_id')=?) OR (module='employees' AND id=?)").bind(previous.employee_id,previous.employee_id).all()).results.map(parse);
   const corrected=attendance.map(r=>r.id===fresh.id?{...r,data:next}:r);
   for(const r of payroll){
    const d=r.data;
    const beforeAttendance=payrollAttendanceFromRecords(attendance,previous.employee_id,d.month);
    const afterAttendance=payrollAttendanceFromRecords(corrected,previous.employee_id,d.month);
    const recorded=Number(d.return_absence_days??(d.return_to_work_at?d.absence_days:0));
    const absence=Number(d.absence_days||0),wage=Number(d.salary||0),oldDeduction=Number(d.absence_deduction||0),delta=afterAttendance.absence_days-beforeAttendance.absence_days;
    let payrollPatch:any={},adjusted=false;
    // Only change a deduction when the old automatically recorded days and wage formula agree exactly.
    // Keep other manual days, loans, scheduled deductions and the historical project intact.
    // Allocation-heavy payrolls must be explicitly synchronized before final approval.
    const hasFinancialAllocations=Number(d.advance_deduction||0)!==0||Number(d.scheduled_deduction||0)!==0||(d.advance_allocations||[]).length>0||(d.scheduled_deduction_allocations||[]).length>0;
    if(delta!==0&&Number.isFinite(recorded)&&recorded===beforeAttendance.absence_days&&absence>=recorded&&Number.isFinite(wage)&&wage>=0&&Math.round(oldDeduction*100)===Math.round(salaryAbsenceDeduction(wage,absence,d.month)*100)&&!hasFinancialAllocations){
     const newDays=Math.min(payrollMonthDays(d.month),Math.max(0,absence+delta));
     const deduction=salaryAbsenceDeduction(wage,newDays,d.month),net=Math.round((Number(d.net)+oldDeduction-deduction)*100)/100;
     const bank=Math.min(net,Math.max(0,Number(d.bank_amount||0)));
     if(Number.isFinite(net)&&net>=0&&Number.isFinite(bank)){
      payrollPatch={absence_days:newDays,absence_deduction:deduction,return_absence_days:afterAttendance.absence_days,return_payable_days:payrollMonthDays(d.month)-newDays,return_parts:afterAttendance.return_parts,return_unpaid_leave_days:afterAttendance.return_parts.reduce((n,x)=>n+Number(x.unpaid_leave_days||0),0),return_late_days:afterAttendance.return_parts.reduce((n,x)=>n+Number(x.late_days||0),0),net,bank_amount:bank,cash_amount:Math.round((net-bank)*100)/100,method:bank===0&&net>0?'cash':bank<net?'mixed':'bank'};
      adjusted=true;payrollRecalculated++;
     }
    }
    const oldReason=adjusted?String(d.review_reason||'').split('؛').map(x=>x.trim()).filter(x=>x&&!['الكاش غير كافٍ أو الصافي سالب','يجب تصحيح توزيع الصرف قبل الاعتماد'].includes(x)).join('؛ '):d.review_reason;
    const revised={...d,...payrollPatch,split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_at:null,reviewed_by:null,needs_review:true,review_reason:[oldReason,adjusted?'تصحيح خصم الإجازة المعتمدة؛ يلزم إعادة المراجعة':'تغير طلب إجازة معتمد؛ يلزم مزامنة الغياب وإعادة المراجعة'].filter(Boolean).join('؛ '),leave_amendment_review_at:now};
    commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?").bind(JSON.stringify(revised),now,mutation,r.id,r.revision));
    commands.push(db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,r.id,'payroll_review_after_leave_amendment',now,JSON.stringify({leave_id:fresh.id,month:d.month,amounts_preserved:!adjusted,previous_absence:absence,current_absence:revised.absence_days,previous_deduction:oldDeduction,current_deduction:revised.absence_deduction,previous_net:d.net,current_net:revised.net}),r.id,mutation));
    payrollReview++;
   }
  }
  const changed=Object.keys(next).filter(k=>JSON.stringify(next[k])!==JSON.stringify(previous[k]));
  if(!changed.length)return json({ok:true,unchanged:true,dues_reset:0,payroll_review:0});
  const before=Object.fromEntries(changed.map(k=>[k,previous[k]??null])),after=Object.fromEntries(changed.map(k=>[k,next[k]??null]));
  next._last_approved_amendment={at:now,by:u.email,reason,fields:changed};
  const result=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='leave' AND revision=? AND status='approved'").bind(JSON.stringify(next),now,mutation,fresh.id,fresh.revision),
   db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,fresh.id,'approved_leave_amended',now,JSON.stringify({reason,before,after,dues_reset:duesReset,payroll_review:payrollReview,payroll_recalculated:payrollRecalculated,paid_amounts_preserved:true}),fresh.id,mutation),...commands]);
  if(result.some(r=>r.meta?.changes!==1))throw Error('تغيرت السجلات المرتبطة؛ أعد فتح الطلب قبل الحفظ');
  return json({ok:true,dues_reset:duesReset,payroll_review:payrollReview,payroll_recalculated:payrollRecalculated});
 });
}
if(body.action==='amend_suspension'){
 const grants=typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{};
 if(mod!=='work_suspensions'||!old||!permittedWrite(u,mod)||(u.role!=='admin'&&grants['approved_suspension:edit']!==true))throw Error('403');
 const previous=JSON.parse(old.data||'{}');
 if(old.status!=='approved'||previous._deleted||previous._archived)throw Error('التعديل متاح لقرار إيقاف ساري فقط');
 const changes:any={};
 for(const field of ['date','last_work_day','start_date','notes','salary_instruction']){
  if(typeof body[field]!=='string')throw Error('بيانات القرار غير مكتملة');
  changes[field]=body[field].trim();
 }
 for(const day of [changes.date,changes.last_work_day,changes.start_date]){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)throw Error('أدخل تاريخًا صحيحًا');
 }
 if(changes.last_work_day>=changes.start_date)throw Error('تاريخ آخر يوم عمل يجب أن يسبق بداية الإيقاف');
 if(!changes.notes||changes.notes.length>5000||changes.salary_instruction.length>5000)throw Error('أكمل نص الخطاب في حدود ٥٠٠٠ حرف لكل حقل');
 if(body.salary_treatment!==undefined&&body.salary_treatment!==(previous.salary_treatment||'')){
  if(u.role!=='admin'||!['paid','unpaid','through_last_work_day'].includes(body.salary_treatment))throw Error('تحديد معاملة الراتب للقرار المعتمد من صلاحية المدير العام');
  changes.salary_treatment=body.salary_treatment;
 }
 const before=Object.fromEntries(Object.keys(changes).map(k=>[k,previous[k]||'']));
 if(Object.keys(changes).every(k=>changes[k]===before[k]))return json({ok:true});
 const result=await db.batch([
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='work_suspensions' AND status='approved' AND revision=?").bind(JSON.stringify({...previous,...changes,salary_review_required:true}),now,mutation,old.id,old.revision),
  db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'amend_suspension',now,JSON.stringify({before,after:changes}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('تغير القرار؛ حدّث الصفحة قبل إعادة التعديل');
 const payroll_synced=await syncSuspensionPayroll(previous.employee_id,now,u.email,mutation);
 return json({ok:true,payroll_synced});
}
if(body.action==='delete_suspension_request'){
 if(mod!=='work_suspensions'||!old||!permittedWrite(u,mod)||!permission(u,mod,'delete'))throw Error('403');
 if(!['draft','rejected'].includes(old.status))throw Error('لا يمكن حذف قرار إيقاف معتمد أو مرفوع يؤثر في تاريخ الرواتب');
 const details={...JSON.parse(old.data),_deleted:true,_deleted_at:now,_deleted_by:u.email};
 const result=await db.batch([
  db.prepare('UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module=? AND revision=? AND status=?').bind(JSON.stringify(details),now,mutation,old.id,mod,old.revision,old.status),
  db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'suspension_request_deleted',now,JSON.stringify({status:old.status,company:old.company}),old.id,mutation)
 ]);
 if(!result[0]?.meta?.changes)throw Error('تغير الطلب؛ حدّث الصفحة قبل الحذف');
 return json({ok:true,deleted:true});
}
if(body.action==='transition'&&mod==='terminations'){
 if(!old||!['admin','hr'].includes(u.role)||u.is_active===false||!permittedRead(u,mod)||!permission(u,mod,'approve'))throw Error('403');
 if(!['draft','returned','project_manager','projects_director','hr','finance'].includes(old.status)||String(body.decision||'approve')!=='approve')throw Error('الإجراء غير متاح في الحالة الحالية');
 const details=JSON.parse(old.data||'{}');
 if(details._deleted||details._archived||!details.employee_id||!String(details.notes||'').trim())throw Error('راجع الموظف وسبب إنهاء الخدمة');
 const date=String(details.date||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('حدد تاريخ إنهاء الخدمة الصحيح');
 return await db.transaction(async()=>{
 const employee=await db.prepare("SELECT * FROM records WHERE id=? AND module='employees'").bind(String(details.employee_id)).first();
 if(!employee||!visible(u,parse(employee),[])||canonicalCompany(employee.company)!==canonicalCompany(old.company))throw Error('سجل الموظف غير موجود أو خارج نطاق الصلاحيات');
 const ed=JSON.parse(employee.data||'{}');
 if(ed._deleted||ed._archived||ed.hire_date&&date<ed.hire_date)throw Error('راجع حالة الموظف وتاريخ التعيين');
 if(details.resignation_id){const resignation=await db.prepare("SELECT data FROM records WHERE module='resignations' AND (id=? OR code=?) AND status='approved'").bind(details.resignation_id,details.resignation_id).first();if(!resignation||JSON.parse(resignation.data).employee_id!==details.employee_id)throw Error('مرجع الاستقالة غير معتمد لهذا الموظف');}
 const updated={...details,termination_approved_at:now,termination_approved_by:u.email,termination_approved_role:u.role};
 const result=await db.batch([db.prepare("UPDATE records SET status='approved',data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='terminations' AND revision=? AND status=?").bind(JSON.stringify(updated),now,mutation,old.id,old.revision,old.status),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'termination_approved',now,JSON.stringify({from:old.status,to:'approved',date,role:u.role}),old.id,mutation)]);
 if(!result[0]?.meta?.changes||!result[1]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 return json({ok:true,status:'approved'});
 });
}
if(body.action==='transition'&&mod==='warnings'){
 if(!old||u.is_active===false||!permittedRead(u,mod))throw Error('403');
 const decision=String(body.decision||'approve'),note=String(body.note||'').trim();
 if(decision==='approve'){if(!['admin','hr','project_manager','projects_director','administrative_manager'].includes(u.role)||!permission(u,mod,'approve'))throw Error('403');}
 else if(decision==='cancel'){if(u.role!=='admin'||!note)throw Error('إلغاء الإنذار متاح للمدير العام مع تسجيل السبب');}
 else throw Error('قرار غير صالح');
 if(!['draft','returned','project_manager','projects_director','hr','finance'].includes(old.status))throw Error('الطلب غير معلق');
 const details=JSON.parse(old.data||'{}');
 if(details._deleted||details._archived)throw Error('الطلب غير متاح');
 const next=decision==='approve'?'approved':'cancelled';
 const updated={...details,...(decision==='approve'?{warning_approved_at:now,warning_approved_by:u.email,warning_approved_role:u.role}:{cancelled_at:now,cancelled_by:u.email,cancel_reason:note})};
 return await db.transaction(async()=>{
 const result=await db.batch([db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='warnings' AND revision=? AND status=?").bind(next,JSON.stringify(updated),now,mutation,old.id,old.revision,old.status),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'warning_'+decision,now,JSON.stringify({from:old.status,to:next,note}),old.id,mutation)]);
 if(!result[0]?.meta?.changes||!result[1]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 return json({ok:true,status:next});
 });
}
if(body.action==='transition'&&mod==='appointments'){
 if(!old||!['admin','hr'].includes(u.role)||u.is_active===false||!permittedRead(u,mod)||!permission(u,mod,'approve'))throw Error('403');
 if(!['draft','returned','project_manager','projects_director','hr','finance'].includes(old.status)||String(body.decision||'approve')!=='approve')throw Error('الإجراء غير متاح في الحالة الحالية');
 const details=JSON.parse(old.data||'{}');
 if(details._deleted||details._archived||!details.employee_id)throw Error('راجع بيانات الموظف المرتبط بالنموذج');
 const validDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(!validDay(details.date)||!validDay(details.actual_start))throw Error('حدد تاريخ النموذج وتاريخ المباشرة قبل الاعتماد');
 const employee=await db.prepare("SELECT * FROM records WHERE id=? AND module='employees'").bind(String(details.employee_id)).first();
 if(!employee||!visible(u,parse(employee),[]))throw Error('سجل الموظف غير موجود أو خارج نطاق الصلاحيات');
 const employeeData=JSON.parse(employee.data||'{}');
 if(employeeData._deleted||employeeData._archived)throw Error('الموظف محذوف أو مؤرشف');
 const updated={...details,appointment_approved_at:now,appointment_approved_by:u.email,appointment_approved_role:u.role};
 return await db.transaction(async()=>{
 const result=await db.batch([db.prepare("UPDATE records SET status='approved',data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='appointments' AND revision=? AND status=?").bind(JSON.stringify(updated),now,mutation,old.id,old.revision,old.status),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'appointment_approved',now,JSON.stringify({from:old.status,to:'approved',role:u.role}),old.id,mutation)]);
 if(!result[0]?.meta?.changes||!result[1]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 return json({ok:true,status:'approved'});
 });
}
if(body.action==='transition'&&mod==='work_suspensions'){
 if(!old||!permittedRead(u,mod)||!permission(u,mod,'approve')||!['admin','projects_director'].includes(u.role))throw Error('اعتماد الإيقاف ورفعه من صلاحيات إدارة المشاريع');
 const decision=String(body.decision||'approve'),note=String(body.note||'').trim();
 if(!(old.status==='draft'&&['approve','reject'].includes(decision)||old.status==='approved'&&decision==='return'))throw Error('الإجراء غير متاح في الحالة الحالية');
 if(decision!=='approve'&&!note)throw Error('السبب مطلوب');
 const details=JSON.parse(old.data||'{}');
 if(details._deleted||details._archived)throw Error('القرار غير متاح');
 const next=decision==='approve'?'approved':decision==='reject'?'rejected':'completed';
 if(decision==='approve'&&details.salary_treatment!=='through_last_work_day')throw Error('اعتمد استحقاق الأجر حتى آخر يوم عمل وحدد تاريخه قبل اعتماد الإيقاف');
 if(decision==='approve'&&details.salary_treatment==='through_last_work_day'){
  const last=String(details.last_work_day||''),start=String(details.start_date||'');
  const validDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
  if(!validDay(last)||!validDay(start)||last>=start)throw Error('أدخل تاريخ آخر يوم عمل قبل بداية الإيقاف');
 }
 const resumeDate=decision==='return'?String(body.resume_date||''):'';
 if(decision==='return'&&(!/^\d{4}-\d{2}-\d{2}$/.test(resumeDate)||!Number.isFinite(Date.parse(resumeDate))||new Date(resumeDate).toISOString().slice(0,10)!==resumeDate||resumeDate<details.start_date||resumeDate>saudiDate()))throw Error('حدد تاريخ المباشرة الفعلي الصحيح');
 const updated={...details,...(decision==='return'?{resumed_at:now,resume_date:resumeDate,resumed_by:u.email,resume_note:note}:{projects_approval_at:now,projects_approval_by:u.email,projects_approval_note:note}),salary_review_required:true};
 const result=await db.batch([db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=?").bind(next,JSON.stringify(updated),now,mutation,old.id,old.revision,old.status),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'work_suspension_'+decision,now,JSON.stringify({from:old.status,to:next,note}),old.id,mutation)]);
 if(!result[0]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 const payroll_synced=decision==='reject'?0:await syncSuspensionPayroll(details.employee_id,now,u.email,mutation);
 return json({ok:true,status:next,payroll_synced});
}
if(body.action==='transition'&&mod==='scheduled_deductions'){
 if(!old||!permittedRead(u,mod)||!permission(u,mod,'approve')||!(u.role==='admin'||u.role==='projects_director'))throw Error('اعتماد الخصم من صلاحية إدارة المشاريع فقط');
 if(old.status!=='draft')throw Error('تم اتخاذ قرار بشأن هذا الخصم مسبقاً');
 const decision=String(body.decision||'approve'),note=String(body.note||'').trim();
 if(!['approve','reject'].includes(decision)||decision==='reject'&&!note)throw Error('حدد القرار وسبب الرفض');
 const details=JSON.parse(old.data||'{}');
 if(details._archived||details._deleted||!(Number(details.amount)>0)||!Number.isInteger(Number(details.installments))||Number(details.installments)<1||Number(details.installments)>120)throw Error('بيانات الخصم غير صالحة');
 const next=decision==='approve'?'approved':'rejected';
 const updated={...details,projects_approval_by:u.email,projects_approval_at:now,projects_approval_decision:decision,projects_approval_note:note};
 const payrollUpdates=[];
 if(decision==='approve'){
  const calculate=await scheduledDeductionContext(db,[{id:old.id,data:updated}]);
  const payroll=(await db.prepare("SELECT p.* FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id' AND b.module='payroll_batches' AND b.status IN ('draft','manager_review') WHERE p.module='payroll' AND p.data::jsonb->>'employee_id'=?").bind(details.employee_id).all()).results.map(parse);
  for(const row of payroll){
   const d=row.data;
   if(d.excluded||d._deleted)continue;
   const bank=Number(d.bank_amount||0);
   const gross=Number(d.net)+Number(d.scheduled_deduction||0);
   if(!Number.isFinite(gross)||gross<bank)continue;
   const approved=calculate(d.employee_id,d.month,gross,bank);
   if(JSON.stringify(approved.scheduled_deduction_allocations)===JSON.stringify(d.scheduled_deduction_allocations||[]))continue;
   const net=(advanceCents(gross)-advanceCents(approved.scheduled_deduction))/100;
   const data={...d,...approved,net,cash_amount:(advanceCents(net)-advanceCents(bank))/100,
    method:bank===0&&net>0?'cash':bank<net?'mixed':'bank',split_confirmed:false,
    manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null};
   payrollUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND status IN ('draft','manager_review')) AND EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)")
    .bind(JSON.stringify(data),now,mutation,row.id,row.revision,d.batch_id,old.id,mutation));
  }
 }
 const result=await db.batch([db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status='draft'").bind(next,JSON.stringify(updated),now,mutation,old.id,old.revision),db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,'scheduled_deduction_'+decision,now,JSON.stringify({from:old.status,to:next,note,amount:details.amount}),old.id,mutation),...payrollUpdates]);
 if(!result[0]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 return json({ok:true,status:next});
}
if(body.action==='transition'){if(mod==='leave_dues')throw Error('مستحقات الإجازة تعتمد حصريًا من المدير العام قبل المالية');if(['payroll','payroll_batches'].includes(mod))throw Error('اعتماد المسيرات الشهرية يتم حصريًا من نافذة المسير الشهري');const departmentDraft=old?.status==='draft'&&['leave','advances','resignations'].includes(mod)&&u.role==='project_manager'&&(body.decision||'approve')==='approve'&&permittedWrite(u,mod);
 if(!permission(u,mod,'approve')&&!departmentDraft)throw Error('403');if(!old)throw Error('السجل غير موجود');if(operationalModules.includes(mod)||['repayments'].includes(mod))throw Error('هذا السجل لا يتطلب مسار اعتماد');const current=old.status;const routedRequest=['leave','advances','resignations'].includes(mod);let next=mod==='payroll'?(current==='draft'?'hr':current==='hr'?'finance':current==='finance'?'approved':null):(routedRequest&&current==='finance'?'approved':current==='draft'?workflow[1]:workflow[workflow.indexOf(current)+1]);const decision=body.decision||'approve';if(decision==='return')next='draft';if(decision==='reject')next='rejected';if(!['approve','return','reject'].includes(decision))throw Error('قرار غير صالح');if(decision!=='approve'&&!String(body.note||'').trim())throw Error('سبب الإعادة أو الرفض مطلوب');if(!next)throw Error('السجل مغلق');if(current==='draft'&&decision!=='approve')throw Error('القرار غير متاح للمسودة');if(current==='draft'){if(!permittedWrite(u,mod))throw Error('403');}else if(current==='finance'&&routedRequest&&!['admin','hr'].includes(u.role))throw Error('هذه مرحلة قديمة؛ ترحيل الطلب متاح لشؤون الموظفين أو المدير العام فقط');else if(current==='finance'&&!routedRequest&&!isRequestFinanceActor(u))throw Error('403');else if(routedRequest&&current==='project_manager'&&u.role==='projects_director'&&u.is_active!==false){/* Direct assignment is verified below, not inferred from role. */}else if(routedRequest&&current==='projects_director'&&u.role==='projects_director'&&u.is_active!==false){/* Scoped projects approval; existing record visibility and approve permission were checked above. */}else if(routedRequest?(u.role!=='admin'&&!isRequestStageActor(u,current)):(u.role!=='admin'&&u.role!==current))throw Error('403');const details=JSON.parse(old.data);
if(routedRequest&&!details.employee_id)throw Error('لا يمكن توجيه طلب دون موظف مرتبط بمشروع');
if(routedRequest&&details.employee_id&&(current==='draft'||current==='project_manager')){
 const employeeRecord=mod==='advances'?await db.prepare("SELECT id,company,data FROM records WHERE id=? AND module='employees'").bind(String(details.employee_id)).first<any>():await db.prepare("SELECT id,company,data FROM records WHERE id=? AND module='employees' AND company=?").bind(String(details.employee_id),old.company).first<any>();
 if(!employeeRecord)throw Error('الموظف المرتبط بالطلب غير موجود');
 if(mod==='advances'&&!visible(u,parse({...employeeRecord,module:'employees'}),[]))throw Error('سجل الموظف خارج نطاق صلاحياتك');
 const employeeData=JSON.parse(employeeRecord.data||'{}');
 const officeSubmission=departmentDraft&&departmentSupervisor(u,details.employee_id,employeeData);
 if(!permission(u,mod,'approve')&&!officeSubmission)throw Error('403');
 if(employeeData._archived||employeeData._deleted)throw Error('الموظف مؤرشف أو محذوف');
 const projectId=String(employeeData.project_id||details.project_id||'').trim();
 const allowUnassignedAdvance=mod==='advances'&&u.role==='admin'&&u.is_active!==false&&decision==='approve';
 if(!projectId&&!allowUnassignedAdvance)throw Error('يجب تحديد مشروع الموظف ومركز تكلفته');
 // The request stays with the employee's registration company, but its cost center belongs to the actual working company.
 const projectRecord=projectId?await db.prepare("SELECT id,company,data FROM records WHERE id=? AND module='projects'").bind(projectId).first<any>():null;
 if(!projectRecord&&!allowUnassignedAdvance)throw Error('مشروع الموظف غير موجود');
 const projectData=projectRecord?JSON.parse(projectRecord.data||'{}'):{};
 if(mod!=='advances'&&projectRecord&&(projectData._deleted||projectData._archived||!employeeProjectCompanyMatches(projectRecord.company,projectData._shared_companies,employeeRecord.company,employeeData.working_company)))throw Error('المشروع غير نشط أو لا يتبع شركة العمل الفعلية للموظف؛ راجع مركز التكلفة');
 if(officeSubmission&&(projectId!==employeeData.project_id||projectData._archived||projectData._deleted))throw Error('راجع المشروع المرتبط بسجل الموظف');
 if(mod==='advances'&&projectRecord&&(projectData._deleted||projectData._archived||!visible(u,parse({...projectRecord,module:'projects'}),[parse({...employeeRecord,module:'employees'})])))throw Error('المشروع غير نشط أو خارج نطاق صلاحياتك');
 if(mod==='advances'&&decision==='approve'){
  if(!projectRecord)details.project_assignment_exception={reason:projectId?'missing_project_reference':'unassigned_project',original_project_id:projectId,actor:u.email,at:now,requires_cost_center_review:true};
  else delete details.project_assignment_exception;
 }
 // Approval follows the employee's explicitly assigned direct manager, independently of the project manager.
 const directory=(await db.prepare("SELECT id,module,company,data FROM records WHERE module IN ('projects','project_managers')").all()).results.map(parse);
 const assignment=employeeManagerAssignment({...employeeRecord,data:employeeData},directory);
 const managerEmail=employeeRequestManager(assignment,details.direct_manager?.email);
 if(decision==='approve'&&directManagerReturnReview({...old,data:details})&&(!managerEmail||!returnedReviewReady({...old,data:details},managerEmail)))throw Error('يجب أن يراجع المدير المباشر الطلب ويحفظ المراجعة قبل إعادة الإرسال');
 const managerName=assignment.source==='delegated'?'':String(employeeData.manager||'').trim();
 const adminOverride=u.role==='admin'&&u.is_active!==false;
 if(!managerEmail&&!adminOverride)throw Error('المدير المباشر للموظف لا يمتلك بريد اعتماد محدداً؛ حدّث سجل الموظف');
 const manager=managerEmail?await db.prepare('SELECT email,role,is_active,companies,projects,username,employee_id FROM members WHERE lower(email)=?').bind(managerEmail).first<any>():null;
 if(!adminOverride&&(!manager||manager.is_active===false||!['project_manager','hr','admin','projects_director'].includes(manager.role)&&!(manager.role==='finance'&&isAuthorizedProjectManagerAccount(manager))))throw Error('المدير المباشر لا يملك حساب اعتماد نشطاً');
 if(!adminOverride&&manager?.companies&&manager.companies!=='*'){
  let scope:any=[];try{scope=JSON.parse(manager.companies)}catch{}
  if(!Array.isArray(scope)||!scope.some(co=>canonicalCompany(co)===assignment.company))throw Error('المدير المباشر لا يملك صلاحية شركة الموظف');
 }
 if(!adminOverride&&assignment.source==='project'&&manager?.role==='project_manager'&&manager.projects&&manager.projects!=='*'){
  let scope:any=[];try{scope=JSON.parse(manager.projects)}catch{}
  if(!Array.isArray(scope)||!scope.includes(projectId))throw Error('المدير المباشر لا يملك صلاحية مشروع الموظف');
 }
 const actorEmail=String(u.email||'').trim().toLowerCase();
 const isDirector=u.role==='admin'&&u.is_active!==false;
 const isManager=actorEmail===managerEmail&&(u.role!=='finance'||assignment.source!=='project'&&assignment.validProject&&isAuthorizedProjectManagerAccount(manager));
 if(u.role==='finance'&&current==='project_manager'&&!isManager)throw Error('اعتماد المدير المباشر متاح للموظفين المخصصين لحسابك فقط');
 if(current==='draft'){
  details.project_id=projectId;
  details.direct_manager={name:managerName||manager?.username||managerEmail||'المدير العام — اعتماد استثنائي',email:managerEmail||u.email,project_name:projectData.name||'',approval_role:'project_manager',...(adminOverride?{admin_override:true}: {})};
  if(isManager||isDirector){
   next='projects_director';
   details.manager_submitted_by=u.email;
   details.manager_submitted_at=now;
  }
 }else if(!isManager&&!isDirector){
  throw Error('هذا الطلب بانتظار اعتماد المدير المباشر المحدد في سجل الموظف');
 }
}

 if(routedRequest&&decision!=='approve'){
  const reason=String(body.note||'').trim();
  if(!reason||reason.length>2000||details._deleted||details._archived||details.paid_at||details.payment_reference||details.actual_return||details.return_record_id)throw Error('سبب الإعادة مطلوب والطلب يجب أن يكون غير مصروف أو مغلق');
  const returned=requestReturnToPrevious(current,details,u,reason,now);
  const linkedGuard=mod==='leave'?" AND NOT EXISTS(SELECT 1 FROM records child WHERE child.module IN ('leave_dues','returns') AND child.data::jsonb->>'leave_id'=? AND COALESCE(child.data::jsonb->>'_deleted','false')<>'true')":"";
  const result=await db.batch([
   db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=?"+linkedGuard).bind(returned.status,JSON.stringify(returned.data),now,mutation,old.id,old.revision,current,...(mod==='leave'?[old.id]:[])),
   db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'transition',now,JSON.stringify({from:current,to:returned.status,note:reason,decision,return_review:returned.review,previous_tracking:returned.previous_tracking}),old.id,mutation)
  ]);
  if(!result[0]?.meta?.changes)throw Error('تغير الطلب أو وجدت مستحقات مرتبطة؛ حدّث السجل');
  return json({ok:true,status:returned.status});
 }


if(routedRequest&&current==='finance'&&decision==='approve'){details.legacy_finance_stage_migrated_at=now;details.legacy_finance_stage_migrated_by=u.email;}
if(routedRequest){
 // Save verified approver and timestamp for the horizontal status register.
 // Audit entries below remain the authoritative history of all decisions.
 if(decision==='approve'){
  delete details.return_review;
  const completed=current==='draft'?(next==='projects_director'?'project_manager':null):current;
  if(completed&&['project_manager','projects_director','hr'].includes(completed)){
   const tracking=details.approval_tracking&&typeof details.approval_tracking==='object'&&!Array.isArray(details.approval_tracking)?details.approval_tracking:{};
   details.approval_tracking={...tracking,[completed]:{actor:u.email,name:String(u.username||u.displayName||''),at:now,...(u.role==='admin'?{admin_override:true,stage:completed}: {})}};
  }
 }
}
if(current==='finance'&&!routedRequest&&u.role==='admin'&&!isRequestFinanceActor(u))throw Error('الإدارة المالية وحدها مخولة بالاعتماد المالي');
if(mod==='payroll'&&decision==='approve'){
 const rounded=n=>Math.round(Number(n||0)*100);
 if(!Number.isFinite(Number(details.net))||rounded(details.cash_amount)+rounded(details.bank_amount)!==rounded(details.net))throw Error('لا يمكن اعتماد مسير غير موزع بالكامل بين الكاش والتحويل البنكي');
 if(next==='approved'&&u.role!=='admin'&&u.role!=='finance')throw Error('الاعتماد النهائي للمالية فقط');
}
if(mod==='leave'&&details.leave_type==='umrah'&&next!=='rejected'&&next!=='draft'){await assertUmrahAvailable(db,details.employee_id,details.start,old.id);details.leave_payment='paid';details.unpaid_days=0;details.balance_deducted=false;details.paid_days=0;}
if(mod==='leave'&&next==='approved'&&isFullyPaidLeave(details.leave_type)){
 Object.assign(details,{leave_payment:'paid',unpaid_days:0,paid_days:0,balance_deducted:false});
}
if(mod==='leave'&&next==='approved'&&details.leave_type==='annual'){
 const split=await calculateAnnualLeaveSplit(db,details.employee_id,old.company,Number(details.days||0),details.leave_payment||'paid');
 delete details.annual_balance_pending;
 Object.assign(details,{paid_days:split.paid_days,unpaid_days:split.unpaid_days,leave_payment:split.leave_payment,balance_deducted:split.balance_deducted});
}
let balanceCondition='';let balanceArgs:any[]=[];
if(mod==='leave'&&current==='hr'&&JSON.parse(old.data).leave_type==='sick'&&next!=='draft'&&next!=='rejected'){const count=await db.prepare('SELECT count(*) n FROM files WHERE record_id=?').bind(old.id).first<any>();if(!count?.n||body.medical_verified!==true)throw Error('تحقق من المرفق الطبي وأكّد مراجعته قبل الاعتماد');}if(mod==='leave'&&next==='approved'){const employee=await db.prepare('SELECT data FROM records WHERE id=? AND module=? AND company=?').bind(details.employee_id,'employees',old.company).first<any>();if(!employee)throw Error('الموظف غير موجود');const e=JSON.parse(employee.data);if(details.balance_deducted??(!details.leave_type||details.leave_type==='annual')){
 const available=leaveEntitlement(e);
 if(available===null)throw Error('استكمل تاريخ التعيين أو اعتمد رصيد الإجازة المرحّل');
 const restart=e.leave_restart_date||'';
 const used=await usedAnnualLeave(db,details.employee_id,old.company,restart);
 const charge=leaveBalanceCharge(details,restart);
 if(charge>available-used)throw Error('رصيد الإجازة غير كاف');
 balanceCondition=` AND (COALESCE((SELECT SUM(GREATEST(0,COALESCE(CAST(json_extract(data,'$.paid_days') AS NUMERIC),COALESCE(CAST(json_extract(data,'$.days') AS NUMERIC),0)-COALESCE(CAST(json_extract(data,'$.unpaid_days') AS NUMERIC),0)))) FROM records WHERE module='leave' AND status='approved' AND company=? AND json_extract(data,'$.employee_id')=? AND COALESCE(json_extract(data,'$._deleted'),'false') NOT IN ('true','1') AND COALESCE(json_extract(data,'$.leave_type'),'annual') NOT IN ('sick','annual_personal_day','umrah') AND COALESCE(json_extract(data,'$.balance_deducted'),CASE WHEN COALESCE(json_extract(data,'$.leave_type'),'annual')='annual' THEN 1 ELSE 0 END)=1 AND COALESCE(NULLIF(json_extract(data,'$.end'),''),?)>=?),0)+?<=?)`;
 balanceArgs=[old.company,details.employee_id,restart,restart,charge,available];
}}
const coveredApproval=mod==='leave'&&next==='approved'&&isFullyPaidLeave(details.leave_type);
const saveTransition=async()=>{
const paidLeaveUpdates=[];
if(coveredApproval){
 const attendanceRows=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND json_extract(data,'$.employee_id')=?) OR (module='employees' AND id=?)").bind(details.employee_id,details.employee_id).all()).results.map(parse);
 const afterApproval=attendanceRows.map(row=>row.id===old.id?{...row,status:next,data:details}:row);
 paidLeaveUpdates.push(...await missingPaidLeavePayrollRows({id:old.id,data:details},afterApproval,now,u.email,mutation));
 const openRows=(await db.prepare(`SELECT p.id,p.data,p.revision FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id'
 WHERE p.module='payroll' AND b.module='payroll_batches' AND b.status IN ('draft','manager_review')
 AND p.data::jsonb->>'employee_id'=? AND p.data::jsonb->>'month' BETWEEN ? AND ?`).bind(details.employee_id,details.start.slice(0,7),details.end.slice(0,7)).all()).results;
 for(const row of openRows){
  const d=JSON.parse(row.data);
  if(d.excluded||!Number(d.absence_days))continue;
  const after=payrollAttendanceFromRecords(afterApproval,details.employee_id,d.month);
  const before=payrollAttendanceFromRecords(attendanceRows,details.employee_id,d.month);
  const recorded=Number(d.return_absence_days??(d.return_to_work_at?d.absence_days:0));
  const restore=Math.min(Number(d.absence_days),recorded-after.absence_days,before.absence_days-after.absence_days);
  if(!(restore>0))continue;
  const days=Number(d.absence_days)-restore;
  const deduction=salaryAbsenceDeduction(d.salary,days,d.month);
  const credit=Math.round((Number(d.absence_deduction)-deduction)*100)/100;
  if(credit<0)continue;
  const net=Math.round((Number(d.net)+credit)*100)/100;
  const updated={...d,absence_days:days,absence_deduction:deduction,return_absence_days:recorded-restore,
   return_payable_days:payrollMonthDays(d.month)-days,return_parts:after.return_parts,net,cash_amount:Math.round((net-Number(d.bank_amount||0))*100)/100,
   split_confirmed:false,manager_reviewed:false,reviewed_by:null,reviewed_at:null,manager_reviewed_by:null,manager_reviewed_at:null};
  // Guard the request and its payroll snapshot in the same transaction.
  balanceCondition+=" AND EXISTS(SELECT 1 FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id' WHERE p.id=? AND p.revision=? AND b.status IN ('draft','manager_review'))";
  balanceArgs.push(row.id,row.revision);
  paidLeaveUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(JSON.stringify(updated),now,mutation,row.id,row.revision,old.id,mutation));
  paidLeaveUpdates.push(db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,row.id,'paid_leave_payroll_adjustment',now,JSON.stringify({leave_id:old.id,credited_days:restore,credited_amount:credit}),row.id,mutation));
 }
}
const result=await db.batch([db.prepare('UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?'+balanceCondition).bind(next,JSON.stringify(details),now,mutation,old.id,old.revision,...balanceArgs),...paidLeaveUpdates,db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'transition',now,JSON.stringify({from:current,to:next,note:String(body.note||'').slice(0,2000),...(mod==='advances'&&details.project_assignment_exception?{project_assignment_exception:details.project_assignment_exception}:{})}),old.id,mutation)]);if(!result[0].meta.changes)throw Error('تغير السجل أو الرصيد؛ حدّث الصفحة وأعد المحاولة');return json({ok:true});
};
return await (coveredApproval?db.transaction(saveTransition):saveTransition());
}
if(mod==='employees'&&['archive_employee','restore_employee'].includes(body.action)){
 if(!permission(u,mod,body.action==='restore_employee'?'edit':'delete'))throw Error('403');
 if(!permittedWrite(u,'employees')||!permission(u,'employees','edit')||!['admin','hr'].includes(u.role))throw Error('403');
 if(!old)throw Error('الموظف غير موجود');
 if(!visible(u,parse(old),(await db.prepare("SELECT * FROM records").all()).results.map(parse)))throw Error('403');
 if(old.revision!==Number(body.revision))throw Error('تغير سجل الموظف؛ أعد تحميل الصفحة');
 const prior=JSON.parse(old.data),archived=body.action==='archive_employee';
 if(Boolean(prior._archived)===archived)throw Error(archived?'الموظف مؤرشف بالفعل':'الموظف غير مؤرشف');
 const reason=String(body.reason||'').trim().slice(0,1000);
 if(archived&&!reason)throw Error('سبب حذف الموظف من القائمة مطلوب');
 if(archived){
  const batches=(await db.prepare("SELECT id,status,data FROM records WHERE module='payroll_batches' AND status<>'paid'").all()).results;
  const activeBatchIds=new Set(batches.map((b:any)=>b.id));
  const payrolls=(await db.prepare("SELECT data FROM records WHERE module='payroll'").all()).results;
  if(payrolls.some((r:any)=>{const x=JSON.parse(r.data);return x.employee_id===old.id&&activeBatchIds.has(x.batch_id)&&!x.excluded}))throw Error('الموظف مدرج في مسير لم يصرف بعد؛ استبعده من المسير أو أكمل إجراءات المسير أولًا');
 }
 const changed={...prior,_archived:archived,_archived_at:archived?now:null,_archived_by:archived?u.email:null,_archive_reason:archived?reason:null,
  _previous_employment_status:archived?(prior.employment_status||prior.employee_status||'active'):prior._previous_employment_status,
  employment_status:archived?'inactive':(prior._previous_employment_status||prior.employment_status||'active')};
 const res=await db.batch([
  db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?").bind(JSON.stringify(changed),now,mutation,old.id,old.revision),
  db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,old.id,body.action,now,JSON.stringify({reason,company:old.company}),old.id,mutation)
 ]);
 if(!res[0].meta.changes)throw Error('تعذر تعديل السجل؛ حدّث الصفحة');
 return json({ok:true,archived,employee_id:old.id});
}
if(['payroll','payroll_batches'].includes(mod))throw Error('إنشاء وتعديل مسيرات الرواتب الشهرية يتم حصريًا من نافذة المسير الشهري');
if(old&&mod==='repayments'&&JSON.parse(old.data||'{}')._payroll_batch_id)throw Error('سداد السلفة المرتبط بمسير مدفوع مقفل؛ أي تصحيح يتم بسجل تسوية مالي مستقل');
if(mod==='employees'&&['project_manager','projects_director'].includes(u.role)&&!old)throw Error('إضافة الموظفين وإعداد رواتبهم من شؤون الموظفين أو مدير النظام');
if(mod==='employees'&&old&&assignedEmployeeProfileActor(u))throw Error('استخدم تعديل بيانات الموظف من سجل الموظفين؛ التعديل العام غير متاح لحساب المدير المخصص');
 const returnedRecord=old?{...old,data:JSON.parse(old.data||'{}')}:null;
 const directReview=directManagerReturnReview(returnedRecord);
 if(directReview){
  const staff=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
  const employee=staff.find(r=>r.module==='employees'&&r.id===returnedRecord.data.employee_id);
  const assignment=employee?employeeManagerAssignment(employee,staff):null;
  if(!employee||employee.data?._deleted||employee.data?._archived||!managerRegisterIncludes(u,employee,assignment)||!canReviewReturnedRequest(u,returnedRecord,assignment?.email))throw Error('مراجعة الطلب المعاد متاحة للمدير المباشر المخصص فقط');
  if(body.company!==old.company||String(body.data?.employee_id||'')!==String(returnedRecord.data.employee_id||''))throw Error('لا يمكن تغيير الموظف أو الشركة أثناء مراجعة الطلب المعاد');
  if(mod==='leave'&&await db.prepare("SELECT id FROM records WHERE module IN ('leave_dues','returns') AND data::jsonb->>'leave_id'=? AND COALESCE(data::jsonb->>'_deleted','false')<>'true' LIMIT 1").bind(old.id).first())throw Error('الطلب مرتبط بمستحقات أو مباشرة؛ لا يمكن تعديله');
 }
 if(!permittedWrite(u,mod)||!permission(u,mod,'edit'))throw Error('403');if(old&&old.status!=='draft'&&!directReview&&mod!=='employees'&&!(mod==='returns'&&u.role==='admin'&&old.status==='completed'))throw Error('التعديل متاح للمسودات أو الطلب المعاد للمدير المباشر؛ ويجوز لمدير النظام تصحيح مباشرة مكتملة بسبب موثق');if(mod==='employees'&&old&&JSON.parse(old.data)._archived)throw Error('يجب استعادة الموظف من الأرشيف قبل تعديل بياناته');const previous=old?JSON.parse(old.data):null;
if(!permission(u,mod,old?'edit':'create'))throw Error('403');
// Restricted employee editors may update only explicitly administrative fields.
if(mod==='employees'&&(!permission(u,'salary_data','view')||!permission(u,'cost_changes','edit'))){
 if(!old||!previous||body.company!==old.company)throw Error('403');
 const editable=['name','job','department','nationality','gender','phone','home_phone','email','identity','iqama_expiry'];
 const patch:any={};
 for(const key of editable){
  if(!Object.prototype.hasOwnProperty.call(body.data||{},key))continue;
  const value=String(body.data[key]??'').trim();
  if(value.length>4000||key==='name'&&!value||key==='iqama_expiry'&&value&&!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('بيانات إدارية غير صالحة');
  patch[key]=value;
 }
 // Keep all financial, assignment, legacy and internal values unchanged.
 if(Object.prototype.hasOwnProperty.call(patch,'name')&&String(patch.name)!==String(previous.name||'')&&u.role!=='admin'&&((typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{})['employee_name:edit']===false))throw Error('403');
 if(Object.prototype.hasOwnProperty.call(body.data||{},'sponsorship')&&permission(u,'employees','edit')){
  const status=String(body.data.sponsorship||'').trim();
  if(!['yes','no','unknown'].includes(status))throw Error('حالة الكفالة غير صالحة');
  const sponsor=String(body.data.sponsor_company??previous.sponsor_company??'').trim();
  if(sponsor.length>300)throw Error('اسم الشركة الكفيلة غير صالح');
  patch.sponsorship=status;
  patch.sponsor_company=status==='yes'?old.company:status==='unknown'||canonicalCompany(sponsor)===canonicalCompany(old.company)?'':sponsor;
 }
 const next={...previous,...patch};
 const commands=[db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND module='employees'").bind(JSON.stringify(next),now,mutation,old.id,old.revision),
 db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,old.id,'employee_admin_update',now,JSON.stringify({fields:Object.keys(patch)}),old.id,mutation)];
 const result=await db.batch(commands);
 if(!result[0]?.meta?.changes)throw Error('تغير السجل؛ حدّث الصفحة');
 return json({ok:true,id:old.id,administrative_only:true});
}
if(mod==='employees'&&!old)body.data={...(body.data||{}),code:'AUTO'};
if(mod==='projects'&&!old)body.data={...(body.data||{}),code:'AUTO'};
const allowRetroAdvance=mod==='advances'&&await validateAdvanceRetroMonth(db,String(body.data?.employee_id||''),String(body.data?.first_month||''),String(body.data?.date||'').slice(0,7));
if(mod==='leave'&&body.data?.leave_type==='annual'&&!['paid','unpaid'].includes(body.data.leave_payment))throw Error('اختر إجازة مدفوعة الأجر أو مخصومة من الراتب');
 const data={...(previous||{}),...normalize(mod,body,allowRetroAdvance)};
 if(mod==='employees'){
  const projectId=String(data.project_id||'').trim();
  const legacyName=String(previous?.project_name||previous?.['اسم المشروع']||body.data?.project_name||body.data?.['اسم المشروع']||'').trim();
  if(!projectId&&(legacyName||previous?.project_id))throw Error('اختر مشروع الموظف من قائمة المشاريع والتكاليف؛ لا يمكن حفظ اسم مشروع يدويًا');
  if(projectId){
   const selectedProject=await db.prepare("SELECT id,data FROM records WHERE id=? AND module='projects'").bind(projectId).first<any>();
   const projectData=selectedProject?JSON.parse(selectedProject.data||'{}'):null;
   if(!projectData||projectData._deleted||projectData._archived)throw Error('اختر مشروعًا موجودًا ونشطًا من السجل المركزي');
   data.project_id=projectId;
   data.project_name=String(projectData.name||'');
   data.project_number=String(projectData.project_number||'');
  }else{delete data.project_name;delete data.project_number;}
 }

if(mod==='leave'&&data.leave_type==='umrah'){await assertUmrahAvailable(db,data.employee_id,data.start,old?.id||'');data.leave_payment='paid';data.unpaid_days=0;data.balance_deducted=false;data.paid_days=0;data.ticket='no';data.ticket_due_date='';}
if(mod==='advances')data.retro_payroll_month=allowRetroAdvance?data.first_month:null;
if(mod==='employees'&&previous&&!Object.hasOwn(body.data||{},'leave_restart_date'))data.leave_restart_date=previous.leave_restart_date||'';
if(mod==='employees' && (data.leave_restart_date||'')!==(previous?.leave_restart_date||'')){
 if(u.role!=='admin')throw Error('تعديل تاريخ تسوية الإجازة من صلاحيات المدير العام');
 const date=data.leave_restart_date;
 if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!data.hire_date||date<data.hire_date||date>saudiDate()))throw Error('أدخل تاريخ تسوية صحيحًا بين تاريخ التعيين واليوم');
}
if(mod==='appointments'&&!data.employee_id)throw Error('اختر الموظف الموجود أو استخدم خيار تعيين موظف جديد لإنشاء سجل الموظف تلقائيًا');
if(mod==='employees'&&!old){data.opening_leave='0';data.opening_leave_confirmed='no';}
if(mod==='employees'&&old&&previous?.opening_leave_confirmed==='yes'&&!Object.prototype.hasOwnProperty.call(body.data||{},'opening_leave')){data.opening_leave=previous.opening_leave;data.opening_leave_confirmed='yes';}
if(mod==='employees'&&typeof body.data?._direct_manager_manual==='boolean'){
 data._direct_manager_manual=body.data._direct_manager_manual;
 if(data._direct_manager_manual)data.manager_email=String(body.data.manager_email||'').trim().toLowerCase();
 if(typeof body.data._manager_assignment_excluded==='boolean')data._manager_assignment_excluded=body.data._manager_assignment_excluded&&data._direct_manager_manual&&!data.manager_email&&!String(data.manager||'').trim();
}
if(mod==='projects'&&old)data.code=String(previous.code||old.code||'');
if(mod==='projects'&&old&&String(data.manager_email||'').trim().toLowerCase()!==String(previous.manager_email||'').trim().toLowerCase())throw Error('احفظ تعيين مدير المشروع من نافذة المشروع باستخدام إجراء الربط المعتمد');

if(mod==='employees'&&previous&&body.salary_edit_source!=='basic'&&Number(previous.salary??previous.total_monthly_salary)===Number(data.salary))for(const key of ['basic','housing','transport'])if(previous[key]!==undefined)data[key]=previous[key];if(mod==='employees'){data._review_flags=[...(!data.hire_date?['تاريخ التعيين يحتاج استكمال']:[]),...(data.company==='غير محددة'?['الشركة تحتاج مراجعة']:[])];}if(mod==='warnings'&&data.warning_type!=='notice'&&!Number(data.sequence)){data.sequence=({first:1,second:2,final:3} as any)[data.warning_type];}if(!visible(u,{module:mod,company:body.company,data},(await db.prepare('SELECT * FROM records').all()).results.map(parse)))throw Error('403');if(mod==='project_managers'){
 if(!['admin','hr'].includes(u.role))throw Error('403');
 data.email=String(data.email||'').trim().toLowerCase();
 const member=await db.prepare('SELECT email,role,is_active,companies,username,employee_id FROM members WHERE lower(email)=?').bind(data.email).first<any>();
 if(!isAuthorizedProjectManagerAccount(member,data.name))throw Error('يجب ربط بيانات المدير بحساب نشط بصلاحية مدير مشروع');
 if(member.companies&&member.companies!=='*'){
  let valid=false;try{valid=JSON.parse(member.companies).includes(body.company)}catch{}
  if(!valid)throw Error('حساب المدير لا يملك صلاحية الشركة المحددة');
 }
 const records=(await db.prepare("SELECT id,company,data FROM records WHERE module='project_managers' AND company=?").bind(body.company).all()).results;
 const employees=(await db.prepare("SELECT data FROM records WHERE module='employees' AND company=?").bind(body.company).all()).results.map((r:any)=>JSON.parse(r.data||'{}')).filter((e:any)=>!e._archived);
 const currentEntry=records.find((r:any)=>r.id===old?.id);
 const matchingEmployee=employees.find((e:any)=>String(e.email||'').trim().toLowerCase()===data.email);
 const managedEmployee=employees.find((e:any)=>String(e.manager_email||'').trim().toLowerCase()===data.email);
 const recordData=currentEntry?JSON.parse(currentEntry.data||'{}'):null;
 if(recordData&&String(recordData.email||'').trim().toLowerCase()!==data.email)throw Error('لا يمكن تغيير حساب مدير مشروع مسجل إلى حساب آخر؛ افتح سجل المدير الآخر أو أنشئ سجلًا جديدًا');
 const canonicalName=await linkedManagerName(db,member,isMagdiGeneralManagerAccount(member,data.name)?magdiProjectManagerName:String(recordData?.name||matchingEmployee?.name||managedEmployee?.manager||member.username||data.email).trim());
 if(!canonicalName||String(data.name||'').trim()!==canonicalName)throw Error('يجب اختيار اسم المدير من القائمة المعتمدة، ولا يمكن إدخال اسم مختلف');
 const department=String(data.department||'').trim();
 const registeredDepartments=new Set([...departmentChoices(),...departmentChoices([...employees.map((e:any)=>e.department),...records.map((r:any)=>JSON.parse(r.data||'{}').department)])]);
 if(!department||!registeredDepartments.has(department))throw Error('اختر الإدارة أو القسم من القائمة المسجلة');
 data.name=canonicalName;data.department=department;
 data.job=String(recordData?.job||matchingEmployee?.job||data.job||'مدير مشاريع');
 if(records.some((r:any)=>r.id!==old?.id&&String(JSON.parse(r.data).email||'').trim().toLowerCase()===data.email))throw Error('مدير المشروع مسجل مسبقًا لدى الشركة؛ عدّل سجله الموجود');
}
if(mod==='projects'&&String(data.manager_email||'').trim()&&(!old||old.company!==body.company||String(previous?.manager_email||'').trim().toLowerCase()!==String(data.manager_email||'').trim().toLowerCase())){
 const managerEmail=String(data.manager_email).trim().toLowerCase();
 const manager=await db.prepare('SELECT email,role,is_active,companies,employee_id FROM members WHERE email=?').bind(managerEmail).first<any>();
 if(!isAuthorizedProjectManagerAccount(manager,data.manager_name||magdiProjectManagerName))throw Error('اختر مدير مشروع يمتلك حساب دخول نشط بصلاحية مدير مشروع');
 if(manager.companies&&manager.companies!=='*'){
  let authorized=false;
  try{authorized=JSON.parse(manager.companies).includes(body.company)}catch{}
  if(!authorized)throw Error('مدير المشروع لا يمتلك صلاحية الشركة المحددة؛ عدّل نطاق حسابه أولًا');
 }
 const managerRecord=(await db.prepare("SELECT data FROM records WHERE module='project_managers' AND company=?").bind(body.company).all()).results.map((r:any)=>JSON.parse(r.data)).find((r:any)=>!r._deleted&&!r._archived&&String(r.email||'').trim().toLowerCase()===managerEmail);
 if(!managerRecord&&!isMagdiGeneralManagerAccount(manager,data.manager_name))throw Error('سجّل بيانات مدير المشروع أولًا في دليل مدراء المشاريع للشركة');
 if(isMagdiGeneralManagerAccount(manager,data.manager_name)&&managerRecord&&preferredManagerForName(managerRecord.name)?.id!=='magdi')throw Error('اسم حساب المدير العام غير متطابق مع ملف مجدي محجوب');
 data.manager_name=await linkedManagerName(db,manager,isMagdiGeneralManagerAccount(manager,data.manager_name)?magdiProjectManagerName:managerRecord.name);
 data.manager_phone=managerRecord?.phone||'';
 data.manager_email=managerEmail;
}
if(mod==='projects'&&old&&old.company===body.company&&String(data.manager_email||'').trim()&&String(previous?.manager_email||'').trim().toLowerCase()===String(data.manager_email||'').trim().toLowerCase()){
 const manager=await db.prepare('SELECT email,role,is_active,employee_id FROM members WHERE lower(email)=?').bind(String(data.manager_email).trim().toLowerCase()).first<any>();
 data.manager_name=await linkedManagerName(db,manager,String(previous?.manager_name||data.manager_name||''));
}
const transferringEmployee=mod==='employees'&&Boolean(old)&&old.company!==body.company;
let retainingLegacyEmployeeProject=false;
if(mod==='employees'){
 const parts=body.data?.cost_allocations??previous?.cost_allocations??undefined;
 if(parts!==undefined){
  if(!Array.isArray(parts))throw Error('توزيع تكلفة الموظف غير صالح');
  if(JSON.stringify(parts)!==JSON.stringify(previous?.cost_allocations||[])&&!permission(u,'project_changes','edit'))throw Error('403');
  if(parts.length&&!data.project_id)throw Error('حدد المشروع الأساسي للموظف قبل توزيع التكلفة');

 }
 const changingProject=Boolean(old)&&String(previous?.project_id||'')!==String(data.project_id||'');
 // The approval delegate is tied to this exact employment/project assignment.
 if(old&&(transferringEmployee||changingProject))delete data.delegated_manager_email;
 if(transferringEmployee)data._direct_manager_manual=false;
 let projectOwnerEmail='',projectOwnerName='',projectCompanyMismatch=false;
 if(data.project_id){
  const project=await db.prepare("SELECT data,company FROM records WHERE module='projects' AND id=?").bind(data.project_id).first<any>();
  if(!project)throw Error('مشروع الموظف غير موجود');
  const details=JSON.parse(project.data||'{}');
  projectCompanyMismatch=!employeeProjectCompanyMatches(project.company,details._shared_companies,body.company,data.working_company);
  projectOwnerEmail=String(details.manager_email||'').trim().toLowerCase();
  projectOwnerName=String(details.manager_name||'').trim();
 }
 let resolved:any=null;
 // Preserve the explicit individual manager across a working-company change only
 // when that very account is still authorized in the new company.
 const workChanged=Boolean(old)&&canonicalCompany(previous?.working_company||old.company)!==canonicalCompany(data.working_company||body.company);
 const priorExplicit=String(previous?.delegated_manager_email||(previous?._direct_manager_manual?previous?.manager_email:'' )||'').trim().toLowerCase();
 if(workChanged&&priorExplicit&&!projectCompanyMismatch&&(!body.data?._direct_manager_manual||!body.data?.manager_email||String(body.data.manager_email).trim().toLowerCase()===priorExplicit)){
  const retained=await resolveEmployeeDirectManager(db,canonicalCompany(data.working_company||body.company),priorExplicit,previous?.manager||'',false);
  if(retained.email){data._direct_manager_manual=true;data.manager_email=retained.email;data.manager=retained.name;data.direct_manager_id=retained.directory_id;}
 }
 // Imported employee assignments may reference legacy managers no longer present in
 // the active directory. Keep the already saved assignment on unrelated edits.
 const managerAssignmentUnchanged=Boolean(old&&old.company===body.company&&canonicalCompany(previous?.working_company||old.company)===canonicalCompany(data.working_company||body.company)
  &&String(previous?.project_id||'')===String(data.project_id||'')
  &&String(previous?.manager||'')===String(data.manager||'')
  &&String(previous?.manager_email||'').trim().toLowerCase()===String(data.manager_email||'').trim().toLowerCase()
  &&String(previous?.direct_manager_id||'')===String(data.direct_manager_id||'')
  &&Boolean(previous?._direct_manager_manual)===Boolean(data._direct_manager_manual)
  &&Boolean(previous?._manager_assignment_excluded)===Boolean(data._manager_assignment_excluded)
  &&(!Object.hasOwn(body.data||{},'delegated_manager_email')||String(previous?.delegated_manager_email||'')===String(body.data.delegated_manager_email||'')));
 if(projectCompanyMismatch){
  retainingLegacyEmployeeProject=managerAssignmentUnchanged&&sameEmployeeProjectAllocation(previous,old?.company,data,body.company,parts);
  if(!retainingLegacyEmployeeProject)throw Error('المشروع المحدد لا يتبع شركة العمل الحالية؛ اختر مشروعًا من شركة العمل أو مشروعًا مشتركًا معتمدًا');
  data._review_flags=[...(data._review_flags||[]),'المشروع السابق لا يتبع شركة العمل؛ يلزم مراجعة التخصيص قبل اعتماد التكلفة'];
 }
 if(managerAssignmentUnchanged){
  for(const key of ['manager','manager_email','manager_phone','supervisor_account','direct_manager_id','_direct_manager_manual','_manager_assignment_excluded','_selected_project_manager','delegated_manager_email']){
   if(Object.prototype.hasOwnProperty.call(previous,key))data[key]=previous[key];
  }
 }else if(data._manager_assignment_excluded&&data._direct_manager_manual&&!data.manager_email&&!String(data.manager||'').trim()){
  setEmployeeDirectManager(data,{email:'',name:'',phone:'',directory_id:''},true);data._manager_assignment_excluded=true;
 }else if(data._direct_manager_manual){
  const choices=await availableEmployeeDirectManagers(db,canonicalCompany(data.working_company||body.company));
  resolved=choices.find(m=>m.email&&m.email===String(data.manager_email||'').trim().toLowerCase())||choices.find(m=>managerOptionMatchesName(m,data.manager));
  if(!resolved)throw Error('المدير المباشر المحدد غير مسجل ضمن قائمة المدراء؛ أعد اختياره');
 }else if(data.project_id){
  resolved=await resolveEmployeeDirectManager(db,canonicalCompany(data.working_company||body.company),projectOwnerEmail,projectOwnerName,false);
 }else if(data.direct_manager_id){
  const directory=await db.prepare("SELECT data FROM records WHERE id=? AND module='project_managers' AND company=?").bind(data.direct_manager_id,canonicalCompany(data.working_company||body.company)).first<any>();
  if(!directory)throw Error('المدير المباشر غير مسجل لهذه الشركة');
  const details=JSON.parse(directory.data||'{}');
  resolved=await resolveEmployeeDirectManager(db,canonicalCompany(data.working_company||body.company),String(details.email||''),String(details.name||''),false);
  data._direct_manager_manual=true;
 }
 // Delegation is written only by the manager-assignment action.
 if(old&&managerAssignmentUnchanged&&!transferringEmployee&&!changingProject&&previous?.delegated_manager_email)data.delegated_manager_email=previous.delegated_manager_email;
 else delete data.delegated_manager_email;
 if(retainingLegacyEmployeeProject){
  if(Object.hasOwn(previous,'cost_allocations'))data.cost_allocations=previous.cost_allocations;
  else delete data.cost_allocations;
 }else if(parts!==undefined)data.cost_allocations=parts.length?await validatedProjectAllocation(db,parts,data.project_id,canonicalCompany(data.working_company||body.company),null,data):[];
 if(resolved){
  setEmployeeDirectManager(data,resolved,Boolean(data._direct_manager_manual));
  if(old&&(String(previous?.manager_email||'').trim().toLowerCase()!==resolved.email||normalizeManagerName(previous?.manager)!==normalizeManagerName(resolved.name)))delete data.delegated_manager_email;
 }
}
let linkedAccount=false;
if(old&&old.company!==body.company){
 if(mod!=='employees')throw Error('لا تغيّر شركة المعاملة بعد إنشائها');
 if(!companies.includes(body.company))throw Error('الشركة الجديدة غير معتمدة');
 if(!['admin','hr'].includes(u.role))throw Error('نقل الموظف بين الشركات يتطلب صلاحية مدير المنصة أو شؤون الموظفين');
 if(!visible(u,parse(old),(await db.prepare('SELECT * FROM records').all()).results.map(parse)))throw Error('غير مصرح بالوصول إلى شركة الموظف الحالية');
 if(!String(body.transfer_reason||'').trim())throw Error('سبب تغيير الشركة مطلوب لحفظ سجل النقل');
 const activeBatches=(await db.prepare("SELECT id,company,status FROM records WHERE module='payroll_batches' AND status<>'paid'").all()).results;
 const pendingIds=new Set(activeBatches.map((b:any)=>b.id));
 const payrollRows=(await db.prepare("SELECT company,data FROM records WHERE module='payroll'").all()).results;
 const activePayroll=payrollRows.some((r:any)=>{
  const d=JSON.parse(r.data||'{}');
  return d.employee_id===old.id&&!d.excluded&&pendingIds.has(d.batch_id);
 });
 if(activePayroll)throw Error('الموظف مدرج في مسير رواتب غير مصروف؛ استبعده من المسير أولًا أو أكمل الصرف ثم أعد تغيير الشركة');
 linkedAccount=Boolean(await db.prepare("SELECT 1 FROM members WHERE employee_id=? LIMIT 1").bind(old.id).first());
 if(linkedAccount&&u.role!=='admin')throw Error('الموظف مرتبط بحساب دخول؛ نقل الشركة يتطلب مدير المنصة لمراجعة نطاق صلاحيات الحساب');
 const history=Array.isArray(previous?._company_transfers)?previous._company_transfers:[];
 data._company_transfers=[...history,{from:old.company,to:body.company,at:now,by:u.email,reason:String(body.transfer_reason||'تصحيح بيانات الشركة').trim().slice(0,500)}];
 data._previous_company=old.company;
 data._linked_account_review_required=linkedAccount;
}
let returnLeaveRecord:any=null;
for(const field of (modules as any)[mod].fields){if((relationModules as any)[field.type]&&data[field.key]){const target=(relationModules as any)[field.type];const linked=await db.prepare('SELECT * FROM records WHERE id=? AND module=?').bind(data[field.key],target).first<any>();if(!linked||(linked.company!==body.company&&!(target==='projects'&&employeeProjectCompanyMatches(linked.company,JSON.parse(linked.data)._shared_companies,body.company,mod==='employees'?data.working_company:null))&&!(retainingLegacyEmployeeProject&&mod==='employees'&&target==='projects'&&field.key==='project_id'&&linked.id===previous?.project_id))||!visible(u,parse(linked),(await db.prepare('SELECT * FROM records').all()).results.map(parse)))throw Error('المرجع لا يتبع الشركة أو النطاق المختار');if(field.type==='employee')data.project_id=JSON.parse(linked.data).project_id||'';if(field.type==='employee'&&mod==='terminations'){const employeeData=JSON.parse(linked.data);if(employeeData.hire_date&&data.date<employeeData.hire_date)throw Error('إنهاء الخدمة لا يسبق تاريخ التعيين');if(data.case_status==='completed'&&data.date>saudiDate())throw Error('لا يكتمل التسجيل بتاريخ مستقبلي');if(data.resignation_id){const resignation=await db.prepare("SELECT data FROM records WHERE module='resignations' AND (id=? OR code=?) AND status='approved'").bind(data.resignation_id,data.resignation_id).first<any>();if(!resignation||JSON.parse(resignation.data).employee_id!==data.employee_id)throw Error('مرجع الاستقالة غير معتمد لهذا الموظف');}}if(field.type==='leave'){const leave=JSON.parse(linked.data);data.employee_id=leave.employee_id;data.project_id=leave.project_id||'';if(mod==='returns'){
 returnLeaveRecord=linked;
 if(!isReturnEligibleLeave({...linked,data:leave})||leave.start>saudiDate()||data.actual_return<leave.start||data.actual_return>saudiDate())throw Error('المباشرة تتطلب إجازة معتمدة بدأت بالفعل، وتاريخ حضور فعلي بين بدايتها واليوم');
 if(old&&!String(data.notes||'').trim())throw Error('سبب تصحيح تاريخ المباشرة مطلوب عند تعديل محضر قائم');
 data.leave_start=String(leave.start||'');
 data.leave_end=String(leave.end||'');
 data.expected_return=String(leave.expected_return||'');
 if(data.actual_return&&data.expected_return)data.return_difference_days=Math.round((Date.parse(data.actual_return)-Date.parse(data.expected_return))/86400000);
}if(mod==='leave_dues'){
 if(![...['draft','project_manager','projects_director','hr','finance'],'approved'].includes(linked.status)||leave._deleted||leave._archived)throw Error('حالة الإجازة لا تسمح بإعداد المستحقات');
 data.awaiting_leave_approval=linked.status!=='approved';
 // The request, not a manually entered field, owns the eligible paid-day count.
 const paidDays=leave.leave_type==='annual'?Number(leave.days||0)-Number(leave.unpaid_days??(leave.leave_payment==='unpaid'?leave.days:leave.paid_days!=null?Number(leave.days)-Number(leave.paid_days):0)):leave.leave_type==='unpaid'?0:Number(leave.days||0);
 data.days=Math.max(0,paidDays);
 if(!old){const linkedExisting=await db.prepare("SELECT id FROM records WHERE module='leave_dues' AND company=? AND json_extract(data,'$.leave_id')=? LIMIT 1").bind(body.company,linked.id).first<any>();if(linkedExisting)throw Error('مستحقات هذه الإجازة مسجلة بالفعل؛ افتح السجل الحالي لتعديله');}
 data.net=Math.round((data.salary_basis/30*data.days+data.travel_amount+data.other_amount-data.deductions)*100)/100;

}}if(field.type==='advance'){if(linked.status!=='paid')throw Error('يجب توثيق صرف السلفة قبل تسجيل السداد');data.employee_id=JSON.parse(linked.data).employee_id;data.project_id=JSON.parse(linked.data).project_id||'';const repayments=(await db.prepare("SELECT id,data FROM records WHERE module='repayments'").all()).results.map((r:any)=>({...JSON.parse(r.data),id:r.id})).filter((r:any)=>r.advance_id===linked.id&&r.id!==old?.id);if(data.amount+repayments.reduce((n:number,r:any)=>n+Number(r.amount||0),0)>Number(JSON.parse(linked.data).amount)+.001)throw Error('السداد يتجاوز الرصيد المتبقي');}if(field.type==='employee'&&mod==='payroll'){const e=JSON.parse(linked.data);data.salary=Number(e.salary??e.total_monthly_salary??0);data.basic=Number(e.basic??e.basic_salary??0);data.housing=Number(e.housing??e.housing_allowance??0);data.transport=Number(e.transport??e.transport_allowance??0);
data.overtime=Math.round(Number(data.overtime_hours||0)*(data.salary*0.65/30/8*1.5)*100)/100;
data.net=Math.round((data.salary+Number(data.bonus||0)+Number(data.extra_allowance||0)+data.overtime-Number(data.deductions||0)-Number(data.absence_deduction||0)-Number(data.advance_deduction||0))*100)/100;
if(data.net<0)throw Error('صافي الراتب سالب');
const cents=x=>Math.round(Number(x||0)*100);
if(cents(data.cash_amount)+cents(data.bank_amount)!==cents(data.net))throw Error('مجموع الكاش والتحويل البنكي يجب أن يساوي صافي الراتب');
data.method=cents(data.cash_amount)>0&&cents(data.bank_amount)>0?'mixed':cents(data.cash_amount)>0?'cash':'bank';}}}
if(mod==='leave'&&data.leave_type==='annual'){
 const split=await calculateAnnualLeaveSplit(db,data.employee_id,body.company,Number(data.days||0),data.leave_payment,u);
 if(split){
  delete data.annual_balance_pending;
  Object.assign(data,{paid_days:split.paid_days,unpaid_days:split.unpaid_days,leave_payment:split.leave_payment,balance_deducted:split.balance_deducted});
 }else Object.assign(data,{annual_balance_pending:true,paid_days:0,unpaid_days:0,leave_payment:'paid',balance_deducted:false});
}
// Persist a compact historical snapshot from the canonical employee record,
// not from values supplied by the browser. Reviewable payout fields stay editable.
if(mod!=='employees'&&['leave','advances','warnings','resignations','returns','terminations','leave_dues','settlements','appointments','payroll'].includes(mod)&&data.employee_id){
 const employeeRecord=await db.prepare("SELECT id,company,data FROM records WHERE id=? AND module='employees' AND company=?").bind(data.employee_id,body.company).first<any>();
 if(!employeeRecord)throw Error('الموظف المختار غير موجود في الشركة');
 const employee=JSON.parse(employeeRecord.data);
 const snapshot={employee_id:employeeRecord.id,company:body.company,name:String(employee.name||''),code:String(employee.code||''),job:String(employee.job||''),department:String(employee.department||''),project_id:String(employee.project_id||''),manager:String(employee.manager||''),direct_manager_id:String(employee.direct_manager_id||''),manager_email:String(employee.manager_email||''),manager_phone:String(employee.manager_phone||''),identity:String(employee.identity||''),nationality:String(employee.nationality||''),hire_date:String(employee.hire_date||''),salary:Number(employee.salary||0),basic:Number(employee.basic||0),housing:Number(employee.housing||0),transport:Number(employee.transport||0),bank_amount:Number(employee.bank_amount||0),cash_amount:Number(employee.cash_amount||0),bank:String(employee.bank||''),iban:String(employee.iban||'')};
 snapshot.working_company=String(employee.working_company||body.company);
 if(!old||previous?.employee_id!==data.employee_id||!previous?.employee_snapshot)data.employee_snapshot=snapshot;
  data.direct_manager={name:snapshot.manager,email:snapshot.manager_email,phone:snapshot.manager_phone,directory_id:snapshot.direct_manager_id};
 if(employee.project_id){
  const project=await db.prepare("SELECT company,data FROM records WHERE module='projects' AND id=?").bind(employee.project_id).first<any>();
  if(project){
   const projectDetails=JSON.parse(project.data);
   const managerEmail=String(projectDetails.manager_email||'').trim().toLowerCase();
   const manager=(await db.prepare("SELECT data FROM records WHERE module='project_managers' AND company=?").bind(body.company).all()).results.map((r:any)=>JSON.parse(r.data)).find((r:any)=>String(r.email||'').trim().toLowerCase()===managerEmail);
   if(managerEmail){
    data.project_id=employee.project_id;
    data.project_manager={name:manager?.name||projectDetails.manager_name||'',email:managerEmail,phone:manager?.phone||'',project_name:projectDetails.name||''};
   }
  }
 }
 if(mod==='leave_dues'){
  if(!Number(data.salary_basis))data.salary_basis=snapshot.salary;
  data.net=Math.round((Number(data.salary_basis)/30*Number(data.days)+Number(data.travel_amount||0)+Number(data.other_amount||0)-Number(data.deductions||0))*100)/100;
  if(data.net<0)throw Error('صافي مستحقات الإجازة سالب');
 }
 if(mod==='settlements'){
  if(!data.monthly_salary)data.monthly_salary=snapshot.salary;
  if(!data.beneficiary_name)data.beneficiary_name=snapshot.name;
  if(!data.beneficiary_identity)data.beneficiary_identity=snapshot.identity;
  if(!data.bank_name)data.bank_name=snapshot.bank;
  if(!data.iban)data.iban=snapshot.iban;
 }
}
if(mod==='payroll'&&(Number(data.absence_days)>payrollMonthDays(data.month)||Number(data.overtime_hours)>300))throw Error('الغياب أو ساعات الإضافي تتجاوز الحدود');if(mod==='settlements'){data.net=Math.round((Number(data.amount)-Number(data.deductions))*100)/100;if(data.net<0)throw Error('الخصم يتجاوز المستحقات');}if(mod==='payroll'&&!old){
 const duplicate=await db.prepare("SELECT id FROM records WHERE module='payroll' AND company=? AND code=?").bind(body.company,`${data.employee_id}:${data.month}`).first();
 if(duplicate)throw Error('مسير الموظف لهذا الشهر موجود بالفعل؛ افتحه للتعديل بدل إنشاء سجل مكرر');
}
const id=old?.id||crypto.randomUUID();
const returnSyncUpdates:any[]=[];
const returnPayrollSync={updated:0,created:0,status:'none'};
if(mod==='returns'){
 if(!returnLeaveRecord)throw Error('اختر إجازة معتمدة لتسجيل المباشرة');
 const leaveData=JSON.parse(returnLeaveRecord.data||'{}');
 const existingReturn=await db.prepare("SELECT id FROM records WHERE module='returns' AND company=? AND code=? LIMIT 1").bind(body.company,String(data.leave_id)).first<any>();
 if(existingReturn&&String(existingReturn.id)!==String(id))throw Error('تم تسجيل مباشرة هذه الإجازة مسبقًا؛ افتح محضر المباشرة الموجود');
 if(leaveData.return_record_id&&String(leaveData.return_record_id)!==String(id))throw Error('الإجازة مرتبطة مسبقًا بمحضر مباشرة آخر');
 const employeeRecord=await db.prepare("SELECT id,data,revision FROM records WHERE id=? AND module='employees' AND company=?").bind(data.employee_id,body.company).first<any>();
 if(!employeeRecord)throw Error('تعذر الوصول إلى سجل الموظف المرتبط بالإجازة');
 const employeeData=JSON.parse(employeeRecord.data||'{}');
 const currentPayrollMonth=String(data.actual_return||'').slice(0,7);
 const paidPeriods=(await db.prepare("SELECT data FROM records WHERE module='leave' AND status IN ('approved','finance','paid') AND json_extract(data,'$.employee_id')=? AND json_extract(data,'$.leave_type') IN ('sick','annual_personal_day','umrah')").bind(data.employee_id).all()).results.map(row=>JSON.parse(row.data)).filter(period=>!period._deleted);
 const returnAttendance=returnPeriodAttendance(leaveData,data.actual_return,currentPayrollMonth,paidPeriods);
 if(!returnAttendance.valid)throw Error('لا يمكن احتساب المباشرة؛ تحقق من بداية الإجازة ونهايتها وتاريخ العودة الفعلي');
 const referenceSalary=Number(employeeData.salary||Number(employeeData.basic||0)+Number(employeeData.housing||0)+Number(employeeData.transport||0));
 const updatedLeave={...leaveData,return_record_id:id,return_status:'completed',actual_return:data.actual_return,return_recorded_at:now,return_recorded_by:u.email,return_last_updated_by:u.email,return_last_updated_at:now};
 returnSyncUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='leave' AND revision=? AND COALESCE(data::jsonb->>'return_record_id','') IN ('',?)")
 .bind(JSON.stringify(updatedLeave),now,mutation,returnLeaveRecord.id,returnLeaveRecord.revision,id));
 // Older returns must not overwrite a later actual return on the employee profile.
 if(!employeeData.last_return_date||String(employeeData.last_return_leave_id||'')===String(data.leave_id)||data.actual_return>=employeeData.last_return_date){
  const updatedEmployee={...employeeData,last_return_date:data.actual_return,last_return_leave_id:data.leave_id,last_return_absence_days:returnAttendance.absence_days,last_return_payable_days:returnAttendance.payable_days,last_return_absence_amount:salaryAbsenceDeduction(referenceSalary,returnAttendance.absence_days,currentPayrollMonth),last_return_payroll_month:currentPayrollMonth,employment_status:employeeData.employment_status==='terminated'||employeeData.employment_status==='inactive'?employeeData.employment_status:'active',employee_status:employeeData.employee_status==='terminated'||employeeData.employee_status==='inactive'?employeeData.employee_status:'active',return_recorded_at:now};
  returnSyncUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?")
   .bind(JSON.stringify(updatedEmployee),now,mutation,employeeRecord.id,employeeRecord.revision));
 }
 // The return-to-work event updates the current open payroll in the same transaction.
 // Approved, paid, and prior-month batches remain untouched.
 const month=String(data.actual_return).slice(0,7);
 const attendance=returnAttendance;
 const returnHistory=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND json_extract(data,'$.employee_id')=?) OR (module='employees' AND id=?)").bind(data.employee_id,data.employee_id).all()).results.map(parse);
 const afterReturnHistory=[...returnHistory.filter(r=>r.id!==id&&r.id!==returnLeaveRecord.id),
  {id:returnLeaveRecord.id,module:'leave',status:returnLeaveRecord.status,data:updatedLeave},
  {id,module:'returns',status:'completed',data:{...data,leave_id:returnLeaveRecord.id}}];
 const resetReturnReview=(prior:any)=>({split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null,
  manager_payroll_review_at:null,manager_payroll_review_by:null,manager_payroll_review_revision:null,
  projects_basket_approved_at:null,projects_basket_approved_by:null,projects_basket_revision:null,
  projects_preview_reviewed_at:null,projects_preview_reviewed_by:null,projects_preview_reviewed_revision:null,
  projects_preview_batch_revision:null,projects_preview_employee_revision:null,
  individual_finance_sent_at:null,individual_finance_sent_by:null,individual_finance_revision:null,
  individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,
  ...(prior.manager_projects_sent_at?{manager_projects_sent_at:null,manager_projects_sent_by:null,manager_projects_sent_revision:null,manager_projects_returned_at:now,manager_projects_returned_by:u.email,manager_projects_return_note:'تسجيل المباشرة؛ يلزم مراجعة الراتب من جديد'}:{}),
  needs_review:true});
 data.absence_days=attendance.absence_days;
 data.payable_days=attendance.payable_days;
 data.unpaid_leave_days=attendance.unpaid_leave_days;
 data.late_days=attendance.late_days;
 const workCompany=String(employeeData.working_company||body.company);
 const openBatches=(await db.prepare("SELECT * FROM records WHERE module='payroll_batches' AND company=?").bind(workCompany).all()).results;
 const monthlyBatch=openBatches.find((b:any)=>{const d=JSON.parse(b.data||'{}');return d.month===month&&!d.source_batch_id});
 const payrollRows=(await db.prepare("SELECT * FROM records WHERE module='payroll'").all()).results;
 const matched=payrollRows.filter((r:any)=>{const d=JSON.parse(r.data||'{}');return String(d.employee_id)===String(data.employee_id)&&String(d.month)===month});
 const current=matched.find((r:any)=>monthlyBatch&&JSON.parse(r.data||'{}').batch_id===monthlyBatch.id);
 data.payroll_sync_month=month;
 // Reconcile the month of actual attendance; never rewrite a different (current) payroll month.
 if(monthlyBatch&&['draft','manager_review','projects_review'].includes(monthlyBatch.status)&&current&&current.status!=='paid'&&!JSON.parse(current.data||'{}').paid_at){
  const prior=JSON.parse(current.data||'{}');
  if(prior.excluded){
   data.payroll_sync_status='excluded_needs_restore';returnPayrollSync.status='excluded_needs_restore';
  }else{
   const monthlySalary=Number(prior.basic||0)+Number(prior.housing||0)+Number(prior.transport||0);
   let payrollDays=attendance.absence_days;
   let automaticDays=payrollDays;
   if(isFullyPaidLeave(leaveData.leave_type)){
    const history=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND json_extract(data,'$.employee_id')=?) OR (module='employees' AND id=?)").bind(data.employee_id,data.employee_id).all()).results.map(parse);
    const otherHistory=history.filter(r=>r.id!==id&&r.id!==returnLeaveRecord.id);
    automaticDays=payrollAttendanceFromRecords([...otherHistory,{id:returnLeaveRecord.id,module:'leave',status:returnLeaveRecord.status,data:updatedLeave}],data.employee_id,month).absence_days;
    const tracked=Number(prior.return_absence_days??(prior.return_to_work_at?prior.absence_days:0));
    payrollDays=Math.min(payrollMonthDays(month),automaticDays+Math.max(0,Number(prior.absence_days||0)-tracked));
   }
   const newAbsenceDeduction=salaryAbsenceDeduction(monthlySalary,payrollDays,month);
   const newNet=Math.round((monthlySalary+Number(prior.bonus||0)+Number(prior.extra_allowance||0)+Number(prior.overtime||0)-newAbsenceDeduction-Number(prior.advance_deduction||0)-Number(prior.deductions||0)-Number(prior.scheduled_deduction||0))*100)/100;
   if(newNet<0)throw Error('الخصومات تتجاوز المستحق بعد المباشرة؛ يلزم تصحيح المسير');
   const bank=Math.max(0,Number(prior.bank_amount||0));
   const updated={...prior,...resetReturnReview(prior),employment_status:'active',return_to_work_at:data.actual_return,return_record_id:id,
    cost_project_id:employeeData.project_id||prior.project_id||'',
    absence_days:payrollDays,return_absence_days:automaticDays,absence_deduction:newAbsenceDeduction,
    return_payable_days:payrollMonthDays(month)-payrollDays,return_unpaid_leave_days:attendance.unpaid_leave_days,
    return_late_days:attendance.late_days,net:newNet,bank_amount:bank,cash_amount:Math.round(Math.max(0,newNet-bank)*100)/100,
    split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,
    reviewed_by:null,reviewed_at:null,
    review_reason:[prior.review_reason,'اعتماد مباشرة الموظف؛ يلزم مراجعة حضور الشهر وتوزيع الراتب'].filter(Boolean).join('؛ ')};
   returnSyncUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=?")
    .bind(JSON.stringify(updated),now,mutation,current.id,current.revision));
   returnPayrollSync.updated++;returnPayrollSync.status='updated';
   data.payroll_sync_status='updated';
  }
 }else if(monthlyBatch&&monthlyBatch.status==='draft'&&!payrollReturnHold(afterReturnHistory,data.employee_id,month)&&!matched.some((r:any)=>!JSON.parse(r.data||'{}').excluded)){
  const basic=Number(employeeData.basic??employeeData.basic_salary??0);
  const housing=Number(employeeData.housing??employeeData.housing_allowance??0);
  const transport=Number(employeeData.transport??employeeData.transport_allowance??0);
  const salary=Math.round(Number(employeeData.salary??employeeData.total_monthly_salary??basic+housing+transport)*100)/100;
  const loans=(await db.prepare("SELECT * FROM records WHERE module='advances' AND status='paid'").all()).results.map((r:any)=>({...r,data:JSON.parse(r.data||'{}')})).filter((r:any)=>!r.data._deleted);
  const repayments=(await db.prepare("SELECT * FROM records WHERE module='repayments'").all()).results;
  const sums=new Map();
  for(const r of repayments){const d=JSON.parse(r.data||'{}');if(!d._deleted)sums.set(d.advance_id,(sums.get(d.advance_id)||0)+advanceCents(d.amount));}
  const allocations=calculateScheduledAdvances({loans,sums},data.employee_id,month,Math.max(0,advanceCents(salary)-advanceCents(salaryAbsenceDeduction(salary,attendance.absence_days,month))));
  const loanDeduction=allocations.reduce((n:number,a:any)=>n+advanceCents(a.amount),0)/100;
  const employeePayrollId=crypto.randomUUID();
  const line={batch_id:monthlyBatch.id,employee_id:data.employee_id,source_company:body.company,working_company:workCompany,month,
   employee_name:employeeData.name||'',employee_number:employeeData.code||employeeRecord.id,
   employment_status:'active',project_id:employeeData.project_id||'',cost_company:workCompany,cost_project_id:employeeData.project_id||'',
   manager_reviewed:false,manager_notes:'',basic,housing,transport,salary,bonus:0,extra_allowance:0,overtime_hours:0,overtime:0,
   absence_days:attendance.absence_days,absence_deduction:salaryAbsenceDeduction(salary,attendance.absence_days,month),return_payable_days:attendance.payable_days,return_unpaid_leave_days:attendance.unpaid_leave_days,return_late_days:attendance.late_days,advance_deduction:loanDeduction,advance_allocations:allocations,deductions:0,
   net:Math.round((salary-salaryAbsenceDeduction(salary,attendance.absence_days,month)-loanDeduction)*100)/100,cash_amount:0,bank_amount:0,split_confirmed:false,excluded:false,
   exception_note:'',needs_review:false,review_reason:'أضيف إلى المسير بعد تسجيل المباشرة؛ راجع استحقاق الشهر والغياب والسلف والتوزيع',
   notes:'',method:'bank',return_to_work_at:data.actual_return,return_record_id:id,
   added_to_batch_at:now,added_to_batch_by:u.email,added_reason:'approved_return_to_work'};
  const batchData=JSON.parse(monthlyBatch.data||'{}');
  returnSyncUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll_batches' AND revision=? AND status='draft'")
    .bind(JSON.stringify({...batchData,employee_count:Number(batchData.employee_count||0)+1}),now,mutation,monthlyBatch.id,monthlyBatch.revision));
  returnSyncUpdates.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) SELECT ?,'payroll',?,?,?,'draft',1,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM records WHERE module='payroll' AND data::jsonb->>'employee_id'=? AND data::jsonb->>'month'=? AND COALESCE(data::jsonb->>'excluded','false')<>'true')")
    .bind(employeePayrollId,workCompany,data.employee_id+':'+month+':'+monthlyBatch.id,JSON.stringify(line),u.email,now,now,mutation,data.employee_id,month));
  returnPayrollSync.created++;returnPayrollSync.status='created';data.payroll_sync_status='created';
 }else{
  data.payroll_sync_status=monthlyBatch?monthlyBatch.status==='paid'?'paid_batch_unchanged':monthlyBatch.status==='draft'?'excluded_needs_restore':'requires_payroll_return_to_draft':'next_payroll_generation';
  returnPayrollSync.status=data.payroll_sync_status;
 }
 // A late return can release an earlier open month; never silently reuse the
 // prior review on that month. Attendance synchronization recalculates the exact
 // historical month before another approval, without touching paid rows.
 for(const row of payrollRows){
  const prior=JSON.parse(row.data||'{}');
  if(prior.employee_id!==data.employee_id||prior.month===month||prior.month<leaveData.start.slice(0,7)||prior.month>month||prior.excluded||prior._deleted||prior._archived||prior.paid_at||row.status==='paid')continue;
  const batch=openBatches.find((b:any)=>b.id===prior.batch_id);
  if(!batch||!['draft','manager_review','projects_review'].includes(batch.status)||payrollReturnHold(afterReturnHistory,data.employee_id,prior.month))continue;
  const updated={...prior,...resetReturnReview(prior),review_reason:[prior.review_reason,'اعتماد مباشرة الموظف؛ يلزم مراجعة حضور الشهر وتوزيع الراتب'].filter(Boolean).join('؛ ')};
  returnSyncUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.status IN ('draft','manager_review','projects_review'))").bind(JSON.stringify(updated),now,mutation,row.id,row.revision,batch.id));
  returnPayrollSync.updated++;
 }
}

const centsOf=(value:any)=>Math.round(Number(value||0)*100);
const salaryFieldsChanged=mod==='employees'&&Boolean(old)&&(['basic','housing','transport','salary','bank_amount','cash_amount'].some(k=>centsOf(previous?.[k])!==centsOf(data[k]))||String(previous?.payment_method||'')!==String(data.payment_method||''));
const changingWorkingCompany=mod==='employees'&&Boolean(old)&&canonicalCompany(previous?.working_company||old.company)!==canonicalCompany(data.working_company||body.company);
const linkedPayrollUpdates:any[]=[];
const synchronizedMonths:string[]=[];
if(mod==='employees'&&old&&!changingWorkingCompany){
 const calculateScheduled=salaryFieldsChanged?await scheduledDeductionContext(db):null;
 const salaryLoans=salaryFieldsChanged?(await db.prepare("SELECT * FROM records WHERE module='advances' AND status='paid'").all()).results.map(parse).filter((r:any)=>!r.data._deleted):[];
 const salaryRepayments=salaryFieldsChanged?(await db.prepare("SELECT * FROM records WHERE module='repayments'").all()).results.map(parse).filter((r:any)=>!r.data._deleted):[];
 const salaryLoanSums=new Map();for(const p of salaryRepayments)salaryLoanSums.set(p.data.advance_id,(salaryLoanSums.get(p.data.advance_id)||0)+advanceCents(p.data.amount));
 const active=(await db.prepare("SELECT * FROM records WHERE module='payroll_batches'").all()).results;
 const batches=new Map(active.map((r:any)=>[r.id,r]));
 const rows=(await db.prepare("SELECT * FROM records WHERE module='payroll'").all()).results;
 for(const r of rows){
  const d=JSON.parse(r.data||'{}');
  if(d.employee_id!==old.id||d.excluded||d._deleted||d._archived||d.paid_at||r.status==='paid')continue;
  const batch:any=batches.get(d.batch_id);
  if(!batch){if(!salaryFieldsChanged)continue;throw Error('تعذر تحديد مسير الرواتب المرتبط بالموظف، يرجى مراجعة المالية');}
  if(batch.status==='paid'||(!salaryFieldsChanged&&!['draft','manager_review'].includes(batch.status)))continue;
  if(!['draft','manager_review'].includes(batch.status))throw Error('تغيير الراتب يتطلب إعادة مسير '+(JSON.parse(batch.data||'{}').month||'')+' إلى مرحلة التجهيز أو مراجعة مدراء المشاريع قبل حفظه');
  const identityPatch={employee_name:data.name||d.employee_name,employee_number:data.code||d.employee_number,job:data.job||data.job_title||'',job_title:data.job||data.job_title||'',employment_status:data.employment_status||data.employee_status||d.employment_status};
  const identityChanged=Object.entries(identityPatch).some(([key,value])=>String(d[key]??'')!==String(value??''));
  const masterProject=String(data.project_id||'');
  const oldProject=String(d.project_id||'');
  const projectChanged=!oldProject&&Boolean(masterProject);
  const allocations=Array.isArray(d.cost_allocations)?d.cost_allocations:[];
  const manualCost=Boolean(d.cost_project_override)||(!d.employee_allocation_inherited&&(allocations.length>1||allocations.some((part:any)=>String(part.project_id||'')!==String(d.cost_project_id||oldProject))));
  const distributionChanged=!oldProject&&!manualCost&&Boolean(masterProject);
  // A submitted/basket/finance payroll must be returned explicitly before changing its cost allocation.
  if(!salaryFieldsChanged&&(projectChanged||distributionChanged)&&(d.manager_projects_sent_at||d.projects_basket_approved_at||individualFinanceReserved({data:d})))continue;
  const projectPatch=(projectChanged||distributionChanged)?{project_id:masterProject,project_name:data.project_name||'',project_number:data.project_number||'',...(manualCost?{}:{cost_project_id:masterProject,cost_project_name:data.project_name||'',employee_allocation_inherited:Boolean(data.cost_allocations?.length),cost_allocations:data.cost_allocations?.length?data.cost_allocations:masterProject?[{project_id:masterProject,percent:100}]:[]}),employee_project_synced_at:now}: {};
  if((projectChanged||distributionChanged)&&!salaryFieldsChanged){
   const revised={...d,...projectPatch,...identityPatch,split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null,needs_review:true,review_reason:[d.review_reason,'تغير مشروع الموظف؛ يلزم إعادة المراجعة'].filter(Boolean).join('؛ ')};
   linkedPayrollUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.status IN ('draft','manager_review'))").bind(JSON.stringify(revised),now,mutation,r.id,r.revision,batch.id));
   linkedPayrollUpdates.push(db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,r.id,'payroll_employee_project_sync',now,JSON.stringify({employee_id:old.id,month:d.month,from_project:oldProject,to_project:masterProject,manual_cost_preserved:manualCost,requires_review:true}),r.id,mutation));
   synchronizedMonths.push(d.month||JSON.parse(batch.data||'{}').month||'');
   continue;
  }
  if(!salaryFieldsChanged){
   if(!identityChanged)continue;
   const net=Number(d.net),bank=bankAfterAdvance(Number(data.bank_amount??d.bank_amount??0),net,d.advance_deduction);
   if(!Number.isFinite(net)||!Number.isFinite(bank))throw Error('مبالغ المسير غير صالحة');
   if(centsOf(bank)===centsOf(d.bank_amount)&&Math.max(0,centsOf(net)-centsOf(bank))===centsOf(d.cash_amount)&&!identityChanged)continue;
  }
  const base=salaryFieldsChanged?Number(data.basic):Number(d.basic),housing=salaryFieldsChanged?Number(data.housing):Number(d.housing),transport=salaryFieldsChanged?Number(data.transport):Number(d.transport),salary=salaryFieldsChanged?Number(data.salary):Number(d.salary);
  const hours=Number(d.overtime_hours||0),bonus=Number(d.bonus||0),additional=Number(d.extra_allowance||0);
  const overtime=salaryFieldsChanged?Math.round(hours*(salary*0.65/30/8*1.5)*100)/100:Number(d.overtime||0);
  const absence=salaryFieldsChanged?salaryAbsenceDeduction(salary,Number(d.absence_days||0),d.month):Number(d.absence_deduction||0);
  let bank=Math.max(0,Number(data.bank_amount??d.bank_amount??0));
  // Recalculate advances against the available wage, then recover from cash and bank if needed.
  const beforeLoans=salary+bonus+additional+overtime-absence-Number(d.deductions||0);
  const advances=salaryFieldsChanged?calculatePayrollAdvances({loans:salaryLoans,payments:salaryRepayments,sums:salaryLoanSums},old.id,d.month,Math.max(0,centsOf(beforeLoans)),d.unscheduled_advance_deduction):d.advance_allocations||[];
  const advanceDeduction=salaryFieldsChanged?advances.reduce((total:number,part:any)=>total+centsOf(part.amount),0)/100:Number(d.advance_deduction||0);
  const beforeScheduled=(centsOf(beforeLoans)-centsOf(advanceDeduction))/100;
  bank=bankAfterAdvance(bank,beforeScheduled,advanceDeduction);
  const scheduled=salaryFieldsChanged?calculateScheduled!(old.id,d.month,beforeScheduled,bank):{scheduled_deduction:d.scheduled_deduction||0,scheduled_deduction_allocations:d.scheduled_deduction_allocations||[]};
  const net=salaryFieldsChanged?(centsOf(beforeScheduled)-centsOf(scheduled.scheduled_deduction))/100:Number(d.net);
  if(!Number.isFinite(net)||!Number.isFinite(bank))throw Error('مبالغ المسير غير صالحة');
  const paymentConflict=net<0||centsOf(bank)>centsOf(net);
  const cash=Math.max(0,centsOf(net)-centsOf(bank))/100;
  const revised={...d,...projectPatch,...identityPatch,basic:base,housing,transport,salary,overtime,absence_deduction:absence,advance_allocations:advances,advance_deduction:advanceDeduction,...scheduled,net,bank_amount:bank,cash_amount:cash,method:bank===0&&cash>0?'cash':cash>0?'mixed':'bank',
    split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,
    reviewed_by:null,reviewed_at:null,needs_review:true,
    review_reason:[d.review_reason,'تغير الراتب أو توزيع الصرف من سجل الموظفين؛ يلزم إعادة المراجعة',paymentConflict?'الكاش غير كافٍ أو الصافي سالب؛ يجب تصحيح توزيع الصرف قبل الاعتماد':''].filter(Boolean).join('؛ '),
    employee_salary_synced_at:now,employee_salary_synced_by:u.email,employee_salary_source_revision:old.revision+1};
  linkedPayrollUpdates.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.status IN ('draft','manager_review'))")
    .bind(JSON.stringify(revised),now,mutation,r.id,r.revision,batch.id));
  linkedPayrollUpdates.push(db.prepare("INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)")
    .bind(crypto.randomUUID(),u.email,r.id,'payroll_salary_sync',now,JSON.stringify({employee_id:old.id,month:d.month,old_basic:d.basic,new_basic:base,old_salary:d.salary,new_salary:salary,old_net:d.net,new_net:net,old_bank:d.bank_amount,new_bank:bank,old_cash:d.cash_amount,new_cash:cash,requires_review:true}),r.id,mutation));
  synchronizedMonths.push(d.month||JSON.parse(batch.data||'{}').month||'');
 }
 if(salaryFieldsChanged)data._last_salary_change={at:now,by:u.email,from_basic:previous?.basic,to_basic:data.basic,from_salary:previous?.salary,to_salary:data.salary,synchronized_payroll_months:synchronizedMonths};
}
if(mod==='projects'&&!old){
 const serial=await db.prepare("SELECT nextval('hr.project_code_seq')::text AS code").first<any>();
 if(!serial?.code||!/^\d{4,8}$/.test(String(serial.code)))throw Error('تعذر توليد رمز تسلسلي للمشروع');
 data.code=String(serial.code);
}
// Allocate one database-backed serial for every newly saved HR form. The sequence is
// shared across modules so concurrent writes cannot reuse a document number.
// Existing records retain their original references; business keys (leave id, payroll
// period, employee number) continue to serve their existing lookup semantics.
if(old){
 const originalNo=String(previous?.document_no||'').trim();
 if(originalNo)data.document_no=originalNo;
 if(['appointments','employees'].includes(mod)&&!originalNo){
  const serial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
  if(!serial||!/^\d{4,12}$/.test(String(serial)))throw Error('تعذر توليد رقم النموذج');
  data.document_no=(mod==='employees'?'EMP':'APT')+'-'+saudiDate().slice(0,4)+'-'+String(serial).padStart(6,'0');
 }
}else{
 const serial=(await db.prepare("SELECT nextval('hr.project_code_seq')::text AS serial").first<any>())?.serial;
 if(!serial||!/^\d{4,12}$/.test(String(serial)))throw Error('تعذر توليد رقم النموذج؛ أعد المحاولة');
 const prefix=({work_suspensions:'SUS',appointments:'APT',leave:'LEV',advances:'ADV',warnings:'WRN',resignations:'RES',returns:'RTW',leave_dues:'LDU',settlements:'SET',terminations:'TER',repayments:'RPA',payroll:'PAY',payroll_batches:'PBA',employees:'EMP',projects:'PRJ',project_managers:'MGR',company_profiles:'CMP',vehicles:'VEH',office_rents:'RENT'} as Record<string,string>)[mod]||'HR';
 data.document_no=prefix+'-'+saudiDate().slice(0,4)+'-'+String(serial).padStart(6,'0');
}
if(directReview)data.return_review=markReturnedRequestReviewed(returnedRecord,u,now);
const code=mod==='office_rents'?`${body.company}:${data.contract_no}:${data.start}`:mod==='warnings'&&data.warning_type!=='notice'?data.employee_id+':'+data.sequence:['returns','leave_dues'].includes(mod)?data.leave_id:mod==='company_profiles'?body.company:mod==='payroll'?`${data.employee_id}:${data.month}`:data.code||null;
const employeeInsertSql=[
 "INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation)",
 "SELECT ?, 'employees', ?, next_code.code,",
 "replace(?::text, '\"code\":\"AUTO\"', '\"code\":\"' || next_code.code || '\"')::jsonb::text,",
 "'draft', 1, ?, ?, ?, ?",
 "FROM (SELECT (COALESCE(MAX(CASE WHEN code ~ '^[0-9]{1,12}$'",
 "THEN code::bigint END),70000)+1)::text AS code",
 "FROM records WHERE module='employees') next_code RETURNING code"
].join(' ');
const stmt=old
 ?db.prepare(mod==='returns'?'UPDATE records SET company=?,data=?,code=?,status=\'completed\',revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?':'UPDATE records SET company=?,data=?,code=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?')
   .bind(body.company,JSON.stringify(data),code,now,mutation,id,old.revision)
 :mod==='employees'
  ?db.prepare(employeeInsertSql).bind(id,body.company,JSON.stringify(data),u.email,now,now,mutation)
  :db.prepare('INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id,mod,body.company,code,JSON.stringify(data),mod==='returns'?'completed':'draft',1,u.email,now,now,mutation);
const result=await db.transaction(async()=>{
 if(changingWorkingCompany)synchronizedMonths.push(...await syncWorkingCompanyDrafts(db,old,previous,data,body.company,u.email,now,mutation,salaryFieldsChanged));
 // Renaming a contract cost center updates only that record's employee labels.
 // Other contracts and their cost centers remain independent, even in a legacy group.
 if(mod==='projects'&&old&&(String(previous?.name)!==String(data.name)||String(previous?.project_number||'')!==String(data.project_number||''))){
  if(previous?._project_group_id&&u.role!=='admin'&&String(previous?.name)!==String(data.name))throw Error('تعديل اسم المشروع من صلاحيات المدير العام؛ يمكن تعديل بيانات مركز التكلفة الأخرى دون تغيير الاسم');
  await db.prepare("UPDATE records SET data=(data::jsonb || jsonb_build_object('project_name',?::text,'project_number',?::text))::text,revision=revision+1,updated_at=?,mutation=? WHERE module='employees' AND json_extract(data,'$.project_id')=? AND COALESCE(data::jsonb->>'_deleted','false')<>'true' AND COALESCE(data::jsonb->>'_archived','false')<>'true' AND (data::jsonb->>'project_name' IS DISTINCT FROM ?::text OR data::jsonb->>'project_number' IS DISTINCT FROM ?::text)").bind(String(data.name||''),String(data.project_number||''),now,mutation,old.id,String(data.name||''),String(data.project_number||'')).run();
 }
 const managerFieldsChanged=mod==='employees'&&old&&['manager','manager_email','manager_phone','direct_manager_id','delegated_manager_email','_manager_assignment_excluded'].some(k=>String(previous?.[k]??'')!==String(data[k]??''));
 const managerUpdates=managerFieldsChanged?await pendingManagerUpdates(db,[{record:old,data}],now,mutation):[];
 const result=await db.batch([...returnSyncUpdates,stmt,...linkedPayrollUpdates,...managerUpdates,db.prepare('INSERT INTO audit SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)').bind(crypto.randomUUID(),u.email,id,directReview?'returned_request_reviewed':old?'update':'create',now,JSON.stringify({module:mod,company:body.company,leave_id:mod==='returns'?data.leave_id:undefined,actual_return:mod==='returns'?data.actual_return:undefined,return_payroll_sync:mod==='returns'?returnPayrollSync:undefined,salary_changed:salaryFieldsChanged,synced_payroll_count:synchronizedMonths.length,...(transferringEmployee?{transfer_from:old.company,transfer_to:body.company,historical_records_preserved:true,linked_account_review_required:linkedAccount}:{})}),id,mutation)]);if(returnSyncUpdates.some((_:any,i:number)=>!result[i]?.meta?.changes)||!result[returnSyncUpdates.length]?.meta?.changes||linkedPayrollUpdates.some((_:any,i:number)=>i%2===0&&!result[returnSyncUpdates.length+1+i]?.meta?.changes)||managerUpdates.some((_:any,i:number)=>result[returnSyncUpdates.length+1+linkedPayrollUpdates.length+i]?.meta?.changes!==1))throw Error('تغير سجل الموظف أو المعاملة أثناء الحفظ؛ حدّث الصفحة وأعد المحاولة');return result;});return json({ok:true,id,...(mod==='employees'&&!old?{employee_code:result[0]?.results?.[0]?.code}:{}),payroll_synced:synchronizedMonths.length,return_payroll_sync:mod==='returns'?returnPayrollSync:undefined,company_transferred:transferringEmployee,linked_account_review_required:linkedAccount});}catch(e:any){return json({error:['401','403'].includes(e.message)?'غير مصرح':e.constraint_name==='hr_personal_day_employee_year' || e.message?.includes('hr_personal_day_employee_year')?'يوجد طلب يوم شخصي لهذا الموظف في السنة الميلادية المحددة':e.message?.includes('UNIQUE')?'الرقم أو السجل موجود مسبقًا':e.message||'تعذر الحفظ'},['401','403'].includes(e.message)?Number(e.message):400);}}


