import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const runtime=readFileSync(new URL('../backend/runtime.ts',import.meta.url),'utf8');
const payroll=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
const line=source.split('\n').find(l=>l.includes("return mod==='repayments'?await db.transaction(executeModuleMutation):await executeModuleMutation();"));
test('repayment record reads, opening-reference check and final writes are inside the same dispatcher',()=>{
 const start=source.indexOf('const executeModuleMutation=async()=>{');
 const end=source.indexOf(line);
 assert.ok(start>=0&&end>start);
 for(const marker of ["const old=body.id?await db.prepare","if(body.action==='record_opening_advance_repayment')","if(repayments.some((r:any)=>r.data._opening_employee_id","if(field.type==='advance')","const result=await db.transaction(async()=>{"]){
  assert.ok(source.indexOf(marker,start)>start&&source.indexOf(marker,start)<end,marker);
 }
 assert.match(runtime,/pg_advisory_xact_lock\(75839421\)/);
 assert.match(runtime,/if\(transactionContext.getStore\(\)\)return work\(\)/);
 assert.ok(payroll.includes("['finance_approve','finance_pay'].includes(action))?await db.transaction(execute):await execute()"));
});
const dispatch=new Function('mod','db','executeModuleMutation','return (async()=>{'+line+'})()');
test('only repayment module takes the new outer lock',async()=>{
 let depth=0;
 const db={transaction:async fn=>{depth++;try{return await fn()}finally{depth--}}};
 assert.equal(await dispatch('repayments',db,async()=>depth),1);
 assert.equal(await dispatch('employees',db,async()=>depth),0);
});
function fakeLock(){
 let tail=Promise.resolve();
 return {transaction:fn=>{const result=tail.then(fn);tail=result.catch(()=>{});return result}};
}
test('manual repayment and payroll finance cannot both consume the same balance in lock simulation',async()=>{
 const db=fakeLock();let remaining=100,entries=0;
 const consume=async()=>{const before=remaining;await Promise.resolve();if(before<75)return false;remaining-=75;entries++;return true};
 assert.deepEqual(await Promise.all([dispatch('repayments',db,consume),db.transaction(consume)]),[true,false]);
 assert.equal(remaining,25);assert.equal(entries,1);
});
test('two opening repayments cannot both register the same reference in lock simulation',async()=>{
 const db=fakeLock(),refs=new Set();
 const consume=async()=>{const duplicate=refs.has('opening-ref');await Promise.resolve();if(duplicate)return false;refs.add('opening-ref');return true};
 assert.deepEqual(await Promise.all([dispatch('repayments',db,consume),dispatch('repayments',db,consume)]),[true,false]);
 assert.equal(refs.size,1);
});
test('a rejected repayment releases the simulated transaction lock',async()=>{
 const db=fakeLock();
 await assert.rejects(()=>dispatch('repayments',db,async()=>{throw Error('conflict')}),/conflict/);
 assert.equal(await dispatch('repayments',db,async()=>42),42);
});
