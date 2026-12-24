import test from 'node:test';
import assert from 'node:assert/strict';
import {managerPayrollHandoffState as state,managerPayrollHandoffPatch as patch,managerPayrollHandoffAccess as access,managerPayrollHandoffLocked as locked} from '../lib/manager-payroll-handoff.mjs';
import {permission} from '../backend/modules.mjs';
import {readFileSync} from 'node:fs';
const actor='manager@example.invalid',now='2026-12-20T09:00:00Z';
const batch={status:'draft',data:{}},row={revision:1,data:{net:100,cash_amount:100,bank_amount:0}};
const apply=(r,p)=>({...r,revision:r.revision+1,data:{...r.data,...p}});
const act=(r,action,b=batch,a=actor)=>patch({row:r,batch:b,actor:a,action,now});
test('requires review before send, locks the submitted row, preserves financial values',()=>{
 assert.throws(()=>act(row,'manager_submit_employee'));
 const reviewed=apply(row,act(row,'manager_review_employee'));
 assert.equal(state(reviewed,batch,actor),'reviewed');
 assert.throws(()=>act(reviewed,'manager_review_employee'));
 const sent=apply(reviewed,act(reviewed,'manager_submit_employee'));
 assert.equal(state(sent,batch,actor),'sent');
 assert.throws(()=>act(sent,'manager_review_employee'));
 assert.throws(()=>act(sent,'manager_submit_employee'));
 assert.equal(state({...sent,revision:99},batch,actor),'sent');
 assert.equal(sent.data.net,row.data.net);
 assert.equal(sent.data.cash_amount,row.data.cash_amount);
 assert.equal(sent.data.bank_amount,row.data.bank_amount);
});
test('changed revision or other manager requires fresh review; closed batch and excluded row cannot review',()=>{
 const reviewed=apply(row,act(row,'manager_review_employee'));
 assert.equal(state({...reviewed,revision:3},batch,actor),'pending');
 assert.throws(()=>act({...reviewed,revision:3},'manager_submit_employee'));
 assert.throws(()=>act(reviewed,'manager_submit_employee',batch,'another@example.invalid'));
 assert.throws(()=>act(row,'manager_review_employee',{status:'projects_review',data:{}}));
 assert.throws(()=>act({...row,data:{...row.data,excluded:true}},'manager_review_employee'));
 assert.throws(()=>act({...row,data:{...row.data,individual_finance_sent_at:now}},'manager_review_employee'));
 assert.throws(()=>act({...row,data:{...row.data,individual_finance_approved_at:now}},'manager_review_employee'));
});
test('manager access is independent of finance rights and respects explicit denials',()=>{
 const member={role:'projects_director',email:actor,employee_id:'linked',is_active:true,permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'cost_changes:edit':false,'payroll:approve':false,'payroll_batches:approve':false,'payroll:pay':false}};
 const before=structuredClone(member);
 assert.equal(access(member,permission),true);
 for(const key of ['monthly_submit:view','monthly_submit:approve','salary_data:view','payroll:view','payroll_batches:view'])assert.equal(access({...member,permissions:{...member.permissions,[key]:false}},permission),false,key);
 for(const change of [{is_active:false},{role:'employee'},{role:'hr'},{role:'finance'},{employee_id:null},{email:''}])assert.equal(access({...member,...change},permission),false,JSON.stringify(change));
 assert.equal(permission(member,'cost_changes','edit'),false);
 assert.equal(permission(member,'payroll','approve'),false);
 assert.equal(permission(member,'payroll','pay'),false);
 assert.deepEqual(member,before);
});
test('assigned-only HR exception does not grant general salary access or authorize another HR account',()=>{
 const member={role:'hr',email:'magdiosman0@gmail.com',is_active:true,permissions:JSON.stringify({assigned_payroll_only:true,'salary_data:view':false,'payroll:view':true,'payroll_batches:view':true})};
 assert.equal(access(member,permission),true);
 assert.equal(permission(member,'salary_data','view'),false);
 assert.equal(permission(member,'payroll','edit'),false);
 assert.equal(access({...member,email:'other-hr@example.invalid'},permission),false);
 assert.equal(access({...member,permissions:JSON.stringify({...JSON.parse(member.permissions),assigned_payroll_only:false})},permission),false);
});
test('sent rows lock the submitting or currently assigned manager unless existing approval rights permit correction',()=>{
 const sent={...row,assigned_for_review:true,data:{...row.data,manager_projects_sent_at:now,manager_projects_sent_by:actor}};
 const base={email:actor,employee_id:'linked',permissions:{'payroll:approve':false,'payroll_batches:approve':false}};
 for(const role of ['project_manager','projects_director','hr','finance']){
  const member={...base,role};
  assert.equal(locked(sent,member,permission),true,role);
  assert.equal(locked({...sent,assigned_for_review:false},member,permission),true,role+' remains sender');
  assert.equal(locked({...sent,data:{...sent.data,manager_projects_sent_by:'previous@example.invalid'}},member,permission),true,role+' owns assignment');
  assert.equal(locked(row,member,permission),false,role+' unsent');
 }
 const director={...base,role:'projects_director'};
 assert.equal(locked(sent,{...director,permissions:{'payroll:approve':true,'payroll_batches:approve':false}},permission),true);
 assert.equal(locked(sent,{...director,permissions:{'payroll:approve':false,'payroll_batches:approve':true}},permission),true);
 assert.equal(locked(sent,{...director,permissions:{'payroll:approve':true,'payroll_batches:approve':true}},permission),true);
 assert.equal(locked(sent,{...base,role:'admin'},permission),false);
 assert.equal(locked({...sent,assigned_for_review:false},{...base,role:'finance',email:'finance@example.invalid'},permission),false);
});
test('UI and server keep single-row handoff wiring, current revision and independent cost gate',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const server=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(ui,/managerPayrollAction\(row\)/);
 assert.match(ui,/state!=='reviewed'/);
 assert.match(server,/managerPayrollScope\(u,all\)\.includes\(row\)/);
 assert.match(server,/row.revision!==Number\(body.revision\)/);
 assert.match(server,/managerPayrollHandoffPatch\(/);
 assert.match(server,/const costRestricted=!permission\(u,'cost_changes','edit'\)/);
 assert.match(server,/const financeDecision=isFinance\(u\)&&permission\(u,'payroll','pay'\)&&permission\(u,'payroll_batches','pay'\)/);
 assert.match(server,/!managerHandoff&&!managerInputs&&costRestricted&&!financeDecision&&!directorDecision&&!limitedUpdate/);
 assert.match(server,/perms\[permissionKey\]!==true/);
});

