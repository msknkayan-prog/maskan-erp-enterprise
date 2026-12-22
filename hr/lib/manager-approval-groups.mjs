// Group using the recorded submitting account, never the mutable current manager name.
export function groupManagerApprovalRows(rows){
 const groups=new Map();
 for(const row of rows){const sender=String(row.data?.manager_projects_sent_by||'').trim().toLowerCase();const key=sender?'sender:'+sender:'unknown:'+row.id;if(!groups.has(key))groups.set(key,{key,sender,rows:[]});groups.get(key).rows.push(row);}
 return [...groups.values()];
}


// The review overview is a roster, not just a list of incoming submissions.
// Recorded sender wins for previously submitted requests; direct review uses
// the current assigned manager. Name-only profiles never grant access.
export function payrollManagerOverview({roster=[],pending=[],basket=[],waiting=[],ownerFor,waitingOwnerFor=ownerFor}){
 const groups=new Map();
 const emailOf=v=>String(v||'').trim().toLowerCase();
 for(const m of roster){const email=emailOf(m.email),key=email?'sender:'+email:'profile:'+m.id;if(!groups.has(key))groups.set(key,{key,sender:email,name:m.name||'',pending:[],basket:[],waiting:[]});}
 for(const [kind,items] of [['pending',pending],['basket',basket],['waiting',waiting]])for(const row of items){
  const sender=kind==='waiting'?emailOf(waitingOwnerFor?.(row)):(emailOf(row.data?.manager_projects_sent_by)||emailOf(ownerFor?.(row))),key=sender?'sender:'+sender:'unassigned';
  if(!groups.has(key))groups.set(key,{key,sender,name:'',pending:[],basket:[],waiting:[]});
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
