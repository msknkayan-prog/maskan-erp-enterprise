import test from 'node:test';
import assert from 'node:assert/strict';
import {leaveDuesAdministrativeApproval,leaveDuesFinanceActionState,leaveDuesPaymentReference,leaveDuesReceipt} from '../lib/leave-dues-payment.mjs';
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
