import {employeeProjectCompanyMatches} from './employee-project-company.mjs';
// Contract cost centers are independent even if a legacy reporting group shares a name.
export function unifiedProjectCode(project){
 const d=project?.data||{};
 const code=String(d.code||project?.code||'').trim();
 return /^\d+$/.test(code)?code:'';
}
// Preserve the independent contract reference used for accounting; show additional
// source references in displays, without making duplicate cost-center records.
export function projectContractDisplay(project){
 const d=project?.data||{};
 return [...new Set([d.contract_no,...(Array.isArray(d.contract_numbers)?d.contract_numbers:[])].map(x=>String(x||'').trim()).filter(Boolean))].join('، ');
}
export function projectReportingKey(project,id=''){
 return 'record:'+(project?.id||id);
}
// Aggregate only within each existing cost-center record; never merge contracts by name.
export function summarizeUnifiedCosts(items,records,byCompany=false){
 const projects=new Map(records.filter(r=>r.module==='projects').map(p=>[p.id,p]));
 const result=new Map();
 for(const item of items){
  const project=projects.get(item.project_id),identity=projectReportingKey(project,item.project_id);
  const key=(byCompany?item.company+'|':'')+identity;
  const group=result.get(key)||{key,company:byCompany?item.company:'',project_id:item.project_id,code:unifiedProjectCode(project),name:project?.data?.name||'مشروع غير مرتبط بالدليل',scope:projectWorkScopeLabel(project),contract_no:project?.data?.contract_no||'',employees:new Set(),net:0,gross:0,bank:0,remaining:0};
  for(const id of item.employee_ids||[])group.employees.add(id);
  for(const k of ['net','gross','bank','remaining'])group[k]+=Math.round(Number(item[k]||0)*100);
  result.set(key,group);
 }
 return [...result.values()].map(({employees,...group})=>({...group,count:employees.size,...Object.fromEntries(['net','gross','bank','remaining'].map(k=>[k,group[k]/100]))}));
}
export const projectWorkScopeLabels={structural:'الأعمال الإنشائية',finishing:'أعمال التشطيبات',mep:'السباكة والكهرباء',hvac:'أعمال التكييف',other:'أعمال أخرى'};
export function projectWorkScope(project){
 const d=project?.data||{};
 if(Object.hasOwn(projectWorkScopeLabels,d.work_scope))return d.work_scope;
 const label=String(d.department||'').trim().replace(/[أإآ]/g,'ا');
 if(/انشائي|عظم/.test(label))return 'structural';
 if(/تشطيب/.test(label))return 'finishing';
 if(/سباكة|كهرباء/.test(label))return 'mep';
 if(/تكييف/.test(label))return 'hvac';
 return '';
}
export function projectWorkScopeLabel(project){return projectWorkScopeLabels[projectWorkScope(project)]||'غير مصنف — للمراجعة';}
export function groupedProjectOptions(projects){
 return projects.map(p=>({key:projectReportingKey(p),name:String(p.data?.name||'مشروع بدون اسم').trim(),scope:projectWorkScopeLabel(p),code:unifiedProjectCode(p),projects:[p]})).sort((a,b)=>a.name.localeCompare(b.name,'ar')||a.code.localeCompare(b.code,'ar')||a.key.localeCompare(b.key));
}

// Match only the employee's working company, not the sponsorship company.
// Word order and spelling differences in a legacy label do not hide valid links.
const normalizeProjectSearch=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function employeeProjectChoices(projects=[],employee={},query='',user={}){
 const available=projects.filter(p=>p.module==='projects'&&!p.data?._deleted&&!p.data?._archived&&employeeProjectCompanyMatches(p.company,p.data?._shared_companies,employee.company,employee.data?.working_company)&&!(user.role==='project_manager'&&p.id!==employee.data?.project_id&&String(p.data?.manager_email||'').trim().toLowerCase()!==String(user.email||'').trim().toLowerCase()));
 const tokens=normalizeProjectSearch(query).split(/\s+/).filter(Boolean);
 const found=available.filter(p=>{const d=p.data||{},hay=normalizeProjectSearch([d.name,d.reference,d.project_number,d.code,p.code,d.address,p.company,d.main_customer,d.project_manager_name,d.manager_name,projectContractDisplay(p),d.executing_company,d.department,d.project_status,d.site_engineer,d._project_group_code,projectWorkScopeLabel(p),unifiedProjectCode(p)].join(' '));return tokens.every(t=>hay.includes(t));}).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar')||String(a.data?.code||a.code||'').localeCompare(String(b.data?.code||b.code||'')));
 return {available,found};
}
