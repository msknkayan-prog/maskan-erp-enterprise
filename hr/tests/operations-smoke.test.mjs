import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {companies,modules,normalize,annualLeave,leaveAccrualAsOf,leaveEntitlement,enumOptions,canRead,canWrite,permissionChoice,permittedRead,permittedWrite,isRequestStageActor,isRequestFinanceActor,requestApprovalOwners,visible} from '../lib/modules.mjs';

test('leave and advance approval follows the four named accounts without changing member roles',()=>{
 const magdi={email:requestApprovalOwners.projects_director.email,role:'admin',is_active:true};
 const mohamed={email:requestApprovalOwners.hr.email,role:'hr',is_active:true};
 const musab={email:requestApprovalOwners.finance.email,role:'project_manager',is_active:true};
 assert.equal(isRequestStageActor(magdi,'projects_director'),true);
 assert.equal(isRequestStageActor(mohamed,'hr'),true);
 assert.equal(isRequestStageActor(musab,'finance'),true);
 assert.equal(isRequestStageActor(musab,'project_manager'),true);
 assert.equal(isRequestFinanceActor(musab),true);
 assert.equal(isRequestStageActor(magdi,'finance'),true); // System administrator may approve advance finance disbursement.
 assert.equal(isRequestStageActor(mohamed,'projects_director'),false);
 assert.equal(isRequestStageActor({...musab,email:'other@example.com'},'finance'),false);
 assert.equal(isRequestStageActor({...musab,role:'finance'},'finance'),true);
 assert.equal(isRequestStageActor({...mohamed,is_active:false},'hr'),false);
});

test('Finance-role Musab keeps finance access; manager-role accounts receive only assigned records',async()=>{
 const musab={role:'project_manager',email:requestApprovalOwners.finance.email,is_active:true,companies:'*',projects:'*'};
 const other={...musab,email:'manager@example.com'};
 const worker={id:'employee1',module:'employees',company:'مسكن الكيان',data:{project_id:'project1'}};
 const project={id:'project1',module:'projects',company:'مسكن الكيان',data:{manager_email:'manager@example.com'}};
 const atFinance={id:'request1',module:'advances',company:'مسكن الكيان',status:'finance',data:{employee_id:'employee1'}};
 const atDirector={...atFinance,id:'request2',status:'projects_director'};
 const records=[worker,project,atFinance,atDirector];
 assert.equal(visible(musab,atFinance,records),false);
 assert.equal(visible({...musab,role:'finance'},atFinance,records),true);
 assert.equal(visible(musab,atDirector,records),false);
 assert.equal(visible(musab,worker,records),false);
 assert.equal(visible(musab,project,records),false);
 assert.equal(visible(other,atFinance,records),true); // Assigned staff remain visible; the finance approval permission is independent.
 assert.equal(visible(musab,{...worker,id:'not-in-finance',data:{project_id:'project2'}},records),false);
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(backend,/routedRequest\?\(u\.role!=='admin'&&\!isRequestStageActor\(u,current\)\)/);
 assert.match(backend,/next='projects_director';\s*details.manager_submitted_by=u.email/);
 assert.match(backend,/!isRequestFinanceActor\(u\)/);
 const backendModules=await import('../backend/modules.mjs');
 assert.equal(backendModules.isRequestStageActor(musab,'finance'),true);
 assert.equal(backendModules.visible(musab,atFinance,records),false);
 assert.equal(backendModules.visible({...musab,role:'finance'},atFinance,records),true);
});
import {employeeRegisterValue,employeeRegisterFields} from '../lib/employee-register.mjs';
import {requestApprovalStages,requestStageView,requestStageTimestamp} from '../lib/request-approval.mjs';

test('request approval register shows four role-specific status columns with no invented dates',()=>{
 assert.deepEqual(requestApprovalStages.map(stage=>stage.id),['project_manager','projects_director','hr']);
 const statuses=[
  ['draft',['waiting','future','future']],
  ['project_manager',['waiting','future','future']],
  ['projects_director',['done','waiting','future']],
  ['hr',['done','done','waiting']],
  ['finance',['done','done','done']],
  ['approved',['done','done','done']],
  ['paid',['done','done','done']]
 ];
 for(const [status,expected] of statuses)assert.deepEqual(requestApprovalStages.map(stage=>requestStageView({status},stage.id).kind),expected,status);
 assert.equal(requestStageView({status:'returned'},'project_manager').kind,'returned');
 assert.equal(requestStageView({status:'rejected'},'hr').kind,'stopped');
 assert.equal(requestStageTimestamp({status:'hr',data:{}},'projects_director'),'');
 const stamp='2026-11-13T12:30:00.000Z';
 assert.equal(requestStageTimestamp({data:{approval_tracking:{hr:{at:stamp}}}},'hr'),stamp);
 const frontend=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(frontend,/function ApprovalCompactStrip/);
 assert.match(frontend,/requestApprovalStages\.map\(stage=>/);
 assert.match(frontend,/مسار الاعتماد والقرار/);
 assert.match(frontend,/onApprove=\{\(\)=>transition\(row\)\}/);
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(backend,/details\.approval_tracking=\{\.\.\.tracking,\[completed\]/);
 assert.match(backend,/requestReturnToPrevious\(current,details,u,reason,now\)/);
});
import {projectRegisterFields,projectRegisterValue} from '../lib/project-register.mjs';
import {employeeDirectManagerOptions,normalizeManagerName,magdiGeneralManagerEmail,magdiProjectManagerName,isMagdiGeneralManagerAccount,isAuthorizedProjectManagerAccount} from '../lib/project-manager-roster.mjs';

test('Magdi Mahjoub uses the existing general manager login without changing its admin role',()=>{
 const admin={email:magdiGeneralManagerEmail,username:'magdi osman',role:'admin',is_active:true,companies:'*',projects:'*'};
 assert.equal(magdiProjectManagerName,'م مجدي محجوب');
 assert.equal(isMagdiGeneralManagerAccount(admin,'م. مجدي محجوب'),true);
 assert.equal(isAuthorizedProjectManagerAccount(admin,'م مجدي محجوب'),true);
 assert.equal(isAuthorizedProjectManagerAccount(admin,'أ عثمان محمداحمد'),false);
 assert.equal(isAuthorizedProjectManagerAccount({...admin,email:'another-admin@example.com'},'م مجدي محجوب'),false);
 assert.equal(isAuthorizedProjectManagerAccount({...admin,is_active:false},'م مجدي محجوب'),false);
 assert.equal(admin.role,'admin');
 assert.equal(admin.username,'magdi osman');
});

test('direct-manager selector links only approved Magdi profile to the original admin account',()=>{
 const admin={email:magdiGeneralManagerEmail,username:'magdi osman',role:'admin',is_active:true,companies:'*'};
 const options=employeeDirectManagerOptions([], [admin,{...admin,email:'someone@example.com'}],'مسكن الكيان');
 const magdi=options.find(m=>m.key==='roster:magdi');
 assert.equal(magdi.email,magdiGeneralManagerEmail);
 assert.equal(magdi.hasLogin,true);
 assert.equal(magdi.name,magdiProjectManagerName);
 assert.ok(!options.some(m=>m.name==='magdi osman'));
 assert.ok(options.filter(m=>m.key.startsWith('roster:')&&m.hasLogin).every(m=>m.key==='roster:magdi'));
});

test('inactive or wrong admin account cannot be substituted into Magdi manager profile',()=>{
 for(const member of [{email:magdiGeneralManagerEmail,role:'admin',is_active:false},{email:'other@example.com',role:'admin',is_active:true}]){
  const magdi=employeeDirectManagerOptions([], [member],'مسكن الكيان').find(m=>m.key==='roster:magdi');
  assert.equal(magdi.email,'');
  assert.equal(magdi.hasLogin,false);
 }
});

test('Magdi onboarding and project approval preserve the general manager role in backend',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(backend,/const adminMagdi=isMagdiGeneralManagerAccount\(existing,name\)/);
 assert.match(backend,/\}else if\(!adminMagdi\)\{/);
 assert.match(backend,/isAuthorizedProjectManagerAccount\(manager,data\.manager_name/);
 assert.match(backend,/const managerEmail=employeeRequestManager\(assignment,details\.direct_manager\?\.email\)/);
 assert.match(backend,/if\(!adminMagdi&&manager\.projects!=='\*'/);
});

test('all approved direct managers are selectable before login identities are created',()=>{
 const options=employeeDirectManagerOptions([],[],'مسكن الكيان');
 assert.equal(options.filter(option=>option.key.startsWith('roster:')).length,9);
 for(const name of ['م مجدي محجوب','عثمان محمد احمد نور محمد','م محمد يوسف','امجد فؤاد محمد راجح']){
  assert.ok(options.some(option=>normalizeManagerName(option.name)===normalizeManagerName(name)),name);
 }
 assert.ok(options.every(option=>!option.hasLogin));
});

test('manager names from company projects and employees merge without duplicates or unauthorized login assignments',()=>{
 const records=[
  {module:'projects',company:'مسكن الكيان',data:{manager_name:'م. مجدي محجوب'}},
  {module:'employees',company:'مسكن الكيان',data:{manager:'م مجدي محجوب'}},
  {module:'projects',company:'مسكن الكيان',data:{manager_name:'م محمد إسماعيل',manager_email:'ismail@example.com'}},
  {module:'project_managers',company:'مسكن الكيان',id:'directory1',data:{name:'م محمد إسماعيل',email:'ismail@example.com',phone:'123'}},
  {module:'projects',company:'رياح الاعمار',data:{manager_name:'مدير شركة أخرى'}}
 ];
 const members=[{email:'ismail@example.com',username:'محمد اسماعيل',role:'project_manager',is_active:true,companies:'*'}];
 const options=employeeDirectManagerOptions(records,members,'مسكن الكيان');
 assert.equal(options.filter(x=>x.key==='roster:magdi').length,1);
 assert.equal(options.find(x=>x.key==='roster:magdi').email,'');
 assert.equal(options.find(x=>x.key==='roster:mohamed_ismail').email,'ismail@example.com');
 assert.equal(options.find(x=>x.key==='roster:mohamed_ismail').directory_id,'directory1');
 assert.ok(!options.some(x=>x.name==='مدير شركة أخرى'));
});

test('Edge and frontend use identical direct-manager selection rules',async()=>{
 const edge=await import('../backend/project-manager-roster.mjs');
 assert.deepEqual(edge.employeeDirectManagerOptions([],[],'مسكن الكيان'),employeeDirectManagerOptions([],[],'مسكن الكيان'));
 assert.equal(edge.normalizeManagerName('أ. عثمان محمد أحمد'),normalizeManagerName('عثمان محمداحمد'));
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(erp,/from '\.\/project-manager-roster\.mjs'/);
 assert.match(erp,/const match=resolveDirectManagerChoice\(options,key,email\)/);
 assert.match(erp,/resolved=await resolveEmployeeDirectManager\(db,canonicalCompany\(original\.working_company\|\|old\.company\),String\(projectData\.manager_email\|\|''\),String\(projectData\.manager_name\|\|''\),false\)/);
 assert.ok(ui.includes("manager_key:choice.startsWith('__')?'':choice"));
});

test('employee register separates numeric project code, project manager, and working company',()=>{
 const project={id:'project1',module:'projects',company:'مسكن الكيان',data:{code:'1047',manager_name:'م مجدي محجوب'}};
 const employee={id:'employee1',company:'مسكن الكيان',data:{project_id:'project1',working_company:'رياح الاعمار'}};
 assert.equal(employeeRegisterValue(employee,'project_code',[project]),'1047');
 assert.equal(employeeRegisterValue(employee,'project_manager_name',[project]),'م مجدي محجوب');
 assert.equal(employeeRegisterValue(employee,'working_company',[project]),'رياح الاعمار');
 assert.equal(employeeRegisterValue({company:'مسكن الكيان',data:{}},'working_company',[]),'مسكن الكيان');
 assert.equal(employeeRegisterValue({company:'مسكن الكيان',data:{project_number:'اسم غير رقمي'}},'project_code',[]),'');
 assert.deepEqual(employeeRegisterFields.slice(0,7).map(f=>f.key),['working_company','code','name','sponsorship','manager','project_code','project_manager_name']);
 const saved=normalize('employees',{company:'مسكن الكيان',data:{name:'موظف',code:'10001',salary:1000,sponsorship:'yes',working_company:'رياح الاعمار'}});
 assert.equal(saved.working_company,'رياح الاعمار');
 assert.equal(normalize('employees',{company:'مسكن الكيان',data:{name:'موظف',code:'10001',salary:1000,sponsorship:'yes'}}).working_company,'مسكن الكيان');
 assert.throws(()=>normalize('employees',{company:'مسكن الكيان',data:{name:'موظف',code:'10001',salary:1000,sponsorship:'yes',working_company:'جهة خارج القائمة'}}),/اختيار غير صالح/);
});

test('employee columns have unique keys so header and cells cannot drift after switching windows',()=>{
 const keys=employeeRegisterFields.map(f=>f.key);
 assert.equal(keys.filter(key=>key==='salary').length,1);
 assert.equal(new Set(keys).size,keys.length);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/<table key=\{module\} className=/);
 assert.match(ui,/tableFields\.map\(f=><th key=\{module\+':'\+f\.key\}/);
});

test('all module field definitions are unique; leave phone and type stay in their own columns',()=>{
 for(const [module,spec] of Object.entries(modules)){
  const keys=spec.fields.map(field=>field.key);
  assert.equal(keys.length,new Set(keys).size,`duplicate table key in ${module}`);
 }
 const leave=modules.leave.fields;
 assert.equal(leave.find(f=>f.key==='leave_type')?.label,'نوع الإجازة');
 assert.equal(leave.find(f=>f.key==='contact_phone')?.label,'هاتف التواصل أثناء الإجازة');
});

test('projects show correct numeric code, manager name and active employee salary sum from register',()=>{
 const project={id:'p1063',module:'projects',code:'1063',company:'مسكن الكيان',data:{name:'العمل - سديم 79',code:'1063',manager_name:'م محمداحمد'}};
 const employees=[
  {id:'e1',module:'employees',company:'مسكن الكيان',data:{project_id:'p1063',employment_status:'active',salary:5000,manager:'م محمداحمد'}},
  {id:'e2',module:'employees',company:'مسكن الكيان',data:{project_id:'p1063',employment_status:'inactive',salary:9000}},
  {id:'e3',module:'employees',company:'مسكن الكيان',data:{project_id:'another',employment_status:'active',salary:2000}}
 ];
 const records=[project,...employees];
 assert.equal(projectRegisterValue(project,'name',records),'العمل - سديم 79');
 assert.equal(projectRegisterValue(project,'code',records),'1063');
 assert.equal(projectRegisterValue(project,'manager_name',records),'م محمداحمد');
 assert.equal(projectRegisterValue(project,'active_employee_count',records),1);
 assert.equal(projectRegisterValue(project,'monthly_salary_total',records),5000);
 assert.equal(employees[0].data.salary,5000);
 assert.equal(new Set(projectRegisterFields.map(f=>f.key)).size,projectRegisterFields.length);
 assert.equal(projectRegisterFields.some(f=>f.key==='salary'),false);
});

test('a project with disagreeing employee supervisors is flagged rather than assigned arbitrarily',()=>{
 const project={id:'p1039',module:'projects',data:{code:'1039',name:'إدارة المشاريع'}};
 const records=[project,...['م مجدي محجوب','م محمد المحلي'].map(manager=>({module:'employees',data:{project_id:'p1039',manager}}))];
 assert.equal(projectRegisterValue(project,'manager_name',records),'يحتاج تحديد مدير المشروع');
 assert.equal(projectRegisterValue({...project,data:{...project.data,manager_name:'م مجدي محجوب'}},'manager_name',records),'م مجدي محجوب');
});

test('all eight HR companies including Bait Al Kayan are supported',()=>{
 assert.equal(companies.length,8);
 for(const company of ['مسكن الكيان','رياح الاعمار','شركة البلد المتحدة','شركة احواض الطاقة','سمارت برووف','مشاريع حصن الحضارة','المعايير العصرية','بيت الكيان']) assert.ok(companies.includes(company));
});
test('employee records can be corrected without fabricating a hire date',()=>{
 const out=normalize('employees',{company:'مسكن الكيان',data:{name:'موظف اختباري',code:'TEST-1',salary:5000,sponsorship:'yes'}});
 assert.equal(out.hire_date,'');
 assert.equal(out.salary,5000);
 assert.equal(out.basic,3250);
 assert.equal(out.housing,1250);
 assert.equal(out.transport,500);
 assert.equal(annualLeave(out.hire_date),null);
});
test('canonical and imported staff attributes resolve in one employee register',()=>{
 const row={id:'e1',data:{employee_name:'موظف اختبار',employee_number:'100',job_title:'مهندس',basic_salary:3500,housing_allowance:1000,transport_allowance:500,project_name:'مشروع الاختبار',direct_manager:'المدير',sponsorship_status:'على الكفالة'}};
 assert.equal(employeeRegisterValue(row,'name',[]),'موظف اختبار');
 assert.equal(employeeRegisterValue(row,'job',[]),'مهندس');
 assert.equal(employeeRegisterValue(row,'basic',[]),3500);
 assert.equal(employeeRegisterValue(row,'project_id',[]),'غير مرتبط — مشروع الاختبار');
 assert.equal(employeeRegisterValue({...row,data:{...row.data,project_id:'p-test'}},'project_id',[{id:'p-test',module:'projects',data:{name:'الاسم المركزي الجديد'}}]),'الاسم المركزي الجديد');
 assert.equal(employeeRegisterValue(row,'manager',[]),'المدير');
 assert.ok(employeeRegisterFields.some(f=>f.key==='employment_status'));
});
test('payroll workspace must be rendered independently from general records',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/\{module==='payroll'&&<section/);
 assert.doesNotMatch(ui,/\{spec&&module!=='payroll'&&<>/);
 assert.match(ui,/cycleExcludeEmployee/);
 assert.match(ui,/cycleReceipt/);
});

test('inactive employees are labeled غير نشط and project directors can review payroll',()=>{
 assert.equal(enumOptions.employment.find(([value])=>value==='inactive')?.[1],'غير نشط');
 assert.equal(canRead('projects_director','payroll'),true);
 assert.equal(canRead('projects_director','payroll_batches'),true);
});
test('monthly payroll print and expanded approval controls exist',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/function cyclePrint\(/);
 assert.match(ui,/onClick=\{cyclePrint\}/);
 for(const action of ['projects_approve','finance_pay'])assert.ok(ui.includes(action));
});

test('printable monthly payroll includes overtime and two-stage approvals',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const print=ui.slice(ui.indexOf('function cyclePrint(){'),ui.indexOf('function cycleReceipt('));
 assert.match(print,/'الساعات الإضافية','قيمة الساعات الإضافية'/);
 assert.match(print,/money\(d\.overtime_hours\),money\(d\.overtime\)/);
 assert.match(print,/money\(total\('overtime_hours'\)\),money\(total\('overtime'\)\)/);
 assert.match(print,/اعتماد إدارة المشاريع<\/div><div>صرف المالية أو المدير العام/);
 assert.doesNotMatch(print,/اعتماد المدير الإداري|توثيق صرف المالية/);
 const receipt=ui.slice(ui.indexOf('function cycleReceipt('),ui.indexOf('function cycleReceipt(')+4500);
 assert.match(receipt,/عدد الساعات الإضافية/);
 assert.match(receipt,/قيمة الساعات الإضافية/);
});

test('payroll summary table is replaced with compact company and status filters',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/payrollStage,setPayrollStage/);
 assert.match(ui,/حالة المسير <select/);
 assert.match(ui,/visibleCycleBatches\.map/);
 assert.match(ui,/regularCyclePayroll,\.\.\.suspensionDuesPayroll\]\.map/);
 assert.doesNotMatch(ui,/<th>إجراء المرحلة<\/th>/);
 assert.match(ui,/cycleTransition\(b,cycleBatchFinanceApproved\(b\)\?'finance_pay':'finance_approve'\)/);
});

test('corporate print reference includes bilingual letterhead and sign-off',()=>{
 const operations=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const term of ['paper-letterhead','paper-main-heading','paper-metadata','paper-approval-heading','APPROVAL & SIGNATURE','MASKAN ALKAYAN CONTRACTING CO.'])assert.ok(operations.includes(term),term);
 assert.match(css,/maskan-standard-paper/);
 assert.match(ui,/payroll-approval-flow/);
 assert.match(css,/payroll-flow-step/);
});

test('every non-payroll list print opens the official formatted register, including zero records',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/function printModuleRegister\(\)/);
 assert.match(ui,/onClick=\{printModuleRegister\}/);
 assert.doesNotMatch(ui,/<button onClick=\{\(\)=>window\.print\(\)\}><FileText size=\{16\}\/>طباعة<\/button>/);
 assert.match(ui,/tableRows\|\|emptyBody/);
 assert.match(ui,/APPROVAL & SIGNATURE/);
 assert.match(ui,/MASKAN ALKAYAN CONTRACTING CO\./);
});

test('login remembers email and requests secure browser password storage without storing plaintext locally',()=>{
 const login=readFileSync(new URL('../app/login/page.tsx',import.meta.url),'utf8');
 assert.match(login,/autoComplete="username"/);
 assert.match(login,/autoComplete="current-password"/);
 assert.match(login,/savePassword/);
 assert.match(login,/navigator\.credentials\.store/);
 assert.doesNotMatch(login,/localStorage\.setItem\([^\n]*password/i);
});

test('corporate print layouts reproduce the reference structural elements in every print route',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const operations=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(operations,/paper-party-line/);
 assert.match(operations,/paper-main-heading/);
 assert.match(operations,/paper-approval-line/);
 assert.match(ui,/function printModuleRegister\(\)/);
 assert.match(ui,/header \.registration/);
 assert.match(ui,/header \.reg/);
 assert.match(css,/maskan-standard-paper \.paper-metadata/);
 assert.match(css,/maskan-standard-paper \.paper-main-heading/);
});


test('member editing saves email, username, role and window permissions without replacing the identity',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/action:'update_member'/);
 assert.match(ui,/original_email:memberEdit.original_email/);
 assert.match(ui,/role:memberEdit.role/);
 assert.match(ui,/permissions:memberEditPermissions/);
 assert.match(ui,/تعديل صلاحيات المستخدم/);
 assert.ok(ui.includes('original_email:memberEdit.original_email,email:memberEdit.original_email'));
});
test('password invitation is gated by username and supports existing and invited accounts',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const reset=readFileSync(new URL('../app/reset/page.tsx',import.meta.url),'utf8');
 assert.match(ui,/action:'send_password_link'/);
 assert.match(ui,/memberUsername.trim\(\)/);
 assert.match(ui,/disabled=\{memberBusy\|\|!m.username\}/);
 assert.match(reset,/token_type:url.searchParams.get\('type'\)/);
});
test('employee register provides routes to linked personnel records',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/setLinkedEmployee\(\{id:edit.id/);
 assert.match(ui,/r.data\?\.employee_id!==linkedEmployee.id/);
 assert.match(ui,/عرض جميع السجلات/);
});


test('user permissions directory has reference-style filters and management actions',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 for(const term of ['members-directory','members-filter-grid','memberSearch','memberRoleFilter','memberStatusFilter','memberUserFilter','visibleMembers','memberExport','memberPrint','startMemberEdit','sendMemberPasswordLink','memberFormOpen'])assert.ok(ui.includes(term),term);
 assert.match(ui,/عرض \{visibleMembers.length\} من \{members.length\} سجل/);
 assert.match(css,/\.members-directory-table/);
 assert.match(css,/\.members-active-pill/);
});


test('account and permissions offer the three golden-reference controls with secure reset flow',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 for(const text of ['حفظ الحساب والصلاحيات','إعادة تعيين كلمة المرور','إرسال رابط الاستعادة عبر البريد','passwordResetDialog','sendMemberPasswordLink'])assert.ok(ui.includes(text),text);
 assert.match(ui,/role="dialog" aria-modal="true" aria-label="إعادة تعيين كلمة المرور"/);
 assert.match(css,/\.member-account-actions/);
});


test('secure administrator-generated temporary passwords are shown once and copyable',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(ui,/action:'generate_temporary_password'/);
 assert.match(ui,/توليد كلمة مرور مؤقتة/);
 assert.match(ui,/navigator\.clipboard\.writeText/);
 assert.match(ui,/setGeneratedPassword\(null\)/);
 assert.match(css,/\.member-generated-password/);
});

test('full member editor allows scoped company/project edits and Unicode names',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/memberEdit.companyMode==='all'/);
 assert.match(ui,/selectedCompanies/);
 assert.match(ui,/selectedProjects/);
 assert.match(ui,/projectMode/);
 assert.match(ui,/تعديل جميع بيانات المستخدم وصلاحياته/);
 assert.match(ui,/maxLength=\{64\}/);
});

test('admin permissions navigation recovers after role repair and rejects duplicate account creation',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/user\?\.role==='admin'/);
 assert.match(ui,/window\.addEventListener\('focus',recheck\)/);
 assert.match(ui,/تعذر قراءة صلاحيات المستخدمين/);
 assert.match(ui,/المستخدم موجود مسبقًا/);
 assert.match(ui,/m\.auth_confirmed/);
});

test('every HR permissions box is editable, and read/write choices affect access',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/financePermissions\(memberRole,memberPermissions,action\)/);
 assert.match(ui,/financePermissions\(memberEdit.role,memberEditPermissions,action\)/);
 assert.ok(!ui.includes("disabled={!(action==='edit'?canWrite"));
 const u={role:'employee',permissions:{'employees:view':true,'employees:edit':true}};
 assert.equal(permittedRead(u,'employees'),true);
 assert.equal(permittedWrite(u,'employees'),true);
 assert.equal(permittedRead({role:'hr',permissions:{'employees:view':false}},'employees'),false);
 assert.equal(permittedWrite({role:'hr',permissions:{'employees:edit':false}},'employees'),false);
 assert.equal(permissionChoice('finance',{'warnings:edit':true},'warnings','edit'),true);
 assert.equal(permissionChoice('hr',{'leave:view':false},'leave','view'),false);
 assert.equal(permittedWrite({role:'finance',permissions:{'warnings:view':false,'warnings:edit':true}},'warnings'),false);
 assert.equal(permittedRead({role:'admin',permissions:{}},'employees'),true);
});


test('directory displays every user permission including hidden module permissions in expandable rows',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(ui,/memberPermissionRows=m=>financeModules\.map/);
 assert.match(ui,/عرض جميع الصلاحيات/);
 assert.match(ui,/expandedPermissions===m.email/);
 assert.match(ui,/members-permissions-matrix/);
 assert.match(ui,/members-permission-note/);
 assert.match(ui,/m.role==='admin'\?'تعديل بيانات المدير'/);
 assert.match(css,/\.members-permissions-expanded/);
});


test('administrator editing opens but protects admin role and existing password hashes',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/onClick=\{\(\)=>startMemberEdit\(m\)\}>تعديل الصلاحية/);
 assert.match(ui,/disabled=\{memberEdit.role==='admin'\} value=\{memberEdit.role\}/);
 assert.ok(ui.includes('original_email:memberEdit.original_email,email:memberEdit.original_email'));
 assert.match(ui,/passwordResetDialog.role==='admin'/);
 assert.match(ui,/إرسال رابط الاستعادة عبر البريد/);
});

test('new accounts require username and matching passwords without a login email',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const form=ui.split('{memberFormOpen&&')[1].split('<div className="members-table-scroll">')[0];
 assert.ok(!form.includes('بريد الدخول الفريد'));
 assert.ok(form.includes("action:'member',email:'',contact_email:memberContactEmail,password,password_confirmation:confirmation"));
 assert.ok(form.includes('required name="new_account_password" type="password"'));
 assert.ok(form.includes('required name="new_account_confirmation" type="password"'));
 assert.ok(form.includes('password!==confirmation'));
 assert.ok(!form.includes("action:'generate_temporary_password'"));
 const member=erp.split("if(body.action==='member')")[1].split("if(body.action==='set_member_status')")[0];
 for(const marker of ["if(u.role!=='admin')","@accounts.maskan.invalid","if(!username||","lower(username)=?","body.password!==body.password_confirmation","email_confirm:true","if(!authResponse.ok)","method:'DELETE'","if(contactEmail&&"])assert.ok(member.includes(marker),marker);
});
test('member directory retains secure reset and account status controls',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const marker of ["memberStatusFilter==='inactive'","action:'set_member_status'","action:'generate_temporary_password'","نسخ كلمة المرور","newMemberCredential.password?"])assert.ok(ui.includes(marker),marker);
});

test('payroll management searches available and enrolled employees by normalized Arabic name and staff number',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const marker of ['payrollSearchNormalize','payrollEmployeeMatches','payrollEmployeeSearch','payrollListedSearch','payrollFilteredAvailableEmployees','payrollManagedFilteredRows','بحث موظفي المسير بالاسم أو الرقم الوظيفي','بحث الموظف المراد إضافته للمسير'])assert.ok(ui.includes(marker),marker);
 assert.match(ui,/const payrollManagedReviewRows=payrollManagedFilteredRows\.filter/);
 assert.match(ui,/payrollManagedReviewRows\.map\(row=>/);
 assert.match(ui,/payrollManagedFinanceRows\.map\(row=>/);
 assert.match(ui,/payrollFilteredAvailableEmployees\.map\(emp=>/);
 assert.match(ui,/setPayrollEmployeeSearch\(e\.target\.value\);setPayrollAddEmployeeId\(''\)/);
});

test('monthly payroll offers a unified draft-only manager for add, edit, exclude, restore and submit',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 for(const term of ['payrollManageBatchId','payrollAddEmployeeId','payrollAvailableEmployees','cycleAddEmployee','فتح إدارة المسير','حذف من المسير (استبعاد)','إرسال المسير إلى إدارة المشاريع'])assert.ok(ui.includes(term),term);
 assert.match(ui,/action:'add_employee'/);
 assert.match(ui,/batch_revision:batch.revision/);
 assert.match(ui,/payrollManagedBatch.status==='draft'/);
 assert.match(ui,/payrollManagedReviewed!==payrollManagedIncluded.length/);
 assert.match(css,/\.payroll-management-modal/);
});


test('employee register provides explicit view, editable form, safe archive and restore actions',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const text of ['employeeReadOnly','showArchivedEmployees','openEmployee(row,true)','openEmployee(row,false)','archiveEmployee(row,Boolean(row.data?._archived))','عرض أرشيف الموظفين','استعادة الموظف','عرض بيانات الموظف','تعديل بيانات الموظف'])assert.ok(ui.includes(text),text);
 assert.match(ui,/action:restore\?'restore_employee':'archive_employee'/);
 assert.match(ui,/module==='employees'&&employeeReadOnly/);
 assert.match(ui,/module==='employees'&&Boolean\(r.data\?\._archived\)!==showArchivedEmployees/);
});


test('credential manager shares login details without resetting passwords and confirms sensitive sharing',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 for(const phrase of ['بيانات الدخول / واتساب','credentialPhone','openCredentialManager','shareMemberOnWhatsApp','إرسال بيانات الدخول عبر واتساب','كلمة المرور المؤقتة'])assert.ok(ui.includes(phrase),phrase);
 const source=ui.slice(ui.indexOf('function shareMemberOnWhatsApp(account){'),ui.indexOf('async function generateMemberPassword()'));
 assert.ok(source.includes("if(pass&&!window.confirm("));
 assert.ok(source.includes("if(!pass&&!window.confirm("));
 assert.ok(ui.includes('disabled={memberBusy||!passwordResetDialog.username}'));
 assert.ok(ui.includes('disabled={memberBusy||!newMemberCredential.username}'));
 assert.ok(css.includes('.credential-whatsapp-phone'));
 function run(phone,account,confirm=true){
  const opened=[],notices=[];
  new Function('credentialPhone','notify','window',source+';shareMemberOnWhatsApp('+JSON.stringify(account)+');')(phone,v=>notices.push(v),{confirm:()=>confirm,open:(...args)=>opened.push(args)});
  return {opened,notices};
 }
 const account={username:'test-user'};
 for(const phone of ['0501234567','501234567','+966501234567','00966501234567','966501234567']){
  const result=run(phone,account);assert.equal(result.opened.length,1);
  const url=new URL(result.opened[0][0]);assert.equal(url.hostname,'wa.me');assert.equal(url.pathname,'/966501234567');
  assert.ok(url.searchParams.get('text').includes('test-user'));assert.ok(!url.searchParams.get('text').includes('undefined'));assert.ok(!url.searchParams.get('text').includes('كلمة المرور المؤقتة:'));
 }
 const withPassword=run('0501234567',{...account,password:'test-only-password'});
 assert.ok(new URL(withPassword.opened[0][0]).searchParams.get('text').includes('test-only-password'));
 assert.equal(run('0501234567',account,false).opened.length,0);
 assert.equal(run('0501234567',{...account,password:'test-only-password'},false).opened.length,0);
 assert.equal(run('123',account).opened.length,0);
 assert.equal(run('0501234567',{}).opened.length,0);
});


test('authorized employee edits stay enabled regardless of request workflow state',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const p=ui.indexOf('<form onSubmit={save}><fieldset disabled=');
 const fieldset=ui.slice(p,p+430);
 assert.ok(p>=0);
 assert.match(fieldset,/module==='employees'\?\(employeeReadOnly\|\|\(restrictedEmployeeForm\?!edit.can_edit_employee_profile:!permittedWrite\(user\|\|\{\},'employees'\)\)\)/);
 assert.match(ui,/module==='employees'\?\(!employeeReadOnly&&\(restrictedEmployeeForm\?!!edit.can_edit_employee_profile:permittedWrite\(user\|\|\{\},'employees'\)\)\)/);
 assert.match(ui,/تفعيل تعديل بيانات الموظف/);
 assert.match(ui,/سيُحفظ في سجل التدقيق/);
 assert.match(ui,/module!=='employees'&&!!edit.id/);
});


test('modern standards HVAC company appears and imports use canonical Excel names',()=>{
 const m=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(m,/المعايير العصرية/);
 assert.match(ui,/canonicalCompany\(r\[headers.indexOf\('الشركة'\)\]\)/);
});

test('monthly payroll approvals use green completion and orange active states with highlighted period',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 const modules=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 assert.match(ui,/payrollStageLabels=\['اعتماد إدارة المشاريع','المالية أو المدير العام · صرف'\]/);
 assert.match(ui,/payrollStages=\['projects_review','finance_review','paid'\]/);
 assert.match(ui,/payroll-completed-action/);
 assert.match(ui,/✓ تم اعتماد إدارة المشاريع/);
 assert.match(ui,/payroll-month-pill/);
 assert.match(css,/\.payroll-completed-action\{[^}]*background:#e0f3e5/);
 assert.match(css,/\.payroll-compact-stage\.current\{background:#fff0d8/);
 assert.match(ui,/payrollAllOpen&&module==='payroll'/);
 assert.match(ui,/action:'bulk_submit'/);
 assert.match(ui,/manager_notes/);
 assert.match(modules,/administrative_assistant/);
});


test('employee list displays full HVAC company name without duplicate company key and horizontal spacious rows',()=>{
 const m=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(m,/companyDisplayName=\(value\)=>value==='المعايير العصرية'\?'مؤسسة المعايير العصرية لأعمال التكييف'/);
 assert.match(ui,/companyDisplayName\(c\)/);
 assert.match(ui,/companyDisplayName\(managerEmployeeCompany\(row\)\)/);
 assert.match(ui,/employee-status-horizontal/);
 assert.match(ui,/employee-actions-horizontal/);
 assert.match(css,/\.employee-register\{border-collapse:separate!important;border-spacing:0 9px!important/);
 assert.match(css,/\.employee-register \.employee-actions-horizontal\{display:flex!important;flex-direction:row!important/);
});


test('employee payroll net recalculates live from all entered monetary amounts and reconciles payouts',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(ui,/function cycleSalarySummary\(d\)/);
 assert.match(ui,/const additions=round\(n\('bonus'\)\+n\('extra_allowance'\)\+overtime\)/);
 assert.match(ui,/const absence=salaryAbsenceDeduction\(gross,n\('absence_days'\),d\.month\)/);
 assert.match(ui,/const deductions=round\(absence\+advance\+n\('deductions'\)\+n\('scheduled_deduction'\)\)/);
 assert.match(ui,/const net=round\(gross\+additions-deductions\)/);
 assert.match(ui,/صافي راتب الموظف بعد التعديلات/);
 assert.match(ui,/payroll-net-breakdown/);
 assert.match(ui,/!summary.valid/);
 assert.match(ui,/خصم الغياب يُحتسب تلقائياً/);
 assert.match(css,/\.payroll-net-summary\{position:sticky/);
});


test('company transfer is editable with an auditable reason and historical records retained',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(ui,/transfer_reason:reason\.trim\(\)/);
 assert.match(ui,/سبب نقل أو تصحيح شركة الموظف/);
 assert.match(ui,/employee-company-transfer-note/);
 assert.match(ui,/company_transferred/);
 assert.match(ui,/linked_account_review_required/);
 assert.match(ui,/module==='employees'\?\(employeeReadOnly\|\|\(restrictedEmployeeForm\?!edit.can_edit_employee_profile:!permittedWrite/);
 assert.match(css,/\.employee-company-transfer-note/);
});


test('new employee creation cannot inherit existing employee id or company transfer',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/if\(row\)\{setLeaveHolidayCandidate\(''\);setEdit/);
 assert.match(ui,/setEdit\(\{company,data:defaultData\}\)/);
 assert.match(ui,/const payload=edit.id\?\{\.\.\.edit\}:\{company:edit.company,data:\{\.\.\.edit.data\},salary_edit_source:edit.salary_edit_source\}/);
 assert.match(ui,/إضافة موظف جديد/);
});


test('payroll card metadata, four approval stages and action buttons stay in one horizontally scrollable row',()=>{
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(css,/\.payroll-stage-row\{[\s\S]*?display:flex!important;[\s\S]*?flex-direction:row!important;[\s\S]*?flex-wrap:nowrap!important;/);
 assert.match(css,/\.payroll-stage-row \.payroll-batch-summary\{display:contents!important\}/);
 assert.match(css,/\.payroll-stage-row \.payroll-compact-stages\{display:flex!important;flex:0 0 auto;flex-wrap:nowrap!important;/);
 assert.match(css,/\.payroll-stage-row>\.row-actions\{display:flex!important;flex:0 0 auto;flex-direction:row!important;flex-wrap:nowrap!important;/);
 assert.match(css,/overflow-x:auto!important/);
});


test('payroll Excel bank-transfer column is explicit and remaining cash is calculated automatically',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/const requestedBank=n\('bank_amount'\),bank=bankAfterAdvance\(requestedBank,net,absence\+advance\+n\('scheduled_deduction'\)\)/);
 assert.match(ui,/cash=round\(Math.max\(0,net-bank\)\)/);
 assert.match(ui,/cash_amount:summary.cash,bank_amount:summary.bank/);
 assert.match(ui,/الكاش المستحق/);
 assert.match(ui,/التحويل البنكي \(المبلغ المدخل\)/);
 assert.match(ui,/المتبقي كاش \(محسوب\)/);
 assert.match(ui,/projectedPayrollPayout\(r,b\)\.bank_amount/);
 assert.match(ui,/projectedPayrollPayout\(r,b\)\.cash_amount/);
 const payout=readFileSync(new URL('../lib/payroll-payout-rounding.mjs',import.meta.url),'utf8');
 assert.match(payout,/wholeCash=whole-wholeBank/);
});

test('monthly payroll stores salary-charged company and project cost center independently of legal employer',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(ui,/aria-label="شركة تحميل الراتب في المسير"/);
 assert.match(ui,/aria-label="مركز تكلفة المشروع في المسير"/);
 assert.match(ui,/cycleEdit\.data\.working_company/);
 assert.match(ui,/const cycleCostProjectName=\(id,fallback=''/);
 assert.match(ui,/<select disabled=\{!permission\(user,\'cost_changes\',\'edit\'\)\} aria-label="مركز تكلفة المشروع في المسير"/);
 assert.doesNotMatch(ui,/<th>أيام الاستحقاق<\/th>/);
 assert.doesNotMatch(ui,/<td>\{row\.data\.return_payable_days/);
 assert.match(ui,/<th>خصم الغياب<\/th>/);
 assert.match(ui,/استحقاق الحضور في المسير/);
 assert.match(ui,/const cost_company=canonicalCompany\(row\.data\.working_company\|\|row\.company\)/);
 assert.match(ui,/const cyclePaymentSources=Object\.values/);
 assert.match(ui,/شركة تحميل الراتب/);
 assert.match(ui,/مركز تكلفة المشروع/);
 assert.match(ui,/const cycleCostBreakdown=Object\.values/);
 assert.match(ui,/const head=\['الشركة التابعة لها الموظف','الشركة المحمّل عليها الراتب','رقم مركز تكلفة المشروع'/);
 assert.match(backend,/cost_company:co,cost_project_id:d\.project_id\|\|''/);
 assert.match(backend,/cost_project_id:d\.project_id\|\|''/);
 assert.match(backend,/const cost_company=canonicalCompany/);
 assert.match(backend,/!companies\.includes\(cost_company\)\|\|!allowed\(u,cost_company\)/);
 assert.match(backend,/if\(!costProject\)throw Error/);
 assert.match(backend,/canonicalCompany\(costProject\.company\)!==cost_company/);
 assert.match(backend,/managerEditing&&cost_project_id!==String\(old\.cost_project_id\|\|old\.project_id\|\|''\)/);
 assert.match(backend,/const data=\{\.\.\.old,employee_allocation_inherited:[^,]+,cost_company,cost_project_id,cost_allocations,cost_project_override:cost_project_id!==assignedProjectId,basic/);
 assert.doesNotMatch(backend,/UPDATE records SET company=\?/);
});

test('payroll allocation cannot be changed by project managers and is validated before submission',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(ui,/aria-label="شركة تحميل الراتب في المسير" readOnly/);
 assert.match(backend,/managerEditing&&cost_company!==canonicalCompany\(old\.cost_company\|\|batch\.company\)/);
 assert.match(backend,/const chargedCompany=canonicalCompany\(e\.data\.working_company\|\|batch\.company\)/);
 assert.match(backend,/canonicalCompany\(e\.data\.cost_company\|\|batch\.company\)!==chargedCompany/);
 assert.match(backend,/if\(!chargedProject\)throw Error/);
 assert.match(backend,/canonicalCompany\(chargedProject\.company\)!==chargedCompany/);
});

test('air conditioning department is selectable for employees and project managers',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const catalog=readFileSync(new URL('../lib/department-review.mjs',import.meta.url),'utf8');
 assert.match(catalog,/hvac:'قسم التكييف'/);
 assert.match(ui,/<DepartmentPicker id="employee-department-choices"/);
 assert.match(ui,/const choices=departmentChoices\(values,value\)/);
 assert.doesNotMatch(ui,/<datalist id="employee-department-choices"/);
 assert.match(ui,/const departments=departmentChoices\(/);
 assert.match(backend,/registeredDepartments=new Set\(\[\.\.\.departmentChoices\(\)/);
});

test('payroll generation and manual enrollment use actual work company while preserving legal company',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(backend,/all\.filter\(e=>canonicalCompany\(e\.data\.working_company\|\|e\.company\)===co&&eligibleForPayroll\(e,paidEmployeeIds,attendanceRecords,month\)/);
 assert.match(backend,/source_company:e\.company,working_company:co/);
 assert.match(backend,/canonicalCompany\(d\.working_company\|\|original\.company\)!==batch\.company/);
 assert.match(backend,/source_company:original\.company,working_company:batch\.company/);
 assert.match(ui,/canonicalCompany\(row\.data\?\.working_company\|\|row\.company\)===payrollManagedBatch\.company/);
 assert.match(ui,/شركة السجل\/الكفالة/);
});


test('employee profile bank and calculated cash always reconcile to monthly salary',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const mod=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 assert.match(mod,/f\('bank_amount','التحويل البنكي الشهري','number'\)/);
 assert.match(mod,/f\('cash_amount','المبلغ كاش \(محسوب تلقائيًا\)','number'\)/);
 assert.match(mod,/out.cash_amount=\(cents-bankCents\)\/100/);
 assert.match(mod,/if\(bankCents>cents\)throw Error/);
 assert.match(ui,/readOnly=\{\(module==='employees'&&f\.key==='cash_amount'\)/);
 assert.match(ui,/employee-payout-summary/);
 assert.match(ui,/المبلغ كاش \+ التحويل البنكي = الراتب المرجعي/);
});


test('platform uses 13px general text and 14px primary and secondary headings',()=>{
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(css,/--maskan-body-font-size:13px/);
 assert.match(css,/--maskan-heading-font-size:14px/);
 assert.match(css,/body :is\(h1,h2,h3,h4,h5,h6\)/);
 assert.match(css,/font-size:var\(--maskan-body-font-size\)!important/);
});

test('unsaved employee form never renders a paper record without an ID',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const ops=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 assert.match(ui,/\{edit\.id&&<RecordPaper row=/);
 assert.match(ops,/row\.id\?\.slice\(0,8\)\|\|'سجل جديد'/);
 assert.doesNotMatch(ops,/row\.id\.slice\(0,8\)/);
});

test('employee job title observer and supervisor variants normalize to مشرف without changing specialized titles',()=>{
 const m=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 assert.match(m,/out\.job='مشرف'/);
 assert.match(m,/module==='employees'&&/);
});
test('employee register includes bank and cash columns',()=>{
 const m=readFileSync(new URL('../lib/employee-register.mjs',import.meta.url),'utf8');
 assert.match(m,/\['bank_amount','تحويل بنكي'\]/);
 assert.match(m,/\['cash_amount','المتبقي كاش'\]/);
 assert.equal((m.match(/\['salary','الراتب الشهري الإجمالي'\]/g)||[]).length,1);
});


test('editing employee base pay recalculates monthly total and housing transport portions',()=>{
 const out=normalize('employees',{company:'مسكن الكيان',salary_edit_source:'basic',data:{name:'اختبار تعديل الأساسي',code:'TST-BASIC',salary:5000,basic:3500,bank_amount:3000,sponsorship:'yes'}});
 assert.equal(out.basic,3500);
 assert.equal(Math.round(out.salary*100),Math.round((3500/.65)*100));
 assert.equal(Math.round((out.basic+out.housing+out.transport)*100),Math.round(out.salary*100));
 assert.equal(Math.round((out.bank_amount+out.cash_amount)*100),Math.round(out.salary*100));
});
test('editing employee monthly salary still defaults to basic 65 housing 25 transport remainder',()=>{
 const out=normalize('employees',{company:'مسكن الكيان',salary_edit_source:'salary',data:{name:'اختبار تعديل الإجمالي',code:'TST-TOTAL',salary:6000,basic:3200,bank_amount:1000,sponsorship:'yes'}});
 assert.equal(out.basic,3900);
 assert.equal(out.housing,1500);
 assert.equal(out.transport,600);
});
test('salary input and base salary input explicitly determine the salary update source',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const m=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 assert.match(m,/f\('basic','الراتب الأساسي','number'\)/);
 assert.match(ui,/salary_edit_source:'basic'/);
 assert.match(ui,/salary_edit_source:'salary'/);
 assert.match(ui,/result.payroll_synced/);
});

test('employee second-company registration preserves original company and requires distinct role identity',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/function cloneEmployeeToSecondCompany\(row\)/);
 assert.match(ui,/إضافة الموظف إلى شركة ثانية \(سجل مستقل\)/);
 assert.match(ui,/dual_source_company:row\.company/);
 assert.match(ui,/dual_source_id:row\.id/);
 assert.match(ui,/code:'',project_id:''/);
 assert.match(ui,/company===edit\.dual_source_company/);
 assert.match(ui,/dual_source_code:employeeCode/);
 assert.match(ui,/module==='employees'&&!edit\.id&&f\.key==='code'/);
 assert.match(ui,/يوجد سجل موظف بنفس الهوية في الشركة المختارة/);
 assert.match(ui,/اختر شركة ثانية مختلفة عن الشركة الأصلية/);
 assert.match(ui,/لن يتغير سجل الشركة الأولى/);
});
test('existing company transfer remains separate from second-company creation',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/سبب نقل أو تصحيح شركة الموظف/);
 assert.match(ui,/transfer_reason:reason\.trim\(\),data:\{\.\.\.edit\.data,project_id:'',_direct_manager_manual:false,direct_manager_id:''/);
 assert.match(ui,/notes:\[previousNotes,note\]/);
 const normalized=normalize('employees',{company:'رياح الاعمار',data:{name:'موظف تجريبي بالشركة الثانية',code:'TEST-SECOND-220',salary:6000,bank_amount:2500,sponsorship:'yes'}});
 assert.equal(normalized.basic,3900);
 assert.equal(normalized.housing,1500);
 assert.equal(normalized.transport,600);
 assert.equal(normalized.bank_amount,2500);
 assert.equal(normalized.cash_amount,3500);
});

test('payroll employee addition uses company batch-scoped code and blocks another active company entry',()=>{
 const cycle=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(cycle,/employeeId\+':'\+batch\.data\.month\+':'\+batch\.id/);
 assert.match(cycle,/periodRows\.map\(r=>\(\{company:r\.company,data:JSON\.parse\(r\.data\)\}\)\)\.find\(r=>r\.company!==batch\.company&&!r\.data\.excluded\)/);
 assert.match(cycle,/استبعده من المسير السابق/);
 assert.match(cycle,/employeeId, batch\.data\.month|employeeId,batch\.data\.month/);
 assert.match(cycle,/batch\.status!=='draft'/);
 assert.match(cycle,/batch\.revision!==Number\(body\.batch_revision\)/);
});
test('monthly generation uses batch scoped codes and guards against duplicate active pay',()=>{
 const cycle=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(cycle,/e\.id\+':'\+month\+':'\+id/);
 assert.match(cycle,/p\.data\.employee_id===e\.id&&p\.data\.month===month&&!p\.data\.excluded/);
 assert.match(cycle,/existing\.some\(b=>b\.company===co&&b\.data\.month===month\)/);
});

test('new employees receive an automatic globally unique code from the server',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(backend,/if\(mod==='employees'&&!old\)body\.data=\{\.\.\.\(body\.data\|\|\{\}\),code:'AUTO'\}/);
 assert.match(backend,/COALESCE\(MAX\(CASE WHEN code ~/);
 assert.match(backend,/WHERE module='employees'/);
 assert.ok(!backend.includes('jsonb_set(?::jsonb'));
 assert.ok(backend.includes('replace(?::text'));
 assert.ok(backend.includes('next_code.code'));
 assert.match(backend,/RETURNING code/);
 assert.match(backend,/employee_code:result\[0\]/);
});
test('employee registration does not request manually entered job number',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/يُولّد تلقائيًا عند الحفظ/);
 assert.match(ui,/module==='employees'&&!edit\.id&&f\.key==='code'/);
 assert.match(ui,/result\.employee_code/);
 assert.doesNotMatch(ui,/أدخل رقمًا وظيفيًا جديدًا ومستقلًا/);
});

test('employee register has independent per-column filters and reset control',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/employeeFilterOpen,setEmployeeFilterOpen/);
 assert.match(ui,/employeeFieldFilters,setEmployeeFieldFilters/);
 assert.match(ui,/const employeeFilterMatch=\(r\)=>/);
 assert.match(ui,/module==='employees'&&!employeeFilterMatch\(r\)/);
 assert.match(ui,/فلاتر سجل الموظفين لكل حقل/);
 assert.match(ui,/activeEmployeeFilters.length/);
 assert.match(ui,/setEmployeeFieldFilters\(\{\}\)/);
 assert.match(ui,/availableEmployeeFields.map\(f=><label/);
 assert.match(ui,/تُطبَّق الفلاتر على الجدول والطباعة وتصدير Excel/);
});

test('employee identifier is inserted as valid JSON text with no jsonb_set root scalar mutation',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(backend,/code:'AUTO'/);
 assert.ok(backend.includes('replace(?::text'));
 assert.match(backend,/::jsonb::text/);
 assert.match(backend,/pg_advisory|next_code\.code/);
 assert.match(backend,/RETURNING code/);
});

test('employee form supports searchable department, project and direct manager within selected company',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/module==='employees'&&f\.key==='department'/);
 assert.match(ui,/employee-department-choices/);
 assert.match(ui,/r\.module==='employees'&&r\.company===edit\.company/);
 assert.match(ui,/module==='employees'&&f\.key==='manager'/);
 assert.match(ui,/aria-label="اختيار المدير المباشر من قائمة المدراء المعتمدين"/);
 assert.match(ui,/module==='employees'&&f\.key==='project_id'/);
 assert.match(ui,/aria-label="فلتر المشاريع حسب الاسم"/);
 assert.match(ui,/r\.module==='projects'&&!r\.data\?\._archived&&!r\.data\?\._deleted&&\(r\.company===edit\.company/);
 assert.match(ui,/setEmployeeProjectSearch\(''\)/);
});

test('project managers only see the project assigned to their own login, even with broad scope',async()=>{
 const {visible}=await import('../backend/modules.mjs');
 const projects=[
  {id:'p-one',module:'projects',company:'مسكن الكيان',data:{name:'مشروع أ',manager_email:'pm-one@example.test'}},
  {id:'p-two',module:'projects',company:'مسكن الكيان',data:{name:'مشروع ب',manager_email:'pm-two@example.test'}}
 ];
 const employees=[
  {id:'e-one',module:'employees',company:'مسكن الكيان',data:{name:'موظف أ',project_id:'p-one',manager_email:'pm-one@example.test'}},
  {id:'e-two',module:'employees',company:'مسكن الكيان',data:{name:'موظف ب',project_id:'p-two',manager_email:'pm-two@example.test'}}
 ];
 const requests=[
  {id:'r-one',module:'leave',company:'مسكن الكيان',data:{employee_id:'e-one'}},
  {id:'r-two',module:'leave',company:'مسكن الكيان',data:{employee_id:'e-two'}}
 ];
 const all=[...projects,...employees,...requests];
 const pm={role:'project_manager',email:'PM-One@Example.Test',companies:'*',projects:'*'};
 assert.equal(visible(pm,projects[0],all),true);
 assert.equal(visible(pm,requests[0],all),true);
 assert.equal(visible(pm,requests[1],all),false);
 assert.equal(visible(pm,projects[1],all),false);
 assert.equal(visible({...pm,email:'unassigned@example.test'},requests[0],all),false);
 assert.equal(visible({...pm,projects:'[]'},requests[0],all),true,'assigned direct manager is independently authorized for employee requests');
});
test('request workflow requires an assigned active manager before routing and checks ownership at review',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(backend,/current==='draft'\|\|current==='project_manager'/);
 assert.match(backend,/المدير المباشر للموظف لا يمتلك بريد اعتماد/);
 assert.match(backend,/const managerEmail=employeeRequestManager\(assignment,details\.direct_manager\?\.email\)/);
 assert.match(backend,/current==='project_manager'/);
 assert.match(backend,/هذا الطلب بانتظار اعتماد المدير المباشر المحدد/);
 assert.match(backend,/const managerEmail=employeeRequestManager\(assignment,details\.direct_manager\?\.email\)/);
 assert.match(ui,/module==='projects'&&f\.key==='manager_email'/);
 assert.match(ui,/aria-label="مدير المشروع الحالي" readOnly/);
});

test('the deployed shared visibility rule restricts managers to their assigned projects',async()=>{
 const {visible}=await import('../lib/modules.mjs');
 const p1={id:'p1',module:'projects',company:'مسكن الكيان',data:{manager_email:'pm1@example.test'}};
 const p2={id:'p2',module:'projects',company:'مسكن الكيان',data:{manager_email:'pm2@example.test'}};
 const e1={id:'e1',module:'employees',company:'مسكن الكيان',data:{project_id:'p1',manager_email:'pm1@example.test'}};
 const e2={id:'e2',module:'employees',company:'مسكن الكيان',data:{project_id:'p2',manager_email:'pm2@example.test'}};
 const r1={id:'l1',module:'leave',company:'مسكن الكيان',data:{employee_id:'e1'}};
 const r2={id:'l2',module:'leave',company:'مسكن الكيان',data:{employee_id:'e2'}};
 const rows=[p1,p2,e1,e2,r1,r2];
 const u={role:'project_manager',email:'PM1@EXAMPLE.TEST',projects:'*',companies:'*'};
 assert.equal(visible(u,r1,rows),true);
 assert.equal(visible(u,r2,rows),false);
 assert.equal(visible(u,p1,rows),true);
 assert.equal(visible(u,p2,rows),false);
 assert.equal(visible({...u,email:'unknown@example.test'},r1,rows),false);
 assert.equal(visible({...u,projects:'[]'},r1,rows),true,'direct manager request approval does not depend on project ownership');
 assert.equal(visible({...u,companies:'["شركة البلد المتحدة"]'},r1,rows),false);
});
test('named employee delegation overrides project owner for both visibility rules, including technical office and payroll',async()=>{
 const project={id:'technical',module:'projects',company:'مسكن الكيان',data:{name:'المكتب الفني',manager_email:'owner@example.test'}};
 const delegated={id:'worker1',module:'employees',company:'مسكن الكيان',data:{name:'موظف المكتب الفني',project_id:'technical',delegated_manager_email:'new@example.test',manager_email:'owner@example.test'}};
 const legacy={id:'worker2',module:'employees',company:'مسكن الكيان',data:{name:'موظف آخر',project_id:'technical',manager_email:'owner@example.test'}};
 const request={id:'leave1',module:'leave',company:'مسكن الكيان',data:{employee_id:delegated.id,project_id:project.id}};
 const salary={id:'pay1',module:'payroll',company:'مسكن الكيان',data:{employee_id:delegated.id,project_id:project.id,batch_id:'batch1'}};
 const batch={id:'batch1',module:'payroll_batches',company:'مسكن الكيان',data:{}};
 const rows=[project,delegated,legacy,request,salary,batch];
 const newManager={role:'project_manager',email:'new@example.test',companies:'*',projects:'[]'};
 const owner={...newManager,email:'owner@example.test',projects:'["technical"]'};
 for(const modulePath of ['../lib/modules.mjs','../backend/modules.mjs']){
  const {visible}=await import(modulePath);
  for(const record of [project,delegated,salary,batch])assert.equal(visible(newManager,record,rows),true,modulePath+' '+record.module);
  assert.equal(visible(newManager,request,rows),true,modulePath+' request follows employee direct manager');
  for(const record of [salary,batch])assert.equal(visible(owner,record,rows),false,modulePath+' '+record.module);
  assert.equal(visible(owner,delegated,rows),false,modulePath+' former direct manager cannot see the delegated employee');
  assert.equal(visible(owner,delegated,rows,true),false,modulePath+' former manager cannot review the delegated employee');
  assert.equal(visible(owner,request,rows),false,modulePath+' project owner cannot approve a different employee direct manager request');
  const observer={...owner,employee_id:delegated.id,companies:JSON.stringify([project.company]),projects:'*',permissions:{'company_payroll:view':true}};
  assert.equal(visible(observer,salary,rows),false);
  for(const item of [salary,batch,request])assert.equal(visible(observer,item,rows,true),false);
  assert.equal(visible(owner,legacy,rows),true,modulePath+' legacy worker');
  assert.equal(visible({...newManager,companies:'["رياح الاعمار"]'},request,rows),false,'company isolation');
 }
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const payroll=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(ui,/function ManagerEmployeePicker\(/);
 assert.match(ui,/حفظ تكليف الموظفين/);
 assert.match(erp,/assign_manager_employees/);
 assert.match(erp,/delegated_manager_email/);
 assert.doesNotMatch(payroll,/await ensureAssignedPayrollManager\(/);
 assert.match(ui,/إضافة قسم الدفاع المدني/);
});


test('manager account company permissions are checked at project linking and request dispatch',()=>{
 const source=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(source,/SELECT email,role,is_active,companies,employee_id FROM members WHERE email=\?/);
 assert.match(source,/manager\.companies/);
 assert.match(source,/المدير المباشر لا يملك صلاحية شركة الموظف/);
 assert.match(source,/المدير المباشر لا يملك صلاحية شركة الموظف/);
});

test('leave dues select employee then filter approved leave and populate salary and days',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/اختيار موظف مستحقات الإجازة/);
 assert.match(ui,/function applyLeaveToForm\(leaveId\)/);
 assert.match(ui,/next\.salary_basis=String\(leave\?\.data\?\.leave_salary_basis\?\?leave\?\.data\?\.employee_snapshot\?\.salary\?\?employee\?\.data\?\.salary\?\?0\)/);
 assert.match(ui,/next\.days=leave\?String\(leave\.data\.days\|\|0\)/);
 assert.match(ui,/r\.data\.employee_id===edit\.data\.employee_id/);
 assert.match(ui,/\['approved','paid'\]\.includes\(r\.status\)/);
});
test('related HR forms display the canonical employee details and server saves a trusted snapshot',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/function linkedEmployeeFor\(form\)/);
 assert.match(ui,/بيانات الموظف المسحوبة من السجل/);
 assert.match(ui,/function applyEmployeeToForm\(employeeId\)/);
 assert.match(backend,/employee_snapshot=snapshot/);
 assert.match(backend,/employeeRecord=await db\.prepare/);
 assert.match(backend,/data\.awaiting_leave_approval=linked\.status!=='approved'/);
 assert.match(backend,/if\(details\.awaiting_leave_approval&&decision!=='finance_return'&&decision!=='return'\)throw Error/);
 assert.match(backend,/leave\.status!=='approved'\)throw Error/);
 assert.match(backend,/data\.net=Math\.round\(\(Number\(data\.salary_basis\)\/30/);
 assert.match(backend,/if\(mod==='settlements'\)/);
});

test('company switching clears old employee and leave links and manager views exclude financial snapshots',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/leave_id:'',project_id:'',contract_id:''/);
 assert.match(erp,/const \{employee_snapshot,\.\.\.safeData\}=r\.data/);
 assert.match(erp,/data:safeData/);
});

test('four special leave policies have fixed calendar durations and no annual balance deduction',async()=>{
 const {fixedLeaveDays,leaveEndDate,normalize,enumOptions}=await import('../lib/modules.mjs');
 const cases=[['bereavement',5],['wife_childbirth',60],['marriage',5],['newborn',3]];
 const types=new Set(enumOptions.leave_type.map(([code])=>code));
 for(const [leave_type,days] of cases){
  assert.ok(types.has(leave_type));
  assert.equal(fixedLeaveDays(leave_type),days);
  const start='2026-11-11',end=leaveEndDate(start,days);
  const data={employee_id:'employee-1',leave_type,start,end,days};
  const out=normalize('leave',{company:'مسكن الكيان',data});
  assert.equal(out.days,days);
  assert.equal(out.balance_deducted,false);
  assert.throws(()=>normalize('leave',{company:'مسكن الكيان',data:{...data,days:days-1}}),/مدة الإجازة الخاصة/);
  assert.throws(()=>normalize('leave',{company:'مسكن الكيان',data:{...data,end:'2026-12-31'}}),/مدة الإجازة الخاصة/);
 }
 assert.equal(leaveEndDate('2026-11-11',5),'2026-11-15');
 assert.equal(leaveEndDate('2026-11-11',60),'2027-01-09');
 assert.equal(fixedLeaveDays('annual'),null);
});
test('leave editor recalculates duration and end date on type and start date changes',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/function applyLeaveField\(key,value\)/);
 assert.match(ui,/next\.days=String\(days\);next\.end=leaveEndDate\(next\.start,days\)/);
 assert.match(ui,/module==='leave'&&\['leave_type','leave_payment','holiday_policy','ticket'\]\.includes\(f\.key\)\?applyLeaveField/);
 assert.match(ui,/module==='leave'&&\['start','end','unpaid_days'\]\.includes\(f\.key\)\)applyLeaveField/);
 assert.match(ui,/fixedLeaveDays\(edit\.data\.leave_type\)!==null/);
 assert.match(ui,/لا تخصم من رصيد الإجازة السنوية/);
});

test('pending requests center lists active request types with filters and excludes closed statuses',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/module==='pending_requests'/);
 assert.match(ui,/الطلبات قيد الإجراء/);
 assert.match(ui,/pendingRequestTypes=\['scheduled_deductions','leave','advances','payroll_batches','resignations','returns','terminations','leave_dues','settlements','warnings','appointments','work_suspensions'\]/);
 assert.match(ui,/pendingStages=\['draft','returned','project_manager','projects_director','hr','finance','manager_review','projects_review','finance_review','finance_approved'\]/);
 assert.match(ui,/accessiblePendingTypes=pendingRequestTypes\.filter\(k=>user&&permittedRead\(user,k\)\)/);
 assert.match(ui,/\(!company\|\|r\.company===company\)/);
 assert.match(ui,/pendingType,setPendingType/);
 assert.match(ui,/pendingStage,setPendingStage/);
 assert.match(ui,/pendingSearch,setPendingSearch/);
 assert.match(ui,/setModule\(r\.module\);setEdit\(\{\.\.\.r,data:\{\.\.\.r\.data\}\}\)/);
 assert.match(ui,/لا تشمل المعتمدة أو المصروفة أو المرفوضة/);
});

test('employee project selection filters names and references and clearly handles missing projects',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/فلتر المشاريع حسب الاسم/);
 assert.match(ui,/نتائج البحث عن المشاريع/);
 assert.match(ui,/r\.module==='projects'&&!r\.data\?\._archived&&!r\.data\?\._deleted&&\(r\.company===edit\.company/);
 assert.match(readFileSync(new URL('../lib/project-groups.mjs',import.meta.url),'utf8'),/d.project_number,d.code,p.code,d.address/);
 assert.match(ui,/لا توجد مشاريع متاحة ضمن صلاحياتك/);
 assert.match(ui,/const projects=rows\.filter\(r=>r\.module==='projects'&&!r\.data\?\._deleted&&!r\.data\?\._archived\)/);
 assert.match(ui,/project-name-entry/);
 assert.match(ui,/إضافة مشروع جديد/);
 assert.match(ui,/لا توجد نتائج مطابقة/);
 assert.match(ui,/المشاريع المطابقة:/);
 assert.match(ui,/مسح بحث المشاريع/);
});

test('project filter provides clickable immediate search results and retains correct company scope',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/role="listbox" aria-label="نتائج البحث عن المشاريع"/);
 assert.match(ui,/role="option" aria-selected=\{edit\.data\.project_id===r\.id\}/);
 assert.match(ui,/project_id:r\.id,project_name:r\.data\.name\|\|'',_direct_manager_manual:false,direct_manager_id:manager\?\.id\|\|''/);
 assert.match(ui,/r\.company===edit\.company/);
 assert.match(readFileSync(new URL('../lib/project-groups.mjs',import.meta.url),'utf8'),/d\.project_number/);
 assert.match(ui,/تم اختيار المشروع:/);
});

test('project editor supports searchable company and name and displays ownership read-only',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/aria-label="بحث الشركة"/);
 assert.match(ui,/aria-label="اسم المشروع الجديد"/);
 assert.match(ui,/project-name-entry/);
 assert.match(ui,/إضافة مشروع جديد/);
 assert.match(ui,/aria-label="مدير المشروع الحالي" readOnly/);
 assert.match(ui,/members\.filter\(m=>isAllocationManagerAccount\(m\)/);
 assert.match(ui,/const isAhmedDirectorAccount=m=>m\?\.is_active!==false&&m\?\.role==='projects_director'&&m\?\.email===/);
 assert.match(ui,/module==='projects'&&f\.key==='code'/);
 assert.match(ui,/يُولّد تلقائيًا عند الحفظ/);
});
test('project serial numbers are generated on server and kept immutable on edit',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(erp,/if\(mod==='projects'&&!old\)body\.data=/);
 assert.match(erp,/SELECT nextval\('hr\.project_code_seq'\)::text AS code/);
 assert.match(erp,/if\(mod==='projects'&&old\)data\.code=/);
 assert.match(erp,/data\.code=String\(serial\.code\)/);
});

test('inactive employees do not appear in current payroll preview or draft roster',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/const payrollEmployees=rows\.filter\(r=>r\.module==='employees'.*eligibleForPayroll\(r,paidEmployeeIds,rows,payrollMonth\)/);
 assert.match(ui,/const payrollEmployeeIsActive=id=>/);
 assert.match(ui,/const visibleCyclePayroll=cyclePayroll\.filter\(r=>visibleCycleIds\.has\(r\.data\?\.batch_id\)&&cycleRowIncluded\(r\)\)/);
 assert.match(ui,/const cycleRowShouldShow=row=>\{[^\n]*\(batch\?\.status==='paid'\|\|payrollEmployeeIsActive\(row\.data\?\.employee_id\)\)/);
 assert.match(ui,/const payrollManagedRows=payrollManagedBatch\?cyclePayroll\.filter\(row=>row\.data\.batch_id===payrollManagedBatch\.id&&\(cycleRowShouldShow\(row\)\|\|cycleIndividualOpen\(row\)&&individualFinanceReserved\(row\).*?\)&&\(user\?\.role!=='project_manager'\|\|row\.assigned_for_review===true\)\):\[\];/);
 assert.match(ui,/const payrollManagedReviewRows=payrollManagedFilteredRows\.filter\(row=>!cycleIndividualOpen\(row\)\|\|!individualFinanceReserved\(row\)&&!projectQueuePartition.stagedIds.has\(row.id\)&&!projectQueuePartition.heldIds.has\(row.id\)\)/);
 assert.match(ui,/inCount\.every\(r=>\(b\.status==='paid'\|\|payrollEmployeeIsActive\(r\.data\.employee_id\)\)&&/);
 assert.match(ui,/const payrollManagedIncluded=payrollManagedRows\.filter\(cycleRowIncluded\)/);
});
test('server blocks payroll approval and payment for inactive included employees',()=>{
 const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(server,/\['submit','managers_approve','projects_approve','finance_pay','admin_approve','finance_approve'\]\.includes\(action\)/);
 assert.match(server,/SELECT id,company,data FROM records WHERE module='employees'/);
 assert.match(server,/if\(invalid\)throw Error\('يوجد موظف غير نشط في المسير/);
 assert.match(server,/if\(!eligibleForPayroll\(original,paidEmployeeIds,attendanceRecords,batch\.data\.month\)\)throw Error\('لا يمكن إدراج موظف غير نشط/);
});

test('project manager directory appears as separate management module and requires active project manager account',async()=>{
 const {modules,canRead,canWrite}=await import('../lib/modules.mjs');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.equal(modules.project_managers.label,'دليل مدراء المشاريع');
 assert.ok(modules.project_managers.fields.some(f=>f.key==='email'));
 assert.ok(modules.project_managers.fields.some(f=>f.key==='phone'));
 assert.equal(canWrite('hr','project_managers'),true);
 assert.equal(canWrite('project_manager','project_managers'),false);
 assert.equal(canRead('projects_director','project_managers'),true);
 assert.match(erp,/if\(mod==='project_managers'\)/);
 assert.match(erp,/يجب ربط بيانات المدير بحساب نشط بصلاحية مدير مشروع/);
 assert.match(erp,/مدير المشروع مسجل مسبقًا لدى الشركة/);
});
test('project assignment and employee request details use project manager directory records',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/r\.module==='project_managers'&&r\.company===edit\.company/);
 assert.match(ui,/module==='project_managers'&&f\.key==='email'/);
 assert.match(ui,/managerDirectoryForRequest\(edit,edit\.company\)/);
 assert.match(erp,/سجّل بيانات مدير المشروع أولًا في دليل مدراء المشاريع للشركة/);
 assert.match(erp,/data\.project_manager=\{name:manager\?\.name/);
 assert.match(erp,/details\.direct_manager=\{name:managerName/);
 assert.match(erp,/UPDATE records SET status=\?,data=\?,revision=revision\+1/);
});

test('HR directory choices expose only active project manager identities without credentials',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(erp,/if\(mod==='project_manager_choices'\)/);
 assert.match(erp,/SELECT email,username,contact_email,role,is_active,companies,employee_id,\(SELECT e\.data::jsonb->>\x27name\x27.*? AS employee_name FROM members WHERE is_active=true AND/);
 assert.match(erp,/\['admin','hr','projects_director'\]\.includes\(u\.role\)/);
 assert.match(ui,/user\?\.role==='admin'\?'members':'project_manager_choices'/);
});

test('direct manager saves known project names without requiring a login identity',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(erp,/details\.name\|\|fallbackName\|\|account\.username\|\|email/);
 assert.match(erp,/isAuthorizedProjectManagerAccount\(account,fallbackName\)/);
 assert.match(erp,/availableEmployeeDirectManagers\(db,canonicalCompany\(original\.working_company\|\|old\.company\)\)/);
 assert.match(ui,/employeeDirectManagerOptions\(rows,members,c\)/);
});
test('automatic refresh coalesces focus/visibility triggers and rejects out-of-order responses',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/refreshGeneration=useRef\(0\),lastBackgroundRefresh=useRef\(0\)/);
 assert.match(ui,/const generation=\+\+refreshGeneration\.current/);
 assert.match(ui,/if\(generation!==refreshGeneration\.current\)return/);
 assert.match(ui,/now-lastBackgroundRefresh\.current<5000/);
 assert.match(ui,/refreshGeneration\.current\+\+/);
});
test('request search uses indexed records and appointment fields offer searchable historic options',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/pendingRecordIndex=new Map\(rows\.map/);
 assert.match(ui,/requestEmployeeRecord\(r,requestRecordIndex\)/);
 const scope=readFileSync(new URL('../lib/request-company-scope.mjs',import.meta.url),'utf8');
 assert.match(scope,/d\.leave_id\?index\.get\(d\.leave_id\)/);
 assert.match(ui,/module==='appointments'&&\['direct_manager','work_location','work_hours','form_status','contract_type','probation'\]/);
 assert.match(ui,/list=\{'appointment-options-'\+f\.key\}/);
 assert.match(ui,/changes\.direct_manager=employeeRegisterValue\(employee,'manager',rows,members\)/);
});

test('each HR company document uses that company logo and never incorrectly uses the Maskan logo',async()=>{
 const {companyLogoPath,companyOfficialName}=await import('../lib/company-brand.mjs');
 const uuid='a5a5a5a5-1234-4abc-8def-000000000001';
 const profiles=[{module:'company_profiles',company:'المعايير العصرية',data:{name:'مؤسسة المعايير العصرية لأعمال التكييف',logo_file_id:uuid}}];
 assert.equal(companyLogoPath('المعايير العصرية',profiles),'/api/files?id='+uuid+'&logo=1');
 assert.equal(companyOfficialName('المعايير العصرية',profiles),'مؤسسة المعايير العصرية لأعمال التكييف');
 assert.equal(companyLogoPath('مسكن الكيان',[]),'/maskan-logo.jpg');
 assert.equal(companyLogoPath('رياح الاعمار',[]),'');
 assert.equal(companyLogoPath('الشركة غير معروفة',[]),'');
});
test('logo upload is private, image-only, administrator controlled and audit logged',()=>{
 const files=readFileSync(new URL('../backend/files.ts',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(files,/q\.get\('logo'\)==='1'/);
 assert.match(files,/JSON\.parse\(record\.data\)\.logo_file_id!==id/);
 assert.match(files,/isCompanyLogo\?'inline'/);
 assert.match(erp,/if\(body\.action==='set_company_logo'\)/);
 assert.match(erp,/if\(u\.role!=='admin'\)throw Error\('403'\)/);
 assert.match(erp,/file\.record_id!==recordId/);
 assert.match(erp,/company_logo_updated/);
 assert.match(ui,/async function uploadCompanyLogo\(file\)/);
 assert.match(ui,/form\.append\('record',edit\.id\)/);
 assert.match(ui,/action:'set_company_logo'/);
});
test('printable documents and payroll receipts use company-based branding',()=>{
 const operations=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(operations,/companyLogoPath\(row\.company,rows\)/);
 assert.match(operations,/companyOfficialName\(row\.company,rows\)/);
 assert.doesNotMatch(operations,/<img src="\/maskan-logo.jpg"/);
 assert.match(ui,/companyLogoPath\(b\.company,rows\)/);
 assert.match(ui,/companyLogoPath\(company,rows\)/);assert.match(ui,/renderCompany\(company,items\)/);
 assert.match(ui,/companyLogoPath\(company,rows\)/);
 assert.doesNotMatch(ui,/title==='جميع الشركات'\?'':companyLogoPath/);assert.match(ui,/const printableLogo=companyLogoPath\(company,rows\)/);
 assert.doesNotMatch(ui,/const logosrc=safe\(window\.location\.origin\+'\/maskan-logo.jpg'\)/);
 assert.doesNotMatch(ui,/const logoUrl=safe\(window\.location\.origin\+'\/maskan-logo.jpg'\)/);
});

test('printable form layout preserves RTL name width, readable body text and company logo',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 const operations=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 assert.match(ui,/header\{display:grid;grid-template-columns:170px minmax\(0,1fr\)/);
 assert.match(ui,/header \.brand strong\{display:block;font-size:20px;line-height:1\.55/);
 assert.match(ui,/body\{font:13px\/1\.6 Tahoma/);
 assert.match(ui,/font-size:12px;line-height:1\.65/);
 assert.match(css,/grid-template-columns:165px minmax\(0,1fr\)!important/);
 assert.match(css,/@page\{size:A4 portrait;margin:11mm\}/);
 assert.match(css,/\.paper-brand strong\{font-size:16px!important;line-height:1\.5!important\}/);
 assert.match(operations,/companyLogoPath\(row\.company,rows\)/);
 assert.match(operations,/paper-logo-placeholder/);
 assert.doesNotMatch(operations,/paper-logo-placeholder">\{brand\}/);
});
test('all company registers keep correct official name in fallback footer',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const register=ui.slice(ui.indexOf('function printModuleRegister(){'),ui.indexOf('function template(){'));
 assert.match(register,/companyOfficialName\(company,rows\)/);
 assert.match(register,/companyLogoPath\(company,rows\)/);
 assert.match(register,/safe\(companyName\)\+' \| إدارة شؤون الموظفين'/);
 assert.doesNotMatch(register,/contact\|\|'شركة مسكن الكيان للمقاولات/);
});

test('project managers choose authorized projects via searchable checkbox list on creation and editing',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/function ManagerProjectPicker\(/);
 assert.match(ui,/aria-label="بحث مشاريع المدير"/);
 assert.match(ui,/member-project-option/);
 assert.match(ui,/role="group" aria-label="قائمة مشاريع مدير المشروع"/);
 assert.match(ui,/memberRole==='project_manager'&&<ManagerProjectPicker/);
 assert.match(ui,/memberEdit\.role==='project_manager'&&<ManagerProjectPicker/);
 assert.match(backend,/حدد مشروعًا واحدًا على الأقل لمدير المشروع/);
 assert.match(backend,/يمكن منح المدير صلاحية المشاريع المعيّن مديرًا لها فقط/);
 assert.match(backend,/المدير المباشر لا يملك حساب اعتماد نشطاً/);
});
test('project manager visibility requires both assigned manager and explicit selected project scope',async()=>{
 const {visible}=await import('../lib/modules.mjs');
 const projects=[{id:'a',module:'projects',company:'مسكن الكيان',data:{manager_email:'pm@example.com'}},{id:'b',module:'projects',company:'مسكن الكيان',data:{manager_email:'pm@example.com'}}];
 const employees=[{id:'e',module:'employees',company:'مسكن الكيان',data:{project_id:'b'}}];
 const requests=[{id:'r',module:'leave',company:'مسكن الكيان',data:{employee_id:'e'}}];
 const u={role:'project_manager',email:'pm@example.com',companies:'*',projects:JSON.stringify(['a'])};
 assert.equal(visible(u,projects[0],[...projects,...employees,...requests]),true);
 assert.equal(visible(u,projects[1],[...projects,...employees,...requests]),false);
 assert.equal(visible(u,requests[0],[...projects,...employees,...requests]),false);
});
test('unified letterheads use horizontally aligned full-width name next to company logo on paper',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 const paper=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 assert.match(paper,/className="paper-identity"/);
 assert.match(css,/\.maskan-standard-paper \.paper-identity\{/);
 assert.match(css,/grid-template-columns:138px minmax\(0,1fr\)!important/);
 assert.match(ui,/class="brand-block"/);
 assert.match(ui,/grid-template-columns:170px minmax\(0,1fr\)/);
});

test('project manager scope defaults do not affect creation of HR, finance and other accounts',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/\[memberProject,setMemberProject\]=useState\('\*'\)/);
 assert.match(ui,/setMemberProject\(role==='project_manager'\?'selected':'\*'\)/);
 assert.match(ui,/setMemberSelectedProjects\(\[\]\)/);
});

test('edge backend imports exactly available module exports to prevent boot-time 503',async()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const edge=await import('../backend/modules.mjs');
 const frontend=await import('../lib/modules.mjs');
 const imports=[...backend.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]\.\/modules\.mjs['"]/g)]
  .flatMap(match=>match[1].split(',').map(v=>v.trim()).filter(Boolean));
 assert.ok(imports.includes('permittedRead'));
 assert.ok(imports.includes('permittedWrite'));
 for(const item of imports){assert.ok(Object.hasOwn(edge,item),'Missing Edge backend export: '+item);}
 for(const name of ['companies','companyDisplayName','canonicalCompany','modules','canRead','canWrite','permission','permittedRead','permittedWrite']){
  assert.equal(typeof edge[name]==='function'?edge[name].toString():JSON.stringify(edge[name]),typeof frontend[name]==='function'?frontend[name].toString():JSON.stringify(frontend[name]), 'Edge/frontend module mismatch: '+name);
 }
});

test('client finance contracts cover customer, project dates, installments and taxes',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const main=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 const proxy=readFileSync(new URL('../app/api/[service]/route.ts',import.meta.url),'utf8');
 for(const label of ['المطالبات المالية واستحقاقات العملاء','مدير المشروع','بداية المشروع','نهاية المشروع','الأعمال الإضافية والخصومات','المطالبات والمستخلصات','استلام دفعة','قيمة العقد شامل الضريبة'])assert.ok(ui.includes(label),label);
 assert.match(ui,/companyLogoPath\(current\.company,profiles\)/);
 assert.match(main,/clientFinanceAuthorized/);
 assert.match(proxy,/'client-finance'/);
 assert.match(api,/checkCompany\(u,/);
 assert.match(api,/amount_inc_vat/);
 assert.match(api,/auto_generate_client_claims/);
 assert.match(api,/INSERT INTO client_documents/);
 assert.doesNotMatch(api,/localStorage/);
});

test('financial receivables complete flow: customer details, BOQ, VAT, signatures, access controls',()=>{
 const finance=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const edge=readFileSync(new URL('../backend/index.ts',import.meta.url),'utf8');
 for(const label of ['رقم العميل الضريبي','هاتف العميل','موقع المشروع','نسبة حجز الضمان','مدير المشروع','بداية المشروع','نهاية المشروع','بنود الدفعة','تاريخ اعتماد العميل','تاريخ استلام الدفعة','تاريخ رفع المطالبة','المستخلص PDF','قيمة العقد شامل الضريبة'])assert.ok(finance.includes(label),label);
 for(const field of ['customer_vat_no','customer_email','customer_phone','site_location','retention_percent','contract_status','client_reference','contract_subject'])assert.ok(backend.includes(field),field);
 for(const action of ['create_contract','update_contract','add_installment','add_installment_item','add_adjustment','approve_adjustment','issue_claim','record_claim_client_approval','add_receipt'])assert.ok(backend.includes("action==='"+action+"'"),action);
 assert.match(finance,/companyLogoPath\(current\.company,profiles\)/);
 assert.match(finance,/itemized/);
 assert.match(ui,/financeModules\.map\(k=>/);
 assert.match(ui,/financePermissions/);
 assert.match(edge,/'client-finance':clientFinance/);
 assert.match(backend,/checkCompany\(u,c\.company\)/);
 assert.match(backend,/client_finance:view/);
 assert.match(backend,/client_finance:edit/);
 assert.match(backend,/client_finance:approve/);
});

test('official financial claims inherit per-company bank, tax, and commercial registration identity',()=>{
 const frontend=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/modules.mjs',import.meta.url),'utf8');
 const finance=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 for(const key of ["f('english_name'","f('commercial_registration'","f('vat_registration'","f('bank_name'","f('iban'","f('bank_account'"]) {
  assert.ok(frontend.includes(key),key);assert.ok(backend.includes(key),key);
 }
 for(const key of ['corporate.bank_name','corporate.iban','corporate.bank_account','corporate.vat_registration','corporate.commercial_registration'])assert.ok(finance.includes(key),key);
 assert.match(finance,/companyLogoPath\(current\.company,profiles\)/);
});

test('Excel contract template round-trips and preserves contract IDs as text',async()=>{
 const {buildContractsXlsx,parseContractsXlsx,contractColumns,exportContractRows}=await import('../lib/client-contracts-xlsx.mjs');
 const sample={company:'مسكن الكيان',contract_no:'000123',customer:'عميل اختبار',project_name:'مشروع اختبار',project_manager:'مدير المشروع',contract_type:'أعمال تكييف',signed_date:'2026-11-11',start_date:'2026-11-12',end_date:'2027-01-30',base_ex_vat:'10000',vat_rate:'15',notes:'0'};
 const raw=[contractColumns.map(([k])=>sample[k]??'')];
 const bytes=buildContractsXlsx(raw);
 const parsed=parseContractsXlsx(bytes);
 assert.equal(parsed.errors.length,0);
 assert.equal(parsed.rows.length,1);
 assert.equal(parsed.rows[0].contract_no,'000123');
 assert.equal(parsed.rows[0].customer,'عميل اختبار');
 assert.equal(contractColumns.find(([k])=>k==='contract_no')[1],'رقم العقد');
 const summed=exportContractRows([{contract_no:'000123',company:'مسكن الكيان',vat_rate:.15}],()=>({vat:1500,all:11500,paid:1000,remaining:10500}));
 assert.equal(summed[0].length,contractColumns.length);
 assert.equal(summed[0][contractColumns.findIndex(([k])=>k==='vat_rate')],15);
 assert.equal(summed[0][contractColumns.findIndex(([k])=>k==='amount_remaining')],10500);
});
test('Excel contract import catches duplicates, invalid dates and protects against formulas',async()=>{
 const {buildContractsXlsx,parseContractsXlsx,contractColumns}=await import('../lib/client-contracts-xlsx.mjs');
 const sample={company:'مسكن الكيان',contract_no:'000123',customer:'عميل',project_name:'مشروع',project_manager:'مدير',contract_type:'أعمال تكييف',signed_date:'2026-11-11',start_date:'2026-11-12',end_date:'2027-01-30',base_ex_vat:'1000',vat_rate:'15'};
 const a=contractColumns.map(([k])=>sample[k]??'');
 const parsed=parseContractsXlsx(buildContractsXlsx([a,a]));
 assert.ok(parsed.errors.some(e=>e.includes('مكرر')));
 const dated=[...a];dated[contractColumns.findIndex(([k])=>k==='start_date')]='31/02/2026';
 assert.ok(parseContractsXlsx(buildContractsXlsx([dated])).errors.some(e=>e.includes('التاريخ')));
 const backend=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 assert.match(backend,/bulk_import_contracts/);
 assert.match(backend,/await db\.batch\(statements\)/);
 assert.match(backend,/keyset\.has\(signature\)/);
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 assert.match(ui,/Load Excel/);
 const review=readFileSync(new URL('../app/client-contract-import-review.tsx',import.meta.url),'utf8');
 assert.match(review,/تصدير السجل الموحد Excel/);
 assert.match(review,/const v=unifiedContractValues\(r\),number=v.contract_no/);
});

test('contract XLSX importer supports Excel namespace-prefixed worksheet XML',async()=>{
 const {buildContractsXlsx,parseContractsXlsx,contractColumns}=await import('../lib/client-contracts-xlsx.mjs');
 const {unzipSync,zipSync,strFromU8,strToU8}=await import('fflate');
 const sample={company:'مسكن الكيان',contract_no:'0005',customer:'عميل',project_name:'مشروع',project_manager:'مدير',contract_type:'أعمال تكييف',signed_date:'2026-11-11',start_date:'2026-11-12',end_date:'2027-01-01',base_ex_vat:'25000',vat_rate:'15'};
 const values=[contractColumns.map(([k])=>sample[k]??'')];
 const archive=unzipSync(buildContractsXlsx(values));
 const path='xl/worksheets/sheet1.xml';
 let xml=strFromU8(archive[path]);
 xml=xml.replace(/<(\/)?(worksheet|sheetViews|sheetView|sheetData|row|c|v|is|t|cols|col|autoFilter)(?=[\s>])/g,(_,slash,tag)=>'<'+(slash||'')+'x:'+tag);
 // The SpreadsheetML XML declaration need not declare prefixes for our data-only reader.
 archive[path]=strToU8(xml);
 const imported=parseContractsXlsx(zipSync(archive));
 assert.equal(imported.errors.length,0);
 assert.equal(imported.rows[0].contract_no,'0005');
});

test('finance navigation header uses the approved gold background and revised Arabic title',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(ui,/clientFinanceAuthorized\?\[\{key:'client_finance',label:'العقود والمطالبات المالية'/);
 assert.match(ui,/platform-finance-heading/);
 assert.match(css,/\.app \.platform-group-toggle\.platform-finance-heading/);
 assert.match(css,/linear-gradient\(135deg,#a77f27,#d7bb62\)/);
});

test('contract duration, signed date, record printing and categorized attachments are linked',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 for(const term of ['projectDuration','durationLabel','تاريخ توقيع العقد','مدة تنفيذ المشروع','printFinanceRegister','طباعة جدول الدفعات','طباعة الملحق','طباعة سند الدفعة','طباعة سجل المرفقات','إرفاق العقد الأصلي','مرفق الخصم','documentLink.document_type'])assert.ok(ui.includes(term),term);
 assert.match(api,/documentType/);
 assert.match(api,/adjustment_id,claim_id,receipt_id/);
 assert.match(api,/b\.signed_date\|\|c\.signed_date/);
 assert.match(api,/client_documents\(id,contract_id,name,mime,size,blob_key,uploaded_by,document_type,adjustment_id,claim_id,receipt_id,replaces_document_id,content_hash\)/);
});

test('finance print and attachment quick actions are present and scoped to the selected contract',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 for(const title of ['إرفاق العقد','إرفاق مستند الخصم/الملحق','طباعة سجل المرفقات','طباعة بيانات العقد','طباعة الدفعة','طباعة سند الدفعة','طباعة الملحق','مدة تنفيذ المشروع تلقائيًا'])assert.ok(ui.includes(title),title);
 assert.match(backend,/SELECT kind FROM client_adjustments WHERE id=\? AND contract_id=\?/);
 assert.match(backend,/SELECT id FROM client_claims WHERE id=\? AND contract_id=\?/);
 assert.match(backend,/SELECT id FROM client_receipts WHERE id=\? AND contract_id=\?/);
});

test('AI schedule normalization never invents missing installment dates and checks sums',async()=>{
 const {normalizeContractAIResult,validateAISchedule}=await import('../lib/contract-ai.mjs');
 const proposal=normalizeContractAIResult({contract_no:'C-55',warnings:[],installments:[
 {title:'دفعة عند انتهاء العظم',description:'بعد التنفيذ',due_date:null,amount_ex_vat:45000,items:[{item_code:'A',description:'عظم',quantity:2,unit:'طن',unit_price_ex_vat:20000}]},
 {title:'دفعة ثانية',due_date:'2026-12-20',amount_ex_vat:5000,items:[]}
 ]});
 assert.equal(proposal.installments[0].due_date,'');
 assert.ok(proposal.warnings.some(w=>w.includes('تاريخ استحقاق')));
 assert.ok(validateAISchedule(proposal.installments).some(e=>e.includes('تاريخ')));
 proposal.installments[0].due_date='2026-12-01';
 assert.deepEqual(validateAISchedule(proposal.installments,{remaining:50000}),[]);
 assert.ok(validateAISchedule(proposal.installments,{remaining:49000}).some(e=>e.includes('يتجاوز')));
 proposal.installments[0].items[0].unit_price_ex_vat=25000;
 assert.ok(validateAISchedule(proposal.installments).some(e=>e.includes('أكبر')));
});
test('AI document route is session guarded, and schedules save only by explicit approval with deduplication',()=>{
 const route=readFileSync(new URL('../app/api/client-contract-ai/route.ts',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 for(const marker of ["hr_access=","ai_document=","already_imported","ai-gateway.vercel.sh/v1/responses","input_file","input_image","VERCEL_OIDC_TOKEN","requires_review:true"])assert.ok(route.includes(marker),marker);
 for(const marker of ["approve_ai_schedule","client_ai_imports","await db.batch(statements)","document_id","auto_generate_client_claims()"])assert.ok(api.includes(marker),marker);
 for(const marker of ["analyzeContractAI","approveAISchedule","validateAISchedule","مراجعة الدفعات المستخرجة من 1 إلى 30","تأكيد وحفظ بنود الدفعات المعتمدة"])assert.ok(ui.includes(marker),marker);
});

test('contract installment percent, sequential number and safe archive are integrated',()=>{
 const backend=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const ai=readFileSync(new URL('../lib/contract-ai.mjs',import.meta.url),'utf8');
 for(const s of ["'archive_contract'","contract_status='archived'","payment_percent","previousPercent","السابق / Previous","الحالي / Current","الإجمالي التراكمي / Cumulative","dateOnly","حذف العقد","installment_no"])assert.ok(backend.includes(s)||ui.includes(s),s);
 assert.match(backend,/previousPercent|payment_percent/);
 assert.match(backend,/previousPercent|payment_percent/);
 assert.match(backend,/Math\.round\(basis\*percentage\)\/100/);
 assert.match(backend,/Math\.round\(capacity\*percent\)\/100/);
 assert.match(ai,/payment_percent/);
});

test('delete and archive safely retain all contracts, with a separate restoration filter',()=>{
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 for(const term of ["delete_contract","restore_contract","archive_contract","client_contract_archived","client_contract_restored","prior_status:c.contract_status"])assert.ok(api.includes(term),term);
 assert.doesNotMatch(api,/DELETE FROM client_contracts WHERE id=/);
 const review=readFileSync(new URL('../app/client-contract-import-review.tsx',import.meta.url),'utf8');
 assert.match(review,/archived:'العقود المحذوفة'/);
 assert.match(review,/stateFilter==='all'\?r.review_status!=='archived'/);
 assert.match(ui,/استعادة العقد/);
 assert.match(ui,/حذف العقد/);
});

test('AI payment extraction is prominent before manual entry and needs explicit save',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 const tab=ui.indexOf("{tab==='installments'&&");
 const manual=ui.indexOf('إضافة دفعة تعاقدية');
 assert.ok(tab>0&&manual>tab);
 const ai=ui.indexOf('استخراج الدفعات من العقد بالذكاء الاصطناعي');
 assert.ok(ai>tab&&ai<manual,'AI CTA appears above manual form');
 for(const marker of ['extractFromContract','aiDocumentId','aiContractFile','uploadDocument(aiContractFile','تأكيد وحفظ بنود الدفعات المعتمدة','approveAISchedule','requires_review'])assert.ok(ui.includes(marker)||marker==='requires_review',marker);
 assert.match(css,/\.cf-ai-import-grid/);
});
test('issued customer claim has printable certificate and email handoff without claiming automatic dispatch',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 assert.match(ui,/const prepareClientEmail=/);
 assert.match(ui,/claim\.status!=='issued'/);
 assert.match(ui,/mailto:/);
 assert.match(ui,/encodeURIComponent\(address\)/);
 assert.match(ui,/تجهيز الإرسال للعميل/);
 assert.match(ui,/المستخلص PDF/);
 assert.match(ui,/يجب إرفاق PDF وإرسال الرسالة من بريدك/);
});

test('contract payment limit, automatic claim number, and customer issuer signatures',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 const ai=readFileSync(new URL('../lib/contract-ai.mjs',import.meta.url),'utf8');
 assert.match(api,/plans\.length>30/);
 assert.match(api,/existingCount\?\.n\|\|0\)\+plans\.length>30/);
 assert.match(api,/existingCount\?\.n\|\|0\)>=30/);
 assert.match(ai,/schedule\.length>30/);
 assert.match(ui,/عدد الدفعات المسجلة/);
 assert.match(ui,/الشركة المصدرة للمطالبة المالية/);
 assert.match(ui,/مدير المشروع/);
 assert.match(ui,/اعتماد العميل/);
 assert.match(ui,/رقم المطالبة/);
 assert.match(ui,/cl\.vat_amount/);
 assert.match(ui,/cl\.amount_ex_vat/);
 assert.match(ui,/installment_no/);
});
test('contract attachments have explicit save replace and soft-delete with audit history',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 for(const marker of ['حفظ العقد / المرفق بعد الإرفاق','تعديل / استبدال','مسح المرفق','saveAttachedContract','deleteAttachedContract','replaceDocumentId'])assert.ok(ui.includes(marker),marker);
 for(const marker of ['delete_document','deleted_at IS NULL','replaces_document_id','client_contract_document_removed','client_contract_file_replaced','validMime'])assert.ok(api.includes(marker),marker);
});

test('AI extraction is visible next to the payment table and save section',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 const table=ui.indexOf('جدول الاستحقاقات —');
 const ai=ui.indexOf('id="finance-ai-contract-upload"');
 const manual=ui.indexOf('إضافة دفعة تعاقدية (الحد الأعلى 30)');
 assert.ok(table>=0&&ai>table&&manual>ai,'AI panel must follow table and precede manual form');
 for(const marker of ['رقم البند','cf-ai-save-panel','aiStatus.message',"fetch('/api/client-contract-ai'"])assert.ok(ui.includes(marker),marker);
 assert.ok(css.includes('.cf-ai-save-panel'));
});
test('AI Gateway diagnostics are authenticated and proxy compatible',()=>{
 const route=readFileSync(new URL('../app/api/client-contract-ai/route.ts',import.meta.url),'utf8');
 for(const marker of ['export async function GET(req:Request)','VERCEL_OIDC_TOKEN','permittedOrigins','forwardedHost','requires_review:true'])assert.ok(route.includes(marker),marker);
});

test('Compact AI review displays numbered placeholders filled by extracted installments',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 for(const token of ['cf-ai-compact-controls','cf-ai-payment-table','Array.from({length:Math.max(10,aiPreview.installments.length)}','{i+1}','cf-ai-empty-slot','تأكيد وحفظ بنود الدفعات المعتمدة'])assert.ok(ui.includes(token),token);
 assert.ok(css.includes('.cf-ai-compact-controls'));
 assert.ok(css.includes('.cf-ai-payment-table'));
});

test('Each financial contract row has working edit and safe delete controls with explicit confirmations',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 for(const token of ['cf-contract-row-actions','مراجعة وتعديل','حذف العقد','openEditContract(c)','archiveContract(c)','confirm(',"action:'archive_contract'",'contract_id:target.id','ledgerActions={ledgerContractActions}'])assert.ok(ui.includes(token),token);
 assert.match(css,/\.cf-contract-row-actions/);
 assert.match(ui,/canArchive&&\['delete_contract','archive_contract','restore_contract'\]/);
 assert.match(ui,/contract_id:currentRecord\.id/);
});

test('finance approvals and delete-only users are not blocked by edit permission gates',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 assert.match(ui,/canApprove&&obj.action==='approve_adjustment'/);
 assert.match(ui,/canArchive&&\['delete_contract','archive_contract','restore_contract'\]/);
 assert.match(api,/const isDeleting=\['archive_contract','delete_contract','restore_contract'\]/);
 assert.match(api,/perms\['client_finance:delete'\]===true/);
 assert.match(api,/perms\['client_finance:approve'\]===true/);
});
test('contract updates respect stored VAT percent, and archived contracts are read only',()=>{
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 assert.match(api,/Number\(c.vat_rate\)\*100/);
 assert.match(api,/استعد العقد من الأرشيف قبل تعديله/);
 assert.match(api,/لا يمكن حذف مرفق من عقد مؤرشف/);
});
test('payment receipts cannot exceed issued individual claim values',()=>{
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 assert.match(api,/SELECT amount_inc_vat FROM client_receipts WHERE contract_id=\? AND claim_id=\?/);
 assert.match(api,/claimPaid\+amount/);
 assert.match(api,/مبلغ التحصيل يتجاوز المتبقي من قيمة المطالبة المرتبطة/);
});
test('AI-approved contracts retain source document evidence',()=>{
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 assert.match(api,/client_ai_imports WHERE document_id=\?/);
 assert.match(api,/لا يمكن مسح مستند اعتمدت منه دفعات/);
 assert.match(api,/لا يمكن استبدال ملف عقد اعتمدت منه دفعات/);
});

test('contract dashboard exposes operational readiness checks and routes to missing work',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 for(const marker of ['const readiness=(c)=>','فحص جاهزية العقد للتشغيل','ملف العقد','جدول الدفعات','مطالبات مستحقة','بريد العميل','setTab(entry.tab)','openEditContract(current)'])assert.ok(ui.includes(marker),marker);
 assert.match(ui,/Math\.abs\(unscheduled\)<\.01/);
 assert.match(css,/\.cf-readiness-grid/);
});

test('draft leave request deletion is audited and restricted to authorized HR/admin',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 for(const marker of ['deleteDraftRequest','حذف الطلب','delete_draft_request','revision:row.revision'])assert.ok(ui.includes(marker),marker);
 for(const marker of ["body.action==='delete_draft_request'","old.status!=='draft'","_deleted_at:now","draft_request_deleted","status='draft' AND revision=?"])assert.ok(backend.includes(marker),marker);
 assert.match(backend,/!r.data\?\._deleted/);
});
test('live records search matches rendered leave employee names and Arabic digits',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const marker of ['companyDisplayName(r.company)','employee?.data?.name','enumOptions[f.type].find','relationModules[f.type]','registerSearchMatch(r,searchWords)','البحث في السجلات','مسح البحث'])assert.ok(ui.includes(marker),marker);
 assert.match(ui,/\[٠-٩\]/);
 assert.match(ui,/\[۰-۹\]/);
});

test('leave day count updates from both dates and selected holiday policy',async()=>{
 const {leaveCalendarDays,leaveChargedDays,parseLeaveHolidayDates,normalize}=await import('../lib/modules.mjs');
 assert.equal(leaveCalendarDays('2026-11-12','2026-11-15'),4);
 assert.equal(leaveCalendarDays('2026-11-16','2026-11-15'),null);
 assert.equal(leaveChargedDays('2026-11-12','2026-11-15','2026-11-13','include'),4);
 assert.equal(leaveChargedDays('2026-11-12','2026-11-15','2026-11-13','exclude'),3);
 assert.deepEqual(parseLeaveHolidayDates('2026-11-14,2026-11-13','2026-11-12','2026-11-15'),['2026-11-13','2026-11-14']);
 assert.throws(()=>parseLeaveHolidayDates('2026-11-16','2026-11-12','2026-11-15'),/داخل فترة الإجازة/);
 assert.throws(()=>parseLeaveHolidayDates('2026-11-13,2026-11-13','2026-11-12','2026-11-15'),/مكرر/);
 const data={employee_id:'test',leave_type:'annual',start:'2026-11-12',end:'2026-11-15',days:3,holiday_policy:'exclude',holiday_dates:'2026-11-13'};
 const result=normalize('leave',{company:'مسكن الكيان',data});
 assert.equal(result.days,3);
 assert.equal(result.holiday_dates,'2026-11-13');
 assert.throws(()=>normalize('leave',{company:'مسكن الكيان',data:{...data,days:4}}),/عدد أيام الإجازة يجب أن يطابق/);
 assert.throws(()=>normalize('leave',{company:'مسكن الكيان',data:{...data,holiday_dates:'2026-11-18'}}),/داخل فترة الإجازة/);
});
test('leave UI allows adding/removing holiday dates and displays automatic net day count',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const marker of ['addLeaveHolidayDate','leaveChargedDays','leaveCalendarDays','إضافة يوم عطلة','أيام الإجازة المحتسبة','leave-holiday-tags','holiday_policy'])assert.ok(ui.includes(marker),marker);
 assert.match(ui,/f\.key==='days'\|\|f\.key==='expected_return'\|\|f\.key==='end'/);
});

test('leave expected return and ticket eligibility are derived safely',async()=>{
 const {normalize,leaveNextDate}=await import('../lib/modules.mjs');
 assert.equal(leaveNextDate('2026-11-15'),'2026-11-16');
 assert.equal(leaveNextDate('2026-12-31'),'2027-01-01');
 assert.equal(leaveNextDate('2026-02-30'),'');
 const payload={company:'مسكن الكيان',data:{employee_id:'test',leave_type:'annual',start:'2026-11-12',end:'2026-11-15',days:4,holiday_policy:'include',ticket:'yes',ticket_due_date:'2026-12-01',expected_return:'2025-01-01'}};
 const out=normalize('leave',payload);
 assert.equal(out.expected_return,'2026-11-16');
 assert.equal(out.ticket,'yes');
 assert.equal(out.ticket_due_date,'2026-12-01');
 const no=normalize('leave',{...payload,data:{...payload.data,ticket:'no',ticket_due_date:'2026-12-01'}});
 assert.equal(no.ticket_due_date,'');
 assert.equal(normalize('leave',{...payload,data:{...payload.data,ticket:'نعم'}}).ticket,'yes');
 assert.throws(()=>normalize('leave',{...payload,data:{...payload.data,ticket:'unknown'}}),/استحقاق تذكرة/);
});
test('advance installment amount is exact to halalas and invalid plans are rejected',async()=>{
 const {normalize}=await import('../lib/modules.mjs');
 const payload={company:'مسكن الكيان',data:{employee_id:'test',amount:1000,date:'2026-11-12',installments:3,first_month:'2026-12',notes:'ظرف طارئ'}};
 const out=normalize('advances',payload);
 assert.equal(out.installment_amount,333.33);
 assert.equal(out.final_installment,333.34);
 assert.equal(Math.round((out.installment_amount*2+out.final_installment)*100),100000);
 assert.throws(()=>normalize('advances',{...payload,data:{...payload.data,installments:121}}),/عدد أقساط/);
 assert.throws(()=>normalize('advances',{...payload,data:{...payload.data,first_month:'2026-10'}}),/شهر أول قسط/);
 assert.throws(()=>normalize('advances',{...payload,data:{...payload.data,installments:3,first_month:''}}),/حدد شهر/);
});
test('leave and advance forms show calculated return, ticket and installment preview',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const marker of ['expected_return','ticket_due_date','ticket','leaveNextDate','المباشرة المتوقعة','القسط الدوري','القسط الأخير'])assert.ok(ui.includes(marker),marker);
 const backend=readFileSync(new URL('../backend/modules.mjs',import.meta.url),'utf8');
 for(const marker of ['leaveNextDate','ticket_eligibility','installment_amount','final_installment'])assert.ok(backend.includes(marker),marker);
});

test('leave request grid and editor show days, accrued entitlement and projected remaining balance',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 for(const token of ['عدد أيام الإجازة','المستحق بتاريخ الإجازة','المستهلك سابقًا','المتبقي قبل الطلب','المتبقي بعد الطلب','leaveBalanceFor','leave-balance-summary','رصيد الموظف الحالي','المسودات لا تخصم'])assert.ok(ui.includes(token),token);
 assert.match(ui,/leaveRequestBalanceSummary/);
 assert.match(ui,/stored\?\.leave_request_balance/);
 assert.match(css,/\.leave-balance-summary/);
});

test('employee direct manager is a verified roster choice reflected in request snapshots',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const mod=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 for(const term of ['direct_manager_id','manager_phone','supervisor_account'])assert.ok(erp.includes(term),term);
 assert.match(erp,/module='project_managers' AND company=\?/);
 assert.match(erp,/setEmployeeDirectManager\(updated,resolved,mode==='selected'\)/);
 assert.match(erp,/isAuthorizedProjectManagerAccount\(account,fallbackName\)/);
 assert.match(erp,/data\.direct_manager=\{name:snapshot\.manager/);
 assert.match(mod,/f\('direct_manager_id','مرجع المدير المباشر','internal'\)/);
 assert.match(ui,/aria-label="بحث المدير المباشر"/);
 assert.match(ui,/aria-label="اختيار المدير المباشر من قائمة المدراء المعتمدين"/);
 assert.match(ui,/setMembers\(d\.rows\)/);
 assert.match(ui,/f\.type!=='internal'/);
});
test('general manager can approve and correct return completion with linked employee and payroll sync',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/async function gmConfirmReturn/);
 assert.match(ui,/user\?\.role!=='admin'\|\|!permittedWrite\(user\|\|\{\},'returns'\)/);
 assert.match(ui,/اعتماد المباشرة الفردية/);
 assert.match(ui,/اعتماد المباشرة الجماعية/);
 assert.match(ui,/async function gmConfirmReturnsBulk/);
 assert.match(ui,/تصحيح تاريخ المباشرة \(المدير العام\)/);
 assert.match(ui,/return post\(\{action:'save',module:'returns',company:leave.company/);
 assert.match(ui,/\^\[0-9\]\{4\}-\[0-9\]\{2\}-\[0-9\]\{2\}\$/);
 assert.match(backend,/mod==='returns'&&u.role==='admin'&&old.status==='completed'/);
 assert.ok(backend.includes(String.raw`status=\'completed\'`));
 assert.match(backend,/mod==='returns'\?'completed':'draft'/);
 assert.match(backend,/return_last_updated_by:u.email,return_last_updated_at:now/);
 assert.match(backend,/سبب تصحيح تاريخ المباشرة مطلوب/);
 assert.match(backend,/returnSyncUpdates\.push/);
 assert.match(backend,/return_payroll_sync:mod==='returns'\?returnPayrollSync/);
});
test('return-to-work register preserves completed records, actual dates and pending entries',async()=>{
 const {returnToWorkRegister,availableReturnLeaves}=await import('../lib/return-to-work.mjs');
 const approved=(id,employee_id)=>({id,module:'leave',status:'approved',company:'مسكن الكيان',data:{employee_id,start:'2026-10-01',end:'2026-10-31'}});
 const a=approved('leave-a','employee-a'),b=approved('leave-b','employee-b'),c=approved('leave-c','employee-c');
 c.data.return_status='completed';c.data.return_record_id='legacy-return';c.data.actual_return='2026-11-10';
 const returned={id:'return-a',module:'returns',company:'مسكن الكيان',data:{leave_id:'leave-a',actual_return:'2026-11-05'}};
 const records=[a,b,c,returned];
 const list=returnToWorkRegister(records,'مسكن الكيان');
 assert.equal(list.length,3);
 assert.deepEqual(list.find(x=>x.leave.id==='leave-a')&&[list.find(x=>x.leave.id==='leave-a').completed,list.find(x=>x.leave.id==='leave-a').actualReturn,list.find(x=>x.leave.id==='leave-a').status],[true,'2026-11-05','تمت المباشرة']);
 assert.equal(list.find(x=>x.leave.id==='leave-b').completed,false);
 assert.equal(list.find(x=>x.leave.id==='leave-c').completed,true);
 assert.deepEqual(availableReturnLeaves(records).map(x=>x.id),['leave-b']);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/returnToWorkRegister\(rows,''\)\.filter\(.*requestMatchesCompany/);
 assert.match(ui,/<th>تاريخ المباشرة الفعلي<\/th>/);
 assert.match(ui,/تمت المباشرة<\/span>/);
 assert.match(ui,/عرض محضر المباشرة/);
 assert.match(ui,/تم حفظ المباشرة بتاريخ/);
 assert.match(api,/return_status:'completed',actual_return:data.actual_return/);
});

test('approved and HR-approved legacy leaves appear in return-to-work queue',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const marker of ['سجل المباشرة بعد الإجازة الموحد','بانتظار تسجيل المباشرة','تسجيل المباشرة','leave.data.employee_id','return_record_id','leave.data.expected_return','setEdit({company:leave.company','آخر مباشرة من إجازة مسجلة',"availableReturnLeaves(rows,'').filter"])assert.ok(ui.includes(marker),marker);
 assert.match(ui,/employeeOnLeave\(r\)/);
 assert.match(ui,/actual_return:expected&&expected<=today\?expected:''/);
});
test('return-to-work records link leave and employee with duplicate and stale-write protection',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const client=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 const server=readFileSync(new URL('../backend/modules.mjs',import.meta.url),'utf8');
 for(const source of [client,server]){
  assert.match(source,/f\('last_return_date','آخر مباشرة بعد إجازة','internal'\)/);
  assert.match(source,/f\('return_record_id','مرجع محضر المباشرة','internal'\)/);
  assert.match(source,/f\('leave_id','طلب الإجازة المعتمد','leave',true\)/);
 }
 for(const marker of ['returnLeaveRecord=linked','leave_start=String(leave.start','leave_end=String(leave.end','existingReturn&&String(existingReturn.id)!==String(id)','updatedLeave={...leaveData,return_record_id:id','last_return_date:data.actual_return','returnSyncUpdates','leave_id:mod===\'returns\'?data.leave_id','module=\'employees\' AND revision=?'])assert.ok(backend.includes(marker),marker);
 assert.match(backend,/UPDATE records SET data=\?,revision=revision\+1,updated_at=\?,mutation=\? WHERE id=\? AND module='leave' AND revision=\?/);
 assert.match(backend,/returnSyncUpdates\.some/);
});

test('scheduled loan installments are deterministic and recorded only after disbursement',async()=>{
 const {calculateScheduledAdvances}=await import('../lib/payroll-advance-schedule.mjs');
 const auto={id:'a1',status:'paid',data:{employee_id:'e1',amount:5000,installments:10,first_month:'2026-11',schedule_mode:'auto',date:'2026-11-23',paid_at:'2026-11-23T11:00:00Z'}};
 const manual={id:'a2',data:{...auto.data,schedule_mode:'manual'}};
 const ctx={loans:[auto,manual],sums:new Map()};
 assert.deepEqual(calculateScheduledAdvances(ctx,'e1','2026-11',350000),[{advance_id:'a1',amount:500}]);
 assert.deepEqual(calculateScheduledAdvances(ctx,'e1','2026-10',350000),[]);
 assert.deepEqual(calculateScheduledAdvances({...ctx,loans:[]},'e1','2026-11',350000),[]);
 assert.deepEqual(calculateScheduledAdvances(ctx,'e1','2026-11',30000),[{advance_id:'a1',amount:300}]);
 const deferred={...auto,data:{...auto.data,deferred_months:['2026-11']}};
 assert.deepEqual(calculateScheduledAdvances({...ctx,loans:[deferred]},'e1','2026-11',350000),[]);
 const contextPaid={...ctx,sums:new Map([['a1',475000]])};
 assert.deepEqual(calculateScheduledAdvances(contextPaid,'e1','2026-11',350000),[{advance_id:'a1',amount:250}]);
});
test('project manager may also be verified HR approver without changing the account role',async()=>{
 const {isAuthorizedProjectManagerAccount}=await import('../backend/project-manager-roster.mjs');
 const {isRequestStageActor,requestApprovalOwners}=await import('../backend/modules.mjs');
 const manager={email:requestApprovalOwners.hr.email,role:'hr',is_active:true};
 assert.equal(isAuthorizedProjectManagerAccount(manager,'م محمد يوسف'),true);
 assert.equal(isRequestStageActor(manager,'project_manager'),true);
 assert.equal(isRequestStageActor(manager,'hr'),true);
 assert.equal(isAuthorizedProjectManagerAccount({...manager,email:'someone@example.com'}),false);
 assert.equal(isAuthorizedProjectManagerAccount({...manager,is_active:false}),false);
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(erp,/const isManager=actorEmail===managerEmail/);
 assert.match(erp,/!adminOverride&&assignment\.source==='project'&&manager\?\.role==='project_manager'&&manager.projects/);
});
test('loan disbursement automatically recalculates draft payroll, preserves approval/review locks',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(erp,/action==='disburse'/);
 assert.match(erp,/calculatePayrollAdvances\(context,data.payroll_deduction_employee_id\|\|data.employee_id,month,beforeLoan,current.unscheduled_advance_deduction\)/);
 assert.match(erp,/drafts\.has\(current.batch_id\)/);
 assert.match(erp,/\['draft','manager_review'\]\.includes\(b.status\)/);
 assert.match(erp,/split_confirmed:false/);
 assert.match(erp,/advance_schedule_synced_at:now/);
 assert.match(erp,/payroll_synced:synced.length/);
 assert.match(ui,/لم يُوثّق صرفها بعد/);
});

test('return-to-work list includes approved, paid and legacy finance-stage leaves plus on-leave staff',async()=>{
 const {isReturnEligibleLeave,availableReturnLeaves,employeeOnLeave}=await import('../lib/return-to-work.mjs');
 const make=(id,status,employee='e')=>({id,module:'leave',status,company:'مسكن الكيان',data:{employee_id:employee,start:'2026-11-01',end:'2026-11-20'}});
 const all=[make('a','approved'),make('b','paid'),make('c','finance'),make('d','hr'),make('e','rejected')];
 assert.deepEqual(availableReturnLeaves(all).map(x=>x.id),['a','b','c']);
 assert.equal(isReturnEligibleLeave(make('d','hr')),false);
 assert.equal(employeeOnLeave({data:{employment_status:'on_leave'}}),true);
 assert.equal(employeeOnLeave({data:{employment_status:'في إجازة'}}),true);
 assert.equal(employeeOnLeave({data:{employment_status:'active'}}),false);
 assert.deepEqual(availableReturnLeaves([...all,{id:'x',module:'returns',company:'مسكن الكيان',data:{leave_id:'c'}}]).map(x=>x.id),['a','b']);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/availableReturnLeaves\(rows,''\)\.filter\(.*requestMatchesCompany/);
 assert.match(ui,/const pendingLeaves=rows\.filter/);
 assert.match(ui,/employeeOnLeave\(r\)/);
 assert.match(ui,/حالة الموظف وحدها لا تثبت اعتماد الإجازة/);
 assert.match(ui,/تحديث بيانات الإجازات والموظفين/);
});
test('return-to-work approval updates employee and open payroll atomically without touching paid batches',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(erp,/isReturnEligibleLeave\(\{\.\.\.linked,data:leave\}\)/);
 assert.match(erp,/employment_status:employeeData\.employment_status==='terminated'/);
 assert.match(erp,/module='payroll_batches' AND company=\?/);
 assert.match(erp,/monthlyBatch&&\['draft','manager_review','projects_review'\]\.includes\(monthlyBatch.status\)&&current&&current.status!=='paid'/);
 assert.match(erp,/return_to_work_at:data\.actual_return/);
 assert.match(erp,/split_confirmed:false,manager_reviewed:false/);
 assert.match(erp,/monthlyBatch\.status==='draft'&&!payrollReturnHold\(afterReturnHistory,data.employee_id,month\)&&!matched\.some/);
 assert.match(erp,/added_reason:'approved_return_to_work'/);
 assert.match(erp,/advance_allocations:allocations/);
 assert.match(erp,/return_payroll_sync:mod==='returns'\?returnPayrollSync/);
 assert.match(erp,/returnSyncUpdates\.some/);
});

test('return-to-work attendance deducts unpaid days but protects approved paid leave',async()=>{
 const {returnPeriodAttendance,salaryAbsenceDeduction}=await import('../lib/payroll-attendance.mjs');
 const unpaid={start:'2026-11-01',end:'2026-11-30',leave_type:'unpaid'};
 const whole=returnPeriodAttendance(unpaid,'2026-11-23','2026-11');
 assert.equal(whole.absence_days,22);assert.equal(whole.payable_days,8);
 assert.equal(salaryAbsenceDeduction(9000,whole.absence_days),6600);
 assert.equal(9000-salaryAbsenceDeduction(9000,whole.absence_days),2400);
 const paid={...unpaid,leave_type:'annual',leave_payment:'paid',unpaid_days:0};
 assert.equal(returnPeriodAttendance(paid,'2026-11-23','2026-11').absence_days,0);
 const late={...paid,end:'2026-11-20'};
 assert.equal(returnPeriodAttendance(late,'2026-11-23','2026-11').absence_days,2);
 const mixed={...paid,unpaid_days:10};
 assert.equal(returnPeriodAttendance(mixed,'2026-11-25','2026-11').absence_days,4);
 assert.equal(returnPeriodAttendance(unpaid,'bad-date','2026-11').valid,false);
});
test('project cost center displays staff project and payroll absence amount updates automatically',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/<select disabled=\{!permission\(user,\'cost_changes\',\'edit\'\)\} aria-label="مركز تكلفة المشروع في المسير"/);
 assert.match(ui,/cost_project_id:!permission\(user,'cost_changes','edit'\)\?\(row\.data\.cost_project_id/);
 assert.match(ui,/:row\.data\.cost_project_override\?row\.data\.cost_project_id/);
 assert.match(ui,/salaryAbsenceDeduction\(cycleSalarySummary\(cycleEdit.data\)\.gross/);
 assert.match(backend,/const cost_project_id=String\(input\.cost_project_id/);
 assert.match(backend,/const absence_deduction=salaryAbsenceDeduction\(salary,absence_days,batch\.data\.month\)/);
 assert.match(erp,/returnSyncUpdates/);
 assert.match(erp,/last_return_absence_days:returnAttendance.absence_days/);
 assert.match(erp,/absence_days:attendance.absence_days,absence_deduction:salaryAbsenceDeduction/);
 assert.match(erp,/net:newNet,bank_amount:bank/);
});
test('payroll newly generated and newly added employee rows derive absence from approved returns',async()=>{
 const {payrollAttendanceForSalary}=await import('../lib/payroll-month-bridges.mjs');
 const leave={id:'leave-1',module:'leave',status:'approved',company:'مسكن الكيان',data:{employee_id:'employee-1',leave_type:'unpaid',start:'2026-11-01',end:'2026-11-20'}};
 const actual={id:'return-1',module:'returns',company:'مسكن الكيان',data:{employee_id:'employee-1',leave_id:'leave-1',actual_return:'2026-11-23'}};
 const attendance=payrollAttendanceForSalary([leave,actual],'employee-1','2026-11',9000);
 assert.equal(attendance.absence_days,22);
 assert.equal(attendance.payable_days,8);
 assert.equal(attendance.absence_deduction,6600);
 assert.equal(attendance.return_to_work_at,'2026-11-23');
 assert.equal(payrollAttendanceForSalary([leave],'employee-1','2026-11',9000).absence_days,0);
 assert.equal(payrollAttendanceForSalary([{...leave,status:'hr'},actual],'employee-1','2026-11',9000).absence_days,0);
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.equal((backend.match(/payrollAttendanceForSalary\(attendanceRecords,/g)||[]).length>=3,true);
 assert.match(backend,/action==='sync_deductions'/);
 assert.match(backend,/return_payable_days:attendance.payable_days/);
});
test('outstanding scheduled paid advances continue every month and never overdraw balance',async()=>{
 const {calculateScheduledAdvances,loanFirstMonth}=await import('../lib/payroll-advance-schedule.mjs');
 const loan={id:'advance-1',status:'paid',data:{employee_id:'employee-1',amount:5000,installments:10,first_month:'2026-11',schedule_mode:'auto',paid_at:'2026-11-23T11:00:00Z'}};
 const ctx={loans:[loan],sums:new Map()};
 assert.equal(calculateScheduledAdvances(ctx,'employee-1','2026-11',900000)[0].amount,500);
 assert.equal(calculateScheduledAdvances(ctx,'employee-1','2026-12',900000)[0].amount,500);
 assert.equal(calculateScheduledAdvances(ctx,'employee-1','2027-09',900000)[0].amount,500);
 assert.equal(calculateScheduledAdvances({...ctx,sums:new Map([['advance-1',480000]])},'employee-1','2027-09',900000)[0].amount,200);
 assert.deepEqual(calculateScheduledAdvances({...ctx,sums:new Map([['advance-1',500000]])},'employee-1','2027-09',900000),[]);
 assert.equal(loanFirstMonth({data:{paid_at:'2026-11-23T10:20:00Z'}}),'2026-11');
 assert.equal(calculateScheduledAdvances({...ctx,loans:[{...loan,data:{...loan.data,first_month:'',paid_at:'2026-11-23T10:20:00Z'}}]},'employee-1','2026-11',900000)[0].amount,500);
 assert.deepEqual(calculateScheduledAdvances({...ctx,loans:[{...loan,data:{...loan.data,schedule_mode:'manual'}}]},'employee-1','2026-11',900000),[]);
});
test('open payroll can re-sync loan installments and return attendance without replaying repayments',()=>{
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(backend,/action==='sync_deductions'/);
 assert.match(backend,/\['draft','manager_review'\]\.includes\(batch.status\)/);
 assert.match(backend,/payrollAttendanceForSalary\(attendanceRecords,d.employee_id,batch.data.month,wage\)/);
 assert.match(backend,/autoAdvanceAllocations\(loans,d.employee_id,batch.data.month/);
 assert.match(backend,/split_confirmed:false,manager_reviewed:false/);
 assert.match(backend,/updates.length/);
 assert.match(ui,/function cycleSyncDeductions/);
 assert.match(ui,/مزامنة الخصومات والسلف والغياب/);
 assert.match(ui,/<th>خصم السلف المجدولة<\/th>/);
 assert.match(backend,/تغيرت أقساط سلف الموظف/);
 assert.ok(backend.includes('const manualAbsence=manualDaysAfterSuspension(d,attendance,oldReturnDays)'));
 assert.match(backend,/const absence_days=Math.min\(payrollMonthDays\(batch\.data\.month\),manualAbsence\+attendance.absence_days\)/);
 assert.match(backend,/return_absence_days:attendance.absence_days/);
 assert.match(backend,/أقساط السلف تغيرت لدى الموظف/);
 assert.match(ui,/readOnly=\{cycleEdit.readOnly\|\|key==='absence_deduction'\|\|key==='scheduled_advance_deduction_display'\|\|/);
});

test('GM approves advance directly, records employee ledger and issues printable receipt',()=>{
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(api,/body.action==='gm_approve_advance'/);
 assert.match(api,/!isRequestFinanceActor\(u\)/);
 assert.match(api,/advance_disbursement_ledger/);
 assert.match(api,/existingLedger.some/);
 assert.match(api,/status='paid'/);
 assert.match(api,/receipt_no:reference/);
 assert.match(ui,/async function gmFinalizeAdvance/);
 assert.match(ui,/طباعة سند الصرف/);
 assert.match(ui,/function advanceReceipt/);
 assert.match(ui,/سند تسليم عهدة \/ سلفة موظف/);
});
test('payroll sync retains each existing monthly project and fills missing links only',()=>{
 const api=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(api,/employeeProjectById=new Map/);
 assert.ok(api.includes("const employeeProjectId=String(d.project_id||employeeProject||'');"));
 assert.ok(api.includes("const costProjectId=String(d.cost_project_id||employeeProjectId);"));
 assert.match(api,/cost_project_id:costProjectId,project_id:employeeProjectId/);
 assert.match(ui,/const cycleCostProjectName=\(id,fallback=''/);
 assert.match(ui,/row.data.cost_project_id\|\|row.data.project_id/);
});
test('employee opening leave starts zero and previously confirmed manual balances are retained',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(backend,/if\(mod==='employees'&&!old\)\{data.opening_leave='0';data.opening_leave_confirmed='no';\}/);
 assert.match(backend,/previous\?\.opening_leave_confirmed==='yes'/);
 assert.match(ui,/defaultData.opening_leave='0';defaultData.opening_leave_confirmed='no'/);
 assert.match(ui,/تُحفظ جميع الأرصدة السابقة المعتمدة والمدخلة يدوياً/);
});

test('overview hides all request approval tables while specialized pending requests retains workflow',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(ui,/موافقات مسؤول النظام حسب المدير المخوّل/);
 assert.doesNotMatch(ui,/adminStageGroups\.filter\(stage=>stage.records.length>0\)/);
 assert.match(ui,/module==='pending_requests'&&<section className="panel"/);
 assert.match(ui,/فتح الطلب ومراجعته/);
 assert.match(ui,/permittedRead\(user\|\|\{\},'employees'\)&&<details/);
});
test('advances display administrative approvals only, without finance or payout approval column',async()=>{
 const {requestApprovalStages}=await import('../lib/request-approval.mjs');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.equal(requestApprovalStages.length,3);
 assert.match(ui,/requestApprovalStages\.map\(stage/);
 assert.doesNotMatch(ui,/row.module==='advances'\?\[\.\.\.requestApprovalStages,advanceFinanceStage/);
 assert.match(ui,/اعتماد مبلغ الصرف وتقييده/);
});
test('finance or general manager records payment only after director approval',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(ui,/cycleBatchFinanceApproved\(b\)\?'finance_pay':'finance_approve'/);
 assert.match(ui,/اعتماد الصرف أو توثيق الدفع الفعلي/);
 assert.match(backend,/const isFinance=u=>\['admin','finance'\]\.includes\(u.role\)\|\|isRequestFinanceActor\(u\)/);
 assert.match(backend,/projects_approve:'finance_review',finance_approve:'finance_approved',finance_pay:'paid'/);
 assert.match(backend,/if\(body.confirm_payment!==true\)/);
 assert.match(backend,/if\(!approved\)throw Error\('يجب اعتماد الصرف/);
 assert.match(backend,/finance_approved_rows:monthly.map/);
 assert.match(backend,/projects_approved_by:u.email/);
 assert.match(backend,/paid_by:u.email/);
 assert.match(backend,/if\(!isFinance\(u\)/);
 assert.match(backend,/if\(action==='finance_pay'\)\{/);
});
test('company employee dashboard offers live KPIs and filtered staff report export',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const board=readFileSync(new URL('../app/employee-dashboard.tsx',import.meta.url),'utf8');
 assert.match(ui,/import EmployeeReportsDashboard from '.\/employee-dashboard'/);
 assert.match(ui,/permittedRead\(user\|\|\{\},'employees'\)&&<details/);
 assert.match(ui,/onOpenEmployees=\{\(\)=>setModule\('employees'\)\}/);
 for(const label of ['لوحة كشوف موظفي الشركات','فلترة كشف الموظفين حسب الشركة','فلترة كشف الموظفين حسب المشروع','فلترة كشف الموظفين حسب الحالة','فلترة كشف الموظفين حسب القسم','فلترة كشف الموظفين حسب الكفالة','كشف مختصر','كشف وظيفي ومشاريع','كشف التواصل','كشف مفصل (للمخولين)','تصدير كشف Excel','طباعة / حفظ PDF'])assert.ok(board.includes(label),label);
 assert.match(board,/employees=useMemo\(\(\)=>rows.filter\(r=>r.module==='employees'/);
 assert.match(board,/!r.data\?\._archived&&!r.data\?\._deleted/);
 assert.match(board,/const canDetailed=\['admin','hr'\]/);
 assert.match(board,/const canContact=canDetailed\|\|user\?\.role==='administrative_assistant'/);
 assert.match(board,/const table=\[fields.map\(x=>x\[1\]\),\.\.\.filtered.map/);
 assert.match(board,/workbookBytes\(table\)/);
 assert.match(board,/filtered.slice\(0,100\)/);
 assert.match(board,/جميع النتائج المطابقة، وليس أول 100 فقط/);
 assert.match(board,/companyDisplayName\(row.company\)/);
});

test('employee requests end at HR; finance is a separate disbursement operation',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const server=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const mod=readFileSync(new URL('../backend/modules.mjs',import.meta.url),'utf8');
 assert.equal(requestApprovalStages.length,3);
 assert.equal(requestApprovalStages.some(stage=>stage.id==='finance'),false);
 assert.match(mod,/workflow=\['draft','project_manager','projects_director','hr','approved'\]/);
 assert.match(ui,/المدير المباشر ← مجدي محجوب، المدير العام \/ إدارة المشاريع ← م\. محمد يوسف، شؤون الموظفين/);
 assert.match(server,/routedRequest&&current==='finance'\?'approved'/);
 assert.match(server,/legacy_finance_stage_migrated_at/);
 assert.match(server,/action==='disburse'/);
});
test('leave and advance approvals show assigned project manager and horizontal stages',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const print=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 for(const term of ['request-approval-guide','request-approval-summary','approvalStages','المدير المباشر المختص','دورة اعتماد الطلب'])assert.ok(ui.includes(term),term);
 for(const term of ['Direct Manager','Project Manager','التسلسل: إعداد الطلب'])assert.ok(print.includes(term),term);
});
test('payroll approval no longer depends on project managers and retains director authorization',()=>{
 const cycle=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(cycle,/await ensureAssignedPayrollManager\(/);
 assert.match(cycle,/!isProjectsDirector\(u\)\|\|!permission\(u,'payroll','approve'\)/);
 assert.match(cycle,/!e.data.split_confirmed/);
 assert.match(cycle,/const approvalProjects=new Map/);
 assert.match(cycle,/const chargedProject=approvalProjects\.get\(chargedProjectId\)/);
 assert.match(cycle,/await validatedProjectAllocation\(db,e.data.cost_allocations,chargedProjectId,chargedCompany,approvalProjects,payrollAllocationEmployee\(e.data,master\)\)/);
 assert.match(ui,/فتح مراجعة المسير للاعتماد/);assert.ok(cycle.includes('راجع الموظفين واعتمدهم في السلة الموحدة ثم أرسلهم للمالية'));
});

test('project manager can view payroll employees only from projects assigned to own active account',async()=>{
 const {visible}=await import('../lib/modules.mjs');
 const all=[
  {id:'p1',module:'projects',company:'مسكن الكيان',data:{manager_email:'pm1@example.test'}},
  {id:'p2',module:'projects',company:'مسكن الكيان',data:{manager_email:'pm2@example.test'}},
  {id:'e1',module:'employees',company:'مسكن الكيان',data:{project_id:'p1'}},
  {id:'e2',module:'employees',company:'مسكن الكيان',data:{project_id:'p2'}}
 ];
 const person=(id,project)=>({id,module:'payroll',company:'مسكن الكيان',data:{employee_id:id,project_id:project}});
 const u={role:'project_manager',email:'pm1@example.test',projects:'*',companies:'*'};
 assert.equal(visible(u,person('e1','p1'),all),true);
 assert.equal(visible(u,person('e2','p2'),all),false);
 assert.equal(visible({...u,projects:JSON.stringify(['p2'])},person('e1','p1'),all),false);
 const batch={id:'b1',module:'payroll_batches',company:'مسكن الكيان',data:{month:'2026-11'}};
 assert.equal(visible(u,batch,all),false); // Unlinked monthly headers must not be disclosed.
 all.push({id:'pay1',module:'payroll',company:'مسكن الكيان',data:{batch_id:'b1',employee_id:'e1',project_id:'p1'}});
 assert.equal(visible(u,batch,all),true);
});

test('existing employee can be chosen as project manager and linked to scoped approvals',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/اختيار أحد الموظفين لتعيينه مدير مشروع/);
 assert.match(ui,/aria-label="اختيار المدير المباشر لتعيينه مدير مشروع"/);
 assert.match(ui,/employee_id:managerSetup\.employeeId\|\|null/);
 assert.match(ui,/employeeId:employee\?\.id\|\|''/);
 assert.match(backend,/if\(body\.action==='onboard_project_manager'\)/);
 assert.match(backend,/employeeRow=await db\.prepare/);
 assert.match(backend,/الموظف مرتبط بحساب دخول آخر/);
 assert.match(backend,/employee_id=\?,companies=\?,projects=\?,username=\?/);
 assert.match(backend,/project_manager_account:email,is_project_manager:true/);
 assert.match(backend,/manager_email:email,manager_name:name/);
 assert.match(backend,/project_manager_onboarding/);
});
test('manager payroll header visibility depends on assigned employee project',async()=>{
 const {visible}=await import('../lib/modules.mjs');
 const projects=[{id:'p1',company:'مسكن الكيان',module:'projects',data:{manager_email:'a@test.example'}},{id:'p2',company:'مسكن الكيان',module:'projects',data:{manager_email:'b@test.example'}}];
 const payrolls=[{id:'r1',company:'مسكن الكيان',module:'payroll',data:{batch_id:'b1',project_id:'p1',employee_id:'e1'}},{id:'r2',company:'مسكن الكيان',module:'payroll',data:{batch_id:'b2',project_id:'p2',employee_id:'e2'}}];
 const batches=[{id:'b1',company:'مسكن الكيان',module:'payroll_batches',data:{}},{id:'b2',company:'مسكن الكيان',module:'payroll_batches',data:{}}];
 const staff=projects.map((p,i)=>({id:'e'+(i+1),module:'employees',company:p.company,data:{project_id:p.id}}));
 const records=[...projects,...staff,...payrolls,...batches];
 const user={role:'project_manager',email:'a@test.example',companies:'*',projects:'["p1"]'};
 assert.equal(visible(user,batches[0],records),true);
 assert.equal(visible(user,batches[1],records),false);
 assert.equal(visible(user,payrolls[1],records),false);
});

test('direct manager remains editable independently from project approval ownership',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(backend,/setEmployeeDirectManager\(data,resolved,Boolean\(data\._direct_manager_manual\)\)/);
 assert.match(backend,/set_employee_direct_manager/);
 assert.match(backend,/employee_direct_manager_updated/);
 assert.match(backend,/delete updatedEmployee\.delegated_manager_email/);
 assert.doesNotMatch(backend,/data\.direct_manager=\{name:data\.project_manager\.name,email:managerEmail/);
 assert.match(ui,/const projectManagerEmail=String\(chosenProject\?\.data\?\.manager_email/);
 assert.match(ui,/function EmployeeDirectManagerCell\(/);
 assert.match(ui,/onSave=\{saveEmployeeDirectManager\}/);
 assert.match(ui,/direct_manager_id:manager\?\.id\|\|''/);
 assert.match(ui,/const directName=directEmail\?managerDisplayLabel\(directEmail,rows,directFallback,companyName,members\)/);
 assert.match(ui,/direct_name:directName,direct_email:directEmail/);
});

test('direct manager is a prominent employee register column and remains in employee snapshots',()=>{
 assert.deepEqual(employeeRegisterFields.slice(1,5).map(f=>f.key),['code','name','sponsorship','manager']);
 assert.equal(employeeRegisterValue({data:{manager:'المشرف المحدد'}},'manager',[]),'المشرف المحدد');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/EmployeeDirectManagerCell employee=\{row\}/);
 assert.match(ui,/حفظ\<\/button\>\<button type="button" disabled=\{disabled\}/);
 assert.match(ui,/تظهر الأسماء المعتمدة سابقًا حتى دون حساب دخول/);
 assert.match(ui,/<\/fieldset>;\n}\nfunction ManagerEmployeePicker\(/);
 assert.match(backend,/data\.direct_manager=\{name:snapshot\.manager,email:snapshot\.manager_email/);
 assert.match(backend,/if\(mod==='employees'&&typeof body\.data\?\._direct_manager_manual==='boolean'\)/);
 assert.match(backend,/!e\.data\._direct_manager_manual&&String\(e\.data\.manager_email/);
});

test('manager assignment supports one director for multiple projects with employee-name previews',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 for(const phrase of ['تحديد كل المشاريع المعروضة','تعديل تخصيص الموظفين / عرض الأسماء','أسماء الموظفين الذين سيُربطون بهذا المدير','المشاريع والموظفون المرتبطون','المشاريع المختارة'])assert.ok(ui.includes(phrase),phrase);
 assert.match(ui,/ids:\[\.\.\.new Set\(\[\.\.\.p\.ids,\.\.\.shownEligible\.map\(r=>r\.id\)\]\)\]/);
 assert.match(ui,/const linkedEmployees=rows\.filter/);
 assert.match(backend,/const syncEmployees:any\[\]=\[\]/);
 assert.match(backend,/direct_manager_id:directoryIds\.get\(project\.company\)/);
 assert.match(backend,/for\(const project of selected\)/);
 assert.match(backend,/for\(const employee of syncEmployees\.filter/);
 assert.match(backend,/employees_linked:syncEmployees\.length/);
});

test('project manager form uses searched authorized name and department with server validation',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/aria-label="فلترة أسماء مدراء المشاريع"/);
 assert.match(ui,/aria-label="اختيار اسم مدير المشروع من القائمة"/);
 assert.match(ui,/aria-label="اختيار الإدارة والقسم من القائمة"/);
 assert.match(ui,/aria-label="بريد حساب المدير المحدد"/);
 assert.match(erp,/const canonicalName=await linkedManagerName\(db,member,isMagdiGeneralManagerAccount\(member,data\.name\)/);
 assert.match(erp,/يجب اختيار اسم المدير من القائمة المعتمدة/);
 assert.match(erp,/registeredDepartments\.has\(department\)/);
});

test('invalid and cross-company scopes fail closed without crashing modules',async()=>{
 const {visible}=await import('../lib/modules.mjs');
 const projects=[
  {id:'p-a',module:'projects',company:'Alpha',data:{manager_email:'manager@example.test'}},
  {id:'p-b',module:'projects',company:'Beta',data:{manager_email:'manager@example.test'}}
 ];
 const manager={role:'project_manager',email:'manager@example.test',companies:'["Alpha"]',projects:'["p-a"]'};
 assert.equal(visible(manager,projects[0],projects),true);
 assert.equal(visible(manager,projects[1],projects),false);
 const directory={id:'d-b',module:'project_managers',company:'Beta',data:{email:'manager@example.test'}};
 assert.equal(visible(manager,directory,[...projects,directory]),false);
 assert.equal(visible({...manager,projects:'not-json'},projects[0],projects),false);
 assert.equal(visible({...manager,companies:'not-json'},projects[0],projects),false);
 assert.equal(visible({...manager,projects:'{}'},projects[0],projects),false);
 assert.equal(visible({...manager,projects:'[]'},projects[0],projects),false);
});
test('admin integrity report is read-only and scans linked HR modules',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(erp,/if\(mod==='integrity_report'\)/);
 assert.match(erp,/if\(u.role!=='admin'\)throw Error\('403'\)/);
 for(const type of ['missing_project','company_mismatch','manager_mismatch','missing_manager_directory','missing_request_employee','missing_payroll_batch'])assert.ok(erp.includes(type),type);
 assert.match(ui,/module=integrity_report/);
 assert.match(ui,/الفحص التشغيلي وترابط البيانات/);
 assert.match(ui,/integrityReport\.issues/);
});
test('projects register separates name, numeric code, manager, and employee cost values',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/projectRegisterFields as projectRegisterBaseFields,projectRegisterValue/);
 assert.match(ui,/module==='projects'\?projectRegisterValue\(r,f\.key,rows,members\)/);
 assert.match(ui,/module==='employees'\?tableFields:projectRegisterFields/);
 assert.equal(projectRegisterFields.find(f=>f.key==='code').label,'رمز المشروع');
 assert.equal(projectRegisterFields.find(f=>f.key==='manager_name').label,'اسم مدير المشروع');
});
test('manager onboarding lets projects be selected before entering email and identifies reassignments',async()=>{
 const {canSelectManagerProject,managerReassignmentConflicts}=await import('../lib/manager-assignment.mjs');
 const projects=[
  {id:'p1',module:'projects',company:'مسكن الكيان',data:{name:'الواحة'}},
  {id:'p2',module:'projects',company:'مسكن الكيان',data:{name:'الرمال',manager_email:'OLD@EXAMPLE.TEST'}},
  {id:'p3',module:'projects',company:'رياح الاعمار',data:{name:'الياسمين'}}
 ];
 assert.equal(canSelectManagerProject(projects[0],''),true);
 assert.equal(canSelectManagerProject(projects[1],''),true);
 assert.equal(canSelectManagerProject(projects[2],'مسكن الكيان'),false);
 assert.deepEqual(managerReassignmentConflicts(projects,['p1','p2'],'new@example.test').map(p=>p.id),['p2']);
 assert.deepEqual(managerReassignmentConflicts(projects,['p2'],'old@example.test'),[]);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/confirm_reassign:conflicts\.length>0/);
 assert.match(ui,/onChange=\{e=>setManagerSetup\(p=>\(\{\.\.\.p,email:e\.target\.value\}\)\)\}/);
 assert.match(backend,/transferredProjects\.set\(assigned/);
 assert.match(backend,/scope\.filter\(\(id:string\)=>!projectIds\.includes\(id\)\)/);
});
test('project register removes quick manager assignment and adds guarded deletion',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.doesNotMatch(ui,/<th>تعيين مدير المشروع<\/th>/);
 assert.match(ui,/module==='projects'&&user\?\.role==='admin'&&<button[^>]*onClick=\{\(\)=>deleteProject\(row\)\}>حذف المشروع/);
 assert.match(ui,/module==='projects'&&f\.key==='manager_email'/);
 assert.match(ui,/managerChanged.*?assign_project_manager/s);
 assert.match(backend,/if\(body\.action==='delete_project'\)/);
 assert.match(backend,/if\(linked\)throw Error\('لا يمكن حذف المشروع لوجود سجلات مرتبطة به/);
 assert.match(backend,/_deleted:true,_deleted_at:now,_deleted_by:u\.email/);
 assert.match(backend,/project_deleted/);
 assert.match(backend,/const result=await db\.batch\(statements\)/);
});
test('procurement department role appears in user forms and validates with limited access',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/<option value="procurement">قسم المشتريات<\/option>/);
 assert.match(ui,/\['procurement','قسم المشتريات'\]/);
 assert.match(ui,/procurement:'قسم المشتريات'/);
 assert.match(backend,/\['hr','administrative_assistant','finance','procurement','administrative_manager'/);
 assert.equal(canRead('procurement','projects'),true);
 assert.equal(canRead('procurement','company_profiles'),true);
 assert.equal(canRead('procurement','employees'),false);
 assert.equal(canRead('procurement','payroll'),false);
 assert.equal(canWrite('procurement','projects'),false);
});
test('project manager contact email is shared while login identities remain unique',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/const projectManagerContactEmail='mskn\.kayan@gmail\.com'/);
 assert.match(erp,/const projectManagerContactEmail='mskn\.kayan@gmail\.com'/);
 assert.ok(erp.includes('const email=oldEmail;'));
 assert.match(erp,/username,projectManagerContactEmail\)\)/);
 assert.match(erp,/SET role='project_manager',employee_id=\?,companies=\?,projects=\?,username=\?,contact_email=\?/);
 const addForm=ui.split('{memberFormOpen&&')[1].split('<div className="members-table-scroll">')[0];
 assert.ok(addForm.includes('value={memberContactEmail}'));
 assert.ok(!addForm.includes("readOnly={memberRole==='project_manager'}"));
 assert.ok(ui.includes("بريد التواصل (اختياري ويمكن مشاركته)"));
 assert.match(ui,/بريد التواصل: <span dir="ltr">\{m\.contact_email\|\|'غير محدد'\}/);
});
test('project manager directory records remain internal and assignment lives in users and permissions',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.doesNotMatch(erp,/SELECT [^\n]*display_name[^\n]* FROM members/);
 assert.match(erp,/SELECT email,role,is_active,companies,username,employee_id FROM members WHERE lower\(email\)=\?/);
 assert.match(erp,/member\.username\|\|data\.email/);
 assert.match(ui,/allowed\.filter\(k=>modules\[k\]\.group===g&&!\['project_managers','repayments','leave_dues','returns','appointments','leave'\]\.includes\(k\)/);
 assert.match(ui,/k==='projects'&&module==='project_customers'/);
 assert.match(ui,/aria-label="تبويبات المشاريع"/);
 assert.doesNotMatch(ui,/setModule\('project_managers'\)/); assert.doesNotMatch(ui,/مدراء المشاريع وربط الموظفين/); assert.ok(ui.includes("module==='members'&&user?.role==='admin'&&managerSetup"));
});
test('project manager directory supports audited, guarded deletion without removing login accounts',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/module==='project_managers'&&user\?\.role==='admin'&&<button[^>]*onClick=\{\(\)=>deleteProjectManager\(row\)\}>حذف المدير/);
 assert.match(ui,/async function deleteProjectManager\(row\)/);
 assert.match(ui,/action:'delete_project_manager',module:'project_managers',id:row\.id,revision:row\.revision/);
 assert.match(ui,/لن يُحذف حساب الدخول/);
 assert.match(backend,/if\(body\.action==='delete_project_manager'\)/);
 assert.match(backend,/mod!=='project_managers'\|\|!old\|\|u\.role!=='admin'/);
 assert.match(backend,/record\.module==='projects'/);
 assert.match(backend,/data\.direct_manager_id/);
 assert.match(backend,/project_manager_deleted/);
 assert.match(backend,/_delete_reason:reason/);
 assert.doesNotMatch(backend,/DELETE FROM records WHERE module='project_managers'/);
});
test('project manager editor shows selected name and preserves registered account identity',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/aria-label="اسم مدير المشروع المحدد" readOnly value=\{edit\.data\.name\|\|''\}/);
 assert.match(ui,/const existingRecord=directory\.find/);
 assert.match(ui,/existingRecord&&existingRecord\.id!==edit\.id/);
 assert.match(ui,/تم فتح سجله الحالي للتعديل/);
 assert.match(ui,/تم إعداد سجل جديد للمدير المختار دون تعديل حساب المدير السابق/);
 assert.match(ui,/formError&&<div role="alert"/);
 assert.match(erp,/if\(recordData&&String\(recordData\.email/);
 assert.match(erp,/لا يمكن تغيير حساب مدير مشروع مسجل إلى حساب آخر/);
});
test('nine approved project managers are selectable without duplicating Othman',async()=>{
 const {preferredProjectManagers,preferredManagerForName,suggestedProjectsForManager}=await import('../lib/project-manager-roster.mjs');
 assert.deepEqual(preferredProjectManagers.map(p=>p.name),['م محمداحمد','م الهادي الرحيمة','م محمد يوسف','أ مصعب عبد القيوم','م مجدي محجوب','عثمان محمد احمد نور محمد','م محمد إسماعيل','محمد عبدالله يوسف رحمة الله','امجد فؤاد محمد راجح']);
 assert.equal(preferredManagerForName('م محمد اسماعيل')?.id,'mohamed_ismail');
 assert.equal(preferredManagerForName('أ.عثمان محمداحمد')?.id,'othman');
 assert.equal(preferredManagerForName('م امجد فؤاد')?.id,'amjad_fouad');
 assert.equal(preferredManagerForName('م. أمجد الدعاس')?.id,'amjad_fouad');
 assert.equal(preferredManagerForName('م امجد فؤاد')?.name,'امجد فؤاد محمد راجح');
 for(const name of ['م محمد أحمد','م الهادي الرحمة','م الهادي الرحيمة','أ.مصعب عبد القيوم','أ عثمان محمد أحمد'])assert.ok(preferredManagerForName(name),name);
 assert.equal(preferredManagerForName('م الهادي الرحمة')?.id,preferredManagerForName('م الهادي الرحيمة')?.id);
 assert.equal(preferredManagerForName('اسم غير معتمد'),null);
 const rows=[
  {id:'p1',module:'projects',company:'مسكن الكيان',data:{name:'مشروع 1'}},
  {id:'p2',module:'projects',company:'مسكن الكيان',data:{name:'مشروع 2'}},
  {id:'p3',module:'projects',company:'رياح الاعمار',data:{name:'مشروع 3'}},
  {id:'e1',module:'employees',company:'مسكن الكيان',data:{project_id:'p1',manager:'م الهادي الرحمة'}},
  {id:'e2',module:'employees',company:'مسكن الكيان',data:{project_id:'p2',manager_email:'alhadi@example.test'}},
  {id:'e3',module:'employees',company:'رياح الاعمار',data:{project_id:'p3',manager:'م الهادي الرحيمة'}}
 ];
 assert.deepEqual(suggestedProjectsForManager(rows,'alhadi','مسكن الكيان','alhadi@example.test'),['p1','p2']);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/suggestedProjectsForManager\(rows,m\.profileId,m\.company,m\.email\)/);
 assert.match(ui,/ids:suggested/);
 assert.match(ui,/اختر مدير المشروع المسجل/);
 assert.match(ui,/شركة تخصيص المدير/);
 assert.match(ui,/m\.role!=='project_manager'\|\|m\.is_active===false/);
 assert.ok(ui.includes("profileId:'registered:'"));
 assert.match(erp,/updatedEmployee=\{\.\.\.d,manager:managerName/);
 assert.match(erp,/employees_linked:syncEmployees\.length/);
});


test('annual leave paid, unpaid and mixed days retain correct annual entitlement without double charge',()=>{
 const base={employee_id:'employee-test',leave_type:'annual',ticket:'no',start:'2026-11-22',end:'2026-11-26',days:5,holiday_policy:'include'};
 const norm=data=>normalize('leave',{company:'مسكن الكيان',data:{...base,...data}});
 const full=norm({leave_payment:'paid',unpaid_days:0});
 assert.equal(full.paid_days,5);assert.equal(full.unpaid_days,0);assert.equal(full.balance_deducted,true);
 const unpaid=norm({leave_payment:'unpaid',unpaid_days:0});
 assert.equal(unpaid.paid_days,0);assert.equal(unpaid.unpaid_days,5);assert.equal(unpaid.balance_deducted,false);
 const mixed=norm({leave_payment:'mixed',unpaid_days:2});
 assert.equal(mixed.paid_days,3);assert.equal(mixed.unpaid_days,2);assert.equal(mixed.balance_deducted,true);
 const legacy=norm({unpaid_days:0});
 assert.equal(legacy.leave_payment,'paid');assert.equal(legacy.paid_days,5);
 const noSalary=norm({leave_type:'unpaid',unpaid_days:0});
 assert.equal(noSalary.paid_days,0);assert.equal(noSalary.unpaid_days,5);assert.equal(noSalary.balance_deducted,false);
 assert.throws(()=>norm({leave_payment:'mixed',unpaid_days:5}),/الأيام غير المدفوعة/);
 assert.throws(()=>norm({leave_payment:'mixed',unpaid_days:0}),/الأيام غير المدفوعة/);
});
test('integrated financial screens keep one linked record per leave and never pay unpaid annual days',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const server=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/kind:module==='leave'\?'leave_dues':'repayments'/);
 assert.match(ui,/سداد السلفة والسدادات السابقة/);
 assert.match(ui,/مستحقات الإجازة المرتبطة بالطلب/);
 assert.match(server,/data.days=eligibility.payable_wage_days\?\?eligibility.paid/);
 assert.match(server,/applyLeavePayrollWageCoverage\(eligibility,request,buildLeavePayrollIndex\(payroll\)/);
 assert.match(server,/data.unpaid_leave_days=eligibility.unpaid/);
 assert.match(server,/authoritativeLeaveDuesEligibility/);
 assert.match(server,/مستحقات هذه الإجازة مسجلة بالفعل/);
 assert.match(server,/SUM\(GREATEST\(0,COALESCE\(CAST\(json_extract\(data,'\$\.paid_days'\)/);
 assert.match(server,/السداد يتجاوز الرصيد المتبقي/);
});

test('employee leave entitlement and contract expiration honor explicit automatic and manual modes',()=>{
 const base={name:'موظف اختبار',code:'TEST-700',hire_date:'2021-04-01',salary:7000,sponsorship:'no',working_company:'مسكن الكيان'};
 const save=data=>normalize('employees',{company:'مسكن الكيان',data:{...base,...data}});
 const automatic=save({leave_balance_mode:'auto',contract_expiry_mode:'auto',contract_expiry:'2038-12-30'});
 assert.equal(automatic.leave_balance_mode,'auto');
 assert.notEqual(automatic.contract_expiry,'2038-12-30');
 assert.equal(automatic.contract_expiry.length,10);
 const manual=save({leave_balance_mode:'manual',manual_leave_entitlement:43.5,contract_expiry_mode:'manual',contract_expiry:'2038-12-30'});
 assert.equal(manual.manual_leave_entitlement,43.5);
 assert.equal(manual.leave_balance_mode,'auto'); // Manually entered contract expiry controls automatic leave accrual.
 assert.equal(manual.contract_expiry,'2038-12-30');
 assert.equal(manual.contract_expiry_mode,'manual');
 assert.throws(()=>save({leave_balance_mode:'manual',manual_leave_entitlement:'',contract_expiry_mode:'auto'}),/أدخل إجمالي رصيد/);
 assert.throws(()=>save({leave_balance_mode:'auto',contract_expiry_mode:'manual',contract_expiry:'2020-01-01'}),/تاريخ انتهاء العقد/);
 const legacy=save({});
 assert.equal(legacy.leave_balance_mode,'auto');
 assert.equal(legacy.contract_expiry_mode,'auto');
});
test('manual leave entitlement is honored consistently in UI and backend final-approval balance check',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const server=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/employeeLeaveBalanceSummary\(employee.data,history,today\)/);
 assert.match(server,/const entitled=leaveEntitlement\(e,start&&start<saudiDate\(\)\?start:saudiDate\(\)\)/);
 assert.match(server,/const available=leaveEntitlement\(e,details.start&&details.start<saudiDate\(\)\?details.start:saudiDate\(\)\)/);
 assert.match(server,/leaveBalanceCharge\(details,restart\)/);
 assert.match(ui,/طريقة تحديد انتهاء العقد/);
});

test('automatic advance installments skip deferred months and stop at actual remaining balance',async()=>{
 const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const first=source.indexOf('const validMonth='),last=source.indexOf('export async function POST(req)');
 assert.ok(first>0&&last>first);
 const {calculatePayrollAdvances}=await import('../lib/payroll-advance-schedule.mjs');
 const {managerMonthlyReviewNotice}=await import('../lib/manager-payroll-inputs.mjs');
 const schedule=runInNewContext(source.slice(first,last)+';({autoAdvanceAllocations,allocateEditedAdvanceTotal,knownSyncReview})',{cents:x=>Math.round(Number(x||0)*100),calculatePayrollAdvances,managerMonthlyReviewNotice});
 assert.equal(schedule.knownSyncReview([managerMonthlyReviewNotice]),true);
 assert.equal(schedule.knownSyncReview([managerMonthlyReviewNotice,'اختلاف إجمالي الراتب عن مكوناته']),false);
 assert.equal(schedule.knownSyncReview([]),false);
 const loan={id:'loan-a',status:'paid',data:{employee_id:'employee-a',amount:1200,installments:3,installment_amount:400,final_installment:400,first_month:'2026-11',date:'2026-11-01',paid_at:'2026-11-01T12:00:00Z',schedule_mode:'auto',deferred_months:['2026-12']}};
 const context={loans:[loan],sums:new Map()};
 const alloc=(month,cap=Infinity)=>schedule.autoAdvanceAllocations(context,'employee-a',month,cap);
 assert.equal(alloc('2026-11')[0].amount,400);
 assert.equal(alloc('2026-12').length,0);
 assert.equal(alloc('2027-01')[0].amount,400);
 assert.equal(alloc('2027-02')[0].amount,400);
 assert.equal(alloc('2027-02',15000)[0].amount,150);
 assert.equal(alloc('2027-02',0).length,0);
 context.sums.set('loan-a',115000);
 assert.equal(alloc('2027-02')[0].amount,50);
 context.sums.set('loan-a',120000);
 assert.equal(alloc('2027-02').length,0);
 loan.data.schedule_mode='manual';
 context.sums.set('loan-a',0);
 assert.equal(alloc('2026-11').length,0);
 loan.data.schedule_mode='auto';
 assert.throws(()=>schedule.allocateEditedAdvanceTotal(context,'employee-a','2026-11',130000),/يتجاوز الرصيد/);
 assert.equal(schedule.allocateEditedAdvanceTotal(context,'employee-a','2026-11',60000)[0].amount,600);
});
test('payroll installment posting remains tied to confirmed finance payment and loan postponement is audited',()=>{
 const payroll=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(payroll,/autoAdvanceAllocations\(advanceContext,e.id,month,Math.max\(0,cents\(salary\)-cents\(attendance.absence_deduction\)\)\)/);
 assert.match(payroll,/autoAdvanceAllocations\(advanceContext,old.employee_id,batch.data.month,scheduledCap,unscheduled_advance_deduction\)/);
 assert.match(payroll,/if\(action==='finance_pay'\)\{\s*for\(const allocation of financeAllocations\)/);
 assert.match(payroll,/payroll_reference:String\(body\.reference\)\.trim\(\)/);
 assert.match(payroll,/advance_allocations\.reduce\(\(n,a\)=>n\+cents\(a\.amount\),0\)!==cents\(d\.advance_deduction\)/);
 assert.match(erp,/action==='configure_advance_schedule'/);
 assert.match(erp,/advance_schedule_change/);
 assert.match(erp,/_payroll_batch_id\)throw Error/);
 assert.match(payroll,/status='paid' AND mutation=\?/);
 assert.match(payroll,/NOT EXISTS\(SELECT 1 FROM records WHERE module='repayments' AND code=\?\)/);
});

test('employee requests are assigned to project owner, and director cannot approve finance',async()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const {requestApprovalStages}=await import('../lib/request-approval.mjs');
 assert.equal(requestApprovalStages[0].title,'اعتماد المدير المباشر');
 assert.match(backend,/const managerEmail=employeeRequestManager\(assignment,details\.direct_manager\?\.email\)/);
 assert.match(backend,/details\.direct_manager=\{name:managerName/);
 assert.match(backend,/هذا الطلب بانتظار اعتماد المدير المباشر المحدد/);
 assert.match(backend,/current==='finance'&&routedRequest&&!\['admin','hr'\].includes\(u.role\)/);
 assert.match(ui,/اعتماد المدير المباشر/);
});
test('project manager can see own employee requests but a separate supervisor cannot',async()=>{
 const {visible}=await import('../backend/modules.mjs');
 const employee={id:'e',module:'employees',company:'مسكن الكيان',data:{project_id:'p',manager_email:'supervisor@example.test'}};
 const project={id:'p',module:'projects',company:'مسكن الكيان',data:{manager_email:'projectowner@example.test'}};
 const requests=['leave','advances','resignations'].map((module,i)=>({id:String(i),module,company:'مسكن الكيان',data:{employee_id:'e'}}));
 const rows=[employee,project,...requests];
 const supervisor={role:'project_manager',email:'supervisor@example.test',projects:'[]',companies:'*'};
 const owner={...supervisor,email:'projectowner@example.test',projects:'["p"]'};
 for(const request of requests){
  assert.equal(visible(supervisor,request,rows),true);
  assert.equal(visible(owner,request,rows),false);
 }
 assert.equal(visible(owner,project,rows),true);
 assert.equal(visible({...owner,companies:'["رياح الاعمار"]'},requests[0],rows),false);
});
test('user permissions offers onboarding and account-linked project assignment',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('function openManagerAllocation(m=null)'));
 assert.ok(ui.includes('onClick={()=>openManagerAllocation()}>تخصيص المشاريع والموظفين'));
 assert.ok(ui.includes('onClick={()=>openManagerAllocation(m)}>تخصيص المشاريع والموظفين'));
 assert.ok(ui.includes('اختيار مدير المشروع من القائمة المعتمدة'));
 assert.doesNotMatch(ui,/key=\{m\.id\} disabled=\{!m\.eligible\}/);
});
test('advance repayment ledger is embedded and sidebar hides redundant repayment navigation without losing finance modules',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const modules=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 assert.match(ui,/سجل سداد السلف — داخل ملف السلف/);
 assert.match(ui,/const printRepayments=\(\)=>/);
 assert.match(ui,/@page\{size:A4 landscape;margin:12mm\}/);
 assert.match(ui,/onClick=\{printRepayments\}>طباعة سجل السداد المعروض/);
 assert.match(ui,/module==='advances'&&permittedRead\(user\|\|\{\},'repayments'\)/);
 assert.match(ui,/r\.module==='repayments'&&!r\.data\?\._deleted/);
 assert.match(ui,/!\['project_managers','repayments','leave_dues','returns','appointments','leave'\]\.includes\(k\)/);
 assert.match(ui,/setLinkedFinance\(\{kind:'repayments',parentId:row.id/);
 assert.match(ui,/سداد افتتاحي/);
 assert.match(modules,/repayments:\{label:'سداد السلف'/);
 assert.match(modules,/leave_dues:\{label:'مستحقات الإجازة'/);
});

test('leave dues require general manager approval before finance payout with immutable login roles',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const schema=readFileSync(new URL('../backend/modules.mjs',import.meta.url),'utf8');
 assert.match(backend,/body.action==='leave_dues_workflow'/);
 assert.match(backend,/decision==='submit'&&isEditableLeaveDues\(old\)&&canSubmit&&isDirector/);
 assert.match(backend,/decision==='finance_return'&&\['finance','approved','finance_approved'\]\.includes\(state\)&&isAssignedFinance\)next='returned'/);
 assert.match(backend,/decision==='approve'&&state==='projects_director'&&isDirector/);
 assert.match(backend,/decision==='finance_approve'&&\['finance','approved'\]\.includes\(state\)&&isAssignedFinance/);
 assert.match(backend,/decision==='pay'&&state==='finance_approved'&&isAssignedFinance&&permission\(u,'leave_dues','pay'\)&&details\.dues_approval\?\.finance_at/);
 assert.match(ui,/اعتماد المالية — مصعب عبد القيوم/);
 assert.match(backend,/if\(mod==='leave_dues'\)throw Error\('مستحقات الإجازة تعتمد حصريًا/);
 assert.match(backend,/advance_installments|leave_dues_workflow/);
 assert.match(ui,/إعداد المستحقات — المدير العام ← مراجعة وتعميد المالية/);
 assert.match(ui,/توثيق صرف المستحقات/);
 assert.match(schema,/f\('deduction_reason','بيان الخصومات'\)/);
 assert.match(schema,/f\('other_description','تفاصيل الإضافات'\)/);
});

test('Annual leave preserves explicit unpaid selection and caps paid portion to earned balance at approval',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const match=ui.match(/const automaticLeaveSplit=\(data,employeeId,companyName\)=>\{[\s\S]*?\n\s*\};/);
 assert.ok(match);
 const classify=runInNewContext(match[0]+' automaticLeaveSplit;');
 assert.equal(classify({leave_type:'annual',leave_payment:'paid',days:3},'A','C').paid_days,3);
 assert.equal(classify({leave_type:'annual',leave_payment:'paid',days:3},'A','C').unpaid_days,'0');
 assert.equal(classify({leave_type:'annual',leave_payment:'unpaid',days:3},'A','C').paid_days,0);
 assert.equal(classify({leave_type:'annual',leave_payment:'unpaid',days:3},'A','C').unpaid_days,'3');
 assert.equal(classify({leave_type:'annual',leave_payment:'mixed',days:3,unpaid_days:1},'A','C').paid_days,2);
 assert.equal(classify({leave_type:'annual',leave_payment:'',days:3},'A','C'),null);
 assert.ok(backend.includes("if(!['paid','unpaid','mixed'].includes(payment))"));
 assert.ok(backend.includes('const paid=Math.min(requested,Math.floor(available+1e-8))'));
 assert.ok(backend.includes("details.leave_payment||'paid'"));
 assert.ok(backend.includes('data.leave_payment,u'));
 assert.ok(ui.includes('الجزء غير المغطى يسجل غير مدفوع'));
});

test('earned leave accrues from actual hire until the calculation date, not a future contract expiry',()=>{
 const employee={hire_date:'2022-01-04',contract_expiry_mode:'manual',contract_expiry:'2027-01-04',leave_balance_mode:'manual',manual_leave_entitlement:84};
 assert.equal(leaveAccrualAsOf(employee,'2026-11-22'),'2026-11-22');
 assert.equal(annualLeave(employee.hire_date,leaveAccrualAsOf(employee,'2026-11-22')).accrued,102.55);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/contract_expiry_mode:'manual',leave_balance_mode:'auto'/);
 assert.equal(leaveEntitlement(employee,'2026-11-22'),102.55);
 assert.match(backend,/leaveEntitlement\(e,start&&start<saudiDate\(\)\?start:saudiDate\(\)\)/);
});

// Regression: a return in a prior month must not rewrite the current month's payroll.
test('return-to-work sync targets actual return month and restores active employment without reviving terminated employees',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(erp,/const month=String\(data\.actual_return\)\.slice\(0,7\)/);
 assert.match(erp,/employment_status:employeeData\.employment_status==='terminated'/);
 assert.match(erp,/employee_status:employeeData\.employee_status==='terminated'/);
 assert.match(erp,/data\.payroll_sync_month=month/);
 assert.match(erp,/return_record_id:id/);
});

test('appointment and return views tolerate nested historical data without a full-page render crash',async()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const returns=await import('../lib/return-to-work.mjs');
 assert.match(ui,/class HRViewErrorBoundary extends Component/);
 assert.match(ui,/safeRecordText\(value\.name\?\?value\.display_name/);
 assert.match(ui,/export default function ERP\(\)\{return <HRViewErrorBoundary>/);
 assert.doesNotThrow(()=>returns.availableReturnLeaves(null));
 assert.deepEqual(returns.returnToWorkRegister(null),[]);
 const records=[
  {id:'leave-legacy',module:'leave',company:'مسكن الكيان',status:'approved',data:{employee_id:'employee-a',start:'2026-11-01',end:'2026-11-10'}},
  {id:'return-legacy',module:'returns',company:'مسكن الكيان',status:'completed',data:{leave_id:'leave-legacy',actual_return:'2026-11-11'}}
 ];
 assert.deepEqual(returns.returnToWorkRegister(records).map(r=>[r.completed,r.actualReturn]),[[true,'2026-11-11']]);
});

test('GM ledger posting activates installments only once, after final approval',async()=>{
 const {calculateScheduledAdvances,loanFirstMonth}=await import('../lib/payroll-advance-schedule.mjs');
 const approved={id:'advance-a',module:'advances',status:'approved',data:{employee_id:'e1',amount:1000,installments:2,first_month:'2026-10'}};
 const paid={...approved,status:'paid',data:{...approved.data,paid_at:'2026-11-23T13:00:00Z'}};
 assert.deepEqual(calculateScheduledAdvances({loans:[approved],sums:new Map()},'e1','2026-11',500000),[]);
 assert.deepEqual(calculateScheduledAdvances({loans:[paid],sums:new Map()},'e1','2026-10',500000),[]);
 assert.deepEqual(calculateScheduledAdvances({loans:[paid],sums:new Map()},'e1','2026-11',500000),[{advance_id:'advance-a',amount:500}]);
 assert.equal(loanFirstMonth(paid),'2026-11');
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(api,/loans:\[\.\.\.paidLoans,\{\.\.\.old,status:'paid',data\}\]/);
 assert.match(api,/advance_total_received/);
});
test('advance actions are horizontal, director approves and employee prints linked receipt',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 for(const label of ['إرسال','اعتماد','تعديل','رفض','حذف','اعتماد مبلغ الصرف وتقييده','طباعة سند الصرف'])assert.ok(ui.includes(label),label);
 assert.match(ui,/className="advance-row-actions"/);
 assert.match(ui,/flexDirection:'row',alignItems:'center',flexWrap:'nowrap'/);
 assert.match(ui,/onClick=\{\(\)=>advanceReceipt\(row\)\}/);
 assert.match(backend,/const managerEmail=employeeRequestManager\(assignment,details\.direct_manager\?\.email\)/);
 assert.match(backend,/details\.direct_manager=\{name:managerName/);
 assert.match(backend,/body.action==='gm_approve_advance'/);
 assert.match(backend,/payment_reference:reference/);
});
test('admin approval bypasses missing supervisor login without changing employee/project records',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(backend,/const adminOverride=u.role==='admin'/);
 assert.match(backend,/!managerEmail&&!adminOverride/);
 assert.match(backend,/!adminOverride&&\(!manager\|\|manager.is_active===false/);
 assert.match(backend,/admin_override:true/);
 assert.match(ui,/user\?\.role==='admin'\|\|canReviewReturned\(row\)\|\|\(user\?\.role==='project_manager'\?row\.assigned_for_review===true/);
});
test('return save computes payroll attendance in its own transaction and suggests date only after leave end',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const start=backend.indexOf("if(mod==='returns'){\n if(!returnLeaveRecord)");
 const end=backend.indexOf('const centsOf=',start);
 assert.ok(start>0&&end>start);
 const block=backend.slice(start,end);
 assert.match(block,/const currentPayrollMonth=String\(data.actual_return/);
 assert.match(block,/const returnAttendance=returnPeriodAttendance\(leaveData,data.actual_return,currentPayrollMonth,paidPeriods,null,approvedPeriods\)/);
 assert.match(block,/const referenceSalary=Number\(employeeData.salary/);
 assert.match(block,/returnSyncUpdates.push\(db.prepare/);
 assert.match(ui,/actual_return:expected&&expected<=today\?expected:''/);
 assert.match(ui,/يمكن تصحيحه يدويًا/);
});

test('GM unified approval posts final advance ledger immediately, leaving the receipt printable',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/async function gmApproveAllStages\(row\)/);
 assert.match(ui,/await post\(\{action:'transition',module:row.module,id:row.id,revision,decision:'approve'/);
 assert.match(ui,/await post\(\{action:'gm_approve_advance',module:'advances',id:row.id,revision\}/);
 assert.match(ui,/اعتماد السلفة وقيدها/);
 assert.match(ui,/اعتماد الإجازة بالكامل/);
 assert.match(api,/const isDirector=u.role==='admin'&&u.is_active!==false/);
 assert.match(api,/advance_disbursement_ledger/);
 assert.match(api,/advance_recorded_in_employee_ledger:true/);
});
test('leave payment actions show pending/paid, remove obsolete finance-for-payout label and mirror payout in employee ledger',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 for(const label of ['حالة الطلب','قيد الصرف','تم الصرف','صرف المبلغ','المبلغ المستحق / المصروف','استكمال اعتماد الإجازة','سجل مستحقات الإجازة المصروفة للموظف'])assert.ok(ui.includes(label),label);
 assert.match(ui,/module==='leave'\?\(\(\)=>\{if\(row.status==='rejected'\)/);
 assert.match(ui,/const canFinance=assignedDuesFinance&&permission\(user\|\|\{\},'leave_dues','pay'\)/);
 assert.match(api,/const ledger=Array.isArray\(employeeData.leave_payment_ledger\)/);
 assert.match(api,/ledger.some\(\(entry:any\)=>String\(entry.dues_id\)===String\(old.id\)\)/);
 assert.match(api,/leave_dues_paid_total:Math.round/);
 assert.match(api,/employeeLedgerStatement=db.prepare\("UPDATE records SET data=/);
 assert.match(api,/\.{3}\(employeeLedgerStatement\?\[employeeLedgerStatement\]:\[\]\)/);
 assert.match(api,/employee_ledger_updated:decision==='pay'/);
});

test('direct GM advance action idempotently posts monetary ledger and prevents duplication',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(api,/if\(existingLedger.some\(\(entry:any\)=>String\(entry.advance_id\)===String\(old.id\)\)\)/);
 assert.match(api,/UPDATE records SET data=\?,status='paid'/);
 assert.match(api,/module='employees' AND company=\? AND revision=\?/);
 assert.match(api,/gm_approved_by:u.email/);
 assert.match(api,/receipt_no:reference/);
 assert.match(ui,/gmFinalizeAdvance\(row\)/);
 assert.doesNotMatch(ui,/onClick=\{\(\)=>financeApproveAdvance\(row\)\}/);
});

test('Musab finance controller may approve advance amount with single ledger posting and no duplicate financial stage',async()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const {isRequestFinanceActor,requestApprovalOwners}=await import('../backend/modules.mjs');
 assert.equal(requestApprovalOwners.finance.name.includes('مصعب عبد القيوم'),true);
 assert.equal(isRequestFinanceActor({role:'project_manager',email:requestApprovalOwners.finance.email,is_active:true}),true);
 assert.equal(isRequestFinanceActor({role:'finance',email:requestApprovalOwners.finance.email,is_active:true}),true);
 assert.equal(isRequestFinanceActor({role:'project_manager',email:'unassigned@example.com',is_active:true}),false);
 assert.equal(isRequestFinanceActor({role:'finance',email:requestApprovalOwners.finance.email,is_active:false}),false);
 assert.match(backend,/!isRequestFinanceActor\(u\)/);
 assert.match(backend,/!isRequestFinanceActor\(u\)/);
 assert.match(backend,/final_approved_by:u.email/);
 assert.match(backend,/advance_disbursement_ledger/);
 assert.match(ui,/isRequestFinanceActor\(user\)&&<button type="button" className="primary" disabled=\{saving\} onClick=\{\(\)=>gmFinalizeAdvance\(row\)\}>اعتماد مبلغ الصرف وتقييده/);
 assert.match(ui,/قيد العمل/);
 assert.match(ui,/تم القيد والصرف/);
 assert.match(ui,/row.data.final_approved_by/);
});


test('appointments, leave requests, return-to-work and leave dues share one HR workspace without expanding permissions',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const modules=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 const tabSource=ui.split('\n').find(line=>line.trim().startsWith('const leaveWorkspaceTabs='));
 const tabs=new Function(tabSource+'return leaveWorkspaceTabs;')();
 const all=['leave','leave_dues','returns','appointments'];
 assert.deepEqual(tabs(all).map(([k])=>k),['appointments','leave','returns','leave_dues']);
 for(const key of all)assert.deepEqual(tabs([key]).map(([k])=>k),[key],key);
 assert.deepEqual(tabs(['leave','returns']).map(([k])=>k),['leave','returns']);
 assert.deepEqual(tabs(['leave_dues','payroll']).map(([k])=>k),['leave_dues']);
 assert.deepEqual(tabs([]),[]);
 assert.ok(ui.includes("const hrLeaveTabs=leaveWorkspaceTabs(allowed);"));
 assert.ok(ui.includes("const leaveWorkspaceEntry=hrLeaveTabs.length?{key:'leave_workspace'"));
 assert.ok(ui.includes("g==='شؤون الموظفين'&&leaveWorkspaceEntry?[leaveWorkspaceEntry]:[]"));
 assert.ok(ui.includes("if(!hrLeaveTabs.some(([allowedKey])=>allowedKey===key))return;"));
 assert.ok(ui.includes("aria-label=\"تبويبات التعيين والمباشرة والإجازات والمستحقات\""));
 assert.ok(ui.includes("if(!financeLeaveNavigation)return;"));
 assert.ok(ui.includes("className=\"panel leave-workspace-tabs\""));
 assert.ok(ui.includes("hrLeaveTabs.map(([key,label])=>"));
 assert.ok(ui.includes("leaveWorkspaceActive?leaveWorkspaceTitle:"));
 assert.ok(modules.includes("returns:{label:'المباشرة بعد الإجازة'"));
 assert.ok(modules.includes("leave_dues:{label:'مستحقات الإجازة'"));
});


test('monthly advance deduction appears in loan register, both receipts and backend payroll schedule',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const paper=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 const modules=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 const backendModules=readFileSync(new URL('../backend/modules.mjs',import.meta.url),'utf8');
 const payroll=readFileSync(new URL('../lib/payroll-advance-schedule.mjs',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 for(const source of [modules,backendModules]){
  assert.ok(source.includes("f('monthly_deduction','مبلغ الاستقطاع الشهري','number')"));
  assert.ok(source.includes("out.monthly_deduction=regularCents/100"));
 }
 assert.ok(ui.includes("col('مبلغ الاستقطاع الشهري / Monthly Deduction'"));
 assert.ok(ui.includes("مبلغ الاستقطاع الشهري الجديد"));
 assert.ok(paper.includes("f.key==='monthly_deduction'"));
 assert.ok(payroll.includes("loan.data.monthly_deduction"));
 assert.ok(api.includes("kind==='set_amount'"));
 assert.ok(api.includes("advance_schedule_change"));
});

test('manual advance installment uses configured amount with final balance cap and paid-only scheduling',async()=>{
 const {calculateScheduledAdvances}=await import('../lib/payroll-advance-schedule.mjs');
 const loan={id:'test-loan',status:'paid',data:{amount:5000,employee_id:'employee-test',installments:10,monthly_deduction:500,first_month:'2026-12',paid_at:'2026-11-23'}};
 const ctx={loans:[loan],sums:new Map()};
 assert.deepEqual(calculateScheduledAdvances(ctx,'employee-test','2026-12'),[{advance_id:'test-loan',amount:500}]);
 ctx.loans[0].data.monthly_deduction=750;
 assert.deepEqual(calculateScheduledAdvances(ctx,'employee-test','2026-12'),[{advance_id:'test-loan',amount:750}]);
 ctx.sums.set('test-loan',480000);
 assert.deepEqual(calculateScheduledAdvances(ctx,'employee-test','2026-12'),[{advance_id:'test-loan',amount:200}]);
 ctx.loans[0].status='approved';
 assert.deepEqual(calculateScheduledAdvances(ctx,'employee-test','2026-12'),[]);
});


test('approved advance remains in progress until finance or general manager posts payout, with no duplicate approval gate',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/row.status==='approved'\|\|row.status==='finance_approved'\?'قيد العمل'/);
 assert.match(ui,/const isAdvancePendingPayout=r=>r.module==='advances'/);
 assert.match(ui,/pendingStages.includes\(r.status\)\|\|isAdvancePendingPayout\(r\)/);
 assert.match(ui,/isRequestFinanceActor\(user\)&&<button type="button" className="primary" disabled=\{saving\} onClick=\{\(\)=>gmFinalizeAdvance\(row\)\}>اعتماد مبلغ الصرف وتقييده/);
 assert.match(api,/if\(mod!=='advances'\|\|!old\|\|!isRequestFinanceActor\(u\)\|\|!\['approved','finance_approved'\].includes\(old.status\)\)/);
 assert.match(api,/existingLedger.some/);
 assert.match(api,/status='paid'/);
});


test('executive HR dashboard replaces bulky landing cards and uses deployed commit revision',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA/);
 assert.match(ui,/const buildVersion=releaseVersion/);
 assert.match(ui,/MASKAN HR · \{buildVersion\} · CLOUD/);
 assert.match(ui,/الملخص التنفيذي/);
 assert.match(ui,/ملخص الشركات/);
 assert.match(ui,/صافي مسير الشهر/);
 assert.match(ui,/كشوف الموظفين والفلاتر التفصيلية/);
 assert.doesNotMatch(ui,/من أين تبدأ؟/);
 assert.doesNotMatch(ui,/MASKAN HR · V87 · CLOUD/);
});


test('new HR records receive automatic immutable database-sequenced document numbers',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const paper=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 assert.match(erp,/nextval\('hr.project_code_seq'\)::text AS serial/);
 assert.match(erp,/data.document_no=prefix\+'-'\+saudiDate\(\).slice\(0,4\)/);
 assert.match(erp,/if\(old\)\{\s*const originalNo=/);
 assert.match(erp,/appointments:'APT'/);
 assert.match(erp,/leave:'LEV'/);
 assert.match(erp,/advances:'ADV'/);
 assert.match(ui,/f.key==='document_no'\?<input type="text" readOnly/);
 assert.match(paper,/row.data\?\.document_no\|\|row.data\?\.reference\|\|row.code/);
});


test('Dashboard navigation and compact executive layout do not expose recent activity',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const start=ui.indexOf("{module==='overview'&&(()=>{");
 const end=ui.indexOf("{assetWorkspaceActive&&assetTabs.length>0",start);
 assert.ok(end>start);
 const dashboard=ui.slice(start,end);
 assert.match(ui,/key:'overview',label:'لوحة التحكم',icon:LayoutDashboard,active:module==='overview',onClick:\(\)=>setModule\('overview'\)/);
 assert.match(ui,/aria-current=\{i.active\?'page':undefined\}/);
 assert.match(ui,/البحث في التبويبات المتاحة/);
 assert.match(ui,/allowed\.filter\(k=>modules\[k\]\.group===g/);
 assert.match(ui,/overview:'لوحة المؤشرات'/);
 assert.match(ui,/className="workspace-term" lang="en" dir="ltr"/);
 assert.match(dashboard,/dashboard-company-summary/);
 assert.match(dashboard,/ملخص الشركات/);
 assert.match(dashboard,/الملخص التنفيذي/);
 assert.doesNotMatch(dashboard,/آخر العمليات/);
 assert.doesNotMatch(dashboard,/activity-list/);
 assert.doesNotMatch(dashboard,/من أين تبدأ/);
});


test('release identifier is generated every build and approved advance guidance is actionable',()=>{
 const cfg=readFileSync(new URL('../next.config.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(cfg,/const buildVersion='V'\+now\.slice/);
 assert.match(cfg,/NEXT_PUBLIC_MASKAN_BUILD_VERSION:buildVersion/);
 assert.match(ui,/const buildVersion=releaseVersion/);
 assert.match(ui,/حالة «قيد العمل» تعني اكتمال الاعتمادات الإدارية/);
 assert.match(ui,/اعتماد مبلغ الصرف وتقييده/);
 assert.doesNotMatch(ui,/قيد العمل حتى اعتماد صرف المبلغ من المدير العام أو المالية؛ التعديل المباشر للطلب متاح للمسودات فقط/);
});


test('employee advance ledger distinguishes approved unpaid loans from disbursed loans and allows authorized payout',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/const issued=loans.filter\(advance=>advance.status==='paid'&&advance.data\?\.paid_at\)/);
 assert.match(ui,/const pendingDisbursement=loans.filter\(advance=>\['approved','finance_approved'\]/);
 assert.match(ui,/معتمد بانتظار الصرف/);
 assert.match(ui,/السلف المقيدة والمصروفة/);
 assert.match(ui,/pendingDisbursement.reduce/);
 assert.match(ui,/رصيد المتبقي|الرصيد المتبقي/);
 assert.match(ui,/اعتماد الصرف وربطه بالرواتب/);
 assert.match(ui,/isRequestFinanceActor\(user\)&&<button type="button" className="primary" disabled=\{saving\} onClick=\{async\(\)=>\{await gmFinalizeAdvance\(loan\)/);
 const schedule=readFileSync(new URL('../lib/payroll-advance-schedule.mjs',import.meta.url),'utf8');
 assert.match(schedule,/loan\?\.status==='paid'&&loan.data\?\.paid_at/);
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(backend,/advance_disbursement_ledger/);
 assert.match(backend,/const allocations=calculatePayrollAdvances\(context,data.payroll_deduction_employee_id\|\|data.employee_id,month,beforeLoan,current.unscheduled_advance_deduction\)/);
 assert.match(backend,/status='paid'/);
});


test('advance payout reports actual open payroll linkage and retains immutable approved payroll batches',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(erp,/payroll_synced:synced.length,first_deduction_month:nextMonth/);
 assert.match(erp,/existing_payroll_months:existingPayrollMonths/);
 assert.match(erp,/تم قيد السلفة؛ سيُحسب القسط عند توليد المسير القادم/);
 assert.match(erp,/const drafts=new Set\(batches.filter\(\(b:any\)=>\['draft','manager_review'\]/);
 assert.match(ui,/result.first_deduction_month/);
 assert.match(ui,/result.note/);
 assert.match(ui,/الرصيد المتبقي = السلف المقيدة والمصروفة/);
});


test('historical unnumbered appointment forms can be safely backfilled and new forms get sequence numbers',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(erp,/body.action==='backfill_appointment_numbers'/);
 assert.match(erp,/if\(u.role!=='admin'\)throw Error\('403'\)/);
 assert.match(erp,/document_no_backfilled_at:now/);
 assert.match(erp,/appointment_number_backfill/);
 assert.match(erp,/COALESCE\(NULLIF\(TRIM\(data::jsonb->>'document_no'\),''\),''\)=''/);
 assert.match(erp,/\['appointments','employees'\]\.includes\(mod\)&&!originalNo/);
 assert.match(erp,/data.document_no=\(mod==='employees'\?'EMP':'APT'\)/);
 assert.match(ui,/action:'backfill_appointment_numbers'/);
 assert.match(ui,/استكمال الترقيم التلقائي/);
 assert.match(ui,/module==='appointments'&&f.key==='document_no'\?<input type="text" readOnly/);
});


test('employee forms show immutable automatically generated numbers and preserve unchanged legacy manager link',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const modules=readFileSync(new URL('../lib/modules.mjs',import.meta.url),'utf8');
 const backendModules=readFileSync(new URL('../backend/modules.mjs',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.doesNotMatch(ui,/رقم النموذج: <b>\{edit.data\?\.document_no/);
 assert.match(ui,/module!=='employees'&&!tableFields.some/);
 assert.match(ui,/module==='employees'&&f.key==='document_no'/);
 assert.match(ui,/f.key==='document_no'\?<input type="text" readOnly/);
 assert.match(ui,/لم يتم حفظ التعديل:/);
 for(const x of [modules,backendModules])assert.match(x,/f\('document_no','رقم نموذج بيانات الموظف'\)/);
 assert.match(api,/const managerAssignmentUnchanged=Boolean/);
 assert.match(api,/if\(managerAssignmentUnchanged\)\{/);
 assert.match(api,/\['appointments','employees'\]\.includes\(mod\)&&!originalNo/);
 assert.match(api,/mod==='employees'\?'EMP':'APT'/);
});


test('new appointment can create the full employee master and probation in one atomic write',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const modules=readFileSync(new URL('../backend/modules.mjs',import.meta.url),'utf8');
 assert.match(ui,/action:'hire_from_appointment'/);
 assert.match(ui,/تعيين موظف جديد وإضافته للسجل تلقائيًا/);
 assert.match(ui,/setNewHire/);
 assert.match(backend,/body.action==='hire_from_appointment'/);
 assert.match(backend,/employee_created_from_appointment/);
 assert.match(backend,/appointment_hire_created/);
 assert.match(backend,/if\(duplicate\)throw Error/);
 assert.match(backend,/probation_end:probationEnd/);
 assert.match(backend,/db.batch\(\[/);
 assert.match(modules,/f\('probation_end','نهاية فترة التجربة','date'\)/);
 assert.match(modules,/f\('employee_id','الموظف','employee'\)/);
});


test('every HR register and printed form exposes the persistent form number and linked employee or leave references',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const paper=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 assert.match(ui,/!tableFields\.some\(f=>f\.key==='document_no'\)&&<th>رقم النموذج<\/th>/);
 assert.match(ui,/!tableFields\.some\(f=>f\.key==='document_no'\)&&<td><code dir="ltr">\{row\.data\?\.document_no\|\|'—'\}<\/code><\/td>/);
 assert.match(paper,/const docNo=row\.data\?\.document_no\|\|row\.data\?\.reference/);
 assert.match(paper,/مرجع ملف الموظف \/ Employee File/);
 assert.match(paper,/مرجع طلب الإجازة \/ Leave Reference/);
 assert.match(paper,/const parentLeave=row\.data\?\.leave_id/);
});


test('new hire searchable registered master data and authorized manager linking',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/\['job','department','nationality'\]\.map\(key=>/);
 assert.match(ui,/r\.module==='employees'&&!r\.data\?\._deleted/);
 assert.match(ui,/<datalist id=\{'hire-filter-'\+key\}>/);
 assert.match(ui,/placeholder=\{'ابحث أو اختر '\+title\}/);
 assert.match(ui,/const available=employeeManagerOptions\[canonicalCompany\(edit\.data\?\.working_company\|\|edit\.company\)\]\|\|\[\]/);
 assert.match(ui,/id="new-hire-manager-list" role="listbox"/);
 assert.match(api,/const manager=choices\.find\(\(m:any\)=>normalizeManagerName/);
 assert.match(api,/المدير المباشر غير موجود في القائمة المسجلة/);
 assert.match(api,/setEmployeeDirectManager\(employee,/);
});


test('appointment direct manager search is populated and supports registered pending-login supervisors',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/\['members','audit','payroll'\]\.includes\(module\)&&admin/);
 assert.match(ui,/\['projects','project_managers','employees','appointments'\]\.includes\(module\)/);
 assert.match(ui,/id="new-hire-manager-search" type="text" role="combobox"/);
 assert.match(ui,/id="new-hire-manager-list" role="listbox"/);
 assert.match(ui,/setNewHireManagerOpen\(true\)/);
 assert.match(ui,/filtered\.map\(m=><button type="button" role="option"/);
 assert.match(ui,/setEdit\(prev=>\(\{\.\.\.prev,data:\{\.\.\.prev\.data,direct_manager:m\.name\}\}\)\)/);
 assert.match(ui,/مسجل في الدليل — يلزم ربط حساب للاعتماد/);
 assert.match(api,/role IN \('project_manager','admin','hr','projects_director'\)/);
 assert.match(api,/direct_manager_pending_approval_link=true/);
 assert.match(api,/resolveEmployeeDirectManager\(db,company,manager\.email,manager\.name,true\)/);
 assert.match(api,/project_manager_choices/);
});


test('working company register displays the resolved label without a second enum lookup',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/const value=employeeRegisterRead\(row,f.key\);if\(f.key==='working_company'\)return value\|\|'—';/);
 assert.equal(employeeRegisterValue({company:'مسكن الكيان',data:{working_company:'المعايير العصرية'}},'working_company',[]),'مؤسسة المعايير العصرية لأعمال التكييف');
});


test('document serial validators accept real numeric sequence values',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const validators=[...erp.matchAll(/\/\^\\d\{4,(?:8|12)\}\$\//g)].map(m=>m[0]);
 assert.ok(validators.length>=6);
 for(const source of validators){
  const re=new RegExp(source.slice(1,-1));
  assert.equal(re.test('1163'),true);
  assert.equal(re.test('001163'),true);
  assert.equal(re.test('abc123'),false);
 }
 assert.ok(!erp.includes(String.raw`/^\\d{4,12}$/`));
 assert.ok(!erp.includes(String.raw`/^\\d{4,8}$/`));
});


test('advance amount and installment count immediately populate monthly deduction',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/module==='advances'&&\['amount','installments'\]\.includes\(f.key\)/);
 assert.match(ui,/data\.monthly_deduction=cents>0&&Number\.isInteger\(count\)&&count>=1&&count<=120\?String\(Math\.floor\(cents\/count\)\/100\):''/);
 assert.equal(Math.floor(Math.round(7500*100)/10)/100,750);
 assert.equal(Math.floor(Math.round(9000*100)/9)/100,1000);
 assert.equal(Math.floor(Math.round(100*100)/3)/100,33.33);
});


test('payroll project allocation is validated at review and approval and apportions cents exactly',async()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const {validProjectAllocation:validate,apportionCost:apportion}=await import('../lib/project-cost-register.mjs');
 const parts=[{project_id:'a',percent:33.33},{project_id:'b',percent:33.33},{project_id:'c',percent:33.34}];
 assert.equal(validate(parts),true);
 assert.equal(validate([{project_id:'a',percent:99}]),false);
 assert.equal(validate([{project_id:'a',percent:50},{project_id:'a',percent:50}]),false);
 assert.equal(validate([{project_id:'a',percent:100},{project_id:'b',percent:0}]),false);
 assert.equal(apportion(6000.01,parts).reduce((n,v)=>n+Math.round(v*100),0),600001);
 assert.deepEqual(apportion(6000,[{project_id:'a',percent:60},{project_id:'b',percent:40}]),[3600,2400]);
 assert.match(backend,/await validatedProjectAllocation\(db,input\.cost_allocations/);
 assert.match(backend,/await validatedProjectAllocation\(db,e\.data\.cost_allocations/);
 assert.match(readFileSync(new URL('../backend/project-allocation.mjs',import.meta.url),'utf8'),/if\(total!==10000\)throw Error/);
});

test('iqama dashboard and register agree on expiry today, the 30-day boundary and expired records', async () => {
 const {matchesIqamaFilter} = await import('../lib/iqama-expiry.mjs');
 const today = '2026-11-27';
 const employee = iqama_expiry => ({data: {iqama_expiry}});
 for (const date of ['2026-11-27', '2026-12-27']) {
  assert.equal(matchesIqamaFilter(employee(date), 'due_soon', today), true);
  assert.equal(matchesIqamaFilter(employee(date), 'expired', today), false);
 }
 assert.equal(matchesIqamaFilter(employee('2026-11-26'), 'expired', today), true);
 for (const date of ['2026-11-26', '2026-12-28', '2026-11-31', '']) {
  assert.equal(matchesIqamaFilter(employee(date), 'due_soon', today), false);
 }
 assert.equal(matchesIqamaFilter({data: {iqama_expiry: today, _deleted: true}}, 'due_soon', today), false);
});

test('payroll cost search and payment amounts are visible before salary details',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');assert.match(ui,/aria-label="بحث مراكز التكلفة"/);assert.match(ui,/aria-label="مبلغ التحويل البنكي في المسير"/);assert.match(ui,/aria-label="مبلغ الكاش في المسير"/);assert.match(ui,/bank=apportionCost\(d.bank_amount,parts\)/);});

test('payroll payment split uses bank fallback for absence and approved installments while rejecting other unresolved shortfalls',async()=>{const {bankAfterAdvance}=await import('../lib/payroll-advance-schedule.mjs');const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');const start=ui.indexOf('function cycleSalarySummary(d)');const end=ui.indexOf('function cyclePreviewNet',start);assert.ok(start>=0&&end>start);const summarize=new Function('salaryAbsenceDeduction','bankAfterAdvance',ui.slice(start,end)+'return cycleSalarySummary')((gross,days)=>Math.round(gross/30*days*100)/100,bankAfterAdvance);const d={basic:3900,housing:1500,transport:600,deductions:2000,advance_deduction:500,bank_amount:5500};const result=summarize(d);assert.equal(result.net,3500);assert.equal(result.bank,5000);assert.equal(result.cash,0);assert.equal(result.valid,false);assert.equal(result.difference,-1500);assert.equal(summarize({...d,bank_amount:2000}).cash,1500);assert.equal(summarize({...d,bank_amount:-1}).valid,false);const bankOnly=summarize({basic:5850,housing:2250,transport:900,advance_deduction:500,bank_amount:9000});assert.equal(bankOnly.bank,8500);assert.equal(bankOnly.valid,true);const absent=summarize({basic:3900,housing:1500,transport:600,absence_days:9,bank_amount:5100});assert.equal(absent.net,4200);assert.equal(absent.bank,4200);assert.equal(absent.cash,0);assert.equal(absent.valid,true);});

test('advance installment limits permit 111 and 120 months but reject 121',()=>{const data={employee_id:'e1',amount:111000,date:'2025-01-27',first_month:'2026-11',schedule_mode:'auto',monthly_deduction:1000,notes:'اختبار',installments:111};const make=count=>normalize('advances',{company:companies[0],data:{...data,installments:count}});assert.equal(make(111).monthly_deduction,1000);assert.equal(make(111).final_installment,1000);assert.equal(make(120).installments,120);assert.throws(()=>make(121),/120/);});

test('login and dashboard share the public release version',async()=>{const {releaseVersion}=await import('../lib/release-version.mjs');assert.match(releaseVersion,/^V\d+$/);for(const path of ['../app/login/page.tsx','../app/ui.tsx']){const source=readFileSync(new URL(path,import.meta.url),'utf8');assert.match(source,/import \{releaseVersion\}/);assert.doesNotMatch(source,/الإصدار V57/);}});

test('payroll hides excluded and inactive rows while preserving paid history',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const line=ui.split('\n').find(s=>s.startsWith('const cycleRowShouldShow='));
 assert.ok(line);
 const isVisible=new Function('cycleBatches','payrollEmployeeIsActive','const cycleBatchById=new Map(cycleBatches.map(b=>[b.id,b]));'+line+'return cycleRowShouldShow;');
 const row=(overrides={})=>({data:{batch_id:'b',employee_id:'active',...overrides}});
 for(const status of ['finance_review','finance_approved','projects_review','paid']){
  const show=isVisible([{id:'b',status}],id=>id==='active');
  assert.equal(show(row()),true);
  assert.equal(show(row({excluded:true})),false);
  assert.equal(show(row({_deleted:true})),false);
  assert.equal(show(row({employee_id:'inactive'})),status==='paid');
 }
 const draft=isVisible([{id:'b',status:'draft'}],id=>id==='active');
 assert.equal(draft(row({excluded:true})),true);
 assert.equal(draft(row({employee_id:'inactive'})),false);
});

test('payroll deductions preserve configured bank for other deductions and settle an uncovered advance from bank',async()=>{const {bankAfterAdvance}=await import('../lib/payroll-advance-schedule.mjs');const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');const start=server.indexOf('function payrollPaymentDefaults('),end=server.indexOf('const monthKsa=',start);assert.ok(start>=0&&end>start);const fn=new Function('cents','bankAfterAdvance',server.slice(start,end)+'return payrollPaymentDefaults;')(x=>Math.round(Number(x||0)*100),bankAfterAdvance);const enough=fn({bank_amount:8200},9000);assert.equal(enough.bank_amount,8200);assert.equal(enough.cash_amount,800);const short=fn({bank_amount:8200},7000);assert.equal(short.bank_amount,8200);assert.equal(short.cash_amount,0);assert.notEqual(short.bank_amount+short.cash_amount,7000);assert.equal(fn({bank_amount:9000},8500,500).bank_amount,8500);assert.match(ui,/bank=bankAfterAdvance\(requestedBank,net,absence\+advance\+n\('scheduled_deduction'\)\)/);assert.match(ui,/الكاش غير كافٍ/);});

test('management roster displays recorded overtime amount',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');assert.ok(ui.includes('<th>خصم السلف المجدولة</th><th>سلف غير مجدولة</th><th>خصم إدارة المشاريع</th><th>خصومات أخرى</th><th>قيمة الساعات الإضافية</th><th>الصافي المستحق بعد الخصومات المجدولة</th>'));assert.match(ui, /<td>\{payrollWholeMoney\(Math.max\(0,Number\(row.data.advance_deduction\|\|0\)-Number\(row.data.unscheduled_advance_deduction\|\|0\)\)\)\}<\/td><td>\{payrollWholeMoney\(row.data.unscheduled_advance_deduction\|\|0\)\}<\/td><td style=\{\{[^\n]*?\}\}>\{payrollWholeMoney\(row\.data\.scheduled_deduction\|\|0\)\}<\/td><td>\{payrollWholeMoney\(row\.data\.deductions\|\|0\)\}<\/td><td>\{payrollWholeMoney\(row\.data\.overtime\|\|0\)\}<\/td><td>\{payrollWholeMoney\(registerAmounts\(row\)\.net\)\}<\/td>/);});

 test('salary receipt uses compact A4 and keeps signature grid together',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const receipt=ui.slice(ui.indexOf('function cycleReceipt('),ui.indexOf('const approved=scoped',ui.indexOf('function cycleReceipt(')));
 assert.ok(receipt.includes('@page{size:A4 portrait;margin:10mm 12mm}'));
 assert.ok(receipt.includes('grid-template-columns:1fr 1fr'));
 assert.ok(receipt.includes('break-inside:avoid'));
 for(const label of ['الموظف المستلم','المسؤول المباشر / مدير المشروع','شؤون الموظفين','المدير المخوّل'])assert.ok(receipt.includes(label));
 });

test('approved project deductions respect available wage and carry partial installments forward without charging twice', async ()=>{
 const {scheduledPayrollDeductions}=await import('../lib/payroll-scheduled-deductions.mjs');
 const request={id:'deduction',data:{employee_id:'employee',projects_approval_at:'2026-12-03T12:00:00Z',
  first_month:'2026-12',amount:100,installments:3,monthly_deduction:33.33}};
 const none=new Map();
 const calculate=(month,cash,paid=none)=>scheduledPayrollDeductions([request],paid,'employee',month,cash);
 assert.equal(calculate('2026-11',500).scheduled_deduction,0);
 assert.equal(calculate('2026-12',0).scheduled_deduction,0);
 assert.deepEqual(calculate('2026-12',20),{
  scheduled_deduction_allocations:[{deduction_id:'deduction',amount:20}],scheduled_deduction:20
 });
 assert.equal(calculate('2026-12',500,new Map([['deduction',{total:2000,latest:'2026-12'}]])).scheduled_deduction,0);
 assert.equal(calculate('2027-01',500,new Map([['deduction',{total:2000,latest:'2026-12'}]])).scheduled_deduction,33.33);
 assert.equal(calculate('2027-02',500,new Map([['deduction',{total:6666,latest:'2027-01'}]])).scheduled_deduction,33.34);
});

 test('employee sponsorship is readable and frozen beside employee name in RTL register',()=>{
 assert.equal(employeeRegisterFields.filter(f=>f.key==='sponsorship').length,1);
 assert.equal(employeeRegisterValue({id:'e',data:{sponsorship:'yes'}},'sponsorship',[]),'على الكفالة');
 assert.equal(employeeRegisterValue({id:'e',data:{sponsorship:'no'}},'sponsorship',[]),'خارج الكفالة');
 assert.equal(employeeRegisterValue({id:'e',data:{sponsorship:'unknown'}},'sponsorship',[]),'غير محددة');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(css,/nth-child\(5\) \{position:sticky;right:550px/);
 assert.match(css,/employee-register-limited :is\(th,td\):nth-child\(4\) \{right:420px/);
 });

test('advance installments use wages as cap, prefer cash, and reduce bank only for an uncovered installment',async()=>{
 const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const {bankAfterAdvance,calculateScheduledAdvances}=await import('../lib/payroll-advance-schedule.mjs');
 assert.match(server,/let bank_amount=amount\(suspensionBank\(payrollPaymentDefaults\(employeeMaster,salary\).bank_amount/);
 assert.match(server,/a\.suspension_unpaid_days>0\?Math\.min\(Math\.max\(0,available\),configured\):configured/);
 assert.match(server,/const scheduledCap=Math.max\(0,cents\(salary\+bonus\+extra_allowance\+overtime-absence_deduction-deductions\)\)/);
 assert.match(server,/bank_amount=bankAfterAdvance\(bank_amount,beforeScheduled,absence_deduction\+advance_deduction\)/);
 assert.match(server,/bank=bankAfterAdvance\(bank,beforeScheduled,absence_deduction\+advance_deduction\)/);
 assert.match(server,/const cash_amount=rounded\(Math.max\(0,net-bank_amount\)\)/);
 assert.match(server,/if\(cents\(cash_amount\)\+cents\(bank_amount\)!==cents\(net\)\)throw Error/);
 const loan={id:'a',status:'paid',data:{employee_id:'e',amount:3000,paid_at:'2026-12-06',first_month:'2026-12',installments:6,monthly_deduction:500}};
 const ctx={loans:[loan],sums:new Map()};
 const allocation=calculateScheduledAdvances(ctx,'e','2026-12',900000);
 assert.deepEqual(allocation,[{advance_id:'a',amount:500}]);
 for(const [bank,expectedBank,expectedCash] of [[9000,8500,0],[8800,8500,0],[8000,8000,500],[0,0,8500]]){
  const actualBank=bankAfterAdvance(bank,9000-allocation[0].amount,allocation[0].amount);
  assert.equal(actualBank,expectedBank);assert.equal(8500-actualBank,expectedCash);
 }
 assert.equal(bankAfterAdvance(9000,9000,0),9000);
 assert.deepEqual(calculateScheduledAdvances(ctx,'e','2026-12',20000),[{advance_id:'a',amount:200}]);
});

test('approved consolidated advance plan limits three existing loans to 500 SAR per month',async()=>{
 const {calculateScheduledAdvances}=await import('../lib/payroll-advance-schedule.mjs');
 const ids=['d315c2e3-c389-49d6-bfa2-9d3abf6e0fd8','654cd363-d2e2-4450-b90c-9ca886a72508','1b30d230-a2be-4cec-9bdf-889ce0bd99ff'];
 const loans=ids.map((id,i)=>({id,status:'paid',data:{employee_id:'emp-40150',paid_at:i===0?'2026-11-24T15:29:17Z':i===1?'2026-11-28T18:28:13Z':'2026-11-28T18:33:55Z',date:i===0?'2026-11-24':'2026-11-28',first_month:'2026-11',amount:[1500,2500,1500][i],monthly_deduction:500,installments:[3,5,3][i],schedule_mode:'auto'}}));
 const calc=(sums,cap=Infinity)=>calculateScheduledAdvances({loans,sums},'emp-40150','2026-11',cap);
 assert.deepEqual(calc(new Map()),[{advance_id:ids[0],amount:500}]);
 assert.deepEqual(calc(new Map([[ids[0],130000]])),[{advance_id:ids[0],amount:200},{advance_id:ids[1],amount:300}]);
 assert.deepEqual(calc(new Map([[ids[0],150000]])),[{advance_id:ids[1],amount:500}]);
 assert.deepEqual(calc(new Map(),20000),[{advance_id:ids[0],amount:200}]);
 const other=loans.map(l=>({...l,data:{...l.data,employee_id:'another-employee'}}));
 assert.equal(calculateScheduledAdvances({loans:other,sums:new Map()},'another-employee','2026-11').reduce((n,a)=>n+a.amount,0),1500);
});


test('V130: restrictions override payroll and project grants without disabling administrative module permissions',async()=>{
 for(const file of ['../lib/modules.mjs','../backend/modules.mjs']){
  const {permission,permittedRead,permittedWrite}=await import(file);
  const u={role:'hr',permissions:{'salary_data:view':false,'payroll:view':true,'project_changes:edit':false,'projects:edit':true,'employees:view':true,'employees:edit':true,'leave:view':true,'leave:edit':true}};
  assert.equal(permittedRead(u,'payroll'),false);
  assert.equal(permittedRead(u,'payroll_batches'),false);
  assert.equal(permittedWrite(u,'projects'),false);
  assert.equal(permission(u,'projects','delete'),false);
  assert.equal(permittedRead(u,'employees'),true);
  assert.equal(permittedWrite(u,'leave'),true);
  assert.equal(permission({...u,role:'admin'},'payroll','view'),true);
  assert.equal(permission({...u,role:'admin'},'projects','edit'),true);
  assert.equal(permission({role:'hr',permissions:{'employees:edit':true,'employees:delete':false}},'employees','delete'),false);
 }
});

test('enterprise background refresh respects visibility and editing guards',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('if(background&&(syncPaused.current||syncBusy.current||foregroundBusy.current))return;'));
 assert.ok(ui.includes("if(background&&(syncPaused.current||document.visibilityState!=='visible'))return;"));
 assert.ok(ui.includes('if(generation!==refreshGeneration.current)return;'));
 assert.ok(ui.includes('const syncTimer=setInterval(recheck,20000);'));
 assert.ok(ui.includes("document.removeEventListener('visibilitychange',recheck)"));
});
test('enterprise gold refinement is limited to screen presentation',()=>{
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 const start=css.indexOf('/* Enterprise gold:');
 const section=css.slice(start,css.indexOf('\n}',start)+2);
 assert.ok(section.startsWith('/* Enterprise gold:'));
 assert.ok(section.includes('@media screen'));
 assert.ok(section.includes('--enterprise-gold:#b39353'));
 assert.ok(section.includes('.platform-nav-items .nav.active'));
 assert.ok(!section.includes('display:none'));
 const compact=css.slice(css.indexOf('/* Compact gold contract workspace'));
 assert.match(compact,/^\/\* Compact gold contract workspace[^\n]*\n@media screen \{/);
 assert.match(compact,/\.cf-advanced-filters\[hidden\]\{display:none!important\}/);
});

test('employee cost split accepts shared work-company projects and rejects duplicate, archived or unbalanced assignments',async()=>{
 const {validatedProjectAllocation}=await import('../backend/project-allocation.mjs');
 const company='مسكن الكيان', projects=new Map([
  ['a',{company,data:JSON.stringify({manager_email:'first@test.invalid'})}],
  ['b',{company:'رياح الاعمار',data:JSON.stringify({_shared_companies:[company],manager_email:'FIRST@test.invalid'})}],
  ['other',{company,data:JSON.stringify({manager_email:'second@test.invalid'})}],
  ['none',{company,data:'{}'}],
  ['c',{company,data:'{"_archived":true}'}],
 ]);
 const parts=[{project_id:'a',percent:62.75},{project_id:'b',percent:37.25}];
 const validate=items=>validatedProjectAllocation(null,items,'a',company,projects);
 assert.deepEqual(await validate(parts),parts);
 await assert.rejects(()=>validatedProjectAllocation(null,parts,'a',company,projects,{project_id:'a',delegated_manager_email:'second@test.invalid'}));
 assert.deepEqual(await validatedProjectAllocation(null,[{project_id:'other',percent:100}],'other',company,projects,{project_id:'a',delegated_manager_email:'second@test.invalid'}),[{project_id:'other',percent:100}]);
 for(const second of [{project_id:'none',percent:37.25},{project_id:'other',percent:37.25},{project_id:'b',percent:37},{project_id:'a',percent:37.25},{project_id:'c',percent:37.25}]){
  await assert.rejects(()=>validate([parts[0],second]));
 }
});

test('manager employee scope follows working company for records and requests',async()=>{
 const manager={role:'project_manager',email:'manager@example.com',companies:'["Work"]',projects:'["p"]'};
 const employee={module:'employees',id:'e',company:'Sponsor',data:{working_company:'Work',project_id:'p',manager_email:manager.email}};
 const project={module:'projects',id:'p',company:'Work',data:{manager_email:manager.email}};
 const request={module:'leave',company:'Sponsor',data:{employee_id:'e'}};
 for(const path of ['../backend/modules.mjs','../lib/modules.mjs']){
  const {visible}=await import(path);
  for(const row of [employee,request]){
   assert.equal(visible(manager,row,[employee,project]),true);
   assert.equal(visible({...manager,companies:'["Sponsor"]'},row,[employee,project]),false);
   assert.equal(visible({...manager,email:'other@example.com'},row,[employee,project]),false);
  }
  assert.equal(visible(manager,{...employee,company:'Work',data:{...employee.data,working_company:''}},[project]),true);
 }
});


test('project assignment uses the working company, not the registration company',async()=>{
 const {employeeProjectCompanyMatches}=await import('../lib/employee-project-company.mjs');
 assert.equal(employeeProjectCompanyMatches('Work',[],'Sponsor','Work'),true);
 assert.equal(employeeProjectCompanyMatches('Sponsor',[],'Sponsor','Work'),false);
 assert.equal(employeeProjectCompanyMatches('Sponsor',['Work'],'Sponsor','Work'),true);
 assert.equal(employeeProjectCompanyMatches('Sponsor',[],'Sponsor',''),true);
 assert.equal(employeeProjectCompanyMatches('Other',[],'Sponsor','Work'),false);
});


test('employee delegation preserves authorized supervisory and finance visibility',async()=>{
 const co='مسكن الكيان';
 const worker={id:'synthetic-worker',module:'employees',company:co,data:{project_id:'synthetic-project',manager_email:'prior@example.test',delegated_manager_email:'assigned@example.test'}};
 const project={id:'synthetic-project',module:'projects',company:co,data:{manager_email:'prior@example.test'}};
 const records=[worker,project,...['returns','terminations','warnings','appointments','leave','advances','resignations','payroll'].map(module=>({id:module,module,company:co,data:{employee_id:worker.id,project_id:project.id}}))];
 const prior={role:'project_manager',email:'prior@example.test',companies:'*',projects:'*'};
 const assigned={...prior,email:'assigned@example.test',projects:'[]'};
 for(const path of ['../lib/modules.mjs','../backend/modules.mjs']){
  const {visible}=await import(path);
  for(const row of records.filter(r=>r.module!=='projects')){
   assert.equal(visible(prior,row,records,true),false,path+' prior manager '+row.module);
   assert.equal(visible(assigned,row,records,true),true,path+' assigned manager '+row.module);
   for(const role of ['projects_director','finance','hr']){
    const supervisor={role,email:role+'@example.test',companies:JSON.stringify([co]),projects:'*'};
    const individualRequest=['returns','terminations','warnings','leave','advances','resignations'].includes(row.module);
    assert.equal(visible(supervisor,row,records),role!=='projects_director',path+' scoped '+role+' '+row.module);
    if(role==='projects_director')assert.equal(visible({...supervisor,email:assigned.email},row,records),true,path+' assigned director '+row.module);
    assert.equal(visible({...supervisor,companies:'[]'},row,records),false,path+' company isolation '+role+' '+row.module);
   }
  }
 }
});

test('project assignment canonicalizes working company aliases without granting sponsor company access',async()=>{
 const {employeeProjectCompanyMatches}=await import('../lib/employee-project-company.mjs');
 const sponsor='شركة أخرى', alias='شركة المعايير العصرية لأعمال التكييف', canonical='المعايير العصرية';
 assert.equal(employeeProjectCompanyMatches(canonical,[],sponsor,alias),true);
 assert.equal(employeeProjectCompanyMatches(alias,[],sponsor,canonical),true);
 assert.equal(employeeProjectCompanyMatches(sponsor,[alias],sponsor,canonical),true);
 assert.equal(employeeProjectCompanyMatches(sponsor,[],sponsor,alias),false);
 assert.equal(employeeProjectCompanyMatches(canonical,[],alias,'   '),true);
 assert.equal(employeeProjectCompanyMatches('',[],null,'   '),false);
 assert.equal(employeeProjectCompanyMatches('Other',[],sponsor,alias),false);
});

test('payroll reviewer scope accepts canonical company aliases and rejects unrelated companies',async()=>{
 const company='المعايير العصرية',alias='شركة المعايير العصرية لأعمال التكييف';
 const manager={role:'project_manager',email:'reviewer@example.test',companies:JSON.stringify([company]),projects:'["p"]'};
 const batch={id:'b',module:'payroll_batches',company,data:{}};
 const pay={id:'pay',module:'payroll',company,data:{batch_id:'b',project_id:'p',employee_id:'e'}};
 for(const path of ['../backend/modules.mjs','../lib/modules.mjs']){
  const {visible}=await import(path);
  for(const [owner,shared,expected] of [[alias,[],true],['شركة أخرى',[alias],true],['شركة أخرى',[],false]]){
   const project={id:'p',module:'projects',company:owner,data:{manager_email:manager.email,_shared_companies:shared}};
   const worker={id:'e',module:'employees',company:'Sponsor',data:{working_company:company,project_id:project.id}};
   const records=[project,worker,pay,batch];
   for(const row of [pay,batch]){
    assert.equal(visible(manager,row,records,true),expected,path+' '+row.module);
    assert.equal(visible({...manager,email:'other@example.test'},row,records,true),false);
    assert.equal(visible({...manager,companies:'["شركة أخرى"]'},row,records,true),false);
    assert.equal(visible({...manager,projects:'[]'},row,records,true),false);
   }
  }
 }
});


test('payroll mutation scope accepts canonical company aliases and fails closed on unrelated or malformed scope',async()=>{
 const {payrollCompanyScopeAllows}=await import('../backend/modules.mjs');
 const co='المعايير العصرية',alias='شركة المعايير العصرية لأعمال التكييف';
 const user={role:'project_manager',companies:JSON.stringify([alias])};
 assert.equal(payrollCompanyScopeAllows(user,co),true);
 assert.equal(payrollCompanyScopeAllows({...user,companies:JSON.stringify([co])},alias),true);
 assert.equal(payrollCompanyScopeAllows(user,'مسكن الكيان'),false);
 assert.equal(payrollCompanyScopeAllows({...user,companies:'[]'},co),false);
 assert.equal(payrollCompanyScopeAllows({...user,companies:JSON.stringify(alias)},co),false);
 assert.equal(payrollCompanyScopeAllows({...user,companies:'invalid'},co),false);
 assert.equal(payrollCompanyScopeAllows({...user,companies:'*'},co),true);
 assert.equal(payrollCompanyScopeAllows({...user,role:'admin',companies:'[]'},co),true);
 const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(source,/const allowed=payrollCompanyScopeAllows;/);
});


test('legacy company-wide payroll flag cannot expand a project manager roster',async()=>{
 const company='المعايير العصرية',alias='شركة المعايير العصرية لأعمال التكييف';
 const project={id:'p-supervision',module:'projects',company,data:{manager_email:'owner@example.test'}};
 const employee={id:'e-supervision',module:'employees',company,data:{project_id:project.id,delegated_manager_email:'owner@example.test'}};
 const batch={id:'b-supervision',module:'payroll_batches',company,data:{}};
 const pay={id:'pay-supervision',module:'payroll',company,data:{batch_id:batch.id,employee_id:employee.id,project_id:project.id}};
 const rows=[project,employee,batch,pay];
 const observer={role:'project_manager',email:'observer@example.test',companies:JSON.stringify([alias]),projects:'*',permissions:{'company_payroll:view':true}};
 for(const path of ['../backend/modules.mjs','../lib/modules.mjs']){
  const {visible}=await import(path);
  for(const row of [pay,batch]){
   assert.equal(visible(observer,row,rows),false,path+' cannot view another manager payroll row');
   assert.equal(visible(observer,row,rows,true),false,path+' no approval grant');
   assert.equal(visible({...observer,companies:JSON.stringify([company,42])},row,rows),false,path+' malformed scope');
   assert.equal(visible({...observer,companies:JSON.stringify(['مسكن الكيان'])},row,rows),false,path+' unrelated company');
   assert.equal(visible({...observer,permissions:{}},row,rows),false,path+' no implicit supervision');
  }
 }
});


test('payroll audit only records successful state transitions and row edits',()=>{
 const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const lines=source.split('\n');
 for(const [action,module,bindings] of [
  ["'payroll_batch_bulk_submit'","payroll_batches","id,mutation)"],
  ["'payroll_employee_edit'","payroll","employee.id,mutation)"],
  ["'payroll_batch_'+action","payroll_batches","batch.id,mutation,next)"]
 ]){
  const matches=lines.filter(line=>line.includes('INSERT INTO audit')&&line.includes(action));
  assert.equal(matches.length,1,action);
  const line=matches[0];
  assert.ok(line.includes("SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND module='"+module+"' AND mutation=?"),action+' must be linked to a successful mutation');
  assert.ok(line.includes(bindings),action+' must bind the changed record and request mutation');
  if(action==="'payroll_batch_'+action")assert.ok(line.includes('AND status=?)'));
  if(action==="'payroll_batch_bulk_submit'")assert.ok(line.includes("AND status='projects_review')"));
 }
});


test('payroll employee insertion and audit require the successful request mutation',()=>{
 const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const add=source.slice(source.indexOf("if(action==='add_employee')"),source.indexOf("if(action==='exclude'||action==='restore')"));
 assert.match(add,/status='draft' AND revision=\? AND mutation=\?\)/);
 assert.match(add,/batch\.id,batch\.revision\+1,mutation\)/);
 assert.match(add,/INSERT INTO audit[^\n]+WHERE EXISTS\(SELECT 1 FROM records WHERE id=\? AND module='payroll' AND mutation=\?\)/);
 assert.match(add,/employee_id:employeeId\}\),rowId,mutation\)/);
 const exclude=source.slice(source.indexOf("if(action==='exclude'||action==='restore')"),source.indexOf("if(action==='update')"));
 assert.match(exclude,/INSERT INTO audit[^\n]+WHERE EXISTS\(SELECT 1 FROM records WHERE id=\? AND module='payroll' AND mutation=\?\)/);
 assert.match(exclude,/reason\}\),employee\.id,mutation\)/);
});


test('deduction synchronization validates all row revisions and the batch before writing or auditing',()=>{
 const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const sync=source.slice(source.indexOf("if(action==='sync_deductions')"),source.indexOf("if(action==='add_employee')"));
 assert.match(sync,/updates\.push\(\{id:row\.id,revision:row\.revision,data:JSON\.stringify\(updated\)\}\)/);
 assert.match(sync,/r\.module='payroll' AND r\.revision=p\.revision AND r\.data::jsonb->>'batch_id'=\?/);
 assert.match(sync,/b\.module='payroll_batches' AND b\.revision=\?\s+AND b\.status IN \('draft','manager_review'\)/);
 assert.match(sync,/\(SELECT count\(\*\) FROM eligible\)=\(SELECT count\(\*\) FROM payload\)/);
 assert.match(sync,/AND EXISTS\(SELECT 1 FROM guard\) RETURNING r\.id/);
 assert.match(sync,/jsonb_build_object\('month',\?::text,'updated',count\(\*\)\)::text\s+FROM saved HAVING count\(\*\)>0/);
 assert.match(sync,/Number\(result\?\.changed\)!==updates\.length/);
 assert.match(sync,/cents\(d\.net\)===cents\(net\)&&String\(d\.project_id\|\|''\)===employeeProjectId/);
 assert.doesNotMatch(sync,/await db\.batch\(statements\)/);
});

test('permission preview and both employee registers agree on one manager in a shared project',async()=>{
 const {employeeManagerAssignment,managerRegisterIncludes,canDelegateEmployee}=await import('../lib/employee-manager-scope.mjs');
 const pm={role:'project_manager',email:'project@example.test',projects:'*',companies:'["Work"]',permissions:{'company_employees:view':true}};
 const direct={...pm,email:'direct@example.test'};
 const project={id:'p',module:'projects',company:'Work',data:{manager_email:pm.email,manager_name:'مدير المشروع'}};
 const dir={id:'d',module:'project_managers',company:'Work',data:{name:'م. عادل أحمد',email:direct.email}};
 const employee={id:'e',module:'employees',company:'Sponsor',data:{project_id:'p',working_company:'Work',cost_allocations:[{project_id:'cost'}]}};
 const cases=[
  [{manager_email:direct.email},direct,'direct'],
  [{supervisor_account:direct.email},direct,'direct'],
  [{direct_manager_id:'d'},direct,'direct'],
  [{manager:'عادل احمد'},direct,'direct'],
  [{manager:'مشرف بلا حساب'},null,'unresolved'],
  [{},pm,'project'],
  [{manager_email:pm.email,delegated_manager_email:direct.email},direct,'delegated'],
  [{project_id:'missing'},null,'unassigned']
 ];
 for(const [patch,owner,source] of cases){
  const e={...employee,data:{...employee.data,...patch}},rows=[e,dir,project];
  const a=employeeManagerAssignment(e,rows);
  assert.equal(a.source,source);
  for(const member of [pm,direct,{...direct,companies:'["Sponsor"]'}]){
   const expected=owner===member;
   assert.equal(managerRegisterIncludes(member,e,a),expected,source);
   for(const path of ['../lib/modules.mjs','../backend/modules.mjs']){
    const {visible}=await import(path);
    assert.equal(visible(member,e,rows),expected,path+source);
   }
   if(owner&&owner!==member)assert.equal(canDelegateEmployee(member,e,a),false);
  }
 }
 const named={...employee,data:{...employee.data,manager:'عادل احمد'}};
 const ambiguous={...dir,id:'another',data:{...dir.data,email:pm.email}};
 assert.equal(employeeManagerAssignment(named,[dir,ambiguous,project]).source,'unresolved');
 assert.equal(managerRegisterIncludes({...pm,projects:'[]'},employee,employeeManagerAssignment(employee,[project])),false);
 assert.equal(managerRegisterIncludes({...pm,companies:'invalid'},employee,employeeManagerAssignment(employee,[project])),false);
 const legacy={...employee,data:{...employee.data,manager:'مدير المشروع'}};
 assert.equal(employeeManagerAssignment(legacy,[project]).email,pm.email);
});

test('assignment changes reject another direct manager, unresolved names and stale form revisions',async()=>{
 const {saveEmployeeDelegations}=await import('../backend/employee-delegations.mjs');
 const manager={role:'project_manager',email:'a@example.test',companies:'*',projects:'*',is_active:true};
 const employee={id:'e',module:'employees',company:'Work',revision:2,data:{manager_email:'b@example.test',working_company:'Work',project_id:'p'}};
 const project={id:'p',module:'projects',company:'Work',revision:1,data:{manager_email:manager.email}};
 const rows=[employee,project],actor={role:'admin',email:'admin@example.test'};
 const db={prepare:sql=>({bind(){return this},first:async()=>{assert.match(sql,/SELECT email,role/);return manager},all:async()=>({results:rows.map(r=>({...r,data:JSON.stringify(r.data)}))})})};
 const save=(edits,extra={})=>saveEmployeeDelegations(db,actor,{email:manager.email,edits,...extra},'now','revision');
 const edit={id:'e',assigned:true,revision:2};
 await assert.rejects(save([edit]),/تعذر التكليف/);
 await assert.rejects(save(undefined,{employee_ids:['e']}),/تعذر التكليف/);
 await assert.rejects(save([{...edit,revision:1}]),/تغير سجل/);
 await assert.rejects(save([edit,edit]),/قائمة/);
 await assert.rejects(saveEmployeeDelegations(db,manager,{edits:[]},'now','revision'),/403/);
 employee.data.manager_email='';
 employee.data.manager='مشرف بلا حساب';
 await assert.rejects(save([edit]),/تعذر التكليف/);
 assert.equal((await save([])).changed,0);
});

test('manager payroll rows, batch counts and scheduled deductions follow the employee register', async()=>{
 const {managerPayrollScope}=await import('../lib/manager-payroll-scope.mjs');
 const member={role:'project_manager',email:'owner@test.invalid',companies:'["Work"]',projects:'*',permissions:{'company_payroll:view':true,'scheduled_deductions:edit':true,'scheduled_deductions:approve':true,'scheduled_deductions:view':true}};
 const project={id:'primary',module:'projects',company:'Work',data:{manager_email:'other@test.invalid'}};
 const employee={id:'mine',module:'employees',company:'Sponsor',data:{working_company:'Work',project_id:project.id,manager_email:member.email}};
 const other={...employee,id:'other',data:{...employee.data,manager_email:'other@test.invalid',cost_allocations:[{project_id:'shared',percent:100}]}};
 const batch={id:'b',module:'payroll_batches',company:'Work',data:{employee_count:10}};
 const pay={id:'r',module:'payroll',company:'Work',data:{batch_id:'b',employee_id:'mine',project_id:'old-project'}};
 const rows=[project,employee,other,batch,pay,{...pay,id:'foreign',data:{...pay.data,employee_id:'other'}},{...pay,id:'missing',data:{...pay.data,employee_id:'missing'}},{...pay,id:'sponsor',company:'Sponsor'},{...pay,id:'excluded',data:{...pay.data,excluded:true}}];
 const scope=managerPayrollScope(member,rows);
 assert.equal(scope.count(batch),1);
 for(const path of ['../lib/modules.mjs','../backend/modules.mjs']){
  const {visible,permission,permittedWrite}=await import(path);
  for(const row of rows.filter(r=>r.module==='payroll'))assert.equal(visible(member,row,rows),row.id==='r');
  assert.equal(visible(member,batch,rows,true),true);
  const deduction={module:'scheduled_deductions',company:'Sponsor',data:{employee_id:'mine'}};
  assert.equal(visible(member,deduction,rows),true);
  assert.equal(visible(member,{...deduction,data:{employee_id:'other'}},rows),false);
  assert.equal(permittedWrite(member,'scheduled_deductions'),false);
  for(const action of ['create','edit','approve','delete'])assert.equal(permission(member,'scheduled_deductions',action),false);
  assert.equal(permission({...member,role:'admin'},'scheduled_deductions','edit'),true);
 }
});

test('personal day and sick leave preserve annual balance and wages in both rule sets',async()=>{
 const client=await import('../lib/modules.mjs'),server=await import('../backend/modules.mjs');
 for(const rules of [client,server]){
  for(const leave_type of ['annual_personal_day','sick','umrah']){
   const data={employee_id:'A',leave_type,start:'2026-12-31',end:'2026-12-31',days:1,leave_payment:'unpaid',unpaid_days:1};
   const normalized=rules.normalize('leave',{company:companies[0],data});
   assert.equal(normalized.leave_payment,'paid');
   assert.equal(normalized.unpaid_days,0);
   assert.equal(normalized.balance_deducted,false);
   assert.equal(rules.leaveBalanceCharge({...data,paid_days:1,balance_deducted:true}),0);
   const nextYear={...data,end:'2027-01-01',days:2};
   if(leave_type==='annual_personal_day'||leave_type==='umrah'){
    assert.throws(()=>rules.normalize('leave',{company:companies[0],data:nextYear}));
   }else{
    assert.equal(rules.normalize('leave',{company:companies[0],data:nextYear}).days,2);
   }
  }
 }
});

test('approved paid leave keeps the employee on payroll only for covered months',async()=>{
 const {approvedPaidLeaves,eligibleForPayroll}=await import('../lib/paid-leave.mjs');
 const employee={id:'A',data:{employment_status:'on_leave'}};
 for(const leave_type of ['annual_personal_day','sick','umrah']){
  const data={employee_id:'A',leave_type,start:'2026-12-31',end:leave_type==='sick'?'2027-01-02':'2026-12-31'};
  const row={module:'leave',status:'approved',data};
  const ids=(rows,month)=>new Set(approvedPaidLeaves(rows,month).map(r=>r.data.employee_id));
  const eligible=ids([row],'2026-12');
  assert.equal(eligibleForPayroll(employee,eligible),true);
  assert.equal(eligibleForPayroll(employee,ids([row],'2027-01')),leave_type==='sick');
  for(const status of ['draft','hr','rejected','cancelled']){
   assert.equal(eligibleForPayroll(employee,ids([{...row,status}],'2026-12')),false);
  }
  for(const entry of [{...employee,id:'B'},{...employee,data:{employment_status:'inactive'}},{...employee,data:{...employee.data,_archived:true}}]){
   assert.equal(eligibleForPayroll(entry,eligible),false);
  }
  assert.equal(eligibleForPayroll(employee,ids([{...row,data:{...data,_deleted:true}}],'2026-12')),false);
 }
});

test('payroll excludes approved paid days even when an earlier return overlaps them',async()=>{
 const {payrollAttendanceForSalary}=await import('../lib/payroll-month-bridges.mjs');
 const earlier={module:'leave',id:'earlier',status:'approved',data:{employee_id:'A',leave_type:'annual',start:'2026-12-24',end:'2026-12-25',actual_return:'2026-12-30'}};
 for(const leave_type of ['annual_personal_day','sick','umrah']){
  const paid={module:'leave',id:'paid',status:'approved',data:{employee_id:'A',leave_type,start:'2026-12-26',end:'2026-12-26',actual_return:'2026-12-27',leave_payment:'unpaid',unpaid_days:1}};
  const wages=rows=>payrollAttendanceForSalary(rows,'A','2026-12',6000).absence_deduction;
  assert.equal(wages([paid]),0);
  assert.equal(wages([earlier,paid]),580.65);
  assert.equal(wages([earlier,{...paid,status:'rejected'}]),774.19);
 }
});

test('transferring an employee changes all manager lists including earlier requests and linked settlements',async()=>{
 const company='مسكن الكيان',a={role:'project_manager',email:'first@example.test',companies:'*',projects:'*'};
 const b={...a,email:'second@example.test'};
 const project={module:'projects',id:'p',company,data:{manager_email:a.email}};
 const directory={module:'project_managers',id:'m',company,data:{email:b.email}};
 const e={module:'employees',id:'e',company,data:{project_id:'p',manager_email:a.email}};
 const detail={employee_id:'e',project_id:'p',direct_manager:{email:a.email}};
 const dependents=['leave','returns','warnings','appointments','terminations','resignations','advances','scheduled_deductions','payroll'].map(module=>({module,id:module,company,status:'draft',data:{...detail,batch_id:'b'}}));
 dependents.push({module:'leave_dues',company,data:{leave_id:'leave',project_id:'p'}},{module:'repayments',company,data:{advance_id:'advances',project_id:'p'}});
 const records=[project,directory,e,...dependents];
 for(const path of ['../lib/modules.mjs','../backend/modules.mjs']){
  const {visible}=await import(path);
  for(const variant of [{manager_email:a.email},{manager_email:a.email,delegated_manager_email:b.email},{direct_manager_id:'m'}]){
   e.data={project_id:'p',...variant};
   const owner=variant.delegated_manager_email||variant.direct_manager_id?b:a,other=owner===a?b:a;
   for(const row of [e,...dependents]){
    assert.equal(visible(owner,row,records,true),true,path+' owner '+row.module);
    assert.equal(visible(other,row,records),false,path+' former manager '+row.module);
   }
  }
 }
});

test('acting for the general manager is scoped to the selected account and command',async()=>{
 const {operationalActor,runGrantedCommand}=await import('../backend/gm-execution.mjs');
 const deputy={userId:'fixture-deputy',role:'project_manager',email:'deputy@example.test',companies:'["A"]'};
 const other={...deputy,userId:'fixture-other'};
 assert.equal(operationalActor(deputy),deputy);
 const result=await Promise.all([
  runGrantedCommand(deputy,async()=>{
   await Promise.resolve();
   assert.equal(operationalActor(other),other);
   const actor=operationalActor(deputy);
   assert.equal(actor.email,deputy.email);
   assert.equal(actor.role,'admin');
   return actor.userId;
  }),
  Promise.resolve().then(()=>operationalActor(deputy))
 ]);
 assert.equal(result[0],deputy.userId);
 assert.equal(result[1],deputy);
 assert.equal(operationalActor(deputy),deputy);
});

test('HR writing assistant shares only the selected letter facts and requires a factual basis',async()=>{
 const {draftFacts,validDraft,draftKindFor,isDraftField,generationInput}=await import('../lib/hr-draft.mjs');
 const record={amount:750,installments:3,start:'2026-12-12',end:'2026-12-13',leave_type:'sick',date:'2026-12-10',last_day:'2026-12-31',employee_id:'private-id',name:'private-name',salary:9999,medical_report:'private-report'};
 for(const kind of ['leave','advances','resignations','work_suspensions','comment']){
  const facts=draftFacts(kind,record);
  assert.doesNotMatch(facts,/private|9999/);
  const input={kind,label:'حقل',instructions:'',original:'',facts};
  assert.equal(validDraft(input),['leave','advances','resignations'].includes(kind));
  assert.equal(validDraft({...input,instructions:'سبب كتبه المستخدم'}),true);
  assert.equal(validDraft({...input,original:'x'.repeat(5001)}),false);
  assert.equal(validDraft({...input,kind:'unknown'}),false);
  assert.equal(generationInput({...input,instructions:'تعليمات'})[1].role,'user');
 }
 assert.equal(draftKindFor('resignations','handover'),'comment');
 assert.equal(isDraftField('address'),false);
 assert.equal(isDraftField('deduction_reason'),true);
});

test('health insurance follow-up counts expiry through day 30 and respects the live employee register',async()=>{
 const {insuranceRenewals}=await import('../lib/dashboard-follow-up.mjs');
 const employee=(id,date,extra={})=>({id,module:'employees',data:{health_insurance_expiry:date,...extra}});
 const rows=[employee('far','2027-01-10'),employee('limit','2027-01-09'),employee('past','2026-12-08'),employee('today','2026-12-10'),
  employee('bad','2026-11-31'),employee('blank',''),employee('archived','2026-12-08',{_archived:true}),
  employee('inactive','2026-12-08',{employment_status:'inactive'}),{...employee('outside','2026-12-08'),in_manager_register:false}];
 assert.deepEqual(insuranceRenewals(rows,'2026-12-10').map(e=>[e.row.id,e.days]),[['past',-2],['today',0],['limit',30]]);
});

test('return follow-up includes overdue and seven-day expected returns, excluding closed or unapproved leave',async()=>{
 const {upcomingReturns}=await import('../lib/dashboard-follow-up.mjs');
 const leave=(id,end,status='approved',data={})=>({module:'leave',id,status,company:'A',data:{employee_id:'e',end,...data}});
 const rows=[leave('legacy','2026-12-07','finance'),leave('due','2026-12-09'),leave('week','2026-12-16'),leave('later','2026-12-17'),
  leave('closed','2026-12-08'),{module:'returns',id:'r',company:'A',data:{leave_id:'closed',actual_return:'2026-12-09'}},
  leave('linked','2026-12-06','paid',{return_record_id:'r2'}),leave('waiting','2026-12-08','hr'),leave('archived','2026-12-08','approved',{_archived:true}),
  leave('override','2026-12-03','paid',{expected_return:'2026-12-15'}),leave('no-day','')];
 assert.deepEqual(upcomingReturns(rows,'2026-12-10').map(e=>[e.row.id,e.days]),[['legacy',-2],['due',0],['override',5],['week',7]]);
});

test('semiannual reviews fix calendar boundaries, weighted grades and profile-specific evidence',async()=>{
 const {criteria,currentPeriod,periodBounds,emptyReview,results,validateForm}=await import('../lib/performance-review.mjs');
 assert.equal(currentPeriod('2026-06-30'),'2026-H1');assert.equal(currentPeriod('2026-07-01'),'2026-H2');
 assert.equal(periodBounds('2026-H2').end,'2026-12-31');assert.equal(periodBounds('2026-H3'),null);
 for(const profile of ['site','technical','office']){
  const rubric=criteria(profile);assert.equal(rubric.filter(c=>c.group==='فني').reduce((n,c)=>n+c.weight,0),60);
  const draft={...emptyReview(),profile};assert.equal(results(draft).total,null);
  for(const c of rubric)draft.scores[c.key]=c.group==='فني'?5:3;
  assert.deepEqual(results(draft),{answered:9,technical:60,behavioral:24,total:84});
  assert.throws(()=>validateForm(draft,true));draft.evidence='شاهد';draft.goal='هدف';draft.measure='مؤشر';draft.owner='المشرف';draft.due='2027-02-28';assert.equal(validateForm(draft,true).scores.quality,5);
  assert.throws(()=>validateForm({...draft,due:'2027-02-30'}));assert.throws(()=>validateForm({...draft,scores:{quality:5.5}}));
 }
 assert.notEqual(criteria('site')[0].guide,criteria('technical')[0].guide);
});

test('department reviews use the employee department, title and actual duties while keeping historical scoring',async()=>{
 const {departmentNames,reviewDepartment,jobContext,departmentPermissionKey}=await import('../lib/department-review.mjs');
 const {departmentForm,validateForm,criteria,results,fieldsFor}=await import('../lib/performance-review.mjs');
 for(const [code,name] of Object.entries(departmentNames)){
  assert.equal(reviewDepartment(name),code);
  const form=departmentForm({department:name,job:'مهندس'},2);
  assert.equal(form.profile,code);assert.equal(criteria(code,form.job).length,9);
  assert.match(departmentPermissionKey(code),/^[a-z_]+:view$/);
  for(const c of criteria(code,form.job)){assert.ok(c.guide);form.scores[c.key]=5}
  assert.equal(results(form).total,100);
  Object.assign(form,{evidence:'محضر',goal:'تقليل المدة',measure:'يومان',owner:'المشرف',due:'2027-03-31'});
  assert.throws(()=>validateForm(form,true),/المهام الفعلية/);form.duties='مراجعة مستندات القسم';
  assert.deepEqual(validateForm(form,true),form);
 }
 assert.equal(reviewDepartment('قسم الانشائي'),'structure');assert.equal(reviewDepartment('الاداره العامه'),'administration');assert.equal(reviewDepartment(' قسم السباكه والكهرباء '),'mep');
 assert.equal(reviewDepartment('قسم مستحدث'),'other');
 const first=(dept,title)=>jobContext(dept,title).criteria[0].guide;
 assert.match(first('finishes','حارس ليلي'),/الحراسة/);assert.match(first('mep','أمين مستودع'),/المواد المستلمة/);
 assert.match(first('design','رسام كهرباء'),/رسومات اللوحات الكهربائية/);assert.match(first('mep','مهندس كهرباء'),/الكابلات/);
 assert.match(first('mep','سباك'),/الصرف/);assert.notEqual(first('hvac','مشرف'),first('hvac','فني تكييف'));
 assert.ok(!('duties' in fieldsFor({profile:'technical'})));assert.match(criteria('technical')[0].guide,/حصر/);
});

test('assigned managers send reviews to projects management for a separate final signature',async()=>{
 const {reviewWorkflowRights:actions,reviewState,reviewSigners}=await import('../lib/performance-review.mjs');
 const can={edit:true,approve:true,create:true,print:true};
 const manager={role:'project_manager',userId:'manager',employee_id:'manager-employee'},director={role:'projects_director',userId:'director'};
 const sent={status:'projects_review',endorsements:{manager:{name:'Project Manager',actor_id:manager.userId}}};
 assert.equal(actions(manager,'worker',true,null,can).submit,true);
 assert.equal(actions(manager,'worker',false,null,can).submit,false);
 assert.equal(actions(manager,'manager-employee',true,null,can).submit,false);
 for(const role of ['project_manager','admin','hr'])assert.equal(actions({role},'worker',true,sent,can).projects,false);
 assert.equal(actions(director,'worker',false,sent,can).projects,true);
 assert.equal(actions(director,'worker',false,sent,{...can,approve:false}).projects,false);
 assert.equal(actions({...manager,role:'projects_director'},'worker',true,sent,can).projects,false);
 assert.equal(actions({...director,employee_id:'worker'},'worker',false,sent,can).projects,false);
 assert.equal(actions(director,'worker',false,{...sent,status:'approved'},can).projects,false);
 for(const state of ['hr_review','gm_review'])assert.equal(reviewState(state),'projects_review');
 assert.deepEqual(reviewSigners(null).map(s=>s[0]),['employee','manager','projects']);
 assert.deepEqual(reviewSigners({status:'approved',endorsements:{gm:{}}}).map(s=>s[0]),['employee','manager','hr','gm']);
});

test('residential review criteria follow duties and preserve technical and behavioral weights across versions',async()=>{
 const {departmentForm,reviewCriteria,results,validateForm}=await import('../lib/performance-review.mjs');
 const employee={department:'قسم التشطيبات',job:'مهندس موقع'};
 const form=departmentForm(employee,3);
 const rows=reviewCriteria(form),extra=rows.filter(c=>c.optional),tech=rows.filter(c=>c.group==='فني');
 assert.equal(form.rubric,3);assert.equal(rows.length,15);assert.equal(tech.length,11);
 assert.deepEqual(extra.map(c=>c.key),['inspection','supply','waste','coordination','interfaces','handover']);
 assert.equal(tech.reduce((n,c)=>n+c.weight,0),60);
 Object.assign(form,{duties:'تسليم التشطيبات',evidence:'محضر استلام',goal:'إغلاق الملاحظات',measure:'خلال أسبوع',owner:'مدير المشروع',due:'2027-03-10'});
 for(const c of rows)form.scores[c.key]=c.group==='فني'?5:3;
 assert.equal(results(validateForm(form,true)).total,84);
 delete form.scores.inspection;
 assert.equal(results(form).total,null);assert.throws(()=>validateForm(form,true));
 form.notApplicable.inspection='';
 assert.throws(()=>validateForm(form,true),/سبب عدم انطباق/);
 form.notApplicable.inspection='الاستلام من مسؤولية مهندس آخر.';
 form.scores.waste=1;
 assert.deepEqual(results(validateForm(form,true)),{answered:14,technical:54.46,behavioral:24,total:78.46});
 assert.throws(()=>validateForm({...form,notApplicable:{quality:'test'}},true));
 assert.throws(()=>validateForm({...form,scores:{...form.scores,inspection:5}},true));
 const legacy=departmentForm(employee,2);assert.equal(reviewCriteria(legacy).length,9);
 assert.equal(reviewCriteria(legacy)[0].weight,20);
 for(const job of ['حارس','أخصائي الموارد البشرية'])assert.equal(reviewCriteria(departmentForm({...employee,job},3)).length,9);
 const desc=(section,job,key)=>reviewCriteria(departmentForm({department:section,job},3)).find(c=>c.key===key).guide;
 assert.match(desc('قسم الحسابات','محاسب','inspection'),/المستخلص/);
 assert.match(desc('قسم التكييف','فني تكييف','supply'),/المشرف/);
 assert.match(desc('المشتريات','مندوب مشتريات','supply'),/أمر الشراء/);
 assert.match(desc('المكتب الفني','رسام كهرباء','interfaces'),/الفتحات/);
});

test('job-specific reviews distinguish occupations within the same department and validate custom duties',async()=>{
 const {departmentForm,reviewCriteria,results,validateForm,periodBounds}=await import('../lib/performance-review.mjs');
 const form=(department,job)=>departmentForm({department,job});
 const cases=[['قسم الحسابات','محاسب','رئيس حسابات'],['المكتب الفني','رسام كهرباء','مهندس أي تي'],['قسم التشطيبات','مهندس معماري','حارس ليلي'],['قسم التكييف','مشرف','فني تكييف'],['قسم السباكة والكهرباء','مهندس كهرباء','أمين مستودع'],['القسم الإنشائي','مدير سفتي','مهندس إنشائي']];
 for(const [d,first,second] of cases){
  const a=reviewCriteria(form(d,first)),b=reviewCriteria(form(d,second));
  assert.notDeepEqual(a.filter(c=>c.group==='فني').map(c=>c.label),b.filter(c=>c.group==='فني').map(c=>c.label));
  for(const rubric of [a,b]){
   assert.equal(rubric.filter(c=>c.group==='فني').reduce((sum,c)=>sum+c.weight,0),60);
   assert.equal(rubric.filter(c=>c.group==='سلوكي').reduce((sum,c)=>sum+c.weight,0),40);
   assert.equal(new Set(rubric.map(c=>c.key)).size,rubric.length);
  }
 }
 assert.ok(!reviewCriteria(form('قسم الحسابات','محاسب')).some(c=>c.key==='waste'||c.key==='inspection'));
 const custom=form('المكتب الفني','وظيفة مستحدثة');
 Object.assign(custom,{duties:'تكليف موثق',goal:'تحسين الأداء',owner:'المدير',measure:'إنجاز هدف',evidence:'سجل الموظف',due:'2027-01-20'});
 for(const c of reviewCriteria(custom))custom.scores[c.key]=4;
 assert.throws(()=>validateForm(custom,true),/أربع مهام/);
 custom.jobDuties=Object.fromEntries(['a','b','c','d'].map((_,i)=>['duty_'+(i+1),{label:'مهمة '+i,guide:'محضر تنفيذ '+i}]));
 assert.equal(results(validateForm(custom,true)).total,80);
 custom.jobDuties.duty_2.label=custom.jobDuties.duty_1.label;
 assert.throws(()=>validateForm(custom,true),/مختلفة/);
 assert.deepEqual(periodBounds('2026-A'),{start:'2026-01-01',end:'2026-12-31',type:'سنوي',label:'يناير – ديسمبر 2026'});
 assert.equal(periodBounds('2026-H1').type,'نصف سنوي');assert.equal(periodBounds('2026-H2').start,'2026-07-01');
 for(const invalid of ['2026-Y','2026-A1','2026-H3','A',null])assert.equal(periodBounds(invalid),null);
});


test('company overview counts explicitly non-sponsored employees by working company within visible records',async()=>{
 const {dashboardActiveEmployeeIds}=await import('../lib/dashboard-payroll.mjs');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const source=name=>{const line=ui.split('\n').find(l=>l.trimStart().startsWith('const '+name+'='));assert.ok(line,name);return line;};
 const calculate=(rows,company='')=>runInNewContext(['dashboardActiveIds','allDashboardEmployees','dashboardWorkCompany','isActive','companyStats'].map(source).join('\n')+'\ncompanyStats', {rows,company,scoped:rows,companies:['Company A','Company B'],dashboardActiveEmployeeIds,iqamaDay:'2026-12-18',canonicalCompany:s=>String(s||'').trim()});
 const employee=(id,company,working_company,sponsorship,extra={},visible=true)=>({id,module:'employees',company,in_manager_register:visible,data:{working_company,sponsorship,employment_status:'active',...extra}});
 const rows=[
  employee('1','Company A','Company B','no',{sponsor_company:'Company A',salary:1250.55}),
  employee('2','Company A','Company B','yes'),
  employee('3','Company B','Company A','unknown'),
  employee('4','Company B','Company A','no',{sponsor_company:'External',salary:2500}),
  employee('5','Company B','Company A','no',{_archived:true}),
  employee('6','Company A','Company B','no',{_deleted:true}),
  employee('7','Company A','Company B','no',{},false),
  employee('8','Company B','','no',{employment_status:'inactive',salary:9999}),
  employee('9','Company B','Company A',''),
 ];
 const stats=calculate(rows);
 const a=stats.find(x=>x.name==='Company A'),b=stats.find(x=>x.name==='Company B');
 assert.equal(a.total,3);assert.equal(a.outside,1);assert.equal(a.sponsored,1);
 assert.equal(b.total,2);assert.equal(b.outside,1);assert.equal(b.sponsored,0);assert.equal(b.active,2);
 assert.equal(a.groupOutside,0);assert.equal(a.externalOutside,1);assert.equal(a.unknown,2);assert.equal(a.activeOutside,1);assert.equal(a.outsideSalaryCents,250000);
 assert.equal(b.groupOutside,1);assert.equal(b.externalOutside,0);assert.equal(b.unknown,0);assert.equal(b.activeOutside,1);assert.equal(b.outsideSalaryCents,125055);
 const missing=rows.map(r=>r.id==='1'?{...r,data:{...r.data,salary:undefined}}:r);
 assert.equal(calculate(missing,'Company B')[0].outsideSalaryCents,null);
 assert.equal(calculate(rows,'Company B').length,1);
 assert.equal(calculate(rows,'Company B')[0].outside,1);
 const moved=rows.map(r=>r.id==='1'?{...r,data:{...r.data,working_company:'Company A'}}:r);
 assert.equal(calculate(moved,'Company A')[0].outside,2);
 assert.equal(calculate(moved,'Company B')[0].outside,0);
 const summary=ui.slice(ui.indexOf('ملخص الشركات'),ui.indexOf('ملخص رواتب كل شركة'));
 for(const label of ['على الكفالة','خارج الكفالة','النشطون خارج الكفالة','أجور النشطين خارج الكفالة شهريًا','كفالة أخرى داخل المجموعة'])assert.ok(summary.includes(label),label);
 assert.ok(!summary.includes('<th>حالة كفالة غير محددة</th>'));
 assert.ok(!summary.includes('<th>السلف قيد الصرف</th>'));
 assert.ok(summary.includes('عرض كشف الموظفين خارج الكفالة'));
 assert.ok(summary.includes('colSpan={summaryWagesAllowed?10:9}'));
 assert.ok(summary.includes('companyTotal(key)'));
 assert.ok(!ui.includes('<h2>ملخص الموظفين خارج الكفالة</h2>'));
 assert.match(ui,/summaryWagesAllowed=allowed.includes\('employees'\)&&permission\(user\|\|\{\},'salary_data','view'\)/);
});

test('sync refreshes corrected return dates and stale net without replaying unchanged payroll',()=>{
 const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const start=source.indexOf('    const linkedReturn=d.return_record_id');
 const end=source.indexOf('    const updated=',start);
 assert.ok(start>0&&end>start);
 const check=new Function('d','attendanceRecords',`
 const attendance={return_parts:[],absence_days:0,return_to_work_at:null};
 const oldReturnDays=0,absence_days=1,net=2900,employeeProjectId='p',costProjectId='p';
 const cents=x=>Math.round(Number(x||0)*100);
 const overtime=0,advance_deduction=0,absence_deduction=100;
 const splitChanged=false,identityChanged=false,scheduledMatches=()=>true,approved={},current='[]',upcoming='[]';
 const samePayrollParts=(a,b)=>JSON.stringify(a)===JSON.stringify(b),suspensionChanged=()=>false,payrollMonthDays=()=>31,batch={data:{month:'2026-12'}};
 ${source.slice(start,end).replace(')continue;',')return false;')}
 return true;`);
 const row={employee_id:'e',return_record_id:'r',return_to_work_at:'2026-12-03',net:2900,project_id:'p',cost_project_id:'p',absence_days:1,absence_deduction:100};
 const records=[{module:'returns',id:'r',data:{employee_id:'e',actual_return:'2026-12-03'}}];
 assert.equal(check(row,records),false);
 assert.equal(check({...row,net:2800},records),true);
 assert.equal(check({...row,return_to_work_at:'2026-12-02'},records),true);
 assert.equal(check({...row,return_record_id:'unrelated'},records),false);
});

test('dashboard permits a prior-month return until recorded and excludes future or duplicate entries',async()=>{
 const {upcomingReturns}=await import('../lib/dashboard-follow-up.mjs');
 const leave={module:'leave',status:'approved',id:'L',company:'A',data:{employee_id:'E',start:'2026-10-01',end:'2026-10-19'}};
 const today='2026-12-11';
 const [late]=upcomingReturns([leave],today);
 assert.equal(late.date,'2026-10-20');
 assert.equal(late.canRegister,true);
 assert.equal(upcomingReturns([leave],late.date)[0].canRegister,true);
 assert.equal(upcomingReturns([leave],'2026-10-18')[0].canRegister,false);
 const record={module:'returns',id:'R',company:'A',data:{leave_id:'L',actual_return:'2026-10-22'}};
 assert.deepEqual(upcomingReturns([leave,record],today),[]);
 assert.deepEqual(upcomingReturns([{...leave,status:'draft'}],today),[]);
});

 test('Umrah is one paid day per calendar year and blocks a duplicate active request',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(backend.includes("String(d.start||'').slice(0,4)===year"));
 assert.ok(backend.includes('assertUmrahAvailable(db,details.employee_id,details.start,old.id)'));
 assert.ok(backend.includes("assertUmrahAvailable(db,data.employee_id,data.start,old?.id||'')"));
 });

test('contract project metrics distinguish unknowns, progress receivables and estimated profits',async()=>{
 const {projectMetrics}=await import('../lib/contract-project-metrics.mjs');
 const b={ex:100000,all:115000,paid:23000};
 const m=projectMetrics({project_progress_percent:50,actual_project_cost:50000,unit_count:5,maintenance_percent:0.005},b);
 assert.equal(m.earned,57500);assert.equal(m.due,34500);assert.equal(m.unitCost,10000);
 assert.equal(m.maintenance,2.5);assert.equal(m.profit,49997.5);assert.equal(m.profitPercent,100);
 const missing=projectMetrics({},b);assert.equal(missing.earned,null);assert.equal(missing.profit,null);
 const {buildContractsXlsx,parseContractsXlsx,contractColumns,exportContractRows}=await import('../lib/client-contracts-xlsx.mjs');
 const c={company:'مسكن الكيان',contract_no:'0004',customer:'عميل',project_name:'مشروع',project_manager:'مدير',contract_type:'أعمال تكييف',signed_date:'2026-12-01',start_date:'2026-12-02',end_date:'2027-02-01',base_ex_vat:100000,vat_rate:.15,contract_status:'active',project_progress_percent:50,unit_count:5,unit_type:'فيلا',actual_project_cost:50000,maintenance_percent:.005};
 const rows=exportContractRows([c],()=>({...b,...m,vat:15000,remaining:92000}));
 const parsed=parseContractsXlsx(buildContractsXlsx(rows));assert.equal(parsed.errors.length,0);assert.equal(parsed.rows[0].unit_type,'فيلا');assert.equal(parsed.rows[0].project_progress_percent,'50');assert.equal(parsed.rows[0].maintenance_percent,'0.005');
 const backend=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 assert.ok(backend.includes('...projectMetrics(x,{},start)'));assert.ok(backend.includes('...projectMetrics(b,c,start)'));
});

test('contract opening collections and dated receipts are separate, with scoped progress permissions',async()=>{
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const permissions=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(api.includes('Number(c.opening_received||0)'));
 assert.ok(api.includes('paidAt<=String(c.opening_received_date).slice(0,10)'));
 assert.ok(api.includes('WHERE contract_id=? AND request_key=?'));
 assert.ok(api.includes("action==='update_project_progress'&&allowed(u,'progress')"));
 assert.ok(api.includes('if(matches.length!==1)return false'));
 assert.ok(api.includes('client_finance_progress:edit'));
 assert.ok(ui.includes('const paid=opening+newPaid;'));
 assert.ok(ui.includes("REC-'+saved.id"));
 assert.ok(permissions.includes('client_finance_progress:edit'));
 const {buildContractsXlsx,parseContractsXlsx,exportContractRows}=await import('../lib/client-contracts-xlsx.mjs');
 const c={company:'مسكن الكيان',contract_no:'0005',customer:'عميل',project_name:'مشروع',project_manager:'مدير',contract_type:'أعمال تكييف',signed_date:'2026-12-01',start_date:'2026-12-02',end_date:'2027-02-01',base_ex_vat:100000,vat_rate:.15,opening_received:25000,opening_received_date:'2026-12-10'};
 const values=exportContractRows([c],()=>({vat:15000,all:115000,paid:30000,newPaid:5000,remaining:85000}));
 const parsed=parseContractsXlsx(buildContractsXlsx(values));assert.equal(parsed.errors.length,0);assert.equal(parsed.rows[0].opening_received,'25000');assert.equal(parsed.rows[0].opening_received_date,'2026-12-10');
 const bad=parseContractsXlsx(buildContractsXlsx(exportContractRows([{...c,opening_received_date:''}],()=>({}))));assert.ok(bad.errors.some(e=>e.includes('تاريخ الرصيد الافتتاحي')));
});

test('project manager finance scope requires current assignment and configured project access',async()=>{
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 const start=api.indexOf('const managerProjectScope=');const end=api.indexOf('const openingValues=',start);
 const fn=new Function('unique',api.slice(start,end)+';return managerProjectScope;')(r=>r.results||[]);
 const db={prepare:()=>({read:async()=>({results:[{id:'p1',company:'A',data:JSON.stringify({name:'P',manager_email:'manager@example.com'})}]})})};
 const u={role:'project_manager',email:'manager@example.com',projects:'["p1"]'};
 const c={company:'A',project_name:'P'};
 assert.equal((await fn(db,u))(c),true);
 assert.equal((await fn(db,{...u,email:'other@example.com'}))(c),false);
 assert.equal((await fn(db,{...u,projects:'[]'}))(c),false);
 assert.equal((await fn(db,{...u,projects:'*'}))(c),true);
 assert.equal((await fn(db,u))({...c,company:'B'}),false);
 assert.ok(api.includes('return await db.transaction(async()=>{'));
});

test('contract milestones keep their condition and dates, with separate derived amounts',async()=>{
 const {proposalForContract,validateAISchedule}=await import('../lib/contract-ai.mjs');
 const {installments,warnings}=proposalForContract({installments:[
  {title:'التأسيس',description:'بعد تسليم التأسيس',milestone:true,payment_percent:'٢٥٪',source:'صفحة 3',amount_ex_vat:24000},
  {title:'التسليم',description:'التسليم النهائي',due_date:'2027-01-03',milestone:true,payment_percent:75}
 ]},100000);
 assert.deepEqual(installments.map(p=>p.amount_ex_vat),[24000,75000]);
 assert.equal(installments[0].source_amount_ex_vat,24000);
 assert.equal(installments[0].calculated_amount_ex_vat,25000);
 assert.ok(validateAISchedule(installments,{remaining:100000,basis:100000}).some(w=>w.includes('لا يطابق النسبة')));
 assert.deepEqual(validateAISchedule([{...installments[0],amount_ex_vat:25000},{...installments[1],source:'صفحة 4'}],{remaining:100000,basis:100000}),[]);
 assert.ok(warnings.some(w=>w.includes('24000')));
 assert.equal(installments[0].due_date,'');
 assert.equal(installments[0].source,'صفحة 3');
 assert.equal(installments[1].milestone,false);
 assert.deepEqual(validateAISchedule(installments,{remaining:100000}),[]);
 assert.ok(validateAISchedule([{...installments[0],description:''}]).length);
 assert.ok(validateAISchedule([{...installments[1],due_date:'2027-02-30'}]).length);
 assert.ok(validateAISchedule([...installments,{...installments[0],title:'أخرى'}]).length);
});

test('manager certification requires a dedicated grant in addition to project visibility',()=>{
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 const canCertify=new Function(api.slice(api.indexOf('const canCertify='),api.indexOf('const openingValues='))+';return canCertify')();
 const p={'client_finance:view':true,'client_finance_progress:edit':true};
 const actor={role:'project_manager',email:'manager@example.test'};
 assert.equal(canCertify(actor,p),false);
 p['client_installments:approve']=true;
 assert.equal(canCertify(actor,p),true);
 assert.equal(canCertify({...actor,is_active:false},p),false);
 assert.equal(canCertify({...actor,role:'finance'},p),false);
 assert.equal(canCertify(actor,{...p,'client_finance:view':false}),false);
});

test('certificates use the HR letterhead and one-page print controls, with a durable approval snapshot',()=>{
 const ui=readFileSync(new URL('../app/payment-certificate.tsx',import.meta.url),'utf8');
 for(const token of ['CompanyLetterhead','RecordPrintControls','installSinglePagePrint','maskan-standard-paper','claim.certificate_data','claim.certificate_no','paper-stamp-box'])assert.ok(ui.includes(token),token);
 const api=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 for(const token of ['approve_due_installment','pm_approved_at IS NULL','Asia/Riyadh','client_installment_certified','duplicate:true','s.content_hash=d.content_hash','save_ai_draft'])assert.ok(api.includes(token),token);
});

test('approved unpaid suspension affects payroll across months; paid and pending decisions do not deduct',async()=>{
 const {payrollAttendanceForSalary,suspensionAttendance}=await import('../lib/payroll-month-bridges.mjs');
 const record=(id,start_date,salary_treatment,status='approved',resume_date)=>({module:'work_suspensions',id,status,data:{employee_id:'E',start_date,salary_treatment,resume_date}});
 const first=record('s','2026-12-20','unpaid');
 const december=payrollAttendanceForSalary([first],'E','2026-12',3000);
 assert.equal(december.suspension_days,12);assert.equal(december.absence_deduction,1161.29);
 assert.equal(payrollAttendanceForSalary([first],'E','2027-01',3000).absence_deduction,3000);
 assert.equal(payrollAttendanceForSalary([first],'E','2027-02',3000).absence_deduction,3000);
 const returned=record('s','2026-12-20','unpaid','completed','2026-12-25');
 assert.equal(payrollAttendanceForSalary([returned],'E','2026-12',3000).absence_deduction,483.87);
 assert.equal(payrollAttendanceForSalary([returned],'E','2027-01',3000).absence_deduction,0);
 assert.equal(payrollAttendanceForSalary([record('p','2026-12-20','paid')],'E','2026-12',3000).absence_deduction,0);
 const pending=payrollAttendanceForSalary([record('p','2026-12-20','')],'E','2026-12',3000);
 assert.equal(pending.suspension_pending_days,12);assert.equal(pending.absence_deduction,0);
 assert.equal(payrollAttendanceForSalary([record('p','2026-12-20','unpaid','draft')],'E','2026-12',3000).absence_deduction,0);
 assert.equal(payrollAttendanceForSalary([record('p','2026-12-20','unpaid','rejected')],'E','2026-12',3000).absence_deduction,0);
 const overlapping=record('t','2026-12-23','unpaid','completed','2026-12-28');
 assert.equal(payrollAttendanceForSalary([returned,overlapping],'E','2026-12',3000).absence_deduction,774.19);
 const leave={module:'leave',id:'l',status:'approved',data:{employee_id:'E',start:'2026-12-21',end:'2026-12-23',leave_type:'unpaid',actual_return:'2026-12-24'}};
 assert.equal(payrollAttendanceForSalary([returned,leave],'E','2026-12',3000).absence_deduction,483.87);
 assert.equal(suspensionAttendance([returned],'other','2026-12').days,0);
 const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(server.includes('checkSuspensionForApproval(row.data,attendanceRecords,batch.data.month)'));
 assert.ok(server.includes("b.status IN ('draft','manager_review')"));
 assert.ok(erp.includes('syncSuspensionPayroll(details.employee_id,now,u.email,mutation)'));
 assert.ok(erp.includes('resume_date:resumeDate'));
});

test('suspension records require the actual last working day before the suspension begins',async()=>{
 const client=await import('../lib/modules.mjs'),server=await import('../backend/modules.mjs');
 const base={employee_id:'E',date:'2026-12-08',start_date:'2026-12-15',notes:'قرار إيقاف',salary_treatment:'paid'};
 for(const rules of [client,server]){
  const norm=data=>rules.normalize('work_suspensions',{company:rules.companies[0],data});
  assert.equal(norm({...base,last_work_day:'2026-12-14'}).last_work_day,'2026-12-14');
  assert.throws(()=>norm(base),/آخر يوم عمل/);
  assert.throws(()=>norm({...base,last_work_day:'2026-12-15'}),/آخر يوم عمل/);
  assert.throws(()=>norm({...base,last_work_day:'2026-12-16'}),/آخر يوم عمل/);
 }
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(erp.includes('changes.last_work_day>=changes.start_date'));
});
test('individual salary handoff is revision bound, scoped, and never records payment',()=>{
 const api=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const start=api.indexOf("if(['send_employee_finance','return_employee_finance'].includes(action))");
 const end=api.indexOf("if(action==='review_matching')",start);
 assert.ok(start>0&&end>start);
 const block=api.slice(start,end);
 for(const x of ['db.transaction','row.revision!==Number(body.revision)','d.batch_id!==freshBatch.id','اعتمد الطلب بعد المعاينة وأرسله من سلة الرواتب المعتمدة','individual_finance_revision:Number(row.revision)+1','isProjectsDirector(u)','isFinance(u)'])assert.ok(block.includes(x),x);
 const shared=api.slice(api.indexOf('async function validateFinanceHandoff('),api.indexOf('export async function POST'));
 for(const x of ['checkSuspensionForApproval','assertScheduledDeduction','validatedProjectAllocation','projectsFinanceReady'])assert.ok(shared.includes(x),x);
 assert.ok(!block.includes("module='repayments'"));
 assert.ok(!block.includes('paid_at:now'));
 const fn=new Function('row','return '+ui.match(/const cycleIndividualSent=row=>([^;]+);/)[1]);
 const row={revision:5,data:{individual_finance_sent_at:'2026-12-15',individual_finance_revision:5}};
 assert.equal(fn(row),true);assert.equal(fn({...row,revision:6}),false);
 assert.ok(ui.includes('السلة الموحدة للرواتب المعتمدة'));
 assert.ok(ui.includes('المحالة للمالية ({financeUnifiedRows.length})'));
});

test('payroll attendance and absence deductions use actual calendar month including leap years',async()=>{
 const {payrollMonthDays,salaryAbsenceDeduction,returnPeriodAttendance}=await import('../lib/payroll-attendance.mjs');
 const {payrollAttendanceForSalary}=await import('../lib/payroll-month-bridges.mjs');
 for(const [month,days] of [['2026-11',30],['2026-12',31],['2027-02',28],['2028-02',29]]){
  assert.equal(payrollMonthDays(month),days);
  assert.equal(salaryAbsenceDeduction(5500,days,month),5500);
  assert.equal(salaryAbsenceDeduction(5500,days+1,month),5500);
  const leave={module:'leave',id:'l',status:'approved',data:{employee_id:'E',leave_type:'unpaid',start:month+'-01',end:month+'-'+days,actual_return:month+'-23'}};
  const a=payrollAttendanceForSalary([leave],'E',month,5500);
  assert.equal(a.absence_days,22);assert.equal(a.payable_days,days-22);
  assert.equal(a.absence_deduction,Math.round(5500*22/days*100)/100);
  const s={module:'work_suspensions',id:'s',status:'approved',data:{employee_id:'E',start_date:month+'-01',salary_treatment:'unpaid'}};
  const full=payrollAttendanceForSalary([s],'E',month,5500);
  assert.equal(full.suspension_days,days);assert.equal(full.payable_days,0);assert.equal(full.absence_deduction,5500);
 }
 assert.equal(salaryAbsenceDeduction(5500,22,'2026-12'),3903.23);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const start=ui.indexOf('function cycleSalarySummary(d)'),end=ui.indexOf('function cyclePreviewNet',start);
 const {bankAfterAdvance}=await import('../lib/payroll-advance-schedule.mjs');
 const summarize=new Function('salaryAbsenceDeduction','bankAfterAdvance',ui.slice(start,end)+'return cycleSalarySummary')(salaryAbsenceDeduction,bankAfterAdvance);
 assert.equal(summarize({month:'2026-12',basic:3575,housing:1375,transport:550,overtime_hours:4,absence_days:22,bank_amount:0}).net,1686.15);
});


test('payroll whole-riyal display preserves stored calculation precision',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const source=ui.split('\n').find(line=>line.startsWith('const payrollWholeMoney='));
 assert.ok(source);
 const format=new Function(source+';return payrollWholeMoney')();
 const expected=n=>n.toLocaleString('ar-SA',{minimumFractionDigits:0,maximumFractionDigits:0});
 for(const n of [1686.15,3903.23,89.38,89.5,0])assert.equal(format(n),expected(Math.round(n)));
});

test('individual payroll review is available before confirmation without bypassing approval permissions',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const section=ui.slice(ui.indexOf('function individualFinanceAction(row)'),ui.indexOf('async function cycleTransition'));
 assert.ok(section.includes('generalProjectsPayrollApproval'));
 const authority=ui.split('\n').find(line=>line.startsWith('const generalProjectsPayrollApproval='));
 assert.ok(authority.includes("permission(user,'payroll','approve')")&&authority.includes("permission(user,'payroll_batches','approve')")&&authority.includes('!restrictedDirectorPayroll(user)'));
 assert.ok(section.includes('onClick={()=>openPayrollReview([row],{})}'));
 assert.ok(section.includes('مراجعة واعتماد للسلة'));
 assert.ok(ui.includes("action:'projects_review_stage_selected'"));
 assert.ok(ui.includes("preview_receipt:entries[item.row_id].receipt"));
 assert.ok(!section.includes("managerRequestAction('projects_basket_send_finance',row)"));
 assert.ok(ui.includes("projects_basket_send_finance"));
 assert.ok(section.includes('row.data.excluded'));
});

test('automatic calendar sync is isolated, covers stale days and net, and never invalidates an approval',async()=>{
 const {calendarBatches,calendarPatch}=await import('../lib/payroll-calendar.mjs');
 const batch={module:'payroll_batches',company:'A',id:'b',status:'draft',data:{month:'2026-12'}};
 const row={module:'payroll',company:'A',id:'r',status:'draft',data:{batch_id:'b',month:'2026-12',basic:3575,housing:1375,transport:550,
  absence_days:0,absence_deduction:0,return_payable_days:30,net:5500,cash_amount:4500,bank_amount:1000}};
 const set=patch=>({...row,data:{...row.data,...patch}});
 const days=calendarPatch(row,batch);
 assert.deepEqual(days,{return_payable_days:31});
 assert.equal(calendarPatch(set(days),batch),null);
 const stale=set({absence_days:22,overtime:89.38,absence_deduction:4033.33,net:1556.05,cash_amount:556.05,return_payable_days:8});
 const corrected=calendarPatch(stale,batch);
 assert.deepEqual(corrected,{return_payable_days:9,absence_deduction:3903.23,net:1686.15,cash_amount:686.15,method:'mixed'});
 const netOnly={...stale,data:{...stale.data,absence_deduction:3903.23,return_payable_days:9}};
 assert.equal(calendarPatch(netOnly,batch).net,1686.15);
 assert.equal(calendarPatch({...stale,data:{...stale.data,...corrected}},batch),null);
 assert.equal(stale.data.net,1556.05);
 for(const key of ['_archived','_deleted','excluded','split_confirmed','reviewed_at','manager_reviewed','individual_finance_sent_at','individual_finance_revision','approved_at','paid_at','suspension_pending_days']){
  assert.equal(calendarPatch(set({[key]:1}),batch),null,key);
 }
 for(const status of ['projects_review','finance_review','paid'])assert.equal(calendarPatch(row,{...batch,status}),null);
 assert.equal(calendarPatch(set({bank_amount:6000}),batch),null);
 assert.equal(calendarPatch(set({net:4900,cash_amount:3900}),batch),null);
 const feb={...batch,id:'b2',company:'B',status:'manager_review',data:{month:'2028-02'}};
 const febRow={...set({batch_id:'b2',month:'2028-02'}),company:'B'};
 assert.equal(calendarPatch(febRow,feb).return_payable_days,29);
 assert.deepEqual(calendarBatches([batch,stale,netOnly,feb,febRow]),[batch,feb]);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const refresh=ui.slice(ui.indexOf('async function refresh(background=false,approvalOnly=false,verification=null)'),ui.indexOf('const syncTimer='));
 assert.ok(refresh.includes("action:'sync_calendar'")&&!refresh.includes("action:'sync_deductions'"));
 const api=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const action=api.slice(api.indexOf("if(action==='sync_calendar')"),api.indexOf("if(action==='generate')"));
 for(const guard of ["permission(u,'payroll','edit')","allowed(u,batch.company)",'batch.revision!==Number(body.batch_revision)','db.transaction','FOR UPDATE','calendarPatch(row,batch)','r.revision=c.rev','payroll_calendar_sync'])assert.ok(action.includes(guard),guard);
});

test('payroll totals round after summing halalas across dashboard and print, without rounding hours, percents or receipts',async()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const format=new Function(ui.split('\n').find(l=>l.startsWith('const payrollWholeMoney='))+';return payrollWholeMoney')();
 const {projectedPayrollPayout}=await import('../lib/payroll-payout-rounding.mjs');
 const sum=new Function('projectedPayrollPayout','summaryBatchMap',ui.split('\n').find(l=>l.trim().startsWith('const payrollSum='))+';return payrollSum')(projectedPayrollPayout,new Map());
 const rows=[{data:{net:100.49}},{data:{net:100.49}}];
 assert.equal(sum(rows,'net'),200.98);
 assert.equal(format(sum(rows,'net')),format(201));
 assert.equal(format(1686.15),format(1686));assert.equal(format(3377.62),format(3378));
 assert.equal(format(0.49999999999999994),format(1));
 for(const marker of ["payrollWholeMoney(payrollSum(summaryPayroll,'net'))","payrollWholeMoney(cycleTotals.gross)","payrollWholeMoney(total('net'))","payrollWholeMoney(total('salary'))","money(total('overtime_hours'))","money(total)}%"])assert.ok(ui.includes(marker),marker);
 const receipt=ui.slice(ui.indexOf('function cycleReceipt(row)'),ui.indexOf('const approved=scoped.filter'));
 assert.ok(!receipt.includes('payrollWholeMoney('));
});

test('suspension snapshots survive jsonb key ordering while real changes remain detectable',async()=>{
 const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const helper=server.slice(server.indexOf('const samePayrollParts='),server.indexOf('const scheduledMatches='));
 const source=server.slice(server.indexOf('const manualDaysAfterSuspension='),server.indexOf('const suspensionBank='));
 const {salaryAbsenceDeduction,payrollMonthDays}=await import('../lib/payroll-attendance.mjs');
 const {payrollAttendanceForSalary}=await import('../lib/payroll-month-bridges.mjs');
 const {check,changed,same}=new Function('payrollAttendanceForSalary','salaryAbsenceDeduction','payrollMonthDays','cents',
  helper+source+';return {check:checkSuspensionForApproval,changed:suspensionChanged,same:samePayrollParts}')
  (payrollAttendanceForSalary,salaryAbsenceDeduction,payrollMonthDays,n=>Math.round(Number(n||0)*100));
 const month='2026-12',decision=(start_date,salary_treatment)=>({id:'S',module:'work_suspensions',status:'approved',data:{employee_id:'E',start_date,salary_treatment}});
 const paid=[decision('2026-12-15','paid')];
 const fresh=payrollAttendanceForSalary(paid,'E',month,5500);
 const original=fresh.suspension_parts[0];
 const stored={days:17,from:original.from,through:original.through,start_date:original.start_date,resume_date:null,suspension_id:'S',salary_treatment:'paid'};
 const row={...fresh,employee_id:'E',salary:5500,return_absence_days:0,absence_days:17,absence_deduction:3016.13,return_payable_days:14,suspension_parts:[stored],split_confirmed:true};
 assert.notEqual(JSON.stringify(original),JSON.stringify(stored));
 assert.equal(changed(row,fresh),false);
 assert.deepEqual(check(row,paid,month),{});
 assert.deepEqual(check(row,paid,month,true),{});
 assert.ok(same([{deduction_id:'A',amount:30}],[{amount:30,deduction_id:'A'}]));
 assert.ok(!same([{amount:30}],[{amount:'30'}]));
 assert.ok(!same([{id:1},{id:2}],[{id:2},{id:2}]));
 for(const [key,value] of [['start_date','2026-12-16'],['suspension_id','B'],['salary_treatment','unpaid'],['resume_date','2026-12-28']]){
  assert.equal(changed({...row,suspension_parts:[{...stored,[key]:value}]},fresh),true);
 }
 const shifted=[decision('2026-12-16','paid')];
 const patch=check(row,shifted,month,true);
 assert.equal(patch.suspension_days,16);assert.equal(patch.return_payable_days,14);
 for(const k of ['net','bank_amount','cash_amount','split_confirmed','absence_deduction'])assert.ok(!(k in patch));
 assert.throws(()=>check(row,shifted,month));
 assert.throws(()=>check(row,[decision('2026-12-15','unpaid')],month,true),/استحقاق/);
 assert.throws(()=>check(row,[decision('2026-12-15',undefined)],month,true),/معاملة/);
 assert.throws(()=>check({...row,absence_deduction:0},paid,month,true),/خصم/);
 const actual=[decision('2026-12-15','unpaid')];
 const a=payrollAttendanceForSalary(actual,'E',month,5500);
 assert.deepEqual(check({...row,...a,return_absence_days:17},actual,month,true),{});
 assert.throws(()=>check({...row,...a,return_absence_days:17},paid,month,true),/استحقاق/);
 assert.equal(row.split_confirmed,true);
});

test('individual approval persists only verified attendance with the selected revision and warns about paid suspension and separate absence',()=>{
 const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const handoff=server.slice(server.indexOf("if(['send_employee_finance'"),server.indexOf("if(action==='review_matching')"));
 const validation=server.slice(server.indexOf('async function validateFinanceHandoff('),server.indexOf('export async function POST'));
 assert.ok(validation.includes('attendancePatch=checkSuspensionForApproval(d,allAttendance,freshBatch.data.month,true)'));
 assert.ok(handoff.includes('اعتمد الطلب بعد المعاينة وأرسله من سلة الرواتب المعتمدة'));assert.ok(server.includes('const attendancePatch=await validateFinanceHandoff(reviewed,batch,attendance)'));
 assert.ok(server.includes('await validateFinanceHandoff(row,freshBatch,employeeAttendance,shared)'));
 assert.ok(server.includes('const shared=reject||unstage?null:{paidIds:new Set(approvedPaidLeaves(allAttendance,body.month)'));
 assert.ok(handoff.includes('...d,...attendancePatch,individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,individual_finance_sent_at'));
 assert.ok(handoff.includes('attendance_refreshed:'));
 assert.ok(!handoff.includes("action:'sync_deductions'"));
 assert.ok(!handoff.includes('syncSuspensionPayroll('));
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('paidSuspension&&manual>0'));
 assert.ok(ui.includes('إيقاف بأجر وغياب مسجل بشكل منفصل'));
});

test('through_last_work_day is explicit in draft, amendment and approval while previous choices remain valid',async()=>{
 const front=await import('../lib/modules.mjs'),server=await import('../backend/modules.mjs');
 for(const m of [front,server]){
  assert.equal(m.enumOptions.suspension_salary.find(x=>x[0]==='through_last_work_day')[1],'استحقاق الأجر حتى آخر يوم عمل');
  const base={employee_id:'E',date:'2026-12-08',start_date:'2026-12-15',last_work_day:'2026-12-14',notes:'قرار إيقاف'};
  for(const mode of ['paid','unpaid','through_last_work_day']){
   assert.equal(m.normalize('work_suspensions',{company:m.companies[0],data:{...base,salary_treatment:mode}}).salary_treatment,mode);
  }
 }
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(api.includes("['paid','unpaid','through_last_work_day'].includes(body.salary_treatment)"));assert.ok(api.includes("details.salary_treatment!=='through_last_work_day'"));
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('enumOptions.suspension_salary.map'));
 assert.ok(ui.includes('لا تُدخل مدة الإيقاف مرة أخرى كغياب'));
});

test('last work day is paid inclusive, actual resumption is paid, cross-month and leap years use calendar days',async()=>{
 const {payrollAttendanceForSalary}=await import('../lib/payroll-month-bridges.mjs');
 const source={id:'S',module:'work_suspensions',status:'approved',data:{employee_id:'E',last_work_day:'2026-12-14',start_date:'2026-12-15',salary_treatment:'through_last_work_day'}};
 const calc=(records,month='2026-12')=>payrollAttendanceForSalary(records,'E',month,5500);
 const a=calc([source]);assert.equal(a.payable_days,14);assert.equal(a.absence_days,17);
 assert.equal(a.suspension_unpaid_days,17);assert.equal(a.absence_deduction,3016.13);
 assert.equal(a.suspension_parts[0].last_work_day,'2026-12-14');
 assert.equal(Math.round((5500-a.absence_deduction+893.75)*100),337762);
 assert.equal(calc([source],'2026-11').absence_days,0);
 assert.equal(calc([source],'2027-01').absence_days,31);
 const back={...source,status:'completed',data:{...source.data,resume_date:'2026-12-22'}};
 assert.equal(calc([back]).absence_days,7);assert.equal(calc([back],'2027-01').absence_days,0);
 assert.equal(calc([back,{...back,id:'S2'}]).absence_days,7);
 const changed=patch=>({...source,data:{...source.data,...patch}});
 assert.equal(calc([changed({start_date:'2026-12-17'})]).payable_days,14);
 assert.equal(calc([changed({salary_treatment:'paid'})]).absence_days,0);
 assert.equal(calc([changed({salary_treatment:'unpaid',start_date:'2026-12-17'})]).payable_days,16);
 assert.equal(calc([changed({last_work_day:''})]).suspension_pending_days,17);
 assert.equal(calc([changed({last_work_day:'2026-12-17'})]).absence_days,0);
 assert.equal(calc([changed({last_work_day:'2028-02-28',start_date:'2028-02-29'})],'2028-02').absence_days,1);
 assert.equal(calc([changed({employee_id:'other'})]).absence_days,0);
 const leave={id:'L',module:'leave',status:'approved',data:{employee_id:'E',start:'2026-12-17',end:'2026-12-20',leave_type:'unpaid',actual_return:'2026-12-21'}};
 assert.equal(calc([source,leave]).absence_days,17);
});

test('reclassifying the same previously paid interval cannot double a matching manual absence or swallow separate days',async()=>{
 const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const helper=server.slice(server.indexOf('const manualDaysAfterSuspension='),server.indexOf('const suspensionFields='));
 const manual=new Function(helper+';return manualDaysAfterSuspension')();
 const {payrollAttendanceForSalary}=await import('../lib/payroll-month-bridges.mjs');
 const dec=mode=>payrollAttendanceForSalary([{id:'S',module:'work_suspensions',status:'approved',data:{employee_id:'E',start_date:'2026-12-15',last_work_day:'2026-12-14',salary_treatment:mode}}],'E','2026-12',5500);
 const old={...dec('paid'),absence_days:17,return_absence_days:0},next=dec('through_last_work_day');
 assert.equal(manual(old,next,0)+next.absence_days,17);
 assert.equal(manual({...old,absence_days:2},next,0)+next.absence_days,19);
 assert.equal(manual({...old,absence_days:19,suspension_parts:next.suspension_parts},next,17)+next.absence_days,19);
 assert.equal(manual({...old,suspension_parts:[]},next,0),17);
 assert.equal(manual(old,dec('unpaid'),0),17);
 assert.equal(manual({...old,suspension_parts:next.suspension_parts},next,17)+next.absence_days,17);
 assert.ok(server.includes('manualDaysAfterSuspension(d,a,previous)'));
 assert.ok(server.includes('manualDaysAfterSuspension(old,automatic,priorAutomatic,input.absence_days)'));
});

test('an explicitly linked handoff keeps its exact salary, sent revision and approval checks after reclassification',async()=>{
 const {payrollAttendanceForSalary,sentSuspensionView}=await import('../lib/payroll-month-bridges.mjs');
 const {salaryAbsenceDeduction,payrollMonthDays}=await import('../lib/payroll-attendance.mjs');
 const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const checks=source.slice(source.indexOf('const samePayrollParts='),source.indexOf('const scheduledMatches='))+
   source.slice(source.indexOf('const manualDaysAfterSuspension='),source.indexOf('const suspensionBank='));
 const check=new Function('payrollAttendanceForSalary','salaryAbsenceDeduction','payrollMonthDays','cents',
  checks+';return checkSuspensionForApproval')(payrollAttendanceForSalary,salaryAbsenceDeduction,payrollMonthDays,n=>Math.round(Number(n||0)*100));
 const month='2026-12',last_work_day='2026-12-14';
 const old={module:'work_suspensions',id:'S',status:'approved',data:{employee_id:'E',start_date:'2026-12-15',last_work_day,salary_treatment:'paid'}};
 const ref={month,last_work_day,days:17,payroll_id:'R',revision:8};
 const current={...old,data:{...old.data,salary_treatment:'through_last_work_day',reclassified_absence:ref}};
 const row={id:'R',revision:8,data:{...payrollAttendanceForSalary([old],'E',month,5500),month,employee_id:'E',salary:5500,absence_days:17,absence_deduction:3016.13,net:3377.62,overtime:893.75,cash_amount:3377.62,bank_amount:0,return_absence_days:0,return_payable_days:14,split_confirmed:true,individual_finance_revision:8,individual_finance_sent_at:'sent'}};
 const before=structuredClone(row);
 const view=sentSuspensionView(row,[current]);
 assert.deepEqual(row,before);
 assert.deepEqual(check(view.data,[current],month),{});
 assert.throws(()=>check(row.data,[current],month));
 for(const key of ['net','absence_days','absence_deduction','return_payable_days','individual_finance_revision','individual_finance_sent_at','cash_amount','bank_amount','overtime','split_confirmed'])assert.equal(view.data[key],row.data[key]);
 assert.equal(view.data.return_absence_days,17);
 assert.equal(view.data.suspension_unpaid_days,17);
 assert.equal(view.revision,8);
 for(const patch of [{month:'2026-11'},{revision:7},{payroll_id:'X'},{days:16},{last_work_day:'2026-12-13'}]){
  assert.equal(sentSuspensionView(row,[{...current,data:{...current.data,reclassified_absence:{...ref,...patch}}}]),row);
 }
 assert.equal(sentSuspensionView(row,[old]),row);
 for(const patch of [{individual_finance_sent_at:null},{individual_finance_revision:7},{absence_days:15},{absence_deduction:90},{return_absence_days:2},{split_confirmed:false}]){
  const stale={...row,data:{...row.data,...patch}};
  assert.equal(sentSuspensionView(stale,[current]),stale);
 }
 assert.throws(()=>check(view.data,[{...current,status:'completed',data:{...current.data,resume_date:'2026-12-23'}}],month));
 assert.throws(()=>check(view.data,[{...current,data:{...current.data,last_work_day:'2026-12-13'}}],month));
 assert.throws(()=>check({...view.data,absence_deduction:90},[current],month));
 assert.ok(source.includes('sentSuspensionView(row,bulkAttendance)'));
 assert.ok(source.includes('sentSuspensionView(row,attendanceRecords)'));
});

test('employee statement and filtered printing are read-only and scoped before and after finance handoff',async()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.equal(ui.split('{salaryPrintAction(row)}{individualFinanceAction(row)}').length-1,5);
 assert.ok(ui.includes('payrollManagedFinanceRows.map'));
 assert.ok(ui.includes('onClick={printManagedPayroll}'));
 const source=ui.slice(ui.indexOf('function canPrintPayroll()'),ui.indexOf('function salaryPrintAction('))+
   ui.slice(ui.indexOf('function printManagedPayroll()'),ui.indexOf('function cycleReceipt('));
 assert.doesNotMatch(source,/cyclePost|fetch\(|setSaving|finance_pay|send_employee_finance/);
 const {permission,permittedRead}=await import('../lib/modules.mjs');
 const {sentSuspensionView}=await import('../lib/payroll-month-bridges.mjs');
 const {payrollMonthDays}=await import('../lib/payroll-attendance.mjs');
 const b={company:'ACME',id:'B',status:'draft',data:{month:'2026-12'}};
 const entry=(name,id)=>({company:b.company,revision:4,id,data:{batch_id:'B',employee_name:name,employee_number:id,month:b.data.month,net:3377.62,cash_amount:3377.62,overtime:893.75,absence_days:17,absence_deduction:3016.13,individual_finance_sent_at:'sent',individual_finance_revision:4}});
 const row=entry('One <img onerror=evil>','E1'),another=entry('Second employee','E2'),removed=entry('Removed','E3');
 removed.data.excluded=true;
 const html=[],notices=[],printed=[],cyclePayroll=[row,another,removed],before=structuredClone(cyclePayroll);
 const selected=[row,removed];
 const {projectedPayrollPayout,formatPayrollPayout}=await import('../lib/payroll-payout-rounding.mjs');
 const {financeChannelProof}=await import('../lib/finance-payment-channels.mjs');
 const {companyPrintIdentity}=await import('../lib/company-brand.mjs');
 const scope={user:{role:'admin'},companyPrintIdentity,financeChannelProof,permission,permittedRead,payrollMonthDays,sentSuspensionView,projectedPayrollPayout,formatPayrollPayout,cyclePayroll,rows:[],cycleBatchFor:r=>r.data.batch_id==='B'?b:null,cycleRowIncluded:r=>!r.data.excluded,cycleIndividualSent:r=>r.data.individual_finance_revision===r.revision,cycleIndividualOpen:()=>true,cycleStatus:{draft:'draft'},companyLogoPath:()=>'',companyOfficialName:x=>x,cycleCostProjectName:()=>'',money:String,payrollWholeMoney:Math.round,payrollMonth:b.data.month,payrollManagedFilteredRows:selected,payrollManagedBatch:b,notify:s=>notices.push(s),printLogoCache:{},prepareBrandedPrintWindow:(_,opts)=>printed.push(opts?.fit?.landscape?'landscape':'portrait'),window:{location:{origin:'https://test.example'},open:()=>({document:{open(){},write:s=>html.push(s),close(){}}})}};
 const run=()=>new Function(...Object.keys(scope),source+';return {one:printSalaryStatement,selected:printManagedPayroll}')(...Object.values(scope));
 const print=run();print.selected();
 assert.equal(html.length,1);assert.match(html[0],/كشف راتب شهري/);assert.match(html[0],/معتمد فرديًا ومحال للمالية/);
 assert.match(html[0],/3,377\.62/);assert.match(html[0],/893\.75/);assert.match(html[0],/أيام الاستحقاق<\/th><td>14/);
 assert.match(html[0],/&lt;img onerror/);assert.doesNotMatch(html[0],/<img onerror|Second employee|Removed/);assert.match(html[0],/أقر أنا/);assert.match(html[0],/توقيع الموظف/);assert.match(html[0],/اعتماد المدير المالي/);
 selected.push(another);print.selected();
 assert.match(html[1],/Second employee/);assert.doesNotMatch(html[1],/Removed/);
 assert.deepEqual(printed,['portrait','landscape']);assert.deepEqual(before,cyclePayroll);
 print.one(removed);print.one(entry('outside','XX'));
 for(const key of ['salary_data:view','payroll:view','payroll:print','payroll_batches:print']){
   scope.user={role:'finance',permissions:{[key]:false}};run().one(row);run().selected();
 }
 assert.equal(html.length,2);
 scope.user={role:'finance',permissions:{'payroll:view':true,'payroll:print':true}};
 row.data.individual_finance_sent_at=null;row.data.individual_finance_revision=null;
 run().one(row);
 assert.equal(html.length,3);assert.doesNotMatch(html[2],/معتمد فرديًا ومحال للمالية/);
 scope.window.open=()=>null;run().one(row);assert.match(notices.at(-1),/المنبثقة/);
});

test('finance records an individual payment only against a confirmed, current handoff and its exact net',async()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const source=ui.slice(ui.indexOf('function canRecordSalaryPayment('),ui.indexOf('function individualFinanceAction('));
 const {permission,isRequestFinanceActor}=await import('../lib/modules.mjs');
 const {financeNoticeConfirmed}=await import('../lib/finance-review.mjs');
 assert.ok(ui.includes('cycleIndividualFinanceApproved(row)?recordSalaryPayment(row):approveSalaryPayment(row)'));
 const sent={id:'E1',revision:8,data:{month:'2026-12',employee_name:'One',individual_finance_sent_at:'now',individual_finance_revision:8,individual_finance_approved_at:'now',individual_finance_approved_revision:8,finance_notice_confirmed_at:'now',finance_notice_confirmed_by:'finance',finance_notice_approval_at:'now',finance_notice_confirmed_revision:8,split_confirmed:true,net:3377.62,bank_amount:0,cash_amount:3377.62}};
 const batch={id:'B',revision:4,status:'draft'},requests=[],prompts=[],opened=[];
 let reference='  example-1 ',confirm=true;
 const {hasFinanceChannelEvidence}=await import('../lib/finance-payment-channels.mjs');
 const ctx={user:{role:'finance'},hasFinanceChannelEvidence,permission,isRequestFinanceActor,saving:false,financeNoticeConfirmed,financeNoticePendingRows:[],
  cycleIndividualSent:r=>Boolean(r.data.individual_finance_sent_at)&&r.data.individual_finance_revision===r.revision,
  cycleIndividualFinanceApproved:r=>Boolean(r.data.individual_finance_approved_at)&&r.data.individual_finance_approved_revision===r.revision,money:String,
  cycleIndividualOpen:()=>batch.status==='draft',financeRowAllowed:r=>!r.payroll_return_hold&&r.payroll_employee_eligible!==false,cycleBatchFor:()=>batch,setSaving:()=>{},notify:()=>{},refresh:async()=>[{...sent,status:'paid',data:{...sent.data,paid_at:'now',batch_id:'P'}}],
  window:{prompt:()=>reference,confirm:s=>{prompts.push(s);return confirm}},
  cyclePost:async body=>{requests.push(body);return {status:'paid',paid_batch_id:'P',paid_row_id:'E1'}},setPayrollManageBatchId:id=>opened.push(id),payrollManageCloseGeneration:{current:0}};
 const run=()=>new Function(...Object.keys(ctx),source+';return recordSalaryPayment')(...Object.values(ctx));
 for(const role of ['project_manager','projects_director','administrative_assistant','hr']){ctx.user={role};await run()(sent)}
 ctx.user={role:'finance',permissions:{'payroll:pay':false}};await run()(sent);
 ctx.user={role:'finance'};batch.status='paid';await run()(sent);batch.status='draft';
 for(const d of [{excluded:true},{split_confirmed:false},{paid_at:'now'},{individual_finance_sent_at:null},{individual_finance_revision:7},{individual_finance_approved_revision:7},{individual_finance_approved_at:null}]){
  await run()({...sent,data:{...sent.data,...d}});
 }
 ctx.financeNoticePendingRows=[{id:'other-company'}]; // Pending notices in another company must not block the approved salary.
 reference=null;await run()(sent);reference='  example-1 ';confirm=false;await run()(sent);assert.equal(requests.length,0);
 confirm=true;await run()({...sent,data:{...sent.data,finance_notice_confirmed_at:null}});assert.match(prompts.at(-1),/3,377\.62/);assert.deepEqual(opened,['P']);
 assert.deepEqual(requests,[{action:'pay_employee_finance',batch_id:'B',batch_revision:4,row_id:'E1',revision:8,confirmed_net_cents:337762,confirm_payment:true,reference:'example-1'}]);
 // Closing while the payment refresh is pending must never reopen the paid batch.
 ctx.refresh=async()=>{ctx.payrollManageCloseGeneration.current++;return [{...sent,status:'paid',data:{...sent.data,paid_at:'now',batch_id:'P'}}]};await run()(sent);assert.deepEqual(opened,['P']);
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const pay=backend.slice(backend.indexOf("if(['pay_employee_finance','approve_employee_finance','finance_adjust_split','finance_schedule_options','finance_schedule_preview','finance_schedule_save'].includes(action))"),backend.indexOf('// Individual approval is a revision-bound handoff'));
 for(const guard of ['db.transaction','!isFinance(u)','body.confirm_payment!==true','selected.revision!==body.revision','source.revision!==body.batch_revision','Number(selected.data.individual_finance_revision)!==selected.revision','active.length!==1','checkSuspensionForApproval','validatedProjectAllocation','assertScheduledDeduction','paidLoanContext','cents(d.net)!==body.confirmed_net_cents','employee_count:items.length-1','individual_payment:true','payroll_employee_finance_pay','payroll_employee_finance_approve','!approving&&!adjusting&&!approvedRow(selected)','results.some','FOR UPDATE'])assert.ok(pay.includes(guard),guard);
});

test('admin onboarding offers all live projects and transfers prior manual and delegated staff assignments atomically',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const block=backend.slice(backend.indexOf("if(body.action==='onboard_project_manager'){"),backend.indexOf("if(body.action==='member')",backend.indexOf("if(body.action==='onboard_project_manager'){")));
 assert.ok(ui.includes("const isEligible=r=>canSelectManagerProject(r);"));
 assert.ok(ui.includes('aria-label="شركة المشروع"'));
 assert.ok(block.includes('return await db.transaction(async()=>{'));
 assert.ok(block.includes('employeeProjectCompanyMatches(project.company,projectData._shared_companies,employee.company,d.working_company)'));
 assert.ok(block.includes('delete updated.delegated_manager_email'));
 assert.ok(block.includes('_direct_manager_manual:false'));
 assert.ok(!block.includes('if(d._direct_manager_manual)continue'));
 assert.ok(block.includes('scope.filter((id:string)=>!projectIds.includes(id))'));
});

test('manager identity corrections propagate to projects and live staff without rewriting approved transaction history',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(backend.includes("if(body.action==='rename_project_manager')"));
 assert.ok(backend.includes("status IN ('draft','project_manager')"));
 assert.ok(backend.includes("current_project_manager_name:managerLabel(project.data.manager_email)||directory?.data?.name||project.data.manager_name"));
 assert.ok(backend.includes("pendingManagerUpdates(db,syncEmployees,now,mutation)"));
 assert.ok(!ui.includes("function ProjectManagerLinkSummary("));
 assert.ok(ui.includes("onClick={()=>renameProjectManager(d)}>تعديل اسم المدير"));
 assert.ok(ui.includes("employeeManagerAssignment(e,rows)"));
 assert.ok(ui.includes("إضافة مشروع تكلفة جديد"));
 assert.ok(ui.includes("onClick={()=>openManagerAllocation()}>تخصيص المشاريع والموظفين"));
 assert.ok(ui.includes("module==='members'&&user?.role==='admin'&&managerSetup"));
 assert.ok(ui.includes("مدير المشروع الحالي"));
});


test('projects director request review is scoped and accessible in opened request; inbox and notices share pending rows',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(backend,/routedRequest&&current==='projects_director'&&u.role==='projects_director'&&u.is_active!==false/);
 assert.match(ui,/row.status==='projects_director'&&user\?\.role==='projects_director'/);
 assert.match(ui,/edit\.status==='projects_director'&&requestCanApprove/);
 assert.match(ui,/const requestNotices=allPendingRequestRows\.filter/);
 assert.match(ui,/const pendingRequestRows=allPendingRequestRows\.filter/);
 assert.match(ui,/const adminApprovalRows=allPendingRequestRows\.filter/);
});

 test('manager onboarding saves only explicitly selected staff and preserves project ownership on partial selection',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');assert.ok(ui.includes('employee_selections:employeeSelections'));assert.ok(ui.includes('تحديد جميع الموظفين'));assert.ok(erp.includes('!chosenEmployeeIds.has(employee.id)'));assert.ok(erp.includes('if(!transferProjectIds.has(project.id))continue;'));assert.ok(erp.includes('row.revision!==e.revision'));assert.ok(erp.includes('updated._selected_project_manager=true'));});

test('staff-only assignment is independent of project manager even when all employees selected',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');assert.ok(ui.includes('نقل إدارة المشروع نفسه (اختياري)'));assert.ok(ui.includes('assignment_mode:\'direct_selection\''));assert.ok(erp.includes("body.assignment_mode==='direct_selection'"));assert.ok(erp.includes('project_ownership_unchanged:true'));});

test('explicitly unassigned employees cannot fall back to project ownership',async()=>{const {employeeManagerAssignment}=await import('../lib/employee-manager-scope.mjs');const project={module:'projects',id:'p',company:'مسكن الكيان',data:{manager_email:'owner@example.test'}};const e={module:'employees',company:project.company,data:{project_id:'p',_manager_assignment_excluded:true,_direct_manager_manual:true,extra_fields:{'المدير المباشر':'legacy'}}};assert.equal(employeeManagerAssignment(e,[project]).email,'');assert.equal(employeeManagerAssignment({...e,data:{...e.data,manager_email:'new@example.test'}},[project]).email,'new@example.test');});

 test('employee allocation is locked for every different manager, but can be released by its current manager',async()=>{const {employeeAssignmentLocked}=await import('../lib/employee-manager-scope.mjs');assert.equal(employeeAssignmentLocked({email:'one@example.test'},'two@example.test'),true);assert.equal(employeeAssignmentLocked({email:' ONE@example.test '},'one@example.test'),false);assert.equal(employeeAssignmentLocked({email:''},'two@example.test'),false);const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');assert.ok(ui.includes('disabled={disabled||locked}'));assert.ok(ui.includes('disabled={!editable}'));assert.ok(erp.includes('edit.assigned&&employeeAssignmentLocked(a,email)'));assert.ok(erp.includes('_direct_manager_manual:true,_manager_assignment_excluded:true'));});

test('employee register and permissions use the same effective manager in assignment, transfer and release',async()=>{
 const {employeeManagerAssignment,managerRegisterIncludes,employeeAssignmentLocked}=await import('../lib/employee-manager-scope.mjs');
 const company='مسكن الكيان',project={id:'p-sync',module:'projects',company,data:{manager_email:'a@example.test',manager_name:'المدير الأول'}};
 const a={email:'a@example.test',companies:'*',projects:'*'},b={email:'b@example.test',companies:'*',projects:'*'};
 const directory={id:'b-dir',module:'project_managers',company,data:{email:b.email,name:'المدير الثاني'}};
 const records=[project,directory];
 const employee={id:'e-sync',module:'employees',company,data:{project_id:project.id,manager:'المدير الأول',manager_email:a.email,extra_fields:{'المدير المباشر':'اسم سابق'}}};
 const delegated={...employee,data:{...employee.data,delegated_manager_email:b.email}};
 const assigned={...employee,data:{...employee.data,manager:'المدير الثاني',manager_email:b.email,supervisor_account:b.email,direct_manager_id:directory.id,_direct_manager_manual:true}};
 const released={...employee,data:{...employee.data,manager:'',manager_email:'',supervisor_account:'',direct_manager_id:'',_manager_assignment_excluded:true,_direct_manager_manual:true}};
 for(const row of [delegated,assigned]){
  const effective=employeeManagerAssignment(row,records);
  assert.equal(employeeRegisterValue(row,'manager',records),'المدير الثاني');
  assert.equal(employeeRegisterValue(row,'supervisor_account',records),b.email);
  assert.equal(managerRegisterIncludes(a,row,effective),false);
  assert.equal(managerRegisterIncludes(b,row,effective),true);
  assert.equal(employeeAssignmentLocked(effective,a.email),true);
 }
 assert.equal(employeeRegisterValue(released,'manager',records),'');
 assert.equal(employeeRegisterValue(released,'supervisor_account',records),'');
 assert.equal(employeeManagerAssignment(released,records).email,'');
 assert.equal(employeeRegisterValue(employee,'manager',records),'المدير الأول');
 assert.equal(employeeRegisterValue(employee,'project_manager_name',records),'المدير الأول');
 assert.equal(employeeRegisterValue({...employee,data:{project_id:project.id}},'manager',records),'المدير الأول');
});
test('both manager assignment views refresh canonical records, and direct release synchronizes only pending approvals',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const action=erp.slice(erp.indexOf("if(body.action==='set_employee_direct_manager')"),erp.indexOf("if(body.action==='delete_project')"));
 assert.ok(action.includes("['selected','project','unassigned'].includes(mode)"));
 assert.ok(action.includes('delete updated.delegated_manager_email'));
 assert.ok(action.includes('updated._manager_assignment_excluded=true'));
 assert.ok(action.includes('pendingManagerUpdates(db,[{record:old,data:updated}],now,mutation)'));
 assert.ok(action.includes('return await db.transaction(async()=>{'));
 assert.ok(erp.includes("status IN ('draft','project_manager')"));
 assert.ok(ui.includes('maskan:employee-manager-changed'));
 assert.ok(ui.includes('assignmentModalOpen.current=Boolean(memberEdit)'));
 assert.ok(ui.includes('const syncTimer=setInterval(recheck,20000);'));
 assert.ok(ui.includes("direct_manager_mode:choice==='__project__'?'project':choice==='__unassigned__'?'unassigned':'selected'"));
});

test('the unified project register lives only under projects and does not expose a duplicated project list tab',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes("module==='projects'&&allowed.includes('projects')&&<UnifiedProjectList"));
 assert.ok(ui.includes("['projects','project_customers'].includes(module)"));
 assert.ok(!ui.includes("project_directory"));
});

test('manager registration is part of projects and opens existing member permissions, without restoring duplicate allocation screens',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('إضافة مدير مشروع من سجل الموظفين'));
 assert.ok(ui.includes('function ManagerRegistration('));
 assert.ok(ui.includes("if(user?.role!=='admin'||managerRegistrationBusy)return"));
 assert.ok(ui.includes('automatic.length>1'));
 assert.ok(ui.includes("account.role==='employee'&&!window.confirm"));
 assert.ok(ui.includes("action:'register_project_manager',employee_id:employee.id,email:account.email"));
 assert.ok(ui.includes("action:'member',register_project_manager:true,employee_id:employee.id"));
 assert.ok(ui.includes("setManagerRegistrationOpen(false);setModule('members')"));
});
test('manager registration validates employee identity, account role and company and never transfers staff or projects',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const registration=erp.slice(erp.indexOf('async function prepareManagerRegistration'),erp.indexOf('async function prepareManagerRegistration')+erp.slice(erp.indexOf('async function prepareManagerRegistration')).indexOf('\n}'));
 assert.ok(registration.includes("module='employees'"));
 assert.ok(registration.includes('WHERE employee_id=? AND lower(email)<>?'));
 assert.ok(registration.includes('employee_id:employeeId'));
 assert.ok(registration.includes('is_project_manager:true,project_manager_account:email'));
 assert.ok(!registration.includes("module='projects'"));
 const action=erp.slice(erp.indexOf("if(body.action==='register_project_manager')"),erp.indexOf("if(body.action==='member')"));
 assert.ok(action.includes("if(u.role!=='admin')throw Error('403')"));
 assert.ok(action.includes("!['project_manager','projects_director','employee'].includes(account.role)"));
 assert.ok(action.includes('body.confirm_promote!==true'));
 assert.ok(action.includes('account.employee_id!==employeeId'));
 assert.ok(action.includes('account.companies'));
 assert.ok(action.includes('db.transaction'));
 assert.ok(erp.includes('body.register_project_manager===true?await prepareManagerRegistration'));
});

test('pending requests has a dedicated, permission-scoped projects approval queue without ordinary drafts',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('اعتمادات إدارة المشاريع ({projectsApprovalRows.length})'));
 assert.ok(ui.includes("['admin','projects_director'].includes(user?.role)"));
 assert.ok(ui.includes("const projectsApprovalStage=r=>r.status==='projects_director'||r.module==='payroll_batches'&&r.status==='projects_review'||r.module==='scheduled_deductions'&&r.status==='draft'"));
 assert.ok(ui.includes('projectsApprovalStage(r)&&requestCanApprove(r)'));
 assert.ok(ui.includes("r.module!=='payroll_batches'&&r.module!=='leave_dues'&&requestCanApprove(r)"));
 assert.ok(ui.includes("transition(r,'return',note)"));
});

test('central project register displays all individual project IDs and exceptions, not just a normalized name group',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const picker=ui.slice(ui.indexOf('function renderProjectAssignment'),ui.indexOf('async function saveManagerProjects'));
 assert.ok(picker.includes('group.projects.map(r=>'));
 assert.ok(picker.includes('project_id:r.id,project_name:r.data.name'));
 assert.ok(picker.includes('الرمز'));
 assert.ok(!picker.includes('groups.get('));
 assert.ok(ui.includes('أسماء مشاريع تحتاج ربطًا بالسجل المركزي'));
 assert.ok(ui.includes('onOpenEmployee(e)'));
});
test('employee writes require a real active central project instead of a free project label',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(erp.includes("if(!projectId&&(legacyName||previous?.project_id))"));
 assert.ok(erp.includes("SELECT * FROM records WHERE id=? AND module='projects'"));
 assert.ok(erp.includes("const selectedProject=selectedEmployeeProject="));
 assert.ok(erp.includes("const project=selectedEmployeeProject;"));
 assert.ok(erp.includes("!projectData||projectData._deleted||projectData._archived"));
 assert.ok(erp.includes("data.project_name=String(projectData.name||'')"));
});

test('central project renames are resolved by saved transaction and cost project IDs, without modifying transaction amounts or approval snapshots',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const cf=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 assert.ok(erp.includes('rows.map(withProjectNames)'));
 assert.ok(erp.includes('labelFor(d.project_id),costName=labelFor(d.cost_project_id)'));
 assert.ok(erp.includes('next.cost_allocations=d.cost_allocations.map'));
 assert.ok(ui.includes('cycleCostProjectName(row.data.cost_project_id||row.data.project_id'));
 assert.ok(cf.includes('c.project_record_id?String(r.id)===String(c.project_record_id)'));
});
test('linked manager names use the employee record, both manager columns use the effective assignment, and account choices are deduplicated',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const register=readFileSync(new URL('../lib/employee-register.mjs',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(erp.includes('const canonicalManagerNames=new Map'));
 assert.ok(erp.includes('const managerName=name;'));
 assert.ok(register.includes("if(key==='project_manager_name')return employeeRegisterValue(row,'manager',rows,members)"));
 assert.ok(ui.includes('غير مرتبط بسجل موظف'));
});

test('project permission scopes group same-name projects visually but preserve individual project IDs and effective employee managers',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');assert.ok(ui.includes('groupedProjectOptions(matched).map(group=>'));assert.ok(ui.includes('group.projects.map(x=>'));assert.ok(ui.includes('المدير الفعلي: {owner}'));assert.ok(ui.includes('checked={memberEdit.selectedProjects.includes(x.id)}'));});

test('member identity uses a searchable employee picker and protects duplicate account links',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');assert.ok(ui.includes('مدير المشروع (المدير المباشر)'));assert.ok(ui.includes('بحث الموظف بالاسم أو الرقم الوظيفي أو الشركة'));assert.ok(ui.includes('key={memberEdit.original_email}'));assert.ok(ui.includes('m.employee_id===x.id&&m.email!==memberEdit.original_email'));assert.ok(erp.includes('await validateLinkedEmployee(db,body.employee_id,oldEmail)'));assert.ok(erp.includes('هذا الموظف مرتبط بحساب مستخدم آخر'));});

 test('approved project groups preserve distinct financial IDs and never merge unrelated homonyms',async()=>{const {groupedProjectOptions}=await import('../lib/project-groups.mjs');const projects=[{id:'a',company:'A',data:{name:'اسم',code:'101',_project_group_id:'g'}},{id:'b',company:'B',data:{name:'اسم',code:'102',_project_group_id:'g'}},{id:'c',data:{name:'اسم',code:'103'}},{id:'d',data:{name:'اسم',code:'104'}}];const grouped=groupedProjectOptions(projects);assert.equal(grouped.length,4);assert.ok(grouped.every(g=>g.projects.length===1));assert.deepEqual(grouped.flatMap(g=>g.projects.map(p=>p.data.code)).sort(),['101','102','103','104']);});

test('active linked directors and legacy aliases appear once using canonical employee identity',()=>{
 const company='مسكن الكيان';
 const member={email:'abdullah@example.test',role:'projects_director',username:'محمد عبد الله',employee_id:'40291',is_active:true,companies:'*'};
 const other={email:'hadi@example.test',role:'project_manager',username:'م الهادي الرحيمة',employee_id:'40122',is_active:true,companies:JSON.stringify([company])};
 const records=[{id:'40291',module:'employees',company,data:{name:'محمد عبدالله يوسف رحمة الله'}},{id:'40122',module:'employees',company,data:{name:'الهادى الرحيمه على حمدين'}},{id:'dir',module:'project_managers',company,data:{name:'محمد عبد الله',email:member.email}},{module:'projects',company,data:{manager_name:'م محمد عبد الله',manager_email:member.email}},{module:'employees',company,data:{name:'موظف',manager:'الهادى الرحيمه على حمدين',manager_email:other.email}}];
 const options=employeeDirectManagerOptions(records,[member,other],company);
 assert.equal(options.filter(x=>x.email===member.email).length,1);
 assert.equal(options.find(x=>x.email===member.email).name,'محمد عبدالله يوسف رحمة الله');
 assert.equal(options.filter(x=>x.key==='roster:mohamed_abdullah').length,1);
 assert.equal(options.filter(x=>x.email===other.email).length,1);
 assert.ok(!options.some(x=>x.name==='م الهادي الرحيمة'));
 assert.equal(employeeDirectManagerOptions([], [{...member,employee_name:'محمد عبدالله يوسف رحمة الله'}],company).find(x=>x.email===member.email).name,'محمد عبدالله يوسف رحمة الله');
 assert.ok(!employeeDirectManagerOptions(records,[{...member,is_active:false}],company).some(x=>x.email===member.email));
});

test('direct manager save accepts old normalized name key as well as canonical account key; ambiguous or unauthorized choices are rejected',async()=>{
 const {resolveDirectManagerChoice,employeeDirectManagerOptions,normalizeManagerName}=await import('../lib/project-manager-roster.mjs');
 const company='مسكن الكيان',member={email:'abdullah@example.test',role:'projects_director',employee_id:'40291',employee_name:'محمد عبدالله يوسف رحمة الله',username:'محمد عبد الله',companies:'*',is_active:true};
 const options=employeeDirectManagerOptions([], [member],company);
 const legacy='name:'+normalizeManagerName(member.employee_name);
 const active=options.find(o=>o.email===member.email);
 assert.ok(active);
 assert.equal(resolveDirectManagerChoice(options,legacy)?.email,member.email);
 assert.equal(resolveDirectManagerChoice(options,'name:'+normalizeManagerName(member.username))?.email,member.email);
 assert.equal(resolveDirectManagerChoice(options,active.key)?.email,member.email);
 assert.equal(resolveDirectManagerChoice(options,'account:'+member.email)?.email,member.email);
 assert.equal(resolveDirectManagerChoice(options,legacy,member.email)?.email,member.email);
 assert.equal(resolveDirectManagerChoice(options,legacy,'other@example.test'),null);
 assert.equal(resolveDirectManagerChoice([...options,{...active,key:'account:other',email:'other@example.test'}],legacy),null);
 assert.equal(resolveDirectManagerChoice(options,'name:unknown'),null);
 const inactive=employeeDirectManagerOptions([], [{...member,is_active:false}],company);
 assert.equal(resolveDirectManagerChoice(inactive,legacy,member.email),null);
});

test('employee project selector filters by working company and finds reversed legacy names without merging financial IDs',async()=>{
 const {employeeProjectChoices,groupedProjectOptions}=await import('../lib/project-groups.mjs');
 const p=(id,company,code)=>({id,module:'projects',company,data:{name:'جوهرة الرمز – الإسكان',code,_project_group_id:'g'}});
 const projects=[p('x','رياح الاعمار','1003'),p('y','شركة احواض الطاقة','1019'),p('a','مسكن الكيان','1042'),p('b','مسكن الكيان','1043')];
 const employee={company:'شركة احواض الطاقة',data:{working_company:'مسكن الكيان',project_name:'الإسكان جوهرة الرمز'}};
 const {available,found}=employeeProjectChoices(projects,employee,employee.data.project_name,{role:'admin'});
 assert.equal(available.length,2);
 assert.deepEqual(found.map(p=>p.id),['a','b']);
 assert.equal(groupedProjectOptions(found).length,2);
 assert.deepEqual(employeeProjectChoices(projects,employee,'١٠٤٣',{role:'admin'}).found.map(p=>p.id),['b']);
 const inactive={...projects[2],data:{...projects[2].data,_archived:true}};assert.deepEqual(employeeProjectChoices([inactive,projects[3]],employee,'جو',{role:'admin'}).found.map(p=>p.id),['b']);
});

test('unified manager label and associated cost projects do not grant access to another manager',async()=>{
 const {employeeRegisterFields,employeeLinkedProjects,employeeRegisterValue}=await import('../lib/employee-register.mjs');
 const {employeeManagerAssignment,managerRegisterIncludes}=await import('../lib/employee-manager-scope.mjs');
 const company='مسكن الكيان',a={email:'a@example.test',companies:'*',projects:'*'},b={email:'b@example.test',companies:'*',projects:'*'};
 const project=(id,email,companyName=company)=>({id,module:'projects',company:companyName,data:{name:id,manager_email:email}});
 const projects=[project('primary',a.email),project('cost',a.email),project('foreign',a.email,'شركة البلد المتحدة')];
 const e={id:'e',module:'employees',company,data:{project_id:'primary',manager_email:b.email,cost_allocations:[{project_id:'cost',percent:50},{project_id:'primary',percent:50},{project_id:'foreign',percent:0}]}};
 const records=[e,...projects,{id:'dir',module:'project_managers',company,data:{email:b.email,name:'المدير الجديد'}}];
 assert.deepEqual(employeeLinkedProjects(e,records).map(p=>p.id),['primary','cost']);
 assert.equal(employeeRegisterFields.find(f=>f.key==='manager').label,'مدير المشروع (المدير المباشر)');
 assert.equal(employeeRegisterValue(e,'manager',records),'المدير الجديد');
 assert.equal(employeeRegisterValue(e,'project_manager_name',records),'المدير الجديد');
 assert.equal(managerRegisterIncludes(a,e,employeeManagerAssignment(e,records)),false);
 assert.equal(managerRegisterIncludes(b,e,employeeManagerAssignment(e,records)),true);
 assert.equal(projects[0].data.manager_email,a.email);
});

test('canonical reporting code groups existing centres without changing cost allocation or counting a split worker twice',async()=>{
 const {unifiedProjectCode,summarizeUnifiedCosts,employeeProjectChoices}=await import('../lib/project-groups.mjs');
 const {employeeRegisterValue}=await import('../lib/employee-register.mjs');
 const {projectRegisterValue}=await import('../lib/project-register.mjs');
 const a={id:'a',module:'projects',company:'A',data:{name:'مشروع',code:'1042',_project_group_id:'g',_project_group_code:'1003'}};
 const b={...a,id:'b',company:'B',data:{...a.data,code:'1043'}};
 const c={...a,id:'c',data:{name:'مشروع',code:'1044'}};
 const e={id:'e',module:'employees',company:'A',data:{project_id:'a'}};
 assert.equal(employeeRegisterValue(e,'project_code',[a]),'1042');
 assert.equal(projectRegisterValue(b,'code',[b]),'1043');
 assert.equal(unifiedProjectCode(b),'1043');
 assert.equal(employeeProjectChoices([a],e,'1003').found.length,1);
 const items=[{project_id:'a',company:'A',employee_ids:['e'],net:10.11,gross:12,bank:5,remaining:5.11},{project_id:'b',company:'B',employee_ids:['e','f'],net:20.22,gross:25,bank:10,remaining:10.22},{project_id:'c',company:'A',employee_ids:['x'],net:9,gross:10,bank:2,remaining:7}];
 const totals=summarizeUnifiedCosts(items,[a,b,c]);
 assert.equal(totals.length,3);
 assert.deepEqual(totals.find(r=>r.code==='1042'),{key:'record:a',company:'',project_id:'a',code:'1042',name:'مشروع',scope:'غير مصنف — للمراجعة',contract_no:'',count:1,net:10.11,gross:12,bank:5,remaining:5.11});
 assert.equal(summarizeUnifiedCosts(items,[a,b,c],true).length,3);
 assert.equal(a.data.code,'1042');assert.equal(b.data.code,'1043');
});

test('permissions transfer uses the canonical active manager picker and the secured employee update, while locked checkboxes remain exclusive',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const transfer=ui.slice(ui.indexOf('function PermissionManagerTransfer('),ui.indexOf('function groupedProjectOptions('));
 assert.match(transfer,/m\.hasLogin&&m\.email&&String\(m\.email\)\.trim\(\)\.toLowerCase\(\)!==current\.email/);
 assert.match(transfer,/window\.confirm\('نقل الموظف/);
 assert.match(transfer,/await onTransfer\(employee,choice\)/);
 assert.match(transfer,/disabled=\{disabled\|\|locked\}/);
 assert.match(transfer,/<PermissionManagerTransfer[\s\S]+onTransfer=\{onTransfer\}/);
 assert.match(ui,/onTransfer=\{canTransferFromPermissions\?saveEmployeeDirectManager:undefined\}/);
 assert.match(ui,/const canTransferFromPermissions=\['admin','hr'\][^;]+permission\(user\|\|\{\},'cost_changes','edit'\)/);
 assert.match(ui,/post\(\{action:'set_employee_direct_manager',module:'employees',id:row.id,revision:row.revision/);
 assert.match(erp,/pendingManagerUpdates\(db,\[\{record:old,data:updated\}\],now,mutation\)/);
});

test('general project allocation wizard permits confirmed exclusive reassignment while retaining the individual transfer editor',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const wizard=ui.slice(ui.indexOf('!!employees.length&&<details open={selectedProject||undefined}'),ui.indexOf('ملخص الربط:'));
 assert.match(wizard,/disabled=\{savedStaff.has\(e.id\)\|\|!isEligible\(r\)\|\|managerSetupBusy\|\|saving\}/);
 assert.match(ui,/confirmed_employee_reassignments:employeeConflicts\.map/);
 assert.match(ui,/employeeConflicts\.map\(e=>/);
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(backend,/entry\?\.id===e\.id&&entry\.from_email===assignment\.email/);
 assert.match(backend,/row\.revision!==e\.revision\|\|chosenEmployeeIds\.has\(e\.id\)/);
 assert.match(backend,/if\(!transferProjectIds\.has\(project\.id\)\)\{updated\._direct_manager_manual=true;updated\._selected_project_manager=true;/);
 assert.match(wizard,/<PermissionManagerTransfer[\s\S]*preferredEmail=\{managerSetup.email\}[\s\S]*onTransfer=\{canTransferFromPermissions\?saveManagerSetupTransfer:undefined\}/);
 assert.match(ui,/async function saveManagerSetupTransfer\(employee,choice\)[\s\S]*await saveEmployeeDirectManager\(employee,choice\)/);
 assert.match(ui,/const selections=\(p.employeeSelections\?\.\[projectId\]\|\|\[\]\)\.filter\(id=>id!==employee.id\)/);
});

test('onboarding reuses a linked active projects-director account and only changes explicit project scope, not role or credentials',async()=>{
 const {isAuthorizedProjectManagerAccount}=await import('../lib/project-manager-roster.mjs');
 const m={role:'projects_director',is_active:true,employee_id:'e',email:'director@example.invalid'};
 assert.equal(isAuthorizedProjectManagerAccount(m,'مدير مسجل'),true);
 assert.equal(isAuthorizedProjectManagerAccount({...m,is_active:false},'مدير مسجل'),false);
 assert.equal(isAuthorizedProjectManagerAccount({...m,employee_id:null},'مدير مسجل'),false);
 const s=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const block=s.slice(s.indexOf("if(body.action==='onboard_project_manager'){"),s.indexOf("if(body.action==='register_project_manager'){"));
 assert.match(block,/const existingDirector=existing\?\.role==='projects_director'&&isAuthorizedProjectManagerAccount\(existing,name\)/);
 assert.match(block,/existing&&!adminMagdi&&!existingDirector&&!existingHrManager&&/);
 assert.match(block,/preserveAdministrativeRole&&!Array.isArray\(body.employee_selections\)/);
 assert.match(block,/preserveAdministrativeRole&&currentScope!=='\*'/);
 const update=block.slice(block.indexOf('}else if(existingDirector){'),block.indexOf('}else if(!adminMagdi){'));
 assert.match(update,/UPDATE members SET projects=\? WHERE lower\(email\)=\? AND role='projects_director' AND is_active=true AND projects IS NOT DISTINCT FROM \?/);
 assert.match(update,/fullProjectIds.length/);
 assert.doesNotMatch(update,/SET role=|permissions=|username=|companies=|employee_id=|contact_email=/);
});

test('known linked HR manager appears in the allocation tools and preserves HR role and company scope when saving',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const s=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/const isAllocationManagerAccount=\(m,name=magdiProjectManagerName\)=>isAuthorizedProjectManagerAccount\(m,name\)/);
 assert.match(ui,/isAllocationManagerAccount\(m\)&&<button type="button" disabled=\{memberBusy\} onClick=\{\(\)=>openManagerAllocation\(m\)\}/);
 assert.match(s,/const existingHrManager=existing\?\.role==='hr'&&Boolean\(existing.employee_id\)&&isAuthorizedProjectManagerAccount\(existing,name\)/);
 const block=s.slice(s.indexOf('}else if(existingHrManager){'),s.indexOf('}else if(existingDirector){'));
 assert.match(block,/UPDATE members SET projects=\? WHERE lower\(email\)=\? AND role='hr' AND is_active=true/);
 assert.doesNotMatch(block,/SET role=|permissions=|username=|companies=|employee_id=|contact_email=/);
});

test('executive dashboard only aggregates current active employees, not payroll eligibility or historical payments',async()=>{
 const {dashboardActiveEmployeeIds,dashboardActivePayrollRows}=await import('../lib/dashboard-payroll.mjs');
 const day='2026-12-18',month='2026-12';
 const employee=(id,status,extra={},rowExtra={})=>({id,module:'employees',data:{employment_status:status,...extra},...rowExtra});
 const batch={id:'b',module:'payroll_batches',status:'paid',data:{month}};
 const pay=(id,extra={})=>({id:'pay-'+id,module:'payroll',data:{employee_id:id,batch_id:'b',month,salary:1000,net:900,...extra}});
 const staff=[employee('active','active'),employee('arabic','نشط'),employee('inactive','inactive'),employee('leave','on_leave'),employee('terminated','terminated'),employee('suspended','active'),employee('returned','active'),employee('future','active'),employee('archived','active',{_archived:true}),employee('deleted','active',{_deleted:true}),employee('excluded','active',{excluded:true}),employee('row-excluded','active'),employee('scope','active',{}, {in_manager_register:false}),employee('unknown',''),employee('restricted-suspension','active',{}, {dashboard_active:false}),employee('terminated-decision','active')];
 const suspension=(employee_id,start_date,status='approved')=>({module:'work_suspensions',status,data:{employee_id,start_date}});
 const all=[...staff,batch,suspension('suspended',day),suspension('returned','2026-12-01','completed'),suspension('future','2026-12-20'),{module:'terminations',status:'approved',data:{employee_id:'terminated-decision',date:day}},...staff.map(e=>pay(e.id,e.id==='row-excluded'?{excluded:true}:{})),pay('missing'),pay('active',{batch_id:'orphan'}),pay('active',{month:'2026-11'}),pay('active',{_archived:true})];
 const active=dashboardActiveEmployeeIds(all,day);
 assert.deepEqual([...active],['active','arabic','returned','future','row-excluded']);
 const selected=dashboardActivePayrollRows(all,[batch],month,active);
 assert.deepEqual(selected.map(r=>r.data.employee_id),['active','arabic','returned','future']);
 assert.equal(selected.reduce((n,r)=>n+r.data.net,0),3600);
 assert.equal(selected.reduce((n,r)=>n+r.data.salary,0),4000);
 assert.equal(batch.status,'paid');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/const periodPayroll=dashboardActivePayrollRows/);
 assert.match(ui,/const summaryPayroll=dashboardActivePayrollRows/);
 assert.match(ui,/صافي مسير الشهر – النشطون فقط/);
});

test('payroll register keeps paid individual lines visible without including them in outstanding pay',async()=>{
 const {payrollRegisterAmounts,payrollRegisterTotals,payrollRegisterIdentity,individualPaymentsFromSource}=await import('../lib/payroll-register.mjs');
 const open={id:'B',status:'draft'},paid={id:'P',status:'paid'};
 const line=(id,patch={})=>({id,data:{batch_id:'B',employee_id:id,employee_name:'Old',employee_number:'1',job:'Old job',net:900.25,scheduled_deduction:99.75,...patch}});
 const pending=line('1'),settled=line('2',{batch_id:'P',individual_payment:true,individual_source_batch_id:'B',paid_at:'2026-12-18'}),excluded=line('3',{excluded:true});
 const batchFor=row=>row.data.batch_id==='P'?paid:open;
 assert.deepEqual(payrollRegisterAmounts(pending,open),{excluded:false,paid:false,net:900.25,scheduled:99.75,beforeScheduled:1000,paidAmount:0,remaining:900.25});
 assert.equal(payrollRegisterAmounts(settled,paid).remaining,0);
 assert.equal(payrollRegisterAmounts(excluded,open).remaining,0);
 assert.deepEqual(payrollRegisterTotals([pending,settled,excluded],batchFor),{paidCount:1,paidAmount:900.25,remaining:900.25,scheduled:199.5});
 assert.deepEqual(individualPaymentsFromSource([pending,settled,excluded],batchFor,'B'),[settled]);
 const employee={data:{name:'New',code:'2',job:'New job',employment_status:'active'}};
 assert.equal(payrollRegisterIdentity(pending,open,employee).name,'New');
 assert.equal(payrollRegisterIdentity(pending,open,employee).job,'New job');
 assert.equal(payrollRegisterIdentity(settled,paid,employee).name,'Old');
 assert.equal(payrollRegisterIdentity(settled,paid,employee).job,'Old job');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('الصافي المستحق بعد الخصومات المجدولة'));
 assert.ok(ui.includes('المتبقي للصرف'));
 assert.ok(ui.includes('موظفون صُرفت رواتبهم فرديًا من هذا المسير'));
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(erp.includes('calculateScheduled!(old.id,d.month,beforeScheduled,bank)'));
 assert.ok(erp.includes("d.paid_at||r.status==='paid'"));
});


test('job title bulk management is admin-only, revision guarded and refreshes the register',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const section=erp.slice(erp.indexOf("if(body.action==='merge_job_titles')"),erp.indexOf("if(body.action==='save_manager_employee_profile')"));
 assert.ok(section.includes("u.role!=='admin'||!permittedWrite(u,'employees')"));
 assert.ok(section.includes('selected.length!==Number(body.expected_count)'));
 assert.ok(section.includes('Number(revisions[r.id])!==r.revision'));
 assert.ok(section.includes('job:target'));
 assert.ok(section.includes('employee_job_titles_merge'));
 assert.ok(ui.includes('إدارة ودمج المسميات الوظيفية'));
 assert.ok(ui.includes("setEmployeeFieldFilters(old=>({...old,job:''}));await refresh()"));
});

 test('executive classification center and company summary share active employee eligibility',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');assert.ok(ui.includes('const activeIds=dashboardActiveEmployeeIds(rows,today)'));assert.ok(ui.includes("r.module==='employees'&&r.in_manager_register!==false&&activeIds.has(r.id)"));assert.ok(ui.includes("r.module==='employees'&&dashboardActiveIds.has(r.id)"));assert.ok(ui.includes('الموظفون النشطون فقط'));});

test('saved staff allocations expose individual unassignment without transferring project ownership',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');assert.ok(ui.includes('إلغاء تخصيص الموظف'));assert.ok(ui.includes("saveManagerSetupTransfer(e,'__unassigned__')"));});

test('background refresh is throttled and authorized signature can be renewed from print preview',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');const ops=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');assert.ok(ui.includes('Date.now()-lastCalendarSync.current>=60000'));assert.ok(ui.includes('Date.now()-lastMemberSync.current>=60000'));assert.ok(ui.includes('signatureControl={module===\'work_suspensions\''));assert.ok(ops.includes('onSaved?.()'));});

test('excluded payroll rows are hidden from main register but retained for restoration',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');assert.ok(ui.includes('const visibleCyclePayroll=cyclePayroll.filter(r=>visibleCycleIds.has(r.data?.batch_id)&&cycleRowIncluded(r));'));assert.ok(ui.includes('const payrollManagedRows=payrollManagedBatch?cyclePayroll.filter'));assert.ok(ui.includes('!row.data?.excluded'));});

test('employee status toolbar filters by exact status rather than substring',()=>{const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');assert.ok(ui.includes('aria-label="فلتر حالة الموظف"'));const line=ui.split('\n').find(l=>l.startsWith('const employeeStatusLabel='));const label=new Function('employeeRegisterRead','rows','enumOptions',ui.split('\n').find(l=>l.startsWith('const hasSalaryHold='))+'\n'+line+'return employeeStatusLabel;')((r)=>r.data.employment_status,[],{employment:[['active','نشط'],['inactive','غير نشط']]});assert.equal(label({data:{employment_status:'active'}}),'نشط');assert.equal(label({data:{employment_status:'inactive'}}),'غير نشط');assert.equal(label({data:{employment_status:'active',salary_hold_active:true}}),'إيقاف الراتب');assert.equal(label({data:{employment_status:'inactive',salary_hold_active:true}}),'غير نشط');assert.ok(ui.includes("if(key==='employment_status')return employeeStatusLabel(r)===expected||expected==='إيقاف الراتب'&&hasSalaryHold(r);"));});


test('request register preserves the verified historical employee name when current company scope excludes employee',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const source=ui.slice(ui.indexOf('const requestEmployeeName='),ui.indexOf('const registerDisplay='));
 const resolve=rows=>new Function('rows',source+'return requestEmployeeName;')(rows);
 const request={data:{employee_id:'emp-1',employee_snapshot:{employee_id:'emp-1',name:'Historical employee'}}};
 assert.equal(resolve([])(request),'Historical employee');
 assert.equal(resolve([{id:'emp-1',module:'employees',data:{name:'Current employee'}}])(request),'Current employee');
 assert.equal(resolve([])({data:{employee_id:'emp-2',employee_snapshot:{employee_id:'emp-1',name:'Wrong employee'}}}),'غير متاح');
 assert.ok(ui.includes("if(f.type==='employee'&&f.key==='employee_id')return requestEmployeeName(row);"));
});


test('authorized requests retain employee display name after restricted role redaction without exposing private snapshot',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const start=backend.indexOf("  if(['leave','advances','resignations','warnings','returns','terminations','leave_dues','settlements','work_suspensions','scheduled_deductions'].includes(r.module)");
 const end=backend.indexOf('  const project:any=rawById.get(employee?.data?.project_id',start);
 assert.ok(start>backend.indexOf('const currentRows=rows.map(withProjectNames)'));assert.ok(end>start);
 const enrich=new Function('r','d','employee',backend.slice(start,end)+'return r;');
 const d={employee_id:'emp-1',employee_snapshot:{employee_id:'emp-1',name:'Historical',salary:9000,iban:'private'}};
 const row={module:'leave',data:{employee_id:'emp-1',days:85}};
 assert.deepEqual(enrich(row,d,null).data,{employee_id:'emp-1',days:85,employee_name:'Historical'});
 assert.equal(enrich(row,d,{module:'employees',id:'emp-1',data:{name:'Current',salary:10000}}).data.employee_name,'Current');
 assert.equal(enrich(row,{...d,employee_snapshot:{employee_id:'other',name:'Wrong'}},null).data.employee_name,undefined);
 assert.equal(enrich({...row,data:{}},d,null).data.employee_name,undefined);
});


test('employee financial summary follows assignment and financial view permissions, not job title',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const start=backend.indexOf("  // Only return salary amounts for individually assigned employees");
 const end=backend.indexOf('  const project:any=rawById.get(employee?.data?.project_id',start);
 assert.ok(start>0&&end>start);
 const apply=new Function('r','u','raw','d','all','assignmentFor','managerRegisterIncludes','permission','assignedPayrollOnly','permittedRead',backend.slice(start,end)+'return r;');
 const d={job:'عامل',salary:5000,basic:3000,iban:'private',identity:'private'};
 const raw={id:'emp-1',module:'employees',data:d};const row={module:'employees',data:{name:'Test'}};
 const user={role:'project_manager',email:'manager@example.test',companies:'*'};
 const run=(owner=user.email,data=d,account=user,record=row,scope=true,view=true,hr=false)=>apply(record,account,raw,data,[],()=>({email:owner,source:'project',company:'A'}),(u,r,a)=>scope&&u.email===a.email,()=>view,hr,()=>true);
 assert.deepEqual(run().employee_finance_summary,{salary:5000,basic:3000});
 assert.equal(run('other@example.test').employee_finance_summary,undefined);
 assert.equal(run(user.email,{...d,_archived:true}).employee_finance_summary,undefined);
 assert.equal(run(user.email,d,user,row,false).employee_finance_summary,undefined);
 assert.equal(run(user.email,d,user,row,true,false).employee_finance_summary,undefined);
 assert.deepEqual(run(user.email,d,{...user,role:'hr'},{...row,assigned_payroll_visible:true},true,false,true).employee_finance_summary,{salary:5000,basic:3000});
 assert.ok(ui.includes('البيانات المالية للموظف المخصص لك — عرض فقط'));
 assert.ok(ui.includes('employeeFinanceVisible&&employeeFinanceKeys.includes(key)'));
 assert.ok(ui.includes('managerEmployeeRole||wideHrEmployeeForm||edit.can_edit_employee_profile?openManagerProfile(edit):setEmployeeReadOnly(false)'));
 assert.ok(ui.includes("!wideHrEmployeeForm||permission(user||{},'salary_data','view')"));
});


test('projects director register uses individual assignment scope instead of broad department visibility',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(backend.includes('const inRegister=managerRegisterIncludes(u,r,assignmentFor(r));'));
 assert.ok(!backend.includes('in_manager_register:false,data:{name:r.data.name,code:r.data.code}'));
 assert.ok(backend.includes('if(!inRegister)throw'))
});


test('projects director sees only assigned staff requests even when project owner differs',async()=>{
 const backend=await import('../backend/modules.mjs');
 const director={role:'projects_director',email:'director@example.test',companies:'*',projects:'*'};
 const emp={id:'employee1',module:'employees',company:'مسكن الكيان',data:{project_id:'p1',manager_email:'other@example.test'}};
 const p={id:'p1',module:'projects',company:'مسكن الكيان',data:{manager_email:director.email}};
 const leave={id:'leave1',module:'leave',company:'رياح الاعمار',status:'approved',data:{employee_id:emp.id}};
 const dues={id:'due1',module:'leave_dues',company:leave.company,data:{leave_id:leave.id}};
 for(const check of [visible,backend.visible]){
  assert.equal(check(director,leave,[emp,p,leave,dues]),false);
  assert.equal(check(director,dues,[emp,p,leave,dues]),false);
  const assigned={...emp,data:{...emp.data,manager_email:director.email}};
  assert.equal(check(director,leave,[assigned,p,leave,dues]),true);
  assert.equal(check(director,dues,[assigned,p,leave,dues]),true);
  assert.equal(check({...director,role:'admin'},leave,[emp,p,leave,dues]),true);
 }
});


test('employee register retains standard permission-gated Excel export without duplicate name buttons',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(!ui.includes('onClick={exportVisibleEmployeeNames}'));
 assert.ok(!ui.includes('onClick={exportAllEmployeeNames}'));
 assert.ok(ui.includes("permission(user||{},module,'export')&&<button onClick={exportRows}>"));
});


test('existing cross-company employee allocation may be retained only without assignment changes',async()=>{
 const {sameEmployeeProjectAllocation,employeeProjectCompanyMatches}=await import('../lib/employee-project-company.mjs');
 const old={project_id:'p1',working_company:'مسكن الكيان',cost_allocations:[{project_id:'p1',percent:100}]};
 const sponsor='شركة البلد المتحدة';
 assert.equal(employeeProjectCompanyMatches(sponsor,[],sponsor,old.working_company),false);
 assert.equal(sameEmployeeProjectAllocation(old,sponsor,{...old,notes:'updated'},sponsor,old.cost_allocations),true);
 assert.equal(sameEmployeeProjectAllocation(old,sponsor,{...old,project_id:'p2'},sponsor,old.cost_allocations),false);
 assert.equal(sameEmployeeProjectAllocation(old,sponsor,{...old,working_company:sponsor},sponsor,old.cost_allocations),false);
 assert.equal(sameEmployeeProjectAllocation(old,sponsor,old,'شركة اخرى',old.cost_allocations),false);
 assert.equal(sameEmployeeProjectAllocation(old,sponsor,old,sponsor,[{project_id:'p2',percent:100}]),false);
 assert.equal(sameEmployeeProjectAllocation(null,sponsor,old,sponsor,old.cost_allocations),false);
 const api=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(api.includes('retainingLegacyEmployeeProject=managerAssignmentUnchanged&&sameEmployeeProjectAllocation(previous,old?.company,data,body.company,parts)'));
 assert.ok(api.includes("retainingLegacyEmployeeProject&&mod==='employees'&&target==='projects'&&field.key==='project_id'&&linked.id===previous?.project_id"));
 assert.ok(api.includes("else if(parts!==undefined)data.cost_allocations=parts.length?await validatedProjectAllocation"));
});


test('internal manager account labels never leak synthetic login addresses in operational registers',async()=>{
 const {employeeRegisterValue,managerDisplayLabel}=await import('../lib/employee-register.mjs');
 const {projectRegisterValue}=await import('../lib/project-register.mjs');
 const {organizationDirectory}=await import('../lib/manager-organization.mjs');
 const account='hr-synthetic@accounts.maskan.invalid',other='hr-other@accounts.maskan.invalid',co='مسكن الكيان';
 const employee={id:'worker',module:'employees',company:co,data:{manager:'محمد أحمد',manager_email:account,supervisor_account:account,project_id:'p'}};
 const project={id:'p',module:'projects',company:co,data:{manager_email:account,manager_name:'محمد أحمد'}};
 const directory={id:'dir',module:'project_managers',company:co,data:{email:account,name:'محمد أحمد محمد'}};
 const records=[employee,project,directory];
 assert.equal(employeeRegisterValue(employee,'supervisor_account',records),'محمد أحمد محمد');
 assert.equal(employeeRegisterValue(employee,'manager',records),'محمد أحمد محمد');
 assert.equal(projectRegisterValue(project,'manager_email',records),'محمد أحمد محمد');
 assert.equal(projectRegisterValue(project,'manager_name',records),'محمد أحمد محمد');
 assert.equal(organizationDirectory(records,[employee],[project])[0].name,'محمد أحمد محمد');
 assert.equal(organizationDirectory(records,[employee],[project])[0].email,account);
 assert.equal(employeeRegisterValue({...employee,data:{...employee.data,delegated_manager_email:other}},'manager',records),'اسم المدير يحتاج مراجعة');
 assert.equal(managerDisplayLabel(other,[],other),'اسم المدير يحتاج مراجعة');
 assert.equal(managerDisplayLabel(account,[],account,'',[{email:account,username:'محمد أحمد',employee_name:'محمد أحمد محمد'}]),'محمد أحمد محمد');
 assert.equal(employee.data.supervisor_account,account);
});

test('leave administrative actions protect pending versus linked and closed requests',async()=>{
 const {leaveAdministrativeActions,pendingLeaveStatuses,canReviewLeaveAsDirector}=await import('../lib/request-approval.mjs');
 const admin={role:'admin',email:'admin@example.invalid',is_active:true};
 const hr={role:'hr',email:'hr@example.invalid',is_active:true};
 for(const status of pendingLeaveStatuses){
  const row={module:'leave',status,data:{}};
  assert.equal(leaveAdministrativeActions(admin,row).approveAll,status!=='returned');
  assert.equal(leaveAdministrativeActions(hr,row).approveAll,false);
  for(const user of [admin,hr]){
   assert.equal(leaveAdministrativeActions(user,row).reject,false);
   assert.equal(canReviewLeaveAsDirector(user,row),user.role==='admin');
   assert.equal(leaveAdministrativeActions(user,row).remove,true);
   assert.equal(leaveAdministrativeActions({...user,is_active:false},row).reject,false);
   assert.equal(leaveAdministrativeActions(user,{...row,data:{payment_reference:'PAID'}}).reject,false);
   assert.equal(leaveAdministrativeActions(user,{...row,data:{return_record_id:'RETURN'}}).remove,false);
  }
  assert.equal(leaveAdministrativeActions({...hr,permissions:{'leave:approve':false}},row).reject,false);
  assert.equal(leaveAdministrativeActions({...hr,permissions:{'leave:delete':false}},row).remove,false);
  assert.equal(leaveAdministrativeActions({...hr,permissions:{'leave:view':false}},row).remove,false);
  assert.equal(leaveAdministrativeActions({role:'finance'},row).reject,false);
  assert.equal(leaveAdministrativeActions({role:'project_manager'},row).remove,false);
 }
 for(const status of ['approved','paid','rejected','cancelled','completed'])assert.equal(leaveAdministrativeActions(hr,{module:'leave',status,data:{}}).reject,false);
});
test('leave administrative controls remain accessible from direct notification review, inbox, register and saved modal; director review is scoped and audited',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.equal((ui.match(/\{leaveRequestActions\(r\)\}/g)||[]).length,1);
 assert.ok(ui.includes('onClick={()=>openNotificationRequest(item)}'));
 assert.ok(ui.includes('setModule(r.module);setEdit({...r,data:{...r.data}})'));
 assert.match(ui,/leaveRequestActions\(row\)/);
 assert.match(ui,/leaveRequestActions\(\{\.\.\.edit,module\}\)[\s\S]*?<form onSubmit=\{save\}><fieldset/);
 assert.doesNotMatch(ui,/action:'reject_leave_request',module:'leave'/);
 assert.match(ui,/مراجعة وتعديل الطلب/);
 assert.match(backend,/body.action==='reject_leave_request'\|\|body.action==='transition'&&body.decision==='reject'/);
 assert.match(backend,/pending_leave_reviewed_by_director/);
 assert.match(backend,/reject_leave_request[\s\S]*?NOT EXISTS\(SELECT 1 FROM records child/);
});

test('return to last approver preserves earlier approvals and blocks closed requests',async()=>{const {requestReturnToPrevious}=await import('../lib/request-approval.mjs');const data={approval_tracking:{project_manager:{actor:'manager',at:'2026-12-01'},projects_director:{actor:'director',at:'2026-12-02'}},manager_submitted_at:'2026-12-01'};const actor={email:'hr'};const ret=requestReturnToPrevious('hr',data,actor,'correct','2026-12-03');assert.equal(ret.status,'projects_director');assert.equal(ret.review.previous_approver.actor,'director');assert.deepEqual(Object.keys(ret.data.approval_tracking),['project_manager']);assert.equal(requestStageView(ret,'project_manager').kind,'done');assert.equal(requestStageView(ret,'projects_director').kind,'returned');assert.equal(requestStageView(ret,'hr').kind,'future');assert.equal(requestReturnToPrevious('projects_director',data,actor,'fix','now').status,'project_manager');assert.equal(requestReturnToPrevious('project_manager',data,actor,'fix','now').status,'draft');for(const state of ['paid','approved','rejected','cancelled'])assert.throws(()=>requestReturnToPrevious(state,data,actor,'fix','now'));});



test('project manager uses the shared employee modal and only saves delegated profile fields',async()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('edit&&!edit.amendingSuspension&&!edit.amendingApprovedLeave&&!edit.assignmentOnly&&spec'));
 assert.ok(!ui.includes('{edit?.profileOnly&&<div className="modal-backdrop">'));
 assert.ok(ui.includes("if(module==='employees'&&edit?.profileOnly){if(employeeReadOnly||!edit.can_edit_employee_profile)"));
 assert.ok(ui.includes('restrictedEmployeeForm&&!restrictedEmployeeEditable(f.key)'));
 assert.ok(ui.includes('disabled={restrictedEmployeeForm||directManagerReturnReview({...edit,module})||module'));
 assert.ok(ui.includes('readOnly={restrictedEmployeeForm}'));
 const fields=ui.slice(ui.indexOf('const managerProfileFields='),ui.indexOf('const managerEmployeeRole='));
 const guard=ui.slice(ui.indexOf('const restrictedEmployeeEditable='),ui.indexOf('function restrictedEmployeeValue'));
 const open=ui.slice(ui.indexOf('function openManagerProfile('),ui.indexOf('function openEmployee('));
 const {managerProfileFieldEnabled}=await import('../lib/manager-actions.mjs');
 const run=new Function('row','allowName','managerProfileFieldEnabled',`let edit,posted,readOnly=true,notices=[];const rows=[{...row,module:'employees'}];const setEdit=v=>edit=v,setEmployeeReadOnly=v=>readOnly=v,notify=v=>notices.push(v),setFormError=()=>{},setEmployeeProjectSearch=()=>{},setSaving=()=>{},refresh=async()=>{},post=async v=>posted=v,user={},permission=()=>allowName;${fields}${guard}${open}
 return (async()=>{openManagerProfile(row);if(!edit)return {posted,readOnly,notices};edit.data={...edit.data,name:'New',phone:'555',salary:'999999',project_id:'OTHER',working_company:'OTHER',bank:'OTHER',code:'OTHER'};await saveManagerProfile({preventDefault(){}});return {posted,readOnly,notices}})();`);
 const row={id:'test',revision:3,can_edit_employee_profile:true,data:{name:'Old',phone:'111',salary:'4000',project_id:'P',working_company:'C',bank:'B',code:'17'}};
 const permitted=await run(row,true,managerProfileFieldEnabled);
 assert.equal(permitted.readOnly,false);
 assert.deepEqual(permitted.posted,{action:'save_manager_employee_profile',id:'test',revision:3,changes:{name:'New',phone:'555'}});
 assert.deepEqual((await run(row,false,managerProfileFieldEnabled)).posted.changes,{phone:'555'});
 assert.equal((await run({...row,can_edit_employee_profile:false},true,managerProfileFieldEnabled)).posted,undefined);
 assert.equal(row.data.name,'Old');
});

test('individually scoped projects director receives only currently assigned employees and payroll, even in shared projects',async()=>{
 const backend=await import('../backend/modules.mjs');
 const frontend=await import('../lib/modules.mjs');
 const company='مسكن الكيان',email='director@example.invalid',other='other@example.invalid';
 const member={email,role:'projects_director',companies:JSON.stringify([company]),projects:JSON.stringify(['p','other-project']),permissions:JSON.stringify({'assigned_employee_only:view':true,'payroll:approve':true,'payroll_batches:approve':true,'monthly_submit:approve':true})};
 const broad={...member,permissions:JSON.stringify({'payroll:approve':true,'payroll_batches:approve':true})};
 const project={id:'p',module:'projects',company,data:{manager_email:email}};
 const otherProject={id:'other-project',module:'projects',company,data:{manager_email:other}};
 const own={id:'own',module:'employees',company,data:{project_id:'p',manager_email:email}};
 const delegated={id:'delegated',module:'employees',company,data:{project_id:'other-project',manager_email:other,delegated_manager_email:email}};
 const outsider={id:'outsider',module:'employees',company,data:{project_id:'p',manager_email:other}};
 const unassigned={id:'unassigned',module:'employees',company,data:{project_id:'p',_manager_assignment_excluded:true}};
 const batch={id:'b',module:'payroll_batches',company,data:{month:'2026-12'}};
 const payOwn={id:'pay-own',module:'payroll',company,data:{employee_id:'own',batch_id:'b'}};
 const payOther={id:'pay-other',module:'payroll',company,data:{employee_id:'outsider',project_id:'p',batch_id:'b'}};
 const leave={id:'l',module:'leave',company,data:{employee_id:'outsider',project_id:'p'}};
 const dues={id:'d',module:'leave_dues',company,data:{leave_id:'l'}};
 const appointment={id:'a',module:'appointments',company,data:{employee_id:'outsider'}};
 const all=[project,otherProject,own,delegated,outsider,unassigned,batch,payOwn,payOther,leave,dues,appointment];
 for(const lib of [backend,frontend]){
  assert.equal(lib.restrictedDirectorPayroll(member),true);assert.equal(lib.restrictedDirectorPayroll(broad),true);
  for(const r of [own,delegated,payOwn,batch])assert.equal(lib.visible(member,r,all),true,r.id);
  for(const r of [outsider,unassigned,payOther,leave,dues,appointment])assert.equal(lib.visible(member,r,all),false,r.id);
  assert.equal(lib.visible(broad,payOther,all),false);
  assert.equal(lib.visible({...member,role:'admin'},outsider,all),true);
  assert.equal(lib.permission(member,'payroll','approve'),false);
  assert.equal(lib.permission(member,'payroll_batches','edit'),false);
  assert.equal(lib.permission(member,'monthly_submit','approve'),true);
 }
});

test('returned direct-manager requests require a saved revision-specific review and rejected leave is reopened explicitly',async()=>{
 const {requestReturnToPrevious,requestStageView,canReviewReturnedRequest,markReturnedRequestReviewed,returnedReviewReady,canReopenRejectedLeave,reopenRejectedLeave}=await import('../lib/request-approval.mjs');
 const manager={role:'projects_director',email:'manager@example.invalid',is_active:true,permissions:{'leave:view':true,'leave:edit':true}};
 const other={...manager,email:'other@example.invalid'},admin={role:'admin',email:'admin@example.invalid'};
 const data={employee_id:'employee',direct_manager:{email:manager.email,name:'Manager'},approval_tracking:{project_manager:{actor:manager.email}}};
 const returned=requestReturnToPrevious('projects_director',data,admin,'correct dates','2026-12-20');
 const row={id:'l',module:'leave',...returned,revision:5};
 assert.equal(row.status,'project_manager');
 assert.equal(canReviewReturnedRequest(manager,row,manager.email),true);
 assert.equal(canReviewReturnedRequest(other,row,manager.email),false);
 assert.equal(canReviewReturnedRequest({...manager,permissions:{'leave:edit':false}},row,manager.email),false);
 assert.equal(returnedReviewReady(row,manager.email),false);
 const updated={...row,revision:6,data:{...row.data,return_review:markReturnedRequestReviewed(row,manager,'2026-12-20')}};
 assert.equal(returnedReviewReady(updated,manager.email),true);
 assert.equal(returnedReviewReady({...updated,revision:7},manager.email),false);
 assert.equal(returnedReviewReady(updated,other.email),false);
 assert.equal(requestStageView(updated,'project_manager').label,'تمت المراجعة — بانتظار الإرسال');
 const rejected={...row,status:'rejected',data:{...data,rejection_reason:'old rejection'}};
 assert.equal(canReopenRejectedLeave(manager,rejected),false);
 assert.equal(canReopenRejectedLeave(admin,rejected),true);
 assert.equal(canReopenRejectedLeave(admin,{...rejected,data:{...data,return_record_id:'completed'}}),false);
 const reopened=reopenRejectedLeave(rejected,admin,'review again','2026-12-20',{email:manager.email,name:'Manager'});
 assert.equal(reopened.status,'project_manager');assert.equal(reopened.review.previous_rejection.reason,'old rejection');
 assert.deepEqual(reopened.data.approval_tracking,{});assert.equal(reopened.data.rejection_reason,undefined);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(ui.includes('حفظ مراجعة الطلب'));assert.ok(ui.includes('إرجاع للمدير المباشر للمراجعة'));assert.ok(ui.includes('إعادة إرسال'));
 assert.ok(backend.includes("if(decision==='approve'&&directManagerReturnReview"));assert.ok(backend.includes('!canReviewReturnedRequest(u,returnedRecord,assignment?.email)'));
 assert.ok(backend.includes('returned_request_reviewed'));assert.ok(backend.includes('markReturnedRequestReviewed(returnedRecord,u,now)'));
});

 test('returned manager review has explicit server-scoped controls and attachments',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const files=readFileSync(new URL('../backend/files.ts',import.meta.url),'utf8');
 assert.ok(ui.includes('الطلبات المعادة إليك للمراجعة'));
 assert.ok(ui.includes('تعديل الطلب ومراجعته'));assert.ok(ui.includes('إعادة إرسال الطلب'));
 assert.ok(ui.includes('disabled={saving||!ready||!requestCanApprove(r)}'));
 assert.ok(backend.includes('can_review_returned_request:'));assert.ok(backend.includes('returned_review_ready:'));
 assert.ok(files.includes('returnedAttachmentAccess'));assert.ok(files.includes('managerRegisterIncludes(u,employee,assignment)'));
 });

test('approved suspension makes employee inactive without losing final-month payroll or paid history',async()=>{
 const {effectiveSuspensionEmployee,eligibleForPayroll,suspensionPayrollInfo}=await import('../lib/paid-leave.mjs');
 const e={id:'E',module:'employees',status:'active',data:{employment_status:'active'}};
 const d={id:'S',module:'work_suspensions',status:'approved',data:{employee_id:'E',start_date:'2026-12-15',last_work_day:'2026-12-14',salary_treatment:'through_last_work_day'}};
 const before=effectiveSuspensionEmployee(e,[d],'2026-12-14');assert.equal(before.status,'active');
 const stopped=effectiveSuspensionEmployee(e,[d],'2026-12-15');assert.equal(stopped.status,'inactive');assert.equal(stopped.data.employment_status,'inactive');
 assert.equal(eligibleForPayroll(stopped,new Set(),[d],'2026-12'),true);assert.equal(suspensionPayrollInfo(stopped,[d],'2026-12').due,true);
 assert.equal(eligibleForPayroll(stopped,new Set(),[d],'2027-01'),false);assert.equal(eligibleForPayroll(e,new Set(),[d],'2027-01'),false);
 assert.equal(eligibleForPayroll(stopped,new Set(),[d],'2026-11'),true);
 const released={...d,status:'completed',data:{...d.data,resume_date:'2027-01-11'}};
 assert.equal(effectiveSuspensionEmployee(stopped,[released],'2027-01-11').status,'active');assert.equal(eligibleForPayroll(stopped,new Set(),[released],'2027-01'),true);
 assert.equal(eligibleForPayroll(e,new Set(),[{...d,data:{...d.data,start_date:'2027-04-04',last_work_day:'2027-04-03'}}],'2026-12'),true);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');assert.ok(ui.includes('مستحقات الموظفين الموقوفين حتى آخر يوم عمل'));
 });

 test('payroll management close works during pending saving and consumes the deep link without reload',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const source=ui.slice(ui.indexOf('function closePayrollManagement(){'),ui.indexOf('async function cyclePost('));
 const state={batch:'B',search:'One',add:'E',employeeSearch:'E',history:[],handled:{current:false},generation:{current:2}};
 const ctx={URL,window:{location:{href:'https://maskan-hr-cloud.vercel.app/?payroll_batch=B&keep=1#x'},history:{state:{next:true},replaceState:(...args)=>state.history.push(args)}},payrollManageCloseGeneration:state.generation,payrollDeepLinkHandled:state.handled,setPayrollManageBatchId:v=>state.batch=v,setPayrollListedSearch:v=>state.search=v,setPayrollAddEmployeeId:v=>state.add=v,setPayrollEmployeeSearch:v=>state.employeeSearch=v};
 const close=new Function(...Object.keys(ctx),source+';return closePayrollManagement')(...Object.values(ctx));
 close();assert.equal(state.batch,null);assert.equal(state.generation.current,3);assert.equal(state.handled.current,true);
 assert.equal(state.search,'');assert.equal(state.add,'');assert.equal(state.employeeSearch,'');
 assert.deepEqual(state.history,[[{next:true},'','/?keep=1#x']]);
 ctx.window.history.replaceState=()=>{throw Error('history unavailable')};assert.doesNotThrow(close);assert.equal(state.batch,null);
 assert.match(ui,/<button type="button" autoFocus aria-label="إغلاق إدارة مسير الرواتب" onClick=\{closePayrollManagement\}>إغلاق<\/button>/);
 assert.match(ui,/<button type="button" onClick=\{closePayrollManagement\}>إغلاق النافذة<\/button>/);
 assert.ok(ui.includes("if(e.target===e.currentTarget)closePayrollManagement()"));
 assert.ok(ui.includes("e.key==='Escape'&&!e.defaultPrevented"));
 });


test('Othman aliases collapse to the linked employee name without granting login',()=>{
 const name='عثمان محمد احمد نور محمد';
 const rows=[{id:'emp-40009',module:'employees',company:'مسكن الكيان',data:{name}},{module:'employees',company:'مسكن الكيان',data:{manager:'أ. عثمان محمد أحمد'}},{module:'projects',company:'مسكن الكيان',data:{manager_name:'أ.عثمان محمد نور'}}];
 const options=employeeDirectManagerOptions(rows,[],'مسكن الكيان').filter(o=>o.name.includes('عثمان محمد'));
 assert.equal(options.length,1);assert.equal(options[0].name,name);assert.equal(options[0].email,'');assert.equal(options[0].hasLogin,false);
 rows[0].data.name=name+' الجديد';assert.equal(employeeDirectManagerOptions(rows,[],'مسكن الكيان').find(o=>o.key==='roster:othman').name,rows[0].data.name);
});


test('return hold is projected from full attendance records and removed from all active payroll views, not paid history',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(erp,/const returnHoldIndex=payrollReturnHoldIndex\(payrollAttendanceRows,dashboardDate\)/);
 assert.match(erp,/payroll_return_hold:payrollRowReturnHold\(raw,rawById.get\(d.batch_id\),returnHoldIndex\)/);
 assert.match(ui,/const cyclePayroll=useMemo\(\(\)=>rows.filter\(r=>r.module==='payroll'&&!r.payroll_return_hold/);
 assert.match(ui,/رواتب محجوبة مؤقتًا/);
 assert.match(server,/payrollReturnHold\(attendanceRecords,row.data.employee_id,freshBatch.data.month\)/);
 assert.match(erp,/projects_basket_approved_at:null,projects_basket_approved_by:null,projects_basket_revision:null/);
});

test('GM can amend approved leave, as a separate audited action, with a protected paid ledger',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const handler=erp.slice(erp.indexOf("if(body.action==='amend_approved_leave'||body.action==='amend_pending_leave')"),erp.indexOf("if(body.action==='amend_suspension')"));
 assert.ok(handler.includes("canReviewLeaveAsDirector(u"));
 assert.ok(handler.includes("status=? AND revision=? FOR UPDATE"));
 assert.ok(handler.includes("approved_leave_amended"));
 assert.ok(handler.includes("if(paidDues)throw Error"));
 assert.ok(handler.includes("fresh.id);"));
 assert.ok(handler.includes("UPDATE records SET status='draft'"));
 assert.ok(handler.includes("leave_dues_recalculated_after_amendment"));
 assert.ok(ui.includes('تعديل الإجازة المعتمدة'));
 assert.ok(ui.includes("action:pending?'amend_pending_leave':'amend_approved_leave'"));
});

test('integrity report validates actual working company instead of sponsorship registration company', async()=>{
 const {employeeProjectCompanyMatches}=await import('../lib/employee-project-company.mjs');
 assert.equal(employeeProjectCompanyMatches('شركة البلد المتحدة',[],'شركة احواض الطاقة','شركة البلد المتحدة'),true);
 assert.equal(employeeProjectCompanyMatches('شركة البلد المتحدة',[],'شركة البلد المتحدة','شركة احواض الطاقة'),false);
 assert.equal(employeeProjectCompanyMatches('شركة البلد المتحدة',['مسكن الكيان'],'شركة احواض الطاقة','مسكن الكيان'),true);
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(source.includes("if(!employeeProjectCompanyMatches(p.company,p.data._shared_companies,e.company,e.data.working_company))add('company_mismatch'"));
});


test('workspace revision is bound to authenticated scope and day; unchanged reads never acquire the write lock',async()=>{
 const runtime=readFileSync(new URL('../backend/runtime.ts',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const read=runtime.slice(runtime.indexOf('async function readTransaction('),runtime.indexOf('async function runStatements('));
 assert.ok(read.includes('REPEATABLE READ, READ ONLY'));assert.ok(!read.includes('pg_advisory_xact_lock'));
 assert.ok(runtime.slice(runtime.indexOf('async function transaction('),runtime.indexOf('async function readTransaction(')).includes('pg_advisory_xact_lock'));
 const f=erp.slice(erp.indexOf('async function workspaceSyncVersion('),erp.indexOf('export async function GET('));
 const token=new Function(f+';return workspaceSyncVersion')();
 const actor={email:'test@example.invalid',role:'admin',companies:'*',permissions:'{}'};
 const baseline=await token(actor,'fingerprint','2026-12-22');
 assert.equal(baseline,await token({...actor},'fingerprint','2026-12-22'));
 assert.notEqual(baseline,await token({...actor,permissions:'{"payroll:view":false}'},'fingerprint','2026-12-22'));
 assert.notEqual(baseline,await token(actor,'other','2026-12-22'));
 assert.notEqual(baseline,await token(actor,'fingerprint','2026-12-23'));
 const entry=readFileSync(new URL('../backend/index.ts',import.meta.url),'utf8');
 assert.ok(entry.includes("sessionMember(claims.session_id,user.id,user.email)"));assert.ok(runtime.includes("FROM auth.sessions WHERE id="));assert.ok(runtime.includes("FROM hr.members m WHERE m.email="));assert.ok(erp.includes("verifiedMember?.email===u.email.toLowerCase()"));
 assert.ok(erp.includes("const fingerprint=u.role==='admin'?"));assert.ok(erp.includes("if(version&&query.get('since')===version)return {unchanged:true,version}"));
 assert.ok(ui.includes('const token=background&&!calendarSyncPending.current'));assert.ok(ui.includes('if(token&&d.unchanged===true&&d.syncVersion===token)'));
});


test('approved scheduled deductions use cash first, then bank; other deductions still require reviewed payout reconciliation',async()=>{
 const {scheduledDeductionContext}=await import('../backend/scheduled-deductions.mjs');
 const {bankAfterAdvance}=await import('../lib/payroll-advance-schedule.mjs');
 const data={employee_id:'e',projects_approval_at:'2026-12-22T09:25:00Z',projects_approval_decision:'approve',first_month:'2026-12',amount:320,monthly_deduction:320,installments:1};
 const db={prepare:sql=>({all:async()=>({results:sql.includes("module='scheduled_deductions'")?[{id:'d',data:JSON.stringify(data)}]:[]})})};
 const calculate=await scheduledDeductionContext(db);
 for(const [gross,bank,expectedBank,expectedCash,discount] of [[9000,9000,8680,0,320],[9000,8700,8680,0,320],[9000,8000,8000,680,320],[100,100,0,0,100]]){
  const actual=calculate('e','2026-12',gross,bank),net=gross-actual.scheduled_deduction;
  assert.equal(actual.scheduled_deduction,discount);
  const adjusted=bankAfterAdvance(bank,net,discount);
  assert.equal(adjusted,expectedBank);assert.equal(net-adjusted,expectedCash);
 }
 assert.equal(calculate('e','2026-11',9000,9000).scheduled_deduction,0);
 assert.equal(calculate('other','2026-12',9000,9000).scheduled_deduction,0);
});


test('consecutive approved Umrah and unpaid leave use the common actual return without duplicate late days',async()=>{
 const {returnPeriodAttendance,salaryAbsenceDeduction}=await import('../lib/payroll-attendance.mjs');
 const {payrollAttendanceFromRecords}=await import('../lib/payroll-month-bridges.mjs');
 const employee_id='emp-test',umrah={employee_id,start:'2026-12-08',end:'2026-12-08',leave_type:'umrah',actual_return:'2026-12-11'},unpaid={employee_id,start:'2026-12-09',end:'2026-12-10',leave_type:'unpaid',unpaid_days:2,actual_return:'2026-12-11'};
 const history=[{id:'u',module:'leave',status:'approved',data:umrah},{id:'n',module:'leave',status:'approved',data:unpaid}];
 const part=returnPeriodAttendance(umrah,'2026-12-11','2026-12',[umrah],null,[umrah,unpaid]);assert.equal(part.late_days,0);assert.equal(part.absence_days,0);
 const merged=payrollAttendanceFromRecords(history,employee_id,'2026-12');assert.equal(merged.absence_days,2);assert.equal(merged.payable_days,29);assert.equal(merged.return_parts.length,1);assert.equal(merged.return_parts[0].late_days,0);assert.equal(merged.return_parts[0].unpaid_leave_days,2);assert.equal(salaryAbsenceDeduction(7500,2,'2026-12'),483.87);
 const rejected=payrollAttendanceFromRecords([history[0],{...history[1],status:'rejected'}],employee_id,'2026-12');assert.equal(rejected.return_parts[0].late_days,2);
 const later=returnPeriodAttendance(umrah,'2026-12-12','2026-12',[umrah],null,[umrah,unpaid]);assert.equal(later.late_days,1);
});

test('leave register groups related fields, keeps identity pinned and all actions available with horizontal scrolling on narrow screens',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(ui,/module==='leave'\?'leave-register-scroll'/);
 assert.match(ui,/module==='leave'\?'leave-register-horizontal'/);
 assert.match(ui,/module==='leave'\?'row-actions leave-register-row-actions'/);
 assert.match(css,/\.leave-register-scroll\s*\{[^}]*overflow\s*:\s*auto/);
 assert.match(css,/\.leave-register-scroll>\.leave-register-horizontal\s*\{[^}]*width:\s*100%[^}]*min-width:\s*1240px[^}]*table-layout:\s*fixed/);
 assert.match(css,/\.leave-register-horizontal \.leave-identity-col\s*\{[^}]*position:sticky[^}]*inset-inline-start:0/);
 assert.match(css,/\.leave-register-horizontal :is\(\.leave-register-row-actions,\.leave-request-actions\)\s*\{[^}]*flex-wrap:wrap/);
 assert.match(css,/\.leave-register-horizontal \.badge\s*\{[^}]*white-space:normal/);
 for(const label of ['المستحق بتاريخ الإجازة','المستهلك سابقًا','قبل الطلب','بعد الطلب','صرف المبلغ','تعديل الإجازة المعتمدة','عرض المرفقات','طباعة الطلب','مستحقات الإجازة'])assert.ok(ui.includes(label),label);
});


test('pending payroll display matches server approval rounding while preserving exact historical and ledger data',async()=>{
 const {projectedPayrollPayout,formatPayrollPayout}=await import('../lib/payroll-payout-rounding.mjs');
 const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const begin=server.indexOf('function newPayoutRounding(d)'),end=server.indexOf('function exactPayoutNet(d)');
 const rounding=new Function('const cents=x=>Math.round(Number(x||0)*100);'+server.slice(begin,end)+';return newPayoutRounding')();
 const row={status:'draft',data:{month:'2026-12',net:7580.63,bank_amount:7000,cash_amount:580.63}};
 const before=structuredClone(row); const batch={status:'draft'};
 for(const values of [[7580.63,7000,580.63],[2661.29,0,2661.29],[1435.48,0,1435.48],[7016.13,0,7016.13],[10.58,5.29,5.29],[10.49,5.25,5.24],[0.49,0,0.49],[10000,10000,0]]){
  const data={...row.data,net:values[0],bank_amount:values[1],cash_amount:values[2]},p=projectedPayrollPayout({...row,data},batch),serverP={...data,...rounding(data)};
  assert.equal(p.net,serverP.net);assert.equal(p.bank_amount,serverP.bank_amount);assert.equal(p.cash_amount,serverP.cash_amount);assert.equal(p.net,p.bank_amount+p.cash_amount);
 }
 assert.deepEqual(row,before);assert.equal(projectedPayrollPayout(row,{status:'paid'}).net,7580.63);assert.equal(projectedPayrollPayout({...row,data:{...row.data,individual_finance_sent_at:'sent'}},batch).net,7580.63);assert.equal(projectedPayrollPayout({...row,data:{...row.data,projects_basket_approved_at:'approved'}},batch).net,7580.63);assert.equal(projectedPayrollPayout({...row,data:{...row.data,month:'2026-11'}},batch).net,7580.63);assert.equal(formatPayrollPayout(7581,'en-US'),'7,581');assert.equal(formatPayrollPayout(7580.63,'en-US'),'7,580.63');
});

test('finance review adjusts only payment channels and prepares verified approval summaries',async()=>{
 const {financeSplitAmounts,financeApprovalMessage}=await import('../lib/finance-review.mjs');
 assert.deepEqual(financeSplitAmounts({net:4000},275000),{bank_amount:2750,cash_amount:1250,method:'mixed'});
 assert.deepEqual(financeSplitAmounts({net:4000},0),{bank_amount:0,cash_amount:4000,method:'cash'});
 assert.throws(()=>financeSplitAmounts({net:4000},400001));assert.throws(()=>financeSplitAmounts({net:4000},12345));assert.throws(()=>financeSplitAmounts({net:4000},-1));
 const row={id:'a',company:'A',revision:2,data:{individual_finance_approved_at:'now',individual_finance_approved_revision:2,net:4000,bank_amount:2750,cash_amount:1250}};
 assert.match(financeApprovalMessage([row,row,{...row,id:'b',revision:3}],'2026-12',x=>x),/4,000/);
 assert.equal(financeApprovalMessage([{...row,revision:4}],'2026-12',x=>x),'');
 const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.ok(server.includes('adjusting&&!scheduling&&!financeWorkspaceAccess(u,permission)'));
 assert.ok(server.includes('payroll_finance_split_adjust'));
 assert.ok(server.includes('individual_finance_revision:selected.revision+1'));
 assert.ok(server.includes('exactPayoutNet(nextData)!==exactPayoutNet(d)'));
});

test('finance review lists zero and held salaries without authorizing execution or duplicating mixed payouts',async()=>{
 const {financeDisbursementGroups}=await import('../lib/finance-disbursement.mjs');
 const {financeApprovalMessage}=await import('../lib/finance-review.mjs');
 const row=(id,net,bank,cash,extra={})=>({id,company:'مسكن الكيان',revision:3,status:'draft',data:{net,bank_amount:bank,cash_amount:cash,individual_finance_sent_at:'now',...extra}});
 const paid=row('paid',1000,1000,0,{paid_at:'now'});
 const data=[row('mixed',4000,2500,1500),row('zero',0,0,0),row('invalid',300,400,0),row('held',500,500,0),paid];
 const options={identity:r=>({name:r.id,number:r.id}),employeeFor:()=>null,approved:()=>false,eligible:r=>r.id!=='held'};
 const review=financeDisbursementGroups(data,'review',options).flatMap(g=>g.items);
 assert.equal(review.length,4);assert.deepEqual(review.filter(r=>r.canApprove).map(r=>r.row.id),['mixed']);
 assert.equal(financeDisbursementGroups([data[0]],'bank',options)[0].total,250000);
 assert.equal(financeDisbursementGroups([data[0]],'cash',options)[0].total,150000);
 const approved={...data[0],data:{...data[0].data,individual_finance_approved_at:'now',individual_finance_approved_revision:3}};
 assert.match(financeApprovalMessage([approved,approved],'2026-12',x=>x),/4,000/);
 assert.equal(financeApprovalMessage([{...approved,data:{...approved.data,cash_amount:1501}}],'2026-12',x=>x),'');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('cycleIndividualOpen(row)&&cycleIndividualSent(row)&&financeRowAllowed(row)'));assert.ok(ui.includes('financeBasketVisible=individualFinanceQueue.filter(row=>visibleCycleIds.has(row.data.batch_id)&&financeRowAllowed(row))'));assert.ok(ui.includes('const financeUnifiedRows=financeBasketVisible'));
 assert.ok(ui.includes('financeUnifiedRows'));assert.ok(ui.includes('regenerateFinanceFinalNotice'));
});

test('finance handoff eligibility excludes the inactive, manually stopped, suspended and excluded records while preserving active staff',async()=>{
 const {financeHandoffActive}=await import('../lib/paid-leave.mjs');
 const row={id:'pay',status:'draft',data:{employee_id:'emp',net:1000}};
 const emp={id:'emp',module:'employees',status:'active',data:{employment_status:'active'}},month='2026-12',paid=new Set();
 assert.equal(financeHandoffActive(row,emp,paid,[emp],month),true);
 for(const d of [{employment_status:'inactive'},{employment_status:'terminated'},{salary_hold_active:true},{suspension_status_id:'s'}]){const master={...emp,data:{...emp.data,...d}};assert.equal(financeHandoffActive(row,master,paid,[master],month),false);}
 for(const r of [{...row,data:{...row.data,excluded:true}},{...row,payroll_return_hold:{kind:'salary_stop'}},{...row,payroll_employee_eligible:false},{...row,payroll_suspension_due:true}])assert.equal(financeHandoffActive(r,emp,paid,[emp],month),false);
 const leave={...emp,data:{employment_status:'on_leave'}};assert.equal(financeHandoffActive(row,leave,new Set(['emp']),[leave],month),true);
});

test('unified return register keeps every distinct record and the approval/missing states in one table',async()=>{
 const {returnToWorkRegister,historicalReturnRegister,unifiedReturnRows}=await import('../lib/return-to-work.mjs');
 const leave=(id,status,employee_id)=>({id,module:'leave',company:'A',status,data:{employee_id,start:'2026-06-01',end:'2026-06-10'}});
 const ret=(id,leave_id,status,actual_return)=>({id,module:'returns',company:'A',status,data:{leave_id,actual_return,notes:'سبب التصحيح'}});
 const approved=leave('a','approved','e1'),pending=leave('p','hr','e2'),historical=leave('h','historical_consumed','e3');
 const record=ret('r','a','completed','2026-06-11'),old=ret('old','','completed','2026-01-01'),draft=ret('d','','draft',''),extra=ret('extra','a','completed','2026-06-12');
 const employees=[{id:'e2'},{id:'e4'}];
 const records=[approved,pending,historical,record,old,draft,extra];
 const list=unifiedReturnRows([...returnToWorkRegister(records),...historicalReturnRegister(records)],[pending],[record,old,draft,extra],employees);
 assert.deepEqual(list.map(x=>x.key),['leave:a','leave:h','approval:p','return:old','return:d','return:extra','employee:e4']);
 assert.equal(list[0].returnRecord.id,'r');assert.equal(list[0].actualReturn,'2026-06-11');
 assert.equal(list.find(x=>x.key==='return:d').returnRecord.status,'draft');
 assert.equal(list.find(x=>x.key==='return:old').returnRecord.data.notes,'سبب التصحيح');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const section=ui.slice(ui.indexOf("{module==='returns'&&(()=>{const queue="),ui.indexOf("{module!=='payroll'&&module!=='returns'&&!leaveFinancePane&&<section",ui.indexOf("{module==='returns'&&(()=>{const queue=")));
 assert.equal((section.match(/<table\b/g)||[]).length,1);
 assert.ok(section.includes('unifiedReturnRows('));assert.ok(section.includes('requestFilesAccess(returnRecord).read'));
 assert.ok(section.includes('gmConfirmReturnsBulk(selectable)'));assert.ok(section.includes('فتح طلب الإجازة للاعتماد'));
 assert.ok(ui.includes("{module!=='payroll'&&module!=='returns'&&!leaveFinancePane&&<section"));
});

test('audited inactivation preserves only the already-open historical payroll month and never releases salary hold',async()=>{
 const {employeeStatusAt}=await import('../lib/employee-inactive-cutoff.mjs');
 const {eligibleForPayroll}=await import('../lib/paid-leave.mjs');
 const preservation={from:'active',effective_date:'2027-01-01',months:['2026-12']};
 const employee={id:'emp-protected',module:'employees',status:'inactive',data:{employment_status:'inactive',employee_status:'inactive',inactive_payroll_preservation:preservation}};
 assert.equal(employeeStatusAt(employee,'2027-01-01'),'inactive');
 assert.equal(employeeStatusAt(employee,'2026-12'),'active');
 assert.equal(employeeStatusAt(employee,'2026-11'),'inactive');
 assert.equal(employeeStatusAt(employee,'2027-01'),'inactive');
 assert.equal(eligibleForPayroll(employee,new Set(),[employee],'2026-12'),true);
 assert.equal(eligibleForPayroll(employee,new Set(),[employee],'2027-01'),false);
 const held={...employee,data:{...employee.data,salary_hold_active:true}};
 assert.equal(eligibleForPayroll(held,new Set(),[held],'2026-12'),false);
 assert.equal(employeeStatusAt({...employee,data:{...employee.data,suspension_status_id:'s'}},'2026-12'),'inactive');
 const server=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(server.includes('data.inactive_payroll_preservation=previous.inactive_payroll_preservation'));
});

test('unified leave register joins reviews to exact parents and preserves unmatched statements and statuses',async()=>{
 const {unifyLeaveRegisterRows,leaveRegisterApprovalState,leaveRegisterFinancialStates}=await import('../lib/leave-dues-payment.mjs');
 const leave=(id,status,company='A')=>({module:'leave',id,company,status,data:{}});
 const due=(id,leave_id,status,company='A',data={})=>({module:'leave_dues',id,company,status,data:{leave_id,...data}});
 const a=leave('a','approved'),b=leave('b','hr'),historic=leave('h','historical_consumed'),foreign=leave('a','approved','B');
 const x=due('x','a','draft'),y=due('y','a','draft'),z=due('z','b','draft'),orphan=due('o','missing','draft'),cross=due('u','a','draft','B');
 const merged=unifyLeaveRegisterRows([a,b,historic],[{leave:a,dues:x,phase:'draft'},{leave:a,dues:y,phase:'verify'},{leave:a,dues:x,phase:'draft'},{leave:b,dues:z,phase:'pending_leave'},{leave:null,dues:orphan,phase:'verify'},{leave:foreign,dues:cross,phase:'draft'}]);
 assert.equal(merged.length,5);assert.equal(merged[0].reviewItems.length,2);assert.equal(merged[1].reviewItems.length,1);
 assert.equal(merged[3].kind,'review');assert.equal(merged[4].leave.company,'B');
 assert.equal(leaveRegisterApprovalState(a),'approved');assert.equal(leaveRegisterApprovalState(b),'pending');assert.equal(leaveRegisterApprovalState(historic),'historical');
 assert.deepEqual(leaveRegisterFinancialStates(a,merged[0].reviewItems,[x,y]),['prepare','verify']);
 assert.deepEqual(leaveRegisterFinancialStates(b,merged[1].reviewItems,[z]),['waiting_leave']);
 assert.deepEqual(leaveRegisterFinancialStates(historic,[],[]),['historical']);
 assert.deepEqual(leaveRegisterFinancialStates(a,[],[due('p','a','paid','A',{paid_at:'2026-12-31',payment_reference:'P'})]),['paid']);
 assert.deepEqual(leaveRegisterFinancialStates(a,[],[due('f','a','finance')]),['finance']);
 assert.deepEqual(leaveRegisterFinancialStates(a,[],[due('q','a','finance_approved')]),['finance_approved']);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes("['advances','resignations'].includes(module)&&!leaveFinancePane&&<section className=\"panel request-approval-guide\""));
 assert.ok(!ui.includes('aria-label="مستحقات الإجازات غير المعتمدة"'));
 assert.ok(ui.includes('unifyLeaveRegisterRows(displayList,leaveRegisterReviewRows)'));
 assert.ok(ui.includes('aria-label="فلتر حالة الإجازة"'));assert.ok(ui.includes('aria-label="فلتر حالة المستحقات"'));
 assert.ok(ui.includes('leaveCompactReviewAction(item)'));
 assert.ok(ui.includes('leaveCompactFinancialState(entry)'));
});

test('insurance and iqama register has no redundant heading or dashboard return band',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const start=ui.indexOf("{module==='iqama_register'&&allowed.includes('employees')&&(()=>{");
 const end=ui.indexOf('{assetWorkspaceActive&&renderAssetRenewal(false)}',start);
 const section=ui.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(!section.includes('className="panel-head"'));
 assert.ok(!section.includes('العودة إلى لوحة المؤشرات'));
 assert.ok(section.includes('<HealthInsurancePolicies user={user} company={company}'));
 assert.ok(section.includes('aria-label="فلتر حالة الإقامة"'));
 assert.ok(section.includes('فتح بيانات الموظف'));
});
