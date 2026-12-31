import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {accountSignatureEligible,recordApprovalSlots,auditProvesSignatureDecision,accountSignatureVersionAt} from '../lib/account-signatures.mjs';
const before='2026-12-31T09:00:00.000Z',at='2026-12-31T10:00:00.000Z',after='2026-12-31T11:00:00.000Z',actor='manager@example.test';
test('manager accounts can register personal signature; ordinary employee or inactive account cannot',()=>{
 for(const role of ['admin','project_manager','projects_director','hr','finance','administrative_manager'])assert.equal(accountSignatureEligible({role}),true);
 assert.equal(accountSignatureEligible({role:'employee'}),false);assert.equal(accountSignatureEligible({role:'admin',is_active:false}),false);
});
test('approved stages are signed only by real acting account, not a later or pending stage',()=>{
 const row={id:'l1',module:'leave',status:'projects_director',data:{approval_tracking:{project_manager:{actor,at,name:'مدير'},projects_director:{actor:'gm@example.test',at}}}};
 const slots=recordApprovalSlots(row);assert.equal(slots[0].signer.actor,actor);assert.equal(slots[1].signer,null);
 assert.equal(recordApprovalSlots({...row,status:'draft'})[0].signer,null);
 assert.equal(recordApprovalSlots({...row,data:{...row.data,_deleted:true}}).length,0);
 assert.equal(auditProvesSignatureDecision({record_id:'l1',actor,at,action:'transition'},slots[0].signer,row.id),true);
 assert.equal(auditProvesSignatureDecision({record_id:'l1',actor:'other@example.test',at,action:'transition'},slots[0].signer,row.id),false);
 assert.equal(auditProvesSignatureDecision({record_id:'l1',actor,at,action:'update'},slots[0].signer,row.id),false);
});
test('historical signature version remains immutable; later upload and revocation cannot sign prior approval',()=>{
 const events=[{id:'1',actor,at:before,action:'account_signature_set'},{id:'2',actor,at:after,action:'account_signature_clear'}];
 assert.equal(accountSignatureVersionAt(events,actor,at).id,'1');
 assert.equal(accountSignatureVersionAt(events,actor,'2027-01-01T00:00:00.000Z'),null);
 assert.equal(accountSignatureVersionAt([{...events[0],at:after}],actor,at),null);
});
test('dues prepare, finance approval and payment signatures remain distinct',()=>{
 const row={module:'leave_dues',status:'finance_approved',data:{dues_approval:{prepared_by:'gm@example.test',prepared_at:before,finance_by:actor,finance_at:at},paid_by:actor,paid_at:after}};
 const slots=recordApprovalSlots(row);assert.equal(slots[0].signer.actor,'gm@example.test');assert.equal(slots[1].signer.actor,actor);assert.equal(slots[2].signer,null);
 assert.equal(recordApprovalSlots({...row,status:'paid'})[2].signer.actor,actor);
});
test('server checks print access, verified audit and strictly prior version; upload always takes actual identity',()=>{
 const files=readFileSync(new URL('../backend/files.ts',import.meta.url),'utf8');
 assert.ok(files.includes("!permission(u,document.module,'print')"));
 assert.ok(files.includes("auditProvesSignatureDecision(event,signer,document.id)"));
 assert.ok(files.includes("AND at<? ORDER BY at DESC"));
 assert.ok(files.includes("const actor=String(u.email||'').toLowerCase()"));
 assert.ok(files.includes("target!==self&&u.role!=='admin'"));
});
