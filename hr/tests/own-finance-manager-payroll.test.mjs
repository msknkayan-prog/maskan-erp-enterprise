import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ownManagerPayrollWorkspace,ownManagerPayrollRows,payrollWorkspaceTabs,payrollActiveTab} from '../lib/payroll-workspace.mjs';
import {permission} from '../lib/modules.mjs';
const actor={role:'finance',employee_id:'manager',email:'altoom1900@gmail.com',is_active:true,permissions:{'monthly_submit:approve':true,'payroll:view':true,'payroll_batches:view':true},companies:'*',projects:'*'};
const batch={id:'batch',status:'draft',revision:3,data:{month:'2026-12'}};
const row=(id,own,data={})=>({id,assigned_for_review:own,revision:4,status:'draft',data:{batch_id:'batch',employee_name:id,...data}});
test('finance manager owns a distinct review tab only with the existing explicit account and submit permission',()=>{
 assert.equal(ownManagerPayrollWorkspace(actor,permission),true);
 for(const alternate of [{...actor,email:'another@example.invalid'},{...actor,employee_id:null},{...actor,is_active:false},{...actor,permissions:{...actor.permissions,'monthly_submit:approve':false}},{...actor,role:'admin'}])assert.equal(ownManagerPayrollWorkspace(alternate,permission),false);
 const tabs=payrollWorkspaceTabs({showOwnManager:true,ownManagerCount:6,registerCount:222,showFinance:true,showBasket:true});
 assert.deepEqual(tabs[0],{id:'own-manager',label:'موظفوني · المراجعة والإرسال',count:6});
 assert.equal(payrollActiveTab(tabs,''),'own-manager');
 assert.equal(payrollActiveTab(tabs,'register'),'register');
 assert.equal(payrollActiveTab(tabs,'finance'),'finance');
 assert.equal(payrollWorkspaceTabs({showFinance:true})[0].id,'register');
});
test('personal review contains only server assigned employees, keeps sent/paid as history and never treats name/company as ownership',()=>{
 const pending=row('pending',true),reviewed=row('reviewed',true,{manager_payroll_review_at:'2026-12-21',manager_payroll_review_by:actor.email,manager_payroll_review_revision:4});
 const submitted=row('submitted',true,{manager_projects_sent_at:'2026-12-21'}),paid=row('paid',true,{paid_at:'2026-12-21'}),basket=row('basket',true,{projects_basket_approved_at:'2026-12-21',projects_basket_revision:4});
 const other=row('other',false,{manager_name:'مصعب عبد القيوم',manager_projects_sent_by:actor.email}),missing=row('missing',undefined,{manager_email:actor.email}),excluded=row('excluded',true,{excluded:true}),archived=row('archived',true,{_archived:true});
 const partition=ownManagerPayrollRows([pending,reviewed,submitted,paid,basket,other,missing,excluded,archived,pending],()=>batch,actor);
 assert.deepEqual(partition.review.map(r=>r.id),['pending','reviewed']);
 assert.deepEqual(partition.history.map(r=>r.id),['submitted','paid','basket']);
 const register=[pending,reviewed,other,missing].filter(r=>!new Set(partition.review.map(r=>r.id)).has(r.id));
 assert.deepEqual(register.map(r=>r.id),['other','missing']);
});
test('live UI integrates the own review selection and manager-only send without finance action',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const section=ui.slice(ui.indexOf("activePayrollPane==='own-manager'"),ui.indexOf("activePayrollPane==='register'"));
 assert.match(section,/ownManagerReviewFiltered\.map/);
 assert.match(section,/reviewSelectionBar\(ownManagerReviewFiltered,'own-manager'\)/);
 assert.match(section,/managerPayrollAction\(row\)/);
 assert.doesNotMatch(section,/individualFinanceAction|projectsBasketDecision|finance_pay/);
 assert.match(ui,/reviewRegisterRows=visibleCyclePayroll\.filter\(row=>!queuedPayrollIds\.has\(row\.id\)&&!ownManagerReviewIds\.has\(row\.id\)&&!managerWaitingIds\.has\(row\.id\)\)/);
});

test('assigned project managers and directors open their personal workspace without changing financial permissions',()=>{
 for(const role of ['project_manager','projects_director']){
  const member={role,email:'manager@example.invalid',employee_id:'manager',is_active:true,companies:'["سمارت برووف"]',projects:'*',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'monthly_submit:approve':true,'monthly_overtime:edit':true,'monthly_deductions:edit':true,'cost_changes:edit':false,'project_changes:edit':false,'payroll:approve':false,'payroll_batches:approve':false}};
  assert.equal(ownManagerPayrollWorkspace(member,permission),true);
  assert.equal(permission(member,'payroll','approve'),false);
  assert.equal(permission(member,'payroll_batches','approve'),false);
  assert.equal(permission(member,'cost_changes','edit'),false);
  for(const denied of [{...member,is_active:false},{...member,permissions:{...member.permissions,'payroll:view':false}},{...member,permissions:{...member.permissions,'payroll_batches:view':false}},{...member,permissions:{...member.permissions,'salary_data:view':false}},{...member,permissions:{...member.permissions,'monthly_submit:approve':false}}]){
   assert.equal(ownManagerPayrollWorkspace(denied,permission),false);
  }
  const good=row('assigned',true),foreign=row('foreign',false,{manager_projects_sent_by:member.email});
  const partition=ownManagerPayrollRows([good,foreign],()=>batch,member);
  assert.deepEqual(partition.review.map(r=>r.id),['assigned']);
  assert.equal(payrollActiveTab(payrollWorkspaceTabs({showOwnManager:ownManagerPayrollWorkspace(member,permission),ownManagerCount:partition.review.length}),''),'own-manager');
 }
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const section=ui.slice(ui.indexOf("activePayrollPane==='own-manager'"),ui.indexOf("activePayrollPane==='register'"));
 assert.equal((section.match(/salaryPrintAction\(row\)/g)||[]).length,2);
});
