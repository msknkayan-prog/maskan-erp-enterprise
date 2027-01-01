import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {requestInboxGroups,requestInboxMatchesStage,financeInboxHandoff} from '../lib/request-inbox-navigation.mjs';
import {singleFlight} from '../lib/mutation-single-flight.mjs';
import {pendingInboxOpen} from '../lib/resignation-settlement.mjs';
const row=(id,module,status,data={})=>({id,module,status,data});
test('authorized pending requests are placed once in ordered windows, preserving direct notice filters',()=>{
 const rows=[row('f','payroll_batches','finance_review'),row('p','leave','projects_director'),row('h','leave','hr'),row('m','payroll_batches','manager_review'),row('d','leave','draft'),row('a','scheduled_deductions','draft'),row('r','leave','returned'),row('p2','payroll_batches','projects_review')];
 const groups=requestInboxGroups([...rows,rows[0]]);
 assert.deepEqual(groups.map(g=>g.id),['preparation','manager','projects','hr','finance','other']);
 assert.deepEqual(groups.map(g=>g.records.map(r=>r.id)),[['d','r'],['m'],['p','a','p2'],['h'],['f'],[]]);
 assert.equal(requestInboxMatchesStage(rows[0],'group:finance'),true);
 assert.equal(requestInboxMatchesStage(rows[0],'finance_review'),true);
 assert.equal(requestInboxMatchesStage(rows[0],'group:manager'),false);
 assert.equal(requestInboxMatchesStage(rows[0],''),true);
});
test('dual-role finance officer sees only finance handoffs, not earlier approval stages or closed rows',()=>{
 for(const m of ['advances','leave_dues','settlements','resignations','leave']){
  assert.equal(financeInboxHandoff(row('a',m,'finance')),true,m);
  assert.equal(financeInboxHandoff(row('a',m,'projects_director')),false,m);
  assert.equal(financeInboxHandoff(row('a',m,'paid')),false,m);
 }
 assert.equal(financeInboxHandoff(row('a','payroll_batches','finance_review')),true);
 assert.equal(financeInboxHandoff(row('a','payroll_batches','projects_review')),false);
 assert.equal(financeInboxHandoff(row('a','leave_dues','finance',{_archived:true})),false);
 assert.equal(financeInboxHandoff(row('a','scheduled_deductions','approved',{finance_approval_at:'done'})),false);
 // Approved payment records remain dedicated to their financial registers.
 assert.equal(pendingInboxOpen(row('a','advances','approved')),false);
 assert.equal(pendingInboxOpen(row('a','leave_dues','finance_approved')),false);
});
test('identical concurrent saves/approvals send exactly one request; other endpoints or revisions remain independent',async()=>{
 const map=new Map();let calls=0;let finish;
 const work=()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
 const first=singleFlight(map,'erp',{id:'a',revision:2,action:'transition'},work);
 const second=singleFlight(map,'erp',{id:'a',revision:2,action:'transition'},work);
 assert.equal(first,second);
 const other=singleFlight(map,'payroll-cycle',{id:'a',revision:2,action:'transition'},()=>{calls++;return 2;});
 const revised=singleFlight(map,'erp',{id:'a',revision:3,action:'transition'},()=>{calls++;return 3;});
 await Promise.resolve();assert.equal(calls,3);finish({ok:true});
 assert.deepEqual(await Promise.all([first,second,other,revised]),[{ok:true},{ok:true},2,3]);
 assert.equal(map.size,0);
 await assert.rejects(singleFlight(map,'erp',{id:'a'},()=>{throw Error('network');}),/network/);
 assert.equal(map.size,0);
 assert.equal(await singleFlight(map,'erp',{id:'a'},()=>true),true);
});
test('workspace applies the same stage filter to authorized rows and coalesces concurrent requests',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/allPendingRequestRows=rows\.filter\(requestVisibleInInbox\)\.filter\(r=>accessiblePendingTypes\.includes\(r\.module\)/);
 assert.match(ui,/isRequestFinanceActor\(user\)&&financeInboxHandoff\(r\)/);
 assert.match(ui,/requestInboxMatchesStage\(r,pendingStage\)/);
 assert.match(ui,/requestInboxGroups\(adminApprovalRows\.filter/);
 assert.match(ui,/aria-label="تسلسل الاعتمادات"/);
 assert.match(ui,/singleFlight\(inFlightMutations.current,'erp',body/);
 assert.match(ui,/signal\?execute\(\):singleFlight\(inFlightMutations.current,'payroll-cycle',payload/);
});

import {headerNotificationState} from '../lib/notification-status.mjs';
test('header notification indicator is red for pending, green only for a verified zero, and unknown before synchronization',()=>{
 assert.equal(headerNotificationState(6,{synced:true}),'pending');
 assert.equal(headerNotificationState(1,{synced:true}),'pending');
 assert.equal(headerNotificationState(0,{synced:true}),'clear');
 assert.equal(headerNotificationState(0,{}),'checking');
 assert.equal(headerNotificationState(0,{synced:true,loading:true}),'checking');
 assert.equal(headerNotificationState(0,{synced:true,error:true}),'checking');
 assert.equal(headerNotificationState(0,{synced:true,syncWarning:true}),'checking');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.match(ui,/className="notification-status-button" data-status=\{notificationHeaderStatus\}/);
 assert.match(css,/notification-status-button\[data-status="pending"\] \{\s*--notice-bg:#b4232c/);
 assert.match(css,/notification-status-button\[data-status="clear"\] \{\s*--notice-bg:#176c4a/);
});

test('all roles use the top notification button rather than duplicate sidebar entries, without losing review routes',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const nav=ui.slice(ui.indexOf('const navigationGroups=['),ui.indexOf('<div className="workspace"><header>'));
 assert.ok(nav.length>0);
 assert.doesNotMatch(nav,/key:'pending_requests'/);
 assert.doesNotMatch(nav,/key:'notifications'/);
 assert.match(nav,/'notifications','pending_requests'\]\.includes\(k\)/);
 assert.match(ui,/className="notification-status-button"[\s\S]{0,600}setModule\('notifications'\)/);
 assert.match(ui,/\['طلبات تنتظر إجراء',outstandingApprovals,'لا تشمل المسودات',FileText,'notifications'\]/);
 assert.match(ui,/target==='notifications'\?\(setRequestNoticeOpen\(true\),setModule\('notifications'\)\)/);
 assert.match(ui,/const openNoticeInbox=/);
 assert.match(ui,/module==='pending_requests'&&<section/);
});

test('overview puts the executive summary immediately after the page heading, folds detail sections and isolates compact styles',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/dashboard-compact.css',import.meta.url),'utf8');
 const layout=readFileSync(new URL('../app/layout.tsx',import.meta.url),'utf8');
 const main=ui.indexOf('<main id="workspace-content"');
 const overview=ui.indexOf("{module==='overview'&&(()=>",main);
 const assetNav=ui.indexOf("{assetWorkspaceActive&&assetTabs.length>0",main);
 const headingEnd=ui.indexOf('</select></div></div>',main)+'</select></div></div>'.length;
 assert.ok(main>=0&&overview>main&&assetNav>overview);
 assert.equal(ui.slice(headingEnd,overview).trim(),'');
 const start=ui.indexOf('return <div dir="rtl" className="executive-dashboard">',overview);
 const end=ui.indexOf("})()}",ui.indexOf('المؤشرات للعرض فقط',start));
 const page=ui.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(page,/className="executive-dashboard">\s*<DashboardFold title="الملخص التنفيذي"[^\n]*defaultOpen/);
 for(const name of ['أعداد الموظفين حسب الوظيفة والشركة','ملخص الشركات والموظفين والكفالة','ملخص رواتب كل شركة'])assert.ok(page.includes('<DashboardFold title="'+name+'"'),name);
 assert.ok(page.includes('{renderAssetRenewal(true)}'));
 assert.ok(ui.includes('{assetWorkspaceActive&&renderAssetRenewal(false)}'));
 assert.doesNotMatch(ui,/\{\(module==='overview'\|\|assetWorkspaceActive\)&&/);
 assert.match(ui,/function DashboardFold\([\s\S]{0,700}<details[\s\S]{0,400}<summary className="dashboard-fold-summary"/);
 assert.match(css,/details\[open\] > \.dashboard-fold-summary \.dashboard-fold-mark::before/);
 assert.match(css,/@media screen/);
 assert.ok(layout.includes("import './dashboard-compact.css';"));
});

test('executive metric cards use the charcoal finance palette and retain their colored icons',()=>{
 const css=readFileSync(new URL('../app/dashboard-compact.css',import.meta.url),'utf8');
 assert.match(css,/\.overview-metrics \.metric-tile \{\s*background:#1b1b1c!important;color:#ffffff!important/);
 assert.match(css,/\.metric-tile :is\(\.metric-label,strong\) \{\s*color:#ffffff!important/);
 assert.match(css,/\.metric-tile > small \{\s*color:#e4e1da!important/);
 assert.match(css,/\.metric-tile \.metric-icon \{\s*background:var\(--tint\)!important;color:var\(--tone\)!important/);
});

test('sidebar font is bundled and the refined menu keeps accessible RTL labels and gold selection',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/sidebar-theme.css',import.meta.url),'utf8');
 const layout=readFileSync(new URL('../app/layout.tsx',import.meta.url),'utf8');
 for(const weight of ['Regular','Bold']){
  const font=readFileSync(new URL('../public/fonts/NotoSansArabic-'+weight+'.woff',import.meta.url));
  assert.equal(font.subarray(0,4).toString(),'wOFF');
  assert.ok(font.length>50000);
  assert.ok(css.includes('/fonts/NotoSansArabic-'+weight+'.woff'));
 }
 assert.match(readFileSync(new URL('../public/fonts/OFL-NotoSansArabic.txt',import.meta.url),'utf8'),/SIL OPEN FONT LICENSE/);
 assert.match(css,/--sidebar-font:"Maskan Sidebar Arabic"/);
 assert.match(css,/\.platform-sidebar :is\(button,input,a,span,small,b,strong\)/);
 assert.match(css,/\.platform-sidebar .*?\.platform-nav-text \{\s*font-size:13px!important;line-height:1.5!important/);
 assert.match(css,/\.nav\[data-nav-key\]\.active \{\s*background:#e8d1a3!important/);
 assert.ok(layout.includes("import './sidebar-theme.css';"));
 assert.match(ui,/aria-label="البحث في التبويبات المتاحة"/);
 assert.match(ui,/aria-expanded=\{open\}/);
});
