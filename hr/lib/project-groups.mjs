import {employeeProjectCompanyMatches} from './employee-project-company.mjs';
// A verified group supplies a reporting identity, never a financial record ID.
// Ungrouped projects (including homonyms with different customers) remain distinct.
export function unifiedProjectCode(project){
 const d=project?.data||{};
 const code=String(d._project_group_code||d.code||project?.code||'').trim();
 return /^\d+$/.test(code)?code:'';
}
export function projectReportingKey(project,id=''){
 const group=String(project?.data?._project_group_id||'').trim();
 return group?'group:'+group:'record:'+(project?.id||id);
}
// Aggregate existing apportioned amounts, not salaries again. Employee IDs are
// unioned so a worker split between cost centres of one project is counted once.
export function summarizeUnifiedCosts(items,records,byCompany=false){
 const projects=new Map(records.filter(r=>r.module==='projects').map(p=>[p.id,p]));
 const result=new Map();
 for(const item of items){
  const project=projects.get(item.project_id),identity=projectReportingKey(project,item.project_id);
  const key=(byCompany?item.company+'|':'')+identity;
  const group=result.get(key)||{key,company:byCompany?item.company:'',project_id:item.project_id,code:unifiedProjectCode(project),name:project?.data?.name||'مشروع غير مرتبط بالدليل',employees:new Set(),net:0,gross:0,bank:0,remaining:0};
  for(const id of item.employee_ids||[])group.employees.add(id);
  for(const k of ['net','gross','bank','remaining'])group[k]+=Math.round(Number(item[k]||0)*100);
  result.set(key,group);
 }
 return [...result.values()].map(({employees,...group})=>({...group,count:employees.size,...Object.fromEntries(['net','gross','bank','remaining'].map(k=>[k,group[k]/100]))}));
}
export function groupedProjectOptions(projects){
 const groups=new Map();
 for(const p of projects){
  const group=String(p.data?._project_group_id||'').trim();
  const key=group?'group:'+group:'record:'+p.id;
  const name=String(p.data?.name||'مشروع بدون اسم').trim();
  const item=groups.get(key)||{key,name,code:unifiedProjectCode(p),projects:[]};
  item.projects.push(p);groups.set(key,item);
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'ar')||a.key.localeCompare(b.key));
}

// Match only the employee's working company, not the sponsorship company.
// Word order and spelling differences in a legacy label do not hide valid links.
const normalizeProjectSearch=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function employeeProjectChoices(projects=[],employee={},query='',user={}){
 const available=projects.filter(p=>p.module==='projects'&&!p.data?._deleted&&!p.data?._archived&&employeeProjectCompanyMatches(p.company,p.data?._shared_companies,employee.company,employee.data?.working_company)&&!(user.role==='project_manager'&&p.id!==employee.data?.project_id&&String(p.data?.manager_email||'').trim().toLowerCase()!==String(user.email||'').trim().toLowerCase()));
 const tokens=normalizeProjectSearch(query).split(/\s+/).filter(Boolean);
 const found=available.filter(p=>{const d=p.data||{},hay=normalizeProjectSearch([d.name,d.reference,d.project_number,d.code,p.code,d.address,p.company,d.main_customer,d.manager_name,unifiedProjectCode(p)].join(' '));return tokens.every(t=>hay.includes(t));}).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar')||String(a.data?.code||a.code||'').localeCompare(String(b.data?.code||b.code||'')));
 return {available,found};
}
