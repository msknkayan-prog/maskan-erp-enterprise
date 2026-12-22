import {employeeOnLeave,isReturnEligibleLeave,payrollReturnHold,payrollReturnHoldForMonth,manualSalaryHold} from './return-to-work.mjs';

export const isFullyPaidLeave=type=>type==='sick'||type==='annual_personal_day'||type==='umrah';

export function approvedPaidLeaves(records,month) {
 return records.filter(r=>r.module==='leave'&&isReturnEligibleLeave(r)&&isFullyPaidLeave(r.data.leave_type)
  &&r.data.start&&r.data.end&&r.data.start.slice(0,7)<=month&&r.data.end.slice(0,7)>=month);
}

const activeStatus=s=>['active','نشط','على رأس العمل','علي راس العمل'].includes(String(s||'').trim());
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const validDecision=(r,id)=>r.module==='work_suspensions'&&['approved','completed'].includes(r.status)&&r.data?.employee_id===id&&!r.data?._deleted&&!r.data?._archived&&day(r.data?.start_date);
export function activeSuspension(records,id,today=new Date(Date.now()+10800000).toISOString().slice(0,10)){
 return records.filter(r=>validDecision(r,id)&&r.status==='approved'&&r.data.start_date<=today).sort((a,b)=>b.data.start_date.localeCompare(a.data.start_date)||String(a.id).localeCompare(String(b.id)))[0];
}
// Employee status is derived immediately on reads; the matching persisted changes are audited on approval/lift.
export function effectiveSuspensionEmployee(employee,records,today){
 const d=employee?.data;
 if(!d||employee.module!=='employees'||d._deleted||d._archived||['terminated','منتهي الخدمة'].includes(String(d.employment_status||d.employee_status||'')))return employee;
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
 const status=String(data.employment_status||data.employee_status||'').trim();
 if(['terminated','منتهي الخدمة'].includes(status))return false;
 const period=suspensionPayrollInfo(employee,records,month);
 if(period.affected)return period.eligible;
 const previous=data.suspension_status_previous;
 return activeStatus(status)||Boolean(period.hasKnown&&previous&&activeStatus(previous.employment_status||previous.employee_status||previous.status))
  ||(employeeOnLeave(employee)&&paidEmployeeIds.has(employee.id));
}

// Finance dispatch is stricter than monthly accrual: an open stop or inactive
// employment must remain with Projects, even when earned wages are still due.
// Approved fully paid leave remains eligible under the existing leave policy.
export function financeHandoffActive(row,employee,paidEmployeeIds,records=[],month=''){
 const d=row?.data||{};
 if(!row?.id||d.excluded||d._deleted||d._archived||d.paid_at||row.status==='paid'||row.payroll_return_hold||row.payroll_suspension_due||row.payroll_employee_eligible===false||d.salary_hold_active===true)return false;
 if(!employee?.data)return row.payroll_employee_eligible===true;
 if(employee.data._deleted||employee.data._archived||manualSalaryHold(employee)||activeSuspension(records,employee.id)||employee.data.suspension_status_id)return false;
 const status=String(employee.data.employment_status||employee.data.employee_status||employee.status||'').trim();
 return (activeStatus(status)||(employeeOnLeave(employee)&&paidEmployeeIds.has(employee.id)))&&eligibleForPayroll(employee,paidEmployeeIds,records,month);
}
