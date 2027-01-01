// A dedicated creation permission, independent of project-manager preparation and
// cost editing. The existing named general manager and Finance authorization are
// deliberately reused; broad admin, assistant or project-manager rights alone do not grant it.
import {companies,canonicalCompany,isRequestStageActor} from './modules.mjs';
import {financeWorkspaceAccess} from './finance-disbursement.mjs';
export function canGenerateMonthlyPayroll(user,permission){
 return Boolean(user&&user.is_active!==false&&
  (isRequestStageActor(user,'projects_director')||financeWorkspaceAccess(user,permission))&&
  [['salary_data','view'],['payroll','view'],['payroll_batches','view'],['payroll','edit']].every(([module,action])=>permission(user,module,action)));
}
export function payrollGenerationCompanies(user){
 if(!user||user.is_active===false)return [];
 if(user.role==='admin'||user.companies==='*')return [...companies];
 try{
  const scope=typeof user.companies==='string'?JSON.parse(user.companies):user.companies;
  if(!Array.isArray(scope)||!scope.every(c=>typeof c==='string'))return [];
  const allowed=new Set(scope.map(c=>canonicalCompany(c)));
  return companies.filter(c=>allowed.has(c));
 }catch{return [];}
}
export function payrollGenerationTargetAvailable({company,month,currentMonth,batches=[],authorizedCompanies=[]}={}){
 if(!month||month!==currentMonth)return false;
 const targets=company==='__all__'?authorizedCompanies:authorizedCompanies.includes(company)?[company]:[];
 if(!targets.length)return false;
 return !batches.some(b=>b.module==='payroll_batches'&&b.data?.month===month&&targets.includes(canonicalCompany(b.company)));
}
