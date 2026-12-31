import test from 'node:test';
import assert from 'node:assert/strict';
import {leaveDuesAdministrativeApproval,leaveDuesFinanceActionState,leaveDuesPaymentReference,leaveDuesReceipt,leaveDuesBlocked,leaveDuesPreparationQueue} from '../lib/leave-dues-payment.mjs';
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

test('explicit no entitlement blocks preparation, review and payout for all roles; changing status restores normal actions',()=>{
 const annual={...parent,data:{...parent.data,leave_type:'annual',days:21,leave_payment:'paid',ticket:'yes',leave_dues_status:'none'},leave_dues_eligibility:{paid:21}};
 const draft={...row,status:'draft'};
 for(const p of [annual,{...annual,data:{...annual.data,ticket:'no'}}]){
  assert.equal(leaveDuesBlocked(p),true);
  assert.deepEqual(leaveDuesPreparationQueue([p]),[]);
  assert.deepEqual(leaveDuesPreparationQueue([p,draft]),[]);
  for(const status of ['finance','finance_approved']){
   const blocked=leaveDuesFinanceActionState({...args,parent:p,row:{...row,status,data:{...row.data,dues_approval:{finance_at:at,finance_by:finance}}}});
   assert.equal(blocked.review,false);assert.equal(blocked.pay,false);assert.equal(blocked.print,false);
  }
 }
 const corrected={...annual,data:{...annual.data,leave_dues_status:'eligible'}};
 assert.equal(leaveDuesBlocked(corrected),false);
 assert.equal(leaveDuesPreparationQueue([corrected]).length,1);
 assert.equal(leaveDuesFinanceActionState({...args,parent:corrected}).review,true);
 const historical={...row,status:'paid',data:{...row.data,paid_at:at,payment_reference:'REF'}};
 assert.equal(leaveDuesFinanceActionState({...args,parent:annual,row:historical}).print,true);
});
test('zero or unpaid leave without a ticket is blocked; ticket entitlement and unknown balance remain reviewable',()=>{
 const p={...parent,data:{leave_type:'annual',leave_payment:'unpaid',ticket:'no',days:5},leave_dues_eligibility:{paid:0}};
 assert.equal(leaveDuesBlocked(p),true);
 assert.equal(leaveDuesBlocked({...p,data:{...p.data,ticket:'yes'}}),false);
 assert.equal(leaveDuesBlocked({...p,data:{...p.data,leave_payment:'paid'},leave_dues_eligibility:{paid:null}}),false);
});
