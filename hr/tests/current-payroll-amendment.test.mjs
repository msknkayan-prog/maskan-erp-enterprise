import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentPayrollAmendmentRequest,protectedPayrollAmendment} from '../lib/current-payroll-amendment.mjs';
const request={confirm_current_payroll_amendment:true,current_payroll_month:'2026-12',salary_amendment_reason:'تصحيح توزيع الأجر'};
const employee={salary:9000,basic:5850,housing:2250,transport:900,bank_amount:9000};
const paid={id:'row',company:'شركة',revision:7,status:'paid',data:{month:'2026-12',salary:9000,net:9000,bank_amount:6000,cash_amount:3000,paid_at:'2026-12-28',advance_deduction:0,scheduled_deduction:0,finance_payment_channels:{bank:{amount_cents:600000,reference:'bank',confirmed_by:'finance',confirmed_at:'2026-12-28T00:00:00Z'},cash:{amount_cents:300000,reference:'cash',confirmed_by:'finance',confirmed_at:'2026-12-28T00:00:00Z'}}}};
const admin={role:'admin'},now='2026-12-30T10:00:00Z';
test('current month amendment needs explicit GM permission and reason',()=>{
 assert.equal(currentPayrollAmendmentRequest({},admin,'2026-12',true),null);
 assert.throws(()=>currentPayrollAmendmentRequest(request,{role:'finance'},'2026-12',true));
 assert.throws(()=>currentPayrollAmendmentRequest(request,admin,'2026-11',true));
 assert.throws(()=>currentPayrollAmendmentRequest(request,admin,'2026-12',false));
 assert.throws(()=>currentPayrollAmendmentRequest({...request,salary_amendment_reason:''},admin,'2026-12',true));
 assert.equal(currentPayrollAmendmentRequest(request,admin,'2026-12',true).reason,request.salary_amendment_reason);
});
test('paid distribution correction keeps original evidence and no new payable amount',()=>{
 const before=structuredClone(paid);
 const a=protectedPayrollAmendment(paid,{status:'paid'},employee,{month:'2026-12',reason:'توزيع'},'admin',now);
 assert.deepEqual(paid,before);assert.equal(a.recorded.bank,6000);assert.equal(a.confirmed_cash,3000);assert.equal(a.revised.bank,9000);assert.equal(a.revised.cash,0);assert.equal(a.entitlement_difference,0);assert.equal(a.state,'pending_finance_reconciliation');
});
test('pay changes retain already accounted deductions and do not alter partial payment',()=>{
 const row={...paid,status:'draft',data:{...paid.data,paid_at:null,net:8500,bank_amount:6000,cash_amount:2500,advance_deduction:500,finance_payment_channels:{bank:paid.data.finance_payment_channels.bank}}};
 const before=structuredClone(row);
 const a=protectedPayrollAmendment(row,{status:'draft'},{...employee,salary:10000,bank_amount:10000},{month:'2026-12',reason:'تصحيح الأجر'},'admin',now);
 assert.deepEqual(row,before);assert.equal(a.revised.net,9500);assert.equal(a.entitlement_difference,1000);assert.equal(a.fully_paid,false);assert.equal(a.confirmed_bank,6000);assert.equal(a.confirmed_cash,null);
});
test('backend keeps paid correction separate, refreshes only unpaid handoff and UI renders corrections',()=>{
 const code=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(code,/if\(protectedPayment\)\{[\s\S]*protectedPayrollAmendments.push[\s\S]*continue;/);
 assert.match(code,/if\(refreshFinance\)\{[\s\S]*financeAdvanceReviewRefresh/);
 assert.match(code,/data\._salary_register_adjustments=/);
 assert.match(ui,/تصحيحات المسير بعد توثيق الصرف/);
 assert.match(ui,/confirm_current_payroll_amendment:true/);
});
