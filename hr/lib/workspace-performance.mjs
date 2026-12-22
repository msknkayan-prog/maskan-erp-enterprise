// Compare the entire authorized server projection, not only record revisions:
// permissions, allocation flags, redactions and derived fields may change independently.
export function retainUnchangedProjection(previous,next){
 if(previous===next)return previous;
 return JSON.stringify(previous)===JSON.stringify(next)?previous:next;
}

// Preserve Array.find's first-match behavior, even if a malformed duplicate arrives.
export function firstById(rows,module){
 const index=new Map();
 for(const row of rows)if(row.module===module&&!index.has(row.id))index.set(row.id,row);
 return index;
}

// Coalesce only concurrent identical reads. A success or error always evicts the request.
// The caller supplies the authenticated actor/scope and resource, never a cross-user cache key.
export function createInFlightRequestGroup(){
 const pending=new Map();
 return (key,load)=>{
  if(pending.has(key))return pending.get(key);
  const request=Promise.resolve().then(load).finally(()=>{if(pending.get(key)===request)pending.delete(key)});
  pending.set(key,request);
  return request;
 };
}

// Apply only an acknowledged, revision-checked response to the authorized local projection.
// Any missing row, changed batch or different revision forces a full server refresh instead.
export function applyPayrollWorkflowPatches(rows, patches, expectedIds, actorMatches=true){
 if(!actorMatches||!Array.isArray(patches)||!Array.isArray(expectedIds)||patches.length!==expectedIds.length||!patches.length)return null;
 const expected=new Set(expectedIds);
 if(expected.size!==patches.length)return null;
 const payroll=firstById(rows,'payroll'),batches=firstById(rows,'payroll_batches'),byId=new Map();
 for(const patch of patches){
  if(!patch||!expected.has(patch.id)||byId.has(patch.id)||!patch.changes||typeof patch.changes!=='object'||Array.isArray(patch.changes)||!Number.isSafeInteger(patch.previous_revision)||patch.revision!==patch.previous_revision+1)return null;
  const row=payroll.get(patch.id),batch=batches.get(patch.batch_id);
  if(!row||!batch||row.data?.batch_id!==batch.id||row.revision!==patch.previous_revision||batch.revision!==patch.batch_revision||row.company!==batch.company)return null;
  if(Object.keys(patch.changes).some(key=>['employee_snapshot','employee_id','batch_id','month','__proto__','constructor','prototype'].includes(key)))return null;
  byId.set(patch.id,{...row,revision:patch.revision,updated_at:patch.updated_at,mutation:patch.mutation,data:{...row.data,...patch.changes}});
 }
 return rows.map(row=>row.module==='payroll'&&byId.has(row.id)?byId.get(row.id):row);
}
