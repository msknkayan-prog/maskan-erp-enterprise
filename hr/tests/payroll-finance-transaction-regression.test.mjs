import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Expression-level concurrency regression using the actual transaction dispatcher.
// The fake database models the documented runtime lock and rollback, not PostgreSQL.
const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
const runtime=readFileSync(new URL('../backend/runtime.ts',import.meta.url),'utf8');
const dispatchLine=source.split('\n').find(line=>line.includes('return ')&&line.includes('await db.transaction(execute):await execute();'));
assert.ok(dispatchLine);
const dispatch=new Function('managerInputs','action','db','execute','return (async()=>{'+dispatchLine+'})()');
for(const action of ['finance_approve','finance_pay','manager_update_employee','review_matching']){
 test(action+' uses the appropriate outer transaction',async()=>{
  let depth=0;
  const db={transaction:async fn=>{depth++;try{return await fn()}finally{depth--}}};
  const result=await dispatch(action==='manager_update_employee',action,db,async()=>depth);
  assert.equal(result,action==='review_matching'?0:1);
 });
}
test('finance calls are serialized across validation and write',async()=>{
 assert.match(runtime,/pg_advisory_xact_lock/);
 assert.match(runtime,/if\(transactionContext.getStore\(\)\)return work\(\)/);
 let tail=Promise.resolve(),remaining=100,applied=0;
 const db={transaction:fn=>{const result=tail.then(fn);tail=result.catch(()=>{});return result}};
 const pay=()=>dispatch(false,'finance_pay',db,async()=>{
  const snapshot=remaining;
  await Promise.resolve();
  if(snapshot<75)return false;
  remaining-=75;applied++;return true;
 });
 assert.deepEqual(await Promise.all([pay(),pay()]),[true,false]);
 assert.equal(remaining,25);assert.equal(applied,1);
});
test('ledger conflict after writes rolls back finance payment in the outer transaction',async()=>{
 const state={paid:false,ledger:0};
 const db={transaction:async fn=>{const before={...state};try{return await fn()}catch(e){Object.assign(state,before);throw e}}};
 await assert.rejects(()=>dispatch(false,'finance_pay',db,async()=>{
  state.paid=true;state.ledger++;throw Error('simulated ledger conflict');
 }),/simulated ledger conflict/);
 assert.deepEqual(state,{paid:false,ledger:0});
});
