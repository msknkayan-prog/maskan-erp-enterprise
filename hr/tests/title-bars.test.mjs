import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const css=read('../app/title-bars.css'),layout=read('../app/layout.tsx');
test('gold window title styles are shared by the root layout, without role-specific or print styling',()=>{
 assert.match(layout,/import '\.\/title-bars\.css';/);
 assert.ok(layout.indexOf("import './title-bars.css'")>layout.indexOf("import './professional-workspace.css'"));
 assert.match(css,/^\/\*[\s\S]*?\*\/\s*@media screen\s*\{/);
 assert.doesNotMatch(css,/data-role|user\.role|@media print/);
 for(const title of ['page-heading','panel-head','modal-head','members-head','payroll-workspace-head','payroll-pane-heading','payroll-preview-head','finance-statements-heading','finance-company-heading','finance-review-heading','finance-notice-title','cf-title','cf-head']){
  assert.ok(css.includes('.'+title),title+' uses the shared theme');
 }
 assert.match(css,/\.records > \.panel-head\s*\{[\s\S]*?border-bottom:/);
 assert.match(css,/details\.panel[\s\S]*?> summary/);
 assert.match(css,/\.record-paper \*,\.maskan-standard-paper \*,\.cf-certificate \*/);
 assert.doesNotMatch(css,/\.finance-whatsapp-action|\bthead\b|\btbody\b/);
 assert.match(css,/@media \(max-width: 720px\)/);
});
test('dark title ink and secondary text meet normal-text contrast over both gold gradient stops',()=>{
 const color=name=>css.match(new RegExp('--window-title-'+name+':\\s*(#[0-9a-f]{6})','i'))[1];
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
 for(const c of ['ink','muted'])for(const bg of ['gold','light']){const a=lum(color(c)),b=lum(color(bg));assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,c+' on '+bg);}
});
