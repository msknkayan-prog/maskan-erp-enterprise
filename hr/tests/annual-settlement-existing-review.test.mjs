import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {annualYearClaimPlan} from '../lib/annual-leave-finance.mjs';
import {annualReviewAction} from '../lib/unified-leave-dues.mjs';
import {returnedBalanceReviewChanges} from '../lib/returned-leave-settlement-review.mjs';
const year='2026-04-01',today='2027-01-01';
const employee={id:'emp-test',company:'A',module:'employees',data:{hire_date:'2021-04-01',sponsorship:'yes'},employee_settlement_years:{years:[{date:year,from:'2025-04-01',completed:true,remaining:0}]},employee_ticket_summary:{available_years:[year]}};
const parent={id:'original-leave',revision:3,company:'A',module:'leave',status:'historical_consumed',data:{employee_id:employee.id,start:'2026-07-19',end:'2026-08-02',leave_type:'annual'}};
const other={...parent,id:'other-leave',data:{...parent.data,start:'2026-12-01',end:'2026-12-05'}};
const due={id:'existing-dues',revision:3,module:'leave_dues',company:'A',status:'returned',data:{source:'balance_settlement',settlement_year:year,employee_id:employee.id,leave_id:parent.id,document_no:'LDU-test',days:3,salary_basis:7000,travel_amount:1800,ticket_count:1,ticket_years:[year],net:2500,dues_approval:{finance_return_reason:'للمراجعة',finance_notified_at:null}}};
const plan=(...claims)=>annualYearClaimPlan([employee,parent,other,...claims],employee,year,today);
test('selecting a year with returned ticket settlement routes exact statement and parent, not a new claim',()=>{
 const p=plan(due);assert.equal(p.ticketAvailable,false);assert.equal(p.returnedSettlement.id,due.id);assert.equal(p.anchor.id,parent.id);assert.equal(p.settlements.length,1);
 const action=annualReviewAction({year,taken:0,inFinance:[]},p,true);assert.equal(action.canSend,false);assert.equal(action.canReview,true);assert.equal(action.stage,'returned');
 const change=returnedBalanceReviewChanges(p.returnedSettlement,{fare:1800,reason:'مراجعة',preserveDays:true});
 assert.equal(change.returned_dues_id,due.id);assert.equal(change.returned_dues_revision,due.revision);assert.equal(change.net,1800);assert.equal(due.data.net,2500);assert.equal(due.data.days,3);
});
test('historical draft with return reason also uses existing review; paid or forwarded or duplicate is blocked',()=>{
 assert.equal(plan({...due,status:'draft'}).returnedSettlement.id,due.id);
 for(const status of ['finance','finance_approved','paid']){const p=plan({...due,status});assert.equal(p.ticketAvailable,false);assert.equal(p.returnedSettlement,null)}
 const p=plan(due,{...due,id:'duplicate'});assert.equal(p.ticketAvailable,false);assert.equal(p.returnedSettlement,null);assert.equal(p.settlements.length,2);
 assert.equal(plan({...due,status:'rejected'}).ticketAvailable,true);
});
test('ordinary draft uses existing linked parent and no new record, unclaimed ticket remains available',()=>{
 const draft={...due,status:'draft',data:{...due.data,dues_approval:{},days:0,net:1800}};
 const p=plan(draft);assert.equal(p.ticketAvailable,true);assert.equal(p.ticketDraft.id,draft.id);assert.equal(p.anchor.id,parent.id);assert.equal(plan().ticketAvailable,true);
});
test('annual composer displays saved details, opens existing return editor and blocks creation without current revision',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),form=readFileSync(new URL('../app/annual-wage-claim.tsx',import.meta.url),'utf8'),erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(form,/onReviewSettlement\(d,plan.anchor\)/);
 assert.match(form,/مراجعة وتعديل البيان المعاد/);assert.match(form,/الصافي المسجل/);assert.match(form,/existing_dues_revision:plan.ticketDraft.revision/);
 assert.match(ui,/onReviewSettlement=\{\(row,parent\)=>openLeaveFinanceRecord\(row,parent\)\}/);
 assert.match(erp,/isReturnedBalanceSettlement\(existing\)&&!requestedReturned/);
 assert.match(erp,/String\(existing.id\)!==String\(body.existing_dues_id\)/);
});

