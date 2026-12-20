import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('individual handoff has its own projects queue and is separate from Finance',()=>{const ui=source('app/ui.tsx');assert.ok(ui.includes('const individualProjectsQueue=cyclePayroll.filter'));assert.ok(ui.includes('row.data.manager_projects_sent_at&&!row.data.individual_finance_sent_at&&!row.data.individual_finance_approved_at'));assert.ok(ui.includes('متابعة مسيرات جميع المدراء'));assert.ok(ui.includes('بانتظار المراجعة المباشرة'));assert.ok(ui.includes('payroll_employee_eligible'));});
test('individual projects review is a current row only, does not modify cost allocation or amounts',()=>{const api=source('backend/payroll-cycle.ts');assert.ok(api.includes('singleSubmittedReview&&row.id!==body.row_id'));assert.ok(api.includes('selected.revision!==Number(body.revision)'));assert.ok(api.includes('singleSubmittedReview?{}:{cost_company:company,cost_project_id:primary,cost_allocations:parts}'));assert.ok(api.includes("singleSubmittedReview?'individual_matching':'bulk_matching'"));assert.ok(api.includes('selected.data.individual_finance_sent_at'));});
test('attendance and performance separate manager direct staff from general approval',()=>{const a=source('backend/attendance.ts'),p=source('backend/performance-reviews.ts');assert.ok(a.includes('visible(u,r,all,true)'));assert.ok(!a.includes('r.id===u.employee_id||visible'));assert.ok(p.includes("u.role==='projects_director'&&!assigned&&review?.status!=='projects_review'"));assert.ok(p.includes('edit:false,submit:false,projects:result.projects'));});

import {groupManagerApprovalRows,payrollManagerOverview} from '../lib/manager-approval-groups.mjs';
test('manager approvals group by immutable submitting account and never by display name',()=>{const row=(id,sender)=>({id,data:{manager_projects_sent_by:sender},current_employee_manager_name:'same'});const groups=groupManagerApprovalRows([row('1',' A@example.com '),row('2','a@example.com'),row('3','b@example.com'),row('4',''),row('5','')]);assert.deepEqual(groups.map(g=>g.rows.map(r=>r.id)),[['1','2'],['3'],['4'],['5']]);});
test('group approval enforces sender and uses a single shared validation context',()=>{const api=source('backend/payroll-cycle.ts'),ui=source('app/ui.tsx');assert.ok(api.includes('!==body.manager_key'));assert.ok(api.includes('validateFinanceHandoff(row,freshBatch,allAttendance,shared)'));assert.ok(ui.includes("projectsBasketDecision('projects_stage_approve',ready,ready.map(payrollSelectionKey),group.sender)"));assert.ok(ui.includes('const managerOverview=payrollManagerOverview('));assert.ok(ui.includes("projectsBasketDecision('projects_basket_approve_send',items,selection)"));assert.ok(api.includes('if(!staged)return err'));assert.ok(ui.includes('await refresh(false,true)'));});


test('overview lists zero-submission managers and direct general-manager reviews without duplicate rows',()=>{
 const roster=[{id:'a',email:'a@test',name:'A'},{id:'gm',email:'gm@test',name:'GM'},{id:'empty',email:'empty@test',name:'Empty'},{id:'profile',name:'No login'}];
 const sent={id:'s',data:{manager_projects_sent_by:'a@test'},owner:'gm@test'},direct={id:'d',data:{},owner:'gm@test'},waiting={id:'w',data:{},owner:'gm@test'};
 const g=payrollManagerOverview({roster,pending:[sent],basket:[direct],waiting:[waiting],ownerFor:r=>r.owner});
 assert.equal(g.length,4);assert.equal(g.find(x=>x.sender==='a@test').pending[0].id,'s');
 assert.equal(g.find(x=>x.sender==='gm@test').basket[0].id,'d');assert.equal(g.find(x=>x.sender==='gm@test').waiting[0].id,'w');
 assert.equal(g.find(x=>x.sender==='empty@test').pending.length,0);assert.equal(g.find(x=>!x.sender).name,'No login');
});
test('WhatsApp review opens authenticated links only, with no financial mutation or message values',()=>{
 const ui=source('app/ui.tsx'),panel=source('app/manager-actions.tsx');
 const block=ui.slice(ui.indexOf('function openDraftPayrollShare'),ui.indexOf('function printModuleRegister'));
 assert.ok(block.includes('generalProjectsPayrollApproval'));assert.ok(block.includes('canPrintPayroll()'));assert.ok(block.includes('payrollDraftRecipients.find'));
 assert.ok(block.includes("window.location.origin+'/?payroll_batch='"));assert.ok(block.includes('https://wa.me/'));assert.ok(!block.includes('cyclePost('));assert.ok(!block.includes('row.data.net'));
 assert.ok(panel.includes('مشاركة المسير عبر واتساب'));assert.ok(ui.includes("permission(m,'salary_data','view')"));
});
