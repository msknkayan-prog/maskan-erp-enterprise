import test from 'node:test';
import assert from 'node:assert/strict';
import {organizationDirectory,organizationGroups,matchingManager,approvedPayrollNotice} from '../lib/manager-organization.mjs';
const company='مسكن الكيان',p={id:'p',module:'projects',company,data:{name:'مشروع',manager_email:'a@example.com',manager_name:'أ'}};
const employee=(id,email,extra={})=>({id,module:'employees',company,data:{name:id,job:'مراقب',project_id:'p',manager_email:email,...extra}});
test('independent manager assignment overrides project owner and is printed once',()=>{
 const a=employee('one','b@example.com'),b=employee('two','a@example.com'),c=employee('three','b@example.com',{_archived:true});
 const rows=[p,a,b,c],dir=organizationDirectory(rows,[a,b,c],[p]);
 const owner=dir.find(d=>d.email==='a@example.com'),independent=dir.find(d=>d.email==='b@example.com');
 assert.ok(!matchingManager(a,rows,owner.key));assert.ok(matchingManager(a,rows,independent.key));
 const groups=organizationGroups(rows,[a,a,b,c],independent.key);
 assert.equal(groups.length,1);assert.deepEqual(groups[0].staff.map(s=>[s.name,s.job]),[['one','مشرف']]);
});
test('no WhatsApp sharing before approval or payroll personal data in notice',()=>{
 const batch={company,status:'draft',data:{month:'2026-12',net:9000,employee_name:'private'}};
 assert.equal(approvedPayrollNotice(batch,'https://example.com'),null);
 batch.status='finance_review'; const msg=approvedPayrollNotice(batch,'https://example.com');
 assert.match(msg,/2026-12/);assert.match(msg,/https:\/\/example.com\//);assert.doesNotMatch(msg,/9000|private/);
});

test('approved notice points to exact batch without including salary data',()=>{const batch={id:'batch-123',company,status:'finance_review',data:{month:'2026-12',salary:5500}};const msg=approvedPayrollNotice(batch,'https://example.com');assert.match(msg,/payroll_batch=batch-123/);assert.doesNotMatch(msg,/5500/);assert.equal(approvedPayrollNotice({...batch,status:'draft'},'https://example.com'),null);});

test('organization print uses linked full employee name without changing staff or project bindings',()=>{
 for(const account of ['manager@example.com','hr-test@accounts.maskan.invalid']){
  const fullName='امجد فؤاد محمد راجح';
  const project={...p,data:{...p.data,manager_email:account,manager_name:'أمجد فؤاد'}};
  const directory={id:'directory',module:'project_managers',company,data:{name:'م. أمجد الدعاس',email:account}};
  const manager={id:'manager-employee',module:'employees',company,data:{name:fullName}};
  const worker=employee('worker',account);
  const rows=[project,directory,manager,worker];
  const members=[{email:account,employee_id:manager.id,username:'أمجد فؤاد',is_active:true}];
  const oldView=organizationDirectory(rows,[worker],[project]);
  const view=organizationDirectory(rows,[worker],[project],members);
  assert.equal(view.length,1);
  assert.equal(view[0].name,fullName);
  assert.equal(view[0].key,oldView[0].key);
  assert.equal(view[0].email,oldView[0].email);
  assert.deepEqual(view[0].projects,oldView[0].projects);
  assert.deepEqual(organizationGroups(rows,[worker],view[0].key),organizationGroups(rows,[worker],oldView[0].key));
 }
});
