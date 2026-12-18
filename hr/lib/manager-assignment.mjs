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

// A saved allocation is not a draft checkbox. Always include the current
// persisted project/staff links, even when the operator clears new selections.
export function includeSavedManagerAllocation(draft,saved){
 const ids=[...new Set([...(saved.ids||[]),...(draft.ids||[])])];
 const selections=Object.fromEntries(ids.map(id=>[id,[...new Set([...(saved.employeeSelections?.[id]||[]),...(draft.employeeSelections?.[id]||[])])]]));
 return {...draft,ids,employeeSelections:selections};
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

// Display saved ownership separately from an unsaved request to transfer it.
export function projectTransferCheckboxState(project,email,transferProjects=[]){
 const target=normalizedEmail(email);
 const saved=Boolean(target&&normalizedEmail(project?.data?.manager_email)===target);
 const pending=!saved&&transferProjects.includes(project?.id);
 return {saved,pending,checked:saved||pending};
}

// Whole-project transfer is a separate, reversible draft action. Returning to
// employee-only mode restores the choices made before the bulk transfer.
export function setProjectTransferMode(state,projectId,enabled,employeeIds=[],savedIds=[]){
 const previous={...(state.staffBeforeTransfer||{})};
 const active=(state.transferProjects||[]).includes(projectId);
 const selected=state.employeeSelections?.[projectId]||[];
 if(enabled&&!active)previous[projectId]=[...selected];
 const next=enabled?[...new Set(employeeIds)]:active?[...(previous[projectId]||savedIds)]:[...selected];
 if(!enabled)delete previous[projectId];
 return {...state,transferProjects:enabled?[...new Set([...(state.transferProjects||[]),projectId])]:(state.transferProjects||[]).filter(id=>id!==projectId),employeeSelections:{...(state.employeeSelections||{}),[projectId]:next},staffBeforeTransfer:previous};
}

// A confirmed individual transfer must never leave behind a queued whole-
// project transfer or its bulk-selected staff. Keep other projects untouched.
export function reconcileIndependentTransfer(state,projectId,employeeId,targetEmail,records=[]){
 const saved=savedManagerAllocation(records,state.email);
 const next=setProjectTransferMode(state,projectId,false,[],saved.employeeSelections[projectId]||[]);
 const selected=(next.employeeSelections[projectId]||[]).filter(id=>id!==employeeId);
 const targetIsCurrent=normalizedEmail(targetEmail)===normalizedEmail(state.email);
 if(targetIsCurrent)selected.push(employeeId);
 const owned=records.some(p=>p.module==='projects'&&p.id===projectId&&normalizedEmail(p.data?.manager_email)===normalizedEmail(state.email));
 const ids=targetIsCurrent?[...new Set([...next.ids,projectId])]:!selected.length&&!owned?next.ids.filter(id=>id!==projectId):next.ids;
 return {...next,ids,employeeSelections:{...next.employeeSelections,[projectId]:selected}};
}

// Search results may include other managers' projects. Order saved assignments
// for the opened account first, without excluding the rest unless requested.
export function prioritizeManagerProjects(projects,savedIds=[],selectedIds=[],savedOnly=false){
 const saved=new Set(savedIds),selected=new Set(selectedIds);
 const rank=p=>saved.has(p.id)?0:selected.has(p.id)?1:2;
 return projects.filter(p=>!savedOnly||saved.has(p.id)).sort((a,b)=>rank(a)-rank(b));
}

// A saved assignment marker is informational and MUST NOT set the editable
// checkbox for a different manager. Staff ownership is independent of project ownership.
export function projectAssignmentSummary(project,employees,records){
 const byManager=new Map();
 for(const employee of employees){
  const a=employeeManagerAssignment(employee,records);
  if(!a.validProject||!a.email)continue;
  const entry=byManager.get(a.email)||{email:a.email,name:a.directName||'',count:0};
  entry.count++;
  byManager.set(a.email,entry);
 }
 return {projectManagerEmail:normalizedEmail(project.data?.manager_email),projectManagerName:String(project.data?.manager_name||'').trim(),staffManagers:[...byManager.values()]};
}
