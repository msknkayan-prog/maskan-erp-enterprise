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
 assert.equal(a.years[0].date,'2022-04-01');assert.equal(a.years[0].earned,21);assert.equal(a.years[0].remaining,21);assert.equal(a.years[1].remaining,11);
 assert.equal(a.years[4].earned,21);assert.equal(a.years[5].completed,false);assert.equal(a.years[5].date,'2027-04-01');
 const paid={...employee,leave_payment_ledger:[{dues_id:'s1',source:'balance_settlement',balance_settlement_as_of:date,balance_settlement_year:'2022-04-01',balance_settlement_days:11,ticket_count:1,ticket_years:['2022-04-01'],leave_id:'h'}]};
 const b=annualSettlementYears(paid,past,date);
 assert.equal(b.years[0].paid,true);assert.equal(b.years[0].remaining,10);assert.equal(b.years[1].remaining,11);assert.equal(employeeLeaveBalanceSummary(paid,past,date).settled,11);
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
 assert.deepEqual(a.years.map(y=>y.remaining),[20,19,10,11,0,4.5]);
 assert.deepEqual(a.years.map(y=>y.consumed),[1,2,11,10,21,18]);
 const settled={...employee,leave_payment_ledger:[{dues_id:'one',source:'balance_settlement',balance_settlement_year:'2022-04-01',balance_settlement_as_of:'2027-01-01',balance_settlement_days:18}]};
 const b=annualSettlementYears(settled,leaves,'2027-01-01');
 assert.deepEqual(b.years.map(y=>y.remaining),[2,19,10,11,0,4.5]);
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

import {annualDuesFinanceGroups,annualDuesBatchEligible,annualDuesYear} from '../lib/annual-leave-finance.mjs';
test('finance groups confirmed unpaid annual wages and approved tickets by employee and entitlement year, without historical guesses or duplicate paid days',()=>{
 const employee={id:'e',module:'employees',company:'c',data:{hire_date:'2021-04-01',leave_payment_ledger:[{leave_id:'paid',dues_id:'dp',amount:1000}]},employee_settlement_years:{years:[{date:'2022-04-01',from:'2021-04-01',earned:21,remaining:8},{date:'2023-04-01',from:'2022-04-01',earned:21,remaining:14},{date:'2024-04-01',from:'2023-04-01',earned:21,remaining:14}]},employee_ticket_summary:{year_schedule:[{date:'2022-04-01',status:'reserved'}]}};
 const l=(id,start,end,days,status='approved')=>({id,module:'leave',company:'c',status,data:{employee_id:'e',start,end,days,paid_days:days,leave_type:'annual',balance_deducted:true}});
 const a=l('a','2022-05-01','2022-05-05',5),b=l('b','2023-05-01','2023-05-07',7),paid=l('paid','2022-08-01','2022-08-04',4),unknown=l('unknown','2022-10-01','2022-10-04',4,'historical_consumed'),unprepared=l('unprepared','2022-11-01','2022-11-03',3);
 const d=(id,leave_id,days,net,status='finance',extra={})=>({id,module:'leave_dues',company:'c',status,revision:1,data:{employee_id:'e',leave_id,days,net,...extra}});
 const da=d('da','a',5,500),db=d('db','b',7,700,'finance_approved'),dp=d('dp','paid',4,1000,'paid',{paid_at:'2022-08-05',payment_reference:'p'}),dt=d('dt','a',0,800,'finance',{source:'balance_settlement',settlement_year:'2022-04-01',ticket_count:1,ticket_years:['2022-04-01'],travel_amount:800});
 const today='2027-01-01',groups=annualDuesFinanceGroups([employee,a,b,paid,unknown,unprepared,da,db,dp,dt],today);
 assert.equal(groups.length,1);assert.deepEqual(groups[0].years.map(y=>y.year),['2022-04-01','2023-04-01','2024-04-01']);
 const [first,second,third]=groups[0].years;assert.equal(first.paidDays,0);assert.equal(first.reviewDays,0);assert.equal(first.unused,8);assert.equal(first.net,800);assert.equal(first.ticketValue,800);
 assert.equal(second.paidDays,4);assert.equal(second.reviewDays,5);assert.equal(second.unused,14);assert.equal(second.net,500);
 assert.deepEqual(first.dueRows.map(x=>x.id),['dt']);assert.deepEqual(second.dueRows.map(x=>x.id),['da']);assert.deepEqual(third.dueRows.map(x=>x.id),['db']);
 assert.equal(annualDuesBatchEligible(employee,unknown,d('du','unknown',4,400),today),false);
 assert.equal(annualDuesBatchEligible(employee,a,{...dt,data:{...dt.data,days:8}},today),false);
 assert.equal(annualDuesBatchEligible(employee,a,{...da,data:{...da.data,paid_at:today}},today),false);
 assert.equal(annualDuesBatchEligible(employee,a,{...da,company:'different'},today),false);
 const early={...a,data:{...a.data,actual_return:'2022-05-03',return_record_id:'r'}};
 assert.equal(annualDuesBatchEligible(employee,early,da,today),false);
});

