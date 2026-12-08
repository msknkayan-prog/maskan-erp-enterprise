// Employee registration and the company receiving the work can differ.
export function employeeProjectCompanyMatches(projectCompany,sharedCompanies,registrationCompany,workingCompany){
 const owners=[projectCompany,...(Array.isArray(sharedCompanies)?sharedCompanies:[])];
 const company=workingCompany||registrationCompany;
 return Boolean(company)&&owners.includes(company);
}
