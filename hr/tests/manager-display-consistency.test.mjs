import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {employeeRegisterValue,managerDisplayLabel} from '../lib/employee-register.mjs';
import {projectRegisterValue} from '../lib/project-register.mjs';
import {employeeManagerAssignment} from '../lib/employee-manager-scope.mjs';
import {managerAccountDisplayName} from '../lib/project-manager-roster.mjs';
import {companies} from '../lib/modules.mjs';
const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const start=ui.indexOf('const managerDirectoryForRequest='),end=ui.indexOf('function startEdit(row)',start);
const requestDisplay=(rows,members)=>new Function('rows','members','managerDisplayLabel','employeeManagerAssignment',ui.slice(start,end)+';return managerDirectoryForRequest;')(rows,members,managerDisplayLabel,employeeManagerAssignment);
for(const company of companies)for(const email of ['manager@example.invalid','manager@accounts.maskan.invalid']){
 test('manager full name is consistent after assignment and rename: '+company+' '+email,()=>{
  const manager={id:'manager',module:'employees',company,data:{name:'الاسم الكامل المحدث للمدير',employment_status:'active'}};
  const member={email,employee_id:manager.id,employee_name:'اسم قديم في الحساب',username:'اسم الدخول',role:'project_manager',companies:'*',projects:'*',is_active:true};
  const project={id:'project',module:'projects',company,data:{name:'مشروع',manager_email:email,manager_name:'اسم مشروع قديم'}};
  const worker={id:'worker',module:'employees',company,data:{name:'موظف',employment_status:'active',project_id:project.id,manager_email:email,manager:'اسم مختصر قديم'}};
  const directory={id:'directory',module:'project_managers',company,data:{name:'اسم الدليل القديم',email}};
  const rows=[manager,project,worker,directory],members=[member],request={module:'leave',company,data:{employee_id:worker.id,project_id:project.id,direct_manager:{email,name:'اسم قديم في الطلب'}}};
  const before=JSON.stringify({rows,members,request});
  for(const name of [managerAccountDisplayName(member,rows),managerDisplayLabel(email,rows,'اسم قديم',company,members),employeeRegisterValue(worker,'manager',rows,members),employeeRegisterValue(worker,'project_manager_name',rows,members),projectRegisterValue(project,'manager_name',rows,members),requestDisplay(rows,members)(request,company).name,requestDisplay(rows,members)(request,company).direct_name])assert.equal(name,manager.data.name);
  assert.equal(employeeManagerAssignment(worker,rows).email,email);
  assert.equal(JSON.stringify({rows,members,request}),before);
  assert.equal(employeeRegisterValue({...worker,data:{...worker.data,manager:'',manager_email:'',_manager_assignment_excluded:true}},'manager',rows,members),'');
 });
}
test('the affected permissions, allocation, request, project, print and export paths read canonical names',()=>{
 for(const fragment of [
  'جميع صلاحيات المستخدم: {managerAccountDisplayName(m,rows)',
  'تعيين {managerAccountDisplayName(member,records)',
  'reviewer:employeeRegisterValue(row,\'manager\',rows,members)',
  "projectRegisterValue(p,'manager_name',rows,members)",
  'managerDirectoryForRequest(r,r.company)?.direct_name',
  "changes.direct_manager=employeeRegisterValue(employee,'manager',rows,members)",
  'projectRegisterValue(r,f.key,rows,members)',
  'employeeRegisterValue(r,f.key,rows,members)',
  'const signedInName=managerAccountDisplayName('
 ])assert.ok(ui.includes(fragment),fragment);
});

test('documented project metadata is reflected without changing the direct-manager account or cost-center company',()=>{
 const company='مسكن الكيان',email='direct@example.invalid';
 const direct={id:'direct',module:'employees',company,data:{name:'المدير المباشر الحالي',employment_status:'active'}};
 const member={email,employee_id:direct.id,role:'project_manager',companies:'*',projects:'*',is_active:true};
 const project={id:'project-new',module:'projects',company,code:'1001',data:{name:'مشروع محدث',main_customer:'العميل',contract_no:'A-01',contract_numbers:['A-01','A-02'],executing_company:'رياح الاعمار',department:'السباكة والكهرباء',project_status:'قيد التنفيذ',project_manager_name:'مدير المشروع المعتمد بالملف',site_engineer:'مهندس الموقع',address:'الرياض',manager_email:email,manager_name:'المدير المباشر الحالي'}};
 const worker={id:'worker',module:'employees',company,data:{name:'موظف',project_id:project.id,manager_email:email,_direct_manager_manual:true,manager:'المدير المباشر الحالي',_project_metadata_id:project.id,project_customer:'قديم'}};
 const rows=[direct,project,worker],members=[member];
 assert.equal(projectRegisterValue(project,'manager_name',rows,members),'مدير المشروع المعتمد بالملف');
 assert.equal(projectRegisterValue(project,'contract_no',rows,members),'A-01، A-02');
 assert.equal(employeeRegisterValue(worker,'project_customer',rows,members),'العميل');
 assert.equal(employeeRegisterValue(worker,'project_contract_no',rows,members),'A-01، A-02');
 assert.equal(employeeRegisterValue(worker,'project_executing_company',rows,members),'رياح الاعمار');
 assert.equal(employeeRegisterValue(worker,'project_department',rows,members),'السباكة والكهرباء');
 assert.equal(employeeRegisterValue(worker,'project_status',rows,members),'قيد التنفيذ');
 assert.equal(employeeRegisterValue(worker,'project_documented_manager',rows,members),'مدير المشروع المعتمد بالملف');
 assert.equal(employeeRegisterValue(worker,'project_site_engineer',rows,members),'مهندس الموقع');
 assert.equal(employeeRegisterValue(worker,'manager',rows,members),'المدير المباشر الحالي');
 assert.equal(employeeManagerAssignment(worker,rows).email,email);
 assert.equal(worker.company,company);assert.equal(project.company,company);
 assert.equal(employeeRegisterValue({...worker,data:{...worker.data,project_id:'unrelated'}},'project_customer',[worker],members),'');
});
