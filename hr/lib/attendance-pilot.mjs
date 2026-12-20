// Isolated simulator: never requests location, writes attendance, or touches payroll.
export const pilotBuildEnabled=(environment,branch,flag)=>flag!=='0' && (environment==='production' || environment==='preview' && ['feature/hr-attendance-pilot-20261220','release/hr-attendance-admin-window-20261220'].includes(branch));
export const pilotVisible=(user,enabled=false)=>enabled===true && user?.role==='admin' && user.is_active!==false && String(user.email||'').trim().toLowerCase()==='mskn.kayan@gmail.com';
const finite=Number.isFinite;
const point=p=>p && finite(p.latitude)&&finite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180;
export function distanceMeters(a,b){
 if(!point(a)||!point(b))return NaN;
 const rad=Math.PI/180;
 const h=Math.sin((b.latitude-a.latitude)*rad/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((b.longitude-a.longitude)*rad/2)**2;
 return 12742000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
export function classify(fix,zone){
 if(!point(zone)||!finite(zone.radius)||zone.radius<=0||!point(fix)||!finite(fix.accuracy)||fix.accuracy<0||fix.accuracy>50)return 'unknown';
 const d=distanceMeters(fix,zone);
 if(d+fix.accuracy<=zone.radius)return 'inside';
 if(d-fix.accuracy>zone.radius)return 'outside';
 return 'unknown';
}
// Observations are synthetic (or, in the future, authenticated and validated server-side).
// Confirm transitions only after uninterrupted evidence, never infer absence across a gap.
export function summarizeAttendance(samples,zone,{start,end,dwell=180000,maxGap=90000}={}){
 if(!finite(start)||!finite(end)||end<=start||!finite(dwell)||dwell<=0||!finite(maxGap)||maxGap<=0)throw Error('Invalid shift');
 const ordered=samples.filter(s=>finite(s?.at)&&s.at>=start&&s.at<end).sort((a,b)=>a.at-b.at);
 const unique=ordered.filter((s,i)=>!(i>0&&ordered[i-1].at===s.at)&&!(i+1<ordered.length&&ordered[i+1].at===s.at));
 let state='unknown',candidate=null,since=null,last=null, priorConfirmed=null;
 const segments=[],events=[];
 const add=(from,to,kind)=>{
  if(to<=from)return;
  const prev=segments.at(-1);
  if(prev?.kind===kind&&prev.to===from)prev.to=to;
  else segments.push({from,to,kind});
 };
 let cursor=start;
 for(const fix of unique){
  const t=fix.at;
  if(last!==null&&t-last>maxGap){
   add(cursor,Math.min(last+maxGap,t),state);
   cursor=Math.min(last+maxGap,t);state='unknown';candidate=null;since=null;priorConfirmed=null;
  }
  add(cursor,t,state);cursor=t;
  const observed=classify(fix,zone);
  if(observed==='unknown'){state='unknown';candidate=null;since=null;priorConfirmed=null;}
  else if(observed===state){candidate=null;since=null;}
  else if(observed!==candidate){candidate=observed;since=t;state='unknown';}
  else if(t-since>=dwell){
   state=observed;
   events.push({at:t,kind:priorConfirmed===null?'confirmed_'+state:priorConfirmed!==state?(state==='inside'?'entry':'exit'):'confirmed_'+state});
   priorConfirmed=state;candidate=null;since=null;
  }
  last=t;
 }
 if(last!==null){add(cursor,Math.min(end,last+maxGap),state);cursor=Math.min(end,last+maxGap);}
 add(cursor,end,'unknown');
 const duration=kind=>segments.filter(s=>s.kind===kind).reduce((n,s)=>n+s.to-s.from,0);
 return {segments,events,insideMs:duration('inside'),outsideMs:duration('outside'),unknownMs:duration('unknown'),entries:events.filter(e=>e.kind==='entry').length,exits:events.filter(e=>e.kind==='exit').length};
}
export function simulateDay({radius=100,dwell=180000,scenario='multiple'}={}){
 const start=Date.parse('2026-01-01T07:00:00+03:00'),end=start+9*3600000;
 const zone={latitude:0,longitude:0,radius};
 const samples=[];
 for(let minute=0;minute<540;minute++){
  if((scenario==='offline'&&minute>=150&&minute<210)||(scenario==='ongoing'&&minute>=480))continue;
  const outside=minute<5||minute>=135&&minute<180||minute>=270&&minute<320||minute>=535;
  const meters=scenario==='jitter'&&minute>=120&&minute<145?radius+(minute%2?5:-5):outside?radius+100:0;
  samples.push({at:start+minute*60000,latitude:meters/111195,longitude:0,accuracy:10});
 }
 return {...summarizeAttendance(samples,zone,{start,end,dwell}),start,end};
}

