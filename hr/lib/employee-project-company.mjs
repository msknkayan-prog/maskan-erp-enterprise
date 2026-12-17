export const canonicalCompany=(value)=>{const name=String(value||'').trim().replace(/\s+/g,' ');return /^(مؤسسة |شركة )?المعايير العصرية( لأعمال التكييف)?$/.test(name)?'المعايير العصرية':name;};

// Employee registration and the company receiving the work can differ.
export function employeeProjectCompanyMatches(projectCompany,sharedCompanies,registrationCompany,workingCompany){
 const owners=[projectCompany,...(Array.isArray(sharedCompanies)?sharedCompanies:[])].map(canonicalCompany);
 const company=canonicalCompany(workingCompany)||canonicalCompany(registrationCompany);
 return Boolean(company)&&owners.includes(company);
}

/** Scope needed for an explicit allocation: ownership only when transferring
 * the project, and the actual working companies of the chosen employees.
 * Shared-company metadata alone neither grants nor requires company access. */
export function allocationRequiredCompanies(projects,transferredProjectIds,employees){
 const transferred=new Set(transferredProjectIds);
 const required=[...projects.filter(p=>transferred.has(p.id)).map(p=>p.company),...employees.map(e=>e.data?.working_company||e.company)];
 return [...new Set(required.map(canonicalCompany).filter(Boolean))];
}
