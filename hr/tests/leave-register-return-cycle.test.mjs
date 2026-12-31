import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {webcrypto} from 'node:crypto';
import {canFinanceReturnLeaveDues,leaveDuesPreparationQueue,splitLeaveDuesFinanceRows,isFinanceReturnedLeaveDues,isEditableLeaveDues,returnedLeaveDuesForParent,gmLeaveSettlementHiddenIds,availableLeaveSettlementYears} from '../lib/leave-dues-payment.mjs';

const src=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
const start=src.indexOf("if(body.action==='leave_dues_workflow'){");
const end=src.indexOf("if(body.action==='return_rejected_leave_to_manager'){",start);
const handler=new Function('ctx',`with(ctx){return (${stripTypeScriptTypes('async()=>{'+src.slice(start,end)+'}')})()}`);
const finance={role:'finance',email:'finance@example.test'},director={role:'admin',email:'director@example.test'};
const parent={id:'sample-leave',module:'leave',status:'approved',company:'A',data:{employee_id:'sample-employee'},leave_dues_eligibility:{payable_wage_days:3}};
const initial={id:'sample-dues',module:'leave_dues',status:'finance_approved',revision:7,company:'A',data:{leave_id:parent.id,employee_id:'sample-employee',document_no:'LDU-TEST-01',days:3,net:300,dues_approval:{finance_at:'2026-12-31',finance_by:finance.email}}};

