import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceCostAllocation,advanceCostAllocationPatch,advanceCostRegister,calculatePayrollAdvances,advanceBalanceOwner} from '../lib/payroll-advance-schedule.mjs';
import {financeAdvanceReviewDetails} from '../lib/finance-deduction-schedule.mjs';
const loan={id:'loan',module:'advances',status:'paid',company:'A',revision:1,data:{employee_id:'emp',project_id:'old',amount:2250,paid_at:'2026-11-01',advance_receipt_amount:2250,monthly_deduction:500,installments:10,first_month:'2026-11'}};
const project={id:'new',module:'projects',company:'B',data:{code:'1023',name:'new project'}};
const allowed=c=>['A','B'].includes(c);
const change=(l=loan,p=project,c='B',reason='Reason',ref='Ref-22',scope=allowed)=>advanceCostAllocationPatch(l,p,c,reason,ref,'actor','2026-12-23',scope);
test('cost attribution changes only one metadata field and preserves original debt, receipt, employee and payroll deduction',()=>{
 const patch=change(),updated={...loan,data:patch.data};
 assert.deepEqual({...updated.data,advance_cost_allocation:undefined},{...loan.data,advance_cost_allocation:undefined});
 assert.deepEqual(advanceBalanceOwner(updated),advanceBalanceOwner(loan));
 const ctx=l=>({loans:[l],sums:new Map([['loan',50000]])});
 assert.deepEqual(calculatePayrollAdvances(ctx(updated),'emp','2026-12'),calculatePayrollAdvances(ctx(loan),'emp','2026-12'));
 assert.equal(advanceCostAllocation(updated).company,'B');assert.equal(advanceCostAllocation(updated).project_id,'new');
 assert.equal(change(updated),null);
});
test('rejects incorrect center, deleted center, unprivileged company, invalid status and missing reasons',()=>{
 assert.throws(()=>change(loan,project,'A'));
 assert.throws(()=>change(loan,{...project,data:{_deleted:true}}));
 assert.throws(()=>change(loan,project,'B','Reason','Ref',c=>c==='A'));
 assert.throws(()=>change({...loan,status:'draft'}));
 assert.throws(()=>change(loan,project,'B',''));
 assert.throws(()=>change(loan,project,'B','Reason',''));
});
test('register reflects transfer without duplicating loan and without changing actual repayment',()=>{
 const updated={...loan,data:change().data},receipt={id:'r1',data:{advance_id:'loan',amount:500}};
 const [group]=advanceCostRegister([updated,updated],[receipt,receipt],allowed);
 assert.equal(group.company,'B');assert.equal(group.principal,225000);assert.equal(group.repaid,50000);assert.equal(group.balance,175000);assert.equal(group.count,1);
 assert.equal(advanceCostRegister([updated],[receipt],c=>c==='A').length,0);
});
test('payroll detail reflects current new company and project without exposing unauthorized cost center or changing amounts',()=>{
 const updated={...loan,data:change().data},row={data:{employee_id:'emp',month:'2026-12',advance_deduction:500,advance_allocations:[{advance_id:'loan',amount:500}]}},context={loans:[updated],sums:new Map([['loan',50000]])};
 const result=financeAdvanceReviewDetails(row,context,allowed);
 assert.equal(result.details[0].cost_company,'B');assert.equal(result.details[0].cost_project_code,'1023');assert.equal(result.details[0].balance_cents,175000);assert.equal(result.complete,true);
 assert.equal(financeAdvanceReviewDetails(row,context,c=>c==='A').details[0].cost_company,undefined);
});
test('audited guarded endpoint and both UI controls use existing scoped revision save',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8'),ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(erp,/isRequestFinanceActor\(u\).*permission\(u,'advances','edit'\)/);
 assert.match(erp,/advance_cost_allocation_change/);assert.match(erp,/previous_cost_allocation:costAdjustment.previous/);
 assert.match(erp,/projectId\)\.first/);assert.match(ui,/تغيير الشركة ومركز التكلفة للسلفة/);assert.match(ui,/cost_company:costCompany,cost_project_id:costProject/);
});
