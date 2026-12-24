import {canonicalCompany} from './employee-project-company.mjs';
import {employeeSponsorshipCompany,leaveEmployeeMatchesCompany} from './leave-company-scope.mjs';

// Administrative employee requests only; payroll and standalone assets/projects
// intentionally use their existing financial/work-company scope.
export const employeeRequestModules=Object.freeze(['leave','advances','scheduled_deductions','work_suspensions','warnings','settlements','appointments','resignations','returns','terminations','leave_dues','repayments']);
export const isEmployeeRequestModule=module=>employeeRequestModules.includes(module);
export function requestEmployeeMatchesCompany(employee,selection,companies,selectedId=''){
 return leaveEmployeeMatchesCompany(employee,selection||employeeSponsorshipCompany(employee,companies),companies,selectedId);
}

// A request may identify its employee directly or through a linked leave/advance.
// The provided index must be the already-authorized records; never use for access.
export function requestEmployeeRecord(row,index){
 const d=row?.data||{};
 const related=d.leave_id?index.get(d.leave_id):d.advance_id?index.get(d.advance_id):null;
 const employee=index.get(d.employee_id||d._opening_employee_id||related?.data?.employee_id);
 return employee?.module==='employees'&&employee.in_manager_register!==false&&!employee.data?._deleted?employee:null;
}

export function requestDisplayCompany(row,index,companies){
 if(!isEmployeeRequestModule(row?.module))return canonicalCompany(row?.company);
 const employee=requestEmployeeRecord(row,index);
 if(employee)return employeeSponsorshipCompany(employee,companies);
 // A missing historical link stays with the recorded company, never guessed
 // from working-company or financial allocation metadata.
 const sponsor=canonicalCompany(row?.data?.employee_snapshot?.sponsor_company);
 return sponsor&&companies.some(c=>canonicalCompany(c)===sponsor)?sponsor:canonicalCompany(row?.company);
}

export function requestMatchesCompany(row,selection,index,companies){
 return !selection||requestDisplayCompany(row,index,companies)===canonicalCompany(selection);
}

// The active-staff directory is a separate projection, not a stored leave request.
export function leaveRequestEmployees(records,selection,companies){
 return records.filter(employee=>employee.status==='active'&&String(employee.data?.employment_status||'active').trim()==='active'&&requestEmployeeMatchesCompany(employee,selection,companies));
}
