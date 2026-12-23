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
 assert.equal((ui.match(/<StatementsDisclosure /g)||[]).length,4);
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