function fixture(){
 let row=structuredClone(initial),ledger=[],events=[],duplicate=false;
 const db={
  prepare(sql){return {bind(...args){return {sql,args,first:async()=>sql.includes("module='leave'")?{...parent,data:JSON.stringify(parent.data)}:sql.includes("module='employees'")?{data:JSON.stringify({leave_payment_ledger:ledger})}:null,all:async()=>({results:sql.includes("module='leave_dues'")?[{id:row.id,data:JSON.stringify(row.data)},...(duplicate?[{id:'duplicate',data:JSON.stringify(row.data)}]:[])]:[]})}}}},
  transaction:async fn=>fn(),
  batch:async commands=>commands.map(({sql,args})=>{
   if(sql.startsWith('UPDATE records SET status=')){
    if(args[4]!==row.id||args[5]!==row.revision||args[6]!==row.status)return {meta:{changes:0}};
    row={...row,status:args[0],data:JSON.parse(args[1]),revision:row.revision+1};return {meta:{changes:1}};
   }
   if(sql.startsWith('INSERT INTO audit')){events.push(args[3]);return {meta:{changes:1}}}
   throw Error('unexpected write '+sql);
  })
 };
 const operate=(actor,decision,note='',revision=row.revision)=>handler({
  body:{action:'leave_dues_workflow',decision,note},old:{...row,revision,data:JSON.stringify(row.data)},mod:'leave_dues',u:actor,db,
  isEditableLeaveDues,isFinanceReturnedLeaveDues,permittedWrite:x=>x.role==='admin',permission:()=>true,isRequestStageActor:x=>x.role==='admin',isRequestFinanceActor:x=>x.role==='finance',
  requestApprovalOwners:{finance:{email:finance.email,name:'Finance'}},resolveLeaveDuesAdministrativeApproval:async()=>({director_by:director.email,director_at:'2026-12-31'}),
  authoritativeLeaveDuesEligibility:async()=>({payable_wage_days:3,paid:3,unpaid:0}),authoritativeTravelTicketBalance:async()=>({}),allocateTravelTicketYears:()=>[],
  entitlementRounding:n=>({net:n,entitlement_rounding:{}}),validateEntitlementRounding:()=>true,now:'2027-01-01',mutation:'test',crypto:webcrypto,json:x=>x,magdiProjectManagerName:'Director'
 });
 return {operate, get row(){return row},get ledger(){return ledger},events,edit:net=>{row={...row,revision:row.revision+1,data:{...row.data,net}}},addDuplicate:()=>{duplicate=true}};
}
test('Finance returns a statement, GM sees the rejection, edits and resubmits the same statement',async()=>{
 const f=fixture();
 assert.equal(canFinanceReturnLeaveDues(f.row,true),true);
 await assert.rejects(f.operate(director,'finance_return','reason'),/صلاحية/);
 await assert.rejects(f.operate(finance,'finance_return',' '),/سبب/);
 const returned=await f.operate(finance,'finance_return','تصحيح مبلغ الاستحقاق');
 assert.equal(returned.status,'returned');assert.equal(returned.employee_ledger_updated,false);
 assert.equal(f.row.data.dues_approval.finance_return_reason,'تصحيح مبلغ الاستحقاق');
 assert.equal(f.row.data.dues_approval.finance_at,null);
 assert.equal(leaveDuesPreparationQueue([parent,f.row])[0].dues.id,initial.id);
 assert.equal(leaveDuesPreparationQueue([parent,f.row])[0].phase,'returned');
 assert.equal(parent.status,'approved');assert.equal(returnedLeaveDuesForParent([parent,f.row],parent)[0].id,initial.id);
 assert.equal(gmLeaveSettlementHiddenIds([parent,f.row]).has(parent.id),false);
 assert.equal(splitLeaveDuesFinanceRows([parent,f.row]).finance.length,0);
 assert.equal(canFinanceReturnLeaveDues(f.row,true),false);
 f.edit(330);
 const sent=await f.operate(director,'submit');
 assert.equal(sent.status,'finance');assert.equal(f.row.id,initial.id);assert.equal(f.row.data.document_no,initial.data.document_no);
 assert.equal(f.row.data.net,330);assert.equal(f.row.data.dues_approval.finance_return_reason,'تصحيح مبلغ الاستحقاق');
 assert.equal(leaveDuesPreparationQueue([parent,f.row]).length,0);
 assert.equal(splitLeaveDuesFinanceRows([parent,f.row]).finance.length,1);
 assert.equal(f.ledger.length,0);assert.deepEqual(f.events,['leave_dues_finance_return','leave_dues_submit']);
 await assert.rejects(f.operate(director,'submit'),/صلاحية/);
});
test('return blocks unauthorized Finance identity, stale revision and duplicate resubmission',async()=>{
 const f=fixture();
 await assert.rejects(f.operate({...finance,email:'unassigned@example.test'},'finance_return','reason'),/صلاحية/);
 await assert.rejects(f.operate(finance,'finance_return','reason',6),/لم يكتمل/);
 assert.equal(f.row.status,'finance_approved');
 await f.operate(finance,'finance_return','reason');f.addDuplicate();
 await assert.rejects(f.operate(director,'submit'),/بيان آخر/);
 assert.equal(f.row.status,'returned');
});
test('direct-save and annual claim resubmissions retain Finance return metadata and update the same draft',()=>{
 assert.match(src,/data\.dues_approval=\{\.\.\.\(old\?previous\?\.dues_approval\|\|\{\}:\{\}\)/);
 assert.match(src,/dues_approval:\{\.\.\.\(c\.draft\?\.data\?\.dues_approval\|\|\{\}\)/);
 assert.match(src,/dues_approval:\{\.\.\.\(existing\?\.data\?\.dues_approval\|\|\{\}\)/);
 assert.match(src,/WHERE id=\? AND revision=\? AND status=\?/);
});
test('leave register groups identity, leave details, all four balances and payment without changing action handlers',()=>{
 for(const name of ['leave-identity-col','leave-details-col','leave-balance-grid','leave-payment-actions','leave-register-row-actions'])assert.ok(ui.includes(name));
 for(const key of ['request_entitled','request_used','b.before','b.after'])assert.ok(ui.includes('leaveDaysText('+ (key.startsWith('b.')?key:'b.'+key)+')'));
 assert.match(css,/table-layout:fixed!important/);
 assert.match(css,/inset-inline-start:0;z-index:2/);
 assert.ok(ui.includes("decideLeaveDues(row,'finance_return')")||ui.includes("decideLeaveDues(due,'finance_return')")||ui.includes("'finance_return'"));
});

test('legacy Finance-returned draft and returned historical ticket both reappear under their approved parent, outside every finance queue',()=>{
 const history={...parent,status:'historical_consumed'},dues={...initial,status:'returned',data:{...initial.data,source:'balance_settlement',settlement_year:'2022-04-01',ticket_count:1,dues_approval:{finance_return_reason:'تصحيح قيمة التذكرة',finance_notified_at:null}}};
 for(const status of ['returned','draft']){
  const d={...dues,status};assert.equal(isFinanceReturnedLeaveDues(d),true);assert.equal(isEditableLeaveDues(d),true);
  assert.equal(leaveDuesPreparationQueue([history,d])[0]?.phase,'returned');
  assert.deepEqual(returnedLeaveDuesForParent([history,d],history).map(x=>x.id),[initial.id]);
  assert.equal(gmLeaveSettlementHiddenIds([history,d]).has(history.id),false);
  assert.deepEqual(Object.values(splitLeaveDuesFinanceRows([d])).flat(),[]);
  assert.deepEqual(availableLeaveSettlementYears({years:[{date:'2022-04-01',completed:true,paid:false}]},{},new Set(),d).map(x=>x.date),['2022-04-01']);
 }
 assert.equal(isFinanceReturnedLeaveDues({...dues,status:'finance'}),false);
 assert.equal(isFinanceReturnedLeaveDues({...dues,data:{...dues.data,paid_at:'2027-01-01'}}),false);
 assert.match(ui,/module==='leave_dues'&&isFinanceReturnedLeaveDues\(r\)\)return false/);
 assert.ok(ui.includes('إجازة معتمدة — معادة من المالية'));
 assert.ok(ui.includes('مراجعة المستحقات المعادة'));
 assert.ok(ui.includes('سبب الإعادة:'));
});
