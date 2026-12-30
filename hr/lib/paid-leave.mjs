import {employeeStatusAt} from './employee-inactive-cutoff.mjs';
import {employeeOnLeave,isReturnEligibleLeave,payrollReturnHold,payrollReturnHoldForMonth,manualSalaryHold} from './return-to-work.mjs';

export const isFullyPaidLeave=type=>type==='sick'||type==='annual_personal_day'||type==='umrah';

export function approvedPaidLeaves(records,month) {
 return records.filter(r=>r.module==='leave'&&isReturnEligibleLeave(r)&&isFullyPaidLeave(r.data.leave_type)
  &&r.data.start&&r.data.end&&r.data.start.slice(0,7)<=month&&r.data.end.slice(0,7)>=month);
}

const activeStatus=s=>['active','نشط','على رأس العمل','علي راس العمل'].includes(String(s||'').trim());
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
// Server-owned employment cutoff; a draft/proposed last day is never a payroll decision.
export function resignationPayrollInfo(employee,month=''){
 const f=employee?.data?.resignation_final;
 if(!f||typeof f.id!=='string'||!f.id||!day(f.date)||!f.at||!f.by)return {due:false,ended:false,date:null,id:null,previous_status:null};
 const valid=/^\d{4}-(0[1-9]|1[0-2])$/.test(month);
 return {due:valid&&month===f.date.slice(0,7),ended:valid&&month>f.date.slice(0,7),date:f.date,id:f.id,previous_status:f.previous_status};
}
const validDecision=(r,id)=>r.module==='work_suspensions'&&['approved','completed'].includes(r.status)&&r.data?.employee_id===id&&!r.data?._deleted&&!r.data?._archived&&day(r.data?.start_date);
export function activeSuspension(records,id,today=new Date(Date.now()+10800000).toISOString().slice(0,10)){
 return records.filter(r=>validDecision(r,id)&&r.status==='approved'&&r.data.start_date<=today).sort((a,b)=>b.data.start_date.localeCompare(a.data.start_date)||String(a.id).localeCompare(String(b.id)))[0];
}
// Employee status is derived immediately on reads; the matching persisted changes are audited on approval/lift.
export function effectiveSuspensionEmployee(employee,records,today){
 const d=employee?.data;
 if(!d||employee.module!=='employees'||d._deleted||d._archived||['terminated','منتهي الخدمة'].includes(String(d.employment_status||d.employee_status||'')))return employee;
 if(resignationPayrollInfo(employee).date)return {...employee,status:'inactive',data:{...d,employment_status:'inactive',employee_status:'inactive'}};
 const active=activeSuspension(records,employee.id,today);
 if(active){
  const previous=d.suspension_status_previous||{status:employee.status,employment_status:d.employment_status||null,employee_status:d.employee_status||null};
  return {...employee,status:'inactive',data:{...d,employment_status:'inactive',employee_status:'inactive',suspension_status_id:active.id,suspension_status_start:active.data.start_date,suspension_status_previous:previous}};
 }
 if(d.suspension_status_id&&d.suspension_status_previous){
  const prior=d.suspension_status_previous;
  const updated={...d,employment_status:prior.employment_status||prior.employee_status||'active',employee_status:prior.employee_status||prior.employment_status||'active'};
  delete updated.suspension_status_id;delete updated.suspension_status_start;delete updated.suspension_status_previous;
  return {...employee,status:prior.status||'active',data:updated};
 }
 return employee;
}
// Period-specific eligibility preserves final earned wages, excludes fully suspended months,
// and retains paid historical decisions and completed intervals without retroactive changes.
export function suspensionPayrollInfo(employee,records=[],month=''){
 if(!employee?.data||!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month))return {affected:false,eligible:false,due:false};
 const start=Date.parse(month+'-01'),end=Date.UTC(new Date(start).getUTCFullYear(),new Date(start).getUTCMonth()+1,1);
 const suspended=new Set(),unpaid=new Set();
 let open=false,hasKnown=false;
 for(const r of records){
  if(!validDecision(r,employee.id))continue;
  const d=r.data,cutoff=d.salary_treatment==='through_last_work_day'&&day(d.last_work_day)&&d.last_work_day<d.start_date;
  const from=cutoff?Date.parse(d.last_work_day)+86400000:Date.parse(d.start_date);
  const until=r.status==='approved'?end:Date.parse(d.resume_date||String(d.resumed_at||'').slice(0,10));
  if(!Number.isFinite(until))continue;
  hasKnown=true;
  if(until<from)continue;
  if(r.status==='approved'&&from<end)open=true;
  for(let t=Math.max(start,from);t<Math.min(end,until);t+=86400000){suspended.add(t);if(cutoff||d.salary_treatment==='unpaid')unpaid.add(t);}
 }
 const affected=suspended.size>0;
 return {affected,eligible:affected&&unpaid.size<(end-start)/86400000,due:affected&&open&&unpaid.size<(end-start)/86400000,hasKnown};
}
export function eligibleForPayroll(employee,paidEmployeeIds,records=[],month='') {
 const data=employee?.data;
 if(!data||data._deleted||data._archived||data.manager_profile_pending_finance===true||manualSalaryHold(employee))return false;
 const returnHold=Object.prototype.hasOwnProperty.call(employee,'payroll_return_hold')?payrollReturnHoldForMonth(employee.payroll_return_hold,month):payrollReturnHold(records,employee.id,month);
 if(returnHold)return false;
 const resignation=resignationPayrollInfo(employee,month);
 if(resignation.ended)return false;
 // Only the approved resignation month remains eligible after the master becomes inactive.
 if(resignation.due)return true;
 const status=String(resignation.date&&month<resignation.date.slice(0,7)?resignation.previous_status:employeeStatusAt(employee,month)).trim();
 if(['terminated','منتهي الخدمة'].includes(status))return false;
 const period=suspensionPayrollInfo(employee,records,month);
 if(period.affected)return period.eligible;
 const previous=data.suspension_status_previous;
 return activeStatus(status)||Boolean(period.hasKnown&&previous&&activeStatus(previous.employment_status||previous.employee_status||previous.status))
  ||(employeeOnLeave(employee)&&paidEmployeeIds.has(employee.id));
}

