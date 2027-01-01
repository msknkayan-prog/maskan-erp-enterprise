// Status for the live notification count. Avoid a false success indication before sync.
export function headerNotificationState(count,{synced=false,loading=false,error=false,syncWarning=false}={}){
 if(Number(count)>0)return 'pending';
 return synced&&!loading&&!error&&!syncWarning?'clear':'checking';
}
