import test from 'node:test';
import assert from 'node:assert/strict';
import {isEmployeeAllocationEligible as eligible} from '../lib/employee-manager-scope.mjs';
test('allocation only includes active employees without effective suspension or termination',()=>{
 const today='2026-12-18',worker={id:'e',module:'employees',status:'active',data:{employment_status:'active'}};
 const check=(row,records=[])=>eligible(row,records,today);
 const event=(module,status,data={})=>({module,status,data:{employee_id:'e',...data}});
 assert.equal(check(worker),true);
 assert.equal(check({...worker,status:'draft'}),true);
 for(const s of ['inactive','suspended','terminated','excluded','غير نشط','موقوف','مفصول','مستبعد','on_leave',''])assert.equal(check({...worker,data:{employment_status:s}}),false);
 for(const flag of ['_deleted','_archived','excluded','_excluded'])assert.equal(check({...worker,data:{...worker.data,[flag]:true}}),false);
 assert.equal(check({...worker,data:{...worker.data,_manager_assignment_excluded:true}}),true); // unassigned active staff may be reassigned
 assert.equal(check(worker,[event('work_suspensions','approved',{start_date:'2026-12-18'})]),false);
 assert.equal(check(worker,[event('work_suspensions','approved',{start_date:'2026-12-19'})]),true);
 assert.equal(check(worker,[event('work_suspensions','completed',{start_date:'2026-12-10',resume_date:'2026-12-18'})]),true);
 assert.equal(check(worker,[event('work_suspensions','draft',{start_date:'2026-12-10'})]),true);
 assert.equal(check(worker,[event('terminations','completed',{date:'2026-12-17'})]),false);
 assert.equal(check(worker,[event('terminations','draft',{date:'2026-12-17'})]),true);
 assert.equal(check(worker,[event('work_suspensions','approved',{start_date:'2026-12-10',_deleted:true})]),true);
});
