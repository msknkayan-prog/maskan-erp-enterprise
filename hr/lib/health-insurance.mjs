import {companies,canonicalCompany,permission,permissionChoices,permittedRead,permittedWrite,saudiDate,requestApprovalOwners} from './modules.mjs';
import {scopeIncludes} from './employee-manager-scope.mjs';
// Bulk policy management is intentionally limited to the platform administrator or
// unassigned, full-company HR accounts with employee edit permissions.
export function healthInsuranceAccess(user){
 if(!user||user.is_active===false)return false;
 if(user.role==='admin')return true;
 return user.role==='hr'&&permissionChoices(user.permissions).assigned_payroll_only!==true&&(user.projects==='*'||user.projects==null||user.projects==='')&&permittedRead(user,'employees')&&permittedWrite(user,'employees')&&permission(user,'employees','edit');
}
export function healthInsuranceCompanies(user){
 return healthInsuranceAccess(user)?companies.filter(c=>user.role==='admin'||scopeIncludes(user.companies,c,canonicalCompany)):[];
}
// Company-level aggregates respect full-company read permissions. HR read-only
// accounts can see expiry notices but cannot edit policies.
export function healthInsuranceNoticeCompanies(user){
 const officialHr=String(user?.email||'').trim().toLowerCase()===requestApprovalOwners.hr.email;
 const canRead=Boolean(user&&user.is_active!==false&&(user.role==='admin'||user.role==='hr'&&(officialHr||permissionChoices(user.permissions).assigned_payroll_only!==true)&&(user.projects==='*'||user.projects==null||user.projects==='')&&permittedRead(user,'employees')));
 return canRead?companies.filter(c=>user.role==='admin'||scopeIncludes(user.companies,c,canonicalCompany)):[];
}
const isoDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
export function normalizeHealthPolicy(input){
 const number=typeof input?.number==='string'?input.number.trim():'',insurer=typeof input?.insurer==='string'?input.insurer.trim():'',start=input?.start,end=input?.end;
 if(!number||number.length>120||insurer.length>160)throw Error('أدخل رقم بوليصة صالحًا (120 حرفًا كحد أقصى)');
 if(!isoDate(start)||!isoDate(end)||end<start)throw Error('تاريخ بداية ونهاية البوليصة غير صالحين');
 return {number,insurer,start,end};
}
export function healthPolicyEmployee(row,company){
 const d=row?.data||{};
 return Boolean(row?.module==='employees'&&canonicalCompany(row.company)===canonicalCompany(company)&&!d._deleted&&!d._archived&&!d.resignation_final&&['active','on_leave'].includes(d.employment_status||d.employee_status)&&healthInsuranceSponsorMatches({sponsorship:d.sponsorship,sponsorCompany:d.sponsor_company},company));
}
export function healthInsuranceEmployeeProjection(row){
 const d=row.data||{},linked=canonicalCompany(d.health_insurance_policy_company)===canonicalCompany(row.company)&&d.health_insurance_policy_end===d.health_insurance_expiry;
 return {id:row.id,revision:row.revision,name:d.name||'',number:d.code||row.code||'',workingCompany:d.working_company||row.company,status:d.employment_status||d.employee_status||'',sponsorship:d.sponsorship||'',sponsorCompany:d.sponsor_company||'',expiry:d.health_insurance_expiry||'',policyNumber:linked?d.health_insurance_policy_number||'':'',policyStart:linked?d.health_insurance_start||'':'',policyId:linked?d.health_insurance_policy_id||'':''};
}
export function healthInsuranceSponsorMatches(candidate,company){return candidate.sponsorship==='yes'&&(!candidate.sponsorCompany||canonicalCompany(candidate.sponsorCompany)===canonicalCompany(company));}
export function healthInsuranceDefaultSelection(candidate,company,policyId=''){
 return healthInsuranceSponsorMatches(candidate,company);
}
export function healthInsurancePolicyPlan({user,company,policy,previous,revision,employees,selected,confirmed,policyId,today=saudiDate()}){
 if(!healthInsuranceCompanies(user).includes(company))throw Error('403');
 const data=normalizeHealthPolicy(policy);
 if(!Number.isSafeInteger(revision)||revision!==(previous?.revision||0))throw Error('تغيرت البوليصة؛ حدّث النافذة قبل الحفظ');
 if(!Array.isArray(selected)||selected.length>1000||new Set(selected.map(x=>x?.id)).size!==selected.length||selected.some(x=>typeof x?.id!=='string'||!Number.isSafeInteger(x.revision)))throw Error('قائمة الموظفين غير صالحة');
 if(selected.length&&confirmed!==true)throw Error('أكد أن الموظفين المحددين مشمولون فعليًا بالتأمين');
 if(selected.length&&(today<data.start||today>data.end))throw Error('احفظ البوليصة، ولا تحدّث سجلات الموظفين إلا خلال فترة سريانها');
 const byId=new Map(employees.filter(x=>healthPolicyEmployee(x,company)).map(x=>[x.id,x]));
 if(!selected.length&&byId.size&&today>=data.start&&today<=data.end)throw Error('البوليصة سارية ولها موظفون على الكفالة؛ حدد الموظفين وأكد تحديث التأمين');
 const changes=[];
 for(const item of selected){
  const row=byId.get(item.id);
  if(!row||row.revision!==item.revision)throw Error('الموظف غير نشط أو ليس على كفالة الشركة أو تغير سجله؛ حدّث النافذة');
  const patch={health_insurance_policy_id:policyId,health_insurance_policy_company:company,health_insurance_policy_number:data.number,health_insurance_start:data.start,health_insurance_policy_end:data.end,health_insurance_expiry:data.end,health_insurance_insurer:data.insurer};
  if(Object.entries(patch).some(([key,value])=>row.data[key]!==value))changes.push({row,next:{...row.data,...patch}});
 }
 return {data,changes,selected:selected.length};
}