// An explicit, row-specific exception authorizes only a verified earned wage
// through the last day worked. It neither reactivates employment nor lifts a suspension.
export function earnedSuspensionAuthorization(row,employee,paidEmployeeIds,records=[],month='',allowProjection=false){
 const d=row?.data||{},a=d.finance_earned_due_authorization;
 if(!a||typeof a.audit_id!=='string'||!a.audit_id||a.payroll_id!==row.id||a.employee_id!==d.employee_id||a.month!==month||d.month!==month||
    !Number.isSafeInteger(a.net_cents)||a.net_cents<=0||a.net_cents!==Math.round(Number(d.net)*100)||
    a.absence_days!==Number(d.absence_days)||a.absence_deduction_cents!==Math.round(Number(d.absence_deduction)*100)||
    !d.split_confirmed||!Array.isArray(d.suspension_parts)||d.suspension_parts.length!==1||Number(d.suspension_pending_days)!==0)return false;
 const part=d.suspension_parts[0];
 if(part.suspension_id!==a.suspension_id||part.last_work_day!==a.last_work_day||part.salary_treatment!=='through_last_work_day'||part.resume_date!==null||Number(part.days)!==Number(d.suspension_unpaid_days))return false;
 if(!employee?.data)return allowProjection&&row.payroll_suspension_due===true&&row.payroll_employee_eligible===true;
 const ed=employee.data,status=String(ed.employment_status||ed.employee_status||employee.status||'').trim();
 if(!['inactive','غير نشط','موقوف','suspended'].includes(status)||ed._deleted||ed._archived||manualSalaryHold(employee)||ed.manager_profile_pending_finance===true||
    ed.suspension_status_id!==a.suspension_id)return false;
 const decision=records.find(r=>r.module==='work_suspensions'&&r.id===a.suspension_id);
 if(!decision)return allowProjection&&row.payroll_suspension_due===true&&row.payroll_employee_eligible===true;
 return decision.status==='approved'&&!decision.data?._deleted&&!decision.data?._archived&&decision.revision===a.suspension_revision&&
   decision.data.employee_id===d.employee_id&&decision.data.last_work_day===a.last_work_day&&decision.data.start_date===part.start_date&&
   decision.data.salary_treatment==='through_last_work_day'&&suspensionPayrollInfo(employee,records,month).due&&
   eligibleForPayroll(employee,paidEmployeeIds,records,month);
}
// Stop and inactive employment stay outside Finance except a recorded earned-wage
// exception on the exact payroll line and amount. Fully paid leave policy is unchanged.
export function financeHandoffActive(row,employee,paidEmployeeIds,records=[],month='',allowProjection=false){
 const d=row?.data||{};
 if(!row?.id||d.excluded||d._deleted||d._archived||d.paid_at||row.status==='paid'||row.payroll_return_hold||row.payroll_employee_eligible===false||d.salary_hold_active===true)return false;
 const resignation=resignationPayrollInfo(employee,month);
 if(resignation.ended)return false;
 if(resignation.due)return d.resignation_id===resignation.id&&d.resignation_last_day===resignation.date&&eligibleForPayroll(employee,paidEmployeeIds,records,month);
 if(!employee?.data&&row.payroll_resignation_due===true)return allowProjection&&row.payroll_employee_eligible===true&&Boolean(d.resignation_id&&day(d.resignation_last_day)&&d.resignation_last_day.slice(0,7)===month);
 if(d.finance_earned_due_authorization&&earnedSuspensionAuthorization(row,employee,paidEmployeeIds,records,month,allowProjection))return true;
 if(row.payroll_suspension_due)return false;
 if(!employee?.data)return row.payroll_employee_eligible===true;
 if(employee.data._deleted||employee.data._archived||manualSalaryHold(employee)||activeSuspension(records,employee.id)||employee.data.suspension_status_id)return false;
 const status=String(resignation.date&&month<resignation.date.slice(0,7)?resignation.previous_status:employeeStatusAt(employee,month)||employee.status||'').trim();
 return (activeStatus(status)||(employeeOnLeave(employee)&&paidEmployeeIds.has(employee.id)))&&eligibleForPayroll(employee,paidEmployeeIds,records,month);
}
