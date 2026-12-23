import test from 'node:test';
import assert from 'node:assert/strict';
import {financeWorkflowGroups,financeDisbursementPrintHtml} from '../lib/finance-disbursement.mjs';
import {financeApprovalMessage} from '../lib/finance-review.mjs';
const mk=(id,company,bank,cash,extra={})=>({id,revision:2,company,status:'draft',data:{individual_finance_sent_at:'2026-12-23',net:bank+cash,bank_amount:bank,cash_amount:cash,...extra}});
const a=mk('review-mixed','مسكن الكيان',3000,2000),b=mk('approved-mixed','مسكن الكيان',4000,1000,{individual_finance_approved_at:'2026-12-23',individual_finance_approved_revision:2}),c=mk('review-cash','رياح الاعمار',0,500),d=mk('paid','مسكن الكيان',1,2,{paid_at:'2026-12-23'}),e=mk('blocked','رياح الاعمار',0,600),f=mk('excluded','مسكن الكيان',5,5,{excluded:true}),g=mk('invalid','مسكن الكيان',2,1,{net:10});
const opts={identity:r=>({name:r.id,number:r.id}),employeeFor:()=>null,approved:r=>!!r.data.individual_finance_approved_at,eligible:r=>r.id!=='blocked'};
const ids=groups=>groups.flatMap(g=>g.items.map(i=>i.row.id)).sort();
const total=groups=>groups.reduce((s,g)=>s+g.total,0);
test('received salaries, blocked salaries and approved execution are disjoint; mixed, duplicate and paid amounts cannot inflate execution',()=>{
 const w=financeWorkflowGroups([a,b,c,d,e,f,g,a],opts);
 assert.deepEqual(ids(w.review.review),['blocked','invalid','review-cash','review-mixed']);
 assert.deepEqual(ids(w.execution.review),['approved-mixed']);
 assert.equal(total(w.review.review),610000);
 assert.equal(total(w.review.bank)+total(w.review.cash),total(w.review.review));
 assert.equal(total(w.execution.review),500000);
 assert.equal(total(w.execution.bank),400000);
 assert.equal(total(w.execution.cash),100000);
 assert.deepEqual(w.review.review.flatMap(g=>g.items.filter(i=>i.canApprove).map(i=>i.row.id)).sort(),['review-cash','review-mixed']);
 assert.equal(w.execution.review[0].items[0].canApprove,false);
 assert.match(financeDisbursementPrintHtml(w.execution.bank[0],'bank','2026-12',{execution:true}),/approved-mixed/);
 assert.doesNotMatch(financeDisbursementPrintHtml(w.execution.bank[0],'bank','2026-12',{execution:true}),/review-mixed/);
});
test('confirmed approval moves exactly one row into individual execution, leaves other company in review, then paid row disappears',()=>{
 const accepted={...a,revision:3,data:{...a.data,individual_finance_approved_at:'2026-12-23',individual_finance_approved_revision:3}};
 let w=financeWorkflowGroups([accepted,c],opts);
 assert.deepEqual(ids(w.execution.review),['review-mixed']);
 assert.deepEqual(ids(w.review.review),['review-cash']);
 assert.match(financeApprovalMessage([accepted,c],'2026-12',s=>s),/الإجمالي: تحويل 3,000 \| كاش 2,000 \| الكلي 5,000/);
 w=financeWorkflowGroups([{...accepted,data:{...accepted.data,paid_at:'2026-12-23'}},c],opts);
 assert.equal(w.execution.review.length,0);
 assert.deepEqual(ids(w.review.review),['review-cash']);
});

