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

test('historical paid leave uses accrual on its own date and accumulates previously consumed days without paying it again',async()=>{
 for(const path of ['../lib/modules.mjs','../backend/modules.mjs']){
  const m=await import(path), emp={hire_date:'2021-04-01',opening_leave_confirmed:'yes',opening_leave:0,contract_expiry_mode:'manual',contract_expiry:'2025-04-20'};
  const starts=['2022-04-30','2023-04-11','2024-07-12','2025-01-04','2025-07-13','2025-08-02','2026-04-19','2026-07-19'];
  const days=[2,11,7,3,7,15,2,15];
  const history=starts.map((start,i)=>({id:String(i),status:'historical_consumed',data:{start,days:days[i],paid_days:days[i],unpaid_days:0,leave_type:'annual',balance_deducted:true}}));
  history.push({id:'new',status:'approved',data:{start:'2026-12-12',days:1,paid_days:1,leave_type:'annual',balance_deducted:true}},{id:'draft',status:'draft',data:{start:'2026-11-01',days:3,paid_days:3,leave_type:'annual',balance_deducted:true}},{id:'umrah',status:'approved',data:{start:'2026-12-10',days:1,leave_type:'umrah',paid_days:1}});
  const a=m.leaveRequestBalanceSummary(emp,history[0],history,'2026-12-31');
  assert.equal(a.entitled,22.69);assert.equal(a.used,0);assert.equal(a.before,22.69);assert.equal(a.after,20.69);
  const b=m.leaveRequestBalanceSummary(emp,history[1],history,'2026-12-31');assert.equal(b.used,2);assert.equal(b.before,b.entitled-2);
  const summary=m.employeeLeaveBalanceSummary(emp,history,'2026-12-31');
  assert.equal(summary.entitled,127.42);assert.equal(summary.used,63);assert.equal(summary.remaining,64.42);
  assert.equal(m.leaveAccrualAsOf(emp,'2026-12-31'),'2026-12-31');
  const future={id:'future',status:'approved',data:{start:'2027-01-02',days:2,paid_days:2,leave_type:'annual',balance_deducted:true}};
  const res=m.employeeLeaveBalanceSummary(emp,[...history,future],'2026-12-31');assert.equal(res.used,63);assert.equal(res.reserved,2);assert.equal(res.remaining,62.42);
  assert.equal(m.employeeLeaveBalanceSummary({},history,'2026-12-31').complete,false);
 }
});
test('historical consumed leave reduces a new request entitlement but does not include unapproved drafts',()=>{
 const emp={hire_date:'2021-04-01'},today='2026-12-31';
 const history=[{id:'past',status:'historical_consumed',data:{start:'2022-04-30',end:'2022-05-01',days:2,paid_days:2,leave_type:'annual',balance_deducted:true}},{id:'draft',status:'draft',data:{start:'2023-04-11',end:'2023-04-21',days:11,paid_days:11,leave_type:'annual',balance_deducted:true}}];
 const b=leaveDuesEligibility(emp,{id:'new',data:{start:'2026-12-31',days:4,leave_type:'annual',leave_payment:'paid'}},history,today);
 assert.equal(b.used,2);assert.equal(b.available,125.42);assert.equal(b.paid,4);assert.equal(b.remaining,121.42);
});

