import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('recent universal gold title overlay is removed while the original workspace theme remains active for all roles',()=>{
 const layout=read('../app/layout.tsx'),theme=read('../app/workspace-theme.css');
 assert.doesNotMatch(layout,/title-bars\.css/);
 assert.equal(existsSync(new URL('../app/title-bars.css',import.meta.url)),false);
 for(const file of ['globals.css','workspace-theme.css','professional-workspace.css'])assert.ok(layout.includes("import './"+file+"'"));
 assert.match(theme,/\.app \.workspace \.page-heading \{[^}]*background:#fff!important/);
});
test('finance tabs use green while distinct disclosure colors and company-local filters are preserved',()=>{
 const ui=read('../app/finance-disbursement.tsx');
 assert.match(ui,/\.finance-statements-heading\{[^}]*background:#f5eedc/);
 assert.match(ui,/\.finance-company-statement>\.finance-company-heading\{[^}]*background:#eaf3ec/);
 assert.match(ui,/\.finance-company-statement\[open\]>\.finance-company-heading\{background:#d2e6d6/);
 assert.match(ui,/background:mode===key\?'#234639':'#2f5847'/);
 assert.match(ui,/filterFinanceCompanyReview\(reviewGroup,companyQuery,companyKind\)/);
});

test('gold is restricted to the table column-header row in the shared screen styles, with readable dark text',()=>{
 const pro=read('../app/professional-workspace.css'),theme=read('../app/workspace-theme.css');
 assert.match(pro,/^\/\*[\s\S]*?\*\/\s*@media screen\s*\{/);
 assert.match(pro,/--pro-head:#e4c985/);
 assert.equal((pro.match(/var\(--pro-head\)/g)||[]).length,1);
 assert.match(pro,/table:not\(\.record-paper table,\.maskan-standard-paper table,\.cf-certificate table\) > thead > tr > th \{\s*background:var\(--pro-head\)!important; color:#3e2e12!important/);
 assert.match(theme,/\.app \.records \.table-wrap thead th,\.app \.dashboard-company-summary table thead th \{background:#e4c985!important;color:#3e2e12!important/);
 assert.doesNotMatch(pro,/data-role|user\.role|--window-title-fill/);
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
 assert.ok((lum('#e4c985')+.05)/(lum('#3e2e12')+.05)>=4.5);
});

test('recruitment and leave workspace reduces screen header bands without changing the other workspaces or print',()=>{
 const pro=read('../app/professional-workspace.css'),ui=read('../app/ui.tsx');
 const compact=pro.slice(pro.indexOf('/* Compact recruiting, return-to-work and leave workspace.'));
 const scope='#workspace-content:has(> nav[aria-label="تبويبات التعيين والمباشرة والإجازات"])';
 assert.ok(compact.startsWith('/* Compact recruiting'));
 assert.ok(compact.includes(scope+' > .page-heading'));
 assert.ok(compact.includes(scope+' > .toolbar'));
 assert.ok(compact.includes(scope+' > .panel.records > .panel-head'));
 assert.match(compact,/padding:6px 12px; margin-block-end:6px/);
 assert.match(compact,/padding:4px 6px!important; margin-block:0 6px!important/);
 assert.match(compact,/padding:5px 10px!important; margin:0!important/);
 assert.match(compact,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(compact,/@media screen and \(max-width:760px\)/);
 assert.doesNotMatch(compact,/display\s*:\s*none|visibility\s*:\s*hidden|text-overflow\s*:\s*ellipsis|@media print/);
 assert.match(ui,/leaveWorkspaceActive&&<nav className="panel" dir="rtl" aria-label="تبويبات التعيين والمباشرة والإجازات"/);
 assert.ok(ui.includes('دورة الاعتماد والصلاحيات'));
 assert.ok(ui.includes('عرض الموظفين واختيار رفع الطلب'));
 assert.ok(ui.includes('طباعة النموذج الرسمي'));
});
