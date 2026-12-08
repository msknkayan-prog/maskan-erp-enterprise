import {canonicalCompany} from './modules.mjs';

// Employee registration and the company receiving the work can differ.
export function employeeProjectCompanyMatches(projectCompany,sharedCompanies,registrationCompany,workingCompany){
 const owners=[projectCompany,...(Array.isArray(sharedCompanies)?sharedCompanies:[])].map(canonicalCompany);
 const company=canonicalCompany(workingCompany)||canonicalCompany(registrationCompany);
 return Boolean(company)&&owners.includes(company);
}
