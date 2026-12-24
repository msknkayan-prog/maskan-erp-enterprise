import {canonicalCompany} from './employee-project-company.mjs';
// Display only: never grant access, change record ownership, routing or payroll.
export function employeeSponsorshipCompany(employee,companies){
 const registration=canonicalCompany(employee?.company);
 const sponsor=canonicalCompany(employee?.data?.sponsor_company);
 return sponsor&&companies.some(c=>canonicalCompany(c)===sponsor)?sponsor:registration;
}
export function leaveRegisterCompany(row,employee,companies){
 const owner=canonicalCompany(row?.company);
 return employee&&canonicalCompany(employee.company)===owner?employeeSponsorshipCompany(employee,companies):owner;
}
export function leaveEmployeeMatchesCompany(employee,company,companies,selectedId=''){
 return employee?.module==='employees'&&employee.in_manager_register!==false&&!employee.data?._deleted&&
  (!employee.data?._archived||employee.id===selectedId)&&
  (employee.id===selectedId||employeeSponsorshipCompany(employee,companies)===canonicalCompany(company));
}