import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {webcrypto} from 'node:crypto';
import {leaveDuesReceipt} from '../lib/leave-dues-payment.mjs';
import {entitlementRounding,validateEntitlementRounding} from '../lib/financial-entitlement-rounding.mjs';
test('real annual batch handler approves and documents two statements together; stale and duplicate attempts roll back',async()=>{
 const source=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8'),start=source.indexOf("if(body.action==='annual_leave_finance_batch'){"),end=source.indexOf('const mod=body.module;',start);
 assert.ok(start>=0&&end>start);
 const make=()=>{
  const employee={id:'e',module:'employees',company:'c',status:'draft',revision:1,data:{hire_date:'2021-04-01',name:'Worker'}};
  const leave=(id,start,end,days)=>({id,module:'leave',company:'c',status:'approved',revision:1,data:{employee_id:'e',start,end,days,paid_days:days,leave_type:'annual',balance_deducted:true}});
  const a=leave('a','2022-05-01','2022-05-05',5),b=leave('b','2023-05-01','2023-05-07',7);
  const due=(id,leave_id,days,amount)=>({id,module:'leave_dues',company:'c',status:'finance',revision:1,data:{employee_id:'e',leave_id,days,salary_basis:3000,ticket_count:0,ticket_years:[],travel_amount:0,other_amount:0,deductions:0,...entitlementRounding(amount)}});
  const records=[employee,a,b,due('d1','a',5,500),due('d2','b',7,700)];let data=structuredClone(records);
  const raw=r=>r&&({...r,data:JSON.stringify(r.data)});
  const db={prepare(sql){return {bind(...args){return {sql,args,first:async()=>raw(data.find(r=>r.id===args[0]&&(!sql.includes("company=?")||r.company===args[1]))),all:async()=>({results:data.map(raw)})};},all:async()=>({results:data.map(raw)})};},transaction:async fn=>{const before=structuredClone(data);try{return await fn()}catch(e){data=before;throw e}},batch:async commands=>commands.map(({sql,args})=>{if(sql.startsWith('UPDATE records SET status=')){const row=data.find(r=>r.id===args[4]&&r.revision===args[5]&&r.status===args[6]);if(!row)return {meta:{changes:0}};row.status=args[0];row.data=JSON.parse(args[1]);row.revision++}else if(sql.startsWith('UPDATE records SET data=')){const row=data.find(r=>r.id===args[3]&&r.revision===args[4]);if(!row)return {meta:{changes:0}};row.data=JSON.parse(args[0]);row.revision++}return {meta:{changes:1}}})};
  const actor={role:'finance',email:'finance@example.invalid',is_active:true};
  const run=(body,u=actor)=>{const ctx={body,u,db,permission:()=>true,isRequestFinanceActor:x=>x.role==='finance',requestApprovalOwners:{finance:{email:actor.email,name:'Finance'}},visible:()=>true,parse:r=>({...r,data:JSON.parse(r.data)}),json:x=>x,now:'2027-01-01T00:00:00Z',mutation:'mutation',crypto:webcrypto,saudiDate:()=> '2027-01-01',annualDuesYear,annualDuesBatchEligible,annualSettlementYears,leaveDuesReceipt,validateEntitlementRounding,authoritativeLeaveDuesEligibility:async(_db,r)=>({paid:r.data.paid_days,unpaid:0}),authoritativeTravelTicketBalance:async()=>({earned:5,available_for_request:5,available_years:[]}),allocateTravelTicketYears};return new Function(...Object.keys(ctx),stripTypeScriptTypes('async function run(){'+source.slice(start,end)+'}',{mode:'strip'})+';return run();')(...Object.values(ctx))};
  return {run,rows:()=>data};
 };
 const h=make(),items=[{id:'d1',revision:1},{id:'d2',revision:1}],body={action:'annual_leave_finance_batch',module:'leave_dues',decision:'finance_approve',items};
 await assert.rejects(h.run(body,{role:'admin',email:'admin@example.invalid'}),/403/);
 await assert.rejects(h.run({...body,items:[items[0],{id:'d2',revision:99}]}),/تغير/);
 assert.equal(h.rows().find(r=>r.id==='d1').status,'finance');
 const partial=make();const firstApproval=await partial.run({...body,items:[items[0]]});assert.equal(firstApproval.total,500);assert.equal(partial.rows().find(r=>r.id==='d2').status,'finance');
 const firstPay=await partial.run({...body,decision:'pay',items:[{id:'d1',revision:2}],method:'bank',reference:'PARTIAL-1'});assert.equal(firstPay.total,500);assert.equal(partial.rows().find(r=>r.id==='d2').status,'finance');assert.equal(partial.rows().find(r=>r.id==='e').data.leave_payment_ledger.length,1);
 const approved=await h.run(body);assert.equal(approved.count,2);assert.equal(approved.total,1200);
 const pay={...body,decision:'pay',items:items.map(x=>({...x,revision:2})),method:'bank',reference:'PROOF-1'};
 const result=await h.run(pay);assert.equal(result.total,1200);assert.equal(h.rows().filter(r=>r.status==='paid').length,2);
 const employee=h.rows().find(r=>r.id==='e');assert.equal(employee.data.leave_payment_ledger.length,2);assert.equal(employee.data.leave_payment_ledger[0].batch_id,employee.data.leave_payment_ledger[1].batch_id);
 await assert.rejects(h.run(pay),/تغير/);
 assert.equal(h.rows().find(r=>r.id==='e').data.leave_payment_ledger.length,2);
});

