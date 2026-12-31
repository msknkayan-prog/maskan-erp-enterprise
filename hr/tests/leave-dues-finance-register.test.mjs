import test from 'node:test';
import assert from 'node:assert/strict';
import {leaveDuesFinanceStage,splitLeaveDuesFinanceRows} from '../lib/leave-dues-payment.mjs';
const record=(id,status,data={})=>({id,module:'leave_dues',status,data});
test('finance approval, approved for payment, and paid receipts are separate windows',()=>{
 const rows=[record('1','finance'),record('2','approved'),record('3','finance_approved'),record('4','paid',{paid_at:'2026-12-31',payment_reference:'REF-12'})];
 const stages=splitLeaveDuesFinanceRows(rows);
 assert.deepEqual(stages.finance.map(r=>r.id),['1','2']);
 assert.deepEqual(stages.approved.map(r=>r.id),['3']);
 assert.deepEqual(stages.paid.map(r=>r.id),['4']);
 assert.equal(new Set(Object.values(stages).flat().map(r=>r.id)).size,4);
});
test('drafts, administrative reviews, rejected, deleted, archived, and unverified records never enter finance windows',()=>{
 for(const status of ['draft','projects_director','rejected','cancelled','paid'])assert.equal(leaveDuesFinanceStage(record('x',status)),'');
 assert.equal(leaveDuesFinanceStage(record('x','finance',{awaiting_leave_approval:true})),'');
 assert.equal(leaveDuesFinanceStage(record('x','finance',{_deleted:true})),'');
 assert.equal(leaveDuesFinanceStage(record('x','finance_approved',{_archived:true})),'');
 assert.equal(leaveDuesFinanceStage(record('x','finance_approved',{payment_reference:'ref'})),'');
 assert.equal(leaveDuesFinanceStage({...record('x','finance'),module:'leave'}),'');
});
test('record moves from approval to payment to paid solely on persisted stage',()=>{
 const row=record('1','finance');
 assert.equal(leaveDuesFinanceStage(row),'finance');
 assert.equal(leaveDuesFinanceStage({...row,status:'finance_approved'}),'approved');
 assert.equal(leaveDuesFinanceStage({...row,status:'paid',data:{paid_at:'2026-12-31',payment_reference:'XYZ'}}),'paid');
});
