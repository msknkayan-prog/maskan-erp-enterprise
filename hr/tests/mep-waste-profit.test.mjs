import test from 'node:test';
import assert from 'node:assert/strict';
import {makeProject,rowCost,totals,profitPricing,workspaceOK,quoteSnapshot,validQuoteSnapshot,editableQuoteCopy,quotePricingScenario,costMap,exportRows,summaryRows,createManualStudyRow,commitPotentialStudyRow} from '../lib/mep-estimator.mjs';
import {applyStudyPricingEdits,studyUnitRate} from '../lib/mep-price-basket.mjs';
import {basketSelectionOK} from '../lib/price-basket.mjs';
import {buildMepEstimatePrintHtml,buildMepQuotePrintHtml} from '../lib/mep-quote-print.mjs';
import {readFileSync} from 'node:fs';
const row={code:'P-TEST',trade:'سباكة',stage:'تأسيس',name:'أنبوب اختبار',unit:'م.ط',qty:[10,0,0],material:100,labor:20,reviewed:true,excluded:false};
const setup=()=>{const p=makeProject(0,false,[]);p.name='اختبار الهدر';p.client='عميل';p.scenarios[0].items=[{...row}];return {p,s:p.scenarios[0]};};
test('material waste raises only materials and material VAT; gross margin is based on waste-inclusive cost',()=>{
 const {p,s}=setup(),before=totals(s);assert.equal(before.pre,1200);assert.equal(before.vat,150);assert.ok(!Object.hasOwn(before,'waste'));
 s.items[0].wastePercent=10;s.profitMarginPercent=20;
 const c=rowCost(s.items[0]);assert.equal(c.qty,10);assert.equal(c.labor,200);assert.equal(c.material,1100);assert.equal(c.waste,100);assert.equal(c.unit,130);assert.equal(c.total,1300);
 assert.equal(studyUnitRate(s.items[0]),130);
 const t=totals(s);assert.equal(t.waste,100);assert.equal(t.pre,1300);assert.equal(t.vat,165);assert.equal(t.post,1465);
 assert.deepEqual(profitPricing(s),{margin:20,cost:1300,profit:325,selling:1625});
 assert.ok(workspaceOK({projects:[p]}));assert.ok(validQuoteSnapshot(quoteSnapshot(p,s)));assert.equal(quoteSnapshot(p,s).amounts.pre,1300);
});
test('waste defaults, exclusions and covered components do not count twice',()=>{
 const {s}=setup();const old=rowCost(s.items[0]);
 assert.deepEqual(rowCost({...row,wastePercent:0}),old);assert.deepEqual(rowCost({...row,wastePercent:''}),old);
 assert.equal(rowCost({...row,wastePercent:100,material:0}).total,200);
 assert.equal(rowCost({...row,wastePercent:25,excluded:true}).total,0);
 const component={...row,code:'P-PIECE',componentOf:row.code,wastePercent:10};
 const parent={...row,wastePercent:10};
 assert.equal(rowCost(component,costMap([parent,component])).total,0);
 assert.equal(totals({...s,items:[parent,component]}).pre,1300);
 assert.equal(totals({...s,items:[{...parent,detailMode:true},component]}).pre,1300);
});
test('validation and edits are per line, including manual and independent quote rows',()=>{
 const {p,s}=setup();
 const changed=applyStudyPricingEdits(row,{wastePercent:12.5});assert.equal(changed.wastePercent,12.5);assert.equal(changed.reviewed,false);assert.equal(row.material,changed.material);assert.equal(row.wastePercent,undefined);
 assert.equal(applyStudyPricingEdits(changed,{wastePercent:10},true).wastePercent,0);
 for(const bad of [-1,101,Infinity,'10','bad']){
  s.items[0].wastePercent=bad;assert.ok(!workspaceOK({projects:[p]}));
 }
 s.items[0].wastePercent=10;
 const copy=editableQuoteCopy(s);assert.equal(copy.quoteItems[0].wastePercent,10);assert.equal(totals(quotePricingScenario(copy)).pre,1300);
 assert.ok(basketSelectionOK(copy.quoteItems));assert.ok(!basketSelectionOK([{...copy.quoteItems[0],wastePercent:101}]));
 const manual=createManualStudyRow(s,{code:'CUSTOM-NEW',trade:'سباكة',stage:'تأسيس',name:'صنف جديد',unit:'عدد',qty:2,material:10,labor:5,wastePercent:5});
 assert.equal(manual.wastePercent,5);assert.equal(rowCost(manual).total,31);
 assert.equal(createManualStudyRow(s,{...manual,qty:2,wastePercent:101}),null);
});
test('print and spreadsheet include waste, direct cost and final margin internally; customer print has no margin or waste column',()=>{
 const {p,s}=setup();s.items[0].wastePercent=10;s.profitMarginPercent=20;
 const html=buildMepEstimatePrintHtml(p,s,{company:'مسكن الكيان'});
 assert.match(html,/نسبة الهدر %/);assert.match(html,/تكلفة الهدر \(ضمن المواد\)/);
 assert.ok(html.indexOf('أنبوب اختبار')<html.indexOf('ملخص التكلفة المباشرة'));
 assert.ok(html.indexOf('ملخص التكلفة المباشرة')<html.indexOf('ملخص هامش الربح والتسعير'));
 assert.ok(html.indexOf('ملخص هامش الربح والتسعير')<html.indexOf('المراجعة الداخلية والتوقيع'));
 assert.match(html,/1,625\.00/);assert.match(html,/325\.00/);
 const client=buildMepQuotePrintHtml({project:p,scenario:s},{company:'مسكن الكيان'});
 assert.doesNotMatch(client,/نسبة الهدر %|ملخص هامش الربح والتسعير|1,625\.00/);assert.match(client,/110\.00/);assert.match(client,/130\.00/);
 const lines=exportRows(s),idx=lines[0].indexOf('نسبة الهدر %');assert.equal(lines[1][idx],10);assert.equal(lines[1][lines[0].indexOf('تكلفة الهدر (ضمن المواد)')],100);assert.equal(lines[1].length,lines[0].length);
 const publicLines=exportRows(s,false);assert.ok(!publicLines[0].includes('نسبة الهدر %'));assert.equal(publicLines[1][publicLines[0].indexOf('مواد/وحدة')],110);
 const summary=summaryRows(p,true);assert.ok(summary.some(r=>r[0]==='تكلفة الهدر (ضمن إجمالي المواد)'&&r[1]===100));assert.ok(summary.some(r=>r[0]==='سعر البيع المقترح قبل الضريبة'&&r[1]===1625));
 assert.ok(!summaryRows(p).some(r=>r[0].includes('الهدر')||r[0].includes('الربح')));
});
test('all pricing rows have aligned waste controls and the internal pricing export',()=>{
 const ui=readFileSync(new URL('../app/mep-estimator.jsx',import.meta.url),'utf8');
 const quote=readFileSync(new URL('../app/price-basket.jsx',import.meta.url),'utf8');
 assert.match(ui,/mep-col-material"\/><col className="mep-col-waste"/);
 assert.match(ui,/نسبة الهدر %/);
 assert.match(ui,/WastePercentInput value=\{fields.wastePercent\}/);
 assert.match(ui,/WastePercentInput value=\{shown.wastePercent\}/);
 assert.match(ui,/WastePercentInput value=\{r.wastePercent\}/);
 assert.match(ui,/تصدير التسعير الداخلي/);assert.match(quote,/نسبة الهدر %/);
 assert.match(ui,/mep-foundation-table-section"><td colSpan=\{10\}/);
 assert.match(ui,/mep-foundation-section-empty"><td colSpan=\{13\}/);
});
