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
 const required=[...projects.filter(p=>transferred.has(p.id)).map(p=>p.company),...employees.map(e=>canonicalCompany(e.data?.working_company)||canonicalCompany(e.company))];
 return [...new Set(required.map(canonicalCompany).filter(Boolean))];
}

/** Select only a directory company already in the authorized allocation scope. */
export function allocationEmployeeCompany(allowedCompanies,registrationCompany,workingCompany){
 const company=canonicalCompany(workingCompany)||canonicalCompany(registrationCompany);
 return company?allowedCompanies.find(co=>canonicalCompany(co)===company):undefined;
}

/** Existing inconsistent assignments may be preserved on unrelated employee edits,
 * never created, moved to another company or redistributed by this exception. */
export function sameEmployeeProjectAllocation(previous,registrationCompany,next,nextRegistrationCompany,allocations){
 if(!previous||!next||!String(previous.project_id||'').trim())return false;
 if(registrationCompany!==nextRegistrationCompany)return false;
 const work=(data,company)=>canonicalCompany(data.working_company)||canonicalCompany(company);
 return work(previous,registrationCompany)===work(next,nextRegistrationCompany)&&String(previous.project_id)===String(next.project_id||'')&&JSON.stringify(previous.cost_allocations??[])===JSON.stringify(allocations??[]);
}
