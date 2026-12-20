import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as front from '../lib/modules.mjs';
import * as back from '../backend/modules.mjs';
const p={id:'p1',module:'projects',company:'مسكن الكيان',data:{manager_email:'other@example.com'}};
const staff={id:'employee1',module:'employees',company:'رياح الاعمار',status:'active',data:{working_company:'مسكن الكيان',employment_status:'active',project_id:p.id,manager_email:'director@example.com',_direct_manager_manual:true}};
const other={id:'employee2',module:'employees',company:'مسكن الكيان',status:'active',data:{working_company:'مسكن الكيان',employment_status:'active',project_id:p.id,manager_email:'other@example.com'}};
const row={id:'pay1',module:'payroll',company:'مسكن الكيان',data:{employee_id:staff.id,batch_id:'b1'}};
const another={...row,id:'pay2',data:{employee_id:other.id,batch_id:'b2'}};
const b1={id:'b1',module:'payroll_batches',company:'مسكن الكيان',data:{month:'2026-12',employee_count:100}};
const b2={...b1,id:'b2'};
const all=[p,staff,other,row,another,b1,b2];
const director={role:'projects_director',email:'director@example.com',companies:'*',projects:'*',permissions:{'payroll:approve':false,'payroll_batches:approve':false,'monthly_submit:approve':true,'cost_changes:edit':false}};
test('manager without general approval sees own individual payroll and batch only on both frontend and backend',()=>{
 for(const mod of [front,back]){
  assert.equal(mod.restrictedDirectorPayroll(director),true);
  assert.equal(mod.assignedPayrollScopeRequired(director),true);
  assert.equal(mod.visible(director,row,all),true);
  assert.equal(mod.visible(director,another,all),false);
  assert.equal(mod.visible(director,b1,all),true);
  assert.equal(mod.visible(director,b2,all),false);
  assert.equal(mod.visible(director,{...row,company:'رياح الاعمار'},all),false);
  assert.equal(mod.visible({...director,permissions:JSON.stringify(director.permissions)},row,all),true);
 }
});
test('finance and admin retain their scopes, while every project director stays exclusive',()=>{
 for(const mod of [front,back]){
  const granted={...director,permissions:{'payroll:approve':true,'payroll_batches:approve':true}};
  assert.equal(mod.restrictedDirectorPayroll(granted),true);assert.equal(mod.visible(granted,another,all),false);
  for(const u of [{...director,role:'admin'},{...director,role:'finance'}]){
   assert.equal(mod.restrictedDirectorPayroll(u),false);
   assert.equal(mod.visible(u,another,all),true);
  }
  assert.equal(mod.visible({...director,role:'project_manager'},another,all),false);
  assert.equal(mod.visible({...director,role:'hr',permissions:{assigned_payroll_only:true}},another,all),false);
 }
});
test('server strips company-wide batch totals and disallows legacy/bulk salary mutations for restricted directors',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const cycle=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(erp.includes('assignedPayrollScopeRequired(u)?managerPayrollScope(u,all):null'));
 assert.ok(erp.includes("assignedPayrollScopeRequired(u)&&r.module==='payroll_batches'"));
 assert.ok(erp.includes("restrictedDirectorPayroll(u)&&['payroll','payroll_batches'].includes(mod)"));
 assert.ok(cycle.includes('restrictedDirectorPayroll(u)&&!managerHandoff&&!managerInputs'));
 assert.ok(ui.includes('!restrictedDirectorPayroll(user)'));
});


test('all manager payroll accounts share the main workspace before the optional monthly inputs panel',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const main=ui.indexOf("{module==='payroll'&&<section className=\"panel payroll-workspace-v172\"");
 const disclosure=ui.indexOf('&&<MonthlyInputsDisclosure',main);
 assert.ok(main>0&&disclosure>main);
 const top=ui.slice(main,disclosure);
 for(const label of ['مركز مراجعة واعتماد مسيرات الرواتب','شهر المسير','حالة المسير','الموظفون في المسيرات','الصافي بعد الخصومات'])assert.ok(top.includes(label),label);
 assert.ok(ui.includes("module==='payroll_batches'&&!permittedRead(user||{},'payroll')"));
 assert.ok(ui.includes('if(scopedManagerPayroll)return false;'));
 assert.ok(ui.includes('(fullPayrollPreparation||generalProjectsPayrollApproval||managerPayrollHandoffAccess(user,permission))&&<button type="button" disabled={saving||!pendingReview}'));
 assert.ok(ui.includes("generalProjectsPayrollApproval&&<button disabled={saving||!payrollBatchReady(b)}"));
 assert.ok(ui.includes("reviewSelectionBar(filteredPayrollRegister,\'register\')"));
 assert.ok(ui.includes("managerPayrollAction(row)"));
});
test('project managers and individually scoped directors cannot view another manager employee even on shared projects',()=>{
 for(const mod of [front,back]){
  for(const role of ['project_manager','projects_director']){
   const member={...director,role,permissions:{'assigned_employee_only:view':true,'payroll:approve':true,'payroll_batches:approve':true}};
   assert.equal(mod.assignedPayrollScopeRequired(member),true);
   assert.equal(mod.visible(member,row,all),true);
   assert.equal(mod.visible(member,another,all),false);
   assert.equal(mod.visible(member,b1,all),true);
   assert.equal(mod.visible(member,b2,all),false);
  }
 }
});

