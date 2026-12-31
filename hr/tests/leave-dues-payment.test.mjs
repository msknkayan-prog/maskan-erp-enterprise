import test from 'node:test';
import assert from 'node:assert/strict';
import {leaveDuesSaveRoute,leaveDuesFinanceNotice,leaveDuesReceipt} from '../lib/leave-dues-payment.mjs';
const actor='director@example.test',now='2026-12-31T11:30:00Z';
test('approved director can explicitly save and route to finance, without marking paid',()=>{
 const r=leaveDuesSaveRoute({requested:true,approvedLeave:true,canDirector:true,actor,now});
 assert.equal(r.status,'finance');assert.equal(r.approval.director_by,actor);assert.equal(r.approval.finance_notified_at,now);assert.equal(r.approval.finance_at,undefined);
});
test('ordinary editor routes to director; unapproved leave remains draft',()=>{
 assert.equal(leaveDuesSaveRoute({requested:true,approvedLeave:true,canDirector:false,actor,now}).status,'projects_director');
 assert.equal(leaveDuesSaveRoute({requested:false,approvedLeave:false}).status,'draft');
 assert.throws(()=>leaveDuesSaveRoute({requested:true,approvedLeave:false,canDirector:true,actor,now}));
});
test('one actionable notice per approved unpaid record; paid and drafts excluded',()=>{
 const row={module:'leave_dues',data:{}};
 assert.equal(leaveDuesFinanceNotice({...row,status:'finance'}),'بانتظار اعتماد المالية');
 assert.equal(leaveDuesFinanceNotice({...row,status:'finance_approved'}),'بانتظار اعتماد الصرف وحفظ السند');
 for(const status of ['draft','projects_director','paid','rejected'])assert.equal(leaveDuesFinanceNotice({...row,status}),'');
 assert.equal(leaveDuesFinanceNotice({...row,status:'finance_approved',data:{payment_reference:'ref'}}),'');
 assert.equal(leaveDuesFinanceNotice({...row,status:'finance',data:{_deleted:true}}),'');
});
test('receipt stores authoritative employee and actual reference and method; duplicate or unapproved rejected',()=>{
 const input={row:{status:'finance_approved',id:'dues-1',company:'شركة'},details:{document_no:'LDU-2026-000001',net:4200,days:21,leave_id:'leave-1',salary_basis:6000},leave:{start:'2026-12-31',end:'2027-01-20'},employee:{id:'e-1',data:{name:'موظف',code:'100'}},reference:'BANK123',method:'bank',actor,now};
 const r=leaveDuesReceipt(input);
 assert.equal(r.receipt_no,'LDR-2026-000001');assert.equal(r.amount,4200);assert.equal(r.reference,'BANK123');assert.equal(r.employee_name,'موظف');
 assert.throws(()=>leaveDuesReceipt({...input,row:{...input.row,status:'finance'}}));
 assert.throws(()=>leaveDuesReceipt({...input,details:{...input.details,paid_at:now}}));
});
