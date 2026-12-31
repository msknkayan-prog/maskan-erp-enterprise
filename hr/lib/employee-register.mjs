import {normalizedJobTitle} from './job-titles.mjs';
import {unifiedProjectCode,projectContractDisplay} from './project-groups.mjs';
import {employeeProjectCompanyMatches} from './employee-project-company.mjs';
import {employeeManagerAssignment} from './employee-manager-scope.mjs';
import {linkedManagerEmployeeName,canonicalManagerPersonnelName} from './project-manager-roster.mjs';
import {annualLeave,leaveAccrualAsOf,leaveEntitlement,employeeLeaveBalanceSummary,firstYearLeaveStatus,nextContractExpiry,serviceDuration,companyDisplayName} from './modules.mjs';
export const employeeRegisterFields = [
 ['working_company','الشركة التي يعمل بها'],['code','الرقم الوظيفي'],['name','اسم الموظف'],['sponsorship','حالة الكفالة'],['manager','مدير المشروع (المدير المباشر)'],['project_code','رمز المشروع'],['project_manager_name','مدير المشروع (المدير المباشر)'],['project_documented_manager','مدير المشروع (بيانات المشروع)'],
 ['hire_date','تاريخ المباشرة الفعلي'],['contract_start','تاريخ بداية العقد الحالي'],['job','المسمى الوظيفي'],['department','القسم'],
 ['nationality','الجنسية'],['gender','الجنس'],['identity','الهوية أو الإقامة'],['phone','الجوال'],
 ['email','البريد الإلكتروني'],['basic','الراتب الأساسي'],['housing','بدل السكن'],
 ['transport','بدل النقل'],['salary','الراتب الشهري الإجمالي'],['bank_amount','تحويل بنكي'],['cash_amount','المتبقي كاش'],['payment_method','طريقة الصرف'],['bank','البنك'],
 ['iban','الآيبان'],['opening_leave','رصيد افتتاحي للإجازات'],['accrued_leave','الإجازة المتراكمة منذ التعيين'],['entitled_leave','رصيد الإجازة المستحق (يوم)'],['used_leave','الإجازات المستهلكة (يوم)'],['current_leave','رصيد الإجازة المتبقي (يوم مكتسب)'],['first_year_leave_policy','استخدام إجازة السنة الأولى'],['ticket_entitled','التذاكر المستحقة (ذهاب وعودة)'],['ticket_used','التذاكر المستخدمة'],['ticket_remaining','التذاكر المتبقية'],
 ['supervisor_account','حساب مدير المشروع (المدير المباشر)'],
 ['home_phone','هاتف الموظف في البلد الأم'],['employment_status','حالة الموظف'],
 ['project_id','اسم المشروع'],['project_customer','عميل المشروع'],['project_contract_no','رقم عقد المشروع'],['project_executing_company','الشركة المنفذة للمشروع'],['project_department','قسم المشروع'],['project_status','حالة المشروع'],['project_site_engineer','مهندس الموقع'],['project_location','موقع المشروع'],
 ['leave_restart_date','تاريخ بداية الاستحقاق بعد التسوية'],['latest_leave','آخر طلب إجازة معتمد'],
 ['service_years','مدة الخدمة (سنوات / أشهر / أيام)'],['service_total_days','إجمالي أيام الخدمة']
].map(([key,label])=>({key,label,type:'register'}));
export function employeeHasProject(data,id){
 if(!id)return false;
 return data?.project_id===id||(Array.isArray(data?.cost_allocations)&&data.cost_allocations.some(part=>part?.project_id===id));
}
// Cost links are a display relationship, not a grant of project-level access.
export function employeeLinkedProjects(employee,records){
 const data=employee.data||{};
 const ids=new Set([data.project_id,data.cost_project_id,...(Array.isArray(data.cost_allocations)?data.cost_allocations.map(p=>p?.project_id):[])].filter(Boolean));
 return records.filter(p=>p.module==='projects'&&ids.has(p.id)&&!p.data?._deleted&&!p.data?._archived&&employeeProjectCompanyMatches(p.company,p.data?._shared_companies,employee.company,data.working_company));
}
// Authentication identifiers are never human-readable manager labels.
export const isInternalManagerAccount=value=>/@accounts\.maskan\.invalid$/i.test(String(value||'').trim());
export function managerDisplayLabel(account,records=[],fallback='',company='',members=[]){
 const email=String(account||'').trim().toLowerCase();
 const label=v=>typeof v==='string'&&v.trim()&&!v.includes('@')?canonicalManagerPersonnelName(v,records):'';
 const live=r=>!r.data?._deleted&&!r.data?._archived;
 const member=members.find(m=>String(m.email||'').trim().toLowerCase()===email&&m.is_active!==false);
 const directory=records.filter(r=>r.module==='project_managers'&&live(r)&&email&&String(r.data?.email||'').trim().toLowerCase()===email);
 const project=records.filter(r=>r.module==='projects'&&live(r)&&email&&String(r.data?.manager_email||'').trim().toLowerCase()===email);
 const unique=values=>{const names=[...new Set(values.map(label).filter(Boolean))];return names.length===1?names[0]:'';};
 return label(records.find(r=>r.module==='employees'&&r.id===member?.employee_id&&live(r))?.data?.name)||label(member?.employee_name)||unique(directory.filter(r=>r.company===company).map(r=>r.data.name))||unique(directory.map(r=>r.data.name))||label(fallback)||unique(project.map(r=>r.data.manager_name))||label(member?.username)||(email?'اسم المدير يحتاج مراجعة':'');
}
export function employeeRegisterValue(row,key,rows,members=[]){
 const data=row.data||{};
 const projectMetadata={project_customer:'main_customer',project_contract_no:'contract_no',project_executing_company:'executing_company',project_department:'department',project_status:'project_status',project_site_engineer:'site_engineer',project_location:'address',project_documented_manager:'project_manager_name'};
 const project=(Object.hasOwn(projectMetadata,key)||['manager','supervisor_account','project_manager_name','project_code','project_id'].includes(key))?rows.find(item=>item.id===data.project_id&&item.module==='projects'&&!item.data?._deleted&&!item.data?._archived):null;
 const service=key==='accrued_leave'?annualLeave(data.hire_date,leaveAccrualAsOf(data)):null;
 const leaves=['entitled_leave','used_leave','current_leave','latest_leave'].includes(key)?rows.filter(item=>item.module==='leave'&&['approved','historical_consumed'].includes(item.status)&&item.data.employee_id===row.id):[];

 if(key==='working_company')return companyDisplayName(data.working_company||row.company);
 if(Object.hasOwn(projectMetadata,key)){
  const field=projectMetadata[key];
  // Always use the current linked project where visible. Cached data is valid
  // only for the same project ID, so reassignment never displays old metadata.
  if(project){
   const pd=project.data||{};
   if(key==='project_contract_no')return projectContractDisplay(project);
   if(key==='project_executing_company')return companyDisplayName(pd.executing_company||project.company);
   if(key==='project_documented_manager')return canonicalManagerPersonnelName(pd.project_manager_name||pd.manager_name||'',rows);
   return pd[field]??'';
  }
  if(data.project_id&&data._project_metadata_id===data.project_id){
   return data[key==='project_documented_manager'?'project_manager_name':key]??'';
  }
  return '';
 }
 if(key==='manager'||key==='supervisor_account'){
  const a=employeeManagerAssignment(row,rows);
  if(data._manager_assignment_excluded&&!a.email)return '';
  if(key==='supervisor_account'&&!isInternalManagerAccount(a.email))return a.email||'';
  if(a.email){
   const member=members.find(m=>String(m.email||'').trim().toLowerCase()===a.email);
   const linked=member&&linkedManagerEmployeeName(member,rows);
   if(linked)return linked;
   if(isInternalManagerAccount(a.email))return managerDisplayLabel(a.email,rows,a.source==='delegated'?'':a.source==='project'?a.project?.data?.manager_name:a.directName,a.company,members);
   const directory=rows.find(item=>item.module==='project_managers'&&!item.data?._deleted&&!item.data?._archived&&String(item.data?.email||'').trim().toLowerCase()===a.email&&item.company===a.company);
   const managed=rows.find(item=>item.module==='projects'&&!item.data?._deleted&&!item.data?._archived&&String(item.data?.manager_email||'').trim().toLowerCase()===a.email&&item.company===a.company);
   if(a.source==='delegated')return canonicalManagerPersonnelName(directory?.data?.name||managed?.data?.manager_name||a.email,rows);
   return canonicalManagerPersonnelName(directory?.data?.name||(a.source==='project'?a.project?.data?.manager_name:a.directName)||managed?.data?.manager_name||a.email,rows);
  }
  if(a.directName)return canonicalManagerPersonnelName(a.directName,rows);
  if(key==='manager'&&!data._manager_assignment_excluded&&!data._direct_manager_manual&&!project?.data?.manager_email&&project?.data?.manager_name)return canonicalManagerPersonnelName(project.data.manager_name,rows);
 }
 if(key==='project_code'){
  const code=String(unifiedProjectCode(project)||data.project_number||data.project_code||data.extra_fields?.['رقم المشروع']||'').trim();
  return /^\d+$/.test(code)?code:'';
 }
 if(key==='project_manager_name')return employeeRegisterValue(row,'manager',rows,members)||'';
 if(key==='project_id'){
  const legacy=String(data.project_name||data['اسم المشروع']||'').trim();
  const primary=project?.data.name||row.current_employee_project_name||(legacy?'غير مرتبط — '+legacy:data.project_id?'مرجع مشروع يحتاج مراجعة':'');
  const allocated=(Array.isArray(data.cost_allocations)?data.cost_allocations:[]).map(part=>{
   const record=rows.find(item=>item.module==='projects'&&item.id===part?.project_id&&!item.data?._deleted);
   const name=record?.data?.name||part?.project_name;
   if(!name)return '';
   const percent=Number(part.percent);
   return Number.isFinite(percent)&&percent>0?name+' ('+percent+'%)':name;
  });
  const costs=allocated.filter(Boolean);
  if(!costs.length)return primary;
  return [primary&&'الأساسي: '+primary,'توزيع التكلفة: '+costs.join('، ')].filter(Boolean).join(' • ');
 }
 if(key==='contract_expiry')return data.contract_expiry_mode==='manual'?(data.contract_expiry||'حدد تاريخ انتهاء العقد'):nextContractExpiry(data.contract_start||data.hire_date)||'أكمل تاريخ التعيين';
 if(key==='service_years'){const span=serviceDuration(data.hire_date,data.resignation_final?.date||undefined);return span?span.years+' سنة، '+span.months+' شهر، '+span.days+' يوم':'أكمل تاريخ التعيين';}
 if(key==='service_total_days'&&data.resignation_final?.date&&data.resignation_service_days!=null)return data.resignation_service_days;
 if(key==='service_total_days')return serviceDuration(data.hire_date,data.resignation_final?.date||undefined)?.totalDays??'أكمل تاريخ التعيين';
 if(['ticket_entitled','ticket_used','ticket_remaining'].includes(key)){const b=row.employee_ticket_summary;if(!b)return 'غير متاح';return b[({ticket_entitled:'earned',ticket_used:'used',ticket_remaining:'remaining'})[key]]??'أكمل تاريخ المباشرة';}
 if(key==='first_year_leave_policy'){const s=row.employee_leave_summary||firstYearLeaveStatus(data);return !s.anniversary?'تاريخ التعيين غير مسجل':!s.firstYear?'أكمل السنة الأولى':s.policy==='allow_early'?'مسموح قبل السنة':'بعد إكمال السنة '+s.anniversary;}
 if(key==='accrued_leave'&&row.employee_leave_summary)return row.employee_leave_summary.accrued??'أكمل تاريخ التعيين';
 if(key==='accrued_leave')return data.leave_restart_date?leaveEntitlement(data):data.contract_expiry_mode!=='manual'&&data.leave_balance_mode==='manual'?Number(data.manual_leave_entitlement||0):service?.accrued??'أكمل تاريخ التعيين';
 if(key==='entitled_leave'||key==='used_leave'){
  const summary=row.employee_leave_summary||employeeLeaveBalanceSummary(data,leaves);
  if(key==='used_leave')return summary.used;
  return summary.complete===false&&!summary.entitled&&data.leave_balance_mode!=='manual'?'أكمل تاريخ التعيين':summary.entitled??'أكمل تاريخ التعيين';
 }
 if(key==='current_leave'){
  // The earned balance is not the number of days the employee may schedule today.
  // A deferred first-year policy never changes or zeros the earned balance.
  if(data.resignation_final?.date&&data.resignation_settlement_id)return data.resignation_leave_settled===true?0:data.resignation_leave_days==null?'رصيد نهائي للمراجعة':data.resignation_leave_days;
  const summary=row.employee_leave_summary||employeeLeaveBalanceSummary(data,leaves);
  const validHire=Boolean(summary.anniversary||firstYearLeaveStatus(data).anniversary);
  const manual=data.contract_expiry_mode!=='manual'&&data.leave_balance_mode==='manual';
  // A confirmed zero opening balance alone does not establish earned service without a hire date.
  if(summary.remaining==null||(!validHire&&!manual&&summary.accrued==null&&summary.entitled===0))return 'أكمل تاريخ التعيين';
  return summary.remaining;
 }
 if(key==='latest_leave'){
  const latest=[...leaves].sort((a,b)=>String(b.data.request_date||b.data.start||b.created_at).localeCompare(String(a.data.request_date||a.data.start||a.created_at)))[0];
  return latest?[latest.data.request_date||latest.data.start,latest.code].filter(Boolean).join(' · '):data.last_leave_request||data.extra_fields?.['آخر طلب إجازة معتمد']||'';
 }
 // Read canonical form fields first, then imported Excel field names.
 // Do not rewrite the source values or derive salary proportions during display.
 const imported={
  code:['employee_number','الرقم الوظيفي'],
  name:['employee_name','اسم الموظف'],
  project_code:['project_number','رقم المشروع'],
  job:['job_title','المسمى الوظيفي'],
  identity:['national_id','الهوية أو الإقامة'],
  basic:['basic_salary','الراتب الأساسي'],
  housing:['housing_allowance','بدل السكن'],
  transport:['transport_allowance','بدل النقل'],
  sponsorship:['sponsorship_status','حالة الكفالة'],
  employment_status:['employee_status','حالة الموظف'],
  salary:['total_monthly_salary','الأجر الشهري الإجمالي'],
  manager:['direct_manager','المدير المباشر'],
  opening_leave:['opening_leave_balance','رصيد افتتاحي للإجازات'],
  phone:['mobile','الجوال'],
  hire_date:['hire_date','تاريخ المباشرة الفعلي']
 };
 const field=employeeRegisterFields.find(field=>field.key===key);
 const candidates=[key,...(imported[key]||[]),field?.label].filter(Boolean);
 for(const candidate of candidates){
  const value=data[candidate]??data.extra_fields?.[candidate];
  if(value!==undefined&&value!==null&&value!==''){
   if(key==='sponsorship'){
    if(value==='yes'||value==='على الكفالة'||value==='علي الكفالة')return 'على الكفالة';
    if(value==='no'||value==='خارج الكفالة')return 'خارج الكفالة';
    return 'غير محددة';
   }
   return key==='job'?normalizedJobTitle(value):value;
  }
 }
 return '';
}

