import {normalizedJobTitle,jobTitleKey} from './job-titles.mjs';
import {canonicalCompany,employeeProjectCompanyMatches} from './employee-project-company.mjs';
import {isEmployeeAllocationEligible} from './employee-manager-scope.mjs';
const flag=v=>v===true||v===1||v==='1'||v==='true';
const live=r=>r && !flag(r.data?._deleted)&&!flag(r.data?._archived);
const digits=value=>String(value??'').normalize('NFKC').replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-1776));
export function normalizeSaudiMobile(value){
 const input=digits(value).trim();
 if(!/^[+0-9 ()-]+$/.test(input))return null;
 let n=input.replace(/[ ()-]/g,'');
 if(n.startsWith('00966'))n='+'+n.slice(2);
 else if(n.startsWith('966'))n='+'+n;
 else if(/^05\d{8}$/.test(n))n='+966'+n.slice(1);
 else if(/^5\d{8}$/.test(n))n='+966'+n;
 return /^\+9665\d{8}$/.test(n)?n:null;
}
export function attendanceStaffJob(value){
 const job=jobTitleKey(normalizedJobTitle(value));
 if(/(?:^|\s)(مهندس|engineer)(?:$|\s)/u.test(job))return 'engineer';
 if(/(?:^|\s)(مشرف|مراقب|supervisor)(?:$|\s)/u.test(job))return 'supervisor';
 return null;
}
const numeric=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')?Number(v):NaN;
export function readyProjectFence(project){
 const d=project?.data||{};
 const latitude=numeric(d.latitude),longitude=numeric(d.longitude),radius=numeric(d.radius);
 return live(project)&&project.module==='projects'&&!['inactive','cancelled','completed','closed'].includes(project.status)&&Number.isFinite(latitude)&&Math.abs(latitude)<=90&&Number.isFinite(longitude)&&Math.abs(longitude)<=180&&Number.isFinite(radius)&&radius>0&&!(latitude===0&&longitude===0);
}
// Admin read-only readiness over existing HR data. Not an enrollment or identity-verification API.
// No phone lookup is exposed to employees. Full mobile numbers never leave this helper.
export function enrollmentReadiness(rows=[],{today}={}){
 const staff=rows.filter(r=>live(r)&&r.module==='employees');
 const projects=new Map(rows.filter(r=>live(r)&&r.module==='projects').map(p=>[p.id,p]));
 const byMobile=new Map(),byEmployee=new Map(),seenIds=new Set();
 for(const e of staff){
  const mobile=normalizeSaudiMobile(e.data?.phone);
  if(!mobile)continue;
  if(!byMobile.has(mobile))byMobile.set(mobile,new Set());
  byMobile.get(mobile).add(e.id);
 }
 for(const r of rows){const id=r.data?.employee_id;if(id&&live(r)&&['work_suspensions','terminations'].includes(r.module)){if(!byEmployee.has(id))byEmployee.set(id,[]);byEmployee.get(id).push(r)}}
 const result=[];
 for(const e of staff){
  const d=e.data||{},job=attendanceStaffJob(d.job||d.job_title);
  if(!job||!e.id||seenIds.has(e.id)||!isEmployeeAllocationEligible(e,byEmployee.get(e.id)||[],today))continue;
  seenIds.add(e.id);
  const mobile=normalizeSaudiMobile(d.phone);
  const ids=[...new Set([d.project_id,d.cost_project_id,...(Array.isArray(d.cost_allocations)?d.cost_allocations.map(x=>x?.project_id):[])].filter(Boolean))];
  const linked=ids.map(id=>projects.get(id)).filter(p=>p&&employeeProjectCompanyMatches(p.company,p.data?._shared_companies,e.company,d.working_company));
  const projectNames=linked.map(p=>({id:p.id,name:p.data?.name||p.data?.code||'مشروع بلا اسم',ready:readyProjectFence(p)}));
  const issues=[];
  if(!mobile)issues.push('missing_mobile');
  else if(byMobile.get(mobile)?.size!==1)issues.push('duplicate_mobile');
  if(!linked.length)issues.push('missing_project');
  else if(ids.length!==linked.length||projectNames.some(p=>!p.ready))issues.push('missing_fence');
  result.push({id:e.id,name:String(d.name||'موظف بلا اسم'),code:String(d.code||''),job:normalizedJobTitle(d.job||d.job_title),jobGroup:job,company:canonicalCompany(d.working_company)||canonicalCompany(e.company),mobileMasked:mobile?'••••••'+mobile.slice(-4):'—',projects:projectNames,issues,ready:issues.length===0,activation:'not_connected'});
 }
 return result.sort((a,b)=>a.name.localeCompare(b.name,'ar')||String(a.id).localeCompare(String(b.id)));
}
