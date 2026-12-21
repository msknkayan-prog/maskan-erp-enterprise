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
