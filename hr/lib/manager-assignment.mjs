const normalizedEmail=value=>String(value||'').trim().toLowerCase();

// Project selection is independent from credentials. Credentials are validated
// when saving, so a new manager can choose projects before entering an email.
export function canSelectManagerProject(project,employeeCompany=''){
 return project?.module==='projects'&&(!employeeCompany||project.company===employeeCompany);
}

export function managerReassignmentConflicts(projects,selectedIds,managerEmail){
 const ids=new Set(selectedIds);
 const email=normalizedEmail(managerEmail);
 return projects.filter(project=>{
  const assigned=normalizedEmail(project?.data?.manager_email);
  return ids.has(project.id)&&assigned&&assigned!==email;
 });
}

// Restore actual project ownership and employee assignments independently.
// Transfer flags are actions, never inferred from an already-owned project.
import {employeeManagerAssignment,isEmployeeAllocationEligible} from './employee-manager-scope.mjs';
export function savedManagerAllocation(records=[],email=''){
 const target=normalizedEmail(email);
 const ids=[],employeeSelections={},transferProjects=[];
 if(!target)return {ids,employeeSelections,transferProjects};
 const projects=records.filter(p=>p.module==='projects'&&!p.data?._archived&&!p.data?._deleted);
 const owned=new Set(projects.filter(p=>normalizedEmail(p.data?.manager_email)===target).map(p=>p.id));
 const projectIds=new Set(projects.map(p=>p.id));
 for(const employee of records){
  if(!isEmployeeAllocationEligible(employee,records)||!projectIds.has(employee.data?.project_id))continue;
  const assigned=employeeManagerAssignment(employee,records);
  if(!assigned.validProject||assigned.email!==target)continue;
  (employeeSelections[employee.data.project_id]??=[]).push(employee.id);
 }
 for(const p of projects)if(owned.has(p.id)||employeeSelections[p.id]?.length){ids.push(p.id);employeeSelections[p.id]??=[];}
 return {ids,employeeSelections,transferProjects};
}

// Submit only additions and explicit whole-project transfers.
// Deselecting a checked saved item is not an implicit removal.
export function pendingManagerAllocation(selections,saved){
 const savedIds=new Set(saved.ids);
 return selections.flatMap(selection=>{
  if(selection.mode==='all')return [selection];
  const prior=new Set(saved.employeeSelections[selection.project_id]||[]);
  const employees=selection.employees.filter(e=>!prior.has(e.id));
  if(!employees.length&&savedIds.has(selection.project_id))return [];
  return [{...selection,employees}];
 });
}