import {buildLeavePayrollIndex,leavePayrollWageCoverage,applyLeavePayrollWageCoverage} from '../lib/leave-payroll-wage-coverage.mjs';
import {leaveDuesPayrollReview} from '../lib/leave-dues-payment.mjs';
test('annual leave dates already included in a paid salary are subtracted from wage-only dues, not the leave balance',()=>{
 const leave={id:'leave',module:'leave',company:'c',status:'approved',data:{employee_id:'e',leave_type:'annual',start:'2026-10-29',end:'2026-11-05',days:8,paid_days:8,balance_deducted:true,actual_return:'2026-11-06',return_status:'completed'}};
 const salary=(id,month,extra={})=>({id,module:'payroll',company:'c',status:'paid',data:{employee_id:'e',month,salary:4000,net:4000,absence_deduction:0,deductions:0,paid_at:'2026-11-30',payment_reference:id,...extra}});
 const october=salary('p1','2026-10'),november=salary('p2','2026-11');
 const part=leavePayrollWageCoverage(leave,8,buildLeavePayrollIndex([october]),'2027-01-01');
 assert.equal(part.paid_via_salary,3);assert.equal(part.payable_wage_days,5);
 const all=applyLeavePayrollWageCoverage({paid:8,remaining:10},leave,buildLeavePayrollIndex([october,november]),'2027-01-01');
 assert.equal(all.paid_via_salary,8);assert.equal(all.payable_wage_days,0);assert.equal(all.paid,8);assert.equal(all.remaining,10);
 const due={id:'due',module:'leave_dues',company:'c',status:'finance',data:{employee_id:'e',leave_id:'leave',days:8,net:1000}};
 assert.equal(leaveDuesPayrollReview(due,{...leave,leave_dues_eligibility:all}).covered,true);
 assert.equal(leaveDuesPayrollReview({...due,data:{...due.data,travel_amount:800}},{...leave,leave_dues_eligibility:all}).covered,false);
 const unknown=leavePayrollWageCoverage(leave,8,buildLeavePayrollIndex([october,salary('p2','2026-11',{absence_deduction:200,net:3800})]),'2027-01-01');
 assert.equal(unknown.paid_via_salary,3);assert.equal(unknown.payroll_review_required,true);assert.equal(unknown.payroll_review_days,5);
 const pending={...november,status:'finance_approved',data:{...november.data,paid_at:'',payment_reference:''}};
 assert.equal(leavePayrollWageCoverage(leave,8,buildLeavePayrollIndex([pending]),'2027-01-01').paid_via_salary,0);
 const batch={id:'batch',module:'payroll_batches',company:'c',status:'paid',data:{month:'2026-11',paid_at:'2026-11-30',payment_reference:'whole'}};
 assert.equal(leavePayrollWageCoverage(leave,8,buildLeavePayrollIndex([batch,{...pending,data:{...pending.data,batch_id:'batch'}}]),'2027-01-01').paid_via_salary,5);
});
test('salary dues cannot be paid twice and a ticket-only statement remains independently payable',()=>{
 const emp={id:'e',module:'employees',company:'c',data:{hire_date:'2021-04-01'},employee_settlement_years:{years:[{date:'2022-04-01',remaining:15}]}};
 const leave={id:'a',module:'leave',company:'c',status:'approved',data:{employee_id:'e',start:'2022-05-01',end:'2022-05-06',days:6,paid_days:6,leave_type:'annual',balance_deducted:true},leave_dues_eligibility:{paid:6,paid_via_salary:6,payable_wage_days:0,payroll_review_required:false}};
 const d={id:'due',module:'leave_dues',company:'c',status:'finance',data:{employee_id:'e',leave_id:'a',days:6,net:600}};
 assert.equal(annualDuesBatchEligible(emp,leave,d,'2027-01-01'),false);
 assert.deepEqual(annualDuesFinanceGroups([emp,leave,d],'2027-01-01'),[]);
 const ticket={...d,id:'ticket',data:{...d.data,source:'balance_settlement',settlement_year:'2023-04-01',days:0,ticket_count:1,travel_amount:800,net:800}};
 const groups=annualDuesFinanceGroups([emp,leave,d,ticket],'2027-01-01');assert.equal(groups[0].years[0].paidDays,6);assert.equal(groups[0].years[0].net,800);assert.deepEqual(groups[0].years[0].dueRows.map(r=>r.id),['ticket']);
});

