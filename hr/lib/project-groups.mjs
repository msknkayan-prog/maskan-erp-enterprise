import {employeeProjectCompanyMatches} from './employee-project-company.mjs';
// A verified group is a presentation and naming identity, never a financial ID.
// Ungrouped projects (including homonyms with different customers) remain distinct.
export function groupedProjectOptions(projects){
 const groups=new Map();
 for(const p of projects){
  const group=String(p.data?._project_group_id||'').trim();
  const key=group?'group:'+group:'record:'+p.id;
  const name=String(p.data?.name||'مشروع بدون اسم').trim();
  const item=groups.get(key)||{key,name,projects:[]};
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
 const found=available.filter(p=>{const d=p.data||{},hay=normalizeProjectSearch([d.name,d.reference,d.project_number,d.code,p.code,d.address,p.company,d.main_customer,d.manager_name].join(' '));return tokens.every(t=>hay.includes(t));}).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar')||String(a.data?.code||a.code||'').localeCompare(String(b.data?.code||b.code||'')));
 return {available,found};
}
