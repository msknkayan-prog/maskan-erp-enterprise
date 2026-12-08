// Employee registration and the company receiving the work can differ.
export function employeeProjectCompanyMatches(projectCompany,sharedCompanies,registrationCompany,workingCompany){
 const owners=[projectCompany,...(Array.isArray(sharedCompanies)?sharedCompanies:[])];
 return [registrationCompany,workingCompany].some(company=>Boolean(company)&&owners.includes(company));
}
