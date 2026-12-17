import {canonicalCompany,employeeProjectCompanyMatches} from './employee-project-company.mjs';

const account = value => String(value || '').trim().toLowerCase();
const managerName = value => String(value || '').normalize('NFKC').trim()
 .replace(/^(?:المهندس|مهندس|الأستاذ|استاذ|م|أ)[.،\s]+/u,'')
 .replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();

export function scopeIncludes(scope,value,normalize=String){
 if(scope==='*')return true;
 try{
  const ids=typeof scope==='string'?JSON.parse(scope):scope;
  return Array.isArray(ids)&&ids.every(id=>typeof id==='string')&&ids.some(id=>normalize(id)===normalize(value));
 }catch{return false}
}

export function employeeManagerAssignment(employee,records){
 const data=employee.data||{};
 const company=canonicalCompany(data.working_company)||canonicalCompany(employee.company);
 const project=records.find(r=>r.module==='projects'&&r.id===data.project_id);
 const validProject=!!project&&!project.data?._deleted&&!project.data?._archived&&
  employeeProjectCompanyMatches(project.company,project.data?._shared_companies,employee.company,company);
 const directName=data.manager||data.direct_manager||data['المدير المباشر']||data.extra_fields?.['المدير المباشر']||'';
 const delegated=account(data.delegated_manager_email);
 if(data._manager_assignment_excluded===true&&!delegated&&!account(data.manager_email)&&!account(data.supervisor_account)&&!data.direct_manager_id)return {email:'',source:'unassigned',project,validProject,company,directName:''};
 let email=account(data.manager_email)||account(data.supervisor_account);
 let source='direct';
 if(delegated){email=delegated;source='delegated'}
 else if(!email&&(data.direct_manager_id||directName||data._direct_manager_manual)){
  const matches=records.filter(r=>r.module==='project_managers'&&canonicalCompany(r.company)===company&&
   !r.data?._deleted&&!r.data?._archived&&(data.direct_manager_id?r.id===data.direct_manager_id:managerName(r.data?.name)===managerName(directName)));
  const emails=new Set(matches.map(r=>account(r.data?.email)).filter(Boolean));
  if(!data.direct_manager_id&&managerName(directName)){
   for(const r of records){
    if(r.module!=='projects'||r.data?._deleted||r.data?._archived||!r.data?.manager_email)continue;
    if(managerName(r.data.manager_name)===managerName(directName)&&employeeProjectCompanyMatches(r.company,r.data._shared_companies,employee.company,company))emails.add(account(r.data.manager_email));
   }
  }
  if(emails.size===1)email=[...emails][0];
  if(!email)source='unresolved';
 }else if(!email){
  email=validProject?account(project.data.manager_email):'';
  source=email?'project':'unassigned';
 }
 return {email,source,project,validProject,company,directName};
}

// Individual allocation is exclusive, independently of the project owner.
export function employeeAssignmentLocked(assignment,targetEmail){
 const target=account(targetEmail),owner=account(assignment?.email);
 return Boolean(owner&&owner!==target);
}
export function employeeRequestManager(assignment,snapshotEmail){
 if(assignment.source==='project'&&assignment.email!==account(snapshotEmail))return '';
 return assignment.email;
}

export function managerRegisterIncludes(member,employee,assignment){
 if(!assignment.email||assignment.email!==account(member.email)||!scopeIncludes(member.companies,assignment.company,canonicalCompany))return false;
 return assignment.source!=='project'||scopeIncludes(member.projects,employee.data.project_id);
}

export function canDelegateEmployee(member,employee,assignment){
 return !employee.data?._deleted&&!employee.data?._archived&&assignment.validProject&&
  scopeIncludes(member.companies,assignment.company,canonicalCompany)&&
  (managerRegisterIncludes(member,employee,assignment)||
   (assignment.source==='unassigned'&&scopeIncludes(member.projects,employee.data.project_id)));
}
