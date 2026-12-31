import test from 'node:test';
import assert from 'node:assert/strict';
import {leaveDuesAdministrativeApproval,leaveDuesSaveRoute,leaveDuesPreparationQueue,leaveDuesFinanceStage} from '../lib/leave-dues-payment.mjs';
const director='gm@example.test',editor='finance@example.test',at='2026-12-05T10:00:00Z',now='2026-12-31T12:00:00Z';
const leave={id:'l1',module:'leave',company:'A',status:'approved',data:{leave_type:'annual',days:21,approval_tracking:{projects_director:{actor:director,at}}}};
test('reuse the recorded general-manager approval, not editor, on direct finance routing',()=>{
 const inheritedApproval=leaveDuesAdministrativeApproval(leave,director);
 assert.throws(()=>leaveDuesSaveRoute({requested:true,approvedLeave:true,canDirector:false,actor:editor,now,inheritedApproval}));
 const route=leaveDuesSaveRoute({requested:true,approvedLeave:true,canDirector:true,actor:director,now,inheritedApproval});
 assert.equal(route.status,'finance');
 assert.equal(route.approval.director_by,director);
 assert.equal(route.approval.director_at,at);
 assert.equal(route.approval.director_leave_id,leave.id);
 assert.equal(route.approval.director_source,'approved_leave');
 assert.equal(route.approval.submitted_by,director);
 assert.equal(route.approval.finance_at,undefined);
});
test('the latest verified final transition supplies historical approval evidence',()=>{
 const legacy={...leave,data:{}};
 assert.equal(leaveDuesAdministrativeApproval(legacy,director,{actor:director,at}).director_at,at);
 assert.equal(leaveDuesAdministrativeApproval(legacy,director,{actor:editor,at}),null);
 assert.equal(leaveDuesAdministrativeApproval(legacy,director),null);
});
test('pending, archived, deleted or missing authorization cannot inherit approval',()=>{
 for(const row of [{...leave,status:'hr'},{...leave,data:{...leave.data,_archived:true}},{...leave,data:{...leave.data,_deleted:true}},{...leave,data:{approval_tracking:{projects_director:{actor:editor,at}}}}]) assert.equal(leaveDuesAdministrativeApproval(row,director),null);
 assert.throws(()=>leaveDuesSaveRoute({requested:true,approvedLeave:false,canDirector:false,actor:editor,now,inheritedApproval:leaveDuesAdministrativeApproval(leave,director)}));
});
test('draft with original administrative approval is visible for general-manager preparation but not payment',()=>{
 const withProof={...leave,leave_dues_admin_approval:leaveDuesAdministrativeApproval(leave,director)};
 const draft={id:'d1',module:'leave_dues',company:'A',status:'draft',data:{leave_id:leave.id,net:6000}};
 assert.equal(leaveDuesPreparationQueue([withProof,draft])[0].leave.leave_dues_admin_approval.director_by,director);
 assert.equal(leaveDuesFinanceStage(draft),'');
 assert.equal(leaveDuesFinanceStage({...draft,status:'finance_approved'}),'approved');
});
