import {canonicalCompany} from './modules.mjs';
export const preferredProjectManagers=[
 {id:'mohamed_ahmed',name:'م محمداحمد',aliases:['محمد احمد','محمداحمد','محمداحمد محمد']},
 {id:'alhadi',name:'م الهادي الرحيمة',aliases:['الهادي الرحيمة','الهادي الرحمة','الهادى الرحيمه على حمدين']},
 {id:'mohamed_yousef',name:'م محمد يوسف',aliases:['محمد يوسف','محمد يوسف محمد بدوي']},
 {id:'musab',name:'أ مصعب عبد القيوم',aliases:['مصعب عبد القيوم','مصعب عبدالقيوم']},
 {id:'magdi',name:'م مجدي محجوب',aliases:['مجدي محجوب','مجدي محجوب ابراهيم عثمان']},
 {id:'othman',employee_id:'emp-40009',name:'عثمان محمد احمد نور محمد',aliases:['عثمان محمداحمد','عثمان محمد احمد','أ. عثمان محمد أحمد','أ عثمان محمداحمد','أ.عثمان محمد نور','عثمان محمد نور']},
 {id:'mohamed_ismail',name:'م محمد إسماعيل',aliases:['محمد إسماعيل','محمد اسماعيل','محمداسماعيل','محمد إسماعيل سليمان إسحاق']},
 {id:'mohamed_abdullah',name:'محمد عبدالله يوسف رحمة الله',aliases:['محمد عبد الله','محمد عبدالله','محمد عبد الله يوسف رحمة الله','محمد عبدالله يوسف رحمة الله']},
 {id:'amjad_fouad',name:'امجد فؤاد محمد راجح',aliases:['م. أمجد الدعاس','أمجد الدعاس','امجد الدعاس','أمجد فؤاد','امجد فؤاد','امجد فواد','أمجد فواد']}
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

// A name-only supervisor does not imply a login or new authorization.
export function canonicalManagerPersonnelName(name,records=[]){
 const raw=String(name||'').trim();
 if(!raw||raw.includes('@'))return raw;
 const profile=preferredManagerForName(raw);
 const live=records.filter(r=>r.module==='employees'&&!r.data?._deleted&&!r.data?._archived&&String(r.data?.name||'').trim());
 const matches=profile?.employee_id
  ?live.filter(r=>r.id===profile.employee_id)
  :live.filter(r=>profile?preferredManagerForName(r.data.name)?.id===profile.id:normalizeManagerName(r.data.name)===normalizeManagerName(raw));
 if(matches.length===1)return String(matches[0].data.name).trim();
 return profile?.employee_id?profile.name:raw;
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
  (member.role==='project_manager'||(member.role==='projects_director'&&(Boolean(member.employee_id)||String(member.email||'').trim().toLowerCase()==='hr-6bb5416a-aa25-43e8-8249-ce9cd5ade042@accounts.maskan.invalid'))||isMagdiGeneralManagerAccount(member,managerName)||(member.role==='hr'&&String(member.email||'').trim().toLowerCase()==='magdiosman0@gmail.com')||(member.role==='finance'&&Boolean(member.employee_id)&&String(member.email||'').trim().toLowerCase()==='altoom1900@gmail.com'));
}

// Names describe personnel; choosing a label must not change account eligibility
// or infer a login from an alias. The member metadata is supplied by the same
// authorized account list when its linked employee is not in the visible rows.
export function linkedManagerEmployeeName(member,records=[]){
 if(!member)return '';
 const employee=member.employee_id&&records.find(r=>r.module==='employees'&&r.id===member.employee_id);
 if(employee&&(employee.data?._deleted||employee.data?._archived))return '';
 return String(employee?.data?.name||'').trim()||String(member.employee_name||'').trim();
}
export function managerAccountDisplayName(member,records=[],directoryName=''){
 return linkedManagerEmployeeName(member,records)||String(directoryName||'').trim()||
  (isMagdiGeneralManagerAccount(member)?magdiProjectManagerName:'')||
  String(member?.username||'').trim()||String(member?.display_name||'').trim();
}

// Direct-supervisor names are operational personnel data, not login identities.
// Keep the approved names selectable even before an Auth account exists.
export function managerOptionMatchesName(option,name){
 const value=normalizeManagerName(name);
 return !!value&&[option.name,...(option.aliases||[])].some(n=>normalizeManagerName(n)===value);
}
// Old open pages may send the normalized name key issued before the
// account-based selector was deployed. Resolve only a single verified match.
export function resolveDirectManagerChoice(options=[],key='',email=''){
 const address=String(email||'').trim().toLowerCase();
 const identifier=String(key||'').trim();
 if(address)return options.find(m=>m.hasLogin&&m.email===address)||null;
 const direct=options.find(m=>m.key===identifier);
 if(direct)return direct;
 if(identifier.startsWith('account:')){
  const value=identifier.slice(8).trim().toLowerCase();
  return options.find(m=>m.hasLogin&&m.email===value)||null;
 }
 if(identifier.startsWith('name:')){
  const legacy=identifier.slice(5);
  const matches=options.filter(m=>managerOptionMatchesName(m,legacy));
  return matches.length===1?matches[0]:null;
 }
 return null;
}
export function employeeDirectManagerOptions(records=[],members=[],company=''){
 const emailOf=v=>String(v||'').trim().toLowerCase();
 const live=r=>!r.data?._deleted&&!r.data?._archived;
 const profileFor=name=>preferredManagerForName(name)||preferredProjectManagers.find(p=>p.employee_id&&records.some(r=>r.module==='employees'&&r.id===p.employee_id&&live(r)&&normalizeManagerName(r.data?.name)===normalizeManagerName(name)))||null;
 const profileOf=m=>isMagdiGeneralManagerAccount(m)?preferredManagerForName(magdiProjectManagerName):preferredProjectManagers.find(p=>p.employee_id&&p.employee_id===m.employee_id)||profileFor(linkedManagerEmployeeName(m,records))||profileFor(m.username||m.display_name);
 const relevant=records.filter(r=>{
  if(!live(r))return false;
  const work=canonicalCompany(r.module==='employees'?(r.data?.working_company||r.company):r.company);
  return work===canonicalCompany(company)||(r.module==='projects'&&Array.isArray(r.data?._shared_companies)&&r.data._shared_companies.some(c=>canonicalCompany(c)===canonicalCompany(company)));
 });
 const authorized=members.filter(m=>isAuthorizedProjectManagerAccount(m,magdiProjectManagerName)&&emailOf(m.email));
 const active=[...new Map(authorized.filter(m=>{
  if(!m.companies||m.companies==='*')return true;
  try{let scope=typeof m.companies==='string'?JSON.parse(m.companies):m.companies;if(typeof scope==='string')scope=JSON.parse(scope);return Array.isArray(scope)&&scope.some(c=>canonicalCompany(c)===canonicalCompany(company))}catch{return false}
 }).map(m=>[emailOf(m.email),m])).values()];
 // A name-only roster choice may use an already-authorized employee name from
 // another company, but never that account's email, directory link or access.
 // Multiple accounts matching one roster profile cannot choose its fallback.
 const verifiedProfileNames=new Map();
 for(const member of new Map(authorized.map(m=>[emailOf(m.email),m])).values()){
  const profile=profileOf(member);if(!profile)continue;
  const names=verifiedProfileNames.get(profile.id)||[];
  names.push(linkedManagerEmployeeName(member,records));
  verifiedProfileNames.set(profile.id,names);
 }
 const descriptors=active.map(m=>{
  const email=emailOf(m.email),employeeName=linkedManagerEmployeeName(m,records);
  const profile=profileOf(m);
  const directory=relevant.find(r=>r.module==='project_managers'&&emailOf(r.data?.email)===email);
  const aliasNames=[employeeName,m.username,m.display_name,profile?.name,...(profile?.aliases||[])];
  for(const row of relevant){
   const data=row.data||{};
   const rowEmail=emailOf(row.module==='project_managers'?data.email:data.manager_email);
   const name=row.module==='project_managers'?data.name:row.module==='projects'?data.manager_name:data.manager;
   if(rowEmail===email&&name){const known=preferredManagerForName(name);if(!known||!profile||known.id===profile.id)aliasNames.push(name);}
  }
  const name=employeeName||canonicalManagerPersonnelName(managerAccountDisplayName(m,records,directory?.data?.name)||profile?.name||email,records);
  return {profile,email,name,aliases:[...new Set([name,...aliasNames].filter(Boolean))],phone:String(directory?.data?.phone||''),directory_id:directory?.id||'',hasLogin:true};
 });
 const choices=new Map();
 for(const entry of descriptors){
  const key=entry.profile&&descriptors.filter(x=>x.profile?.id===entry.profile.id).length===1?'roster:'+entry.profile.id:'account:'+entry.email;
  const {profile,...rest}=entry;choices.set(key,{key,...rest});
 }
 const add=name=>{
  const normalized=normalizeManagerName(name);if(!normalized)return;
  const profile=profileFor(name);
  if(descriptors.some(m=>managerOptionMatchesName(m,name)||profile&&m.profile?.id===profile.id))return;
  if([...choices.values()].some(m=>!m.hasLogin&&normalizeManagerName(m.name)===normalized))return;
  const key=profile?'roster:'+profile.id:'name:'+normalized;
  const verified=profile?verifiedProfileNames.get(profile.id)||[]:[];
  const displayName=(verified.length===1?verified[0]:'')||canonicalManagerPersonnelName(profile?.name||name,records);
  if([...choices.values()].some(m=>!m.hasLogin&&normalizeManagerName(m.name)===normalizeManagerName(displayName)))return;
  if(!choices.has(key))choices.set(key,{key,name:displayName,aliases:[...new Set([displayName,...(profile?[profile.name,...profile.aliases]:[name])])],email:'',phone:'',directory_id:'',hasLogin:false});
 };
 for(const profile of preferredProjectManagers)add(profile.name);
 for(const row of relevant){
  if(row.module==='projects')add(row.data?.manager_name);
  if(row.module==='project_managers')add(row.data?.name);
  if(row.module==='employees')add(row.data?.manager);
 }
 return [...choices.values()].sort((a,b)=>{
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
