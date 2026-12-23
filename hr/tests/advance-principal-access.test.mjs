import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isRequestFinanceActor,requestApprovalOwners} from '../lib/modules.mjs';
const source=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
test('GM and designated finance can access advance principal amendment; HR and ordinary project managers cannot',()=>{
 assert.equal(isRequestFinanceActor({role:'admin',email:requestApprovalOwners.projects_director.email,is_active:true}),true);
 assert.equal(isRequestFinanceActor({role:'finance',email:requestApprovalOwners.finance.email,is_active:true}),true);
 assert.equal(isRequestFinanceActor({role:'hr',email:requestApprovalOwners.hr.email,is_active:true}),false);
 assert.equal(isRequestFinanceActor({role:'project_manager',email:'other@example.test',is_active:true}),false);
 assert.equal(isRequestFinanceActor({role:'finance',email:requestApprovalOwners.finance.email,is_active:false}),false);
});
test('schedule dialog keeps principal amendment inside the action selector and requires financial reference for paid advances',()=>{
 const section=source.slice(source.indexOf("{module==='advances'&&schedulePanel&&"),source.indexOf("{module==='advances'&&openingForm&&"));
 assert.ok(section.includes('<option value="amend_principal">تعديل أصل مبلغ السلفة</option>'));
 assert.ok(section.includes("!['set_mode','set_amount','amend_principal','change_cost_allocation'].includes(schedulePanel.kind)"));
 assert.ok(section.includes("schedulePanel.kind==='amend_principal'&&canConfigure"));
 assert.ok(section.includes("loan.status==='paid'&&<label>مرجع التسوية المالية الموثقة"));
 assert.ok(section.includes('!canConfigure||saving'));
 assert.ok(section.includes('amount:schedulePanel.amount??loan.data.amount'));
 assert.match(source,/isRequestFinanceActor\(user\)&&permission\(user\|\|\{\},'advances','edit'\)&&<button[^\n]+kind:'amend_principal'/);
});
test('principal-only correction does not reopen unaffected payroll and never skips a deduction exceeding the new balance',()=>{
 assert.ok(backend.includes('previousContext={loans:priorLoans,sums}'));
 assert.ok(backend.includes('if(sameAllocation&&alreadyAllocated<=balance)continue;'));
 assert.ok(backend.includes('principal<repaid'));
 assert.ok(backend.includes('advance_principal_adjustments'));
});
