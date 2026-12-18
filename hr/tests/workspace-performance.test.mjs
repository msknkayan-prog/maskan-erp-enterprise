import test from 'node:test';
import assert from 'node:assert/strict';
import {retainUnchangedProjection,firstById} from '../lib/workspace-performance.mjs';

test('unchanged authorized projection retains reference; same-revision redactions, ownership and permissions invalidate it',()=>{
 const old=[{id:'e',revision:1,module:'employees',assigned_for_review:true,data:{salary:1200}}];
 assert.equal(retainUnchangedProjection(old,structuredClone(old)),old);
 for(const next of [[{...old[0],data:{}}],[{...old[0],assigned_for_review:false}],[],[{...old[0],revision:2}]]){
  assert.equal(retainUnchangedProjection(old,next),next);
 }
 const before={role:'hr',permissions:{'salary_data:view':true}};
 const after={role:'hr',permissions:{'salary_data:view':false}};
 assert.equal(retainUnchangedProjection(before,after),after);
});
test('indexed payroll employee lookups match Array.find for missing, duplicate and unrelated records',()=>{
 const rows=[{id:'e',module:'projects'},{id:'e',module:'employees',data:{salary:1200}},{id:'e',module:'employees',data:{salary:1500}}];
 const index=firstById(rows,'employees');
 for(const id of ['e','missing'])assert.equal(index.get(id),rows.find(r=>r.module==='employees'&&r.id===id));
});