export function healthInsurancePolicyReminders({user,policies,employees,today=saudiDate()}){
 if(!isoDate(today))return [];
 const permitted=new Set(healthInsuranceNoticeCompanies(user)),seen=new Set(),out=[];
 for(const p of policies||[]){
  const company=canonicalCompany(p.company);
  if(p.module!=='health_insurance_policies'||!p.id||!permitted.has(company)||seen.has(company)||p.data?._deleted||p.data?._archived)continue;
  let policy;try{policy=normalizeHealthPolicy(p.data)}catch{continue}
  seen.add(company);
  const daysRemaining=Math.round((Date.parse(policy.end+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
  if(daysRemaining>30)continue;
  const eligible=(employees||[]).filter(r=>healthPolicyEmployee(r,company));
  const covered=new Set(eligible.filter(r=>{
   const d=r.data||{};return d.health_insurance_policy_id===p.id&&canonicalCompany(d.health_insurance_policy_company)===company&&d.health_insurance_policy_number===policy.number&&d.health_insurance_start===policy.start&&d.health_insurance_policy_end===policy.end&&d.health_insurance_expiry===policy.end;
  }).map(r=>r.id)).size;
  out.push({id:p.id,company,number:policy.number,insurer:policy.insurer,end:policy.end,daysRemaining,covered,eligible:new Set(eligible.map(r=>r.id)).size});
 }
 return out.sort((a,b)=>a.daysRemaining-b.daysRemaining||a.company.localeCompare(b.company,'ar'));
}

// Count policy records, not covered employees. A failed or initial fetch is not a verified zero.
export function healthInsuranceDashboardSummary(state,company=''){
 const verified=Boolean(state?.allowed&&!state.loading&&!state.error);
 const seen=new Set();let expired=0,upcoming=0;
 if(state?.allowed)for(const notice of state.notices||[]){
  if(!notice?.id||company&&canonicalCompany(notice.company)!==canonicalCompany(company)||!Number.isFinite(notice.daysRemaining)||notice.daysRemaining>30)continue;
  const key=canonicalCompany(notice.company)+'|'+notice.id;
  if(seen.has(key))continue;seen.add(key);
  if(notice.daysRemaining<0)expired++;else upcoming++;
 }
 return {verified,expired,upcoming,total:expired+upcoming,expiry:verified?(expired?'expired':upcoming?'due-soon':'normal'):'normal'};
}