test('payroll wage coverage is read-only for the current payroll, including pending approval and deductions',()=>{
 const current={id:'cur',module:'payroll',company:'c',status:'finance_approved',revision:12,data:{employee_id:'e',month:'2027-01',salary:5000,net:4500,absence_deduction:500,absence_days:3,bank_amount:4500,cash_amount:0}};
 const leave={id:'l',data:{employee_id:'e',leave_type:'annual',start:'2027-01-02',end:'2027-01-05',days:4,paid_days:4}};
 const snapshot=structuredClone(current);
 const result=leavePayrollWageCoverage(leave,4,buildLeavePayrollIndex([current]),'2027-01-06');
 assert.equal(result.paid_via_salary,0);assert.deepEqual(current,snapshot);
 const paid={...current,status:'paid',data:{...current.data,absence_deduction:0,absence_days:0,net:5000,bank_amount:5000,paid_at:'2027-01-31',payment_reference:'BANK'}};
 const original=structuredClone(paid);
 const resolved=leavePayrollWageCoverage(leave,4,buildLeavePayrollIndex([paid]),'2027-01-31');
 assert.equal(resolved.paid_via_salary,4);assert.deepEqual(paid,original);
});

import {leaveBalanceValuation,selectedAnnualDues} from '../lib/annual-leave-finance.mjs';
test('unused balance valuation is read-only, caps selection and requires a known salary',()=>{
 assert.deepEqual(leaveBalanceValuation(12.5,3000,5),{balance:12.5,selected:5,fullValue:1250,selectedValue:500,unselected:7.5});
 assert.equal(leaveBalanceValuation(12.5,3000,40).selectedValue,1250);
 assert.equal(leaveBalanceValuation(12.5,3000,-2).selected,0);
 assert.equal(leaveBalanceValuation(12.5,'',4),null);
 assert.equal(leaveBalanceValuation(null,3000,3),null);
});
test('annual partial selection consolidates only explicitly selected eligible statements',()=>{
 const rows=[{id:'a',status:'finance_approved',data:{days:5,net:500}},{id:'b',status:'finance',data:{days:7,net:700}},{id:'c',status:'paid',data:{days:3,net:300}}];
 const s=selectedAnnualDues(rows,['a','a','c']);assert.equal(s.days,5);assert.equal(s.total,500);assert.equal(s.ready.length,1);assert.equal(s.waiting.length,0);
 const all=selectedAnnualDues(rows,['a','b']);assert.equal(all.days,12);assert.equal(all.total,1200);assert.equal(all.waiting.length,1);
});

