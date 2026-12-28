import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('recent universal gold title overlay is removed while the original workspace theme remains active for all roles',()=>{
 const layout=read('../app/layout.tsx'),theme=read('../app/workspace-theme.css');
 assert.doesNotMatch(layout,/title-bars\.css/);
 assert.equal(existsSync(new URL('../app/title-bars.css',import.meta.url)),false);
 for(const file of ['globals.css','workspace-theme.css','professional-workspace.css','olive-heading-theme.css'])assert.ok(layout.includes("import './"+file+"'"));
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

test('olive screen table headers are compact, high-contrast and framed, leaving print and body status styling independent',()=>{
 const pro=read('../app/professional-workspace.css'),theme=read('../app/workspace-theme.css'),css=read('../app/globals.css');
 assert.match(pro,/^\/\*[\s\S]*?\*\/\s*@media screen\s*\{/);
 assert.match(pro,/--pro-head:#586744; --pro-head-text:#fffef5; --pro-head-edge:#34432a/);
 assert.match(theme,/\.app \.records \.table-wrap thead th,\.app \.dashboard-company-summary table thead th \{background:#586744!important;color:#fffef5!important/);
 const olive=pro.slice(pro.indexOf('/* Olive screen register headers:'));
 assert.match(olive,/@media screen\s*\{/);
 assert.ok(olive.includes('.members-table-scroll'));
 assert.match(olive,/border:1px solid #a6af98!important/);
 assert.match(olive,/border-block-start:1px solid var\(--pro-head-edge\)!important/);
 assert.match(olive,/border-block-end:2px solid var\(--pro-head-edge\)!important/);
 assert.match(olive,/border-start-start-radius:7px/);
 assert.match(olive,/border-start-end-radius:7px/);
 assert.ok(olive.includes('.cf-certificate table'));
 assert.ok(olive.includes('.maskan-standard-paper table'));
 assert.doesNotMatch(olive,/> tbody|@media print|data-role|user\.role/);
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
 for(const tone of ['#586744','#435536','#62734e','#536542','#455437','#5d6d46']){
   assert.ok((lum('#fffef5')+.05)/(lum(tone)+.05)>=4.5);
   assert.ok(pro.includes(tone)||css.includes(tone));
 }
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

test('olive title strips cover the page, section, modal, payroll, contract, finance and sidebar headers across roles, while print and status stay separate',()=>{
 const layout=read('../app/layout.tsx'),style=read('../app/olive-heading-theme.css');
 assert.ok(layout.indexOf("import './olive-heading-theme.css'")>layout.indexOf("import './professional-workspace.css'"));
 assert.match(style,/@media screen\s*\{/);
 for(const name of ['page-heading','panel-head','modal-head','members-head','payroll-workspace-head','payroll-pane-heading','payroll-preview-head','cf-head','cf-register-head','cf-claim-intro','finance-company-heading','platform-group-toggle','pc-controls'])assert.ok(style.includes('.'+name),name);
 assert.match(style,/--maskan-title-bg:#586744; --maskan-title-text:#fffef5; --maskan-title-border:#34432a/);
 assert.match(style,/border-radius:9px!important/);
 assert.ok(style.includes('.pc-paper *'));assert.ok(style.includes('.maskan-standard-paper *'));
 assert.doesNotMatch(style,/@media print|> tbody|data-role|user\.role/);
 assert.ok(style.includes('button:not(.primary)'));
});
