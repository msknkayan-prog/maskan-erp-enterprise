import test from 'node:test';
import assert from 'node:assert/strict';
import {companyPaperLayout,normalizeCompanyPaperField,resolvePaperMargins,paperMarginCss,appendCompanyPaperFooter,companyPaperFieldKeys} from '../lib/company-paper-layout.mjs';
import {companyPrintIdentity} from '../lib/company-brand.mjs';
import {normalize as uiNormalize,companies} from '../lib/modules.mjs';
import {normalize as backendNormalize} from '../backend/modules.mjs';
import {readFileSync} from 'node:fs';

test('existing companies retain template defaults; configured edges and footer are isolated by exact company',()=>{
 const a={module:'company_profiles',company:companies[0],data:{name:'A',print_margin_top:'14',print_margin_left:'20',print_footer:'العنوان\nالهاتف'}};
 const b={module:'company_profiles',company:companies[1],data:{name:'B'}};
 assert.deepEqual(companyPrintIdentity(a.company,[a,b]).paperLayout,{margins:{top:14,left:20},footer:'العنوان\nالهاتف'});
 assert.equal(companyPrintIdentity(b.company,[a,b]).paperLayout,undefined);
 assert.equal(companyPrintIdentity(a.company,[{...a,data:{...a.data,_archived:true}},b]).paperLayout,undefined);
 assert.equal(companyPaperLayout({print_margin_top:'',print_footer:''}),null);
 assert.equal(companyPaperLayout({print_margin_top:'bad'}),null);
 assert.equal(paperMarginCss(resolvePaperMargins(companyPaperLayout(a.data),12)),'14mm 12mm 12mm 20mm');
});
test('both UI and API normalize and validate saved paper settings, preserving optional blanks',()=>{
 for(const normalize of [uiNormalize,backendNormalize]){
  const input={company:companies[0],data:{name:'Test',print_margin_top:'12.5',print_margin_right:'',print_margin_bottom:25,print_margin_left:8,print_footer:'  العنوان\nالهاتف  '}};
  const result=normalize('company_profiles',input);
  assert.deepEqual(Object.fromEntries(companyPaperFieldKeys.map(k=>[k,result[k]])),{print_margin_top:'12.5',print_margin_right:'',print_margin_bottom:'25',print_margin_left:'8',print_footer:'العنوان\nالهاتف'});
  for(const value of [0,7.99,26,Infinity,'12mm','1e1','<style>'])assert.throws(()=>normalize('company_profiles',{...input,data:{...input.data,print_margin_top:value}}),/هوامش/);
  assert.throws(()=>normalize('company_profiles',{...input,data:{...input.data,print_footer:'x'.repeat(1001)}}),/تذييل/);
 }
 assert.equal(normalizeCompanyPaperField('print_margin_top',' '),'');
});
test('footer is literal plain text, inserted once before the existing official footer',()=>{
 const official={classList:{contains:s=>s==='letterfooter'}}, inserted=[];
 const container={children:[official],querySelector:()=>inserted[0]||null,append:x=>inserted.push(x),insertBefore:(x,ref)=>{assert.equal(ref,official);inserted.push(x)}};
 const doc={createElement:()=>({style:{},setAttribute(){},textContent:''})};
 const layout={footer:'<script>alert(1)</script>\nهاتف'};
 appendCompanyPaperFooter(doc,container,layout);appendCompanyPaperFooter(doc,container,layout);
 assert.equal(inserted.length,1);assert.equal(inserted[0].textContent,layout.footer);
});
test('profile fields are visible, authorized managers receive them, and print uses the appropriate issuer',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const operations=readFileSync(new URL('../app/operations.tsx',import.meta.url),'utf8');
 const mep=readFileSync(new URL('../app/mep-estimator.jsx',import.meta.url),'utf8');
 const print=readFileSync(new URL('../lib/single-page-print.mjs',import.meta.url),'utf8');
 assert.match(ui,/إعدادات ورقة الطباعة/);assert.match(ui,/companyPaperMarginFields.map/);
 assert.match(backend,/basicManagerCompanyProfile\(u\).*print_margin_top.*print_footer/);
 assert.match(operations,/installSinglePagePrint\(window,\{record:paperRef.current,paperLayout\}/);
 assert.match(ui,/payerGroups.length===1\?companyPrintIdentity/);
 assert.match(mep,/paperLayout:issuer.paperLayout/);
 assert.match(print,/edges.left - edges.right/);
 assert.match(print,/edges.top - edges.bottom/);
});
