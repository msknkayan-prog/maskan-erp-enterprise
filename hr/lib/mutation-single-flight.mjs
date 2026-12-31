// Coalesce identical concurrent requests in a single browser workspace.
// This is not a retry or a substitute for server revision/payment guards.
export function singleFlight(map,endpoint,payload,execute){
 const key=endpoint+'\n'+JSON.stringify(payload);
 const existing=map.get(key);
 if(existing)return existing;
 // Reserve the key before invoking the asynchronous network operation.
 const task=Promise.resolve().then(execute);
 map.set(key,task);
 const release=()=>{if(map.get(key)===task)map.delete(key);};
 task.then(release,release);
 return task;
}
