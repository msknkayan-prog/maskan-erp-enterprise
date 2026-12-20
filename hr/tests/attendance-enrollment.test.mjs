import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSaudiMobile,attendanceStaffJob,readyProjectFence,enrollmentReadiness} from '../lib/attendance-enrollment.mjs';
const worker=(id,overrides={},extra={})=>({id,module:'employees',company:'شركة أ',status:'active',data:{name:'موظف '+id,code:id,phone:'0500000001',job:'مهندس كهرباء',employment_status:'نشط',project_id:'p1',...overrides},...extra});
const p=(id='p1',data={},extra={})=>({id,module:'projects',company:'شركة أ',data:{name:'مشروع تجريبي',latitude:'24.7',longitude:'46.7',radius:'100',...data},...extra});
const today='2026-12-20';
test('normalizes Saudi local, international, Arabic and Persian numerals; rejects ambiguous or foreign values',()=>{
 for(const n of ['0500000001','+966500000001','00966500000001','966500000001','500000001','٠٥٠٠٠٠٠٠٠١','۰۵۰۰۰۰۰۰۰۱','+966 (50) 000-0001'])assert.equal(normalizeSaudiMobile(n),'+966500000001');
 for(const n of ['','+966000000001','0500000001/0500000002','05000001','+971500000001','0500000001 ext 2',null])assert.equal(normalizeSaudiMobile(n),null);
});
test('initial scope includes engineers and supervisors, excludes unrelated roles',()=>{
 for(const x of ['مهندس','مهندس كهرباء','مهندس ميكانيكي','مهندس إنشائي','Senior Engineer'])assert.equal(attendanceStaffJob(x),'engineer');
 for(const x of ['مشرف','مراقب','مشرف كهرباء','Site Supervisor'])assert.equal(attendanceStaffJob(x),'supervisor');
 for(const x of ['عامل','محاسب','مدير مشروع','فني'])assert.equal(attendanceStaffJob(x),null);
});
test('readiness masks phone and is not claimed as activation',()=>{
 const [x]=enrollmentReadiness([worker('e1'),p()],{today});
 assert.equal(x.ready,true);assert.equal(x.activation,'not_connected');assert.equal(x.mobileMasked,'••••••0001');assert.ok(!JSON.stringify(x).includes('0500000001'));
});
test('duplicate mobile blocked across all live employment records and companies, not just eligible jobs',()=>{
 const rows=[worker('e1'),worker('e2',{job:'محاسب',phone:'+966500000001'},{company:'شركة ب'}),p()];
 assert.deepEqual(enrollmentReadiness(rows,{today})[0].issues,['duplicate_mobile']);
});
test('archived duplicates ignored; inactive and terminated people not invited',()=>{
 const data=[worker('e1'),worker('e2',{_archived:true}),worker('e3',{employment_status:'غير نشط',phone:'0500000003'}),worker('e4',{phone:'0500000004'}),{module:'terminations',status:'approved',data:{employee_id:'e4',date:'2026-12-19'}},p()];
 assert.deepEqual(enrollmentReadiness(data,{today}).map(x=>x.id),['e1']);assert.equal(enrollmentReadiness(data,{today})[0].ready,true);
});
test('missing or wrong-company project prevents invitation readiness; working-company and shared projects respected',()=>{
 assert.deepEqual(enrollmentReadiness([worker('e1'),p('p1',{}, {company:'شركة ب'})],{today})[0].issues,['missing_project']);
 const e=worker('e1',{working_company:'شركة ب'}),project=p('p1',{_shared_companies:['شركة ب']});
 assert.equal(enrollmentReadiness([e,project],{today})[0].ready,true);
});
test('all assigned project geofences required; reassignment recomputes immediately',()=>{
 const e=worker('e1',{cost_allocations:[{project_id:'p2'}]});
 assert.deepEqual(enrollmentReadiness([e,p(),p('p2',{radius:''})],{today})[0].issues,['missing_fence']);
 assert.equal(enrollmentReadiness([e,p(),p('p2')],{today})[0].ready,true);
 assert.deepEqual(enrollmentReadiness([worker('e1',{project_id:'p2'}),p(),p('p2')],{today})[0].projects.map(p=>p.id),['p2']);
});
test('missing number and missing project visible; zero placeholder and invalid coordinates rejected',()=>{
 assert.deepEqual(enrollmentReadiness([worker('e1',{phone:'',project_id:''})],{today})[0].issues,['missing_mobile','missing_project']);
 for(const x of [{latitude:''},{longitude:' '},{latitude:'91'},{radius:'0'},{latitude:0,longitude:0}])assert.equal(readyProjectFence(p('p1',x)),false);
 assert.equal(readyProjectFence(p('p1',{}, {status:'closed'})),false);
});
