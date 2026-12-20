// Pilot: missing *received* heartbeat is not proof of Internet loss.
// Future live callers must use authenticated server-receipt timestamps,
// a server clock, enrolled workers and the assigned working shift.
export function connectivityAlerts({start,end,now,heartbeats=[],thresholdMinutes=30}){
 if(![start,end,now,thresholdMinutes].every(Number.isFinite)||end<=start||thresholdMinutes<5||thresholdMinutes>120||!Array.isArray(heartbeats))throw Error('Invalid connectivity window');
 const until=Math.min(now,end),threshold=thresholdMinutes*60000;
 if(until<start)return {alerts:[],active:null};
 const received=[...new Set(heartbeats.filter(t=>Number.isFinite(t)&&t>=start&&t<=until&&t<end))].sort((a,b)=>a-b);
 let last=null, anchor=start;
 const alerts=[];
 for(const at of received){
  if(at-anchor>=threshold&&anchor+threshold<end){
   const id='gap:'+anchor;
   alerts.push({id,kind:'missing',at:anchor+threshold,lastReceived:last,from:anchor});
   alerts.push({id,kind:'restored',at,lastReceived:at,from:anchor});
  }
  last=at;anchor=at;
 }
 let active=null;
 if(until-anchor>=threshold&&anchor+threshold<end){
  const warning={id:'gap:'+anchor,kind:'missing',at:anchor+threshold,lastReceived:last,from:anchor};
  alerts.push(warning);
  if(now<end)active={...warning,elapsedMs:now-anchor};
 }
 return {alerts,active};
}
export function simulateConnectivity({start,end,scenario,thresholdMinutes=30}){
 const heartbeats=[];
 // Independent telemetry simulation: GPS jitter alone does not interrupt heartbeats.
 for(let t=start;t<end;t+=60000){
  const min=(t-start)/60000;
  if((scenario==='offline'&&min>=150&&min<210)||(scenario==='ongoing'&&min>=480))continue;
  heartbeats.push(t);
 }
 const result=connectivityAlerts({start,end,now:end-60000,heartbeats,thresholdMinutes});
 return {...result,lastReceived:heartbeats.at(-1)??null};
}
