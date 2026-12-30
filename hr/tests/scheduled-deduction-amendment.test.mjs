import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canAmendApprovedDeduction,deductionAmendmentDetails,amendedDeductionData,deductionAmendmentPayrollChanges} from '../lib/scheduled-deduction-amendment.mjs';
import {scheduledPayrollDeductions} from '../lib/payroll-scheduled-deductions.mjs';
import {requestApprovalOwners} from '../lib/modules.mjs';

const record={id:'ded-1',module:'scheduled_deductions',company:'مسكن الكيان',status:'approved',revision:4,data:{employee_id:'e1',date:'2026-10-22',deduction_type:'unclassified',notes:'مستند الخصم',amount:320,installments:1,monthly_deduction:320,final_installment:320,first_month:'2026-12',projects_approval_decision:'approve',projects_approval_at:'2026-11-19',finance_approval_at:'2026-11-20',finance_approval_by:'finance'}};
const actor='gm@example.invalid',now='2026-12-30T09:00:00Z';
const raw={amount:300,remaining_installments:1,first_month:'2026-12',deduction_type:'financial_adjustment',notes:'سبب الخصم بعد المراجعة'};
const make=({patch={},settled={},row=record}={})=>amendedDeductionData(row,{...raw,...patch},settled,actor,now,'تصحيح موثق');
const payroll=(patch={},rowPatch={})=>({id:'p1',status:'draft',batch_status:'draft',revision:3,data:{employee_id:'e1',month:'2026-12',net:680,bank_amount:500,cash_amount:180,scheduled_deduction:320,scheduled_deduction_allocations:[{deduction_id:record.id,amount:320}],...patch},...rowPatch});
const snap=(paid=new Map())=>({requests:[record],paid});

test('only active general administrator and designated financial manager may amend an approved, visible deduction with edit and approve rights',()=>{
 const yes=()=>true;
 assert.equal(canAmendApprovedDeduction({role:'admin'},record,yes),true);
 const finance={role:'finance',email:requestApprovalOwners.finance.email,is_active:true};
 assert.equal(canAmendApprovedDeduction(finance,record,yes),true);
 assert.equal(canAmendApprovedDeduction(finance,record,(_u,m,a)=>m!=='payroll'||a!=='pay'),false);
 assert.equal(canAmendApprovedDeduction(finance,record,(_u,m,a)=>m!=='scheduled_deductions'||a!=='edit'),false);
 for(const role of ['hr','finance','projects_director','project_manager'])assert.equal(canAmendApprovedDeduction({role},record,yes),false);
 assert.equal(canAmendApprovedDeduction({role:'admin',is_active:false},record,yes),false);
 assert.equal(canAmendApprovedDeduction({role:'admin'},record,(_u,_m,a)=>a!=='approve'),false);
 assert.equal(canAmendApprovedDeduction({role:'admin'},{...record,status:'draft'},yes),false);
 assert.equal(canAmendApprovedDeduction({role:'admin'},{...record,data:{...record.data,_archived:true}},yes),false);
});
test('approved deduction amount changes without rewriting employee or original administrative approval; finance reviews again',()=>{
 const {next,material}=make({patch:{employee_id:'e2',finance_approval_by:'spoof',company:'Different'}});
 assert.equal(material,true);assert.equal(next.employee_id,'e1');assert.equal(next.amount,300);assert.equal(next.monthly_deduction,300);
 assert.equal(next.projects_approval_at,record.data.projects_approval_at);assert.equal(next.finance_approval_at,null);assert.equal(next.finance_approval_by,null);
 assert.equal(next._last_approved_deduction_amendment.by,actor);assert.equal(next._last_approved_deduction_amendment.reason,'تصحيح موثق');
});
test('metadata-only correction preserves financial approval and original installment amount',()=>{
 const {next,material}=make({patch:{amount:320}});
 assert.equal(material,false);assert.equal(next.finance_approval_at,record.data.finance_approval_at);assert.equal(next.monthly_deduction,320);
});
test('paid history preserves the already deducted amount and exact remaining installments',()=>{
 const settled={total:10000,latest:'2026-12',count:1};
 const {next}=make({patch:{amount:200,remaining_installments:3,first_month:'2027-01'},settled});
 assert.equal(next.installments,4);assert.equal(next.monthly_deduction,33.33);assert.equal(next.final_installment,33.34);
 const request={...record,data:next};const applied=[];
 let paid=settled;
 for(const month of ['2027-01','2027-02','2027-03','2027-04']){
  const r=scheduledPayrollDeductions([request],new Map([[record.id,paid]]),'e1',month,1000);
  applied.push(r.scheduled_deduction);paid={total:paid.total+Math.round(r.scheduled_deduction*100),latest:month};
 }
 assert.deepEqual(applied,[33.33,33.33,33.34,0]);
 assert.throws(()=>make({patch:{amount:90},settled}),/المبلغ المخصوم/);
 const closed=make({patch:{amount:100,remaining_installments:0},settled}).next;
 assert.equal(closed.monthly_deduction,0);
});
test('open payroll is recalculated, keeps payout balanced and resets review flags; unrelated paid or unaffected rows are ignored',()=>{
 const next=make().next;
 const paid=payroll({paid_at:now},{id:'paid',status:'paid',batch_status:'paid'});
 const result=deductionAmendmentPayrollChanges(record,next,snap(),[payroll(),paid,payroll({employee_id:'other'},{id:'other'})]);
 assert.equal(result.length,1);const d=result[0].data;
 assert.equal(d.scheduled_deduction,300);assert.equal(d.net,700);assert.equal(d.bank_amount,500);assert.equal(d.cash_amount,200);
 assert.equal(d.split_confirmed,false);assert.equal(d.needs_review,true);assert.deepEqual(paid.data.scheduled_deduction_allocations,[{deduction_id:record.id,amount:320}]);
 const larger=make({patch:{amount:700}}).next;
 const debit=deductionAmendmentPayrollChanges(record,larger,snap(),[payroll()])[0].data;
 assert.equal(debit.net,300);assert.equal(debit.bank_amount,300);assert.equal(debit.cash_amount,0);
});
test('locked affected payroll is rejected; unchanged approved rows and paid history are not altered',()=>{
 const next=make().next;
 for(const row of [payroll({},{batch_status:'finance_review'}),payroll({individual_finance_sent_at:now}),payroll({manager_projects_sent_at:now}),payroll({projects_basket_approved_at:now}),payroll({finance_payment_channels:{bank:{reference:'ref'}}})])
  assert.throws(()=>deductionAmendmentPayrollChanges(record,next,snap(),[row]),/أعد الراتب غير المصروف/);
 const stable=payroll({scheduled_deduction:300,net:700,scheduled_deduction_allocations:[{deduction_id:record.id,amount:300}]},{batch_status:'finance_review'});
 assert.equal(deductionAmendmentPayrollChanges(record,next,snap(),[stable]).length,0);
 assert.throws(()=>deductionAmendmentPayrollChanges(record,next,snap(),[payroll({paid_at:now},{status:'paid'})]),/دون مسير مدفوع مطابق/);
 assert.throws(()=>deductionAmendmentPayrollChanges(record,next,snap(),[payroll({scheduled_deduction:310})]),/مزامنة/);
});
test('server actions run in a transaction with revision and state protection; register has a dedicated admin-only amendment form',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8'),ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const start=erp.indexOf("if(['scheduled_deduction_amendment_details','amend_approved_scheduled_deduction'].includes(body.action))"),end=erp.indexOf("if(body.action==='transition'&&mod==='scheduled_deductions')",start);
 const section=erp.slice(start,end);
 assert.ok(start>=0&&end>start);assert.match(section,/canAmendApprovedDeduction\(u,parse\(old\),permission\)/);assert.match(section,/db.transaction\(async\(\)=>/);
 assert.match(section,/status='approved' AND revision=\? FOR UPDATE/);assert.match(section,/deductionAmendmentPayrollChanges/);assert.match(section,/approved_scheduled_deduction_amended/);assert.match(section,/result.some\(r=>Number\(r.meta\?\.changes\)!==1\)/);
 assert.match(ui,/canAmendApprovedDeduction\(user,row,permission\).*تعديل الخصم المعتمد/);
 assert.match(ui,/action:'amend_approved_scheduled_deduction'/);assert.match(ui,/حفظ تعديل الخصم/);
 assert.match(erp,/scheduled_deduction_finance_approval/);
});

