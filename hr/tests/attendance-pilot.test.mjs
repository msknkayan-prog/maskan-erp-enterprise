import test from 'node:test';
import assert from 'node:assert/strict';
import {pilotBuildEnabled,pilotVisible,classify,distanceMeters,simulateDay,summarizeAttendance} from '../lib/attendance-pilot.mjs';
const gmEmail='mskn.kayan@gmail.com';
const zone={latitude:0,longitude:0,radius:100};
const fix=(at,meters,accuracy=10)=>({at,latitude:meters/111195,longitude:0,accuracy});
const minute=60000;
test('disabled by default and closed to all non-admin roles even when flag enabled',()=>{
 for(const role of ['project_manager','projects_director','hr','finance','employee',undefined]){
  assert.equal(pilotVisible({role,is_active:true,permissions:'*',email:gmEmail},true),false);
 }
 assert.equal(pilotVisible({role:'admin'}),false);assert.equal(pilotVisible({role:'admin',is_active:false,email:gmEmail},true),false);
 assert.equal(pilotVisible({role:'admin',is_active:true,email:gmEmail},true),true);
 assert.equal(pilotVisible(null,true),false);
 assert.equal(pilotVisible({role:'admin',email:'other@example.com',is_active:true},true),false);
 assert.equal(pilotVisible({role:'admin',is_active:true},true),false);
});
test('geofence uses accuracy and rejects uncertain fixes',()=>{
 assert.equal(classify(fix(0,0),zone),'inside');
 assert.equal(classify(fix(0,200),zone),'outside');
 assert.equal(classify(fix(0,99),zone),'unknown');
 assert.equal(classify(fix(0,0,100),zone),'unknown');
 assert.equal(classify(fix(0,0),{...zone,radius:0}),'unknown');
 assert.ok(Math.abs(distanceMeters(zone,fix(0,200))-200)<1);
});
test('multiple entries and exits with total shift accounted for',()=>{
 const v=simulateDay();
 assert.equal(v.entries,3);assert.equal(v.exits,3);
 assert.equal(v.insideMs+v.outsideMs+v.unknownMs,v.end-v.start);
 assert.deepEqual(v.events.filter(e=>e.kind==='entry'||e.kind==='exit').map(e=>e.kind),['entry','exit','entry','exit','entry','exit']);
});
test('no location never produces absence or exit',()=>{
 const v=summarizeAttendance([],zone,{start:0,end:600000});
 assert.equal(v.unknownMs,600000);assert.equal(v.outsideMs,0);assert.equal(v.exits,0);
});
test('jitter does not generate confirmed false exits',()=>{
 const samples=Array.from({length:15},(_,i)=>fix(i*minute,i<5?0:100+(i%2?5:-5)));
 const v=summarizeAttendance(samples,zone,{start:0,end:15*minute});
 assert.equal(v.exits,0);assert.ok(v.unknownMs>0);
});
test('a gap is unknown; no fabricated exit',()=>{
 const v=simulateDay({scenario:'offline'});
 assert.ok(v.unknownMs>=60*minute);assert.ok(v.exits<4);
});
test('outside shift and duplicate conflicting samples not accepted',()=>{
 const samples=[fix(-minute,0),fix(10*minute,0),fix(0,0),fix(0,200)];
 const v=summarizeAttendance(samples,zone,{start:0,end:10*minute});
 assert.equal(v.unknownMs,10*minute);assert.equal(v.entries,0);
});
test('transient outside reading does not record an exit',()=>{
 const samples=Array.from({length:12},(_,i)=>fix(i*minute,i===5?250:0));
 const v=summarizeAttendance(samples,zone,{start:0,end:12*minute});
 assert.equal(v.exits,0);
});
test('reordered samples yield same result',()=>{
 const samples=Array.from({length:10},(_,i)=>fix(i*minute,i<5?200:0));
 const opts={start:0,end:10*minute};
 assert.deepEqual(summarizeAttendance(samples,zone,opts),summarizeAttendance([...samples].reverse(),zone,opts));
});

test('read-only simulator is available in production and exact approved preview branches',()=>{
 const branch='feature/hr-attendance-pilot-20261220';
 assert.equal(pilotBuildEnabled('preview',branch),true);
 assert.equal(pilotBuildEnabled('preview',branch,'0'),false);
 assert.equal(pilotBuildEnabled('production',branch,'1'),true);
 assert.equal(pilotBuildEnabled('production','any','0'),false);
 assert.equal(pilotBuildEnabled('preview','release/hr-attendance-admin-window-20261220'),true);
 assert.equal(pilotBuildEnabled('preview','main','1'),false);
 assert.equal(pilotBuildEnabled(undefined,undefined,'1'),false);
});


import {connectivityAlerts,simulateConnectivity} from '../lib/attendance-connectivity.mjs';
const connectivityWindow={start:0,end:120*minute,thresholdMinutes:30};
test('no alert before prolonged missing heartbeat threshold',()=>{
 assert.equal(connectivityAlerts({...connectivityWindow,now:29*minute,heartbeats:[0]}).alerts.length,0);
});
test('one alert per gap and active duration updated without repeated alert identity',()=>{
 const a=connectivityAlerts({...connectivityWindow,now:30*minute,heartbeats:[0]});
 const b=connectivityAlerts({...connectivityWindow,now:45*minute,heartbeats:[0]});
 assert.equal(a.active.id,b.active.id);assert.equal(b.alerts.length,1);assert.equal(b.active.elapsedMs,45*minute);
});
test('restoration closes alert and preserves audit history',()=>{
 const v=connectivityAlerts({...connectivityWindow,now:42*minute,heartbeats:[0,40*minute,41*minute]});
 assert.deepEqual(v.alerts.map(a=>a.kind),['missing','restored']);assert.equal(v.active,null);
});
test('new gap issues a separate alert',()=>{
 const v=connectivityAlerts({...connectivityWindow,now:80*minute,heartbeats:[0,40*minute]});
 assert.equal(v.alerts.length,3);assert.notEqual(v.alerts[0].id,v.active.id);
});
test('never flags an active outage outside the assigned shift',()=>{
 assert.equal(connectivityAlerts({...connectivityWindow,now:130*minute,heartbeats:[]}).active,null);
 assert.equal(connectivityAlerts({...connectivityWindow,now:-minute,heartbeats:[]}).alerts.length,0);
 assert.equal(connectivityAlerts({...connectivityWindow,now:120*minute,heartbeats:Array.from({length:91},(_,i)=>i*minute)}).alerts.length,0);
});
test('no initial heartbeat is reported as no received data, not absence',()=>{
 const v=connectivityAlerts({...connectivityWindow,now:35*minute,heartbeats:[]});
 assert.equal(v.active.lastReceived,null);assert.equal(v.active.kind,'missing');
});
test('deduplicates and ignores out of window or future heartbeats',()=>{
 const v=connectivityAlerts({...connectivityWindow,now:35*minute,heartbeats:[-minute,0,0,50*minute,NaN]});
 assert.equal(v.alerts.length,1);assert.equal(v.active.lastReceived,0);
});
test('GPS jitter does not trigger a connectivity alert, offline simulation does',()=>{
 const config={start:0,end:540*minute,thresholdMinutes:30};
 assert.equal(simulateConnectivity({...config,scenario:'jitter'}).alerts.length,0);
 assert.deepEqual(simulateConnectivity({...config,scenario:'offline'}).alerts.map(a=>a.kind),['missing','restored']);
 assert.ok(simulateConnectivity({...config,scenario:'ongoing'}).active);
});
