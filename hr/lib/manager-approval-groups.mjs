// Group using the recorded submitting account, never the mutable current manager name.
export function groupManagerApprovalRows(rows){
 const groups=new Map();
 for(const row of rows){const sender=String(row.data?.manager_projects_sent_by||'').trim().toLowerCase();const key=sender?'sender:'+sender:'unknown:'+row.id;if(!groups.has(key))groups.set(key,{key,sender,rows:[]});groups.get(key).rows.push(row);}
 return [...groups.values()];
}