import {managerMonthlyReviewNotice,managerMonthlyReviewReason} from '../lib/manager-payroll-inputs.mjs';
test('monthly input edits record a specific synchronization review reason without masking real exceptions',()=>{
 const regular={needs_review:false,review_reason:'',net:5322.58,absence_days:9};
 assert.equal(managerMonthlyReviewReason(regular),managerMonthlyReviewNotice);
 assert.equal(managerMonthlyReviewReason({...regular,needs_review:true,review_reason:managerMonthlyReviewNotice}),managerMonthlyReviewNotice);
 assert.equal(managerMonthlyReviewReason({needs_review:true,review_reason:''}),'');
 assert.equal(managerMonthlyReviewReason({needs_review:true,review_reason:'اختلاف إجمالي الراتب عن مكوناته'}),'اختلاف إجمالي الراتب عن مكوناته؛ '+managerMonthlyReviewNotice);
 assert.equal(regular.net,5322.58);assert.equal(regular.absence_days,9);
 const cycle=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(cycle.includes('groupSyncNotices=new Set([...projectSyncNotices,managerMonthlyReviewNotice'));
 assert.ok(cycle.includes('review_reason:managerMonthlyReviewReason(old)'));
 assert.ok(erp.includes('review_reason:managerMonthlyReviewReason(row.data)'));
 assert.ok(cycle.includes('validateFinanceHandoff(row,freshBatch,employeeAttendance,shared)'));
});

import {financeAdvanceReviewRefresh} from '../lib/manager-payroll-handoff.mjs';
const advanceRow={revision:7,status:'draft',data:{month:'2026-12',net:6000,split_confirmed:true,needs_review:false,monthly_inputs_pending:false,individual_finance_sent_at:now,individual_finance_sent_by:actor,individual_finance_revision:7}};
const recalculated={...advanceRow.data,salary:6000,advance_deduction:500,scheduled_deduction:0,net:5500,bank_amount:0,cash_amount:5500,advance_allocations:[{advance_id:'loan',amount:500}],scheduled_deduction_allocations:[]};
test('newly disbursed advance preserves finance queue and never automatically approves or pays',()=>{
 const p=financeAdvanceReviewRefresh(advanceRow,recalculated,now);
 assert.equal(p.individual_finance_revision,8);assert.equal(p.net,5500);assert.equal(p.split_confirmed,true);assert.equal(p.needs_review,false);
 assert.equal(p.individual_finance_approved_at,null);assert.equal(p.finance_notice_confirmed_at,null);assert.equal(p.paid_at,undefined);
});
test('changed already approved salary requires new approval and notification',()=>{
 const approved={...advanceRow,data:{...advanceRow.data,individual_finance_approved_at:now,individual_finance_approved_revision:7,finance_notice_confirmed_at:now}};
 const p=financeAdvanceReviewRefresh(approved,recalculated,now);assert.equal(p.individual_finance_approved_at,null);assert.equal(p.finance_notice_confirmed_at,null);
});
test('never refreshes stale, paid, held, excluded, pending or inconsistent payroll',()=>{
 for(const flags of [{individual_finance_revision:6},{needs_review:true},{paid_at:now},{excluded:true},{monthly_inputs_pending:true},{finance_earned_due_authorization:{}}]){
  assert.equal(financeAdvanceReviewRefresh({...advanceRow,data:{...advanceRow.data,...flags}},recalculated,now),null);
 }
 assert.equal(financeAdvanceReviewRefresh({...advanceRow,status:'paid'},recalculated,now),null);
 assert.equal(financeAdvanceReviewRefresh(advanceRow,{...recalculated,cash_amount:5400},now),null);
 assert.equal(financeAdvanceReviewRefresh(advanceRow,{...recalculated,advance_allocations:[]},now),null);
});
test('new recalculated split follows whole-riyal payout policy with original exact values',()=>{
 const p=financeAdvanceReviewRefresh(advanceRow,{...recalculated,advance_deduction:500.25,advance_allocations:[{advance_id:'loan',amount:500.25}],net:5499.75,cash_amount:5499.75},now);
 assert.equal(p.net,5500);assert.equal(p.cash_amount,5500);assert.equal(p.payout_rounding.net_before,5499.75);
});
