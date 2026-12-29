import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {financeFlowNavigation} from '../lib/finance-flow-navigation.mjs';
const source=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
test('a finance manager starts with pending review, then approved payroll, then the completed register',()=>{
 assert.equal(financeFlowNavigation({review:5,approved:22,bank:10,cash:15}).start,'review');
 const approved=financeFlowNavigation({review:0,approved:222,bank:69,cash:185,paid:0},'execution');
 assert.equal(approved.start,'execution');assert.equal(approved.startLabel,'ابدأ من سلة المعتمد للصرف');assert.match(approved.current.description,/اطبع كشف التحويل البنكي أو كشف تسليم الكاش/);
 assert.equal(financeFlowNavigation({paid:222},'paid').start,'paid');assert.match(financeFlowNavigation({paid:222},'paid').current.description,/سند الصرف النهائي/);
 assert.equal(financeFlowNavigation({},'review').hasWork,false);
});
test('bank and cash instructions document only completed real-world payments',()=>{
 const counts={approved:1,bank:1,cash:1};
 assert.match(financeFlowNavigation(counts,'bank').current.description,/بعد تنفيذ الحوالة خارج المنصة/);
 assert.match(financeFlowNavigation(counts,'cash').current.description,/توقيع الموظف/);
 assert.match(financeFlowNavigation(counts,'unpaid').current.description,/استلموا جزءًا منها/);
});
test('the RTL four-stage workflow contains parallel payment channels and a distinct follow-up button',()=>{
 const nav=source.slice(source.indexOf('<nav className="payroll-workspace-tabs finance-phase-tabs"'),source.indexOf('</nav>',source.indexOf('<nav className="payroll-workspace-tabs finance-phase-tabs"')));
 assert.equal((nav.match(/className="finance-flow-arrow"/g)||[]).length,3);
 assert.equal((nav.match(/className="finance-flow-step"/g)||[]).length,4);
 assert.match(nav,/dir="rtl"/);
 assert.ok(nav.indexOf("flowButton('review'")<nav.indexOf("flowButton('execution'")&&nav.indexOf("flowButton('execution'")<nav.indexOf("flowButton('bank'"));
 assert.match(nav,/className="finance-flow-channels"[^\n]*flowButton\('bank'[^\n]*flowButton\('cash'/);
 assert.ok(nav.indexOf("flowButton('cash'")<nav.indexOf("flowButton('paid'"));
 assert.doesNotMatch(nav,/setMode\('unpaid'\)/);
 assert.match(source,/className="finance-flow-followup"[^\n]*setMode\('unpaid'\)/);
 assert.match(source,/finance-flow-arrow\{transform:rotate\(-90deg\)/);
});
test('new shortcuts print only approved, eligible records and never trigger payment',()=>{
 const start=source.indexOf('aria-label="طباعة كشوف الصرف والانتقال للتوثيق"'),end=source.indexOf('توثّق كل طريقة صرف',start);
 const buttons=source.slice(start,end);
 assert.match(buttons,/canPrint&&<button/);assert.match(buttons,/groups.every\(g=>g.items.every\(i=>executionReady\(i.row\)\)\)/);
 assert.match(buttons,/onPrint\(groups,channel,true\)/);assert.match(buttons,/setMode\(channel\)/);
 assert.doesNotMatch(buttons,/onRecordChannel|onApprove|fetch\(/);
});
