import test from 'node:test';
import assert from 'node:assert/strict';
import {pilotBuildEnabled,pilotVisible,classify,distanceMeters,simulateDay,summarizeAttendance} from '../lib/attendance-pilot.mjs';
const zone={latitude:0,longitude:0,radius:100};
const fix=(at,meters,accuracy=10)=>({at,latitude:meters/111195,longitude:0,accuracy});
const minute=60000;
test('disabled by default and closed to all non-admin roles even when flag enabled',()=>{
 for(const role of ['project_manager','projects_director','hr','finance','employee',undefined]){
  assert.equal(pilotVisible({role,is_active:true,permissions:'*'},true),false);
 }
 assert.equal(pilotVisible({role:'admin'}),false);assert.equal(pilotVisible({role:'admin',is_active:false},true),false);
 assert.equal(pilotVisible({role:'admin',is_active:true},true),true);
 assert.equal(pilotVisible(null,true),false);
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

test('preview is scoped to the exact branch and never production',()=>{
 const branch='feature/hr-attendance-pilot-20261220';
 assert.equal(pilotBuildEnabled('preview',branch),true);
 assert.equal(pilotBuildEnabled('preview',branch,'0'),false);
 assert.equal(pilotBuildEnabled('production',branch,'1'),false);
 assert.equal(pilotBuildEnabled('preview','main','1'),false);
 assert.equal(pilotBuildEnabled(undefined,undefined,'1'),false);
});
