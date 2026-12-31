import test from 'node:test';
import assert from 'node:assert/strict';
import {leaveDuesPreparationQueue,splitLeaveDuesFinanceRows} from '../lib/leave-dues-payment.mjs';
const leave=(id,data={},status='approved')=>({id,module:'leave',company:'A',status,data:{leave_type:'annual',leave_payment:'paid',days:21,paid_days:21,ticket:'no',...data}});
const dues=(id,leave_id,status,data={})=>({id,module:'leave_dues',company:'A',status,data:{leave_id,...data}});
test('approved annual leaves and saved drafts appear separately from actual finance approvals',()=>{
 const rows=[leave('a'),leave('b'),dues('db','b','draft',{net:6000}),leave('c'),dues('dc','c','projects_director',{net:2000}),leave('d'),dues('dd','d','finance',{net:4500}),leave('e'),dues('de','e','finance_approved'),leave('f'),dues('df','f','paid',{paid_at:'2026-12-31',payment_reference:'R123'})];
 const prep=leaveDuesPreparationQueue(rows);
 assert.deepEqual(prep.map(x=>[x.leave.id,x.phase]),[['a','prepare'],['b','draft'],['c','director']]);
 assert.equal(prep[0].dues,null);assert.equal(prep[1].dues.data.net,6000);
 const split=splitLeaveDuesFinanceRows(rows);
 assert.deepEqual(split.finance.map(r=>r.id),['dd']);assert.deepEqual(split.approved.map(r=>r.id),['de']);assert.deepEqual(split.paid.map(r=>r.id),['df']);
});
test('no automatic payout candidate for ordinary sick/umrah or unpaid leave; explicit ticket/draft remains reviewable',()=>{
 const rows=[leave('s',{leave_type:'sick'}),leave('u',{leave_type:'umrah'}),leave('un',{leave_type:'unpaid',leave_payment:'unpaid',paid_days:0}),leave('at',{leave_type:'annual',leave_payment:'unpaid',paid_days:0,ticket:'yes'}),leave('explicit',{leave_type:'sick'}),dues('d','explicit','draft'),leave('pending',{},'projects_director')];
 assert.deepEqual(leaveDuesPreparationQueue(rows).map(x=>[x.leave.id,x.phase]),[['at','prepare'],['explicit','draft']]);
});
test('never recreate archived, rejected, paid or conflicting historical statement',()=>{
 const rows=[leave('a'),dues('a1','a','draft',{_archived:true}),leave('b'),dues('b1','b','rejected'),leave('c'),dues('c1','c','draft',{payment_reference:'old'}),leave('d'),dues('d1','d','draft'),dues('d2','d','finance'),leave('e',{_deleted:true})];
 assert.deepEqual(leaveDuesPreparationQueue(rows),[]);
});
test('pending annual approval is based on recorded entitlement; zero recalculated balance stays review-only, never an amount',()=>{
 const row={...leave('a',{paid_days:3,days:3}),leave_dues_eligibility:{paid:0}};
 assert.equal(leaveDuesPreparationQueue([row])[0].dues,null);
});

test('exclude approved leaves with legacy payout evidence or existing employee ledger entry',()=>{
 const rows=[leave('a',{paid_at:'2026-12-31'}),leave('b',{payment_reference:'bank'}),leave('c'),{module:'employees',data:{leave_payment_ledger:[{leave_id:'c',reference:'paid'}]}}];
 assert.deepEqual(leaveDuesPreparationQueue(rows),[]);
});