import {availableLeaveSettlementYears} from '../lib/leave-dues-payment.mjs';
test('historical preparation appears only for completed available unfunded ticket years, not unused days or sent years',()=>{
 const years=[{date:'2024-01-01',completed:true,remaining:12},{date:'2025-01-01',completed:true,remaining:0},{date:'2026-01-01',completed:true,paid:true,remaining:20},{date:'2027-01-01',completed:false,remaining:8}];
 assert.deepEqual(availableLeaveSettlementYears({years},{available_years:['2025-01-01','2026-01-01','2027-01-01']}).map(y=>y.date),['2025-01-01']);
 assert.deepEqual(availableLeaveSettlementYears({years},{available_years:['2025-01-01']},new Set(['2025-01-01'])),[]);
 assert.deepEqual(availableLeaveSettlementYears({years},{}),[]);
 assert.deepEqual(availableLeaveSettlementYears({years},{},new Set(),{status:'draft',data:{settlement_year:'2024-01-01'}}).map(y=>y.date),['2024-01-01']);
});

import {annualClaimMonthLines,annualClaimCandidates,annualClaimLineAmount,validateAnnualClaimDues} from '../lib/annual-wage-claim.mjs';
test('annual wage claim uses monthly historical salaries and excludes days paid via payroll',()=>{
 const employee={id:'emp',module:'employees',company:'A',data:{name:'موظف',hire_date:'2024-01-01',salary:6000}};
 const leave={id:'leave',module:'leave',company:'A',status:'approved',revision:1,data:{employee_id:'emp',leave_type:'annual',start:'2026-06-26',end:'2026-07-05',days:10},leave_dues_eligibility:{paid:10,payable_wage_days:5,payroll_paid_months:['2026-06']}};
 const payroll={module:'payroll',status:'approved',data:{employee_id:'emp',month:'2026-07',salary:3000}};
 const today='2027-01-01';
 assert.deepEqual(annualClaimMonthLines(leave,leave.leave_dues_eligibility,today),[{month:'2026-07',days:5}]);
 const c=annualClaimCandidates([employee,leave,payroll],employee,'2027-01-01',today);
 assert.equal(c.length,1);assert.equal(c[0].lines[0].salary_reference,3000);
 const lines=[{month:'2026-07',days:5,salary:3000}],amount=annualClaimLineAmount(lines,1800);
 assert.equal(amount.wages,500);assert.equal(amount.net,2300);assert.equal(employee.data.salary,6000);
 const details={annual_claim_no:'LAC-2026-1',annual_claim_lines:lines,days:5,travel_amount:1800,net:amount.net,entitlement_rounding:amount.entitlement_rounding,other_amount:0,deductions:0};
 assert.doesNotThrow(()=>validateAnnualClaimDues(details,leave,leave.leave_dues_eligibility,today));
 assert.throws(()=>validateAnnualClaimDues({...details,days:6},leave,leave.leave_dues_eligibility,today));
 assert.throws(()=>validateAnnualClaimDues({...details,net:2400},leave,leave.leave_dues_eligibility,today));
 assert.deepEqual(annualClaimCandidates([employee,leave,payroll,{module:'leave_dues',company:'A',status:'paid',data:{leave_id:'leave'}}],employee,'',today),[]);
 assert.deepEqual(annualClaimCandidates([employee,{...leave,status:'historical_consumed'},payroll],employee,'',today),[]);
 assert.deepEqual(annualClaimCandidates([employee,{...leave,leave_dues_eligibility:{...leave.leave_dues_eligibility,payroll_review_required:true}}],employee,'',today),[]);
 const two=annualClaimLineAmount([{month:'2026-06',days:5,salary:3000},{month:'2026-07',days:5,salary:4500}],1800);
 assert.equal(two.wages,1250);assert.equal(two.net,3050);
 assert.deepEqual(annualClaimMonthLines(leave,{paid:10,payable_wage_days:10},today),[{month:'2026-06',days:5},{month:'2026-07',days:5}]);
});