import {payrollBatchNeedsAction,unpaidPayrollRows} from '../lib/dashboard-follow-up.mjs';
test('draft payroll container disappears when only sent, excluded, paid, held or inactive salaries remain; returned or eligible unsent stays visible',()=>{
 const batch={status:'draft'};
 const sent=mk('sent','مسكن الكيان',1,2),held=mk('held','مسكن الكيان',1,2,{individual_finance_sent_at:null}),returned=mk('returned','مسكن الكيان',1,2,{individual_finance_sent_at:null});
 const eligible=r=>r.id!=='held';
 assert.equal(payrollBatchNeedsAction(batch,[sent,held,d,f],eligible),false);
 assert.equal(payrollBatchNeedsAction(batch,[sent,held,returned],eligible),true);
 assert.equal(payrollBatchNeedsAction({status:'finance_review'},[returned],eligible),true);
});

test('unpaid register excludes paid, excluded, held, inactive and zero-value lines and deduplicates',()=>{
 const zero=mk('zero','مسكن الكيان',0,0),held={...e,payroll_return_hold:{kind:'salary_stop'}},inactive={...g,payroll_employee_eligible:false};
 assert.deepEqual(unpaidPayrollRows([a,b,a,d,f,held,inactive,zero]).map(r=>r.id),['review-mixed','approved-mixed']);
});

import {readFileSync} from 'node:fs';
test('finance company statement lists and their detailed employee tables mount only after opening',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.equal((ui.match(/<StatementsDisclosure /g)||[]).length,5);
 assert.equal((ui.match(/<CompanyDisclosure /g)||[]).length,5); // includes the new group review preview
 assert.equal((ui.match(/\{expanded&&<div/g)||[]).length,2);
 assert.equal((ui.match(/onToggle=\{e=>setExpanded\(e.currentTarget.open\)\}/g)||[]).length,2);
 assert.match(ui,/openReview\(pendingRows\)/);
 assert.match(ui,/notifiedKeys.has\(keyFor\(i.row\)\)\?<button/);
});

test('finance received totals are shown once before navigation and use the shared upper company filter',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const workspace=ui.slice(ui.indexOf('export default function FinanceDisbursementWorkspace'),ui.indexOf('export function UnpaidPayrollRegister'));
 assert.ok(workspace.indexOf('aria-label="إجماليات الرواتب المحالة للمالية وغير المصروفة"')<workspace.indexOf('aria-label="مراحل المراجعة المالية"'));
 assert.doesNotMatch(workspace,/setCompany\(/);
 assert.match(workspace,/receivedTotal=sum\(review\)\+sum\(execution\)/);
 const parent=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(parent.includes("company={payrollCompany==='__all__'?'':payrollCompany}"));
});

import {financeNoticeConfirmed} from '../lib/finance-review.mjs';
test('finance notification is valid only for the same approved revision and never counts paid or returned salaries',()=>{
 const row={...b,data:{...b.data,individual_finance_revision:2,finance_notice_confirmed_revision:2,finance_notice_confirmed_at:'2026-12-23',finance_notice_confirmed_by:'finance',finance_notice_approval_at:b.data.individual_finance_approved_at}};
 assert.equal(financeNoticeConfirmed(row),true);assert.equal(financeNoticeConfirmed({...row,revision:3}),false);assert.equal(financeNoticeConfirmed({...row,data:{...row.data,paid_at:'now'}}),false);
 assert.equal(financeNoticeConfirmed({...row,data:{...row.data,individual_finance_approved_at:'later'}}),false);
});

