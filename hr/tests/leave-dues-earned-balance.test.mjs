import test from 'node:test';
import assert from 'node:assert/strict';
import {leaveDuesEligibility} from '../lib/modules.mjs';
const employee={hire_date:'2026-01-01'};
const request={id:'current',data:{leave_type:'annual',leave_payment:'paid',start:'2026-07-01',days:21,unpaid_days:0}};
const history=[{id:'prior',status:'approved',data:{leave_type:'annual',start:'2026-04-01',end:'2026-04-03',days:3,paid_days:3,balance_deducted:true}},{id:'unpaid',status:'approved',data:{leave_type:'unpaid',start:'2026-05-01',end:'2026-05-02',days:2,unpaid_days:2}},{...request,status:'approved'}];
test('earned at actual leave start, prior approved usage, no self charge',()=>{const b=leaveDuesEligibility(employee,request,history,'2026-12-29');assert.equal(b.earned,10.5);assert.equal(b.used,3);assert.equal(b.prior_unpaid,2);assert.equal(b.paid,7);assert.equal(b.unpaid,14);assert.equal(b.remaining,.5);});
test('unpaid stays unpaid, unknown date blocks annual dues, protected leave is paid',()=>{const due=d=>leaveDuesEligibility(employee,{...request,data:{...request.data,...d}},history,'2026-12-29');assert.equal(due({leave_payment:'unpaid'}).paid,0);assert.equal(leaveDuesEligibility({},request,history,'2026-12-29').paid,null);assert.equal(due({leave_type:'sick',days:5,paid_days:0}).paid,5);});
test('future contract expiration is not earned balance',()=>{const b=leaveDuesEligibility({...employee,contract_expiry_mode:'manual',contract_expiry:'2028-01-01'},request,[],'2026-12-29');assert.equal(b.earned,10.5);assert.equal(b.paid,10);});

test('annual accrual switches from 21 to 30 only at the fifth completed service anniversary in both runtimes',async()=>{
 const {annualLeave:client}=await import('../lib/modules.mjs');
 const {annualLeave:server}=await import('../backend/modules.mjs');
 const cases=[
  ['2021-04-01','2025-04-01',4,21,84],
  ['2021-04-01','2026-03-31',4,21,104.94],
  ['2021-04-01','2026-04-01',5,30,105],
  ['2021-04-01','2026-12-31',5,30,127.42],
  ['2021-04-01','2027-04-01',6,30,135],
  ['2020-02-29','2025-02-28',5,30,105]
 ];
 for(const [hire,date,years,annual,accrued] of cases){
  const expected={years,annual,accrued};
  assert.deepEqual(client(hire,date),expected);
  assert.deepEqual(server(hire,date),expected);
 }
});
test('manual leave-dues salary is normalized as entered, including zero, without modifying employee salaries',async()=>{
 for(const path of ['../lib/modules.mjs','../backend/modules.mjs']){
  const {normalize,companies}=await import(path);
  const data={leave_id:'leave-1',salary_basis:8000,days:21,travel_amount:0,other_amount:0,deductions:0};
  const calculate=salary_basis=>normalize('leave_dues',{company:companies[0],data:{...data,salary_basis}}).salary_basis;
  assert.equal(calculate(8000),8000);
  assert.equal(calculate(0),0);
  assert.throws(()=>calculate(-1));
 }
});