import {annualYearClaimPlan} from '../lib/annual-leave-finance.mjs';
test('year claim shows unused days but sends only available ticket and confirmed wage drafts',()=>{
 const e={id:'e',company:'c',module:'employees',data:{hire_date:'2021-04-01',leave_payment_ledger:[]},employee_settlement_years:{years:[{from:'2021-04-01',date:'2022-04-01',completed:true,earned:21,remaining:18},{from:'2022-04-01',date:'2023-04-01',completed:true,earned:21,remaining:15}]},employee_ticket_summary:{available_years:['2022-04-01']}};
 const leave={id:'l',company:'c',module:'leave',status:'approved',data:{employee_id:'e',start:'2021-08-01',end:'2021-08-03',days:3,leave_type:'annual',leave_salary_basis:3000},leave_dues_eligibility:{payable_wage_days:3}};
 const due={id:'d',company:'c',module:'leave_dues',status:'draft',data:{employee_id:'e',leave_id:'l',days:3,net:300,ticket_count:0,travel_amount:0,other_amount:0}};
 const plan=annualYearClaimPlan([e,leave,due],e,'2022-04-01','2027-01-01');assert.equal(plan.account.remaining,18);assert.equal(plan.ticketAvailable,true);assert.equal(plan.anchor.id,'l');assert.equal(plan.wages.length,1);assert.equal(plan.wages[0].net,300);assert.equal(plan.referenceSalary,3000);
 assert.equal(annualYearClaimPlan([e,leave,due],e,'2023-04-01','2027-01-01').wages.length,0);
 const paid={...due,status:'paid',data:{...due.data,paid_at:'2023-01-01'}};assert.equal(annualYearClaimPlan([e,leave,paid],e,'2022-04-01','2027-01-01').wages.length,0);
 const sent={id:'s',company:'c',module:'leave_dues',status:'finance',data:{employee_id:'e',leave_id:'l',source:'balance_settlement',settlement_year:'2022-04-01',days:0}};assert.equal(annualYearClaimPlan([e,leave,sent],e,'2022-04-01','2027-01-01').ticketAvailable,false);
});
import {annualClaimReviewRows,annualSettlementSponsored} from '../lib/annual-wage-claim.mjs';
test('annual review lists every sponsored employee with preserved previous-year days, even without a leave request, without inventing payable wages',()=>{
 const today='2027-01-01';
 const employee={id:'s',module:'employees',company:'A',data:{name:'موظف',hire_date:'2023-01-01',sponsorship:'yes'},employee_settlement_years:{years:[{from:'2023-01-01',date:'2024-01-01',completed:true,remaining:11},{from:'2024-01-01',date:'2025-01-01',completed:true,remaining:0},{from:'2026-01-01',date:'2027-01-01',completed:true,remaining:8}],unallocated:2},employee_ticket_summary:{available_years:['2025-01-01']}};
 const outsider={...employee,id:'no',data:{...employee.data,sponsorship:'no'}},unknown={...employee,id:'unknown',data:{...employee.data,sponsorship:'unknown'}},deleted={...employee,id:'deleted',data:{...employee.data,_deleted:true}};
 const records=[employee,outsider,unknown,deleted];
 const review=annualClaimReviewRows(records,records,today);
 assert.equal(annualSettlementSponsored(employee),true);assert.equal(annualSettlementSponsored(outsider),false);assert.equal(annualSettlementSponsored(unknown),false);
 assert.ok(review.every(r=>r.employee.id==='s'));assert.equal(review.length,4);
 assert.equal(review.find(r=>r.year==='2024-01-01').remaining,11);assert.equal(review.find(r=>r.year==='2024-01-01').taken,0);
 assert.equal(review.find(r=>r.year==='2025-01-01').ticketAvailable,true);assert.equal(review.find(r=>r.year==='2025-01-01').ticketAnchor,null);
 assert.equal(review.find(r=>r.unallocated).remaining,2);
 const leave={id:'l',module:'leave',company:'A',status:'approved',data:{employee_id:'s',leave_type:'annual',start:'2024-06-01',end:'2024-06-05',days:5},leave_dues_eligibility:{paid:5,payable_wage_days:5}};
 const withLeave=annualClaimReviewRows([...records,leave],[employee],today);
 assert.equal(withLeave.find(r=>r.year==='2025-01-01').taken,5);assert.equal(withLeave.find(r=>r.year==='2025-01-01').ticketAnchor.id,'l');
 const paid={id:'p',module:'leave_dues',company:'A',status:'paid',data:{leave_id:'l',employee_id:'s',net:500,days:5}};
 assert.equal(annualClaimReviewRows([...records,leave,paid],[employee],today).find(r=>r.year==='2025-01-01').taken,0);
});