test('annual salary reference preserves payroll and sends an existing settlement with its revision',()=>{
 const ui=readFileSync(new URL('../app/annual-balance-settlement.tsx',import.meta.url),'utf8'),erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(ui,/تعديل راتب السنة/);assert.match(ui,/set_annual_leave_salary_reference/);
 assert.match(ui,/id:f\.due\?\.id,revision:f\.due\?\.revision/);
 assert.match(ui,/expected_balance_days:f\.year\.remaining/);
 assert.match(erp,/financial_balance_settlement:true/);
 const action=erp.slice(erp.indexOf("if(body.action==='set_annual_leave_salary_reference')"),erp.indexOf("if(['prepare_independent_annual_settlement'"));
 assert.match(action,/permission\(u,'salary_data','view'\)/);
 assert.match(action,/Number\(raw\.revision\)!==Number\(body\.employee_revision\)/);
 assert.match(action,/annual_leave_salary_references:references/);
 assert.match(action,/isEditableLeaveDues\(r\)/);
 assert.match(action,/payroll_unchanged:true/);
 assert.doesNotMatch(action,/module='payroll'|payment_ledger:|status='paid'/);
 assert.match(erp,/const days=0; \/\/ ticket-only/);
 assert.match(erp,/balance_settlement_days:0,balance_financial_days:Number\(details\.balance_financial_days/);
});

import {annualSettlementYears} from '../lib/leave-annual-settlement.mjs';
import {leavePayrollWageCoverage} from '../lib/leave-payroll-wage-coverage.mjs';
import {employeeLeaveBalanceSummary} from '../lib/modules.mjs';
test('financial settlement keeps annual leave days and blocks payment again when they are later taken',()=>{
 const base={hire_date:'2024-01-01',sponsorship:'yes'},date='2025-01-01';
 const paid={...base,leave_payment_ledger:[{dues_id:'annual-1',source:'balance_settlement',balance_settlement_year:date,balance_settlement_as_of:'2025-01-02',at:'2025-01-02T12:00:00Z',balance_settlement_days:0,balance_financial_days:21,balance_financial_amount:2100}]};
 const asOf='2025-01-02';
 assert.equal(employeeLeaveBalanceSummary(paid,[],asOf).remaining,employeeLeaveBalanceSummary(base,[],asOf).remaining);
 const y=annualSettlementYears(paid,[],asOf).years.find(y=>y.date===date);
 assert.equal(y.remaining,21);assert.equal(y.financialSettledDays,21);assert.equal(y.financialSettledAmount,2100);
 const leave={id:'leave-later',status:'approved',data:{employee_id:'emp',leave_type:'annual',start:'2025-01-08',end:'2025-01-12',days:5,paid_days:5,balance_deducted:true}};
 const coverage=leavePayrollWageCoverage(leave,5,new Map(),'2025-01-12',paid,[]);
 assert.equal(coverage.prepaid_wage_days,5);assert.equal(coverage.payable_wage_days,0);
 assert.equal(employeeLeaveBalanceSummary(paid,[leave],'2025-01-12').remaining,employeeLeaveBalanceSummary(base,[leave],'2025-01-12').remaining);
});


test('returned and draft annual settlements use the same pending review label and existing review path',()=>{
 const ui=readFileSync(new URL('../app/annual-balance-settlement.tsx',import.meta.url),'utf8');
 assert.match(ui,/returned:'بانتظار المراجعة',draft:'بانتظار المراجعة'/);
 assert.doesNotMatch(ui,/returned:'معاد للمراجعة'/);
 assert.match(ui,/canPrepare&&editable\(d\)&&<button className="primary" disabled=\{saving\|\|busy\} onClick=\{\(\)=>open\(g,y,d\)\}/);
 assert.match(ui,/id:f\.due\?\.id,revision:f\.due\?\.revision/);
});

import {annualSettlementPreview} from '../lib/annual-settlement-preview.mjs';
test('pending annual claims recalculate remaining days, historical salary, and ticket with payout rounding',()=>{
 assert.deepEqual(annualSettlementPreview(20,7000,1800),{days:20,salary:7000,wages:4666.67,fare:1800,net:6467,entitlement_rounding:{policy:'nearest_riyal',net_before:6466.67,adjustment:0.33}});
 assert.deepEqual(annualSettlementPreview(0,17000,1800),{days:0,salary:17000,wages:0,fare:1800,net:1800,entitlement_rounding:null});
 assert.equal(annualSettlementPreview(19,10000,1800).net,8133);
 assert.equal(annualSettlementPreview(10,10000,1800).net,5133);
 assert.equal(annualSettlementPreview(11,10000,1800).net,5467);
 assert.equal(annualSettlementPreview(20,7000,0).net,4667);
 for(const invalid of ['',null,undefined,0,-1,NaN])assert.equal(annualSettlementPreview(20,invalid,1800),null);
 assert.equal(annualSettlementPreview(20,7000,-1),null);
 const ui=readFileSync(new URL('../app/annual-balance-settlement.tsx',import.meta.url),'utf8');
 assert.match(ui,/canPrepare&&editable\(d\)&&y.currentClaims.length===1\?previewSummary\(y,d\)/);
 assert.match(ui,/المستحق بعد الاحتساب/);
 assert.match(ui,/المبلغ المسجل سابقًا/);
 assert.match(ui,/صافي المطالبة المالية: \{formPreview\?num\(formPreview.net\)/);
});
