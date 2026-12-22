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
