import test from 'node:test';
import assert from 'node:assert/strict';
import {financeWorkflowGroups,financeDisbursementPrintHtml,financeVoucherEligible,financePaymentVoucherHtml} from '../lib/finance-disbursement.mjs';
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
 assert.equal((ui.match(/<StatementsDisclosure /g)||[]).length,6);
 assert.equal((ui.match(/<CompanyDisclosure /g)||[]).length,7); // unified review, preview, execution and paid company statements
 assert.equal((ui.match(/\{expanded&&<div/g)||[]).length,2);
 assert.equal((ui.match(/onToggle=\{e=>setExpanded\(e.currentTarget.open\)\}/g)||[]).length,2);
 assert.match(ui,/openReview\(groupReady.map\(i=>i.row\)\)/);
 assert.match(ui,/disabled=\{saving\|\|!canRecord\|\|!onRecordChannel\}[^>]*onClick=\{\(\)=>record\(\[i\]\)\}/);
});

test('finance received totals are shown once before navigation and use the shared upper company filter',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const workspace=ui.slice(ui.indexOf('export default function FinanceDisbursementWorkspace'),ui.indexOf('export function UnpaidPayrollRegister'));
 assert.ok(workspace.indexOf('aria-label="إجماليات الرواتب المحالة للمالية وغير المصروفة"')<workspace.indexOf('aria-label="مراحل المراجعة المالية"'));
 assert.doesNotMatch(workspace,/setCompany\(/);
 assert.match(workspace,/receivedTotal=receivedBank\+receivedCash/);
 const parent=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(parent.includes("company={payrollCompany==='__all__'?'':payrollCompany}"));
});

import {financeNoticeConfirmed} from '../lib/finance-review.mjs';
test('finance notification is valid only for the same approved revision and never counts paid or returned salaries',()=>{
 const row={...b,data:{...b.data,individual_finance_revision:2,finance_notice_confirmed_revision:2,finance_notice_confirmed_at:'2026-12-23',finance_notice_confirmed_by:'finance',finance_notice_approval_at:b.data.individual_finance_approved_at}};
 assert.equal(financeNoticeConfirmed(row),true);assert.equal(financeNoticeConfirmed({...row,revision:3}),false);assert.equal(financeNoticeConfirmed({...row,data:{...row.data,paid_at:'now'}}),false);
 assert.equal(financeNoticeConfirmed({...row,data:{...row.data,individual_finance_approved_at:'later'}}),false);
});

import {payrollDeductionBreakdown,financeReviewDeductionItems,filterFinanceReviewDeductionItems,financeDeductionTotals,filterFinanceReviewGroups,filterFinanceCompanyReview} from '../lib/finance-disbursement.mjs';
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
test('unified review uses one table and one revision-bound approval preview without a second write path',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const review=ui.slice(ui.indexOf("{mode==='review'&&"),ui.indexOf("{mode==='execution'&&"));
 assert.equal((review.match(/<StatementsDisclosure /g)||[]).length,1);
 assert.doesNotMatch(review,/deductions-review|FinanceDeductionReview/);
 assert.match(review,/key="review-statements" title="مسيرات الرواتب والسلف والخصومات"/);
 assert.match(ui,/filterFinanceCompanyReview\(reviewGroup,companyQuery,companyKind\)/);
 assert.match(review,/openReview\(groupReady.map\(i=>i.row\)\)/);
 assert.match(review,/openReview\(\[i.row\],true\)/);
 assert.match(ui,/reviewItems.length===reviewDraft.keys.length/);
 assert.match(review,/payrollDeductionBreakdown\(row\).total/);
});
test('unified payroll search and loan filters keep each scoped employee once, recalculate results, and exclude hidden or invalid rows from approval',()=>{
 const loan=mk('loan','مسكن الكيان',1000,900,{advance_deduction:100,unscheduled_advance_deduction:30});
 const no=mk('no','مسكن الكيان',1000,500);
 const scheduled=mk('scheduled','رياح الاعمار',400,100,{scheduled_deduction:50,deductions:12,finance_additional_deduction:12});
 const invalid=mk('bad','مسكن الكيان',200,0,{advance_deduction:'bad'});
 const blocked={...e,data:{...e.data,absence_deduction:50}};
 const input=[loan,no,scheduled,invalid,blocked,b,d,f,loan];
 const opts2={...opts,identity:r=>r.id==='loan'?{name:'مُحَمَّد مأمون',number:'40267'}:{name:r.id,number:r.id}};
 const review=financeWorkflowGroups(input,opts2).review.review,snapshot=JSON.stringify(review);
 const all=filterFinanceReviewGroups(review),flat=gs=>gs.flatMap(g=>g.items),pick=(q,k)=>filterFinanceReviewGroups(review,q,k);
 assert.deepEqual(ids(all),['bad','blocked','loan','no','scheduled']);
 assert.deepEqual(ids(pick('محمد مامون ٤٠٢٦٧','advance')),['loan']);
 assert.deepEqual(ids(pick('مسكن الكيان','')),['bad','loan','no']);
 assert.deepEqual(ids(pick('','with')),['bad','blocked','loan','scheduled']);
 assert.deepEqual(ids(pick('','none')),['no']);
 assert.deepEqual(ids(pick('','scheduled')),['scheduled']);
 assert.deepEqual(ids(pick('','additional')),['scheduled']);
 assert.deepEqual(ids(pick('','absence')),['blocked']);
 assert.deepEqual(ids(pick('','invalid')),['bad']);
 assert.deepEqual(ids(pick('','__proto__')),[]);
 assert.deepEqual(ids(pick('not found','')),[]);
 const onlyLoan=pick('','advance');
 assert.equal(total(onlyLoan),190000);
 assert.equal(onlyLoan[0].bankTotal,100000);assert.equal(onlyLoan[0].cashTotal,90000);
 assert.equal(financeDeductionTotals(flat(onlyLoan)).advance,10000);
 assert.equal(flat(pick('','invalid'))[0].canApprove,false);
 assert.equal(flat(pick('','absence'))[0].canApprove,false);
 assert.equal(JSON.stringify(review),snapshot);
});

