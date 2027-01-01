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
 assert.match(ui,/existing_dues_id:f\.due\.id,existing_dues_revision:f\.due\.revision/);
 assert.match(ui,/returned_dues_id:f\.due\.id,returned_dues_revision:f\.due\.revision/);
 assert.match(ui,/balance_reference_salary:Number\(f\.salary\)/);
 const action=erp.slice(erp.indexOf("if(body.action==='set_annual_leave_salary_reference')"),erp.indexOf("if(['prepare_independent_annual_settlement'"));
 assert.match(action,/permission\(u,'salary_data','view'\)/);
 assert.match(action,/Number\(raw\.revision\)!==Number\(body\.employee_revision\)/);
 assert.match(action,/annual_leave_salary_references:references/);
 assert.match(action,/claims\.some\(r=>!isEditableLeaveDues\(r\)/);
 assert.match(action,/payroll_unchanged:true/);
 assert.doesNotMatch(action,/module='payroll'|payment_ledger:|status='paid'/);
 assert.match(erp,/const days=0; \/\/ ticket-only/);
 assert.match(erp,/balance_estimated_value:Math\.round\(yearBalance\.remaining/);
});
