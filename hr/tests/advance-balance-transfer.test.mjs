import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceBelongsTo,advanceBalanceOwner,advancePayrollEmployeeId,advanceRepaymentCompany,calculatePayrollAdvances} from '../lib/payroll-advance-schedule.mjs';
const source={id:'emp-a',company:'A'},target={id:'emp-b',company:'B'};
const loan={id:'loan-1',company:'A',status:'paid',data:{employee_id:'emp-a',amount:18000,monthly_deduction:1000,installments:18,first_month:'2026-11',paid_at:'2026-11-29',schedule_mode:'auto',payroll_deduction_employee_id:'emp-b',payroll_deduction_company:'B',advance_balance_transfer:{reference:'transfer-1',from_company:'A',from_employee_id:'emp-a',to_company:'B',to_employee_id:'emp-b',effective_month:'2026-12',transferred_balance:17000}}};
test('audited transfer displays a single existing balance and retains original loan and receipt company',()=>{
 assert.equal(advanceBelongsTo(loan,source),false);
 assert.equal(advanceBelongsTo(loan,target),true);
 assert.deepEqual(advanceBalanceOwner(loan),{company:'B',employee_id:'emp-b'});
 assert.equal(loan.company,'A');assert.equal(loan.data.amount,18000);
 assert.equal(advancePayrollEmployeeId(loan,'2026-11'),'emp-a');assert.equal(advancePayrollEmployeeId(loan,'2026-12'),'emp-b');
 assert.equal(advanceRepaymentCompany(loan,'emp-a','2026-11'),'A');assert.equal(advanceRepaymentCompany(loan,'emp-b','2026-12'),'B');
});
test('December deduction routes exactly once and protects remaining balance',()=>{
 const context={loans:[loan],sums:new Map([['loan-1',100000]])};
 assert.deepEqual(calculatePayrollAdvances(context,'emp-a','2026-12'),[]);
 assert.deepEqual(calculatePayrollAdvances(context,'emp-b','2026-12'),[{advance_id:'loan-1',amount:1000}]);
 context.sums.set('loan-1',1800000);
 assert.deepEqual(calculatePayrollAdvances(context,'emp-b','2026-12'),[]);
});
test('existing legacy routing does not move historical original register',()=>{
 const legacy={...loan,data:{...loan.data,advance_balance_transfer:undefined}};
 assert.equal(advanceBelongsTo(legacy,source),true);assert.equal(advanceBelongsTo(legacy,target),false);
});
