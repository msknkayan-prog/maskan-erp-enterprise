import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const layout=readFileSync(new URL('../app/layout.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/notifications-compact.css',import.meta.url),'utf8');
const start=ui.indexOf("{module==='notifications'&&notificationAccess");
const page=ui.slice(start,ui.indexOf("{module==='overview'",start));
test('notification layout is scoped and compact on screen only',()=>{
 assert.ok(start>=0);
 assert.ok(page.includes('className="notifications-workspace"'));
 assert.ok(layout.includes("import './notifications-compact.css';"));
 assert.ok(css.includes('@media screen {'));
 assert.ok(css.includes('.app .workspace #workspace-content > .notifications-workspace > .panel {margin:0!important;padding:8px 11px!important;'));
 assert.ok(css.includes('display:grid;gap:8px;'));
 assert.ok(css.includes('@media screen and (max-width:760px)'));
 assert.ok(css.includes('.notification-finance-actions {display:flex;'));
 assert.ok(css.includes('.follow-up-options {grid-column:2;grid-row:1;'));
});
test('notification presentation retains permissions, counts and action routes',()=>{
 for(const value of [
  "assignedDuesFinance&&permittedRead(user||{},'leave_dues')&&permission(user||{},'salary_data','view')",
  'financeLeaveDuesNotices.length','setLeaveFinanceSelection(stage)', "setLeaveFinanceSelection('paid')",
  '<HealthInsuranceNotices','<PayrollSubmissionNotices','<DashboardFollowUp',
  "onReturn={permittedWrite(user||{},'returns')", 'requestNotices.slice(0,30)',
  'leaveRequestActions(r)','terminationAction(r)','warningActions(r)','openNoticeInbox(null)'
 ]) assert.ok(page.includes(value),value);
});
