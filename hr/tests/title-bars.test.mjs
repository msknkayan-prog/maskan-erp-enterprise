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
test('finance tabs use neutral surfaces while distinct disclosure accents and company-local filters are preserved',()=>{
 const ui=read('../app/finance-disbursement.tsx');
 assert.match(ui,/\.finance-statements-heading\{[^}]*background:#f5f7f6/);
 assert.match(ui,/\.finance-company-statement>\.finance-company-heading\{[^}]*background:#fff/);
 assert.match(ui,/\.finance-company-statement\[open\]>\.finance-company-heading\{background:#edf3ee/);
 assert.match(ui,/\.finance-flow-step \.finance-flow-button\[aria-pressed="true"\]\{[^}]*background:#e8d6ac;color:#493920/);
 assert.match(ui,/filterFinanceCompanyReview\(reviewGroup,companyQuery,companyKind\)/);
});

test('neutral screen table headers are compact, high-contrast and framed, leaving print and body status styling independent',()=>{
 const pro=read('../app/professional-workspace.css'),theme=read('../app/workspace-theme.css'),css=read('../app/globals.css');
 assert.match(pro,/^\/\*[\s\S]*?\*\/\s*@media screen\s*\{/);
 assert.match(pro,/--pro-head:#f5f7f6; --pro-head-text:#263b32; --pro-head-edge:#dce4df/);
 assert.match(theme,/\.app \.records \.table-wrap thead th,\.app \.dashboard-company-summary table thead th \{background:#f5f7f6!important;color:#263b32!important/);
 const olive=pro.slice(pro.indexOf('/* Olive screen register headers:'));
 assert.match(olive,/@media screen\s*\{/);
 assert.ok(olive.includes('.members-table-scroll'));
 assert.match(olive,/border:1px solid #dce4df!important/);
 assert.match(olive,/border-block-start:1px solid var\(--pro-head-edge\)!important/);
 assert.match(olive,/border-block-end:2px solid var\(--pro-head-edge\)!important/);
 assert.match(olive,/border-start-start-radius:7px/);
 assert.match(olive,/border-start-end-radius:7px/);
 assert.ok(olive.includes('.cf-certificate table'));
 assert.ok(olive.includes('.maskan-standard-paper table'));
 assert.doesNotMatch(olive,/> tbody|@media print|data-role|user\.role/);
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
 for(const tone of ['#f5f7f6','#eff3f0','#f0f4f1']){
   assert.ok((lum(tone)+.05)/(lum('#263b32')+.05)>=4.5);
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

test('wide title surfaces are unfilled across roles while compact table and sidebar titles, print and status stay separate',()=>{
 const layout=read('../app/layout.tsx'),style=read('../app/olive-heading-theme.css');
 assert.ok(layout.indexOf("import './olive-heading-theme.css'")>layout.indexOf("import './professional-workspace.css'"));
 assert.match(style,/@media screen\s*\{/);
 for(const name of ['page-heading','panel-head','modal-head','members-head','payroll-workspace-head','payroll-pane-heading','payroll-preview-head','cf-head','cf-register-head','cf-claim-intro','finance-company-heading','platform-group-toggle','pc-controls'])assert.ok(style.includes('.'+name),name);
 assert.match(style,/--maskan-title-bg:#343236; --maskan-title-text:#ffffff; --maskan-title-border:#68666a/);
 assert.match(style,/--maskan-main-title-bg:transparent; --maskan-main-title-border:#dfd1b8; --maskan-heading-ink:#38363a/);
 assert.match(style,/background:var\(--maskan-main-title-bg\)!important;\s*color:var\(--maskan-heading-ink\)!important;\s*border:0!important;\s*border-bottom:1px solid var\(--maskan-main-title-border\)!important/);
 assert.match(style,/\.project-register-caption \{background:transparent!important;color:var\(--maskan-heading-ink\)!important/);
 assert.match(style,/background:transparent!important;box-shadow:none!important;[\s\S]*?border-radius:0!important;border:0!important;border-bottom:1px solid var\(--maskan-main-title-border\)!important/);
 assert.ok(style.includes('.pc-paper *'));assert.ok(style.includes('.maskan-standard-paper *'));
 assert.doesNotMatch(style,/@media print|> tbody|data-role|user\.role/);
 assert.ok(style.includes('button:not(.primary)'));
});

test('payroll manager disclosures stay light while main headings remain unfilled and selection stays visible',()=>{
 const style=read('../app/olive-heading-theme.css'),payroll=read('../app/payroll-workspace.css'),finance=read('../app/finance-disbursement.tsx');
 assert.match(style,/details\.payroll-manager-card > summary \{background:#fff!important;border:1px solid #dedfdd!important/);
 assert.match(style,/\.finance-statements-heading,\.payroll-companies-summary\) \{\s*background:#fff!important/);
 assert.match(style,/details\[open\]:is\(\.finance-company-statement,\.finance-statement-list,\.payroll-companies-disclosure\) > :is\(\.finance-company-heading,\.finance-statements-heading,\.payroll-companies-summary\) \{\s*background:#fff!important;border-inline-start-color:var\(--maskan-accent\)!important/);
 assert.match(style,/\.finance-company-heading \.finance-company-title > span \{\s*color:var\(--maskan-control-ink\)!important/);
 assert.doesNotMatch(style,/details\.payroll-manager-card > summary \{background:var\(--maskan-title-bg\)/);
 assert.match(style,/\.app \.platform-sidebar \{background:#fff!important;color:#263b32!important/);
 assert.match(payroll,/color:var\(--pw-ink\); background:#fff;/);
 assert.match(payroll,/button\[aria-pressed="true"\] \{background:var\(--pw-tab\); color:var\(--pw-ink\)/);
 assert.match(finance,/\.finance-flow-step \.finance-flow-button\[aria-pressed="true"\]\{[^}]*background:#e8d6ac;color:#493920/);
 assert.doesNotMatch(style,/--maskan-title-bg:#586744/);
});

test('dashboard requests awaiting action and other workspace tabs share the same muted-gold selection with readable text',()=>{
 const style=read('../app/olive-heading-theme.css'),workspace=read('../app/workspace-theme.css');
 assert.match(workspace,/\.app \.follow-up-options button\[aria-pressed=true\] \{background:var\(--maskan-tab-active,#e8d6ac\)!important/);
 assert.match(style,/--maskan-tab-active:#e5c68e; --maskan-tab-ink:#493920; --maskan-tab-border:#b58c4f/);
 assert.match(style,/\.follow-up-options,\.payroll-workspace-tabs,\.finance-phase-tabs,\.project-register-nav,\.cf-workspace-nav/);
 assert.match(style,/button:is\(\[aria-pressed="true"\],\[aria-expanded="true"\],\[aria-current="page"\],\.active,\.primary\):not\(:disabled\):not\(\.danger-action\)/);
 assert.match(style,/background:var\(--maskan-tab-active\)!important;color:var\(--maskan-tab-ink\)!important/);
 assert.match(style,/\.finance-company-metrics>div \{\s*background:#fff!important/);
 assert.match(style,/\.follow-up-options,\.payroll-workspace-tabs,\.finance-phase-tabs\) button\[aria-pressed="true"\]/);
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
 for(const [bg,fg] of [['#f5f1e8','#363329'],['#e8d6ac','#493920'],['#fffaf0','#493920']])assert.ok((lum(bg)+.05)/(lum(fg)+.05)>=4.5);
});

test('sidebar group labels and table title bars share light charcoal with white text, while light controls retain dark ink',()=>{
 const style=read('../app/olive-heading-theme.css');
 assert.match(style,/--maskan-title-bg:#343236; --maskan-title-text:#ffffff; --maskan-title-border:#68666a; --maskan-title-muted:#efedee/);
 assert.match(style,/--maskan-control-ink:#363329; --maskan-control-border:#e0d6c2/);
 assert.match(style,/\.app \.platform-sidebar \.platform-group-toggle,[\s\S]*?background:var\(--maskan-title-bg\)!important;color:var\(--maskan-title-text\)!important/);
 assert.match(style,/\.app \.workspace \.records \.table-wrap thead th,[\s\S]*?background:var\(--maskan-title-bg\)!important;color:var\(--maskan-title-text\)!important/);
 assert.match(style,/--pro-head:var\(--maskan-title-bg\); --pro-head-text:var\(--maskan-title-text\)/);
 assert.match(style,/background:var\(--maskan-tab-bg\)!important;color:var\(--maskan-control-ink\)!important/);
 assert.match(style,/\.finance-company-metrics>div :is\(strong,small,b\) \{\s*color:var\(--maskan-control-ink\)!important/);
 assert.match(style,/\.platform-group-toggle:hover \{background:var\(--maskan-title-hover\)!important/);
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
 for(const [bg,fg] of [['#343236','#ffffff'],['#343236','#efedee'],['#454349','#efedee'],['#ffffff','#363329']]){
  const [a,b]=[lum(bg),lum(fg)].sort((x,y)=>y-x);assert.ok((a+.05)/(b+.05)>=4.5);
 }
});


test('larger branded logos are fitted on the left in payroll prints, bank and cash statements, vouchers and personnel letterheads',()=>{
 const ui=read('../app/ui.tsx'),finance=read('../lib/finance-disbursement.mjs'),print=read('../app/adaptive-print.css');
 assert.match(ui,/order:2;margin-inline-start:auto;width:34mm;height:25mm;flex:0 0 34mm;object-fit:contain/);
 assert.match(ui,/grid-template-columns:minmax\(0,1fr\) auto 36mm/);
 assert.match(ui,/grid-column:3;grid-row:1;justify-self:end;width:36mm;height:25mm;object-fit:contain/);
 assert.match(ui,/order:2;margin-inline-start:auto;flex:0 0 34mm;width:34mm;height:25mm;object-fit:contain/);
 assert.equal((finance.match(/header :is\(img,canvas\)\[data-print-brand="logo"\]\{order:2;margin-inline-start:auto;flex:0 0 36mm;width:36mm;height:25mm;object-fit:contain/g)||[]).length,2);
 assert.match(finance,/\[data-print-brand="logo"\]\{order:2;margin-inline-start:auto;width:34mm;height:25mm;object-fit:contain/);
 assert.match(print,/width:34mm!important;height:25mm!important;flex:0 0 34mm!important/);
 assert.match(ui,/prepareBrandedPrintWindow\(w,\{logoCache:printLogoCache/);
});


test('screen title text is bold gold, without tinting wide title strips, controls, table headers or printed papers',()=>{
 const style=read('../app/olive-heading-theme.css'),section=style.slice(style.indexOf('/* Bold gold heading text only.'),style.indexOf('/* Main and secondary window title hierarchy:'));
 assert.match(style,/--maskan-heading-accent:#80581f/);
 assert.match(section,/@media screen\s*\{/);
 assert.match(section,/:is\(h1,h2,h3,h4\)/);
 assert.match(section,/color:var\(--maskan-heading-accent\)!important;\s*font-weight:800!important/);
 assert.match(section,/\.overview-heading :is\(h1,\.workspace-term\)/);
 for(const exclusion of ['table *','button *','nav *','.record-paper *','.maskan-standard-paper *','[role="alert"] *','[role="status"] *'])assert.ok(section.includes(exclusion), exclusion);
 assert.doesNotMatch(section,/background:|@media print/);
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
 for(const bg of ['#ffffff','#f5f7f6','#f2f2f2'])assert.ok((lum(bg)+.05)/(lum('#80581f')+.05)>=4.5);
});


test('gold and charcoal corporate palette applies to screen chrome only and retains semantic controls',()=>{
 const style=read('../app/olive-heading-theme.css'),section=style.slice(style.indexOf('/* Corporate palette:'),style.indexOf('/* Bold gold heading text only.'));
 assert.match(section,/--maskan-brand-surface:#ffffff;--maskan-brand-line:#dfe1e4;--maskan-brand-gold:#c49b5e/);
 assert.match(section,/\.app \.workspace > header \{background:#fff!important;border-bottom:2px solid var\(--maskan-brand-gold\)/);
 assert.match(section,/button\.primary:not\(:disabled,\.danger-action,\.danger,\.success/);
 assert.ok(section.includes('.record-paper *')&&section.includes('.maskan-standard-paper *')&&section.includes('[role="alert"] *'));
 assert.doesNotMatch(section,/@media print|> tbody|status-badge\s*\{/);
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
 for(const [bg,fg] of [['#c49b5e','#2b2520'],['#d3ab70','#2b2520'],['#e5c68e','#493920'],['#343236','#ffffff'],['#ffffff','#80581f']]){const [a,b]=[lum(bg),lum(fg)].sort((a,b)=>b-a);assert.ok((a+.05)/(b+.05)>=4.5);}
});


test('screen fonts are larger on the workspace and mobile menu, but print preview keeps its original sizes',()=>{
 const style=read('../app/olive-heading-theme.css'),part=style.slice(style.indexOf('/* Readable screen typography'),style.indexOf('/* Bold gold heading text only.'));
 assert.match(part,/\.app \{--maskan-body-font-size:14px;--maskan-heading-font-size:16px/);
 assert.match(part,/\.record-paper,\.maskan-standard-paper[\s\S]*?--maskan-body-font-size:13px;--maskan-heading-font-size:14px/);
 assert.match(part,/\.platform-nav-items \.nav,\.platform-nav-text[\s\S]*?font-size:15px!important/);
 assert.match(part,/@media \(max-width:760px\)[\s\S]*?font-size:16px!important/);
 assert.doesNotMatch(part,/@media print|background:/);
 assert.match(style,/--maskan-brand-surface:#ffffff/);
 assert.match(style,/--maskan-title-bg:#343236/);
});


test('payroll main navigation stays charcoal and non-finance secondary disclosures stay gold',()=>{
 const css=read('../app/olive-heading-theme.css'),part=css.slice(css.indexOf('/* Payroll main navigation'),css.indexOf('/* Corporate palette:'));
 assert.match(part,/--maskan-payroll-window:#efd8a8;--maskan-payroll-window-hover:#e1bd81;--maskan-payroll-window-active:#c49b5e/);
 assert.match(part,/--maskan-payroll-nav-bg:#1b1b1c;--maskan-payroll-nav-hover:#343236;--maskan-payroll-nav-active:#080808;--maskan-payroll-nav-ink:#ffffff/);
 assert.match(part,/nav\.payroll-workspace-tabs button:not\(:disabled,\.danger-action\) \{\s*background:var\(--maskan-payroll-nav-bg\)!important;color:var\(--maskan-payroll-nav-ink\)!important/);
 assert.match(part,/button\[aria-pressed="true"\][^}]*background:var\(--maskan-payroll-nav-active\)!important;color:var\(--maskan-payroll-nav-ink\)!important;[^}]*box-shadow:inset 0 -3px var\(--maskan-brand-gold/);
 assert.match(part,/button\[aria-pressed="true"\] \.payroll-tab-count \{\s*background:#ffffff!important;color:#1b1b1c!important/);
 for(const name of ['payroll-modal-disclosure','payroll-companies-disclosure','payroll-manager-card'])assert.ok(part.includes('details.'+name));
 assert.match(part,/\[open\] > summary \{\s*background:var\(--maskan-payroll-window-active\)!important/);
 assert.doesNotMatch(part,/@media print|> tbody|thead|status-chip|finance-company-metrics/);
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
 for(const [bg,fg] of [['#efd8a8','#493920'],['#e1bd81','#493920'],['#c49b5e','#2b2520'],['#1b1b1c','#ffffff'],['#343236','#ffffff'],['#080808','#ffffff']])assert.ok((Math.max(lum(bg),lum(fg))+.05)/(Math.min(lum(bg),lum(fg))+.05)>=4.5);
});


test('main titles use a compact charcoal white-text ribbon, secondary windows use gold and the content surface is white',()=>{
 const style=read('../app/olive-heading-theme.css'),part=style.slice(style.indexOf('/* Main and secondary window title hierarchy:'));
 assert.match(style,/--maskan-brand-surface:#ffffff/);
 assert.match(style,/\.app \.platform-sidebar \{background:#fff!important/);
 assert.match(part,/\.page-heading h1[^}]*background:var\(--maskan-title-bg\)!important;color:var\(--maskan-title-text\)!important/);
 assert.match(part,/inline-size:fit-content;max-inline-size:100%/);
 assert.match(part,/border-inline-start:5px solid var\(--maskan-brand-gold\)/);
 assert.match(part,/background:#efd8a8!important;color:#493920!important/);
 assert.ok(part.includes('.panel-head')&&part.includes('.follow-up-heading')&&part.includes('.project-register-nav'));
 for(const name of ['.record-paper *','.maskan-standard-paper *','table *','[role="alert"] *','[role="status"] *'])assert.ok(part.includes(name));
 assert.doesNotMatch(part,/@media print|> tbody|thead|\.page-heading \{background:/);
});

test('compact financial workspace keeps the review and payment controls and print layouts intact',()=>{
 const style=read('../app/finance-compact.css'),layout=read('../app/layout.tsx');
 assert.ok(layout.includes("import './finance-compact.css'"));
 assert.match(style,/^\/\*[^]*?@media screen \{/);
 assert.doesNotMatch(style,/@media print|display\s*:\s*none|visibility\s*:\s*hidden|position\s*:\s*fixed/);
 for(const name of ['payroll-filterbar','payroll-kpi-grid','payroll-workspace-tabs','finance-phase-tabs','finance-flow-followup','finance-channel-summary'])assert.ok(style.includes(name));
 assert.match(style,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
 assert.match(style,/@media \(max-width:560px\)[^]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(style,/@container \(max-width:420px\)[^]*?grid-template-columns:1fr!important/);
 assert.match(style,/\.finance-flow-heading \{[^}]*background:#343236/);
 assert.match(style,/\.finance-flow-followup\s*\{[^}]*background:#efd8a8!important/);
});


test('sidebar module labels are black and bold with a right-leading coloured icon and unchanged gold selection',()=>{
 const css=read('../app/olive-heading-theme.css'),ui=read('../app/ui.tsx'),part=css.slice(css.indexOf('/* Sidebar navigation: strong black labels'));
 assert.match(ui,/data-nav-key=\{i.key\}/);
 assert.match(ui,/<span className="platform-nav-icon" aria-hidden="true"><Icon size=\{18\}\/><\/span><span className="platform-nav-text">/);
 assert.match(part,/direction:rtl;display:flex;flex-direction:row;align-items:center/);
 assert.match(part,/\.platform-nav-text \{[^}]*color:#171717!important;font-weight:800!important/);
 assert.match(part,/\.platform-nav-icon \{[^}]*order:0;[^}]*background:var\(--nav-icon-bg\)/);
 assert.match(part,/\.platform-nav-icon > svg \{[^}]*color:var\(--nav-icon-ink\)!important/);
 assert.match(css,/\.platform-nav-items \.nav.active \{background:var\(--maskan-tab-active\)!important/);
 for(const key of ['employees','payroll','notifications','general_delegation','work_suspensions'])assert.ok(part.includes('data-nav-key="'+key+'"'));
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0);
 for(const [ink,bg] of [['#245d88','#e9f2fc'],['#704e9b','#f2ebfa'],['#146b63','#e6f4f1'],['#906018','#fff1d9'],['#a13f43','#fcecee'],['#2c7050','#e7f4eb'],['#171717','#ffffff'],['#171717','#e5c68e']])assert.ok((lum(bg)+.05)/(lum(ink)+.05)>=4.5);
 assert.doesNotMatch(part,/@media print|table|payroll-workspace|data-role/);
});

test('finance statement and company disclosure bars stay white, including expanded rows, with neutral hover and gold edge only',()=>{
 const css=read('../app/olive-heading-theme.css');
 const gold=css.slice(css.indexOf('/* Payroll main navigation'),css.indexOf('/* Corporate palette:'));
 assert.doesNotMatch(gold,/details\.finance-company-statement|details\.finance-statement-list/);
 const section=css.slice(css.indexOf('/* Finance register headings:'));
 assert.match(section,/@media screen/);
 assert.match(section,/\.app #workspace-content :is\(details\.finance-statement-list,details\.finance-company-statement\) > summary \{\s*background:#fff!important/);
 assert.match(section,/> summary:hover \{\s*background:#f6f6f6!important/);
 assert.match(section,/\[open\] > summary \{\s*background:#fff!important[^}]*border-inline-start-color:var\(--maskan-accent\)!important/);
 assert.match(section,/\.finance-company-heading \.finance-company-title > span \{\s*color:#000!important;font-weight:800!important/);
 assert.match(section,/\.finance-statements-heading \.finance-heading-text > strong \{\s*color:#000!important;font-weight:800!important/);
 assert.match(section,/:is\(\.finance-statements-heading,\.finance-company-heading\) :is\(\.finance-heading-text,\.finance-heading-total,\.finance-company-title,\.finance-company-metrics\) :is\(strong,small,b,span\)[^}]*color:#000!important/);
 assert.doesNotMatch(section,/color:var\(--maskan-heading-accent\)/);
 assert.doesNotMatch(section,/@media print|thead|tbody|status-chip|\.finance-channel-status/);
});
