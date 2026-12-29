import test from 'node:test';
import assert from 'node:assert/strict';
import {leaveDuesEligibility} from '../lib/modules.mjs';
const employee={hire_date:'2026-01-01'};
const request={id:'current',data:{leave_type:'annual',leave_payment:'paid',start:'2026-07-01',days:21,unpaid_days:0}};
const history=[{id:'prior',status:'approved',data:{leave_type:'annual',start:'2026-04-01',end:'2026-04-03',days:3,paid_days:3,balance_deducted:true}},{id:'unpaid',status:'approved',data:{leave_type:'unpaid',start:'2026-05-01',end:'2026-05-02',days:2,unpaid_days:2}},{...request,status:'approved'}];
test('earned at actual leave start, prior approved usage, no self charge',()=>{const b=leaveDuesEligibility(employee,request,history,'2026-12-29');assert.equal(b.earned,10.5);assert.equal(b.used,3);assert.equal(b.prior_unpaid,2);assert.equal(b.paid,7);assert.equal(b.unpaid,14);assert.equal(b.remaining,.5);});
test('unpaid stays unpaid, unknown date blocks annual dues, protected leave is paid',()=>{const due=d=>leaveDuesEligibility(employee,{...request,data:{...request.data,...d}},history,'2026-12-29');assert.equal(due({leave_payment:'unpaid'}).paid,0);assert.equal(leaveDuesEligibility({},request,history,'2026-12-29').paid,null);assert.equal(due({leave_type:'sick',days:5,paid_days:0}).paid,5);});
test('future contract expiration is not earned balance',()=>{const b=leaveDuesEligibility({...employee,contract_expiry_mode:'manual',contract_expiry:'2028-01-01'},request,[],'2026-12-29');assert.equal(b.earned,10.5);assert.equal(b.paid,10);});
