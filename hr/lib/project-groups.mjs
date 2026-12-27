import {canonicalCompany,employeeProjectCompanyMatches} from './employee-project-company.mjs';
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
 const found=available.filter(p=>{const d=p.data||{},hay=normalizeProjectSearch([d.name,...(Array.isArray(d._approved_project_name_aliases)?d._approved_project_name_aliases:[]),d.reference,d.project_number,d.code,p.code,d.address,p.company,d.main_customer,d.project_manager_name,d.manager_name,projectContractDisplay(p),d.executing_company,d.department,d.project_status,d.site_engineer,d._project_group_code,projectWorkScopeLabel(p),unifiedProjectCode(p)].join(' '));return tokens.every(t=>hay.includes(t));}).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar')||String(a.data?.code||a.code||'').localeCompare(String(b.data?.code||b.code||'')));
 return {available,found};
}

// Display-only grouping. Every authorized cost-center ID stays selectable.
// Never use this key to merge, transfer, authorize, or aggregate accounting records.
const selectionName=value=>String(value??'').normalize('NFC').trim().replace(/\s+/g,' ');
export function projectSelectionGroups(projects=[]){
 const groups=new Map(),seen=new Set();
 for(const p of projects){
  if(!p?.id||p.module!=='projects'||p.data?._deleted||p.data?._archived||seen.has(p.id))continue;
  seen.add(p.id);
  const name=selectionName(p.data?.name)||'مشروع بدون اسم';
  const key='display:'+name;
  if(!groups.has(key))groups.set(key,{key,name,projects:[]});
  groups.get(key).projects.push(p);
 }
 return [...groups.values()].map(group=>{
  const projects=group.projects.sort((a,b)=>String(a.company||'').localeCompare(String(b.company||''),'ar')||String(a.data?.code||a.code||'').localeCompare(String(b.data?.code||b.code||''),'ar',{numeric:true})||String(a.id).localeCompare(String(b.id)));
  return {...group,projects,scope:[...new Set(projects.map(projectWorkScopeLabel))].join(' / '),code:projects.length===1?unifiedProjectCode(projects[0]):projects.length+' مراكز تخصيص'};
 }).sort((a,b)=>a.name.localeCompare(b.name,'ar')||a.key.localeCompare(b.key));
}
export function projectChoiceDetail(project){
 const d=project.data||{};
 return ['الرمز '+(d.code||project.code||project.id),project.company,projectContractDisplay(project)?'العقد '+projectContractDisplay(project):'',d.department||''].filter(Boolean).join(' · ');
}
export function financeProjectChoices(profiles=[],companyKey='',selectedId=''){
 const company=canonicalCompany(companyKey);
 if(!company)return [];
 return profiles.filter(p=>p.module==='projects'&&!p.data?._deleted&&!p.data?._archived&&p.data?.name&&
  (canonicalCompany(p.company)===company||(Array.isArray(p.data?._shared_companies)&&p.data._shared_companies.some(c=>canonicalCompany(c)===company)))&&
  (p.id===selectedId||!['allocation_group','allocation_alias'].includes(p.data?._approved_project_name_role)));
}
// Import matches approved primary/alternative names; a numbered contract must not
// be silently attached to a different numbered contract with the same project title.
export function contractProjectMatches(profiles,row){
 let choices=financeProjectChoices(profiles,row.company,row.project_record_id);
 const approved=selectionName(row.proposed_project_name),previous=selectionName(row.project_name);
 const nameMatches=(p,name)=>name&&[p.data.name,...(Array.isArray(p.data._approved_project_name_aliases)?p.data._approved_project_name_aliases:[])].some(n=>selectionName(n)===name);
 const preferred=choices.filter(p=>nameMatches(p,approved));
 choices=preferred.length?preferred:choices.filter(p=>nameMatches(p,previous));
 const contract=String(row.contract_no||'').trim().toUpperCase();
 if(contract){
  const matches=choices.filter(p=>String(p.data.contract_no||'').trim().toUpperCase()===contract);
  choices=matches.length?matches:choices.filter(p=>!String(p.data.contract_no||'').trim());
 }
 const department=selectionName(row.department);
 if(department&&choices.some(p=>selectionName(p.data.department)===department))choices=choices.filter(p=>selectionName(p.data.department)===department);
 // A real company-specific contract record is preferred over a shared allocation.
 const own=choices.filter(p=>canonicalCompany(p.company)===canonicalCompany(row.company));
 if(own.length)choices=own;
 return choices;
}
