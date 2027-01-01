// A manual inactivation requested on day 29-31 (Saudi date) takes effect next month.
const active=s=>['active','نشط','على رأس العمل','علي راس العمل'].includes(String(s||'').trim());
const inactive=s=>['inactive','غير نشط'].includes(String(s||'').trim());
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function inactiveEffectiveDate(today){
 if(!validDate(today))throw Error('تاريخ تغيير حالة الموظف غير صالح');
 if(Number(today.slice(8))<=28)return today;
 const date=new Date(today+'T00:00:00Z');date.setUTCMonth(date.getUTCMonth()+1,1);
 return date.toISOString().slice(0,10);
}
export function deferredEmployeeInactive(employee){
 const d=employee?.data||{},c=d.deferred_inactive,status=d.employment_status||d.employee_status;
 if(!c||!active(c.from)||c.to!=='inactive'||!validDate(c.requested_date)||!validDate(c.effective_date)||c.requested_date===c.effective_date||inactiveEffectiveDate(c.requested_date)!==c.effective_date||d._archived||d._deleted||d.resignation_final||d.suspension_status_id||(!active(status)&&!inactive(status)))return null;
 return c;
}
export function employeeStatusAt(employee,dateOrMonth){
 const d=employee?.data||{},c=deferredEmployeeInactive(employee),status=d.employment_status||d.employee_status||'';
 // Explicitly preserved, already-open payroll months keep their former active
 // classification without making the employee active in today's register.
 const preserved=d.inactive_payroll_preservation;
 if(inactive(status)&&!d._archived&&!d._deleted&&!d.resignation_final&&!d.suspension_status_id&&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(String(dateOrMonth||''))&&
    preserved&&active(preserved.from)&&validDate(preserved.effective_date)&&
    dateOrMonth<preserved.effective_date.slice(0,7)&&Array.isArray(preserved.months)&&preserved.months.includes(dateOrMonth))return preserved.from;
 if(!c||!dateOrMonth||!/^\d{4}-\d{2}(?:-\d{2})?$/.test(dateOrMonth))return status;
 return dateOrMonth<c.effective_date.slice(0,dateOrMonth.length)?c.from:'inactive';
}
export function projectEmployeeInactive(employee,today){
 if(employee?.module!=='employees'||!deferredEmployeeInactive(employee))return employee;
 const status=employeeStatusAt(employee,today);return {...employee,status:inactive(status)?'inactive':employee.status==='inactive'?'active':employee.status,data:{...employee.data,employment_status:status,employee_status:status}};
}
export function deferredInactivePatch(employee,next,today){
 const previous=employeeStatusAt(employee,today),effective=inactiveEffectiveDate(today);
 if(inactive(next)&&active(previous)&&effective!==today)return {employment_status:previous,employee_status:previous,deferred_inactive:{from:previous,to:'inactive',requested_date:today,effective_date:effective}};
 return {employment_status:next,employee_status:next,deferred_inactive:null};
}
