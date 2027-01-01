import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {notificationRequestRows} from '../lib/notification-request-rows.mjs';
const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const layout=readFileSync(new URL('../app/layout.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/notifications-compact.css',import.meta.url),'utf8');
const start=ui.indexOf("{module==='notifications'&&notificationAccess");
const page=ui.slice(start,ui.indexOf("{module==='payroll_batches'",start));
test('notifications display one three-column request table, with exactly one row action and no separate panels',()=>{
 assert.ok(start>=0);
 assert.ok(page.includes('className="panel notifications-workspace"'));
 assert.equal((page.match(/<table>/g)||[]).length,1);
 assert.equal((page.match(/<th scope="col">/g)||[]).length,3);
 assert.ok(page.includes('<th scope="col">الطلب</th><th scope="col">نوع الطلب</th><th scope="col">الإجراء</th>'));
 assert.equal((page.match(/<button /g)||[]).length,1);
 assert.ok(page.includes('onClick={()=>openNotificationRequest(item)}'));
 for(const name of ['HealthInsuranceNotices','PayrollSubmissionNotices','DashboardFollowUp','notification-quick-panel','notification-finance-panel'])assert.ok(!page.includes(name),name);
 assert.ok(layout.includes("import './notifications-compact.css';"));
 assert.ok(css.includes('@media screen {'));
 assert.ok(css.includes('.app .workspace #workspace-content > .notifications-workspace {margin:0!important;padding:0!important;'));
 assert.ok(css.includes('@media screen and (max-width:760px)'));
});
test('the header count uses the same deduplicated rows and requests preserve authorization and existing review paths',()=>{
 for(const value of [
  "assignedDuesFinance&&permission(user||{},'salary_data','view')&&permittedRead(user||{},'leave_dues')",
  'requests:requestNotices',
  'finance:financeLeaveDuesNotices.filter(r=>requestMatchesCompany(r,company,requestRecordIndex,companies))',
  'preparations:leavePreparationAll.filter(item=>requestMatchesCompany(item.leave,company,requestRecordIndex,companies))',
  'const notificationCount=notificationRows.length',
  'openLeavePreparation(item.preparation)','openLeaveFinanceRecord(r);return;',
  'setPayrollManageBatchId(r.id);setModule(\'payroll\')',
  "setModule(r.module);setEdit({...r,data:{...r.data}})",
  'leaveRequestActions({...edit,module})'
 ]) assert.ok(ui.includes(value),value);
 assert.ok(page.includes('notificationRows.map(item=>'));
 assert.ok(page.includes('!notificationRows.length'));
});
test('request rows preserve distinct financial statements and deduplicate shared records across sources',()=>{
 const rec=(id,updated_at='2027-01-01')=>({id,updated_at});
 const leave=rec('leave'),finance=rec('dues1','2027-01-03'),returned=rec('dues2','2027-01-02'),regular=rec('regular','2027-01-04');
 const rows=notificationRequestRows({requests:[regular,finance,returned,leave,regular],finance:[finance],preparations:[{leave,dues:returned},{leave}]});
 assert.deepEqual(rows.map(x=>[x.record.id,x.kind]),[['regular','request'],['dues1','finance'],['dues2','preparation'],['leave','preparation']]);
 assert.deepEqual(notificationRequestRows(),[]);
});
test('reminders remain on the overview rather than counting as requests',()=>{
 const overviewStart=ui.indexOf("{module==='overview'&&(()=>");
 const overview=ui.slice(overviewStart,ui.indexOf("{assetWorkspaceActive&&assetTabs.length>0",overviewStart));
 for(const name of ['<HealthInsuranceNotices','<PayrollSubmissionNotices','<DashboardFollowUp'])assert.ok(overview.includes(name),name);
 assert.ok(overview.includes('notices={[]} showApprovals={false}'));
});