import {financeSchedulePlans,financeNewPlanData,financeScheduleRecalculation} from '../lib/finance-deduction-schedule.mjs';
import {scheduledPayrollDeductions} from '../lib/payroll-scheduled-deductions.mjs';
import {calculatePayrollAdvances} from '../lib/payroll-advance-schedule.mjs';
const planRow=mk('finance-review','مسكن الكيان',0,1800,{employee_id:'test-employee',month:'2026-12',salary:4500,advance_deduction:2700,advance_allocations:[{advance_id:'loan-plan',amount:2700}],scheduled_deduction:0,scheduled_deduction_allocations:[]});
const loanPlan={id:'loan-plan',module:'advances',company:planRow.company,status:'paid',revision:4,data:{employee_id:'test-employee',amount:2700,paid_at:'2026-12-20',first_month:'2026-12',schedule_mode:'auto',installments:1,monthly_deduction:2700}};
const loanContext={loans:[loanPlan],sums:new Map(),payments:[]};
const noScheduled={requests:[],paid:new Map()};
test('finance can replan exact paid advance with preserved principal and repayment ledger, recalculating the current payroll and last installment',()=>{
 const before=JSON.stringify([planRow,loanPlan]),plans=financeSchedulePlans(planRow,loanContext,noScheduled,()=>true);
 assert.equal(plans.length,1);assert.equal(plans[0].balance,270000);
 const patch=financeNewPlanData(loanPlan,plans[0],50000,'finance','2026-12-23');
 assert.equal(patch.amount,2700);assert.equal(patch.monthly_deduction,500);assert.equal(patch.remaining_installments,6);assert.equal(patch.final_installment,200);
 const result=financeScheduleRecalculation(planRow,loanContext,noScheduled,plans[0],loanPlan,patch);
 assert.equal(result.advance_deduction,500);assert.equal(result.net,4000);assert.equal(result.cash_amount,4000);assert.equal(result.bank_amount,0);
 let sums=new Map();const coverage=[];for(const month of ['2026-12','2027-01','2027-02','2027-03','2027-04','2027-05','2027-06']){const due=calculatePayrollAdvances({loans:[{...loanPlan,data:patch}],sums},'test-employee',month);const n=due.reduce((a,x)=>a+x.amount,0);coverage.push(n);sums.set(loanPlan.id,(sums.get(loanPlan.id)||0)+n*100)}
 assert.deepEqual(coverage,[500,500,500,500,500,200,0]);assert.equal(JSON.stringify([planRow,loanPlan]),before);
});
test('approved scheduled deduction is revised only for balance remaining; paid amounts and other deductions are untouched',()=>{
 const req={id:'ded-plan',module:'scheduled_deductions',status:'approved',revision:7,company:planRow.company,data:{employee_id:'test-employee',amount:1000,monthly_deduction:250,installments:4,first_month:'2026-11',projects_approval_at:'2026-11-01',projects_approval_decision:'approve'}};
 const context={requests:[req],paid:new Map([[req.id,{total:25000,latest:'2026-11'}]])};
 const row={...planRow,data:{...planRow.data,advance_allocations:[],advance_deduction:0,scheduled_deduction:250,scheduled_deduction_allocations:[{deduction_id:req.id,amount:250}],deductions:50,net:4200,bank_amount:4000,cash_amount:200}};
 const [plan]=financeSchedulePlans(row,{loans:[],sums:new Map()},context,()=>true);assert.equal(plan.balance,75000);
 const patch=financeNewPlanData(req,plan,30000,'finance','2026-12-23');
 assert.equal(patch.amount,1000);assert.equal(patch.final_installment,150);assert.equal(patch.remaining_installments,3);
 const next=financeScheduleRecalculation(row,{loans:[],sums:new Map()},context,plan,req,patch);
 assert.equal(next.scheduled_deduction,300);assert.equal(next.deductions,50);assert.equal(next.net,4150);assert.equal(next.bank_amount,4000);assert.equal(next.cash_amount,150);
 assert.equal(scheduledPayrollDeductions([{...req,data:patch}],new Map([[req.id,{total:85000,latest:'2027-01'}]]),'test-employee','2027-02',4500).scheduled_deduction,150);
 assert.equal(context.paid.get(req.id).total,25000);
});
test('scope, revision, monetary caps, and unscheduled advances cannot be bypassed by finance plan options',()=>{
 assert.equal(financeSchedulePlans(planRow,loanContext,noScheduled,()=>false).length,0);
 assert.equal(financeSchedulePlans(planRow,{...loanContext,loans:[{...loanPlan,data:{...loanPlan.data,schedule_mode:'manual'}}]},noScheduled,()=>true).length,0);
 const [plan]=financeSchedulePlans(planRow,loanContext,noScheduled,()=>true);
 for(const value of [0,-1,270001,1,50000.1,270000])assert.throws(()=>financeNewPlanData(loanPlan,plan,value,'finance','now'));
 assert.throws(()=>financeNewPlanData({...loanPlan,revision:5},plan,50000,'finance','now'));
 const patch=financeNewPlanData(loanPlan,plan,50000,'finance','now');
 assert.throws(()=>financeScheduleRecalculation({...planRow,data:{...planRow.data,salary:400}},loanContext,noScheduled,plan,loanPlan,patch));
});
test('finance deduction register opens schedule and split controls; schedule saving requires explicit server preview',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/openSchedule\(i.row\)/);assert.match(ui,/editSplit\(i.row\)/);
 assert.match(ui,/action:'finance_schedule_preview'/);assert.match(ui,/action:'finance_schedule_save'/);
 assert.match(ui,/confirm_schedule:true/);assert.match(ui,/confirmed_new_net_cents:p.net_cents/);
 assert.match(ui,/معاينة الراتب بعد التعديل/);assert.match(ui,/حفظ تعديل الجدولة/);
});

test('additional special monthly deduction is replaceable, preserves other deductions, and cannot exhaust salary',async()=>{
 const {financeAdditionalDeduction}=await import('../lib/finance-deduction-schedule.mjs');
 const row={data:{salary:5000,net:4400,bank_amount:4000,cash_amount:400,deductions:100,advance_deduction:500,advance_allocations:[{advance_id:'loan',amount:500}]}};
 const first=financeAdditionalDeduction(row,440000,25000);
 assert.equal(first.net,4150);assert.equal(first.cash_amount,150);assert.equal(first.bank_amount,4000);assert.equal(first.deductions,350);assert.equal(first.salary,5000);assert.deepEqual(first.advance_allocations,row.data.advance_allocations);
 const second=financeAdditionalDeduction({data:first},415000,70000);
 assert.equal(second.net,3700);assert.equal(second.bank_amount,3700);assert.equal(second.cash_amount,0);assert.equal(second.deductions,800);
 const canceled=financeAdditionalDeduction({data:second},370000,0);
 assert.equal(canceled.net,4400);assert.equal(canceled.deductions,100);
 for(const value of [440000,-1,0])assert.throws(()=>financeAdditionalDeduction(row,440000,value));
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/reviewRegister\.map\(g=><CompanyDisclosure key=\{g\.company/);assert.match(ui,/خصم إضافي — لهذا الشهر فقط/);assert.match(ui,/confirmed_other_cents:p\.other_cents/);
});

test('approved basket exposes bank/cash execution and individual action independently of optional notice',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const parent=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/const bank=approvedBank,cash=approvedCash/);
 assert.doesNotMatch(ui,/noticeGateOpen|notifiedKeys|allNotified/);
 assert.match(ui,/receivedBank=sum\(reviewBank\)\+sum\(approvedBank\)/);
 assert.match(ui,/key==='bank'\|\|key==='cash'\)\&\&count===0/);
 assert.match(ui,/disabled=\{saving\|\|!canRecord\|\|!onRecordChannel\}[^>]*onClick=\{\(\)=>record\(\[i\]\)\}/);
 assert.doesNotMatch(parent,/!financeNoticePendingRows.length&&financeNoticeConfirmed\(row\)/);
 assert.match(parent,/execution&&group.items.some\(i=>!canRecordSalaryPayment\(i.row\)\|\|!cycleIndividualFinanceApproved\(i.row\)\|\|financeChannelProof\(i.row,mode\)\)/);
});

test('finance schedule panel always exposes the scheduled tab even with no applied plans',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/planId:first\?\.id\|\|'additional'/);
 assert.match(ui,/عرض وتعديل الخصم المجدول/);
 assert.match(ui,/الخصم المجدول الحالي/);
 assert.match(ui,/schedule\.plans\.length===0\?<p role="status"/);
 assert.match(ui,/\(additional\|\|plan\)\&\&<>/);
 const settled={...loanContext,sums:new Map([[loanPlan.id,270000]])};
 assert.equal(financeSchedulePlans({...planRow,data:{...planRow.data,advance_allocations:[]}},settled,noScheduled,()=>true).length,0);
});

 test('schedule save remains visible before preview, and saving requires matching preview plus reason',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/\{\(additional\|\|plan\)&&<><label>سبب التعديل/);
 assert.match(ui,/disabled=\{scheduleBusy\|\|!scheduleValueValid\|\|!scheduleUnchanged&&!schedule.note.trim\(\)\} onClick=\{saveSchedule\}/);
 assert.match(ui,/if\(scheduleUnchanged\)\{setSchedule\(null\);return;\}/);
 assert.match(ui,/if\(!p\)\{[\s\S]*?action:'finance_schedule_preview'[\s\S]*?window.confirm/);
 assert.match(ui,/يحفظ القسط الجديد في سجل السلف ومسير هذا الشهر معًا/);
 });
 test('finance saves the original loan and payroll atomically and refreshes register data',()=>{
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const parent=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const save=backend.slice(backend.indexOf('const audit={batch_id:source.id,month,employee_id:d.employee_id,plan_id:plan.id'),backend.indexOf('if(adjusting){',backend.indexOf('const audit={batch_id:source.id,month,employee_id:d.employee_id,plan_id:plan.id')));
 assert.match(save,/JSON.stringify\(nextPlan\).*record.id,record.revision,record.module,record.status/);
 assert.match(save,/JSON.stringify\(next\).*selected.id,selected.revision/);
 assert.match(save,/await db.batch\(statements\)/);
 assert.match(save,/result.some\(r=>Number\(r.meta\?\.changes\)!==1\)/);
 assert.match(save,/financeScheduleReadback\(\[\{previous:record,next:nextPlan\},\{previous:selected,next\}\],mutation\)/);
 assert.match(parent,/financeScheduleSaveVerified\(result.records,row,request,result\)/);
 assert.match(parent,/mergeFinanceScheduleRecords\(previous,result.records\)/);
 assert.match(parent,/else\{const latest=await refresh\(false,true\)/);
 });

test('every configured company retains a distinct legible summary color across statement types',async()=>{
 const {financeCompanyColor}=await import('../lib/finance-disbursement.mjs');
 const {companies,companyDisplayName}=await import('../lib/modules.mjs');
 const colors=companies.map(financeCompanyColor);
 assert.equal(new Set(colors).size,companies.length);
 for(const c of companies){
  const color=financeCompanyColor(c);assert.equal(color,financeCompanyColor(companyDisplayName(c)));
  const rgb=color.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  assert.ok(1.05/(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]+.05)>=4.5,'white text contrast '+c);
 }
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/financeCompanyColor\(company\|\|name\)/);
 assert.equal((ui.match(/<CompanyDisclosure key=\{[^}]+\} company=/g)||[]).length,7);
 assert.match(ui,/grid-template-columns:minmax\(170px,1fr\) minmax\(0,auto\) 20px/);
 assert.match(ui,/\[?\s*\.finance-company-metrics\{display:flex/);
 assert.match(ui,/\.finance-deduction-layout>\.finance-company-statement\{margin:0\}/);
});

