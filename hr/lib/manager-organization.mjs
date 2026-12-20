import {isInternalManagerAccount,managerDisplayLabel} from './employee-register.mjs';
import {displayedEmployeeAssignment} from './employee-manager-scope.mjs';
import {canonicalCompany} from './employee-project-company.mjs';
import {normalizedJobTitle} from './job-titles.mjs';
import {managerAccountDisplayName} from './project-manager-roster.mjs';
const active=r=>!r.data?._deleted&&!r.data?._archived;
const email=v=>String(v||'').trim().toLowerCase();
export const managerKey=(company,account)=>canonicalCompany(company)+'|'+email(account);
export function organizationDirectory(records,employees,projects,members=[]){
 const choices=new Map();
 const add=(company,account,name,project)=>{
  if(!account)return;
  const key=managerKey(company,account);
  const directory=records.find(r=>r.module==='project_managers'&&active(r)&&canonicalCompany(r.company)===canonicalCompany(company)&&email(r.data?.email)===email(account));
  const member=members.find(m=>email(m.email)===email(account)&&m.is_active!==false);
  const canonicalName=member?managerAccountDisplayName(member,records,directory?.data?.name||name||''):'';
  const item=choices.get(key)||{key,company:canonicalCompany(company),email:email(account),name:canonicalName||(isInternalManagerAccount(account)?managerDisplayLabel(account,records,name,company):directory?.data?.name||name||account),projects:[]};
  if(project&&!item.projects.some(p=>p.id===project.id))item.projects.push({id:project.id,name:String(project.data?.name||project.code||'مشروع غير مسمى')});
  choices.set(key,item);
 };
 for(const p of projects.filter(active))add(p.company,p.data?.manager_email,p.data?.manager_name,p);
 for(const e of employees.filter(active)){
  const a=displayedEmployeeAssignment(e,records);
  add(a.company,a.email,e.current_employee_manager_name||(a.source==='project'?a.project?.data?.manager_name:a.directName),a.validProject?a.project:null);
 }
 return [...choices.values()].sort((a,b)=>a.company.localeCompare(b.company,'ar')||a.name.localeCompare(b.name,'ar'));
}
export function matchingManager(employee,records,key){
 const a=displayedEmployeeAssignment(employee,records);
 return Boolean(a.email&&managerKey(a.company,a.email)===key);
}
export function organizationGroups(records,employees,key){
 const groups=new Map(),seen=new Set();
 for(const e of employees){
  if(e.module!=='employees'||!active(e)||seen.has(e.id)||!matchingManager(e,records,key))continue;
  seen.add(e.id);
  const a=displayedEmployeeAssignment(e,records),p=a.validProject?a.project:null;
  const id=p?.id||'unlinked',group=groups.get(id)||{name:p?.data?.name||'غير مرتبط بمشروع',staff:[]};
  group.staff.push({name:e.data?.name||e.data?.employee_name||'غير محدد',code:e.data?.code||e.code||'',job:normalizedJobTitle(e.data?.job||e.data?.job_title)||'غير محدد',department:e.data?.department||'—',status:e.data?.employment_status||e.data?.employee_status||'—'});
  groups.set(id,group);
 }
 return [...groups.values()].map(g=>({...g,staff:g.staff.sort((a,b)=>a.job.localeCompare(b.job,'ar')||a.name.localeCompare(b.name,'ar'))})).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
export function approvedPayrollNotice(batch,origin){
 if(!batch||!['finance_review','finance_approved','paid'].includes(batch.status))return null;
 const month=String(batch.data?.month||'');
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return null;
 const url=new URL('/',origin);
 if(url.protocol!=='https:')return null;
 if(/^[a-zA-Z0-9_-]{1,100}$/.test(String(batch.id||'')))url.searchParams.set('payroll_batch',String(batch.id));
 return 'مسكن HR | '+batch.company+'\nمسير رواتب شهر '+month+' — '+(batch.status==='paid'?'تم الاعتماد والصرف':'تم اعتماد إدارة المشاريع، يرجى مراجعة المسير لدى المالية')+'\nللاطلاع على المسير سجّل الدخول بصلاحيتك: '+url.href;
}

