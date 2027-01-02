import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {requestApprovalStages,requestStageView,requestStageTimestamp} from '../lib/request-approval.mjs';

const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
const stageKinds=status=>requestApprovalStages.map(stage=>requestStageView({module:'leave',status,data:{}},stage.id).kind);
test('the original leave approval sequence retains the three authorized stages in order',()=>{
 assert.deepEqual(requestApprovalStages.map(stage=>stage.id),['project_manager','projects_director','hr']);
 assert.deepEqual(stageKinds('draft'),['waiting','future','future']);
 assert.deepEqual(stageKinds('project_manager'),['waiting','future','future']);
 assert.deepEqual(stageKinds('projects_director'),['done','waiting','future']);
 assert.deepEqual(stageKinds('hr'),['done','done','waiting']);
 assert.deepEqual(stageKinds('approved'),['done','done','done']);
});
test('returned and rejected requests show the existing tracking state and real timestamps',()=>{
 const row={module:'leave',status:'project_manager',data:{return_review:{to:'project_manager',reason:'تصحيح الطلب'}}};
 assert.equal(requestStageView(row,'project_manager').kind,'returned');
 assert.deepEqual(stageKinds('rejected'),['stopped','stopped','stopped']);
 assert.equal(requestStageTimestamp({module:'leave',data:{approval_tracking:{projects_director:{at:'2027-01-02T10:25:00Z'}}}},'projects_director'),'2027-01-02T10:25:00Z');
 assert.equal(requestStageTimestamp({module:'leave',data:{}},'hr'),'');
});
test('both leave register row types show the original read-only approval sequence beside status',()=>{
 assert.match(ui,/<th className="leave-approval-sequence-col">تسلسل الاعتماد<\/th>/);
 assert.match(ui,/<td className="leave-approval-sequence-col"><LeaveApprovalSequence row=\{item.leave\}/);
 assert.match(ui,/<td className="leave-approval-sequence-col"><LeaveApprovalSequence row=\{row\}/);
 const component=ui.slice(ui.indexOf('function LeaveApprovalSequence('),ui.indexOf('function download('));
 assert.match(component,/row.status==='historical_consumed'/);
 assert.match(component,/<ApprovalCompactStrip row=\{row\}[^\n]*showDates=\{true\} approvable=\{false\} canFinance=\{false\}/);
 assert.match(ui,/showDates&&current.kind==='done'&&stamp/);
 assert.match(ui,/className="leave-stage-actions"/);
 assert.doesNotMatch(component,/<button|transition\(/);
 assert.match(css,/leave-register-horizontal th:nth-child\(8\)\{width:18%!important\}/);
 assert.match(css,/\.leave-approval-sequence\{max-width:100%;overflow-x:auto/);
});
