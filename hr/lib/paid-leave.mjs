import {employeeOnLeave,isReturnEligibleLeave} from './return-to-work.mjs';

export const isFullyPaidLeave=type=>type==='sick'||type==='annual_personal_day'||type==='umrah';

export function approvedPaidLeaves(records,month) {
 return records.filter(r=>r.module==='leave'&&isReturnEligibleLeave(r)&&isFullyPaidLeave(r.data.leave_type)
  &&r.data.start&&r.data.end&&r.data.start.slice(0,7)<=month&&r.data.end.slice(0,7)>=month);
}

export function eligibleForPayroll(employee,paidEmployeeIds) {
 const data=employee?.data;
 if(!data||data._deleted||data._archived)return false;
 const status=String(data.employment_status||data.employee_status||'').trim();
 return ['active','نشط','على رأس العمل','علي راس العمل'].includes(status)
  ||(employeeOnLeave(employee)&&paidEmployeeIds.has(employee.id));
}
