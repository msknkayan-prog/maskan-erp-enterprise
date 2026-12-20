import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as backend from '../backend/modules.mjs';
import * as frontend from '../lib/modules.mjs';
const company='مسكن الكيان',otherCompany='شركة البلد المتحدة';
const manager={role:'projects_director',email:'a@example.test',employee_id:'foreign',companies:'*',projects:'*',permissions:{'payroll:approve':true,'payroll_batches:approve':true}};
const other={...manager,email:'b@example.test'};
const row=(id,module,data,co=company,status='approved')=>({id,module,company:co,status,data});
function fixtures(){
 const project=row('p','projects',{manager_email:manager.email}),foreignProject=row('q','projects',{manager_email:other.email});
 const own=row('own','employees',{project_id:'p',manager_email:manager.email}),foreign=row('foreign','employees',{project_id:'p',manager_email:other.email}),independent=row('independent','employees',{project_id:'q',delegated_manager_email:manager.email,manager_email:other.email}),unassigned=row('unassigned','employees',{project_id:'p',_manager_assignment_excluded:true});
 const byModule=['leave','advances','resignations','warnings','work_suspensions','scheduled_deductions','settlements','terminations','performance_reviews','attendance','appointments'];
 const relations=byModule.flatMap(m=>[row(m+'-own',m,{employee_id:'own'}),row(m+'-foreign',m,{employee_id:'foreign',direct_manager:{email:manager.email}}),row(m+'-orphan',m,{employee_snapshot:{name:'unverified'}})]);
 const batch=row('batch','payroll_batches',{employee_count:2}),foreignBatch=row('other-batch','payroll_batches',{employee_count:1});
 const payroll=[row('pay-own','payroll',{employee_id:'own',batch_id:'batch'}),row('pay-foreign','payroll',{employee_id:'foreign',batch_id:'batch'}),row('pay-only-foreign','payroll',{employee_id:'foreign',batch_id:'other-batch'})];
 const indirect=[row('return-own','returns',{leave_id:'leave-own'}),row('dues-foreign','leave_dues',{leave_id:'leave-foreign'}),row('repay-foreign','repayments',{advance_id:'advances-foreign'}),row('bad-ref','leave_dues',{employee_id:'own',leave_id:'leave-foreign'}),row('missing-ref','returns',{employee_id:'own',leave_id:'missing'})];
 return [project,foreignProject,own,foreign,independent,unassigned,...relations,batch,foreignBatch,...payroll,...indirect];
}
for(const [label,lib] of [['server',backend],['client',frontend]]){
 test(label+': every project manager role is exclusively scoped across all linked modules and both review modes',()=>{
  const all=fixtures();
  for(const role of ['project_manager','projects_director'])for(const reviewOnly of [false,true]){
   const actor={...manager,role};
   assert.equal(lib.assignedEmployeeScopeRequired(actor),true);
   for(const r of all.filter(r=>r.id==='own'||r.id==='independent'||r.id==='batch'||r.id==='return-own'||r.id.endsWith('-own')))assert.equal(lib.visible(actor,r,all,reviewOnly),true,r.id);
   for(const r of all.filter(r=>r.id==='foreign'||r.id==='unassigned'||r.id==='other-batch'||r.id==='pay-only-foreign'||r.id==='bad-ref'||r.id==='missing-ref'||r.id.endsWith('-foreign')||r.id.endsWith('-orphan')))assert.equal(lib.visible(actor,r,all,reviewOnly),false,r.id);
   assert.equal(lib.visible(actor,all.find(r=>r.id==='foreign'),all,false),false,'own account employee is not a manager-register exception');
  }
 });
 test(label+': finance and HR are exempt and remain subject to existing permissions and company filters',()=>{
  const all=fixtures(),foreign=all.find(r=>r.id==='foreign'),leave=all.find(r=>r.id==='leave-foreign');
  for(const role of ['admin','finance','hr']){
   const actor={...manager,role,permissions:{}};
   assert.equal(lib.assignedEmployeeScopeRequired(actor),false);
   assert.equal(lib.visible(actor,foreign,all),true,role);
   assert.equal(lib.visible(actor,leave,all),true,role);
  }
  assert.equal(lib.assignedPayrollScopeRequired({...manager,role:'hr',permissions:{assigned_payroll_only:true}}),true);
  assert.equal(lib.visible({...manager,role:'finance',companies:JSON.stringify([otherCompany])},foreign,all),false);
 });
 test(label+': changing allocation transfers access immediately and never grants access to both managers',()=>{
  const all=fixtures(),subject=all.find(r=>r.id==='own'),request=all.find(r=>r.id==='leave-own');
  assert.equal(lib.visible(manager,request,all),true);
  assert.equal(lib.visible(other,request,all),false);
  subject.data.manager_email=other.email;
  assert.equal(lib.visible(manager,request,all),false);
  assert.equal(lib.visible(other,request,all),true);
 });
}
test('server protects API output, attachment and shared payroll batch against direct foreign-record access',()=>{
 const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 const erp=read('backend/erp.ts'),files=read('backend/files.ts'),attendance=read('backend/attendance.ts'),review=read('backend/performance-reviews.ts'),payroll=read('backend/payroll-cycle.ts'),delegation=read('backend/general-delegation.ts');
 assert.ok(erp.includes('permittedRead(u,r.module)&&visible(u,r,all,false,payrollScope)'));
 assert.ok(!erp.includes('in_manager_register:false,data:{name:r.data.name,code:r.data.code}'));
 assert.ok(erp.includes('assignedPayrollScopeRequired(u)&&r.module===\'payroll_batches\''));
 assert.ok(files.includes('assignedEmployeeScopeRequired(u)||!permission(u,\'payroll\',\'view\')'));
 assert.ok(files.includes('!visible(u,row,rows)'));
 assert.ok(attendance.includes('visible(u,r,all,true)'));
 assert.ok(!attendance.includes('r.id===u.employee_id||visible'));
 assert.ok(review.includes('!visible(u,{...r,company},all)'));
 assert.ok(payroll.includes('!managerPayrollScope(u,directory).includes(selected)'));
 assert.ok(delegation.includes('delegatedRecordAllowed(actor,r.id,scope)'));
});