test('finance execution tab clearly names its approved payout basket',()=>{const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');assert.ok(ui.includes("flowButton('execution','سلة المعتمد للصرف',approvedRows.length"));});

test('schedule verification requires the actual refreshed payroll and exact linked loan revision',async()=>{
 const {financeScheduleSaveVerified}=await import('../lib/finance-review.mjs');
 const previous={id:'pay',revision:7,module:'payroll',company:'مسكن الكيان',data:{month:'2026-12'}};
 const result={status:'finance_schedule_adjusted',preview:{net_cents:450000,bank_cents:400000,cash_cents:50000,advance_cents:50000,scheduled_cents:0,other_cents:0,remaining_installments:8,final_installment_cents:50000}};
 const request={plan_kind:'advance',plan_id:'loan',plan_revision:5,installment_cents:50000};
 const payroll={...previous,revision:8,data:{...previous.data,individual_finance_revision:8,split_confirmed:true,net:4500,bank_amount:4000,cash_amount:500,advance_deduction:500,scheduled_deduction:0}};
 const loan={id:'loan',module:'advances',revision:6,data:{monthly_deduction:500,installment_amount:500,remaining_installments:8,final_installment:500}};
 assert.equal(financeScheduleSaveVerified([payroll,loan],previous,request,result),true);
 assert.equal(financeScheduleSaveVerified([payroll],previous,request,result),false);
 assert.equal(financeScheduleSaveVerified([payroll,{...loan,revision:5}],previous,request,result),false);
 assert.equal(financeScheduleSaveVerified([{...payroll,data:{...payroll.data,net:5000}},loan],previous,request,result),false);
});
test('finance approval packets are bounded, transactionally reuse the individual approval path and never pay',()=>{
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const parent=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const branch=backend.slice(backend.indexOf("if(action==='finance_approve_selected')"),backend.indexOf("if(action==='finance_pay_channels')"));
 assert.match(branch,/db.transaction/);assert.match(branch,/execute\(\{action:'approve_employee_finance'/);assert.match(branch,/finance_selected_approved/);assert.doesNotMatch(branch,/action:'pay_employee_finance'/);
 assert.match(parent,/offset\+=12/);assert.match(parent,/action:'finance_approve_selected'/);
});
test('quiet company headers and distinct subdued deduction cards retain compact contrast',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/background:#fff;border-inline-start:3px solid #9bbca3/);
 assert.match(ui,/border-inline-start-color:color-mix\(in srgb,var\(--company-color,#234639\) 25%,#9bbca3\)/);
 for(const n of [1,2,3,4])assert.ok(ui.includes('finance-deduction-totals>div:nth-child('+n+')'));
});

test('loan review disclosure is available in the unified company payroll register and approval preview without a write action',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const detail=ui.slice(ui.indexOf('function FinanceAdvanceDetails'),ui.indexOf('export default function FinanceDisbursementWorkspace'));
 assert.match(detail,/action:'finance_schedule_options',review_only:true/);
 assert.doesNotMatch(detail,/finance_schedule_save|onApprove|onRecord/);
 for(const label of ['أصل السلفة','المسدد فعليًا','الرصيد الحالي','خصم هذا المسير','الرصيد المتوقع بعد الصرف'])assert.ok(detail.includes(label));
 assert.equal((ui.match(/<FinanceAdvanceDetails /g)||[]).length,5);
 assert.match(detail,/!result.complete/);
});
test('finance loan details do not misreport missing allocation or settle manual and deferred loans',async()=>{
 const {financeAdvanceReviewDetails}=await import('../lib/finance-deduction-schedule.mjs');
 const row={data:{employee_id:'e',month:'2026-12',advance_deduction:500,advance_allocations:[{advance_id:'manual',amount:500}]}};
 const loan=(id,extra={},company='allowed')=>({id,company,status:'paid',data:{employee_id:'e',amount:1000,paid_at:'2026-11-01',...extra}});
 const context={loans:[loan('manual',{schedule_mode:'manual'}),loan('deferred',{deferred_months:['2026-12']}),loan('private',{},'denied'),loan('unrelated',{employee_id:'other'})],sums:new Map([['manual',25000]])};
 const r=financeAdvanceReviewDetails(row,context,c=>c==='allowed');
 assert.equal(r.complete,true);assert.equal(r.details.length,2);assert.equal(r.details[0].id,'manual');assert.equal(r.details[0].projected_balance_cents,25000);
 assert.equal(r.details.find(p=>p.id==='deferred').current_cents,0);
 assert.equal(financeAdvanceReviewDetails({...row,data:{...row.data,advance_deduction:501}},context,c=>c==='allowed').complete,false);
 assert.equal(financeAdvanceReviewDetails(row,context,()=>false).complete,false);
 assert.equal(context.sums.get('manual'),25000);assert.equal(row.data.advance_deduction,500);
});

test('finance notice loads server-owned recipients in the same dialog, saves settings and confirms distinct opened contacts only',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/finance_notice_recipients/);assert.match(ui,/allNoticeOpened/);
 assert.match(ui,/noticeWorkspaceOpen&&<div className="modal-backdrop"/);
 assert.match(ui,/finance_notice_recipients_save/);assert.match(ui,/حفظ أسماء وأرقام المستلمين/);
 assert.match(ui,/مستلمو إشعار اعتماد الرواتب/);
 assert.match(ui,/recipientDirty\|\|!noticeValid\|\|!allNoticeOpened/);
 assert.doesNotMatch(ui,/automaticReady|sendAutomaticNotice|الإرسال الآلي عبر واتساب مع PDF/);
 assert.match(ui,/recipientDirty\|\|!noticeValid\|\|!recipientVersion\|\|!phone/);
 assert.match(ui,/new Set\(phones\).size===phones.length/);
 assert.match(ui,/notice.approvalKeys.every\(key=>pendingNoticeKeys.has\(key\)\)/);
});

test('unified review selections exclude blocked and stale rows and scope bulk approval to visible selected results',async()=>{
 const {financeReviewSelectionKey,updateFinanceReviewSelection,selectedFinanceReviewItems}=await import('../lib/finance-disbursement.mjs');
 const one={row:mk('one','مسكن الكيان',200,100),canApprove:true},two={row:mk('two','بيت الكيان',200,100),canApprove:true},blocked={row:mk('blocked','مسكن الكيان',200,100),canApprove:false};
 const keys=updateFinanceReviewSelection([], [one,two,blocked],true);assert.deepEqual(keys,[financeReviewSelectionKey(one.row),financeReviewSelectionKey(two.row)]);assert.deepEqual(selectedFinanceReviewItems([one,blocked],keys),[one]);assert.deepEqual(updateFinanceReviewSelection(keys,[one,blocked],false),[financeReviewSelectionKey(two.row)]);assert.deepEqual(selectedFinanceReviewItems([{...one,row:{...one.row,revision:3}},two],keys),[two]);
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');const register=ui.slice(ui.indexOf('key="review-statements"'),ui.indexOf('{reviewDraft&&'));assert.match(register,/<FinanceEmployeeCheckbox/);assert.doesNotMatch(register,/مراجعة واعتماد المحدد من النتائج|مراجعة واعتماد جميع النتائج الجاهزة|تحديد جميع النتائج الجاهزة/);assert.match(register,/render=\{\(visibleItems,filterActive\)=>\{const groupReady=/);assert.match(register,/openReview\(groupReady.map\(i=>i.row\)\)/);assert.match(register,/setGroupSelection\(groupReady,!groupAll\)/);assert.match(register,/openReview\(groupSelected.map\(i=>i.row\)\)/);assert.match(register,/disabled=\{saving\|\|Boolean\(edit\|\|schedule\)\|\|!i.canApprove\}/);assert.match(ui,/finance-employee-choice>input\[type=checkbox\]/);
});
test('individual preview opens the employee company automatically, includes exact deduction categories, and loads read-only scheduled records within the modal',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8'),modal=ui.slice(ui.lastIndexOf('{reviewDraft&&'),ui.lastIndexOf('{scheduleDialog}'));assert.match(modal,/initiallyExpanded=\{reviewDraft.single\|\|previewGroups.size===1\}/);assert.match(modal,/deductionFields.slice\(0,4\)/);assert.match(modal,/includeScheduled autoOpen=\{reviewDraft.single\}/);assert.match(ui,/include_scheduled:true/);assert.match(ui,/سجل الخصومات المجدولة/);assert.match(ui,/لم تتطابق تفاصيل الجدولة/);
});

test('received company statements have one compact searchable disclosure and no global approval toolbar',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const start=ui.indexOf("{mode==='review'&&"),end=ui.indexOf("{mode==='execution'&&");
 const review=ui.slice(start,end),execution=ui.slice(end,ui.indexOf("{mode==='bank'&&",end));
 const summary=review.slice(0,review.indexOf('<StatementsDisclosure'));
 const list=review.slice(review.indexOf('key="review-statements"'),review.indexOf('{reviewDraft&&'));
 assert.doesNotMatch(summary,/<button|finance-action-bar|إجراءات سلة المراجعة/);
 assert.doesNotMatch(review,/تحديد جميع الرواتب الجاهزة|openReview\(pendingRows|openReview\(selectedRows/);
 assert.match(review,/<h3 className="finance-review-heading">كشوفات الشركات<\/h3>/);
 assert.equal((review.match(/<StatementsDisclosure /g)||[]).length,1);
 assert.doesNotMatch(review,/key="deductions-review"/);
 assert.match(list,/title="مسيرات الرواتب والسلف والخصومات" count=\{review.length\}/);
 assert.match(list,/<CompanyDisclosure/);
 assert.match(list,/groupSelected=selectedFinanceReviewItems\(visibleItems,selectedKeys\)/);
 assert.match(list,/setGroupSelection\(groupReady,!groupAll\)/);
 assert.match(list,/openReview\(groupSelected.map\(i=>i.row\)\)/);
 assert.match(list,/openReview\(groupReady.map\(i=>i.row\)\)/);
 assert.match(list,/aria-pressed=\{groupAll\}/);
 assert.doesNotMatch(execution,/onClick=\{openNoticeWorkspace\}|finance-notice-workspace/);
 assert.match(ui.slice(ui.indexOf('className="finance-notice-toolbar"'),start),/إشعار الرواتب ومستلموه/);
 assert.match(ui.slice(0,start),/className="modal finance-notice-workspace"/);
 assert.match(ui,/aria-pressed=\{mode===key\}/);
 assert.match(ui,/\.finance-flow-step \.finance-flow-button\[aria-pressed="true"\]\{[^}]*background:#e8d6ac;color:#493920/);
 assert.match(ui,/\.finance-statement-list\[open\]>.finance-statements-heading/);
 assert.match(ui,/\.finance-company-statement\[open\]>.finance-company-heading/);
});

test('finance company review buttons use the same gold approval style and an active selection keeps the state color',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/finance-approval-action:not\(:disabled\)\{background:#80632e;border-color:#80632e;color:#fff/);
 assert.match(ui,/className="primary finance-approval-action" aria-pressed=\{groupAll\}/);
 assert.match(ui,/className="primary finance-approval-action" disabled=\{groupBusy\|\|!groupSelected.length\} onClick=\{\(\)=>openReview\(groupSelected.map/);
 assert.match(ui,/className="primary finance-approval-action" disabled=\{groupBusy\|\|!groupReady.length\} onClick=\{\(\)=>openReview\(groupReady.map/);
 assert.doesNotMatch(ui,/finance-bulk-primary/);
 assert.match(ui,/finance-approval-action\[aria-pressed="true"\]:not\(:disabled\)\{background:#d4e4d6/);
});

test('unified review search and deduction filters appear only inside each expanded company, with independent state and stable identity',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const register=ui.slice(ui.indexOf('key="review-statements"'),ui.indexOf('{reviewDraft&&'));
 const disclosure=register.indexOf('<CompanyDisclosure');assert.ok(disclosure>=0);
 const summary=register.slice(0,disclosure),company=register.slice(disclosure);
 const component=ui.slice(ui.indexOf('function CompanyDisclosure'),ui.indexOf('const CompactStatementStyles'));
 assert.doesNotMatch(summary,/finance-selection-controls|openReview\(|finance-deduction-filters|type="search"|<select/);
 assert.match(component,/\{expanded&&<div className="finance-company-contents">\{reviewGroup\?<\s*>/);
 assert.match(component,/\[companyQuery,setCompanyQuery\]=useState\(''\),\[companyKind,setCompanyKind\]=useState\(''\)/);
 assert.match(component,/إجمالي خصومات النتائج داخل الشركة/);
 assert.match(component,/value=\{companyQuery\}/);
 assert.match(component,/value=\{companyKind\}/);
 assert.match(component,/value="advance"/);
 assert.match(component,/value="none"/);
 assert.match(component,/مسح الفلاتر/);
 assert.match(register,/reviewRegister.map\(g=><CompanyDisclosure key=\{g.company\}/);
 assert.match(company,/count=\{g.items.length\} total=\{g.total\}/);
 assert.doesNotMatch(company.slice(0,company.indexOf('render=')),/initiallyExpanded=/);
 assert.match(company,/reviewGroup=\{g\} reviewSelection=\{selectedKeys\} render=\{\(visibleItems,filterActive\)=>/);
 assert.match(company,/printButtons\(g,reviewBank,reviewCash,false,filterActive\)/);
 for(const label of ['تحديد موظفي الشركة','مراجعة واعتماد المحدد بالشركة','مراجعة واعتماد الشركة'])assert.ok(company.includes(label));
});
test('company-local payroll filters combine employee identity and deduction kind without changing other companies or their totals',()=>{
 const loan=mk('loan-local','مسكن الكيان',1000,900,{advance_deduction:100});
 const no=mk('none-local','مسكن الكيان',1000,500);
 const other=mk('other-local','رياح الاعمار',400,100,{scheduled_deduction:50});
 const review=filterFinanceReviewGroups(financeWorkflowGroups([loan,no,other],{...opts,identity:r=>r.id==='loan-local'?{name:'مُحَمَّد مأمون',number:'40267'}:{name:r.id,number:r.id}}).review.review);
 const first=review.find(g=>g.items.some(i=>i.row.id==='loan-local')),second=review.find(g=>g.items.some(i=>i.row.id==='other-local')),snapshot=JSON.stringify(review);
 const matches=filterFinanceCompanyReview(first,'محمد مامون ٤٠٢٦٧','advance');
 assert.deepEqual(matches.items.map(i=>i.row.id),['loan-local']);
 assert.equal(matches.total,190000);assert.equal(matches.bankTotal,100000);assert.equal(matches.cashTotal,90000);
 assert.equal(financeDeductionTotals(matches.items).advance,10000);
 for(const [query,kind] of [['مسكن الكيان',''],['other-local',''],['محمد مامون','none']]){
  const empty=filterFinanceCompanyReview(first,query,kind);assert.deepEqual(empty.items,[]);assert.equal(empty.total,0);assert.equal(empty.bankTotal,0);assert.equal(empty.cashTotal,0);
 }
 assert.deepEqual(filterFinanceCompanyReview(second,'','scheduled').items.map(i=>i.row.id),['other-local']);
 assert.equal(JSON.stringify(review),snapshot);
});

test('finance primary tabs use light surfaces and distinct selected and company states',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/\.finance-flow-step \.finance-flow-button\[aria-pressed="true"\]\{[^}]*background:#e8d6ac;color:#493920/);
 assert.match(ui,/\.finance-flow-step \.finance-flow-button\{[^}]*min-height:46px/);
 assert.match(ui,/\.finance-statements-heading\{[^}]*background:#f5f7f6[^}]*min-height:30px/);
 assert.match(ui,/\.finance-statement-list\[open\]>.finance-statements-heading\{background:#f5f7f6/);
 assert.match(ui,/\.finance-company-statement>\.finance-company-heading\{[^}]*min-height:30px[^}]*background:#fff/);
 assert.match(ui,/\.finance-company-statement\[open\]>.finance-company-heading\{background:#edf3ee/);
 assert.match(ui,/table\.finance-responsive td\{[^}]*padding:3px 5px!important/);
 // Contrast ratios for the shared closed/open states and active primary tab.
 const lum=hex=>hex.match(/\w\w/g).map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
 for(const [fg,bg] of [['263b32','f5f7f6'],['29483b','ffffff'],['263b32','edf3ee'],['ffffff','80632e'],['263b32','ffffff'],['40564a','e9eeeb']]){
  const a=lum(fg),b=lum(bg);assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5);
 }
});

test('one notification toolbar button opens a combined recipients and WhatsApp preview dialog even with no pending payroll',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const toolbarStart=ui.indexOf('className="finance-notice-toolbar"'),modalStart=ui.indexOf('{noticeWorkspaceOpen&&'),review=ui.indexOf("{mode==='review'&&"),execution=ui.indexOf("{mode==='execution'&&");
 const toolbar=ui.slice(toolbarStart,modalStart),modal=ui.slice(modalStart,review);
 assert.match(toolbar,/onClick=\{openNoticeWorkspace\}>إشعار الرواتب ومستلموه/);
 assert.match(toolbar,/disabled=\{saving\|\|recipientSaving\|\|Boolean\(edit\|\|schedule\|\|reviewDraft\)\}/);
 assert.equal((toolbar.match(/<button /g)||[]).length,1);
 assert.doesNotMatch(toolbar,/البيانات المالية للموظفين|إعدادات مستلمي إشعار الرواتب/);
 assert.ok(modalStart>toolbarStart&&modalStart<review&&review<execution);
 assert.equal((modal.match(/className="modal-backdrop"/g)||[]).length,1);
 assert.match(modal,/معاينة إشعار واتساب/);assert.match(modal,/مستلمو إشعار اعتماد الرواتب/);
 assert.match(modal,/لا توجد رواتب معتمدة بانتظار تأكيد الإشعار/);
 assert.match(ui,/const noticeWorkspaceOpen=recipientSettingsOpen\|\|Boolean\(notice\)/);
 assert.match(ui,/if\(!notice&&needsNotice.length\)onRegenerateNotice\(needsNotice\)/);
 assert.match(ui,/const needsNotice=noticeRows.filter\(row=>!financeNoticeConfirmed\(row\)\)/);
 assert.doesNotMatch(ui.slice(execution),/className="finance-whatsapp-action"|finance-notice-workspace/);
 assert.match(ui,/disabled=\{saving\|\|!canRecord\|\|!onRecordChannel\}[^>]*onClick=\{\(\)=>record\(\[i\]\)\}/);
});
test('unsaved or invalid recipient edits cannot be used for notification sending',async()=>{
 const {noticeRecipientDraftMatches}=await import('../lib/finance-handoff-notice.mjs');
 const saved=[{role:'executive',name:'المدير التنفيذي',phone:'966500000001'},{role:'projects_director',name:'مدير المشاريع',phone:'966500000002'}];
 const draft=saved.map(c=>({...c,phone:'+'+c.phone}));
 assert.equal(noticeRecipientDraftMatches(saved,draft),true);
 assert.equal(noticeRecipientDraftMatches(saved,[{...draft[0],phone:'0500000001'},draft[1]]),true);
 assert.equal(noticeRecipientDraftMatches(saved,[{...draft[0],name:'اسم آخر'},draft[1]]),false);
 assert.equal(noticeRecipientDraftMatches(saved,[{...draft[0],phone:'+966500000003'},draft[1]]),false);
 assert.equal(noticeRecipientDraftMatches(saved,[{...draft[0],phone:'bad'},draft[1]]),false);
 assert.equal(noticeRecipientDraftMatches(saved,[draft[0],draft[0]]),false);
 assert.equal(noticeRecipientDraftMatches(saved,[]),false);
 assert.equal(noticeRecipientDraftMatches(null,draft),false);
});

test('finance flow separates the five navigation stages and the unpaid follow-up, with unavailable channels gated',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const nav=ui.slice(ui.indexOf('<nav className="payroll-workspace-tabs finance-phase-tabs"'),ui.indexOf('</nav>',ui.indexOf('<nav className="payroll-workspace-tabs finance-phase-tabs"')));
 for(const key of ['review','execution','bank','cash','paid'])assert.ok(nav.includes("flowButton('"+key+"',"));
 assert.match(ui,/setMode\('unpaid'\)/);assert.doesNotMatch(nav,/setMode\('unpaid'\)/);
 assert.match(ui,/\.finance-flow-step \.finance-flow-button\[aria-pressed="true"\]\{[^}]*background:#e8d6ac;color:#493920/);
 assert.match(ui,/aria-pressed=\{mode===key\}/);
 assert.match(ui,/\.finance-phase-tabs button:disabled\{background:#f1f3f2!important[^}]*cursor:not-allowed/);
 assert.match(ui,/\(key==='bank'\|\|key==='cash'\)&&count===0/);
 assert.match(ui,/\.finance-company-statement>\.finance-company-heading\{[^}]*background:#fff/);
});

test('company employee search matches Arabic names, diacritics and Arabic or Latin employee numbers without changing the original group',async()=>{
 const {filterFinanceEmployeeItems}=await import('../lib/finance-disbursement.mjs');
 const items=[{name:'مُحَمَّد أحمد',number:'40005'},{name:'محمد يوسف',number:'40123'},{name:'أمجد فؤاد',number:'30001'}];
 assert.equal(filterFinanceEmployeeItems(items,''),items);
 assert.deepEqual(filterFinanceEmployeeItems(items,'محمد احمد ٤٠٠٠٥'),[items[0]]);
 assert.deepEqual(filterFinanceEmployeeItems(items,'۴۰۱۲۳'),[items[1]]);
 assert.deepEqual(filterFinanceEmployeeItems(items,'امجد'),[items[2]]);
 assert.deepEqual(filterFinanceEmployeeItems(items,'غير موجود'),[]);
 assert.deepEqual(filterFinanceEmployeeItems([{employee:items[0]},{employee:items[1]}],'40005',i=>i.employee),[{employee:items[0]}]);
 assert.equal(items.length,3);
});
test('neutral table headers and per-company search are shared across ordinary statements, and approvals are limited to visible matches',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/table\.finance-responsive thead th\{background:#f5f7f6!important;color:#263b32!important/);
 assert.match(ui,/visibleItems=useMemo\(\(\)=>reviewGroup\?[^\n]*expanded&&searchItems\?filterFinanceEmployeeItems/);
 assert.match(ui,/placeholder=\{searchItems\.some\(item=>Object\.hasOwn\(item,'identityNumber'\)\)\?'اسم الموظف أو الرقم الوظيفي أو الإقامة':'اسم الموظف أو الرقم الوظيفي'\}/);
 assert.match(ui,/لا يوجد موظف مطابق للبحث في هذه الشركة/);
 assert.equal((ui.match(/searchItems=\{/g)||[]).length,5); // includes the new paid company register; review uses reviewGroup
 assert.equal((ui.match(/groupReady=visibleItems.filter\(i=>i.canApprove\)/g)||[]).length,1);
 assert.equal((ui.match(/groupSelected=selectedFinanceReviewItems\(visibleItems,selectedKeys\)/g)||[]).length,1);
 assert.match(ui,/مراجعة واعتماد نتائج البحث/);
 const modal=ui.slice(ui.indexOf('{reviewDraft&&'),ui.indexOf('{scheduleDialog}',ui.indexOf('{reviewDraft&&')));
 assert.doesNotMatch(modal,/searchItems=/);
 assert.match(modal,/<tbody>\{items.map\(row=>/);
});

test('scheduled deductions retain an independent read-only disclosure in the unified salary table',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const detail=ui.slice(ui.indexOf('function FinanceAdvanceDetails'),ui.indexOf('export default function FinanceDisbursementWorkspace'));
 const review=ui.slice(ui.indexOf('key="review-statements"'),ui.indexOf('{reviewDraft&&'));
 assert.match(detail,/wantScheduled=includeScheduled\|\|scheduledOnly/);
 assert.match(detail,/review_only:true,\.\.\.\(wantScheduled\?\{include_scheduled:true\}/);
 assert.match(detail,/scheduledOnly\?'الخصومات المجدولة'/);
 assert.match(detail,/result&&!scheduledOnly&&/);
 assert.match(detail,/سجل الخصومات المجدولة/);
 assert.match(detail,/لا توجد خصومات مجدولة معتمدة برصيد متبقٍ/);
 assert.match(review,/<th>خصومات مجدولة \(ر.س\)<\/th>/);
 assert.match(review,/data-label="خصومات مجدولة \(ر.س\)"><FinanceAdvanceDetails[^>]*scheduledOnly showAmount/);
 assert.doesNotMatch(detail,/finance_schedule_save|onApprove|onRecord/);
});


test('finance loan totals include settled loans, current advance is not counted as repaid, and transfer is scoped',async()=>{
 const {financeAdvanceReviewDetails}=await import('../lib/finance-deduction-schedule.mjs');
 const row={data:{employee_id:'e',month:'2026-12',advance_deduction:1000,advance_allocations:[{advance_id:'live',amount:1000}]}};
 const loan=(id,amount,owner='e')=>({id,company:'A',status:'paid',data:{employee_id:owner,amount,paid_at:'2026-11-01'}});
 const current=loan('live',31093),settled=loan('settled',2000),foreign=loan('different',5000,'other');
 const context={loans:[current,settled,foreign],sums:new Map([['live',400000],['settled',200000]])};
 const review=financeAdvanceReviewDetails(row,context,()=>true);
 assert.equal(review.complete,true);assert.equal(review.details.length,1);
 assert.deepEqual(review.totals,{original_cents:3309300,repaid_cents:600000,balance_cents:2709300,open_count:1,total_count:2,current_cents:100000});
 assert.equal(review.details[0].projected_balance_cents,2609300);
 const moved={...current,data:{...current.data,payroll_deduction_employee_id:'e2',payroll_deduction_company:'B',advance_balance_transfer:{reference:'X',from_company:'A',from_employee_id:'e',to_company:'B',to_employee_id:'e2',effective_month:'2026-12'}}};
 const target={data:{...row.data,employee_id:'e2'}};
 const targetReview=financeAdvanceReviewDetails(target,{loans:[moved],sums:context.sums},()=>true);
 assert.equal(targetReview.totals.balance_cents,2709300);
 assert.equal(financeAdvanceReviewDetails({...row,data:{...row.data,advance_deduction:0,advance_allocations:[]}},{loans:[moved],sums:context.sums},()=>true).totals.total_count,0);
});
test('committed finance patches preserve unrelated fields and reject stale or out-of-scope rows',async()=>{
 const {mergeFinanceScheduleRecords}=await import('../lib/finance-review.mjs');
 const current={id:'p',module:'payroll',company:'A',revision:5,data:{net:5000,employee_name:'Original',notes:'keep'}};
 const other={id:'q',module:'payroll',company:'A',revision:9,data:{net:7000}};
 const patch={id:'p',module:'payroll',company:'A',revision:6,data:{net:4900}};
 const merged=mergeFinanceScheduleRecords([current,other],[patch,{id:'outside',module:'payroll',company:'A',revision:1,data:{net:1}}]);
 assert.equal(merged.length,2);assert.equal(merged[0].data.net,4900);assert.equal(merged[0].data.notes,'keep');assert.equal(merged[1],other);
 assert.equal(mergeFinanceScheduleRecords(merged,[patch])[0],merged[0]);
 assert.equal(mergeFinanceScheduleRecords([current],[{...patch,company:'B'}])[0],current);
});
test('finance options and preview use scoped read-only paths and the modal displays totals in both modes',()=>{
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const options=backend.slice(backend.indexOf("if(action==='finance_schedule_options'){"),backend.indexOf("if(['pay_employee_finance','approve_employee_finance','finance_adjust_split','finance_schedule_options'"));
 assert.match(options,/db.readTransaction/);assert.match(options,/financeEmployeeLoanContext\(d.employee_id,selected.id\)/);assert.match(options,/plans,advance_review/);assert.doesNotMatch(options,/await paidLoanContext\(/);
 assert.match(backend,/action==='finance_schedule_preview'\?db.readTransaction:db.transaction/);
 assert.match(backend,/action==='finance_schedule_save'\?' FOR UPDATE':''/);
 const editor=ui.slice(ui.indexOf('const scheduleDialog='),ui.indexOf('if(deductionOnly)'));
 assert.match(editor,/<FinanceLoanTotals review=\{schedule.advanceReview\} loading=\{schedule.loading\}/);
 assert.ok(editor.indexOf('<FinanceLoanTotals')<editor.indexOf('!additional&&<section'));
});

 test('deduction access allows only named finance and general manager without expanding payment workspace',async()=>{const {financeDeductionAccess,financeWorkspaceAccess}=await import('../lib/finance-disbursement.mjs');const {requestApprovalOwners}=await import('../lib/modules.mjs');const gm={role:'admin',email:requestApprovalOwners.projects_director.email,is_active:true},finance={role:'finance',email:requestApprovalOwners.finance.email,is_active:true};assert.equal(financeDeductionAccess(gm,()=>true),true);assert.equal(financeDeductionAccess(finance,()=>true),true);assert.equal(financeWorkspaceAccess(gm,()=>true),false);assert.equal(financeDeductionAccess({...gm,email:'unrelated@example.invalid'},()=>true),false);assert.equal(financeDeductionAccess({...finance,is_active:false},()=>true),false);assert.equal(financeDeductionAccess(finance,()=>false),false);});

test('inline finance review uses exact payroll gross, additions and each deduction without double counting',async()=>{
 const {financeReviewAmounts}=await import('../lib/employee-finance-detail.mjs');
 const row={data:{salary:5000,basic:4000,housing:750,transport:250,bonus:100,extra_allowance:25,overtime:75,advance_deduction:500,unscheduled_advance_deduction:100,scheduled_deduction:50,absence_deduction:80.25,deductions:170,finance_additional_deduction:120,net:4399.75,bank_amount:3000,cash_amount:1399.75}};
 const original=JSON.stringify(row),m=financeReviewAmounts(row);
 assert.equal(m.gross,500000);assert.equal(m.add,20000);assert.equal(m.earned,520000);
 assert.equal(m.additional,12000);assert.equal(m.otherOnly,5000);assert.equal(m.deduct,80025);
 assert.equal(m.deduct,m.deductions.advance_deduction+m.deductions.scheduled_deduction+m.deductions.absence_deduction+m.additional+m.otherOnly);
 assert.equal(m.netMatches,true);assert.equal(m.splitMatches,true);
 assert.equal(financeReviewAmounts({data:{deductions:10,finance_additional_deduction:20}}).otherOnly,null);
 assert.equal(financeReviewAmounts({data:{salary:'bad',deductions:12}}).gross,null);
 assert.equal(financeReviewAmounts({data:{deductions:12}}).otherOnly,1200);
 assert.equal(JSON.stringify(row),original);
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const review=ui.slice(ui.indexOf('key="review-statements"'),ui.indexOf('{reviewDraft&&'));
 for(const label of ['إجمالي الراتب (ر.س)','خصم الغياب والإيقاف','الخصم الإضافي','خصومات أخرى (دون الإضافي)','إجمالي الخصومات','الصافي (ر.س)'])assert.ok(review.includes(label),label);
 assert.match(review,/<FinanceGrossAmounts row=\{i.row\}/);
 assert.match(review,/loanMoney\(m.additional\)/);assert.match(review,/loanMoney\(m.deduct\)/);
 assert.match(ui,/<FinanceGrossAmounts row=\{row\}/);
});

test('approved payment authorization vouchers require exact approval without notice, and paid vouchers require actual recorded reference',()=>{
 const row={...b,module:'payroll',data:{...b.data,month:'2026-12',split_confirmed:true,individual_finance_revision:2,finance_notice_confirmed_revision:2,finance_notice_confirmed_at:'2026-12-23',finance_notice_confirmed_by:'finance',finance_notice_approval_at:b.data.individual_finance_approved_at}};
 const item={row,name:'موظف <اختبار>',number:'30008'},opts={noticeGateOpen:true,date:'2026-12-24',officialName:'شركة اختبار'};
 const unnotified={...row,data:{...row.data,finance_notice_confirmed_at:null,finance_notice_confirmed_revision:null}};
 assert.equal(financeVoucherEligible(unnotified),true);
 assert.match(financePaymentVoucherHtml([{...item,row:unnotified}],'2026-12',opts),/معتمد للصرف/);
 assert.equal(financeVoucherEligible(row,opts),true);
 const html=financePaymentVoucherHtml([item],'2026-12',opts);
 assert.match(html,/سند صرف راتب – معتمد للصرف/);
 assert.match(html,/لم يتم إثبات الدفع/);assert.match(html,/4,000\.00/);assert.match(html,/1,000\.00/);assert.match(html,/5,000\.00/);assert.match(html,/موظف &lt;اختبار&gt;/);
 assert.doesNotMatch(html,/تم توثيق الصرف الفعلي/);
 assert.equal(financePaymentVoucherHtml([item,item],'2026-12',opts),'');
 assert.equal(financePaymentVoucherHtml([item],'2026-11',opts),'');
 for(const bad of [{...row,revision:3},{...row,data:{...row.data,individual_finance_approved_at:null}},{...row,data:{...row.data,net:1}},{...row,data:{...row.data,excluded:true}}])assert.equal(financePaymentVoucherHtml([{...item,row:bad}],'2026-12',opts),'');
 const paid={...row,status:'paid',data:{...row.data,paid_at:'2026-12-24',payment_reference:'BANK-123'}};
 assert.equal(financeVoucherEligible(paid,opts),false);
 assert.equal(financePaymentVoucherHtml([item],'2026-12',{...opts,paid:true}),'');
 const paidHtml=financePaymentVoucherHtml([{...item,row:paid}],'2026-12',{...opts,paid:true,noticeGateOpen:false});
 assert.match(paidHtml,/سند صرف راتب موثق/);assert.match(paidHtml,/BANK-123/);assert.match(paidHtml,/تم توثيق الصرف الفعلي/);
 assert.equal(financeVoucherEligible({...paid,data:{...paid.data,payment_reference:''}},{paid:true}),false);
});
test('approved execution enables pay and voucher buttons based only on current eligible approval; printing is read-only',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8'),parent=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/const executionReady=row=>eligible\(row\)&&financeVoucherEligible\(row\)/);
 assert.match(ui,/disabled=\{saving\|\|!canRecord\|\|!onRecordChannel\} onClick=\{\(\)=>record\(\[i\]\)\}/);
 assert.match(ui,/onClick=\{\(\)=>onPrint\(\{\.\.\.group,items:\[i\]\},'cash',true\)\}>طباعة سند نقدي/);
 assert.match(ui,/!groups.every\(g=>g.items.every\(i=>executionReady\(i.row\)\)\)/);
 const print=parent.slice(parent.indexOf('function printFinancePaymentVoucher('),parent.indexOf('async function adjustFinanceSplit('));
 assert.match(print,/!financeWorkspaceAllowed\(\)\|\|!canPrintPayroll\(\)/);
 assert.doesNotMatch(print,/financeNoticePendingRows|financeNoticeConfirmed/);
 assert.match(print,/x.id===r.id&&x.revision===r.revision/);
 assert.match(print,/!canRecordSalaryPayment\(r\)\|\|!cycleIndividualFinanceApproved\(r\)/);
 assert.match(print,/financePaymentVoucherHtml/);
 assert.doesNotMatch(print,/cyclePost\(|post\(|recordSalaryPayment\(/);
 assert.match(parent,/onVoucher=\{printFinancePaymentVoucher\}/);
});

import {companyLogoPath,companyOfficialName,companyPrintIdentity} from '../lib/company-brand.mjs';
import {financePayerGroups,combineFinancePrintHtml} from '../lib/finance-disbursement.mjs';
test('company-branded cash receipt list and bank list preserve only the respective approved amounts',()=>{
 const logoA='11111111-1111-1111-1111-111111111111',logoB='22222222-2222-2222-2222-222222222222';
 const profiles=[{module:'company_profiles',company:'مسكن الكيان',data:{logo_file_id:logoA,name:'مسكن الرسمية'}},{module:'company_profiles',company:'رياح الاعمار',data:{logo_file_id:logoB,name:'رياح الرسمية'}}];
 const approvedCash=mk('cash-only','رياح الاعمار',0,2750,{individual_finance_approved_at:'now',individual_finance_approved_revision:2});
 const approvedBank=mk('bank-only','مسكن الكيان',1800,0,{individual_finance_approved_at:'now',individual_finance_approved_revision:2});
 const w=financeWorkflowGroups([b,approvedCash,approvedBank,a,d],opts);
 assert.deepEqual(ids(w.execution.cash),['approved-mixed','cash-only']);
 assert.deepEqual(ids(w.execution.bank),['approved-mixed','bank-only']);
 assert.equal(total(w.execution.cash),375000);
 assert.equal(total(w.execution.bank),580000);
 const render=mode=>combineFinancePrintHtml(financePayerGroups({items:w.execution[mode].flatMap(g=>g.items)}).map(g=>financeDisbursementPrintHtml(g,mode,'2026-12',{execution:true,officialName:companyOfficialName(g.company,profiles),logoUrl:companyLogoPath(g.company,profiles)})));
 const cash=render('cash'),bank=render('bank');
 assert.match(cash,/كشف الصرف النقدي وتسليم الرواتب/);assert.match(cash,/توقيع المستلم بعد الدفع/);assert.match(cash,/تاريخ الاستلام/);
 assert.doesNotMatch(cash,/رقم الآيبان|bank-only|review-mixed/);assert.match(cash,/cash-only/);assert.match(cash,/1,000/);
 assert.match(bank,/رقم الآيبان/);assert.match(bank,/تحتاج استكمال|استكمال بيانات الحساب/);assert.doesNotMatch(bank,/cash-only|توقيع المستلم بعد الدفع/);
 assert.ok(cash.includes(logoA)&&cash.includes(logoB));assert.ok(bank.includes(logoA)&&!bank.includes(logoB));
 assert.equal(companyLogoPath('شركة بلا شعار',profiles),'');
 assert.equal(companyLogoPath('رياح الاعمار',[{...profiles[1],data:{...profiles[1].data,_archived:true}}]),'');
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const parent=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/طباعة سند نقدي/);assert.match(ui,/onPrint\(mode==='bank'\?bank:cash,mode,true\)/);
 assert.match(parent,/logoUrl:window\.location\.origin\+\(path\|\|brandPath\)/);assert.match(parent,/groups\.map|\[\.\.\.groups\]\.map\(\(\[company,items\]\)=>renderCompany/);
});

test('salary vouchers carry only their paying company identity and print-ready logo markup',()=>{
 const profiles=[{module:'company_profiles',company:'مسكن الكيان',data:{name:'مسكن الرسمية',english_name:'MASKAN',commercial_registration:'1234567890',vat_registration:'300111111111113',logo_file_id:'11111111-1111-1111-1111-111111111111'}},{module:'company_profiles',company:'رياح الاعمار',data:{name:'رياح الرسمية',commercial_registration:'9876543210',logo_file_id:'22222222-2222-2222-2222-222222222222'}}];
 const row={...mk('voucher-brand','مسكن الكيان',4000,1000,{month:'2026-12',split_confirmed:true,individual_finance_revision:2,individual_finance_approved_at:'now',individual_finance_approved_revision:2}),module:'payroll'};
 const identity=companyPrintIdentity(row.company,profiles);
 const html=financePaymentVoucherHtml([{row,name:'موظف',number:'10'}],'2026-12',{...identity,logoUrl:'/api/files?brand=logo&document=voucher-brand',fallbackLogoUrl:identity.logoPath});
 assert.ok(html);assert.match(html,/voucher-letterhead/);assert.match(html,/مسكن الرسمية/);assert.match(html,/MASKAN/);assert.match(html,/1234567890/);assert.match(html,/300111111111113/);
 assert.match(html,/data-print-brand="logo"/);assert.match(html,/data-fallback="\/api\/files\?id=11111111/);assert.match(html,/button disabled/);assert.doesNotMatch(html,/رياح الرسمية|9876543210|22222222/);
 assert.equal(companyPrintIdentity('شركة أخرى',profiles).logoPath,'');
 const parent=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const code=parent.slice(parent.indexOf('function printFinancePaymentVoucher('),parent.indexOf('async function adjustFinanceSplit('));
 assert.match(code,/brand=logo&document=/);
 assert.match(code,/prepareBrandedPrintWindow\(w,\{logoCache:printLogoCache,fit:current\.length===1\?\{suppressBrowserHeaders:true\}:null,recordSelector:'\.voucher'/);
 const shared=readFileSync(new URL('../lib/single-page-print.mjs',import.meta.url),'utf8').split('export function prepareBrandedPrintWindow(')[1];
 assert.ok(shared.indexOf('await prepareRecordPrintImages')<shared.indexOf('installSinglePagePrint'));
 assert.match(shared,/buttons\.forEach\(b=>\{b\.onclick=\(\)=>target\.print\(\);b\.disabled=false/);
});

test('voucher brand preparation fetches once per company and decodes every copy before printing',async()=>{
 const {prepareRecordPrintImages}=await import('../lib/single-page-print.mjs');
 const previousFetch=globalThis.fetch,previousReader=globalThis.FileReader,calls=[];
 const img=(source,fallback='')=>({src:source,dataset:{printBrand:'logo',fallback},getAttribute:()=>source,style:{removeProperty(){}},complete:false,naturalWidth:0,async decode(){this.complete=true;this.naturalWidth=80;}});
 const images=[img('/brand/a'),img('/brand/a'),img('/brand/b','/same-company-fallback')];
 try{
  globalThis.fetch=async url=>{calls.push(url);return url==='/brand/b'?new Response(null,{status:204}):new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'image/png'}});};
  globalThis.FileReader=class {readAsDataURL(){this.result='data:image/png;base64,AQID';this.onload();}};
  await prepareRecordPrintImages({querySelectorAll:()=>images},new AbortController().signal);
  assert.deepEqual(calls.sort(),['/brand/a','/brand/b','/same-company-fallback'].sort());
  assert.ok(images.every(i=>i.complete&&i.src.startsWith('data:image/png')));
 }finally{globalThis.fetch=previousFetch;globalThis.FileReader=previousReader;}
});

test('immutable company logos are fetched or reused once per workspace cache, and document proofs are not cached',async()=>{
 const {createPrintLogoCache,prepareRecordPrintImages}=await import('../lib/single-page-print.mjs');
 const originalFetch=globalThis.fetch,originalReader=globalThis.FileReader,calls=[];
 const origin='https://example.test',source=origin+'/api/files?id=11111111-1111-1111-1111-111111111111&logo=1';
 const cache=createPrintLogoCache({origin});
 try{
  globalThis.fetch=async url=>{calls.push(url);return new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'image/png'}});};
  globalThis.FileReader=class {readAsDataURL(){this.result='data:image/png;base64,AQID';this.onload();}};
  await Promise.all([cache.get(source),cache.get(source)]);
  const img=()=>({src:'',dataset:{printBrand:'logo',brandSource:source},style:{removeProperty(){}},complete:false,naturalWidth:0,async decode(){this.complete=true;this.naturalWidth=80;}});
  const a=img(),b=img();
  await prepareRecordPrintImages({querySelectorAll:()=>[a]},new AbortController().signal,{logoCache:cache});
  await prepareRecordPrintImages({querySelectorAll:()=>[b]},new AbortController().signal,{logoCache:cache});
  assert.deepEqual(calls,[source]);assert.ok(a.complete&&b.complete);
  assert.equal(cache.get(origin+'/api/files?brand=logo&document=employee'),undefined);
  assert.equal(cache.get('https://other.example/api/files?id=11111111-1111-1111-1111-111111111111&logo=1'),undefined);
  cache.clear();await cache.get(source);assert.equal(calls.length,2);
 }finally{cache.clear();globalThis.fetch=originalFetch;globalThis.FileReader=originalReader;}
});
test('native and button printing stay gated until a company logo has decoded, even when cached',async()=>{
 const {prepareBrandedPrintWindow}=await import('../lib/single-page-print.mjs');
 let release,decoded=false,printed=0;
 const img={src:'',dataset:{printBrand:'logo',brandSource:'/logo'},style:{removeProperty(){}},complete:false,naturalWidth:0,decode:()=>new Promise(resolve=>{release=()=>{decoded=true;resolve();};})};
 const button={textContent:'طباعة',disabled:false},status={parentElement:null,hidden:false,classList:{add(){},remove(){}},textContent:''};
 const body={querySelectorAll:()=>[img],prepend(){}};
 status.parentElement=body;
 const document={body,querySelectorAll:selector=>selector==='button'?[button]:[status],createElement:()=>({textContent:''}),head:{append(){}},documentElement:{dataset:{}}};
 const target={document,addEventListener(){},closed:false,print(){assert.equal(decoded,true);printed++;}};
 const done=prepareBrandedPrintWindow(target,{logoCache:{get:()=>Promise.resolve('data:image/png;base64,AQID')}});
 assert.equal(button.disabled,true);assert.equal(document.documentElement.dataset.brandPrintReady,'false');
 for(let i=0;!release&&i<10;i++)await Promise.resolve();
 assert.ok(release);assert.equal(button.disabled,true);release();await done;
 assert.equal(button.disabled,false);assert.equal(document.documentElement.dataset.brandPrintReady,'true');assert.equal(status.hidden,true);
 button.onclick();assert.equal(printed,1);
});
test('monthly salary, payroll register, receipts and finance statements use the same logo gate before printing',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const [first,next] of [['printSalaryStatement','salaryPrintAction'],['printPayrollRows','cycleReceipt'],['printFinanceDisbursement','printFinancePaymentVoucher'],['cycleReceipt','linkedEmployeeFor']]){
  const part=ui.slice(ui.indexOf('function '+first+'('),ui.indexOf('function '+next+'('));
  assert.match(part,/prepareBrandedPrintWindow\(w,\{logoCache:printLogoCache/);
  assert.match(part,/brand=logo&document=/);
 }
 assert.match(ui,/createPrintLogoCache\(\{origin:/);
 assert.match(ui,/module!=='payroll'\|\|!user\|\|!canPrintPayroll\(\)/);
});

test('print-only logo bounds retain colored and white artwork but remove excessive blank padding',async()=>{
 const {logoContentBounds}=await import('../lib/single-page-print.mjs');
 const w=100,h=60;
 const white=new Uint8ClampedArray(w*h*4).fill(255);
 assert.equal(logoContentBounds(white,w,h),null);
 for(let y=22;y<38;y++)for(let x=40;x<60;x++)white.set([130,90,25,255],(y*w+x)*4);
 const b=logoContentBounds(white,w,h);
 assert.ok(b&&b.x<=40&&b.y<=22&&b.x+b.width>=60&&b.y+b.height>=38&&b.width<55);
 const transparent=new Uint8ClampedArray(w*h*4);
 for(let y=22;y<38;y++)for(let x=40;x<60;x++)transparent.set([255,255,255,255],(y*w+x)*4);
 assert.deepEqual(logoContentBounds(transparent,w,h),b);
 const full=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<full.length;i+=4)full.set([130,90,25,255],i);
 assert.equal(logoContentBounds(full,w,h),null);
});
test('RTL print letterheads explicitly position the company logo on the physical left',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const finance=readFileSync(new URL('../lib/finance-disbursement.mjs',import.meta.url),'utf8');
 const style=readFileSync(new URL('../app/adaptive-print.css',import.meta.url),'utf8');
 assert.match(ui,/header :is\(img,canvas\)\[data-print-brand="logo"\]\{grid-column:3;grid-row:1/);
 assert.match(finance,/header :is\(img,canvas\)\[data-print-brand="logo"\]\{order:2;margin-inline-start:auto/);
 assert.match(style,/order:2!important;margin-inline-start:auto!important/);
});

test('approved bank and cash statements exclude the other single-channel employees',()=>{
 const onlyBank=mk('only-bank','مسكن الكيان',4000,0,{individual_finance_approved_at:'2026-12-23',individual_finance_approved_revision:2});
 const onlyCash=mk('only-cash','مسكن الكيان',0,2000,{individual_finance_approved_at:'2026-12-23',individual_finance_approved_revision:2});
 const w=financeWorkflowGroups([onlyBank,onlyCash,b],opts);
 assert.deepEqual(ids(w.execution.bank),['approved-mixed','only-bank']);
 assert.deepEqual(ids(w.execution.cash),['approved-mixed','only-cash']);
 assert.equal(total(w.execution.bank),800000);assert.equal(total(w.execution.cash),300000);
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const execution=ui.slice(ui.indexOf("{mode==='execution'&&"),ui.indexOf("{['bank','cash'].includes(mode)"));
 assert.match(execution,/كشوف التحويل البنكي المعتمدة/);assert.match(execution,/كشوف تسليم الكاش المعتمدة/);
 assert.doesNotMatch(execution,/execution.map\(g=>/);
 assert.match(ui,/deductionChannel==='bank'/);
});

test('the paid register uses separate company disclosures and confirmed-only channel documents',()=>{
 const ui=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const paid=ui.slice(ui.indexOf("{mode==='paid'&&<section"));
 assert.match(paid,/renderChannelArchive\(companyHistory,null,true\)/);
 assert.match(ui,/financeCompanyChannelArchive\(bankHistory,cashHistory\)/);
 assert.match(ui,/\['bank','cash'\]\.map\(method=>/);
 assert.match(ui,/renderChannelPrint\(channel,method\)/);
 assert.match(ui,/renderChannelTable\(channel,method,items\)/);
 assert.doesNotMatch(paid,/renderChannelArchive\((bankHistory|cashHistory),/);
 assert.match(paid,/completedPaid\.map\(group=><CompanyDisclosure/);
 assert.match(paid,/searchItems=\{group.items\}/);
 assert.match(ui,/onPrint\(group,method,true,\{confirmed:true\}\)/);
 assert.match(ui,/onPrint\(\{\.\.\.group,items:\[i\],total:i.amount\},method,true,\{confirmed:true,receipt:true\}\)/);
 assert.match(ui,/financePendingChannelAmount\(i.row,'cash'\)/);
 assert.match(paid,/i.full&&canPrint&&onReceipt/);
 assert.doesNotMatch(paid,/onRecordChannel|record\(\[/);
});
