import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptivePrintPlan} from '../lib/single-page-print.mjs';
import {claimCompanyTheme} from '../lib/company-claim-theme.mjs';
import {customerStatementOptions,customerStatementData,buildCustomerStatementHtml} from '../lib/customer-account-statement.mjs';

test('short A4 forms fit one page, long forms retain readable scale and flow',()=>{
 assert.deepEqual(adaptivePrintPlan(700,1000,700,800),{mode:'single',scale:1,estimatedPages:1});
 const short=adaptivePrintPlan(700,1000,700,1080);assert.equal(short.mode,'single');assert.ok(short.scale>.9);
 const long=adaptivePrintPlan(700,1000,700,1500);assert.equal(long.mode,'flow');assert.ok(long.scale>=.82);assert.equal(long.estimatedPages,2);
 const veryLong=adaptivePrintPlan(700,1000,700,6000);assert.equal(veryLong.mode,'flow');assert.ok(veryLong.estimatedPages>=6);
 assert.equal(adaptivePrintPlan(700,1000,875,800).scale,.8);
});
test('each configured company receives distinct print headings without changing financial status colours',()=>{
 const companies=['رياح الاعمار','مسكن الكيان','شركة البلد المتحدة','شركة احواض الطاقة','سمارت برووف','مشاريع حصن الحضارة','المعايير العصرية','بيت الكيان'];
 const tones=companies.map(c=>claimCompanyTheme(c).primary);assert.equal(new Set(tones).size,companies.length);
 assert.deepEqual(claimCompanyTheme('رياح الإعمار'),claimCompanyTheme('رياح الاعمار'));
 assert.deepEqual(claimCompanyTheme('مؤسسة المعايير العصرية لأعمال التكييف'),claimCompanyTheme('المعايير العصرية'));
});
const mk=(id,company,customer,status='active',review_status='approved',summary={all:1150,opening:100,newPaid:50,paid:150,remaining:1000})=>({id:'ledger:'+id,company,project_name:'مشروع '+id,customer,source_contract_no:'C-'+id,review_status,review_data:{customer,contract_no:'C-'+id,contract_status:status},_financial:{id,company,contract_status:status},_summary:summary});
test('customer statement is scoped to one company, uses approved aliases and never repeats actual contract or collection batch',()=>{
 const a=mk('1','مسكن الكيان','شركة مسكن الين'),b=mk('2','مسكن الكيان','شركة مسكن ألين العقارية'),other=mk('3','رياح الاعمار','شركة مسكن الين'),arch=mk('4','مسكن الكيان','شركة مسكن الين','archived','archived'),pending={...mk('5','مسكن الكيان','شركة مسكن الين'),_financial:null,review_status:'pending'};
 const options=customerStatementOptions([a,b,other,arch,pending]);assert.equal(options.length,2);
 const select=options.find(x=>x.company==='مسكن الكيان');
 const receipts=[{id:'r1',contract_id:'1',collection_batch_id:'B',amount_inc_vat:20,claim_id:'cl',paid_at:'2026-12-29',reference:'REF'},{id:'r2',contract_id:'1',collection_batch_id:'B',amount_inc_vat:30,paid_at:'2026-12-29',reference:'REF'},{id:'r3',contract_id:'3',amount_inc_vat:500,reference:'SECRET'}];
 const d=customerStatementData([a,a,b,other,arch,pending],select,receipts,[{id:'cl',contract_id:'1',amount_inc_vat:100,status:'issued'},{id:'draft',contract_id:'1',amount_inc_vat:900,status:'ready'}]);
 assert.equal(d.entries.length,2);assert.equal(d.totals.gross,230000);assert.equal(d.totals.paid,30000);assert.equal(d.totals.balance,200000);assert.equal(d.totals.issuedOutstanding,8000);
 assert.equal(d.transactions.length,1);assert.equal(d.transactions[0].amount,5000);
 const html=buildCustomerStatementHtml(d,{brand:'شركة مسكن الكيان',printedAt:'2026-12-29',showTransactions:true});
 assert.match(html,/@page\{size:A4 landscape/);assert.match(html,/كشف حساب العميل/);assert.match(html,/C-1/);assert.match(html,/C-2/);assert.doesNotMatch(html,/C-3|C-4|C-5|SECRET/);assert.match(html,/mailto:\?subject=/);assert.match(html,/حفظ PDF/);
});
