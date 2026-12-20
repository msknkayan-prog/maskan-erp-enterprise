import {canonicalCompany} from './employee-project-company.mjs';
import {employeeManagerAssignment,managerRegisterIncludes} from './employee-manager-scope.mjs';

// A cost allocation and a salary snapshot are never evidence of staff ownership.
export function managerPayrollScope(member,records){
 const directory=records.filter(row=>row.module==='projects'||row.module==='project_managers');
 const staff=new Map();
 for(const employee of records){
  if(employee.module!=='employees'||employee.data?._deleted||employee.data?._archived)continue;
  const assignment=employeeManagerAssignment(employee,directory);
  if(managerRegisterIncludes(member,employee,assignment))staff.set(employee.id,assignment.company);
 }
 const includes=row=>{
  const work=staff.get(row.data?.employee_id);
  return !!work&&!row.data?._deleted&&!row.data?.excluded&&canonicalCompany(row.company)===work;
 };
 const counts=new Map();
 for(const row of records){
  if(row.module!=='payroll'||!row.data?.batch_id||!includes(row))continue;
  const key=JSON.stringify([canonicalCompany(row.company),row.data.batch_id]);
  counts.set(key,(counts.get(key)||0)+1);
 }
 return {includes,count:batch=>counts.get(JSON.stringify([canonicalCompany(batch.company),batch.id]))||0};
}

/** Authoritative status from the full allocation directory, never a salary snapshot. */
export function payrollManagerReviewStatus(employee,directory){
 if(employee?.module!=='employees'||employee.status==='inactive'||employee.data?._deleted||employee.data?._archived||employee.data?.excluded||employee.data?._excluded)return 'ineligible';
 const assignment=employeeManagerAssignment(employee,directory);
 return assignment.email?'assigned':assignment.source==='unresolved'?'unresolved':'unassigned';
}

/** Only names in the selected payroll preview that still need allocation review.
 * Missing server status fails closed. Explicitly excluded monthly rows stay hidden. */
export function payrollUnassignedReviewRows(employees,records,month){
 const monthly=new Map();
 for(const row of records){
  const d=row.data||{};
  if(row.module!=='payroll'||d.month!==month||d._deleted||d._archived||!d.employee_id)continue;
  const key=JSON.stringify([canonicalCompany(row.company),d.employee_id]);
  monthly.set(key,Boolean(monthly.get(key)||!d.excluded));
 }
 const seen=new Set(),result=[];
 for(const employee of employees){
  if(!['unassigned','unresolved'].includes(employee.current_manager_review_status)||employee.in_manager_register===false)continue;
  const company=canonicalCompany(employee.data?.working_company)||canonicalCompany(employee.company);
  const key=JSON.stringify([company,employee.id]);
  if(!company||seen.has(key)||monthly.get(key)===false)continue;
  seen.add(key);result.push({employee,company,generated:monthly.get(key)===true});
 }
 return result.sort((a,b)=>a.company.localeCompare(b.company,'ar')||String(a.employee.data?.name||'').localeCompare(String(b.employee.data?.name||''),'ar'));
}
