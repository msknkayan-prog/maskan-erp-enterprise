export const canonicalCompany=(value)=>{const name=String(value||'').trim().replace(/\s+/g,' ');return /^(مؤسسة |شركة )?المعايير العصرية( لأعمال التكييف)?$/.test(name)?'المعايير العصرية':name;};

// Employee registration and the company receiving the work can differ.
export function employeeProjectCompanyMatches(projectCompany,sharedCompanies,registrationCompany,workingCompany){
 const owners=[projectCompany,...(Array.isArray(sharedCompanies)?sharedCompanies:[])].map(canonicalCompany);
 const company=canonicalCompany(workingCompany)||canonicalCompany(registrationCompany);
 return Boolean(company)&&owners.includes(company);
}
