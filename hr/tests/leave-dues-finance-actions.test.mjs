import test from 'node:test';
import assert from 'node:assert/strict';
import {leaveDuesAdministrativeApproval,leaveDuesFinanceActionState,leaveDuesPaymentReference,leaveDuesReceipt,gmLeaveSettlementHiddenIds,annualWageReviewNeedsGm,forwardedLeaveSettlementYears,splitLeaveDuesFinanceRows} from '../lib/leave-dues-payment.mjs';
const finance='finance@example.test',director='director@example.test',at='2026-12-08T10:07:34.665Z';
const parent={id:'leave-1',module:'leave',company:'A',status:'approved',data:{approval_tracking:{projects_director:{actor:director,at}}}};
const row={id:'dues-1',module:'leave_dues',company:'A',status:'finance',data:{leave_id:parent.id,days:21,net:6000,awaiting_leave_approval:false}};
const args={row,parent,eligibilityPaid:21,canApprove:true,canPay:true,canPrint:true,financeEmail:finance,inheritedApproval:leaveDuesAdministrativeApproval(parent,director)};
test('the submitted 21-day 6000-riyal statement exposes finance review, not premature payment or print',()=>{
 assert.deepEqual(leaveDuesFinanceActionState(args),{review:true,pay:false,print:false,reason:''});
 for(const status of ['draft','projects_director'])assert.equal(leaveDuesFinanceActionState({...args,row:{...row,status}}).review,false);
});
test('finance approval enables payout only with genuine finance signature; paid record enables print exclusively',()=>{
 const approved={...row,status:'finance_approved',data:{...row.data,dues_approval:{finance_at:at,finance_by:finance}}};
 assert.deepEqual(leaveDuesFinanceActionState({...args,row:approved}),{review:false,pay:true,print:true,reason:''});
 assert.equal(leaveDuesFinanceActionState({...args,row:{...approved,data:{...approved.data,dues_approval:{finance_at:at,finance_by:'other@example.test'}}}}).pay,false);
 const paid={...approved,status:'paid',data:{...approved.data,paid_at:at,payment_reference:'BANK123'}};
 assert.deepEqual(leaveDuesFinanceActionState({...args,row:paid,priorPayment:true}),{review:false,pay:false,print:true,reason:''});
 assert.equal(leaveDuesFinanceActionState({...args,row:paid,canPrint:false}).print,false);
});
test('no actions for invalid linkage, stale amount, duplicate, prior payout, or unauthorized user',()=>{
 for(const override of [{parent:{...parent,status:'hr'}},{parent:{...parent,company:'B'}},{eligibilityPaid:20},{eligibilityPaid:null},{relatedCount:2},{priorPayment:true},{canApprove:false},{row:{...row,data:{...row.data,net:null}}},{row:{...row,data:{...row.data,payment_reference:'OLD'}}}]){
  const result=leaveDuesFinanceActionState({...args,...override});assert.equal(result.review,false);assert.equal(result.pay,false);assert.equal(result.print,false);
 }
});

test('optional manual references use a stable internal reference, not a bank number',()=>{
 assert.deepEqual(leaveDuesPaymentReference(row,''),{reference:'LDP-dues-1',reference_kind:'internal'});
 assert.deepEqual(leaveDuesPaymentReference(row,' BANK123 '),{reference:'BANK123',reference_kind:'external'});
 assert.throws(()=>leaveDuesPaymentReference(row,'a'.repeat(201)));
 const ref=leaveDuesPaymentReference(row,'');
 const receipt=leaveDuesReceipt({row:{...row,status:'finance_approved'},details:row.data,leave:{},employee:{id:'e',data:{}},...ref,method:'bank',actor:finance,now:at});
 assert.equal(receipt.reference_kind,'internal'); assert.equal(receipt.reference,'LDP-dues-1');
});

