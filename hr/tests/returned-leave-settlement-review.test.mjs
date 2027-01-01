import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isReturnedBalanceSettlement,returnedBalanceReviewPlan,returnedBalanceReviewChanges} from '../lib/returned-leave-settlement-review.mjs';
const ticket=(overrides={},status='returned')=>({id:'same-returned-statement',module:'leave_dues',company:'A',status,revision:3,data:{source:'balance_settlement',employee_id:'e1',leave_id:'historical-parent',document_no:'LDU-2027-000001',settlement_year:'2026-04-01',days:0,salary_basis:0,ticket_count:1,ticket_years:['2026-04-01'],travel_amount:1800,net:1800,dues_approval:{finance_return_reason:'للمراجعة',finance_notified_at:null},...overrides}});
test('returned ticket is reviewable and resubmits the same ID and revision, not a new claim',()=>{
 const row=ticket();assert.equal(isReturnedBalanceSettlement(row),true);
 const draft=structuredClone(row),change=returnedBalanceReviewChanges(row,{fare:'1900.50',description:'تذكرة ذهاب وعودة',reason:'تصحيح قيمة التذكرة'});
 assert.equal(change.returned_dues_id,row.id);assert.equal(change.returned_dues_revision,3);assert.equal(change.net,1901);assert.equal(change.expected_days,0);assert.equal(change.expected_tickets,1);assert.equal(change.settlement_year,'2026-04-01');assert.deepEqual(row,draft);
});
test('legacy 2500 riyal statement with three days requires explicit acknowledgment, preserving the original until submission',()=>{
 const row=ticket({salary_basis:7000,days:3,net:2500}),plan=returnedBalanceReviewPlan(row);
 assert.equal(plan.previousWages,700);assert.equal(plan.previousNet,2500);assert.equal(plan.legacy,true);
 assert.throws(()=>returnedBalanceReviewChanges(row,{fare:1800,reason:'مراجعة التسوية'}),/أكد حفظ الأيام/);
 const corrected=returnedBalanceReviewChanges(row,{fare:1800,reason:'مراجعة التسوية وإبقاء الأيام',preserveDays:true});
 assert.equal(corrected.net,1800);assert.equal(corrected.confirm_preserve_days,true);assert.equal(corrected.expected_days,0);assert.equal(row.data.net,2500);assert.equal(row.data.days,3);
});
test('paid, forwarded, duplicate ticket year, invalid ticket fare, and missing reason cannot be resubmitted',()=>{
 for(const state of ['paid','finance','finance_approved'])assert.equal(isReturnedBalanceSettlement(ticket({},state)),false);
 for(const attr of ['paid_at','payment_reference','payment_receipt'])assert.equal(isReturnedBalanceSettlement(ticket({[attr]:'proof'})),false);
 assert.equal(isReturnedBalanceSettlement(ticket({source:'ordinary'})),false);
 assert.throws(()=>returnedBalanceReviewChanges(ticket({ticket_years:['2025-04-01']}),{fare:1800,reason:'مراجعة'}));
 assert.throws(()=>returnedBalanceReviewChanges(ticket(),{fare:-1,reason:'مراجعة'}));
 assert.throws(()=>returnedBalanceReviewChanges(ticket(),{fare:0,reason:'مراجعة'}));
 assert.throws(()=>returnedBalanceReviewChanges(ticket(),{fare:1800,reason:''}));
 assert.equal(isReturnedBalanceSettlement(ticket({},'draft')),true);
});
test('returned review is directly reachable, scoped to existing parent and revision, and server reuses the statement',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(ui.includes('setReturnedBalanceReview({row:r,parent,employeeName:d.employeeName})'));
 assert.ok(ui.includes('if(isReturnedBalanceSettlement(item.dues))return openLeaveFinanceRecord(item.dues,item.leave)'));
 assert.ok(ui.includes("action:'prepare_leave_balance_settlement',module:'leave',id:review.parent.id,revision:review.parent.revision,...changes"));
 assert.ok(erp.includes('String(existing.id)!==String(body.returned_dues_id)'));
 assert.ok(erp.includes('Number(existing.revision)!==Number(body.returned_dues_revision)'));
 assert.ok(erp.includes('const id=existing?.id||crypto.randomUUID()'));
 assert.ok(erp.includes('activeYear.length>1'));
 assert.ok(erp.includes('hasLegacyComponents&&body.confirm_preserve_days!==true'));
 assert.ok(erp.includes('previous:previousComponents,reused_statement:true'));
 assert.ok(erp.includes("UPDATE records SET data=?,status='finance',revision=revision+1"));
});