test('approved and submitted unpaid salary is recalculated in Finance and requires new approval',()=>{
 const financeRow=payroll({salary:1000,advance_deduction:0,advance_allocations:[],deductions:0,absence_deduction:0,overtime:0,bonus:0,extra_allowance:0,split_confirmed:true,needs_review:false,individual_finance_sent_at:now,individual_finance_sent_by:actor,individual_finance_revision:3,individual_finance_approved_at:now,individual_finance_approved_by:'finance',individual_finance_approved_revision:3,finance_notice_confirmed_at:now,finance_notice_confirmed_revision:3});
 const before=structuredClone(financeRow),ctx={now,reason:'تصحيح خصم معتمد'};
 const [change]=deductionAmendmentPayrollChanges(record,make().next,snap(),[financeRow],ctx);
 assert.equal(change.financeRefresh,true);
 assert.equal(change.data.scheduled_deduction,300);assert.equal(change.data.net,700);assert.equal(change.data.bank_amount,500);assert.equal(change.data.cash_amount,200);
 assert.equal(change.data.individual_finance_revision,4);assert.equal(change.data.individual_finance_approved_at,null);assert.equal(change.data.finance_notice_confirmed_at,null);assert.equal(change.data.individual_finance_sent_at,now);assert.equal(change.data.split_confirmed,true);assert.equal(change.data.finance_deduction_review_reason,ctx.reason);
 assert.deepEqual(financeRow,before);
 const partial={...financeRow,data:{...financeRow.data,finance_payment_channels:{bank:{reference:'proof'}}}};
 assert.throws(()=>deductionAmendmentPayrollChanges(record,make().next,snap(),[partial],ctx),/أعد الراتب غير المصروف/);
 const paid={...financeRow,status:'paid',batch_status:'paid',data:{...financeRow.data,paid_at:now}};
 assert.deepEqual(deductionAmendmentPayrollChanges(record,make().next,snap(),[paid],ctx),[]);
});
