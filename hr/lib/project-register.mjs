import {unifiedProjectCode,projectWorkScopeLabel,projectContractDisplay} from './project-groups.mjs';
import {employeeRegisterValue,isInternalManagerAccount,managerDisplayLabel} from './employee-register.mjs';

import {canonicalManagerPersonnelName} from './project-manager-roster.mjs';

// Each project column has one distinct key; salary is derived from personnel,
// not copied into the project record or confused with the numeric project code.
export const projectRegisterFields=[
 {key:'name',label:'اسم المشروع'},
 {key:'main_customer',label:'اسم العميل الرئيسي'},
 {key:'code',label:'رمز المشروع'},
 {key:'work_scope',label:'نوع الأعمال'},
 {key:'contract_no',label:'رقم العقد المستقل'},
 {key:'executing_company',label:'الشركة المنفذة'},
 {key:'department',label:'قسم المشروع'},
 {key:'project_status',label:'حالة المشروع'},
 {key:'manager_name',label:'اسم مدير المشروع'},
 {key:'site_engineer',label:'مهندس الموقع'},
 {key:'city',label:'المدينة'},
 {key:'address',label:'موقع المشروع'},
 {key:'active_employee_count',label:'الموظفون النشطون'},
 {key:'monthly_salary_total',label:'إجمالي الرواتب الشهرية للموظفين النشطين'},
 {key:'manager_email',label:'بريد حساب مدير المشروع'},
 {key:'director_email',label:'بريد مدير المشاريع'},
 {key:'latitude',label:'خط العرض'},
 {key:'longitude',label:'خط الطول'},
 {key:'radius',label:'نطاق الحضور بالمتر'}
];

export function projectActiveEmployees(project,records=[]){
 return records.filter(row=>row.module==='employees'&&row.data?.project_id===project.id&&
  !row.data?._archived&&!row.data?._deleted&&
  ['active','نشط','على رأس العمل','علي راس العمل'].includes(String(row.data.employment_status||row.data.employee_status||'').trim()));
}

export function projectRegisterValue(project,key,records=[],members=[]){
 const data=project.data||{};
 if(key==='work_scope')return projectWorkScopeLabel(project);
 if(key==='contract_no')return projectContractDisplay(project);
 if(key==='executing_company')return data.executing_company||project.company||'';
 if(key==='code'){
  return unifiedProjectCode(project);
 }
 if(key==='manager_email'&&isInternalManagerAccount(data.manager_email))return managerDisplayLabel(data.manager_email,records,data.manager_name,project.company,members);
 if(key==='director_email'&&isInternalManagerAccount(data.director_email))return managerDisplayLabel(data.director_email,records,data.director_name,project.company,members);
 if(key==='manager_name'){
  // Documented project ownership is separate from the account routing approvals.
  if(String(data.project_manager_name||'').trim())return canonicalManagerPersonnelName(data.project_manager_name,records);
  const account=members.find(m=>String(m.email||'').trim().toLowerCase()===String(data.manager_email||'').trim().toLowerCase());
  if(account)return managerDisplayLabel(data.manager_email,records,data.manager_name,project.company,members);
  if(isInternalManagerAccount(data.manager_email)||isInternalManagerAccount(data.manager_name))return managerDisplayLabel(data.manager_email||data.manager_name,records,data.manager_name,project.company,members);
  if(String(data.manager_name||'').trim())return canonicalManagerPersonnelName(data.manager_name,records);
  const linked=records.filter(r=>r.module==='employees'&&r.data?.project_id===project.id&&!r.data?._deleted&&!r.data?._archived);
  const unique=[...new Set(linked.map(r=>canonicalManagerPersonnelName(r.data?.manager||r.data?.direct_manager,records)).filter(Boolean))];
  return unique.length===1?unique[0]:unique.length>1?'يحتاج تحديد مدير المشروع':'غير معيّن';
 }
 if(key==='active_employee_count')return projectActiveEmployees(project,records).length;
 if(key==='monthly_salary_total')return projectActiveEmployees(project,records).reduce((sum,employee)=>{
  const value=Number(employeeRegisterValue(employee,'salary',records));
  return sum+(Number.isFinite(value)?value:0);
 },0);
 return data[key]??'';
}
