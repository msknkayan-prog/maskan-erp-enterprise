import {canonicalCompany} from './modules.mjs';
export const preferredProjectManagers=[
 {id:'mohamed_ahmed',name:'م محمداحمد',aliases:['محمد احمد','محمداحمد','محمداحمد محمد']},
 {id:'alhadi',name:'م الهادي الرحيمة',aliases:['الهادي الرحيمة','الهادي الرحمة','الهادى الرحيمه على حمدين']},
 {id:'mohamed_yousef',name:'م محمد يوسف',aliases:['محمد يوسف','محمد يوسف محمد بدوي']},
 {id:'musab',name:'أ مصعب عبد القيوم',aliases:['مصعب عبد القيوم','مصعب عبدالقيوم']},
 {id:'magdi',name:'م مجدي محجوب',aliases:['مجدي محجوب','مجدي محجوب ابراهيم عثمان']},
 {id:'othman',name:'أ. عثمان محمد أحمد',aliases:['عثمان محمداحمد','عثمان محمد احمد','أ عثمان محمداحمد']},
 {id:'mohamed_ismail',name:'م محمد إسماعيل',aliases:['محمد إسماعيل','محمد اسماعيل','محمداسماعيل','محمد إسماعيل سليمان إسحاق']},
 {id:'amjad_fouad',name:'م. أمجد الدعاس',aliases:['أمجد الدعاس','امجد الدعاس','أمجد فؤاد','امجد فؤاد','امجد فواد','أمجد فواد','امجد فؤاد محمد راجح']}
];

export function normalizeManagerName(value){
 return String(value||'').normalize('NFKC').trim()
  .replace(/[\u064b-\u065f\u0670\u0640]/g,'')
  .replace(/^(?:مهندس|استاذ|أستاذ|م|أ)\s*[.،:\-\s]+/u,'')
  .replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
  .replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();
}

export function preferredManagerForName(name){
 const normalized=normalizeManagerName(name);
 return preferredProjectManagers.find(p=>[p.name,...p.aliases].some(alias=>normalizeManagerName(alias)===normalized))||null;
}

// The general manager's existing admin login also represents this one approved
// project-manager profile. Never convert the login to project_manager or infer
// that other admin accounts can manage projects.
export const magdiGeneralManagerEmail='mskn.kayan@gmail.com';
export const magdiProjectManagerName='م مجدي محجوب';
export function isMagdiGeneralManagerAccount(member,managerName=magdiProjectManagerName){
 return !!member&&member.role==='admin'&&member.is_active!==false&&
  String(member.email||'').trim().toLowerCase()===magdiGeneralManagerEmail&&
  preferredManagerForName(managerName)?.id==='magdi';
}
export function isAuthorizedProjectManagerAccount(member,managerName=''){
 return !!member&&member.is_active!==false&&
  (member.role==='project_manager'||(member.role==='projects_director'&&(Boolean(member.employee_id)||String(member.email||'').trim().toLowerCase()==='hr-6bb5416a-aa25-43e8-8249-ce9cd5ade042@accounts.maskan.invalid'))||isMagdiGeneralManagerAccount(member,managerName)||(member.role==='hr'&&String(member.email||'').trim().toLowerCase()==='magdiosman0@gmail.com'));
}

