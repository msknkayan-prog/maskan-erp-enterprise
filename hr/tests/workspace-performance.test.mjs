import test from 'node:test';
import assert from 'node:assert/strict';
import {retainUnchangedProjection,firstById,createInFlightRequestGroup} from '../lib/workspace-performance.mjs';

test('unchanged authorized projection retains reference; same-revision redactions, ownership and permissions invalidate it',()=>{
 const old=[{id:'e',revision:1,module:'employees',assigned_for_review:true,data:{salary:1200}}];
 assert.equal(retainUnchangedProjection(old,structuredClone(old)),old);
 for(const next of [[{...old[0],data:{}}],[{...old[0],assigned_for_review:false}],[],[{...old[0],revision:2}]]){
  assert.equal(retainUnchangedProjection(old,next),next);
 }
 const before={role:'hr',permissions:{'salary_data:view':true}};
 const after={role:'hr',permissions:{'salary_data:view':false}};
 assert.equal(retainUnchangedProjection(before,after),after);
});
test('indexed payroll employee lookups match Array.find for missing, duplicate and unrelated records',()=>{
 const rows=[{id:'e',module:'projects'},{id:'e',module:'employees',data:{salary:1200}},{id:'e',module:'employees',data:{salary:1500}}];
 const index=firstById(rows,'employees');
 for(const id of ['e','missing'])assert.equal(index.get(id),rows.find(r=>r.module==='employees'&&r.id===id));
});

import {employeeManagerAssignment,effectiveEmployeeManagerDisplay} from '../lib/employee-manager-scope.mjs';
import {payrollReturnHold,payrollReturnHoldIndex,payrollReturnHoldForMonth} from '../lib/return-to-work.mjs';
test('in-flight reads coalesce only identical actor/scope keys and always refresh after settlement',async()=>{
 const group=createInFlightRequestGroup();let calls=0,resolve;
 const first=group('admin:members',()=>{calls++;return new Promise(r=>{resolve=r})});
 assert.equal(group('admin:members',()=>assert.fail('duplicate fetch')),first);
 const other=group('hr:choices',async()=>{calls++;return ['limited']});
 assert.deepEqual(await other,['limited']);assert.equal(calls,2);
 resolve(['admin']);assert.deepEqual(await first,['admin']);
 assert.deepEqual(await group('admin:members',async()=>['updated']),['updated']);
 await assert.rejects(group('admin:members',async()=>{throw Error('failed')}),/failed/);
 assert.deepEqual(await group('admin:members',async()=>['retry']),['retry']);
});
test('narrow manager directory preserves assignment and display with unrelated and ambiguous rows',()=>{
 const company='مسكن الكيان',project={id:'p',module:'projects',company,data:{manager_email:'owner@test.invalid',manager_name:'Owner'}};
 const directory=[project,{id:'m',module:'project_managers',company,data:{name:'Direct',email:'direct@test.invalid'}}];
 const all=[{id:'p',module:'payroll',company,data:{}},...directory,{id:'m2',module:'project_managers',company,data:{name:'Direct',email:'other@test.invalid',_archived:true}}];
 const subset=all.filter(r=>['projects','project_managers'].includes(r.module));
 for(const data of [{project_id:'p'},{project_id:'p',manager:'Direct'},{project_id:'p',manager_email:'direct@test.invalid'},{project_id:'p',delegated_manager_email:'other@test.invalid'},{project_id:'p',_manager_assignment_excluded:true},{project_id:'missing'}]){
  const employee={id:'e',module:'employees',company,data};const before=employeeManagerAssignment(employee,all),after=employeeManagerAssignment(employee,subset);
  assert.deepEqual(after,before);assert.equal(effectiveEmployeeManagerDisplay(after,subset),effectiveEmployeeManagerDisplay(before,all));
 }
});
test('bulk indexed return holds agree with individual validation across months',()=>{
 const rows=[{id:'e',module:'employees',status:'active',data:{}},{id:'l',module:'leave',status:'approved',data:{employee_id:'e',start:'2026-12-10',end:'2026-12-11',leave_type:'annual'}}];
 const today='2026-12-21',index=payrollReturnHoldIndex(rows,today);
 for(const employee of ['e','missing'])for(const month of ['2026-11','2026-12','2027-01'])assert.deepEqual(payrollReturnHoldForMonth(index.get(employee),month),payrollReturnHold(rows,employee,month,today));
});

test('committed payroll patch updates only the selected revision and keeps other rows and master data unchanged',async()=>{
 const {applyPayrollWorkflowPatches}=await import('../lib/workspace-performance.mjs');
 const batch={id:'b',module:'payroll_batches',company:'A',revision:8,data:{month:'2026-12'}},salary={id:'s',module:'payroll',company:'A',revision:2,data:{batch_id:'b',employee_id:'e',net:3400,projects_basket_approved_at:'before'}},other={id:'s2',module:'payroll',company:'A',revision:2,data:{batch_id:'b',employee_id:'e2',net:2000}};
 const rows=[batch,salary,other],patch={id:'s',batch_id:'b',batch_revision:8,previous_revision:2,revision:3,changes:{projects_basket_approved_at:null,split_confirmed:false}};
 const next=applyPayrollWorkflowPatches(rows,[patch],['s']);
 assert.ok(next);assert.equal(next[1].revision,3);assert.equal(next[1].data.net,3400);assert.equal(next[1].data.projects_basket_approved_at,null);assert.equal(next[0],batch);assert.equal(next[2],other);assert.equal(rows[1].revision,2);
 for(const candidate of [{...patch,previous_revision:1},{...patch,batch_revision:7},{...patch,id:'s2'},{...patch,changes:{employee_id:'other'}}])assert.equal(applyPayrollWorkflowPatches(rows,[candidate],['s']),null);
 assert.equal(applyPayrollWorkflowPatches(rows,[patch],['s'],false),null);
 assert.equal(applyPayrollWorkflowPatches(rows,[patch],['s','s2']),null);
});