import {travelTicketBalance,validateTravelTicketCount,buildTravelTicketAccounts,leaveDuesTicketCount} from '../lib/leave-travel-tickets.mjs';
test('one round-trip per completed year independent of 21 or 30 days',()=>{
 const e={hire_date:'2021-04-01'};
 for(const [date,n,tier] of [['2022-03-31',0,21],['2022-04-01',1,21],['2025-04-01',4,21],['2026-04-01',5,30],['2026-12-31',5,30],['2027-04-01',6,30]]){
  const b=travelTicketBalance(e,[],[],date);assert.equal(b.earned,n);assert.equal(b.annual,tier);assert.equal(b.remaining,n);
 }
 assert.equal(travelTicketBalance({},[],[],'2026-12-31').earned,null);
 assert.equal(travelTicketBalance({hire_date:'2020-02-29'},[],[],'2021-02-28').earned,1);
 assert.equal(travelTicketBalance({...e,leave_restart_date:'2026-01-01'},[],[],'2026-12-31').earned,5);
});
test('tickets reserve approved requests and consume only once when paid, including legacy amounts',()=>{
 const e={hire_date:'2021-04-01',leave_payment_ledger:[{leave_id:'paid',ticket_count:1,travel_amount:1800},{leave_id:'ledger-only',ticket_count:1}]};
 const leaves=[{id:'draft',status:'draft',data:{ticket:'yes'}},{id:'historical',status:'historical_consumed',data:{ticket:'yes'}},{id:'paid',status:'approved',data:{ticket:'no'}},{id:'reserved',status:'approved',data:{ticket:'yes'}}];
 const dues=[{id:'d1',status:'paid',data:{leave_id:'paid',travel_amount:1800}},{id:'d2',status:'finance',data:{leave_id:'reserved',ticket_count:2,travel_amount:4000}}];
 const b=travelTicketBalance(e,leaves,dues,'2026-12-31','reserved');
 assert.equal(b.earned,5);assert.equal(b.used,2);assert.equal(b.reserved,2);assert.equal(b.remaining,3);assert.equal(b.available,1);assert.equal(b.available_for_request,3);
 assert.equal(validateTravelTicketCount({ticket_count:3,travel_amount:4000},b),3);
 assert.throws(()=>validateTravelTicketCount({ticket_count:4},b));assert.throws(()=>validateTravelTicketCount({ticket_count:1.5},b));assert.throws(()=>validateTravelTicketCount({ticket_count:0,travel_amount:100},b));
 assert.equal(leaveDuesTicketCount({travel_amount:1800}),1);
 const cleared=travelTicketBalance(e,leaves,[...dues,{id:'d3',status:'paid',data:{leave_id:'reserved',ticket_count:0,travel_amount:0}}],'2026-12-31');assert.equal(cleared.reserved,0);assert.equal(cleared.used,2);
 assert.equal(validateTravelTicketCount({ticket_count:1,travel_amount:0,ticket_description:'تذكرة مقدمة مباشرة'},b),1);
 const accounts=buildTravelTicketAccounts([{id:'e',module:'employees',data:e},...leaves.map(r=>({...r,module:'leave',data:{...r.data,employee_id:'e'}})),...dues.map(r=>({...r,module:'leave_dues'}))],'2026-12-31');
 assert.equal(accounts.byEmployee.get('e').used,2);assert.equal(accounts.byLeave.get('reserved').available_for_request,3);
});

import {annualSettlementYears} from '../lib/leave-annual-settlement.mjs';
import {allocateTravelTicketYears} from '../lib/leave-travel-tickets.mjs';
import {employeeLeaveBalanceSummary} from '../lib/modules.mjs';
test('each completed service year has its own entitlement and one settlement, without paying old days again',()=>{
 const employee={hire_date:'2021-04-01'};
 const past=[{id:'h',status:'historical_consumed',data:{start:'2022-04-30',end:'2022-05-09',days:10,paid_days:10,unpaid_days:0,leave_type:'annual',balance_deducted:true}}];
 const date='2027-01-01',a=annualSettlementYears(employee,past,date);
 assert.equal(a.years[0].date,'2022-04-01');assert.equal(a.years[0].earned,21);assert.equal(a.years[0].remaining,11);
 assert.equal(a.years[4].earned,21);assert.equal(a.years[5].completed,false);assert.equal(a.years[5].date,'2027-04-01');
 const paid={...employee,leave_payment_ledger:[{dues_id:'s1',source:'balance_settlement',balance_settlement_as_of:date,balance_settlement_year:'2022-04-01',balance_settlement_days:11,ticket_count:1,ticket_years:['2022-04-01'],leave_id:'h'}]};
 const b=annualSettlementYears(paid,past,date);
 assert.equal(b.years[0].paid,true);assert.equal(b.years[0].remaining,0);assert.equal(b.years[1].remaining,21);assert.equal(employeeLeaveBalanceSummary(paid,past,date).settled,11);
 assert.equal(employeeLeaveBalanceSummary(paid,past,'2026-12-31').settled,0);
 const tickets=travelTicketBalance(paid,past,[],date);
 assert.equal(tickets.year_schedule[0].status,'used');
 assert.throws(()=>allocateTravelTicketYears({ticket_count:1,ticket_years:['2022-04-01'],travel_amount:1500},tickets));
 assert.deepEqual(allocateTravelTicketYears({ticket_count:1,ticket_years:['2023-04-01'],travel_amount:1500},tickets),['2023-04-01']);
});
test('annual cash settlement uses the year associated with actual leave dates and older carryover only for excess',()=>{
 const employee={hire_date:'2021-04-01'};
 const starts=['2022-04-30','2023-04-11','2024-07-12','2025-01-04','2025-07-13','2025-08-02','2026-04-19','2026-07-19','2026-12-12'];
 const days=[2,11,7,3,7,15,2,15,1];
 const leaves=starts.map((start,i)=>({id:String(i),status:'historical_consumed',data:{start,days:days[i],paid_days:days[i],unpaid_days:0,leave_type:'annual',balance_deducted:true}}));
 const a=annualSettlementYears(employee,leaves,'2027-01-01');
 assert.deepEqual(a.years.map(y=>y.remaining),[18,10,11,0,3,22.5]);
 assert.deepEqual(a.years.map(y=>y.consumed),[3,11,10,21,18,0]);
 const settled={...employee,leave_payment_ledger:[{dues_id:'one',source:'balance_settlement',balance_settlement_year:'2022-04-01',balance_settlement_as_of:'2027-01-01',balance_settlement_days:18}]};
 const b=annualSettlementYears(settled,leaves,'2027-01-01');
 assert.deepEqual(b.years.map(y=>y.remaining),[0,10,11,0,3,22.5]);
 assert.equal(b.years[0].paid,true);
});