import {canFinanceReturnLeaveDues,splitLeaveDuesFinanceRows,leaveDuesPreparationQueue} from '../lib/leave-dues-payment.mjs';
test('assigned finance can return only unpaid leave dues and GM retains returned zero-wage statements for correction',()=>{
 const due={id:'d',module:'leave_dues',company:'A',status:'finance',data:{leave_id:'l',employee_id:'e',days:2,net:200}};
 for(const status of ['finance','approved','finance_approved'])assert.equal(canFinanceReturnLeaveDues({...due,status},true),true);
 for(const status of ['draft','paid','rejected','cancelled'])assert.equal(canFinanceReturnLeaveDues({...due,status},true),false);
 assert.equal(canFinanceReturnLeaveDues(due,false),false);
 assert.equal(canFinanceReturnLeaveDues({...due,data:{...due.data,payment_reference:'P1'}},true),false);
 const parent={id:'l',module:'leave',company:'A',status:'approved',data:{employee_id:'e',leave_type:'annual',days:2},leave_dues_eligibility:{payable_wage_days:0,payroll_review_required:true}};
 const returned={...due,status:'draft',data:{...due.data,dues_approval:{finance_return_reason:'راجع إثبات الصرف'}}};
 assert.equal(splitLeaveDuesFinanceRows([returned]).finance.length,0);
 assert.equal(leaveDuesPreparationQueue([parent,returned])[0]?.dues.id,'d');
 assert.equal(leaveDuesPreparationQueue([parent,{...returned,data:due.data}]).length,0);
});