import {payrollDeductionBreakdown,financeReviewDeductionItems,filterFinanceReviewDeductionItems,financeDeductionTotals} from '../lib/finance-disbursement.mjs';
test('deductions are the four exact monthly payroll amounts, in cents; no double counting manual advances',()=>{
 const loan=mk('employee','مسكن الكيان',0,4000,{advance_deduction:500,unscheduled_advance_deduction:100,scheduled_deduction:25.25,absence_deduction:12.5,deductions:5});
 assert.deepEqual(payrollDeductionBreakdown(loan),{advance:50000,scheduled:2525,absence:1250,other:500,total:54275,valid:true});
 assert.deepEqual(payrollDeductionBreakdown(a),{advance:0,scheduled:0,absence:0,other:0,total:0,valid:true});
 assert.equal(payrollDeductionBreakdown(mk('x','مسكن الكيان',0,10,{advance_deduction:-10})).valid,false);
 assert.equal(payrollDeductionBreakdown(mk('x','مسكن الكيان',0,10,{advance_deduction:'bad'})).valid,false);
 assert.equal(payrollDeductionBreakdown(mk('x','مسكن الكيان',0,10,{advance_deduction:true})).valid,false);
});
test('deductions register never widens finance company scope, includes blocked rows for inspection only, drops paid/approved/excluded and duplicates',()=>{
 const loan=mk('loan','مسكن الكيان',0,4000,{advance_deduction:500,unscheduled_advance_deduction:100});
 const other=mk('other','رياح الاعمار',0,1000,{scheduled_deduction:75,deductions:25});
 const blocked={...e,data:{...e.data,absence_deduction:50}};
 const malformed=mk('malformed','مسكن الكيان',0,10,{deductions:'bad'});
 const approved={...b,data:{...b.data,advance_deduction:500}};
 const paid={...d,data:{...d.data,advance_deduction:500}};
 const excluded={...f,data:{...f.data,advance_deduction:500}};
 const rows=[loan,other,blocked,malformed,approved,paid,excluded,a,loan];
 const snapshot=JSON.stringify(rows),w=financeWorkflowGroups(rows,opts);
 const items=financeReviewDeductionItems(w.review.review);
 assert.deepEqual(items.map(i=>i.row.id).sort(),['blocked','loan','malformed','other']);
 assert.deepEqual(items.filter(i=>i.canApprove).map(i=>i.row.id).sort(),['loan','other']);
 assert.deepEqual(financeDeductionTotals(items),{advance:50000,scheduled:7500,absence:5000,other:2500,total:65000,invalid:1});
 assert.deepEqual(financeReviewDeductionItems(w.review.review.filter(g=>g.company==='مسكن الكيان')).map(i=>i.row.id).sort(),['loan','malformed']);
 assert.equal(JSON.stringify(rows),snapshot);
});
test('search works with Arabic names, normalized digits and deduction filters',()=>{
 const loan=mk('loan','مسكن الكيان',0,4000,{advance_deduction:500});
 const other=mk('other','رياح الاعمار',0,1000,{scheduled_deduction:75});
 const group=financeWorkflowGroups([loan,other],{...opts,identity:r=>r.id==='loan'?{name:'مُحَمَّد مأمون',number:'40267'}:{name:'موظف اختبار',number:'20001'}});
 const items=financeReviewDeductionItems(group.review.review);
 assert.deepEqual(filterFinanceReviewDeductionItems(items,'محمد مامون ٤٠٢٦٧','advance').map(i=>i.row.id),['loan']);
 assert.deepEqual(filterFinanceReviewDeductionItems(items,'','scheduled').map(i=>i.row.id),['other']);
 assert.equal(filterFinanceReviewDeductionItems(items,'','__proto__').length,0);
 assert.equal(filterFinanceReviewDeductionItems(items,'غير موجود').length,0);
});
test('deductions window is review-only, lazy, and opens the existing revision-bound approval preview without a new write path',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const review=ui.slice(ui.indexOf("{mode==='review'&&"),ui.indexOf("{mode==='execution'&&"));
 assert.ok(review.indexOf('key="deductions-review"')>=0);
 assert.ok(review.indexOf('key="deductions-review"')<review.indexOf('key="review-statements"'));
 assert.match(review,/render=\{\(\)=><FinanceDeductionReview/);
 assert.match(ui,/const deductionItems=financeReviewDeductionItems\(review\)/);
 assert.match(ui,/openReview\(ready.map\(i=>i.row\)\)/);
 assert.match(ui,/openReview\(\[i.row\],true\)/);
 assert.match(ui,/reviewItems.length===reviewDraft.keys.length/);
 assert.match(review,/payrollDeductionBreakdown\(row\).total/);
});
