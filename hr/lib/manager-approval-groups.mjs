// Group using the recorded submitting account, never the mutable current manager name.
export function groupManagerApprovalRows(rows){
 const groups=new Map();
 for(const row of rows){const sender=String(row.data?.manager_projects_sent_by||'').trim().toLowerCase();const key=sender?'sender:'+sender:'unknown:'+row.id;if(!groups.has(key))groups.set(key,{key,sender,rows:[]});groups.get(key).rows.push(row);}
 return [...groups.values()];
}


// The review overview is a roster, not just a list of incoming submissions.
// Recorded sender wins for previously submitted requests; direct review uses
// the current assigned manager. Name-only profiles never grant access.
export function payrollManagerOverview({roster=[],pending=[],basket=[],waiting=[],held=[],ownerFor,waitingOwnerFor=ownerFor}){
 const groups=new Map();
 const emailOf=v=>String(v||'').trim().toLowerCase();
 for(const m of roster){const email=emailOf(m.email),key=email?'sender:'+email:'profile:'+m.id;if(!groups.has(key))groups.set(key,{key,sender:email,name:m.name||'',pending:[],basket:[],waiting:[],held:[]});}
 for(const [kind,items] of [['pending',pending],['basket',basket],['waiting',waiting],['held',held]])for(const row of items){
  const sender=kind==='waiting'?emailOf(waitingOwnerFor?.(row)):(emailOf(row.data?.manager_projects_sent_by)||emailOf(ownerFor?.(row))),key=sender?'sender:'+sender:'unassigned';
  if(!groups.has(key))groups.set(key,{key,sender,name:'',pending:[],basket:[],waiting:[],held:[]});
  groups.get(key)[kind].push(row);
 }
 return [...groups.values()];
}

// A waiting salary follows its current employee assignment, never the project
// owner or an obsolete submitting address. Unlinked or inactive accounts stay
// in the general register for allocation review instead of disappearing.
export function payrollWaitingOwner(row,employee,authorizedEmails){
 const owner=String(Object.hasOwn(row||{},'current_employee_manager_email')?row.current_employee_manager_email:employee?.current_employee_manager_email||'').trim().toLowerCase();
 return authorizedEmails.has(owner)?owner:'';
}
export function managerWaitingPayrollIds(groups){
 return new Set(groups.filter(group=>group.sender).flatMap(group=>group.waiting.map(row=>row.id)));
}

// A staged salary stays administratively staged even when its employee becomes
// ineligible for finance. Never send it back into the review queue implicitly.
export function partitionProjectsReviewQueues({submitted=[],staged=[],isFinanceEligible}){
 const stagedIds=new Set(staged.map(r=>r.id)),basket=[],pending=[],held=[],seen=new Set();
 for(const row of staged){if(seen.has(row.id))continue;seen.add(row.id);(isFinanceEligible(row)?basket:held).push(row);}
 for(const row of submitted){if(stagedIds.has(row.id)||seen.has(row.id))continue;seen.add(row.id);(isFinanceEligible(row)?pending:held).push(row);}
 return {stagedIds,basket,pending,held,heldIds:new Set(held.map(row=>row.id))};
}
