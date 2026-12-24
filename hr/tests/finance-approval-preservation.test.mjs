import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {employeePayrollSyncAllowed,individualFinanceReserved} from '../lib/manager-payroll-handoff.mjs';
import {financeWorkflowGroups} from '../lib/finance-disbursement.mjs';
import {financeNoticeConfirmed} from '../lib/finance-review.mjs';
const sent={id:'sent',module:'payroll',company:'مسكن الكيان',revision:7,status:'draft',data:{month:'2026-12',individual_finance_sent_at:'2026-12-22',individual_finance_revision:7,split_confirmed:true,net:5000,bank_amount:4000,cash_amount:1000}};
const accepted={...sent,id:'approved',data:{...sent.data,individual_finance_approved_at:'2026-12-24',individual_finance_approved_by:'finance',individual_finance_approved_revision:7}};
const notified={...accepted,id:'notified',data:{...accepted.data,finance_notice_confirmed_at:'2026-12-24T13:00:00Z',finance_notice_confirmed_by:'finance',finance_notice_approval_at:accepted.data.individual_finance_approved_at,finance_notice_confirmed_revision:7}};
test('employee administrative corrections preserve exact Finance handoff, approval and notification snapshots',()=>{
 for(const row of [sent,accepted,notified]){
  const before=JSON.stringify(row);
  assert.equal(employeePayrollSyncAllowed(row,false),false);
  assert.equal(JSON.stringify(row),before);
  assert.equal(individualFinanceReserved(row),true);
 }
 assert.equal(financeNoticeConfirmed(notified),true);
 const opts={identity:r=>({name:r.id,number:r.id}),employeeFor:()=>null,eligible:()=>true,approved:r=>Boolean(r.data.individual_finance_approved_at)&&r.data.individual_finance_approved_revision===r.revision};
 const w=financeWorkflowGroups([sent,accepted,notified],opts);
 assert.deepEqual(w.review.review.flatMap(g=>g.items.map(i=>i.row.id)),['sent']);
 assert.deepEqual(w.execution.review.flatMap(g=>g.items.map(i=>i.row.id)),['approved','notified']);
});
test('salary or cash/bank master changes require explicit financial return; returned or unsent line can synchronize',()=>{
 for(const row of [sent,accepted,notified])assert.throws(()=>employeePayrollSyncAllowed(row,true),/أعده صراحةً للمراجعة المالية/);
 const returned={...accepted,data:{...accepted.data,individual_finance_sent_at:null,individual_finance_approved_at:null}};
 assert.equal(employeePayrollSyncAllowed(returned,true),true);
 assert.equal(employeePayrollSyncAllowed(returned,false),true);
});
test('backend guards reserved items before identity, project, salary, review markers and audited payroll mutations',()=>{
 const code=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const block=code.slice(code.indexOf('const linkedPayrollUpdates:any[]=[]'),code.indexOf("if(mod==='projects'&&!old){",code.indexOf('const linkedPayrollUpdates:any[]=[]')));
 const guard=block.indexOf('if(!employeePayrollSyncAllowed({data:d},salaryFieldsChanged))continue;');
 assert.ok(guard>=0);
 assert.ok(guard<block.indexOf('const identityPatch='));
 assert.ok(guard<block.indexOf('linkedPayrollUpdates.push('));
 assert.match(block,/if\(batch.status==='paid'\)continue;/);
});
