import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateDay} from '../lib/attendance-pilot.mjs';
import {simulateConnectivity} from '../lib/attendance-connectivity.mjs';
import {buildWhatsAppDrafts} from '../lib/attendance-whatsapp.mjs';
const day=simulateDay(), minute=60000;
const simulate=(scenario,extra={})=>{
 const attendance=simulateDay({scenario});
 return buildWhatsAppDrafts({attendance,connectivity:simulateConnectivity({start:attendance.start,end:attendance.end,scenario}),...extra});
};
test('missing heartbeat and recovery produce separate review-only messages, no false reason or live delivery',()=>{
 const drafts=simulate('offline',{enabledTypes:['missing_connection','restored_connection']});
 assert.deepEqual(drafts.map(d=>d.kind),['missing_connection','restored_connection']);
 assert.ok(drafts.every(d=>d.status==='draft_only'&&d.text.includes('محاكاة')&&d.text.includes('لا يثبت الغياب')));
 assert.match(drafts[0].text,/السبب غير مؤكد/);
});
test('ongoing outage creates one stable draft without fake recovery',()=>{
 const a=simulate('ongoing',{enabledTypes:['missing_connection','restored_connection']});
 assert.equal(a.length,1);assert.equal(a[0].kind,'missing_connection');
 assert.equal(a[0].id,simulate('ongoing',{enabledTypes:['missing_connection','restored_connection']})[0].id);
});
test('GPS uncertainty independent of disconnection remains a separate warning',()=>{
 const a=simulate('jitter',{enabledTypes:['location_uncertain']});
 assert.ok(a.length>0);assert.ok(a.every(d=>d.kind==='location_uncertain'));
 const b=simulate('offline',{enabledTypes:['location_uncertain']});
 assert.equal(b.length,0);
});
test('third confirmed departure only yields a single notice for review',()=>{
 const a=simulate('multiple',{enabledTypes:['repeated_exit']});
 assert.equal(a.length,1);assert.equal(a[0].kind,'repeated_exit');assert.match(a[0].text,/المهام المصرح بها/);
});
test('disabled categories never create messages and event ID is stable',()=>{
 assert.deepEqual(simulate('offline',{enabledTypes:[]}),[]);
 const a=simulate('multiple');assert.deepEqual(a,simulate('multiple'));
});
test('rejects outside-shift timestamps, duplicate messages and malformed config',()=>{
 const connectivity={alerts:[{kind:'missing',id:'a',at:day.end,from:day.end-minute},{kind:'missing',id:'b',at:day.start+minute,from:day.start},{kind:'missing',id:'b',at:day.start+minute,from:day.start}]};
 const a=buildWhatsAppDrafts({attendance:day,connectivity,enabledTypes:['missing_connection']});assert.equal(a.length,1);
 assert.deepEqual(buildWhatsAppDrafts({attendance:day,connectivity,locationMinutes:0}),[]);
});
