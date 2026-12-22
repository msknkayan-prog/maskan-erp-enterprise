import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {payrollManagerOverview,payrollWaitingOwner,managerWaitingPayrollIds} from '../lib/manager-approval-groups.mjs';
test('waiting salaries follow current account, not stale sender or project manager, and occur in just one queue',()=>{
 const roster=[{id:'a',email:'a@example.invalid',name:'A'},{id:'b',email:'b@example.invalid',name:'B'}];
 const emails=new Set(roster.map(m=>m.email));
 const assigned={id:'assigned',current_employee_manager_email:' B@EXAMPLE.INVALID ',current_project_manager_email:'a@example.invalid',data:{manager_projects_sent_by:'a@example.invalid'}};
 const inherited={id:'inherited',data:{employee_id:'employee'}};
 const unassigned={id:'unassigned',current_employee_manager_email:'',current_project_manager_email:'a@example.invalid',data:{}};
 const inactive={id:'inactive',current_employee_manager_email:'inactive@example.invalid',data:{}};
 const sent={id:'sent',current_employee_manager_email:'b@example.invalid',data:{manager_projects_sent_by:'a@example.invalid',manager_projects_sent_at:'2026-12-22'}};
 const basket={id:'basket',data:{manager_projects_sent_by:'a@example.invalid'}};
 const waiting=[assigned,inherited,unassigned,inactive];
 const groups=payrollManagerOverview({roster,waiting,pending:[sent],basket:[basket],ownerFor:r=>r.current_employee_manager_email,waitingOwnerFor:r=>payrollWaitingOwner(r,{current_employee_manager_email:'a@example.invalid'},emails)});
 assert.deepEqual(groups.find(g=>g.sender==='b@example.invalid').waiting.map(r=>r.id),['assigned']);
 assert.deepEqual(groups.find(g=>g.sender==='a@example.invalid').waiting.map(r=>r.id),['inherited']);
 assert.deepEqual(groups.find(g=>g.sender==='a@example.invalid').pending.map(r=>r.id),['sent']);
 assert.deepEqual(groups.find(g=>!g.sender).waiting.map(r=>r.id),['unassigned','inactive']);
 assert.deepEqual(waiting.filter(r=>!managerWaitingPayrollIds(groups).has(r.id)).map(r=>r.id),['unassigned','inactive']);
 assert.equal(assigned.data.manager_projects_sent_at,undefined);
});
test('manager overview renders assigned waiting rows and register excludes only relocated rows',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/group\.waiting\.map\(row=>/);
 assert.match(ui,/managerWaitingIds=managerWaitingPayrollIds\(managerOverview\)/);
 assert.match(ui,/reviewRegisterRows=.*!managerWaitingIds\.has\(row\.id\)/);
 assert.match(ui,/waitingOwnerFor:row=>payrollWaitingOwner/);
});
