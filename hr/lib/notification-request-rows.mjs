// Assemble one visible request register from already permission-filtered sources.
export function notificationRequestRows({requests=[],finance=[],preparations=[]}={}) {
 const result=[],seen=new Set();
 function add(kind,record,preparation){
  if(!record?.id)return;
  const key='request:'+record.id;
  if(seen.has(key))return;
  seen.add(key);
  result.push({key,kind,record,preparation,updated:String(record.updated_at||record.created_at||preparation?.leave?.updated_at||'')});
 }
 // Finance handoffs and returned/preparation items take precedence over generic requests.
 for(const record of finance)add('finance',record);
 for(const preparation of preparations)if(preparation?.leave)add('preparation',preparation.dues||preparation.leave,preparation);
 for(const record of requests)add('request',record);
 return result.sort((a,b)=>b.updated.localeCompare(a.updated)||a.key.localeCompare(b.key));
}
