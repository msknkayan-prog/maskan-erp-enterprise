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