test('GM handoff hides the forwarded settlement and its original leave, not Finance rows or other employee leaves',()=>{
 const history={...parent,status:'historical_consumed'};
 const another={...history,id:'leave-2'};
 const due={...row,data:{...row.data,source:'balance_settlement',employee_id:'employee-1',settlement_year:'2026-12-31'}};
 for(const status of ['finance','approved','finance_approved','paid']){
  const statement={...due,status,data:{...due.data,...(status==='paid'?{paid_at:at,payment_reference:'REF'}:{})}};
  const records=[history,another,statement];
  assert.deepEqual([...gmLeaveSettlementHiddenIds(records)].sort(),[history.id,due.id].sort());
  assert.equal(Object.values(splitLeaveDuesFinanceRows(records)).flat().includes(statement),true);
  assert.deepEqual([...forwardedLeaveSettlementYears(records,'employee-1')],['2026-12-31']);
 }
});
test('returned corrections are visible to GM; forwarded sibling stays hidden without hiding a legitimate outstanding draft',()=>{
 const history={...parent,status:'historical_consumed'};
 const due={...row,data:{...row.data,source:'balance_settlement',employee_id:'employee-1',settlement_year:'2026-12-31'}};
 const returned={...due,status:'draft',data:{...due.data,dues_approval:{finance_return_reason:'تصحيح'}}};
 assert.deepEqual([...gmLeaveSettlementHiddenIds([history,returned])],[]);
 assert.deepEqual([...forwardedLeaveSettlementYears([returned],'employee-1')],[]);
 const draft={...returned,id:'draft-other-year',data:{...returned.data,settlement_year:'2025-12-31'}};
 assert.deepEqual([...gmLeaveSettlementHiddenIds([history,due,draft])],[due.id]);
 assert.deepEqual([...gmLeaveSettlementHiddenIds([history,{...due,data:{...due.data,_deleted:true}}])],[]);
 assert.deepEqual([...gmLeaveSettlementHiddenIds([history,row])],[]);
});
test('annual wage handoff disappears from GM work until Finance returns it or final year closure is needed',()=>{
 for(const state of ['required','returned','reconciled'])assert.equal(annualWageReviewNeedsGm({state}),true);
 for(const state of ['finance','closed']){
  assert.equal(annualWageReviewNeedsGm({state}),false);
  assert.deepEqual([...gmLeaveSettlementHiddenIds([{...parent,annual_wage_reconciliation:{state}}])],[parent.id]);
 }
});

import {leaveDuesRegisterReceiptKind,leaveDuesRegisterIdentity} from '../lib/leave-dues-payment.mjs';
test('read-only approved register distinguishes an approved preview from a paid receipt',()=>{
 const approved={...row,status:'finance_approved',data:{...row.data,dues_approval:{finance_at:at,finance_by:finance}}};
 assert.equal(leaveDuesRegisterReceiptKind(approved,finance),'approved');
 assert.equal(leaveDuesRegisterReceiptKind(approved,'other@example.test'),'');
 assert.equal(leaveDuesRegisterReceiptKind(row,finance),'');
 assert.equal(leaveDuesRegisterReceiptKind({...row,status:'approved'},finance),'');
 assert.equal(leaveDuesRegisterReceiptKind({...approved,status:'paid'},finance),'');
 assert.equal(leaveDuesRegisterReceiptKind({...approved,status:'paid',data:{...approved.data,paid_at:at,payment_reference:'REF'}},finance),'paid');
});
test('employee name and number remain visible with recorded snapshot even if the related request is not accessible',()=>{
 const saved={...row,data:{...row.data,employee_snapshot:{name:'موظف',code:'105',job:'مهندس'}}};
 assert.deepEqual(leaveDuesRegisterIdentity(saved),{name:'موظف',number:'105',job:'مهندس',leaveNo:'—'});
 const employee={data:{name:'الاسم الحالي',code:'106',job:'مشرف'}};
 const paid={...saved,data:{...saved.data,payment_receipt:{employee_name:'الاسم وقت الصرف',employee_number:'105'}}};
 assert.deepEqual(leaveDuesRegisterIdentity(paid,employee),{name:'الاسم وقت الصرف',number:'105',job:'مشرف',leaveNo:'—'});
});

import {readFileSync as readLayoutSource} from 'node:fs';
test('unified leave register keeps seven readable columns, distinct financial fields, row actions, and employee grouping',()=>{
 const ui=readLayoutSource(new URL('../app/unified-leave-dues.tsx',import.meta.url),'utf8');
 const css=readLayoutSource(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.equal((ui.match(/<th scope="col">/g)||[]).length,7);
 assert.equal((ui.match(/<col className="ud-col-/g)||[]).length,7);
 assert.match(ui,/colSpan=\{7\} scope="rowgroup"/);
 assert.match(ui,/fmt\(e\.balance\)/);assert.match(ui,/fmt\(e\.days\)/);
 assert.match(ui,/fmt\(e\.ticketValue\)/);assert.match(ui,/fmt\(e\.net\)/);
 assert.match(ui,/unifiedEntitlementPeriod\(e\)/);assert.match(ui,/e\.annualState/);assert.match(ui,/e\.duesState/);assert.match(ui,/e\.reason/);
 assert.match(ui,/e\.actions/);assert.match(ui,/batchControls\?\.\(g\)/);assert.match(ui,/onExport\(unifiedDuesExport\(groups\)\)/);assert.match(ui,/onPrint\(unifiedDuesExport\(groups\)\)/);
 assert.match(css,/unified-dues-table thead th\{position:sticky!important/);
 assert.match(css,/unified-dues-row\.ud-alt>td\{background:#f7f7f4!important/);
 assert.match(css,/unified-dues-row\.ud-year-start>td\{border-top:2px solid/);
});