import {historicalReturnRegister,confirmedReturnDate,isReturnEligibleLeave,payrollReturnHoldIndex} from '../lib/return-to-work.mjs';
test('confirmed historical leaves may document a return but cannot create a retroactive payroll hold',()=>{
 const leave={id:'h',module:'leave',status:'historical_consumed',company:'c',data:{employee_id:'e',start:'2026-01-01',end:'2026-01-02'}};
 assert.equal(isReturnEligibleLeave(leave),false);
 assert.equal(historicalReturnRegister([leave])[0].completed,false);
 assert.equal(confirmedReturnDate(leave,'2026-01-03','2027-01-01'),true);
 assert.equal(confirmedReturnDate(leave,'2027-01-02','2027-01-01'),false);
 assert.equal(confirmedReturnDate({...leave,status:'project_manager'},'2026-01-03','2027-01-01'),false);
 assert.equal(payrollReturnHoldIndex([leave],'2027-01-01').size,0);
 const returned={...leave,data:{...leave.data,return_record_id:'r',return_status:'completed',actual_return:'2026-01-03'}};
 assert.equal(historicalReturnRegister([returned])[0].completed,true);
 assert.equal(confirmedReturnDate(returned,'2026-01-03','2027-01-01'),false);
});

import {annualWageReviews,annualWageReviewProjection} from '../lib/annual-wage-reconciliation.mjs';
test('annual wage reconciliation gates only the last eligible return, preserves unused days and does not pay again',()=>{
 const emp={hire_date:'2021-04-01'},today='2027-01-01';
 const leave=(id,start,end,days,actual)=>({id,status:'historical_consumed',data:{start,end,days,paid_days:days,leave_type:'annual',balance_deducted:true,actual_return:actual,return_status:'completed',return_record_id:'r'+id}});
 const h=[leave('a','2022-04-30','2022-05-04',5,'2022-05-05'),leave('b','2022-08-01','2022-08-05',5,'2022-08-06')];
 const before=annualSettlementYears(emp,h,today),r=annualWageReviews(emp,h,today);
 assert.equal(r.has('a'),false);assert.equal(r.get('b').state,'required');assert.equal(r.get('b').paid_days,10);assert.equal(r.get('b').remaining,11);
 const signature=r.get('b').signature;h[1].data.annual_wage_review={signature,submitted_at:'2027-01-01'};
 assert.equal(annualWageReviews(emp,h,today).get('b').state,'finance');
 h[1].data.annual_wage_review.finance_at='2027-01-01';assert.equal(annualWageReviews(emp,h,today).get('b').state,'reconciled');
 h[1].data.annual_wage_review.finalized_at='2027-01-01';assert.equal(annualWageReviews(emp,h,today).get('b').state,'closed');
 assert.deepEqual(annualSettlementYears(emp,h,today),before);assert.equal(emp.leave_payment_ledger,undefined);assert.equal(annualWageReviewProjection(r.get('b')).signature,undefined);
 h[1].data.actual_return='2022-08-04';assert.equal(annualWageReviews(emp,h,today).get('b').state,'required');assert.equal(annualWageReviews(emp,h,today).get('b').paid_days,8);
 h.push(leave('c','2023-01-03','2023-01-04',2,'2023-01-05'));assert.equal(annualWageReviews(emp,h,today).has('b'),false);assert.equal(annualWageReviews(emp,h,today).get('c').state,'required');
});
