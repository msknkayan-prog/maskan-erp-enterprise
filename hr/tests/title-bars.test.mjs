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
test('previous distinct colors of finance company disclosures, existing buttons and company-local filters are preserved',()=>{
 const ui=read('../app/finance-disbursement.tsx');
 assert.match(ui,/\.finance-statements-heading\{[^}]*background:#f5eedc/);
 assert.match(ui,/\.finance-company-statement>\.finance-company-heading\{[^}]*background:#eaf3ec/);
 assert.match(ui,/\.finance-company-statement\[open\]>\.finance-company-heading\{background:#d2e6d6/);
 assert.match(ui,/background:mode===key\?'#725724':'#80632e'/);
 assert.match(ui,/filterFinanceCompanyReview\(reviewGroup,companyQuery,companyKind\)/);
});
