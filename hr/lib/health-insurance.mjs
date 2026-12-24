import {companies,canonicalCompany,permission,permissionChoices,permittedRead,permittedWrite,saudiDate} from './modules.mjs';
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
const isoDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
export function normalizeHealthPolicy(input){
 const number=typeof input?.number==='string'?input.number.trim():'',insurer=typeof input?.insurer==='string'?input.insurer.trim():'',start=input?.start,end=input?.end;
 if(!number||number.length>120||insurer.length>160)throw Error('أدخل رقم بوليصة صالحًا (120 حرفًا كحد أقصى)');
 if(!isoDate(start)||!isoDate(end)||end<start)throw Error('تاريخ بداية ونهاية البوليصة غير صالحين');
 return {number,insurer,start,end};
}
export function healthPolicyEmployee(row,company){
 const d=row?.data||{};
 return Boolean(row?.module==='employees'&&canonicalCompany(row.company)===canonicalCompany(company)&&!d._deleted&&!d._archived&&!d.resignation_final&&['active','on_leave'].includes(d.employment_status||d.employee_status));
}
export function healthInsuranceEmployeeProjection(row){
 const d=row.data||{},linked=canonicalCompany(d.health_insurance_policy_company)===canonicalCompany(row.company)&&d.health_insurance_policy_end===d.health_insurance_expiry;
 return {id:row.id,revision:row.revision,name:d.name||'',number:d.code||row.code||'',workingCompany:d.working_company||row.company,status:d.employment_status||d.employee_status||'',sponsorship:d.sponsorship||'',sponsorCompany:d.sponsor_company||'',expiry:d.health_insurance_expiry||'',policyNumber:linked?d.health_insurance_policy_number||'':'',policyStart:linked?d.health_insurance_start||'':'',policyId:linked?d.health_insurance_policy_id||'':''};
}
export function healthInsuranceSponsorMatches(candidate,company){return candidate.sponsorship==='yes'&&(!candidate.sponsorCompany||canonicalCompany(candidate.sponsorCompany)===canonicalCompany(company));}
export function healthInsuranceDefaultSelection(candidate,company,policyId=''){
 return Boolean((policyId&&candidate.policyId===policyId)||healthInsuranceSponsorMatches(candidate,company));
}
export function healthInsurancePolicyPlan({user,company,policy,previous,revision,employees,selected,confirmed,policyId,today=saudiDate()}){
 if(!healthInsuranceCompanies(user).includes(company))throw Error('403');
 const data=normalizeHealthPolicy(policy);
 if(!Number.isSafeInteger(revision)||revision!==(previous?.revision||0))throw Error('تغيرت البوليصة؛ حدّث النافذة قبل الحفظ');
 if(!Array.isArray(selected)||selected.length>1000||new Set(selected.map(x=>x?.id)).size!==selected.length||selected.some(x=>typeof x?.id!=='string'||!Number.isSafeInteger(x.revision)))throw Error('قائمة الموظفين غير صالحة');
 if(selected.length&&confirmed!==true)throw Error('أكد أن الموظفين المحددين مشمولون فعليًا بالتأمين');
 if(selected.length&&(today<data.start||today>data.end))throw Error('احفظ البوليصة، ولا تحدّث سجلات الموظفين إلا خلال فترة سريانها');
 const byId=new Map(employees.filter(x=>healthPolicyEmployee(x,company)).map(x=>[x.id,x]));
 const changes=[];
 for(const item of selected){
  const row=byId.get(item.id);
  if(!row||row.revision!==item.revision)throw Error('تغير سجل موظف أو شركته أو حالته؛ حدّث النافذة');
  const patch={health_insurance_policy_id:policyId,health_insurance_policy_company:company,health_insurance_policy_number:data.number,health_insurance_start:data.start,health_insurance_policy_end:data.end,health_insurance_expiry:data.end,health_insurance_insurer:data.insurer};
  if(Object.entries(patch).some(([key,value])=>row.data[key]!==value))changes.push({row,next:{...row.data,...patch}});
 }
 return {data,changes,selected:selected.length};
}