// Direct-supervisor names are operational personnel data, not login identities.
// Keep the approved names selectable even before an Auth account exists.
export function employeeDirectManagerOptions(records=[],members=[],company=''){
 const choices=new Map();
 const add=name=>{
  const normalized=normalizeManagerName(name);
  if(!normalized)return;
  const profile=preferredManagerForName(name);
  const key=profile?'roster:'+profile.id:'name:'+normalized;
  if(!choices.has(key))choices.set(key,{key,name:profile?.name||String(name).trim(),email:'',phone:'',directory_id:'',hasLogin:false});
 };
 for(const profile of preferredProjectManagers)add(profile.name);
 const relevant=records.filter(r=>{
  if(r.module==='projects')return r.company===company||Array.isArray(r.data?._shared_companies)&&r.data._shared_companies.includes(company);
  return canonicalCompany(r.module==='employees'?(r.data?.working_company||r.company):r.company)===canonicalCompany(company)&&!r.data?._deleted;
 });
 for(const row of relevant){
  if(row.module==='projects')add(row.data?.manager_name);
  if(row.module==='project_managers')add(row.data?.name);
  if(row.module==='employees'&&!row.data?._archived)add(row.data?.manager);
 }
 const active=members.filter(m=>{
  if(!isAuthorizedProjectManagerAccount(m,magdiProjectManagerName))return false;
  if(!m.companies||m.companies==='*')return true;
  try{return JSON.parse(m.companies||'[]').includes(company)}catch{return false}
 });
 for(const member of active.filter(m=>m.role==='project_manager'||m.role==='projects_director'))add(records.find(r=>r.module==='employees'&&r.id===member.employee_id)?.data?.name||member.employee_name||member.username||member.display_name);
 for(const choice of choices.values()){
  if(choice.key==='roster:magdi'){
   const admin=active.find(m=>isMagdiGeneralManagerAccount(m,choice.name));
   if(admin){
    choice.email=magdiGeneralManagerEmail;
    choice.hasLogin=true;
    const employee=records.find(r=>r.module==='employees'&&r.id===admin.employee_id&&!r.data?._deleted&&!r.data?._archived);
    if(employee?.data?.name||admin.employee_name)choice.name=employee?.data?.name||admin.employee_name;
    const linked=relevant.find(r=>r.module==='project_managers'&&String(r.data?.email||'').trim().toLowerCase()===magdiGeneralManagerEmail);
    choice.phone=String(linked?.data?.phone||'');
    choice.directory_id=linked?.id||'';
    continue;
   }
  }
  const relatedDirectory=relevant.filter(r=>r.module==='project_managers'&&normalizeManagerName(r.data?.name)===normalizeManagerName(choice.name));
  const relatedProjects=relevant.filter(r=>r.module==='projects'&&normalizeManagerName(r.data?.manager_name)===normalizeManagerName(choice.name));
  const emails=new Set([
   ...relatedDirectory.map(r=>r.data?.email),
   ...relatedProjects.map(r=>r.data?.manager_email),
   ...active.filter(m=>(normalizeManagerName(records.find(r=>r.module==='employees'&&r.id===m.employee_id)?.data?.name||m.employee_name)===normalizeManagerName(choice.name)||normalizeManagerName(m.username||m.display_name)===normalizeManagerName(choice.name)||!!preferredManagerForName(choice.name)&&preferredManagerForName(m.username||m.display_name)?.id===preferredManagerForName(choice.name)?.id)).map(m=>m.email)
  ].map(x=>String(x||'').trim().toLowerCase()).filter(Boolean));
  const valid=active.filter(m=>['project_manager','hr','projects_director'].includes(m.role)&&emails.has(String(m.email||'').trim().toLowerCase()));
  if(valid.length!==1)continue;
  choice.email=String(valid[0].email).trim().toLowerCase();
  choice.hasLogin=true;
  const linked=records.find(r=>r.module==='employees'&&r.id===valid[0].employee_id&&!r.data?._deleted&&!r.data?._archived);
  if(linked?.data?.name||valid[0].employee_name)choice.name=linked?.data?.name||valid[0].employee_name;
  const directory=relatedDirectory.find(r=>String(r.data?.email||'').trim().toLowerCase()===choice.email);
  choice.phone=String(directory?.data?.phone||'');
  choice.directory_id=directory?.id||'';
 }
 const byAccount=new Map();
 for(const choice of choices.values()){const key=choice.email||choice.key;if(!byAccount.has(key)||choice.directory_id)byAccount.set(key,choice);}
 return [...byAccount.values()].sort((a,b)=>{
  const ai=preferredProjectManagers.findIndex(p=>a.key==='roster:'+p.id);
  const bi=preferredProjectManagers.findIndex(p=>b.key==='roster:'+p.id);
  if(ai!==-1||bi!==-1)return ai===-1?1:bi===-1?-1:ai-bi;
  return a.name.localeCompare(b.name,'ar');
 });
}

export function suggestedProjectsForManager(rows,profileId,company,email=''){
 const managerEmail=String(email||'').trim().toLowerCase();
 const directories=rows.filter(r=>r.module==='project_managers'&&r.company===company&&preferredManagerForName(r.data?.name)?.id===profileId);
 const directoryIds=new Set(directories.map(r=>r.id));
 const eligibleProjectIds=new Set(rows.filter(r=>r.module==='projects'&&r.company===company).map(r=>r.id));
 return [...new Set(rows.filter(r=>{
  if(r.module!=='employees'||canonicalCompany(r.data?.working_company||r.company)!==canonicalCompany(company)||r.data?._archived)return false;
  const data=r.data||{};
  const matchingEmail=managerEmail&&String(data.manager_email||'').trim().toLowerCase()===managerEmail;
  return matchingEmail||directoryIds.has(data.direct_manager_id)||preferredManagerForName(data.manager)?.id===profileId;
 }).map(r=>String(r.data.project_id||'')).filter(id=>eligibleProjectIds.has(id)))];
}
