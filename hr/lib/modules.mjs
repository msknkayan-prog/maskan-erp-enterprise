import {companyPaperMarginFields,companyPaperFieldKeys,normalizeCompanyPaperField} from './company-paper-layout.mjs';
import {isServiceDate,serviceAnniversary,serviceYearWindow} from './service-year.mjs';
import {deductionTypes} from './deduction-types.mjs';
import {normalizedJobTitle} from './job-titles.mjs';
import {isFullyPaidLeave} from './paid-leave.mjs';
import {managerPayrollScope} from './manager-payroll-scope.mjs';
export const companies=['رياح الاعمار','مسكن الكيان','شركة البلد المتحدة','شركة احواض الطاقة','سمارت برووف','مشاريع حصن الحضارة','المعايير العصرية','بيت الكيان'];
export const companyDisplayName=(value)=>value==='المعايير العصرية'?'مؤسسة المعايير العصرية لأعمال التكييف':value;
import {canonicalCompany} from './employee-project-company.mjs';
export {canonicalCompany};
import {employeeManagerAssignment,employeeRequestManager,managerRegisterIncludes,scopeIncludes} from './employee-manager-scope.mjs';
const f=(key,label,type='text',required=false)=>({key,label,type,required});
export const modules={
 vehicles:{label:'إدارة سيارات الشركة',singular:'سيارة',icon:'cart',group:'الإدارة والإعدادات',fields:[f('name','نوع السيارة وموديلها','text',true),f('code','رقم اللوحة','text',true),f('driver_name','السائق / المسؤول عنها'),f('license_expiry','انتهاء رخصة القيادة','date'),f('insurance_expiry','انتهاء التأمين','date',true),f('registration_expiry','انتهاء الاستمارة','date',true),f('inspection_expiry','انتهاء الفحص الدوري','date'),f('insurance_company','شركة التأمين'),f('policy_no','رقم وثيقة التأمين'),f('notes','ملاحظات','textarea')]},
 office_rents:{label:'مستحقات إيجارات المكاتب',singular:'إيجار مكتب سنوي',icon:'building',group:'المالية',fields:[f('name','اسم المكتب / الفرع','text',true),f('contract_no','رقم عقد الإيجار','text',true),f('lessor','المؤجر','text',true),f('start','بداية الفترة السنوية','date',true),f('end','انتهاء الإيجار','date',true),f('due_date','تاريخ استحقاق الإيجار','date',true),f('annual_amount','الإيجار السنوي (ريال)','number',true),f('paid_amount','إجمالي المسدد (ريال)','number'),f('payment_date','تاريخ آخر سداد','date'),f('payment_reference','مرجع آخر سداد'),f('address','عنوان المكتب'),f('notes','ملاحظات','textarea')]},
 employees:{label:'الموظفون',singular:'موظف',icon:'users',group:'شؤون الموظفين',fields:[f('name','اسم الموظف','text',true),f('code','الرقم الوظيفي','text',true),f('document_no','رقم نموذج بيانات الموظف'),f('job','المسمى الوظيفي'),f('department','القسم'),f('project_id','المشروع','project'),f('email','البريد الإلكتروني','email'),f('employment_status','حالة الموظف','employment'),f('nationality','الجنسية'),f('gender','الجنس','gender'),f('identity','الهوية / الإقامة'),f('phone','الجوال'),f('home_phone','هاتف البلد الأم'),f('hire_date','تاريخ التعيين','date'),f('contract_start','تاريخ بداية العقد الحالي','date'),f('probation','فترة التجربة'),f('probation_start','بداية فترة التجربة','date'),f('probation_end','نهاية فترة التجربة','date'),f('salary','الأجر الشهري الإجمالي','number',true),f('basic','الراتب الأساسي','number'),f('bank_amount','التحويل البنكي الشهري','number'),f('cash_amount','المبلغ كاش (محسوب تلقائيًا)','number'),f('sponsorship','حالة الكفالة','sponsorship',true),f('sponsor_company','الشركة الكفيلة','text'),f('leave_restart_date','تاريخ بداية الاستحقاق بعد التسوية','date'),f('leave_balance_mode','طريقة احتساب رصيد الإجازة','calculation_mode'),f('manual_leave_entitlement','إجمالي رصيد الإجازة المستحق يدويًا','number'),f('opening_leave','رصيد الإجازات المرحّل يدويًا','number'),f('opening_leave_confirmed','اعتماد الرصيد المرحّل','ticket_eligibility'),f('bank','اسم البنك'),f('iban','الآيبان'),f('iqama_expiry','انتهاء الإقامة','date'),f('health_insurance_expiry','انتهاء التأمين الصحي','date'),f('contract_expiry_mode','طريقة تحديد انتهاء العقد','calculation_mode'),f('contract_expiry','انتهاء العقد','date'),f('manager','المدير المباشر'),f('direct_manager_id','مرجع المدير المباشر','internal'),f('payment_method','طريقة الصرف','method'),f('supervisor_account','رقم حساب المدير المباشر'),f('last_leave_request','آخر طلب إجازة معتمد'),f('last_return_date','آخر مباشرة بعد إجازة','internal'),f('last_return_leave_id','مرجع آخر مباشرة','internal'),f('last_return_absence_days','أيام الغياب بآخر مباشرة','internal'),f('last_return_payable_days','أيام الاستحقاق بآخر مباشرة','internal'),f('last_return_absence_amount','خصم الغياب بآخر مباشرة','internal'),f('last_return_payroll_month','شهر آخر مباشرة','internal'),f('notes','ملاحظات','textarea')]},
 leave:{label:'الإجازات',singular:'طلب إجازة',icon:'calendar',group:'شؤون الموظفين',fields:[f('employee_id','الموظف','employee',true),f('leave_type','نوع الإجازة','leave_type'),f('leave_payment','تصنيف الإجازة من الرصيد السنوي','leave_payment'),f('unpaid_days','أيام الإجازة غير المدفوعة','number'),f('contact_phone','هاتف التواصل أثناء الإجازة'),f('replacement','الموظف البديل'),f('request_date','تاريخ طلب الإجازة','date'),f('last_work_day','آخر يوم عمل قبل الإجازة','date'),f('last_return','تاريخ آخر مباشرة سابقة','date'),f('conduct','تقييم السلوك'),f('ticket','استحقاق تذكرة السفر','ticket_eligibility'),f('ticket_due_date','تاريخ استحقاق التذكرة','date'),f('other_reason','توضيح الأسباب الأخرى'),f('start','من تاريخ','date',true),f('end','إلى تاريخ','date',true),f('expected_return','تاريخ المباشرة المتوقع بعد الإجازة','date'),f('return_record_id','مرجع محضر المباشرة','internal'),f('actual_return','المباشرة الفعلية','internal'),f('holiday_policy','احتساب أيام العطلة','holiday_policy'),f('holiday_dates','تواريخ العطلات الواقعة داخل الإجازة'),f('days','عدد الأيام','number',true),f('notes','الملاحظات','textarea')]},
 advances:{label:'السلف',singular:'طلب سلفة',icon:'wallet',group:'شؤون الموظفين',fields:[f('employee_id','الموظف','employee',true),f('amount','قيمة السلفة','number',true),f('date','التاريخ','date',true),f('installments','عدد الأقساط','number'),f('monthly_deduction','مبلغ الاستقطاع الشهري','number'),f('first_month','شهر أول قسط','month'),f('schedule_mode','طريقة استقطاع السلفة','advance_schedule'),f('advance_payment_method','طريقة صرف السلفة (الكاش افتراضيًا)','advance_payment'),f('notes','سبب السلفة','textarea',true)]},
 scheduled_deductions:{label:'الخصومات المجدولة',singular:'خصم جديد',icon:'wallet',group:'شؤون الموظفين',fields:[f('employee_id','الموظف','employee',true),f('deduction_type','نوع الخصم','deduction_type',true),f('amount','إجمالي الخصم','number',true),f('date','تاريخ الطلب','date',true),f('installments','عدد الأقساط (1 للخصم المباشر)','number',true),f('first_month','شهر أول خصم','month',true),f('notes','سبب الخصم والسند النظامي','textarea',true)]},
 work_suspensions:{label:'الإيقاف عن العمل',singular:'قرار إيقاف عن العمل',icon:'alert',group:'شؤون الموظفين',fields:[f('employee_id','الموظف','employee',true),f('date','تاريخ القرار','date',true),f('last_work_day','تاريخ آخر يوم عمل','date',true),f('start_date','بداية الإيقاف','date',true),f('notes','سبب الإيقاف والسند النظامي','textarea',true),f('salary_instruction','تعليمات الاستحقاق المالي','textarea'),f('salary_treatment','معاملة الراتب أثناء الإيقاف','suspension_salary')]},
 warnings:{label:'الإنذارات',singular:'إنذار',icon:'alert',group:'شؤون الموظفين',fields:[f('employee_id','الموظف','employee',true),f('warning_type','نوع الإنذار','warning_type'),f('sequence','رقم الإنذار','number'),f('required_action','الإجراء المطلوب'),f('name','موضوع الإنذار','text',true),f('date','التاريخ','date',true),f('notes','تفاصيل الإنذار','textarea',true)]},
 payroll_batches:{label:'المسيرات الشهرية',singular:'مسير شهري',icon:'chart',group:'المالية',fields:[f('month','الشهر'),f('employee_count','عدد الموظفين','number')]},
 payroll:{label:'الرواتب',singular:'مسير موظف',icon:'chart',group:'المالية',fields:[f('employee_id','الموظف','employee',true),f('month','شهر الراتب','month',true),f('bonus','المكافآت','number'),f('extra_allowance','بدلات إضافية','number'),f('overtime_hours','الساعات الإضافية','number'),f('absence_days','أيام الغياب','number'),f('absence_deduction','خصم الغياب','number'),f('advance_deduction','خصم السلف','number'),f('deductions','الخصميات المعتمدة','number'),f('method','طريقة الصرف','method',true),f('cash_amount','صرف كاش','number'),f('bank_amount','تحويل بنكي','number'),f('notes','بيان الخصميات','textarea')]},
 settlements:{label:'المخالصات',singular:'مخالصة',icon:'file',group:'المالية',fields:[f('employee_id','الموظف','employee',true),f('date','التاريخ','date',true),f('amount','المستحقات قبل الخصم','number',true),f('deductions','الخصميات','number'),f('monthly_salary','الأجر الشهري المرجعي','number'),f('rejoining_date','تاريخ المباشرة','date'),f('wages_from','بداية فترة الأجور','date'),f('wages_to','نهاية فترة الأجور','date'),f('wages_amount','أجور مستحقة','number'),f('leave_days','أيام الإجازة المتبقية','number'),f('leave_amount','تعويض الإجازة','number'),f('ticket_amount','قيمة التذكرة','number'),f('service_amount','نهاية الخدمة المدخلة','number'),f('other_amount','مستحقات أخرى','number'),f('last_work_date','آخر يوم عمل','date'),f('termination_reason','سبب انتهاء العلاقة'),f('ticket_note','بيان التذكرة'),f('service_days','مدة نهاية الخدمة بالأيام','number'),f('other_note','بيان المستحقات الأخرى'),f('deduction_note','سبب الخصميات'),f('amount_words','المبلغ كتابة'),f('beneficiary_name','اسم المستفيد'),f('beneficiary_identity','هوية المستفيد'),f('bank_name','اسم البنك'),f('bank_code','رمز البنك'),f('account_no','رقم الحساب'),f('iban','الآيبان'),f('notes','تفاصيل التسوية','textarea',true)]},
 project_managers:{label:'دليل مدراء المشاريع',singular:'بيانات مدير مشروع',icon:'users',group:'الإدارة والإعدادات',fields:[f('name','اسم مدير المشروع','text',true),f('email','بريد حساب مدير المشروع','email',true),f('phone','رقم الجوال'),f('job','المسمى الوظيفي'),f('department','الإدارة / القسم'),f('notes','ملاحظات','textarea')]},
 projects:{label:'المشاريع والتكليفات',singular:'مشروع موظفين',icon:'building',group:'الإدارة والإعدادات',fields:[f('name','اسم المشروع','text',true),f('code','رمز المشروع','text',true),f('work_scope','نوع الأعمال','project_work_scope'),f('contract_no','رقم العقد المستقل','text'),f('main_customer','اسم العميل الرئيسي','text'),f('executing_company','الشركة المنفذة'),f('department','قسم المشروع'),f('project_status','حالة المشروع'),f('project_manager_name','مدير المشروع (بيانات المشروع)'),f('site_engineer','مهندس الموقع'),f('city','المدينة'),f('manager_email','بريد مدير المشروع (حساب الاعتماد)','email'),f('director_email','بريد مدير المشاريع','email'),f('latitude','خط العرض','coordinate'),f('longitude','خط الطول','coordinate'),f('radius','نطاق الحضور بالمتر','number'),f('address','عنوان الموقع')]},
 appointments:{label:'التعيين والمباشرة',singular:'نموذج تعيين ومباشرة',icon:'file',group:'شؤون الموظفين',fields:[f('employee_id','الموظف','employee'),f('date','تاريخ النموذج','date',true),f('actual_start','تاريخ المباشرة','date',true),f('document_no','رقم نموذج التعيين'),f('direct_manager','المسؤول المباشر'),f('work_location','مقر العمل'),f('contract_end','نهاية التعاقد','date'),f('work_hours','ساعات العمل حسب الاتفاق'),f('form_status','حالة تجهيز النموذج'),f('contract_type','نوع العقد'),f('probation','فترة التجربة'),f('notes','شروط وملاحظات','textarea')]},
 resignations:{label:'الاستقالات',singular:'طلب استقالة',icon:'file',group:'شؤون الموظفين',fields:[f('employee_id','الموظف','employee',true),f('date','تاريخ الطلب','date',true),f('last_day','آخر يوم عمل مقترح','date',true),f('notes','سبب الاستقالة','textarea',true),f('handover','تسليم العهد والأعمال','textarea')]},
 returns:{label:'المباشرة بعد الإجازة',singular:'مباشرة بعد إجازة',icon:'calendar',group:'شؤون الموظفين',fields:[f('employee_id','الموظف','internal'),f('leave_id','طلب الإجازة المعتمد','leave',true),f('leave_start','بداية الإجازة','internal'),f('leave_end','نهاية الإجازة','internal'),f('expected_return','تاريخ المباشرة المتوقع','internal'),f('actual_return','تاريخ المباشرة الفعلي','date',true),f('notes','ملاحظة / سبب التصحيح','textarea')]},
 terminations:{label:'إنهاء الخدمة',singular:'ملف إنهاء خدمة',icon:'file',group:'شؤون الموظفين',fields:[f('employee_id','الموظف','employee',true),f('date','تاريخ إنهاء الخدمة','date',true),f('notes','سبب إنهاء الخدمة','textarea',true),f('resignation_id','مرجع الاستقالة'),f('handover','تسليم العهد والأعمال','textarea'),f('case_status','حالة الملف','case_status')]},
 leave_dues:{label:'مستحقات الإجازة',singular:'بيان مستحقات إجازة',icon:'wallet',group:'المالية',fields:[f('leave_id','طلب الإجازة','leave',true),f('salary_basis','أساس الراتب المراجع','number',true),f('days','أيام الاستحقاق','number',true),f('ticket_count','عدد تذاكر الذهاب والعودة','number'),f('travel_amount','قيمة التذكرة','number'),f('ticket_description','تفاصيل التذكرة'),f('other_amount','إضافات أخرى','number'),f('other_description','تفاصيل الإضافات'),f('deductions','الخصميات','number'),f('deduction_reason','بيان الخصومات'),f('payment_note','ملاحظات الصرف'),f('notes','ملاحظات','textarea')]},
 repayments:{label:'سداد السلف',singular:'سداد سلفة',icon:'wallet',group:'المالية',fields:[f('advance_id','السلفة المعتمدة','advance',true),f('amount','المبلغ المسدد','number',true),f('date','تاريخ السداد','date',true),f('code','مرجع السداد','text',true),f('payroll_month','شهر الاستقطاع','month'),f('payroll_reference','مرجع مسير الرواتب'),f('method','طريقة السداد','method'),f('notes','ملاحظات','textarea')]},
 company_profiles:{label:'هوية الشركات',singular:'هوية شركة',icon:'building',group:'الإدارة والإعدادات',fields:[f('name','الاسم الرسمي للشركة','text',true),f('english_name','اسم الشركة باللغة الإنجليزية'),f('commercial_registration','رقم السجل التجاري'),f('vat_registration','الرقم الضريبي للشركة'),f('bank_name','اسم البنك'),f('iban','رقم الآيبان'),f('bank_account','رقم الحساب البنكي'),f('phone','الهاتف'),f('email','البريد الإلكتروني','email'),f('mobile','الجوال'),f('website','الموقع الإلكتروني','url'),f('city','المدينة'),f('address','العنوان','textarea'),...companyPaperMarginFields.map(([key,label])=>f(key,'هامش '+label+' (مم)')),f('print_footer','تذييل الورقة','textarea')]}

};
// Worksite company is distinct from the legal employer used for access and payroll.
modules.employees.fields.splice(2,0,f('working_company','الشركة التي يعمل بها','work_company'));
export const workflow=['draft','project_manager','projects_director','hr','approved'];
// The finance approver also manages the Accounting project. Permissions for
// approval stages are tied to existing verified accounts, not exclusive roles.
export const requestApprovalOwners={
 projects_director:{email:'mskn.kayan@gmail.com',name:'مجدي محجوب — المدير العام'},
 hr:{email:'magdiosman0@gmail.com',name:'م. محمد يوسف — شؤون الموظفين'},
 finance:{email:'altoom1900@gmail.com',name:'مصعب عبد القيوم — المالية والصرف'}
};
export const isRequestFinanceActor=user=>Boolean(user?.is_active!==false&&(user?.role==='admin'||String(user?.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email&&['project_manager','finance'].includes(user?.role)));
export function isRequestStageActor(user,stage){
 if(!user||user.is_active===false)return false;
 const email=String(user.email||'').trim().toLowerCase();
 if(stage==='project_manager')return user.role==='project_manager'||user.role==='admin'&&email===requestApprovalOwners.projects_director.email||user.role==='hr'&&email===requestApprovalOwners.hr.email||user.role==='finance'&&email===requestApprovalOwners.finance.email; // Backend additionally verifies the assigned project and manager email.
 if(stage==='projects_director')return user.role==='admin'&&email===requestApprovalOwners.projects_director.email;
 if(stage==='hr')return user.role==='hr'&&email===requestApprovalOwners.hr.email||user.role==='admin'&&email===requestApprovalOwners.projects_director.email;
 if(stage==='finance')return isRequestFinanceActor(user);
 return false;
}
export const states={draft:'مسودة',project_manager:'المدير المباشر',projects_director:'إدارة المشاريع',hr:'شؤون الموظفين',finance:'الإدارة المالية',finance_approved:'معتمد للصرف من المالية',approved:'معتمد',historical_consumed:'إجازة تاريخية مستهلكة',paid:'تم الصرف',returned:'معاد للمراجعة',rejected:'مرفوض',active:'نشط',inactive:'غير نشط',cancelled:'ملغي'};
export const saudiDate=()=>new Date(Date.now()+3*3600000).toISOString().slice(0,10);
export function leaveAccrualAsOf(data,at=saudiDate()){
 const resignation=data?.resignation_final?.date;
 if(typeof resignation==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(resignation)&&resignation<=at)return resignation;
 // Contract expiry is a planning date, not earned service. It must neither accelerate nor stop accrual.
 return at;
}
export function annualLeave(hire,at=saudiDate()){
 if(!isServiceDate(hire)||!isServiceDate(at))return null;
 if(at<hire)return {years:0,annual:21,accrued:0};
 const window=serviceYearWindow(hire,at),years=window.completedYears;
 const annual=years>=5?30:21;
 const now=new Date(at+'T00:00:00Z'),yearStart=new Date(window.from+'T00:00:00Z');
 const monthDate=n=>{if(n===12)return new Date(window.date+'T00:00:00Z');const yy=yearStart.getUTCFullYear(),mm=yearStart.getUTCMonth()+n;const last=new Date(Date.UTC(yy,mm+1,0)).getUTCDate();return new Date(Date.UTC(yy,mm,Math.min(yearStart.getUTCDate(),last)))};
 let months=(now.getUTCFullYear()-yearStart.getUTCFullYear())*12+now.getUTCMonth()-yearStart.getUTCMonth();
 if(monthDate(months)>now)months--;
 const from=monthDate(months),to=monthDate(months+1);
 const monthFraction=(+now-+from)/(+to-+from);
 const accrued=Math.min(years,5)*21+Math.max(years-5,0)*30+annual*(months+monthFraction)/12;
 return {years,annual,accrued:Math.round(accrued*100)/100};
}
// A scheduling choice, independent of the earned leave ledger and of other leave types.
export function firstYearLeaveStatus(data,today=saudiDate()){
 const hire=String(data?.hire_date||'');
 const status={firstYear:false,anniversary:'',policy:data?.first_year_leave_policy==='allow_early'?'allow_early':'after_year'};
 if(!isServiceDate(hire))return status;
 const anniversary=serviceAnniversary(hire,1);
 return {...status,anniversary,firstYear:today>=hire&&today<anniversary};
}
export function assertFirstYearLeaveAllowed(data,start,today=saudiDate()){
 const s=firstYearLeaveStatus(data,today);
 if(s.firstYear&&s.policy!=='allow_early'&&String(start||today)<s.anniversary)throw Error('رصيد الإجازة مكتسب، لكن استخدامه قبل اكتمال السنة الأولى يتطلب سماح مدير المشروع. تاريخ إكمال السنة: '+s.anniversary);
}
export function employeeLeaveBalanceSummary(data,approvedLeaves=[],today=saudiDate()){
 const status=firstYearLeaveStatus(data,today),asOf=leaveAccrualAsOf(data,today);
 const entitled=leaveEntitlement(data,asOf),service=annualLeave(data?.hire_date,asOf);
 const ledger=approvedLeaves.filter(leaveLedgerRecord),charge=row=>leaveBalanceCharge(row.data||row,data?.leave_restart_date);
 const reserved=Math.round(ledger.filter(row=>String((row.data||row).start||'')>asOf).reduce((total,row)=>total+charge(row),0)*100)/100;
 const used=Math.round(ledger.filter(row=>String((row.data||row).start||'')<=asOf).reduce((total,row)=>total+charge(row),0)*100)/100;
 const remaining=entitled===null?null:Math.round((entitled-used-reserved)*100)/100;
 const accrued=data?.leave_restart_date?entitled:data?.contract_expiry_mode!=='manual'&&data?.leave_balance_mode==='manual'?Number(data.manual_leave_entitlement||0):service?.accrued??null;
 const opening=data?.opening_leave_confirmed==='yes'&&!data?.leave_restart_date?Number(data.opening_leave||0):0;
 const complete=Boolean(service);
 return {...status,asOf,service_year:serviceYearWindow(data?.hire_date,asOf),settled: settledLeaveDays(data,asOf),hire_date:data?.hire_date||'',annual:service?.annual??null,opening,complete,accrued,entitled,used,reserved,remaining,available:remaining===null?null:status.firstYear&&status.policy!=='allow_early'?0:Math.max(0,Math.floor(remaining+1e-8))};
}
// A settlement date starts a new balance without changing original service.
export function settledLeaveDays(data,at=leaveAccrualAsOf(data)){
 const seen=new Set();let total=0;
 for(const item of Array.isArray(data?.leave_payment_ledger)?data.leave_payment_ledger:[]){
  const key=item.dues_id,day=String(item.balance_settlement_as_of||'');
  if(!key||seen.has(key)||!day||day>at||data.leave_restart_date&&day<data.leave_restart_date)continue;
  const days=Number(item.balance_settlement_days);if(!Number.isFinite(days)||days<0)continue;
  seen.add(key);total+=days;
 }
 return Math.round(total*100)/100;
}
export function leaveEntitlement(data,at=leaveAccrualAsOf(data)){
 const service=annualLeave(data.hire_date,at);
 const settled=settledLeaveDays(data,at);
 if(data.leave_restart_date){
  if(!service)return null;
  const baseline=annualLeave(data.hire_date,data.leave_restart_date);
  if(!baseline)return null;
  return Math.max(0,Math.round((service.accrued-baseline.accrued-settled)*100)/100);
 }
 if(data.contract_expiry_mode!=='manual'&&data.leave_balance_mode==='manual')return Number(data.manual_leave_entitlement||0)-settled;
 if(!service&&data.opening_leave_confirmed!=='yes')return null;
 return (service?.accrued||0)+(data.opening_leave_confirmed==='yes'?Number(data.opening_leave||0):0)-settled;
}
export function leaveBalanceCharge(data,restart=''){
 if(data._deleted||isFullyPaidLeave(data.leave_type)||!(data.balance_deducted??(!data.leave_type||data.leave_type==='annual')))return 0;
 const paid=Math.max(0,Number(data.paid_days??Math.max(0,Number(data.days||0)-Number(data.unpaid_days||0))));
 if(!restart)return paid;
 if(data.end&&data.end<restart)return 0;
 // Crossing or undated historical records are conservatively charged in full until reconciled.
 return paid;
}

// A draft (even a backdated one) does not consume any approved entitlement.
export function leaveLedgerRecord(row){
 const d=row?.data||row||{};
 return !d._deleted&&(!row?.status||['approved','historical_consumed'].includes(row.status));
}
export function leaveRequestBalanceSummary(employee,request,history=[],today=saudiDate()){
 const d=request?.data||request||{},id=request?.id||d.id||'',valid=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 const hire=employee?.hire_date||'',start=d.start||'',asOf=valid(start)?leaveAccrualAsOf(employee,start<today?start:today):null;
 const key=r=>String((r?.data||r)?.start||(r?.data||r)?.request_date||'')+'|'+String(r?.id||'');
 const target={id,data:d};
 const effectiveEmployee=employee?.leave_restart_date&&asOf&&asOf<employee.leave_restart_date?{...employee,leave_restart_date:''}:employee;
 const prior=history.filter(r=>{const x=r.data||r;return leaveLedgerRecord(r)&&(!id||r.id!==id)&&(!valid(x.end)||!valid(hire)||x.end>=hire)&&(!valid(x.start)||x.start<start||x.start===start&&(!id||key(r)<key(target)));});
 const used=Math.round(prior.reduce((n,r)=>n+leaveBalanceCharge(r.data||r,effectiveEmployee?.leave_restart_date),0)*100)/100;
 const entitled=asOf&&valid(hire)&&start>=hire?leaveEntitlement(effectiveEmployee,asOf):null;
 const round=x=>Math.round(x*100)/100;
 const before=entitled===null?null:round(entitled-used);
 const charge=leaveBalanceCharge(d,effectiveEmployee?.leave_restart_date);
 const approved=['approved','historical_consumed'].includes(request?.status);
 const effectiveCharge=approved?charge:Math.min(charge,Math.max(0,Math.floor((before??0)+1e-8)));
 return {asOf,hire_date:hire,entitled,used,before,after:before===null?null:round(before-effectiveCharge),charge:effectiveCharge,approved,reason:entitled===null?'تاريخ المباشرة أو بدء الإجازة غير مكتمل':approved?'الرصيد المحسوب في تاريخ الإجازة؛ الاعتماد السابق محفوظ':'تقدير في تاريخ الإجازة؛ لا تُخصم المسودة قبل الاعتماد'};
}

/** Calculate actual earned leave at the requested start (never a future contract end).
 * hire_date is the actual commencement date stored by the appointment workflow.
 * Previously unpaid days are tracked separately; never deduct their pay twice.
 */
export function leaveDuesEligibility(employee,request,approvedLeaves=[],today=saudiDate()){
 const d=request.data||request, id=request.id||'', valid=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 const hire=employee?.hire_date||'', start=valid(d.start)?d.start:today;
 const asOf=start<today?start:today, restart=employee?.leave_restart_date||'';
 const total=Math.max(0,Math.trunc(Number(d.days)||0));
 const unpaidOf=x=>isFullyPaidLeave(x.leave_type)?0:Math.min(Math.max(0,Number(x.days)||0),Math.max(0,Number(x.leave_type==='unpaid'||x.leave_payment==='unpaid'?x.days:x.unpaid_days??(x.leave_type==='annual'&&x.paid_days!=null?Number(x.days)-Number(x.paid_days):0))||0));
 const recordedUnpaid=unpaidOf(d);
 const prior=approvedLeaves.filter(r=>{const x=r.data||r;return (!id||r.id!==id)&&leaveLedgerRecord(r)&&!x._deleted&&!x._archived&&(!valid(x.end)||x.end>=hire)&&(!valid(x.start)||x.start<start)&&(!restart||!valid(x.end)||x.end>=restart)});
 const used=prior.reduce((n,r)=>n+leaveBalanceCharge(r.data||r,restart),0);
 const priorUnpaid=prior.reduce((n,r)=>n+unpaidOf(r.data||r),0);
 const priorTaken=prior.reduce((n,r)=>n+Math.max(0,Number((r.data||r).days)||0),0);
 const earned=valid(hire)&&valid(d.start)&&start>=hire?leaveEntitlement(employee,asOf):null;
 const available=earned===null?null:Math.max(0,Math.round((earned-used)*100)/100);
 const requestedPaid=Math.max(0,total-recordedUnpaid);
 const paid=d.leave_type==='annual'?(available===null?null:Math.min(requestedPaid,Math.floor(available+1e-8))):requestedPaid;
 return {hire_date:hire,as_of:asOf,earned,used,prior_taken:priorTaken,prior_unpaid:priorUnpaid,available,total,paid,unpaid:paid===null?null:total-paid,remaining:available===null?null:Math.round((available-(d.leave_type==='annual'?(paid??0):0))*100)/100};
}

export function serviceDuration(hire,at=saudiDate()){
 const service=annualLeave(hire,at);
 if(!service)return null;
 const start=new Date(hire+'T00:00:00Z'),today=new Date(at+'T00:00:00Z');
 if(isNaN(+today)||today<start)return {years:0,months:0,days:0,totalDays:0};
 const [y,m,d]=hire.split('-').map(Number);
 const year=service.years;
 const yy=y+year,dd=Math.min(d,new Date(Date.UTC(yy,m,0)).getUTCDate());
 const yearStart=new Date(Date.UTC(yy,m-1,dd));
 const monthly=n=>{const month=yearStart.getUTCMonth()+n;const last=new Date(Date.UTC(yy,month+1,0)).getUTCDate();return new Date(Date.UTC(yy,month,Math.min(dd,last)))};
 let months=(today.getUTCFullYear()-yy)*12+today.getUTCMonth()-yearStart.getUTCMonth();
 if(monthly(months)>today)months--;
 const days=Math.round((+today-+monthly(months))/86400000);
 return {years:year,months,days,totalDays:Math.round((+today-+start)/86400000)};
}
export function nextContractExpiry(hire,at=saudiDate()){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(hire||'')||!/^\d{4}-\d{2}-\d{2}$/.test(at||''))return '';
 const start=new Date(hire+'T00:00:00Z'),today=new Date(at+'T00:00:00Z');
 if(isNaN(+start)||start.toISOString().slice(0,10)!==hire||isNaN(+today))return '';
 const [year,month,day]=hire.split('-').map(Number);
 const anniversary=n=>{const yy=year+n,dd=Math.min(day,new Date(Date.UTC(yy,month,0)).getUTCDate());return new Date(Date.UTC(yy,month-1,dd))};
 let n=Math.max(1,today.getUTCFullYear()-year);
 while(anniversary(n)<today)n++;
 return anniversary(n).toISOString().slice(0,10);
}
const numValue=v=>Number(v||0);
export function normalize(module,input,allowRetroAdvance=false){const spec=modules[module];if(!spec)throw Error('نافذة غير معروفة');if(!companies.includes(input.company))throw Error('حدد الشركة');const out={};for(const field of spec.fields){let v=String(input.data?.[field.key]??'').trim();if(module==='company_profiles'&&companyPaperFieldKeys.includes(field.key)){out[field.key]=normalizeCompanyPaperField(field.key,v);continue;}if(module==='employees'&&field.key==='job')v=normalizedJobTitle(v);if(module==='leave'&&field.key==='ticket'){if(v==='نعم')v='yes';if(v==='لا')v='no';}if(module==='scheduled_deductions'&&field.key==='deduction_type'){if(!v&&input.id)v='unclassified';if(v==='unclassified'&&!input.id)throw Error('حدد نوع الخصم الجديد');}if(v.length>4000)throw Error('بيانات طويلة');if(enumOptions[field.type]&&v&&!enumOptions[field.type].some(o=>o[0]===v))throw Error('اختيار غير صالح: '+field.label);if(field.required&&!v)throw Error('أكمل '+field.label);if(field.type==='number'){let n=Number(v||0);if(!Number.isFinite(n)||Math.abs(n)>1e9||(n<0&&field.key!=='opening_leave'))throw Error('قيمة غير صالحة: '+field.label);out[field.key]=n;}else{if(field.type==='email'&&v&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))throw Error('بريد إلكتروني غير صحيح');if(field.type==='coordinate'&&v){let n=Number(v),limit=field.key==='latitude'?90:180;if(!Number.isFinite(n)||Math.abs(n)>limit)throw Error('إحداثيات غير صحيحة');}if(['date','month'].includes(field.type)&&v){const re=field.type==='month'?/^\d{4}-(0[1-9]|1[0-2])$/:/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/;if(!re.test(v)||(field.type==='date'&&(isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)))throw Error('تاريخ غير صالح');}out[field.key]=v;}}
if(module==='vehicles'){out.code=out.code.normalize('NFKC').replace(/\s+/g,'').toUpperCase();}
if(module==='office_rents'){
 if(out.end<out.start)throw Error('انتهاء الإيجار لا يسبق بداية الفترة');
 if(out.annual_amount<=0||out.paid_amount>out.annual_amount)throw Error('تحقق من قيمة الإيجار السنوي والمبلغ المسدد');
 if(out.paid_amount>0&&(!out.payment_date||out.payment_date>saudiDate()))throw Error('حدد تاريخ سداد صحيحًا لا يتجاوز اليوم');
 if(!out.paid_amount){out.payment_date='';out.payment_reference='';}
 out.annual_amount=Math.round(out.annual_amount*100)/100;out.paid_amount=Math.round(out.paid_amount*100)/100;
 out.remaining_amount=Math.max(0,Math.round((out.annual_amount-out.paid_amount)*100)/100);
 if(!out.annual_amount)throw Error('أدخل إيجارًا سنويًا موجبًا');
}
if(module==='work_suspensions'&&out.last_work_day>=out.start_date)throw Error('تاريخ آخر يوم عمل يجب أن يسبق بداية الإيقاف');
if(module==='employees'&&/^(?:مراقب|مشرف)(?:\s*[-–/]\s*(?:مراقب|مشرف))?$/.test(String(out.job||'').trim()))out.job='مشرف';
if(module==='employees'){
 out.leave_balance_mode=out.leave_balance_mode||'auto';
 out.contract_expiry_mode=out.contract_expiry_mode||'auto';
  // Contract-end based accrual must never be overridden by a stale manual entitlement.
  if(out.contract_expiry_mode==='manual')out.leave_balance_mode='auto';
 if(!['auto','manual'].includes(out.leave_balance_mode)||!['auto','manual'].includes(out.contract_expiry_mode))throw Error('طريقة الاحتساب غير صالحة');
 if(out.leave_balance_mode==='manual'&&(String(input.data?.manual_leave_entitlement??'').trim()===''||!Number.isFinite(out.manual_leave_entitlement)||out.manual_leave_entitlement<0))throw Error('أدخل إجمالي رصيد الإجازات المستحق يدويًا');
 if(out.contract_expiry_mode==='manual'){
  if(!out.contract_expiry)throw Error('حدد تاريخ انتهاء العقد اليدوي');
  if(out.contract_start&&out.contract_expiry<=out.contract_start)throw Error('انتهاء العقد يجب أن يكون بعد بداية العقد');
  if(out.hire_date&&out.contract_expiry<=out.hire_date)throw Error('تاريخ انتهاء العقد يجب أن يكون بعد تاريخ التعيين');
 }else out.contract_expiry=nextContractExpiry(out.contract_start||out.hire_date);
 out.working_company=canonicalCompany(String(out.working_company||input.company));
 out.sponsor_company=String(out.sponsor_company||'').trim();
 if(out.sponsor_company)out.sponsor_company=canonicalCompany(out.sponsor_company);
 if(!out.sponsor_company&&out.sponsorship==='yes')out.sponsor_company=input.company;
 if(out.sponsor_company&&companies.includes(out.sponsor_company))out.sponsorship=out.sponsor_company===input.company?'yes':'no';
 if(!companies.includes(out.working_company))throw Error('اختر الشركة التي يعمل بها الموظف من القائمة');
}
if(module==='leave'){
 const nextReturn=leaveNextDate(out.end);
 if(!nextReturn)throw Error('تاريخ نهاية الإجازة غير صالح');
 out.expected_return=nextReturn;
 const ticket=String(out.ticket||'no').trim().toLowerCase();
 if(ticket==='نعم'||ticket==='yes')out.ticket='yes';
 else if(ticket==='لا'||ticket==='no')out.ticket='no';
 if(!['yes','no'].includes(out.ticket))throw Error('حدد استحقاق تذكرة السفر بنعم أو لا');
 if(out.ticket==='no')out.ticket_due_date='';
 const fixed=fixedLeaveDays(out.leave_type);
 const calendar=leaveCalendarDays(out.start,out.end);
 const holidays=parseLeaveHolidayDates(out.holiday_dates,out.start,out.end);
 if(!out.holiday_policy)out.holiday_policy='include';
 if(!['include','exclude'].includes(out.holiday_policy))throw Error('حدد طريقة احتساب أيام العطلة');
 if(fixed!==null&&out.holiday_policy==='exclude'&&holidays.length)throw Error('لا يمكن استبعاد العطلات من الإجازة ذات المدة الثابتة');
 const expected=calendar-(out.holiday_policy==='exclude'?holidays.length:0);
 if(calendar===null||expected<1)throw Error('راجع تواريخ الإجازة والعطلات');
 if(fixed===null&&out.days!==expected)throw Error('عدد أيام الإجازة يجب أن يطابق التاريخين بعد احتساب العطلات');
 out.holiday_dates=holidays.join(',');
 if(fixed!==null&&(out.days!==fixed||out.end!==leaveEndDate(out.start,fixed)))throw Error('مدة الإجازة الخاصة يجب أن تطابق النوع المحدد وتاريخ البداية');
 if(out.end<out.start||out.days<=0||out.days>Math.floor((Date.parse(out.end)-Date.parse(out.start))/86400000)+1)throw Error('راجع فترة الإجازة وأيامها');
 // Annual paid days are deducted only once; unpaid days never reduce the annual balance.
 // Old annual requests without leave_payment remain paid for backward compatibility.
 if(isFullyPaidLeave(out.leave_type))out.leave_payment='paid';
 else if(out.leave_type==='unpaid')out.leave_payment='unpaid';
 else if(!out.leave_payment)out.leave_payment='paid';
 if(out.leave_type!=='annual'&&out.leave_type!=='unpaid'&&out.leave_payment!=='paid')throw Error('تقسيم مدفوع/غير مدفوع متاح للإجازة السنوية أو بدون راتب فقط');
 if(out.leave_payment==='paid')out.unpaid_days=0;
 if(out.leave_payment==='unpaid')out.unpaid_days=out.days;
 if(out.leave_payment==='mixed'){
  if(out.leave_type!=='annual'||!Number.isInteger(out.unpaid_days)||out.unpaid_days<1||out.unpaid_days>=out.days)throw Error('حدد عدد الأيام غير المدفوعة ضمن المدة، أقل من إجمالي أيام الإجازة');
 }
 if(!Number.isInteger(out.unpaid_days)||out.unpaid_days<0||out.unpaid_days>out.days)throw Error('عدد أيام الإجازة غير المدفوعة غير صالح');
 out.paid_days=out.leave_type==='annual'?out.days-out.unpaid_days:0;
 out.balance_deducted=out.leave_type==='annual'&&out.paid_days>0;
 }if(module==='scheduled_deductions'){if(!(out.amount>0)||!Number.isInteger(out.installments)||out.installments<1||out.installments>120||Math.round(out.amount*100)<out.installments)throw Error('حدد مبلغ خصم موجب وعدد أقساط من 1 إلى 120');if(out.first_month<out.date.slice(0,7))throw Error('شهر أول خصم لا يسبق تاريخ الطلب');const total=Math.round(out.amount*100);out.monthly_deduction=Math.floor(total/out.installments)/100;out.final_installment=(total-Math.floor(total/out.installments)*(out.installments-1))/100;out.schedule_mode='auto';}if(module==='advances'){
  out.schedule_mode=out.schedule_mode||'auto';
  if(!['auto','manual'].includes(out.schedule_mode))throw Error('طريقة جدولة السلفة غير صحيحة');
  if(out.schedule_mode==='auto'&&!out.installments)throw Error('حدد عدد الأقساط للجدولة التلقائية');
  if(out.schedule_mode==='auto'&&!out.first_month)throw Error('حدد شهر بداية أقساط السلفة');
  if(out.installments){
   if(!Number.isInteger(out.installments)||out.installments<1||out.installments>120)throw Error('عدد أقساط السلفة يجب أن يكون بين 1 و120');
   if(!out.first_month)throw Error('حدد شهر بداية استقطاع أقساط السلفة');
   if(!allowRetroAdvance&&out.first_month<out.date.slice(0,7))throw Error('شهر أول قسط لا يمكن أن يسبق شهر طلب السلفة');
  }else if(out.first_month)throw Error('حدد عدد الأقساط قبل شهر أول قسط');
  const cents=Math.round(out.amount*100);
  const calculatedCents=out.installments?Math.floor(cents/out.installments):0;
   const overrideCents=Math.round(Number(out.monthly_deduction||0)*100);
   if(overrideCents<0||overrideCents>cents||!Number.isSafeInteger(overrideCents))throw Error('مبلغ الاستقطاع الشهري يجب ألا يتجاوز قيمة السلفة');
   const regularCents=overrideCents||calculatedCents;
   out.monthly_deduction=regularCents/100;
  out.installment_amount=regularCents/100;
  out.final_installment=out.installments?Math.max(0,cents-regularCents*(out.installments-1))/100:0;
 }if(module==='employees'){const extra=input.data?.extra_fields;if(extra&&typeof extra==='object'&&!Array.isArray(extra)){if(Object.keys(extra).length>100)throw Error('حقول إضافية كثيرة');out.extra_fields=Object.fromEntries(Object.entries(extra).map(([k,v])=>{if(k.length>120||String(v).length>1000||['__proto__','constructor','prototype'].includes(k))throw Error('حقل إضافي غير صالح');return [k,String(v)]}));}if(!['yes','no','unknown'].includes(out.sponsorship))throw Error('حالة الكفالة غير صحيحة');if(out.hire_date>saudiDate())throw Error('تاريخ التعيين في المستقبل');let cents=Math.round(out.salary*100);
const changedFromBasic=input.salary_edit_source==='basic';
if(changedFromBasic){
 const basicCents=Math.round(Number(input.data?.basic??0)*100);
 if(!Number.isFinite(basicCents)||basicCents<0)throw Error('الراتب الأساسي غير صالح');
 cents=Math.round(basicCents/0.65);
 out.salary=cents/100;
 out.basic=basicCents/100;
 out.housing=Math.round(cents*.25)/100;
 out.transport=(cents-basicCents-Math.round(cents*.25))/100;
}else{
 out.basic=Math.round(cents*.65)/100;
 out.housing=Math.round(cents*.25)/100;
 out.transport=(cents-Math.round(cents*.65)-Math.round(cents*.25))/100;
}
const bankCents=Math.round(Number(out.bank_amount||0)*100);
if(bankCents>cents)throw Error('التحويل البنكي لا يجوز أن يتجاوز الراتب الشهري');
out.bank_amount=bankCents/100;out.cash_amount=(cents-bankCents)/100;}
if(module==='settlements'){const sum=['wages_amount','leave_amount','ticket_amount','service_amount','other_amount'].reduce((n,k)=>n+numValue(out[k]),0);if(sum>0)out.amount=Math.round(sum*100)/100;}if(module==='payroll'&&!['bank','cash','mixed'].includes(out.method))throw Error('حدد طريقة الصرف');if(['payments','contracts','purchases','advances'].includes(module)&&out.amount<=0)throw Error('المبلغ يجب أن يكون أكبر من صفر');return out;}
export const operationalModules=['vehicles','office_rents','work_suspensions','scheduled_deductions','employees','projects','project_managers','appointments','warnings','returns','terminations','company_profiles'];
export const enumOptions={deduction_type:[['','اختر نوع الخصم'],...deductionTypes],project_work_scope:[['','غير مصنف — للمراجعة'],['structural','الأعمال الإنشائية'],['finishing','أعمال التشطيبات'],['mep','السباكة والكهرباء'],['hvac','أعمال التكييف'],['other','أعمال أخرى']],suspension_salary:[['','بانتظار التحديد'],['through_last_work_day','استحقاق الأجر حتى آخر يوم عمل'],['paid','استمرار صرف الأجر أثناء الإيقاف'],['unpaid','دون أجر من تاريخ بدء الإيقاف']],gender:[['','غير محدد'],['male','ذكر'],['female','أنثى']],advance_payment:[['cash','نقدًا (كاش)'],['bank','تحويل بنكي']],advance_schedule:[['auto','جدولة تلقائية مع مسير الرواتب'],['manual','سداد يدوي بدون خصم تلقائي']],calculation_mode:[['auto','تلقائي'],['manual','يدوي']],leave_payment:[['paid','مدفوعة الأجر من الرصيد السنوي'],['unpaid','مخصومة من الراتب (غير مدفوعة)'],['mixed','مدفوعة جزئيًا']],sponsorship:[['yes','على الكفالة'],['no','خارج الكفالة'],['unknown','غير محدد']],method:[['bank','تحويل بنكي'],['cash','كاش'],['mixed','كاش وتحويل بنكي']],employment:[['active','نشط'],['inactive','غير نشط'],['on_leave','في إجازة'],['needs_review','بحاجة مراجعة']],ticket_eligibility:[['yes','نعم'],['no','لا']],holiday_policy:[['include','احتساب العطلة ضمن أيام الإجازة'],['exclude','استبعاد العطلة من الرصيد المخصوم']],leave_type:[['annual','سنوية'],['annual_personal_day','يوم شخصي مدفوع'],['sick','مرضية'],['unpaid','بدون راتب'],['emergency','طارئة'],['bereavement','إجازة وفاة – 5 أيام'],['wife_childbirth','إجازة وضع الزوجة – شهران (60 يومًا)'],['marriage','إجازة زواج – 5 أيام'],['newborn','إجازة مولود – 3 أيام'],['umrah','إجازة عمرة – يوم واحد مدفوع الأجر'],['other','أخرى']],warning_type:[['first','إنذار أول'],['second','إنذار ثان'],['final','إنذار نهائي'],['notice','تنبيه']],case_status:[['draft','قيد التجهيز'],['completed','مكتمل التسجيل'],['cancelled','ملغي']]};
export const specialLeaveDays=Object.freeze({annual_personal_day:1,bereavement:5,wife_childbirth:60,marriage:5,newborn:3,umrah:1});
enumOptions.work_company=companies.map(c=>[c,companyDisplayName(c)]);
export const fixedLeaveDays=type=>specialLeaveDays[type]||null;
export function leaveEndDate(start,days){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(start||''))||!Number.isInteger(Number(days))||Number(days)<1)return '';
 const date=new Date(start+'T00:00:00Z');if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==start)return '';
 date.setUTCDate(date.getUTCDate()+Number(days)-1);return date.toISOString().slice(0,10);
}
export function leaveNextDate(end){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(end||'')))return '';
 const date=new Date(end+'T00:00:00Z');
 if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==end)return '';
 date.setUTCDate(date.getUTCDate()+1);
 return date.toISOString().slice(0,10);
}
export function leaveCalendarDays(start,end){
 const re=/^\d{4}-\d{2}-\d{2}$/;
 if(!re.test(String(start||''))||!re.test(String(end||'')))return null;
 const a=Date.parse(start+'T00:00:00Z'),b=Date.parse(end+'T00:00:00Z');
 if(!Number.isFinite(a)||!Number.isFinite(b)||new Date(a).toISOString().slice(0,10)!==start||new Date(b).toISOString().slice(0,10)!==end||b<a)return null;
 return Math.round((b-a)/86400000)+1;
}
export function parseLeaveHolidayDates(value,start,end){
 const raw=String(value||'').split(',').map(x=>x.trim()).filter(Boolean);
 if(raw.length>60)throw Error('الحد الأقصى 60 يوم عطلة في الطلب');
 const unique=[...new Set(raw)];
 if(unique.length!==raw.length)throw Error('تاريخ العطلة مكرر');
 for(const d of unique){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d+'T00:00:00Z'))||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d||d<start||d>end)
    throw Error('تاريخ العطلة يجب أن يقع داخل فترة الإجازة');
 }
 return unique.sort();
}
export function leaveChargedDays(start,end,holidayDates='',policy='include'){
 const days=leaveCalendarDays(start,end);if(days===null)return null;
 const dates=parseLeaveHolidayDates(holidayDates,start,end);
 return days-(policy==='exclude'?dates.length:0);
}
export const relationModules={employee:'employees',project:'projects',leave:'leave',advance:'advances'};
export const canWrite=(role,module)=>module==='leave_dues'?role==='admin':role==='admin'||(module==='vehicles'&&['hr','administrative_manager'].includes(role))||(module==='office_rents'&&role==='finance')||role==='hr'&&['scheduled_deductions','work_suspensions'].includes(module)||(['administrative_assistant','projects_director'].includes(role)&&['payroll','payroll_batches'].includes(module))||role==='hr'&&['project_managers','employees','appointments','leave','advances','warnings','resignations','returns','terminations','leave_dues','settlements'].includes(module)||role==='finance'&&['payroll','leave_dues','settlements','repayments'].includes(module)||role==='project_manager'&&['leave','advances','resignations','returns'].includes(module);
export const canRead=(role,module)=>role==='admin'||(module==='scheduled_deductions'&&['project_manager','projects_director'].includes(role))||(module==='warnings'&&['project_manager','projects_director','administrative_manager'].includes(role))||(['vehicles','office_rents'].includes(module)&&['finance','administrative_manager'].includes(role))||['finance','projects_director'].includes(role)&&['scheduled_deductions','work_suspensions'].includes(module)||(role==='procurement'&&['projects','company_profiles'].includes(module))||(role==='administrative_assistant'&&['employees','projects','payroll','payroll_batches'].includes(module))||(['project_manager'].includes(role)&&['payroll','payroll_batches'].includes(module))||(['hr','finance','project_manager','projects_director'].includes(role)&&module==='company_profiles')||role==='hr'||role==='administrative_manager'&&['employees','projects','project_managers','payroll','payroll_batches'].includes(module)||role==='finance'&&['employees','projects','leave','advances','resignations','payroll','payroll_batches','settlements','repayments','leave_dues','returns','terminations'].includes(module)||['project_manager','projects_director'].includes(role)&&['employees','projects','project_managers','leave','advances','resignations','returns','terminations',...(role==='projects_director'?['payroll','payroll_batches']:[])].includes(module);
export function distanceMeters(a,b,c,d){const rad=v=>v*Math.PI/180;const q=Math.sin(rad(c-a)/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(rad(d-b)/2)**2;return 6371000*2*Math.atan2(Math.sqrt(q),Math.sqrt(Math.max(0,1-q)));}
const safeScope=(raw)=>{
 if(raw==='*'||raw===null||raw===undefined||raw==='')return null;
 try{const parsed=typeof raw==='string'?JSON.parse(raw):raw;return Array.isArray(parsed)&&parsed.every(id=>typeof id==='string')?parsed:[];}catch{return []}
};
// Directors without general payroll approval are acting as individual managers.
export function assignedEmployeeScopeRequired(user){
 // Every project-manager/director account is scoped; finance and HR retain their independent roles.
 return ['project_manager','projects_director'].includes(user?.role);
}
export function restrictedDirectorPayroll(user){
 const choices=permissionChoices(user?.permissions);
 return user?.role==='projects_director'&&(assignedEmployeeScopeRequired(user)||choices['payroll:approve']===false||choices['payroll_batches:approve']===false);
}
export function assignedPayrollScopeRequired(user){
 return user?.role==='project_manager'||restrictedDirectorPayroll(user)||user?.role==='hr'&&permissionChoices(user.permissions).assigned_payroll_only===true;
}
export function visible(user,row,all=[],reviewOnly=false,payrollScope=null){
 if(user.role==='admin')return true;
 if(assignedPayrollScopeRequired(user)&&['payroll','payroll_batches'].includes(row.module)){
  const scope=payrollScope||managerPayrollScope(user,all);
  return row.module==='payroll'?scope.includes(row):scope.count(row)>0;
 }
 // One fail-closed employee scope for every operational register, lookup and export.
 // Explicit relations are resolved from live records, not a manager or employee snapshot.
 if(assignedEmployeeScopeRequired(user)){
  const d=row.data||{};
  const linkedModules=['leave','advances','resignations','returns','warnings','terminations','work_suspensions','scheduled_deductions','leave_dues','settlements','repayments','performance_reviews','attendance','appointments'];
  if(row.module==='employees'||d.employee_id||d.leave_id||d.advance_id||linkedModules.includes(row.module)){
   const ids=new Set();
   if(row.module==='employees')ids.add(row.id);
   if(d.employee_id)ids.add(d.employee_id);
   for(const [key,module] of [['leave_id','leave'],['advance_id','advances']]){
    if(!d[key])continue;
    const parent=all.find(r=>r.id===d[key]&&r.module===module&&!r.data?._deleted);
    if(!parent?.data?.employee_id)return false;
    ids.add(parent.data.employee_id);
   }
   if(ids.size!==1)return false;
   const id=[...ids][0],employee=row.module==='employees'?row:all.find(r=>r.module==='employees'&&r.id===id);
   if(!employee||employee.data?._deleted)return false;
   return managerRegisterIncludes(user,employee,employeeManagerAssignment(employee,all));
  }
  if(row.module==='project_managers')return String(d.email||'').trim().toLowerCase()===String(user.email||'').trim().toLowerCase()&&scopeIncludes(user.companies,canonicalCompany(row.company),canonicalCompany);
  if(row.module==='projects'){
   if(d._deleted||d._archived)return false;
   const own=String(d.manager_email||'').trim().toLowerCase()===String(user.email||'').trim().toLowerCase()&&scopeIncludes(user.projects,row.id)&&(scopeIncludes(user.companies,canonicalCompany(row.company),canonicalCompany)||(Array.isArray(d._shared_companies)&&d._shared_companies.some(company=>scopeIncludes(user.companies,company,canonicalCompany))));
   return own||all.some(e=>e.module==='employees'&&!e.data?._deleted&&!e.data?._archived&&e.data?.project_id===row.id&&managerRegisterIncludes(user,e,employeeManagerAssignment(e,all)));
  }
 }
 if(user.role==='employee')return (row.module==='employees'&&row.id===user.employee_id)||row.data?.employee_id===user.employee_id;
 const companyScope=safeScope(user.companies);
 const managerScope=['project_manager','projects_director'].includes(user.role);
 const parent=user.role==='project_manager'&&!row.data?.employee_id&&(
  row.data?.leave_id?all.find(r=>r.module==='leave'&&r.id===row.data.leave_id):
  row.data?.advance_id?all.find(r=>r.module==='advances'&&r.id===row.data.advance_id):null);
 const employeeId=row.data?.employee_id||parent?.data?.employee_id;
 const employee=row.module==='employees'?row:employeeId?all.find(e=>e.module==='employees'&&e.id===employeeId):null;
 if(reviewOnly&&user.role==='finance'&&isRequestStageActor(user,'project_manager')&&['leave','advances','resignations'].includes(row.module)&&['draft','project_manager'].includes(row.status)){
  if(!employee||employee.data?._deleted||employee.data?._archived)return false;
  const assignment=employeeManagerAssignment(employee,all);
  return assignment.source!=='project'&&assignment.validProject&&managerRegisterIncludes(user,employee,assignment)&&Boolean(employeeRequestManager(assignment,row.data?.direct_manager?.email));
 }
 const scopeCompany=managerScope&&employee&&!['payroll','payroll_batches'].includes(row.module)?canonicalCompany(employee.data?.working_company||employee.company):canonicalCompany(row.company);
 const projectCompanies=row.module==='projects'&&managerScope&&Array.isArray(row.data?._shared_companies)?row.data._shared_companies.map(canonicalCompany):[];
 if(companyScope&&!companyScope.some(c=>canonicalCompany(c)===scopeCompany||projectCompanies.includes(canonicalCompany(c))))return false;
 if(['vehicles','office_rents'].includes(row.module))return permittedRead(user,row.module)&&(['hr','finance','administrative_manager'].includes(user.role)||row.module==='office_rents'&&isRequestFinanceActor(user));
 if(user.role==='project_manager'&&row.module==='scheduled_deductions'){
  return !!employee&&managerRegisterIncludes(user,employee,employeeManagerAssignment(employee,all));
 }
 if(!reviewOnly&&isRequestFinanceActor(user)&&['leave','advances'].includes(row.module)&&['finance','approved','finance_approved','paid'].includes(row.status))return true;
 // Personal attendance actions are separate; manager registers never add the account's own employee as an exception.
 if(row.module==='project_managers'&&user.role==='project_manager')return String(row.data?.email||'').trim().toLowerCase()===String(user.email||'').trim().toLowerCase();
 const projectScope=safeScope(user.projects);
 if(user.role==='projects_director'&&row.module==='employees'&&managerRegisterIncludes(user,row,employeeManagerAssignment(row,all)))return true;
 // Individual employee and request scope applies to projects directors as well as project managers.
 if(user.role==='projects_director'&&['leave','advances','resignations','returns','warnings','terminations','work_suspensions','scheduled_deductions','leave_dues','settlements','repayments'].includes(row.module)){
  const related=employee||all.find(e=>e.module==='employees'&&e.id===all.find(p=>p.id===(row.data?.leave_id||row.data?.advance_id)&&['leave','advances'].includes(p.module))?.data?.employee_id);
  if(!related||related.data?._deleted)return false;
  return managerRegisterIncludes(user,related,employeeManagerAssignment(related,all));
 }
 if(user.role==='project_manager'&&(row.module==='employees'||employeeId||row.data?.leave_id||row.data?.advance_id)){
  if(!employee||employee.data?._deleted)return false;
  const assignment=employeeManagerAssignment(employee,all);
  if(!managerRegisterIncludes(user,employee,assignment))return false;
  if(['leave','advances','resignations'].includes(row.module)){
   return Boolean(employeeRequestManager(assignment,row.data?.direct_manager?.email));
  }
  return true;
 }
 const isPayroll=['payroll','payroll_batches'].includes(row.module);
 const project=isPayroll?null:row.module==='projects'?row.id:row.data?.project_id||all.find(r=>r.id===row.data?.employee_id)?.data?.project_id;
  const accountEmail=String(user.email||'').trim().toLowerCase();
  if(row.module==='projects'&&all.some(e=>e.module==='employees'&&e.data?.project_id===row.id&&(!companyScope||companyScope.map(canonicalCompany).includes(canonicalCompany(e.data?.working_company||e.company)))&&(String(e.data?.delegated_manager_email||'').trim().toLowerCase()===accountEmail||e.data?._selected_project_manager===true&&!e.data?._deleted&&!e.data?._archived&&managerRegisterIncludes(user,e,employeeManagerAssignment(e,all)))))return true;
 if(user.role==='project_manager'){
  if(!project)return false;
  // A manager must be both assigned to the project and inside the explicit access scope.
  if(projectScope&&!projectScope.includes(project))return false;
  const assigned=all.find(r=>r.module==='projects'&&r.id===project);
  return Boolean(assigned&&String(assigned.data?.manager_email||'').trim().toLowerCase()===accountEmail&&(canonicalCompany(assigned.company)===scopeCompany||Array.isArray(assigned.data?._shared_companies)&&assigned.data._shared_companies.map(canonicalCompany).includes(scopeCompany)));
 }
 if(user.projects&&user.projects!=='*'&&row.module==='payroll_batches'&&!permittedRead(user,'payroll')){
  let scope;try{scope=JSON.parse(user.projects)}catch{return false}
  return Array.isArray(scope)&&all.some(pay=>pay.module==='payroll'&&pay.company===row.company&&pay.data?.batch_id===row.id&&!pay.data?.excluded&&!pay.data?._deleted&&scope.includes(String(pay.data?.project_id||all.find(e=>e.module==='employees'&&e.id===pay.data?.employee_id)?.data?.project_id||'')));
 }
 if(projectScope&&!isPayroll&&(!project||!projectScope.includes(project)))return false;
 return true;
}
export function permissionChoices(raw){try{const p=typeof raw==='string'?JSON.parse(raw||'{}'):raw||{};return p&&typeof p==='object'&&!Array.isArray(p)?p:{}}catch{return {}}}
export function permissionDefault(role,module,action){if(['edit','create','delete'].includes(action))return canWrite(role,module);if(action==='view')return canRead(role,module);return canRead(role,module)}
export function permissionChoice(role,raw,module,action){if(module==='leave_dues'&&['create','edit','delete'].includes(action)&&role!=='admin')return false;if(module==='scheduled_deductions'&&action==='view'&&['project_manager','projects_director'].includes(role))return true;if(role==='project_manager'&&module==='scheduled_deductions'&&['create','edit','delete','approve'].includes(action))return false;const p=permissionChoices(raw);const v=p[module+':'+action];return typeof v==='boolean'?v:permissionDefault(role,module,action)}
export function permission(user,module,action){
 // Leave dues preparation is reserved for the named general manager, including explicit grants.
 if(module==='leave_dues'){
  if(['create','edit','delete'].includes(action))return isRequestStageActor(user,'projects_director');
  const assignedFinance=isRequestFinanceActor(user)&&String(user?.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email;
  if(action==='pay'&&!assignedFinance)return false;
  if(action==='approve'&&!assignedFinance&&!isRequestStageActor(user,'projects_director'))return false;
 }
 if(module==='scheduled_deductions'&&action==='view'&&['project_manager','projects_director'].includes(user.role))return user.is_active!==false;
 if(module==='warnings'&&user.role!=='admin'&&action==='delete')return false;
 if(user.role==='project_manager'&&module==='scheduled_deductions'&&['create','edit','delete','approve'].includes(action))return false;
 if(user.role==='admin')return true;
 if(assignedEmployeeScopeRequired(user)&&(['payroll','payroll_batches'].includes(module)&&['approve','create','delete'].includes(action)||module==='payroll_batches'&&action==='edit'))return false;
 const p=permissionChoices(user.permissions);
 if(user.role==='hr'&&p.assigned_payroll_only===true&&['payroll','payroll_batches'].includes(module))return action==='view'&&p[module+':view']===true;
 if(p[module+':view']===false)return false;
 if(module==='payroll'&&p['salary_data:view']===false)return false;
 if(module==='payroll_batches'&&(p['salary_data:view']===false||p['payroll:view']===false)&&!(action==='view'&&p['payroll_batches:view']===true))return false;
 if(['projects','project_managers'].includes(module)&&['edit','create','delete'].includes(action)&&p['project_changes:edit']===false)return false;
 if(['create','delete'].includes(action)&&p[module+':edit']===false)return false;
 return p[module+':'+action]!==false;
}
export function permittedRead(user,module){return user.role==='admin'||(permission(user,module,'view')&&(permissionChoices(user.permissions)[module+':view']===true||canRead(user.role,module)||module==='office_rents'&&isRequestFinanceActor(user)))}
export function permittedWrite(user,module){if(module==='leave_dues')return permission(user,module,'edit')&&permittedRead(user,module);return user.role==='admin'||(permittedRead(user,module)&&permission(user,module,'edit')&&(permissionChoices(user.permissions)[module+':edit']===true||canWrite(user.role,module)||module==='office_rents'&&isRequestFinanceActor(user)))}

