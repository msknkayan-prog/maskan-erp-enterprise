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
  'managerDisplayLabel(p.data.manager_email,rows,p.data?.manager_name,p.company,members)',
  'managerDirectoryForRequest(r,r.company)?.direct_name',
  "changes.direct_manager=employeeRegisterValue(employee,'manager',rows,members)",
  'projectRegisterValue(r,f.key,rows,members)',
  'employeeRegisterValue(r,f.key,rows,members)',
  'const signedInName=managerAccountDisplayName('
 ])assert.ok(ui.includes(fragment),fragment);
});