import {serviceYearWindow} from '../lib/service-year.mjs';
import {annualLeave as annualFromClient} from '../lib/modules.mjs';
import {annualLeave as annualFromServer} from '../backend/modules.mjs';
test('Gregorian service years start on the hire anniversary, not January 1 or last completed year',()=>{
 const hire='2024-11-13',e={data:{hire_date:hire}};
 assert.deepEqual(serviceYearWindow(hire,'2025-11-12'),{year:1,completedYears:0,from:hire,date:'2025-11-13',through:'2025-11-12'});
 assert.deepEqual(serviceYearWindow(hire,'2025-11-13'),{year:2,completedYears:1,from:'2025-11-13',date:'2026-11-13',through:'2026-11-12'});
 assert.equal(annualDuesYear(e,{data:{start:'2026-01-01'}},null),'2026-11-13');
 assert.equal(annualDuesYear(e,{data:{start:'2026-11-13'}},null),'2027-11-13');
 assert.equal(annualDuesYear(e,{data:{start:'2026-11-13'}},{data:{annual_claim_year:'2026-11-13'}}),'2026-11-13');
 assert.equal(serviceYearWindow('','2026-01-01'),null);
 assert.equal(serviceYearWindow('2024-02-30','2026-01-01'),null);
 assert.equal(serviceYearWindow(hire,'2024-11-12'),null);
 assert.equal(annualFromClient(hire,'2029-11-13').annual,30);
 for(const date of ['2024-11-13','2025-11-12','2025-11-13','2029-11-13','2030-01-01'])assert.deepEqual(annualFromClient(hire,date),annualFromServer(hire,date));
 assert.equal(annualFromClient(hire,'2025-11-13').accrued,21);
 assert.equal(annualFromClient(hire,'2026-11-13').accrued,42);
 const summary=employeeLeaveBalanceSummary({hire_date:hire},[],'2027-01-01');
 assert.equal(summary.service_year.from,'2026-11-13');
 assert.equal(summary.service_year.through,'2027-11-12');
});
test('hire on February 29 clamps to February 28 in non-leap years and returns to February 29 in leap years',()=>{
 const hire='2020-02-29';
 assert.equal(serviceYearWindow(hire,'2023-02-27').date,'2023-02-28');
 assert.equal(serviceYearWindow(hire,'2023-02-28').date,'2024-02-29');
 assert.equal(serviceYearWindow(hire,'2024-02-28').year,4);
 assert.equal(serviceYearWindow(hire,'2024-02-29').year,5);
 assert.ok(annualFromClient(hire,'2024-02-28').accrued<84);
 assert.equal(annualFromClient(hire,'2024-02-29').accrued,84);
});


test('a returned settlement holds its own unused ticket year until correction without allowing another request to claim it',()=>{
 const employee={hire_date:'2021-04-01'},year='2022-04-01',leave={id:'historic-parent',module:'leave',status:'historical_consumed',data:{start:'2022-03-01',end:'2022-03-02',ticket:'no'}},due={id:'returned-ticket',module:'leave_dues',status:'returned',data:{source:'balance_settlement',leave_id:leave.id,settlement_year:year,ticket_count:1,ticket_years:[year],dues_approval:{finance_return_reason:'مراجعة قيمة التذكرة',finance_notified_at:null}}};
 const other=travelTicketBalance(employee,[leave],[due],'2026-12-31','other-request');
 const own=travelTicketBalance(employee,[leave],[due],'2026-12-31','settlement:'+leave.id+':'+year);
 assert.equal(other.reserved,1);assert.equal(other.available_years.includes(year),false);assert.equal(own.available_years.includes(year),true);
});

import {groupAnnualClaimReviews} from '../lib/annual-claim-review-groups.mjs';
test('annual review groups years by employee/company with accurate summaries and scoped search without changing input rows',()=>{
 const employee=(id,company,name,code)=>({id,company,data:{name,code}});
 const a=employee('e','A','عبد الله','100'),b=employee('e','B','محمد','200');
 const rows=[{employee:a,year:'2025-11-13',from:'2024-11-13',remaining:11,taken:3,ticketAvailable:true,inFinance:[]},{employee:a,year:'2026-11-13',remaining:7,taken:0,ticketAvailable:false,inFinance:[{id:'due'}]},{employee:b,year:'2026-11-13',remaining:21,taken:2,ticketAvailable:true,inFinance:[]}];
 const before=structuredClone(rows),groups=groupAnnualClaimReviews(rows);
 assert.equal(groups.length,2);assert.equal(groups[0].years.length,2);assert.equal(groups[0].remaining,18);assert.equal(groups[0].taken,3);assert.equal(groups[0].tickets,1);assert.equal(groups[0].inFinance,1);
 assert.equal(groupAnnualClaimReviews(rows,'100').length,1);assert.equal(groupAnnualClaimReviews(rows,'عبد الله')[0].years.length,2);
 assert.equal(groupAnnualClaimReviews(rows,'2025-11-13')[0].years.length,1);assert.equal(groupAnnualClaimReviews(rows,'unknown').length,0);
 assert.deepEqual(rows,before);assert.equal(groups[1].employee.company,'B');
});
