import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/payroll-workspace.css',import.meta.url),'utf8');
test('company payroll cards are inside a default-collapsed native disclosure with a separate employee register',()=>{
 const start=ui.indexOf('<details className="payroll-companies-disclosure">');
 const end=ui.indexOf('</details>\n {!cycleBatches.length?',start);
 assert.ok(start>=0&&end>start);
 const section=ui.slice(start,end);
 assert.match(section,/<summary className="payroll-companies-summary">/);
 assert.match(section,/مسيرات الشركات/);
 assert.match(section,/visibleCycleBatches\.length/);
 assert.match(section,/<div className="payroll-company-grid">/);
 assert.match(section,/visibleCycleBatches\.map/);
 assert.match(section,/فتح إدارة المسير/);
 assert.match(section,/معاينة ومراجعة المسير/);
 assert.ok(ui.indexOf("reviewSelectionBar(filteredPayrollRegister,'register')",end)>end);
});
test('payroll navigation tabs share the first green tone with a distinct selected indicator',()=>{
 assert.match(css,/--pw-tab:#234639/);
 assert.match(css,/\.payroll-workspace-tabs button \{[^}]*color:#fff; background:var\(--pw-tab\)/);
 assert.match(css,/\.payroll-workspace-tabs button\[aria-pressed="true"\] \{[^}]*background:var\(--pw-tab\)[^}]*box-shadow:inset 0 -3px 0/);
 assert.match(css,/\.payroll-companies-summary \{[^}]*background:var\(--pw-tab\)/);
 assert.match(ui,/aria-pressed=\{activePayrollPane===tab.id\}/);
});
