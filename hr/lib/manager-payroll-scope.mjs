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
