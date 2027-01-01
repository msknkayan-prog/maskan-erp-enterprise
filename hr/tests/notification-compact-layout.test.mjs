import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {notificationRequestRows,notificationFinancePhase} from '../lib/notification-request-rows.mjs';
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
  "financeOwner:Boolean(isRequestFinanceActor(user)&&String(user?.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email)",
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
 const rows=notificationRequestRows({financeOwner:true,requests:[regular,finance,returned,leave,regular],finance:[finance],preparations:[{leave,dues:returned},{leave}]});
 assert.deepEqual(rows.map(x=>[x.record.id,x.kind]),[['regular','request'],['dues1','finance'],['dues2','preparation'],['leave','preparation']]);
 assert.deepEqual(notificationRequestRows(),[]);
});
test('reminders remain on the overview rather than counting as requests',()=>{
 const overviewStart=ui.indexOf("{module==='overview'&&(()=>");
 const overview=ui.slice(overviewStart,ui.indexOf("{assetWorkspaceActive&&assetTabs.length>0",overviewStart));
 for(const name of ['<HealthInsuranceNotices','<PayrollSubmissionNotices','<DashboardFollowUp'])assert.ok(overview.includes(name),name);
 assert.ok(overview.includes('notices={[]} showApprovals={false}'));
});

test('finance referrals disappear only from the submitting managers notification register',()=>{
 const rec=(id,module,status,data={})=>({id,module,status,data});
 const forwarded=[
  rec('dues','leave_dues','finance'),rec('legacy-dues','leave_dues','approved'),
  rec('payout','leave_dues','finance_approved'),rec('loan','advances','approved'),
  rec('deduction','scheduled_deductions','approved'),rec('payroll','payroll_batches','finance_review'),
  rec('payroll-pay','payroll_batches','finance_approved'),rec('settlement','settlements','finance'),
  rec('termination','terminations','finance'),rec('resignation','resignations','finance'),
  rec('legacy-leave','leave','finance')
 ];
 const returned=rec('returned','leave_dues','returned',{submitted_at:'2027-01-01',finance_notified_at:'2027-01-01'});
 const reopened=rec('reopened','leave_dues','draft',{submitted_at:'2027-01-01'});
 const approvedLeave=rec('leave','leave','approved');
 const pendingManager=rec('manager','leave','project_manager');
 const completed=[rec('paid','leave_dues','paid'),rec('documented','leave_dues','finance_approved',{payment_receipt:{id:'receipt'}}),rec('paid-loan','advances','approved',{paid_at:'2027-01-01'}),rec('documented-deduction','scheduled_deductions','approved',{finance_approval_at:'2027-01-01'})];
 const snapshot=JSON.stringify(forwarded);
 const manager=notificationRequestRows({requests:[...forwarded,...completed,returned,reopened,pendingManager],finance:[forwarded[0]],preparations:[{leave:approvedLeave,dues:forwarded[0]},{leave:approvedLeave,dues:returned}]});
 assert.deepEqual(manager.map(i=>i.record.id).sort(),['manager','reopened','returned']);
 assert.equal(manager.find(i=>i.record.id==='returned').kind,'preparation');
 const finance=notificationRequestRows({financeOwner:true,requests:[...forwarded,...completed],finance:[forwarded[0]],preparations:[{leave:approvedLeave,dues:forwarded[0]}]});
 assert.deepEqual(finance.map(i=>i.record.id).sort(),forwarded.map(i=>i.id).sort());
 assert.equal(finance.find(i=>i.record.id==='dues').kind,'finance');
 assert.equal(JSON.stringify(forwarded),snapshot);
 assert.equal(notificationFinancePhase(approvedLeave),'');
 assert.equal(notificationFinancePhase(returned),'');
 assert.equal(notificationFinancePhase(reopened),'');
});
