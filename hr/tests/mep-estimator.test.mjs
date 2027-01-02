import test from 'node:test';import assert from 'node:assert/strict';import {makeScenario,makeProject,totals,rowCost,workspaceOK,summaryRows,exportRows} from '../lib/mep-estimator.mjs';
const catalog=[{code:'P-001',trade:'سباكة',stage:'تأسيس',name:'مادة',unit:'عدد',material:100,labor:0,basis:'اختبار',qty:[[2,3,4],[3,0,0],[3,1,0]]},{code:'E-001',trade:'كهرباء',stage:'عمالة',name:'فني',unit:'يوم-فرد',material:0,labor:50,basis:'اختبار',qty:[[1,1,1],[2,0,0],[2,1,0]]},{code:'H-001',trade:'تكييف',stage:'توريد',name:'مكيف',unit:'عدد',material:'',labor:0,basis:'غير مسعر',qty:[['','',''],['',0,0],['','',0]]}];
test('مواد وأجور وضريبة المواد فقط؛ فصل التكييف والناقص',()=>{const s=makeScenario(0,'',catalog);const t=totals(s);assert.equal(t.pre,1050);assert.equal(t.vat,135);assert.equal(t.post,1185);assert.equal(t.plumbing,900);assert.equal(t.electric,150);assert.equal(t.hvac,0);assert.equal(t.incomplete,1);s.items[2].qty=[1,0,0];s.items[2].material=1000;assert.equal(totals(s).hvac,1000);assert.equal(totals(s).post,2335);s.items[2].excluded=true;assert.equal(rowCost(s.items[2]).status,'غير منطبق');assert.equal(totals(s).post,1185);});
test('النماذج الثلاثة مستقلة وقابلة للتصدير',()=>{const p=makeProject(0,true,catalog);assert.equal(p.scenarios.length,3);assert.ok(workspaceOK({projects:[p]}));p.scenarios[0].items[0].qty[0]=99;assert.equal(p.scenarios[1].items[0].qty[0],3);assert.ok(summaryRows(p).some(r=>r[0]==='التكييف'));assert.equal(exportRows(p.scenarios[2]).length,4);});

import {costMap,phaseOf,reconcileCatalog,quoteSnapshot,validQuoteSnapshot,referenceNumber,quoteIssueError,deriveRiahMepDraft,blankQuoteSnapshot} from '../lib/mep-estimator.mjs';
import {buildMepQuotePrintHtml} from '../lib/mep-quote-print.mjs';
const child={code:'P-D001',componentOf:'P-001',trade:'سباكة',stage:'تأسيس',name:'كوع 20 مم',unit:'عدد',material:'',labor:0,basis:'تفصيل',qty:[['','',''],['',0,0],['','',0]]};
test('تفكيك المادة المجمعة يمنع ازدواج التكلفة ويحتفظ بتعديل القطع',()=>{const s=makeScenario(0,'',[...catalog,child]),parent=s.items.find(r=>r.code==='P-001'),piece=s.items.find(r=>r.code===child.code);assert.equal(totals(s).plumbing,900);assert.equal(totals(s).covered,1);assert.equal(rowCost(piece,costMap(s.items)).status,'ضمن البند المجمع');parent.detailMode=true;assert.equal(totals(s).plumbing,0);assert.equal(rowCost(piece,costMap(s.items)).status,'غير مكتمل');piece.qty=[4,5,0];piece.material=25;assert.equal(totals(s).plumbing,225);assert.equal(rowCost(parent,costMap(s.items)).status,'مفصل إلى قطع');parent.detailMode=false;assert.equal(totals(s).plumbing,900);assert.equal(piece.material,25);});
test('ترقية الدليل تضيف القطع دون تعديل المدخلات المحفوظة',()=>{const p=makeProject(0,true,catalog);p.scenarios[0].items[0].material=144;const d={projects:[p]},m=reconcileCatalog(d,[...catalog,child]);assert.equal(m.changed,true);assert.equal(m.doc.projects[0].scenarios[0].items.find(r=>r.code==='P-001').material,144);assert.equal(m.doc.projects[0].scenarios[0].items.length,4);assert.ok(workspaceOK(m.doc));assert.equal(reconcileCatalog(m.doc,[...catalog,child]).changed,false);assert.equal(phaseOf(child),'مواد التأسيس');});
test('مرجع العرض ثابت والطباعة بالعربية مع فصل المواد وحماية النص',()=>{const p=makeProject(0,false,[...catalog,child]);p.client='<img onerror=bad>';const snap=quoteSnapshot(p,p.scenarios[0]);assert.ok(validQuoteSnapshot(snap));const issued={quote_number:12,issued_on:'2027-01-01'};assert.equal(referenceNumber(issued),'MEP-2027-000012');const html=buildMepQuotePrintHtml(snap,{issued,issuer:{officialName:'الشركة',logoPath:'/logo.png'},includeAll:true});assert.ok(html.includes('MEP-2027-000012'));assert.ok(html.includes('مواد التأسيس'));assert.ok(html.includes('كوع 20 مم'));assert.ok(html.includes('ضمن البند المجمع'));assert.ok(html.includes('&lt;img onerror=bad&gt;'));assert.ok(!html.includes('<img onerror=bad>'));assert.ok(html.includes('data-brand-source="/logo.png"'));assert.ok(html.includes('1,185.00'));});


import {HVAC_QUOTE_KIND,newHvacQuote,hvacTotals,hvacQuoteError} from '../lib/concealed-hvac-quote.mjs';
test('نموذج المخفي مستقل عن التكلفة المباشرة، خالٍ من أسعار العميل المرجعي، وضريبته على إجمالي العرض',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0],q=newHvacQuote();s.quoteKind=HVAC_QUOTE_KIND;s.concealedDraft=q;
 assert.ok(q.rows.every(r=>r.quantity===''&&r.unitPrice===''));assert.ok(hvacQuoteError(q));
 q.rows[0].quantity=2;q.rows[0].unitPrice=6500;q.rows[4].quantity=2;q.rows[4].unitPrice=2350;
 assert.equal(hvacTotals(q).pre,17700);assert.equal(hvacTotals(q).vat,2655);assert.equal(hvacTotals(q).post,20355);
 assert.equal(hvacQuoteError(q),'');assert.equal(validQuoteSnapshot(quoteSnapshot(p,s)),false);
 p.client='عميل تجريبي';const snapshot=quoteSnapshot(p,s);assert.ok(validQuoteSnapshot(snapshot));
 assert.equal(snapshot.amounts.post,20355);const html=buildMepQuotePrintHtml(snapshot,{issued:{quote_number:21,issued_on:'2027-01-01'},issuer:{officialName:'المعايير العصرية'},company:'المعايير العصرية'});
 assert.ok(html.includes('MEP-2027-000021'));assert.ok(html.includes('عرض سعر أعمال التكييف المخفي'));assert.ok(html.includes('20,355.00'));assert.ok(html.includes('SMACNA'));assert.ok(!html.includes('شركة كالما'));assert.ok(!html.includes('المكيفات السبلت الجدارية (اختياري)'));assert.ok(html.includes('data:image/jpeg;base64,'));
 q.payments[0].percent=29;assert.ok(hvacQuoteError(q));assert.equal(validQuoteSnapshot(quoteSnapshot(p,s)),false);
 q.payments[0].percent=30;q.rows[4].unitPrice='';assert.ok(hvacQuoteError(q));
 delete s.quoteKind;const general=quoteSnapshot(p,s);assert.ok(validQuoteSnapshot(general));assert.equal(general.scenario.concealedDraft,undefined);assert.equal(general.amounts.post,totals(s).post);
});


import {RIAH_QUOTE_KIND,newRiahQuote,riahTotals,riahQuoteError,riahDraftOK,isRiahCompany} from '../lib/riah-structure-quote.mjs';
test('رياح: قالب العظم فارغ ويمنع الإصدار قبل حصر الكميات ومراجعة السعر',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0],q=newRiahQuote();s.quoteKind=RIAH_QUOTE_KIND;s.riahDraft=q;p.name='مشروع تجريبي';p.client='عميل <script>';
 assert.ok(riahDraftOK(q));assert.equal(q.rate,'');assert.ok(riahQuoteError(q));assert.equal(riahTotals(q).hasQuantity,false);
 assert.ok(quoteIssueError(quoteSnapshot(p,s)));q.rate=160;assert.ok(riahQuoteError(q));
 const blank=blankQuoteSnapshot(p,s),html=buildMepQuotePrintHtml(blank,{company:'رياح الإعمار'});
 assert.ok(html.includes('عرض سعر مصنعية أعمال العظم بدون المواد'));assert.ok(!html.includes('160.00'));assert.ok(!html.includes('184.00'));assert.ok(!html.includes('عميل &lt;script&gt;'));assert.ok(html.includes('letterhead'));assert.ok(html.includes('letterfoot'));assert.throws(()=>buildMepQuotePrintHtml(blank,{company:'مسكن الكيان'}));
});
test('رياح: التمتير، الفاضي مليان، الأسوار، ١.٥، الجسر المقلوب والمصعد، وضريبة كامل المصنعية',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0],q=newRiahQuote();s.quoteKind=RIAH_QUOTE_KIND;s.riahDraft=q;p.client='عميل';
 q.rate=160;Object.assign(q.quantities,{builtArea:500,walls:60,tanks:20,cesspits:10,basements:100,invertedBeams:30});
 q.elevatorPerimeter=8;q.elevatorHeight=10;
 const t=riahTotals(q);assert.equal(t.billable,845);assert.equal(t.pre,135200);assert.equal(t.vat,20280);assert.equal(t.post,155480);
 const snapshot=quoteSnapshot(p,s);assert.ok(validQuoteSnapshot(snapshot));assert.equal(snapshot.amounts.post,155480);const html=buildMepQuotePrintHtml(snapshot,{issued:{company:'رياح الإعمار',quote_number:31,issued_on:'2027-01-01'}});assert.ok(html.includes('155,480.00'));assert.ok(html.includes('MEP-2027-000031'));assert.ok(html.includes('الفاضي مليان'));
 q.elevatorHeight='';assert.ok(riahQuoteError(q));assert.equal(validQuoteSnapshot(quoteSnapshot(p,s)),false);q.elevatorHeight=10;q.rate=-1;assert.equal(validQuoteSnapshot(quoteSnapshot(p,s)),false);q.rate=160;
 delete s.quoteKind;assert.equal(quoteSnapshot(p,s).scenario.riahDraft,undefined);
});

import {RIAH_MEP_KIND,newRiahMepQuote,riahMepDraftOK,riahMepQuoteError,riahMepTotals} from '../lib/riah-mep-quote.mjs';
test('عرض رياح للسباكة والكهرباء: سعر الوحدة والعدد وشروط الورقة، قبل الضريبة، فصل الشركة وحماية النص',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0],q=newRiahMepQuote();p.client='عميل <script>';p.name='مشروع تجريبي';p.validity='30 يومًا';s.quoteKind=RIAH_MEP_KIND;s.riahMepDraft=q;
 assert.ok(riahMepDraftOK(q));assert.ok(riahMepQuoteError(q));assert.equal(validQuoteSnapshot(quoteSnapshot(p,s)),false);
 Object.assign(q,{plumbingPrice:12000.25,electricPrice:8500.75,count:12});assert.deepEqual(riahMepTotals(q),{plumbing:12000.25,electric:8500.75,unitTotal:20501,count:12,pre:246012});assert.equal(riahMepQuoteError(q),'');
 assert.ok(quoteIssueError(quoteSnapshot(p,s)));
 const pl=s.items.find(r=>r.trade==='سباكة'),el=s.items.find(r=>r.trade==='كهرباء');
 Object.assign(pl,{qty:[1,0,0],material:12000.25,labor:0,reviewed:true});Object.assign(el,{qty:[1,0,0],material:8500.75,labor:0,reviewed:true});
 const snap=quoteSnapshot(p,s);assert.ok(validQuoteSnapshot(snap));assert.equal(quoteIssueError(snap),'');assert.equal(snap.amounts.pre,246012);const html=buildMepQuotePrintHtml(snap,{issued:{company:'رياح الإعمار',quote_number:41,issued_on:'2027-01-01'}});
 for(const v of ['MEP-2027-000041','شامل المواد','12,000.25','8,500.75','20,501','246,012','15 يومًا','غير شامل ضريبة القيمة المضافة','letterhead','letterfoot','watermark','موضع الختم والتوقيع','عميل &lt;script&gt;'])assert.ok(html.includes(v),v);
 assert.ok(!html.includes('30 يومًا'));assert.ok(!html.includes('عميل <script>'));assert.throws(()=>buildMepQuotePrintHtml(snap,{company:'مسكن الكيان'}));
 q.count=2.5;assert.equal(validQuoteSnapshot(quoteSnapshot(p,s)),false);q.count=12;pl.reviewed=false;assert.ok(quoteIssueError(quoteSnapshot(p,s)));pl.reviewed=true;assert.equal(deriveRiahMepDraft(s).plumbingPrice,12000.25);delete s.quoteKind;assert.equal(quoteSnapshot(p,s).scenario.riahMepDraft,undefined);
});


test('لا اعتماد لعرض التكلفة العامة غير المراجع، والقالب لا يكرر بيانات المشروع أو الأسعار',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0];p.client='عميل قديم';assert.ok(quoteIssueError(quoteSnapshot(p,s)));
 s.items.forEach(r=>{if(r.trade==='تكييف')r.excluded=true;else r.reviewed=true;});
 assert.equal(quoteIssueError(quoteSnapshot(p,s)),'');
 const blank=blankQuoteSnapshot(p,s);assert.equal(blank.project.client,'');assert.ok(blank.scenario.items.every(r=>r.material===''&&r.labor===''&&r.qty.every(v=>v==='')));
 const html=buildMepQuotePrintHtml(blank,{company:'مسكن الكيان',includeAll:true});assert.ok(!html.includes('عميل قديم'));assert.ok(!html.includes('1,050.00'));
 s.items[0].reviewed=false;assert.ok(quoteIssueError(quoteSnapshot(p,s)));
});

import {addBasketRows,addHvacBasketRows,basketSelectionOK,catalogueUnitPrice} from '../lib/price-basket.mjs';
import {enableBlankBasket,quotePricingScenario} from '../lib/mep-estimator.mjs';
test('سلة الأسعار منفصلة: ينسخ السعر دون كمية أو اعتماد وتقتصر النسخة على المختار',()=>{
 const p=makeProject(0,false,catalog);p.client='عميل';const s=enableBlankBasket(p.scenarios[0]);
 assert.ok(workspaceOK({projects:[{...p,scenarios:[s]}]}));assert.ok(quoteIssueError(quoteSnapshot(p,s)));
 const {rows,added}=addBasketRows([], [catalog[0]],undefined);s.quoteItems=rows;assert.deepEqual(added,['P-001']);
 assert.equal(s.items.length,3);assert.equal(rows[0].material,100);assert.equal(rows[0].qty[0],'');assert.ok(!rows[0].reviewed);
 assert.equal(quotePricingScenario(s).items.length,1);assert.ok(quoteIssueError(quoteSnapshot(p,s)));
 Object.assign(rows[0],{qty:[4,0,0],material:120,reviewed:true});
 const snap=quoteSnapshot(p,s);assert.equal(snap.scenario.fromPriceBasket,true);assert.equal(snap.scenario.items.length,1);assert.equal(snap.amounts.pre,480);assert.equal(quoteIssueError(snap),'');assert.equal(catalog[0].material,100);assert.equal(s.items[0].material,100);
 assert.equal(addBasketRows(rows,[catalog[0]],undefined).skipped[0].reason,'duplicate');
 const html=buildMepQuotePrintHtml(snap,{company:'مسكن الكيان',issued:{quote_number:51,issued_on:'2027-01-01'}});assert.ok(html.includes('480.00'));assert.ok(!html.includes('H-001'));assert.ok(!html.includes('E-001'));
});
test('سلة الأسعار: تمنع ازدواج المجمع والقطعة وتعرض الناقص بلا سعر وهمي',()=>{
 const r=addBasketRows([], [catalog[0],child],undefined);
 assert.equal(r.rows.length,1);assert.equal(r.skipped[0].reason,'overlap');
 const reverse=addBasketRows([], [child,catalog[0]],undefined);assert.equal(reverse.rows.length,1);assert.equal(reverse.rows[0].sourceParent,'P-001');assert.equal(reverse.rows[0].componentOf,undefined);assert.ok(basketSelectionOK(reverse.rows));assert.equal(reverse.skipped[0].reason,'overlap');
 assert.equal(catalogueUnitPrice(catalog[2]).price,'');assert.equal(catalogueUnitPrice(catalog[0]).price,100);
 assert.equal(addBasketRows([], [catalog[2]],RIAH_MEP_KIND).skipped[0].reason,'unsupported');
});
test('عرض رياح من سلة الأسعار: تجميع المختار المراجع لوحدة واحدة فقط',()=>{
 const p=makeProject(0,false,catalog);p.client='عميل';const s=enableBlankBasket(p.scenarios[0]);s.quoteKind=RIAH_MEP_KIND;s.riahMepDraft={...newRiahMepQuote(),count:3};
 s.quoteItems=addBasketRows([],catalog,s.quoteKind).rows;
 s.quoteItems.forEach(r=>Object.assign(r,{qty:[2,0,0],reviewed:true}));
 const snap=quoteSnapshot(p,s);assert.equal(snap.amounts.plumbing,200);assert.equal(snap.amounts.electric,100);assert.equal(snap.amounts.pre,900);assert.equal(quoteIssueError(snap),'');
 s.quoteItems[0].reviewed=false;assert.ok(quoteIssueError(quoteSnapshot(p,s)));
});
test('سلة التكييف: تضيف البند بسعره المرجعي دون كمية وتمنع تكرار الكود',()=>{
 const row={...catalog[2],name:'مكيف مخفي ٣ طن',material:5000,labor:200};const q=newHvacQuote();const a=addHvacBasketRows(q.rows,[row,catalog[0]]);
 assert.equal(a.added.length,1);assert.equal(a.rows.at(-1).group,0);assert.equal(a.rows.at(-1).quantity,'');assert.equal(a.rows.at(-1).unitPrice,5200);assert.equal(a.skipped[0].reason,'unsupported');
 assert.equal(addHvacBasketRows(a.rows,[row]).skipped[0].reason,'duplicate');assert.ok(hvacQuoteError({...q,rows:a.rows}));
});

import {readFileSync as readNavigationSource} from 'node:fs';
test('سلة الأسعار تحت التكاليف والأسعار في القائمة الرئيسية وبمسودة مشتركة',()=>{
 const shell=readNavigationSource(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const estimator=readNavigationSource(new URL('../app/mep-estimator.jsx',import.meta.url),'utf8');
 assert.ok(shell.includes("key:'technical_estimation',label:'التكاليف والأسعار'"));
 assert.ok(shell.includes("key:'mep_price_basket',label:'سلة أسعار الأصناف'"));
 assert.ok(shell.includes("active:module==='mep_estimator'&&mepWorkspacePane==='basket'"));
 assert.ok(shell.includes("setMepWorkspacePane('basket');setModule('mep_estimator')"));
 assert.ok(shell.includes("key={user.email+'|'+company} user={user} company={company} workspacePane={mepWorkspacePane} onWorkspacePaneChange={setMepWorkspacePane}"));
 assert.ok(estimator.includes("onWorkspacePaneChange(next)"));assert.ok(estimator.includes("setPane(open?'basket':'estimate')"));
 assert.ok(estimator.includes("if(workspacePane===undefined)setLocalWorkspacePane('estimate')"));
 assert.ok(shell.includes("module==='mep_estimator'&&mepEstimatorAuthorized&&<MepEstimator"));
});

import {serviceGroups,findMepService,serviceAllowsBasket,serviceScopeOptions,serviceAllowsRow} from '../lib/mep-service-navigation.mjs';
import {makeServiceProject,makeServiceScenario} from '../lib/mep-estimator.mjs';
test('ordered residential service menu has separate villa, apartment and air-conditioning categories',()=>{
 assert.deepEqual(serviceGroups.map(g=>g.label),['الفلل السكنية','الشقق السكنية','التكييف']);
 assert.deepEqual(serviceGroups.slice(0,2).map(g=>g.services.map(s=>s.label)),Array(2).fill(['سباكة','كهرباء','سباكة وكهرباء','عظم بالمواد','عظم بدون مواد']));
 assert.deepEqual(serviceGroups[2].services.map(s=>s.label),['عرض تكييف سبليت','عرض تكييف مخفي','عرض باكيج']);
 assert.equal(new Set(serviceGroups.flatMap(g=>g.services.map(s=>s.key))).size,13);
});
test('new service drafts stay separate and catalog refresh preserves their specialization',()=>{
 for(const group of serviceGroups)for(const service of group.services){
  const p=makeServiceProject(service.key,service.types[0],catalog,'مسكن الكيان'),s=p.scenarios[0];
  assert.equal(s.serviceKey,service.key);assert.equal(s.type,service.types[0]);assert.ok(workspaceOK({projects:[p]}),service.key);
  assert.ok(s.items.every(r=>service.trades.includes(r.trade)),service.key);
  const refreshed=reconcileCatalog({projects:[p]},catalog).doc.projects[0].scenarios[0];
  assert.ok(refreshed.items.every(r=>service.trades.includes(r.trade)));
  if(service.manual)assert.ok(s.items.every(r=>r.qty[0]===''&&r.labor===''&&(service.laborOnly?r.material===0:r.material==='')));
 }
 const legacy=makeProject(0,false,catalog);assert.ok(workspaceOK({projects:[legacy]}));assert.equal(legacy.scenarios[0].serviceKey,undefined);
 const villa=makeServiceScenario('villa-plumbing',2,catalog);assert.equal(villa.type,3);
 const basement=makeServiceScenario('apartment-electric',2,catalog);assert.equal(basement.type,2);
 assert.equal(makeServiceScenario('villa-mep',0,catalog,'رياح الإعمار').riahMepDraft.unit,'فيلا');
 assert.equal(makeServiceScenario('apartment-structure-labor',1,catalog,'رياح الإعمار').quoteKind,RIAH_QUOTE_KIND);
 assert.equal(makeServiceScenario('hvac-concealed',0,catalog).quoteKind,HVAC_QUOTE_KIND);
 assert.equal(serviceAllowsBasket('villa-structure-material'),true);assert.equal(serviceAllowsBasket('villa-structure-labor'),false);
});
test('scoped quote rejects mixed trade and labor-only materials; structural totals and print stay scoped',()=>{
 const p=makeServiceProject('villa-structure-material',0,catalog),s=p.scenarios[0];p.client='عميل';
 for(const r of s.items){r.qty=[0,0,0];r.material=0;r.labor=0;}
 Object.assign(s.items[0],{qty:[2,0,0],material:80,labor:20,reviewed:true});
 assert.equal(totals(s).structure,200);
 assert.equal(quoteIssueError(quoteSnapshot(p,s)),'');
 const html=buildMepQuotePrintHtml(quoteSnapshot(p,s));assert.ok(html.includes('عظم بالمواد'));assert.ok(html.includes('أعمال العظم'));
 const wrong={...s,items:[...s.items,{...catalog[0],code:'WRONG',qty:[1,0,0],trade:'سباكة'}]};
 assert.equal(workspaceOK({projects:[{...p,scenarios:[wrong]}]}),false);
 const labor=makeServiceScenario('villa-structure-labor',0,catalog);labor.items[0].material=50;
 assert.equal(workspaceOK({projects:[{...p,scenarios:[labor]}]}),false);
});

import {templates,rescale} from '../lib/mep-estimator.mjs';
test('villa unit selector distinguishes a whole villa and a single residential floor without hypothetical quantities',()=>{
 const group=serviceGroups.find(g=>g.key==='villa');
 for(const service of group.services)assert.deepEqual(service.types.map(i=>templates[i].title),['فيلا سكنية (دور)','فيلا سكنية']);
 const floor=makeServiceProject('villa-plumbing',3,catalog),s=floor.scenarios[0];
 assert.equal(s.area,'');assert.equal(s.baths,'');assert.deepEqual(templates[s.type].zones,['الدور']);
 assert.ok(s.items.every(r=>r.qty[0]===''&&r.qty[1]===0&&r.qty[2]===0));assert.ok(workspaceOK({projects:[floor]}));
 assert.equal(totals(s).pre,0);assert.ok(totals(s).incomplete>0);
 s.items[0].qty[0]=7;assert.equal(rescale(s,catalog)[0].qty[0],7);
 const whole=makeServiceScenario('villa-plumbing',0,catalog);assert.equal(whole.area,500);assert.deepEqual(whole.items[0].qty,[2,3,4]);
 const q=makeServiceScenario('villa-mep',3,catalog,'رياح الإعمار');assert.equal(q.riahMepDraft.unit,'فيلا سكنية (دور)');assert.ok(workspaceOK({projects:[{...floor,scenarios:[q]}]}));
 assert.equal(makeProject(0,true,catalog).scenarios.length,3);
});

import {estimatePricingScenario,estimateTradeOptions,addEstimateBasketRows} from '../lib/mep-estimator.mjs';
test('residential BOQ excludes unrelated existing items but restores explicitly chosen basket extras without duplicate charging',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0];const old=s.items.find(r=>r.trade==='تكييف');old.qty=[2,0,0];old.material=1000;
 assert.deepEqual(estimateTradeOptions(s),['سباكة','كهرباء']);
 assert.equal(estimatePricingScenario(s).items.length,2);assert.equal(totals(estimatePricingScenario(s)).pre,1050);
 assert.equal(quoteSnapshot(p,s).scenario.items.some(r=>r.trade==='تكييف'),false);
 const before=JSON.stringify(s);
 const extra=addEstimateBasketRows(s,[{...catalog[2],material:1000,labor:0}]);assert.equal(extra.added.length,1);assert.equal(JSON.stringify(s),before);
 const restored={...s,items:extra.rows};assert.ok(estimateTradeOptions(restored).includes('تكييف'));assert.equal(totals(estimatePricingScenario(restored)).hvac,2000);
 assert.equal(addEstimateBasketRows(restored,[catalog[2]]).added.length,0);assert.ok(workspaceOK({projects:[{...p,scenarios:[restored]}]}));
 const scoped=makeServiceScenario('villa-mep',0,catalog,'مسكن الكيان');
 const result=addEstimateBasketRows(scoped,[{...catalog[2],material:1000,labor:0}]);assert.equal(result.added.length,1);
 const withExtra={...scoped,items:result.rows};assert.ok(workspaceOK({projects:[{...p,scenarios:[withExtra]}]}));
 assert.deepEqual(result.rows.find(r=>r.trade==='تكييف').qty,['',0,0]);
 assert.equal(quotePricingScenario(withExtra).items.some(r=>r.trade==='تكييف'),true);
 const riah=makeServiceScenario('villa-mep',0,catalog,'رياح الإعمار');
 const riahExtra={...riah,items:addEstimateBasketRows(riah,[catalog[2]]).rows};
 assert.equal(estimatePricingScenario(riahExtra).items.some(r=>r.trade==='تكييف'),true);
 assert.equal(quotePricingScenario(riahExtra).items.some(r=>r.trade==='تكييف'),false);
 assert.ok(workspaceOK({projects:[{...p,scenarios:[riahExtra]}]}));
});

import {takeoffMode,isFixedTakeoffRow} from '../lib/mep-estimator.mjs';
test('template takeoff fixes its item set while independent manual takeoff can be empty or add individual items',()=>{
 const template=makeServiceProject('villa-mep',0,catalog,'مسكن الكيان','template');
 const fixed=template.scenarios[0];
 assert.equal(takeoffMode(fixed),'template');assert.ok(fixed.items.length>0);
 assert.ok(fixed.items.every(r=>isFixedTakeoffRow(fixed,r)&&r.templateFixed===true));
 const size=fixed.items.length;
 const upgrade=reconcileCatalog({projects:[template]},[...catalog,{...catalog[0],code:'P-NEW'}]);
 assert.equal(upgrade.changed,false);assert.equal(upgrade.doc.projects[0].scenarios[0].items.length,size);
 const manual=makeServiceProject('villa-mep',0,catalog,'مسكن الكيان','manual'),draft=manual.scenarios[0];
 assert.equal(takeoffMode(draft),'manual');assert.deepEqual(draft.items,[]);assert.ok(workspaceOK({projects:[manual]}));
 assert.equal(reconcileCatalog({projects:[manual]},catalog).changed,false);assert.ok(quoteIssueError(quoteSnapshot(manual,draft)));
 const added=addEstimateBasketRows(draft,[catalog[0]]);
 const withLine={...draft,items:added.rows};
 assert.equal(added.added.length,1);assert.equal(isFixedTakeoffRow(withLine,withLine.items[0]),false);
 assert.ok(workspaceOK({projects:[{...manual,scenarios:[withLine]}]}));
 assert.deepEqual(rescale({...withLine,area:800},catalog),withLine.items);
 assert.equal(workspaceOK({projects:[{...template,scenarios:[{...fixed,items:[]}]}]}),false);
 assert.equal(workspaceOK({projects:[{...manual,scenarios:[{...draft,takeoffMode:'other'}]}]}),false);
 const structure=makeServiceScenario('villa-structure-material',3,catalog,'مسكن الكيان','manual');
 assert.deepEqual(structure.items,[]);assert.ok(workspaceOK({projects:[{...manual,scenarios:[structure]}]}));
 assert.ok(makeServiceScenario('villa-structure-material',3,catalog).items.every(r=>r.templateFixed===true));
});

import {takeoffTotalQuantity,allocateTakeoffQuantity,takeoffDisplayRows} from '../lib/mep-estimator.mjs';
test('single takeoff quantity preserves prior distribution and totals; hiding included components never changes pricing',()=>{
 assert.equal(takeoffTotalQuantity([3,4,2]),9);
 assert.deepEqual(allocateTakeoffQuantity([3,4,2],9),[3,4,2]);
 assert.deepEqual(allocateTakeoffQuantity([3,4,2],18),[6,8,4]);
 assert.equal(takeoffTotalQuantity(allocateTakeoffQuantity([1,1,1],1)),1);
 assert.equal(takeoffTotalQuantity(['',0,0]),'');
 assert.deepEqual(allocateTakeoffQuantity(['',0,0],12),[12,0,0]);
 assert.deepEqual(allocateTakeoffQuantity([5,4,3],''),['',0,0]);
 const s=makeScenario(0,'',[...catalog,child]),parent=s.items.find(r=>r.code===child.componentOf);
 const before=totals(s).pre;
 assert.ok(takeoffDisplayRows(s.items).some(r=>r.code===parent.code));
 assert.ok(!takeoffDisplayRows(s.items).some(r=>r.code===child.code));
 assert.equal(totals(s).pre,before);
 parent.detailMode=true;
 assert.ok(!takeoffDisplayRows(s.items).some(r=>r.code===parent.code));
 assert.ok(takeoffDisplayRows(s.items).some(r=>r.code===child.code));
 assert.ok(s.items.some(r=>r.code===parent.code));
});


test('finishing candidates are scoped, searched and never duplicate existing or bundled basket items',async()=>{
 const {finishingPotentialCandidates,addFinishingPotential,withFinishingPotentialRows,phaseOf,phases}=await import('../lib/mep-estimator.mjs');
 const p=makeProject(0,false,catalog),s=p.scenarios[0];
 const base={trade:'سباكة',stage:'تشطيب',name:'خلاط 40 مم',unit:'عدد',material:35,labor:5,qty:[['',0,0],['',0,0],['',0,0]]};
 const fresh={...base,code:'P-FINISH',basketId:900,basketUnits:1,basketTaxBasis:'ex_vat'};
 const duplicate={...fresh,code:'P-DUPLICATE'};
 const foundation={...base,code:'P-FOUND',stage:'تأسيس'};
 const otherTrade={...base,code:'E-FINISH',trade:'كهرباء'};
 const covered={...base,code:'P-COMP',componentOf:'P-001'};
 const supply={...base,code:'P-SUPPLY',name:'صنبور 20 مم',stage:'توريد'};
 const items=[fresh,duplicate,foundation,otherTrade,covered,supply];
 const candidates=finishingPotentialCandidates(s,items,'سباكة');
 assert.deepEqual(new Set(candidates.map(c=>c.row.code)),new Set(['P-FINISH','P-SUPPLY']));
 assert.equal(finishingPotentialCandidates(s,items,'سباكة','40').length,1);
 const before=totals(s).pre,added=addFinishingPotential(s,fresh,3);
 assert.deepEqual(added.added,['P-FINISH']);
 const next={...s,items:added.rows},line=next.items.find(r=>r.code==='P-FINISH');
 assert.equal(line.basketId,900);assert.equal(rowCost(line).qty,3);assert.equal(rowCost(line).total,120);
 assert.equal(totals(next).pre-before,120);assert.equal(finishingPotentialCandidates(next,items,'سباكة').length,1);
 assert.equal(addFinishingPotential(next,duplicate,2).added.length,0);
 assert.equal(addFinishingPotential(s,foundation,2).added.length,0);
 assert.equal(addFinishingPotential(s,fresh,0).added.length,0);
 const labor={kind:'item',row:{...base,stage:'عمالة'},section:null},finishing={kind:'item',row:line,section:null};
 const layout=withFinishingPotentialRows([finishing,labor],candidates);
 assert.equal(layout[1].kind,'finishing-candidates');assert.equal(layout[1].showHeader,false);
 const empty=withFinishingPotentialRows([labor],candidates);assert.equal(empty[0].kind,'finishing-candidates');assert.equal(empty[0].showHeader,true);
 assert.equal(phaseOf(line),phases[1]);
});

test('profit margin is calculated from proposed selling price after cost, without changing priced quantities or VAT',async()=>{
 const {profitPricing,validProfitMargin}=await import('../lib/mep-estimator.mjs');
 const p=makeProject(0,false,catalog),s=p.scenarios[0],before=totals(s);
 s.profitMarginPercent=20;
 const actual=profitPricing(s,1000);assert.deepEqual(actual,{margin:20,cost:1000,profit:250,selling:1250});
 assert.deepEqual(totals(s),before);assert.ok(workspaceOK({projects:[p]}));
 assert.equal(profitPricing({...s,profitMarginPercent:0},1000).selling,1000);
 assert.equal(validProfitMargin(100),false);assert.equal(validProfitMargin(-1),false);assert.equal(validProfitMargin(''),true);
 assert.ok(summaryRows(p,true).some(r=>r[0]==='قيمة الربح المقترح قبل الضريبة'));
 assert.ok(!summaryRows(p).some(r=>r[0]==='قيمة الربح المقترح قبل الضريبة'));
 s.profitMarginPercent=100;assert.ok(!workspaceOK({projects:[p]}));
});


import {newStudyMetadata,studyProjectName,studyDistrict,studyLocation,filterStudies} from '../lib/mep-estimator.mjs';
test('new draft requires project and client, preserves separate study label, district and city',()=>{
 assert.equal(newStudyMetadata({client:'عميل'}),null);
 assert.equal(newStudyMetadata({projectName:'سديم 195'}),null);
 const metadata=newStudyMetadata({name:'مقايسة السباكة',projectName:' سديم 195 ',client:' شركة زات الإعمار ',district:'حي الصفا',location:'الرياض'});
 const p={...makeProject(0,false,catalog),...metadata};assert.ok(workspaceOK({projects:[p]}));
 assert.equal(p.name,'مقايسة السباكة');assert.equal(studyProjectName(p),'سديم 195');assert.equal(studyDistrict(p),'حي الصفا');
 assert.equal(studyLocation(p),'الرياض / حي الصفا');
 const snapshot=quoteSnapshot(p,p.scenarios[0]);assert.equal(snapshot.project.name,'سديم 195');assert.equal(snapshot.project.district,'حي الصفا');assert.equal(snapshot.project.location,'الرياض / حي الصفا');
 assert.ok(validQuoteSnapshot(snapshot));const blank=blankQuoteSnapshot(p,p.scenarios[0]);assert.equal(blank.project.name,'');assert.equal(blank.project.location,'');assert.equal(blank.project.district,undefined);
 const unchanged=JSON.parse(JSON.stringify(p));assert.deepEqual(p,unchanged);
});
test('customer and district filters combine and support legacy location without mutating saved drafts',()=>{
 const actual={name:'سديم 195',client:'شركة زات الإعمار',location:'الرياض / حي الصفا'};
 const other={name:'مشروع آخر',client:'شركة أخرى',district:'حي الصفا',location:'الرياض'};
 const third={name:'مشروع ثالث',client:'شركة زات الإعمار',district:'حي النرجس',location:'الرياض'};
 const list=[actual,other,third];
 assert.equal(studyDistrict(actual),'حي الصفا');assert.deepEqual(filterStudies(list,{client:'زات الاعمار',district:'الصفا'}),[actual]);
 assert.deepEqual(filterStudies(list,{district:'الصفا'}),[actual,other]);assert.deepEqual(filterStudies(list,{client:'زات الإعمار'}),[actual,third]);
 assert.deepEqual(filterStudies(list,{district:'حي غير موجود'}),[]);assert.equal(studyLocation(actual),'الرياض / حي الصفا');assert.equal(studyProjectName(actual),'سديم 195');assert.equal(actual.district,undefined);
 assert.equal(studyLocation({...actual,district:'حي الصفا'}),'الرياض / حي الصفا');
});

test('project, client, district and city filters combine without crossing city and district',()=>{
 const a={name:'دراسة سباكة',projectName:'مشروع الأندلس',client:'شركة زات الإعمار',location:'الرياض',district:'حي الياسمين'};
 const b={name:'مشروع الأندلس',client:'شركة زات الإعمار',location:'جدة / حي الياسمين'};
 const c={name:'مشروع ثالث',client:'شركة أخرى',location:'الرياض / حي الياسمين'};
 const list=[a,b,c];
 assert.deepEqual(filterStudies(list,{project:'الاندلس'}),[a,b]);
 assert.deepEqual(filterStudies(list,{city:'الرياض'}),[a,c]);
 assert.deepEqual(filterStudies(list,{project:'الاندلس',client:'زات الاعمار',district:'الياسمين',city:'الرياض'}),[a]);
 assert.deepEqual(filterStudies(list,{city:'الياسمين'}),[]);
 assert.deepEqual(filterStudies(list,{city:'جدة',project:'الاندلس'}),[b]);
 assert.deepEqual(filterStudies(list,{}),list);
});

import {finishingPotentialCandidates} from '../lib/mep-estimator.mjs';
const scopedTestCatalog=[...catalog,{...catalog[0],code:'P-TEST-FINISH',stage:'تشطيب',name:'توريد وتركيب صنبور'},{...catalog[1],code:'E-TEST-FOUND',stage:'تأسيس',name:'مواسير الكهرباء'},{...catalog[2],code:'H-TEST-FOUND',stage:'تأسيس',name:'مسارات النحاس'}];
test('plumbing, electrical and combined MEP expose foundation and complete scopes, while historical HVAC supply-install remains scoped',()=>{
 for(const parent of ['villa-plumbing','apartment-plumbing','villa-electric','apartment-electric','villa-mep','apartment-mep','hvac-split','hvac-concealed','hvac-package']){
  const options=serviceScopeOptions(parent);
  assert.deepEqual(options.map(o=>o.label),['تأسيس فقط',parent.startsWith('hvac')?'توريد وتركيب':'تأسيس وتوريد وتركيب']);
  for(const option of options){
   const p=makeServiceProject(option.key,option.types[0],scopedTestCatalog,'مسكن الكيان'),s=p.scenarios[0];
   assert.equal(s.serviceKey,option.key);
   assert.ok(workspaceOK({projects:[p]}),option.key);
   assert.ok(s.items.every(r=>serviceAllowsRow(option.key,r)),option.key);
   assert.equal(findMepService(option.key).baseKey,parent);
   assert.equal(reconcileCatalog({projects:[p]},scopedTestCatalog).doc.projects[0].scenarios[0].items.length,s.items.length);
  }
  assert.ok(findMepService(parent));
 }
 assert.equal(serviceScopeOptions('villa-electric').length,2);
 assert.deepEqual(serviceScopeOptions('villa-structure-material'),[]);
 const foundations=makeServiceScenario('villa-plumbing-foundation',0,scopedTestCatalog);
 const supply=makeServiceScenario('villa-plumbing-supply-install',0,scopedTestCatalog);
 const expected=scopedTestCatalog.filter(r=>r.trade==='سباكة');
 assert.ok(foundations.items.every(r=>r.stage==='تأسيس'));assert.ok(supply.items.some(r=>r.stage==='تأسيس')&&supply.items.some(r=>r.stage!=='تأسيس'));
 assert.equal(supply.items.length,expected.length);
 const pre=makeServiceScenario('hvac-concealed-foundation',0,scopedTestCatalog),install=makeServiceScenario('hvac-concealed-supply-install',0,scopedTestCatalog);
 assert.equal(pre.quoteKind,undefined);assert.equal(install.quoteKind,HVAC_QUOTE_KIND);
 assert.ok(install.concealedDraft.rows.every(r=>r.group!==4));
 assert.match(install.concealedDraft.sections[7],/مقايسة مستقلة/);
});
test('scope validation prevents accidental cross-stage basket additions and preserves old records',()=>{
 const foundation=makeServiceScenario('villa-plumbing-foundation',0,[],'مسكن الكيان','manual');
 const supply=makeServiceScenario('villa-plumbing-supply-install',0,[],'مسكن الكيان','manual');
 const f=scopedTestCatalog.find(r=>r.trade==='سباكة'&&r.stage==='تأسيس'),q=scopedTestCatalog.find(r=>r.trade==='سباكة'&&r.stage!=='تأسيس');
 assert.ok(f&&q);
 assert.deepEqual(addEstimateBasketRows(foundation,[q]).added,[]);
 assert.equal(addEstimateBasketRows(supply,[f]).added.length,1);
 assert.equal(addEstimateBasketRows(foundation,[f]).added.length,1);
 assert.equal(addEstimateBasketRows(supply,[q]).added.length,1);
 assert.deepEqual(finishingPotentialCandidates(foundation,[q],'سباكة'),[]);
 const legacy=makeServiceScenario('villa-plumbing',0,scopedTestCatalog);
 assert.ok(legacy.items.some(r=>r.stage==='تأسيس')&&legacy.items.some(r=>r.stage!=='تأسيس'));
});

test('a cross-stage component is independently priceable without an invalid missing parent link',()=>{
 const part={...scopedTestCatalog[0],code:'P-CROSS-PART',componentOf:'P-001',stage:'تشطيب',name:'غطاء صفاية'};
 const p=makeServiceProject('villa-plumbing-supply-install',0,[...scopedTestCatalog,part]);
 const separated=p.scenarios[0].items.find(r=>r.code===part.code);
 assert.equal(separated.componentOf,'P-001');
 assert.equal(separated.sourceParent,undefined);
 assert.ok(workspaceOK({projects:[p]}));
 const f=makeServiceProject('villa-plumbing-foundation',0,[...scopedTestCatalog,part]);
 assert.match(f.scenarios[0].items.find(r=>r.code==='P-001').basis,/راجع استبعاد/);
 assert.ok(workspaceOK({projects:[f]}));
});
import {draftReference} from '../lib/mep-estimator.mjs';
test('reserved quotation number is consistent in draft, official first issue and reissue across calendar years',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0];s.draftQuoteNumber='125';s.draftQuoteYear='2027';p.client='شركة تجريبية';
 assert.equal(draftReference(s),'MEP-2027-000125');
 const snap=quoteSnapshot(p,s);assert.equal(referenceNumber(null,snap),'MEP-2027-000125');assert.ok(validQuoteSnapshot(snap));
 assert.ok(buildMepQuotePrintHtml(snap).includes('MEP-2027-000125'));
 assert.equal(referenceNumber({quote_number:125,issued_on:'2028-01-02',snapshot:snap}),'MEP-2027-000125');
 assert.equal(referenceNumber({quote_number:129,issued_on:'2028-01-02',snapshot:snap}),'MEP-2028-000129');
 assert.equal(referenceNumber({quote_number:125,issued_on:'2028-01-02',draft_quote_number:'125',draft_quote_year:'2027'}),'MEP-2027-000125');
 assert.equal(referenceNumber(null,blankQuoteSnapshot(p,s)),'مسودة غير مرقمة');
 assert.equal(draftReference({draftQuoteNumber:'bad',draftQuoteYear:'2027'}),'');
 assert.ok(!workspaceOK({projects:[{...p,scenarios:[{...s,draftQuoteNumber:'bad'}]}]}));
});

import {pricingCustomerOptions,filterPricingCustomers} from '../lib/mep-estimator.mjs';
test('pricing customer choices reuse approved project names, deduplicate aliases and exclude archived or unavailable projects',()=>{
 const projects=[{module:'projects',data:{main_customer:'شركة مسكن الين'}},{module:'projects',data:{main_customer:'شركة مسكن ألين العقارية'}},{module:'projects',data:{main_customer:'شركة زات الإعمار للمقاولات'}},{module:'projects',data:{main_customer:'شركة تجريبية محذوفة',_deleted:true}},{module:'projects',data:{main_customer:'شركة تجريبية مؤرشفة',_archived:true}},{in_manager_register:false,data:{main_customer:'شركة تجريبية غير متاحة'}},{module:'employees',data:{main_customer:'اسم موظف لا يمثل عميلا'}}];
 const list=pricingCustomerOptions(projects);
 assert.equal(list.filter(x=>x==='شركة مسكن ألين العقارية').length,1);
 assert.ok(list.includes('شركة زات الإعمار للمقاولات'));
 assert.ok(!list.some(x=>x.includes('تجريبية')));assert.ok(!list.includes('اسم موظف لا يمثل عميلا'));
 assert.deepEqual(filterPricingCustomers(list,'مسكن سيل'),['شركة مسكن ألين العقارية']);
 assert.deepEqual(filterPricingCustomers(list,'زات الاعمار'),['شركة زات الإعمار للمقاولات']);
 assert.deepEqual(filterPricingCustomers(list,'عميل جديد غير مسجل'),[]);
 assert.equal(newStudyMetadata({projectName:'مشروع اختبار',client:'عميل جديد غير مسجل'}).client,'عميل جديد غير مسجل');
});

import {pricingProjectOptions,filterPricingProjects,pricingProjectSelection,pricingProjectManual} from '../lib/mep-estimator.mjs';
test('project register lookup searches codes and Arabic names, preserves duplicate names by ID and respects register visibility',()=>{
 const projects=[
  {id:'101',module:'projects',data:{name:'مشروع أدوار الربيع',code:'MK-495'}},
  {id:'102',module:'projects',data:{project_name:'مشروع أدوار الربيع',project_code:'MK-496'}},
  {id:'103',module:'projects',data:{name:'محذوف',_deleted:true}},
  {id:'104',module:'projects',data:{name:'مؤرشف',_archived:true}},
  {id:'105',module:'projects',in_manager_register:false,data:{name:'خاص'}},
  {id:'106',module:'employees',data:{name:'موظف'}},
  {id:'101',module:'projects',data:{name:'مكرر'}}
 ];
 const choices=pricingProjectOptions(projects);
 assert.equal(choices.length,2);
 assert.deepEqual(filterPricingProjects(choices,'ادوار 496').map(x=>x.id),['102']);
 assert.deepEqual(filterPricingProjects(choices,'MK-495').map(x=>x.id),['101']);
 const original={projectId:'',projectName:'مسودة',client:'العميل',district:'حي الصفا',name:'دراسة سباكة'};
 const linked=pricingProjectSelection(original,choices,'102');
 assert.deepEqual(linked,{...original,projectId:'102',projectName:'مشروع أدوار الربيع'});
 assert.deepEqual(pricingProjectSelection(linked,choices,'999'),linked);
 assert.deepEqual(pricingProjectSelection(linked,choices,''),{...linked,projectId:''});
 assert.deepEqual(pricingProjectManual(linked,'مشروع جديد'),{...linked,projectId:'',projectName:'مشروع جديد'});
 assert.deepEqual(pricingProjectManual(linked,linked.projectName),linked);
});

import {pricingStudyRegister,filterIssuedPricingQuotes} from '../lib/mep-estimator.mjs';
test('pricing register groups linked project studies, preserves unrelated independent projects and filters by client and district',()=>{
 const projects=[
  {id:'s1',projectId:'p1',projectName:'سديم 195',client:'شركة زات',district:'حي الصفا',location:'الرياض',scenarios:[{id:'v1'},{id:'v2'}]},
  {id:'s2',projectId:'p1',projectName:'سديم 195',client:'شركة زات',district:'حي الصفا',location:'الرياض',scenarios:[{id:'v3'}]},
  {id:'s3',projectName:'سديم 195',client:'شركة أخرى',district:'حي الملز',location:'الرياض',scenarios:[{id:'v4'}]},
 ];
 const groups=pricingStudyRegister(projects);
 assert.equal(groups.length,2);
 assert.deepEqual(groups[0].studies.map(x=>x.variant.id),['v1','v2','v3']);
 assert.equal(groups[1].key,'study:s3');
 assert.equal(pricingStudyRegister(projects,{client:'زات',district:'الصفا'}).length,1);
 assert.equal(pricingStudyRegister(projects,{city:'جدة'}).length,0);
 assert.equal(pricingStudyRegister([]).length,0);
 const quotes=[{quote_number:10,study_name:'سديم 195',client_name:'زات الإعمار',scenario_name:'سباكة'},{quote_number:11,study_name:'فلل أخرى',client_name:'شركة أخرى',scenario_name:'كهرباء'}];
 assert.deepEqual(filterIssuedPricingQuotes(quotes,'سديم الاعمار').map(x=>x.quote_number),[10]);
 assert.equal(filterIssuedPricingQuotes(quotes,'كهرباء').length,1);
});

import {executionRows,isExecutionRow,projectExpenseRows,projectExpenseTotals,projectExpenseCost,validProjectExpenses} from '../lib/mep-estimator.mjs';
test('optional execution lump sums replace only priced technician/helper day labor in their own trade',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0],base=totals(s);
 s.items=executionRows(s);assert.equal(s.items.filter(isExecutionRow).length,2);
 assert.equal(totals(s).pre,base.pre);
 const electric=s.items.find(r=>isExecutionRow(r)&&r.trade==='كهرباء');
 electric.qty=[1,0,0];electric.labor=500;electric.reviewed=true;
 assert.equal(totals(s).electric,500);assert.equal(totals(s).pre,base.pre-150+500);
 const tech=s.items.find(r=>r.code==='E-001');assert.equal(rowCost(tech,costMap(s.items)).status,'مشمول بالتنفيذ المقطوعي');assert.equal(tech.qty[0],1);assert.equal(tech.labor,50);
 electric.excluded=true;assert.equal(totals(s).pre,base.pre);assert.ok(workspaceOK({projects:[p]}));
});
test('shared expenses persist and contribute once to cost and selected VAT; basket-only quote ignores them',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0],base=totals(s);
 assert.equal(projectExpenseTotals(s).amount,0);
 s.projectExpenses=projectExpenseRows(s);s.projectExpenses[0].qty=2;s.projectExpenses[0].rate=150;s.projectExpenses[0].taxable=true;
 s.projectExpenses[1].rate=200;
 assert.ok(validProjectExpenses(s.projectExpenses));assert.ok(workspaceOK({projects:[p]}));
 assert.equal(projectExpenseCost(s.projectExpenses[0]),300);assert.equal(totals(s).projectServices,500);assert.equal(totals(s).pre,base.pre+500);assert.equal(totals(s).vat,base.vat+45);
 assert.equal(totals({...s,fromPriceBasket:true}).pre,base.pre);
 const html=buildMepQuotePrintHtml(quoteSnapshot(p,s));assert.ok(html.includes('مصروفات خدمات المشروع'));assert.ok(html.includes('كيبل التغذية المؤقتة'));
 s.projectExpenses[0].qty='';assert.equal(projectExpenseTotals(s).incomplete,1);
 s.projectExpenses[0].rate=-100;assert.equal(workspaceOK({projects:[p]}),false);
});

import {originalPricingRows} from '../lib/mep-estimator.mjs';
test('optional execution rows never replace or reorder previous plumbing and electric takeoff rows',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0];
 const before=originalPricingRows(s.items);
 const after=originalPricingRows(executionRows(s));
 assert.deepEqual(after,before);
 const execution=executionRows(s).find(r=>r.trade==='كهرباء'&&isExecutionRow(r));
 execution.qty=[1,0,0];execution.labor=500;
 const augmented={...s,items:[...s.items,execution]};
 assert.deepEqual(originalPricingRows(augmented.items),before);
 assert.equal(originalPricingRows(augmented.items).some(isExecutionRow),false);
 assert.equal(totals({...augmented,items:augmented.items.map(r=>isExecutionRow(r)?{...r,excluded:true}:r)}).pre,totals(s).pre);
});

import {validateCatalogEdit,applyCatalogOverrides,manualCatalogCode} from '../lib/mep-catalog-admin.mjs';
import {sourceBasketCatalog} from '../lib/mep-price-basket.mjs';
test('director-created price basket rows preserve reference prices, work phase, and original studies',()=>{
 const code='CAT-123456ABCDEF',input={action:'create',code,revision:0,name:'إنارة موقع تجريبية',unit:'عدد',trade:'كهرباء',stage:'تركيب',basis:'مواصفة تجريبية',material:50,labor:20};
 assert.ok(manualCatalogCode(code));const patch=validateCatalogEdit(input);assert.ok(patch);
 assert.equal(patch.catalog_trade,'كهرباء');assert.equal(patch.catalog_stage,'تركيب');
 assert.equal(validateCatalogEdit({...input,code:'P-001'}),null);assert.equal(validateCatalogEdit({...input,revision:1}),null);assert.equal(validateCatalogEdit({...input,trade:'invalid'}),null);assert.equal(validateCatalogEdit({...input,material:-1}),null);
 const record={...patch,code,revision:1};
 const rows=sourceBasketCatalog([],catalog,[record]);const newRow=rows.find(r=>r.code===code);
 assert.equal(newRow.material,50);assert.equal(newRow.labor,20);assert.equal(newRow.catalogRevision,1);
 const quote=addBasketRows([], [newRow]);assert.equal(quote.added[0],code);assert.equal(quote.rows[0].sourceCode,code);assert.equal(quote.rows[0].labor,20);
 const changed=validateCatalogEdit({...input,action:'edit',revision:1,material:80});assert.ok(changed);
 const edited=applyCatalogOverrides(catalog,[{...record,...changed,revision:2}]);assert.equal(edited.find(r=>r.code===code).material,80);
 assert.equal(quote.rows[0].material,50);assert.ok(!applyCatalogOverrides(catalog,[{...record,deleted:true}]).some(r=>r.code===code));
 assert.equal(catalog.length,3);
});

import {editableQuoteCopy} from '../lib/mep-estimator.mjs';
test('independent quote edit preserves original quantities and totals, shared expenses, VAT, and issued snapshot',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0];p.client='عميل الاختبار';
 const priced=estimatePricingScenario(s);for(const r of priced.items){r.reviewed=true;}
 s.projectExpenses=[{id:'service-a',name:'إنارة الموقع',unit:'مقطوعية',qty:2,rate:100,taxable:true}];
 const original=quoteSnapshot(p,s),originalJson=JSON.stringify(s),copy=editableQuoteCopy(s);
 assert.equal(copy.quoteSource,'basket');assert.ok(copy.quoteItems.length>0);assert.equal(JSON.stringify(s),originalJson);
 const before=quoteSnapshot(p,copy);assert.equal(before.amounts.pre,original.amounts.pre);assert.equal(before.amounts.vat,original.amounts.vat);
 assert.ok(validQuoteSnapshot(before));assert.equal(quoteIssueError(before),'');
 const first=copy.quoteItems[0];first.name='بند معدل للعميل';first.material=200;first.reviewed=true;copy.quoteVat=10;copy.quoteProjectExpenses[0].rate=50;
 assert.equal(s.vat,15);assert.equal(s.projectExpenses[0].rate,100);assert.equal(JSON.stringify(s),originalJson);
 const after=quoteSnapshot(p,copy);assert.ok(after.scenario.items.some(r=>r.name==='بند معدل للعميل'));assert.equal(after.scenario.vat,10);
 assert.ok(buildMepQuotePrintHtml(after).includes('بند معدل للعميل'));assert.ok(buildMepQuotePrintHtml(after).includes('إنارة الموقع'));
 assert.ok(!original.scenario.items.some(r=>r.name==='بند معدل للعميل'));assert.ok(validQuoteSnapshot(after));
 const revision=editableQuoteCopy(original.scenario,s);assert.equal(quoteSnapshot(p,revision).amounts.pre,original.amounts.pre);
});
test('copy quote charges only effective detailed rows and does not resurrect suppressed technician labor',()=>{
 const p=makeProject(0,false,catalog),s=p.scenarios[0];s.items=executionRows(s);
 const lump=s.items.find(r=>isExecutionRow(r)&&r.trade==='كهرباء');lump.qty=[1,0,0];lump.labor=600;lump.reviewed=true;
 const copy=editableQuoteCopy(s);assert.ok(!copy.quoteItems.some(r=>r.code==='E-001'));assert.ok(copy.quoteItems.some(r=>r.code===lump.code));
 assert.equal(totals(quotePricingScenario(copy)).pre,totals(estimatePricingScenario(s)).pre);
});

import {restoreFoundationCatalog,newPricingMetadata,riyadhQuoteDate,validPricingUnitCount,validPricingQuoteDate} from '../lib/mep-estimator.mjs';
test('legacy supply-install MEP scope recovers complete foundation rows without modifying priced items or totals',()=>{
 const p=makeServiceProject('villa-mep-supply-install',0,scopedTestCatalog),s=p.scenarios[0];
 s.items=s.items.filter(r=>r.stage!=='تأسيس');
 const prior=s.items.map(r=>({...r,qty:[...r.qty]})),pre=totals(s).pre;
 const migrated=reconcileCatalog({projects:[p]},scopedTestCatalog);assert.ok(migrated.changed);
 const restored=migrated.doc.projects[0].scenarios[0];
 assert.ok(restored.items.some(r=>r.trade==='سباكة'&&r.stage==='تأسيس'));
 assert.ok(restored.items.some(r=>r.trade==='كهرباء'&&r.stage==='تأسيس'));
 assert.deepEqual(restored.items.filter(r=>r.stage!=='تأسيس'),prior);
 assert.ok(restored.items.filter(r=>r.stage==='تأسيس').every(r=>r.qty[0]===''&&!r.reviewed));
 assert.equal(totals(restored).pre,pre);assert.ok(workspaceOK(migrated.doc));
 assert.equal(reconcileCatalog(migrated.doc,scopedTestCatalog).changed,false);
 const manual={...s,takeoffMode:'manual'};
 assert.equal(reconcileCatalog({projects:[{...p,scenarios:[manual]}]},scopedTestCatalog).changed,true);
 const independent={...manual,serviceKey:'villa-mep'};assert.equal(reconcileCatalog({projects:[{...p,scenarios:[independent]}]},scopedTestCatalog).changed,false);
 assert.ok(restoreFoundationCatalog(manual,scopedTestCatalog).items.some(r=>r.stage==='تأسيس'));
});
test('new pricing metadata validates Riyadh offer dates, persists count in draft and snapshot, and never multiplies BOQ costs',()=>{
 const p=makeServiceProject('villa-plumbing-foundation',0,scopedTestCatalog),s=p.scenarios[0];
 const pre=totals(s).pre;
 assert.equal(riyadhQuoteDate(new Date('2027-01-01T22:30:00Z')),'2027-01-02');
 assert.deepEqual(newPricingMetadata({unitCount:5,quoteDate:'2027-01-02'}),{unitCount:5,quoteDate:'2027-01-02'});
 assert.equal(newPricingMetadata({unitCount:0,quoteDate:'2027-01-02'}),null);
 assert.equal(newPricingMetadata({unitCount:1,quoteDate:'2027-02-29'}),null);
 assert.equal(validPricingQuoteDate('2028-02-29'),true);assert.equal(validPricingUnitCount(1.5),false);
 Object.assign(s,{unitCount:5,quoteDate:'2027-01-02'});
 assert.ok(workspaceOK({projects:[p]}));assert.equal(totals(s).pre,pre);
 const snap=quoteSnapshot(p,s);assert.equal(snap.scenario.unitCount,5);assert.equal(snap.scenario.quoteDate,'2027-01-02');
 assert.equal(blankQuoteSnapshot(p,s).scenario.unitCount,undefined);assert.equal(blankQuoteSnapshot(p,s).scenario.quoteDate,undefined);
 assert.ok(summaryRows(p).some(x=>x[0]==='عدد الوحدات'&&x[1]===5));assert.ok(summaryRows(p).some(x=>x[0]==='تاريخ العرض'&&x[1]==='2027-01-02'));
 const html=buildMepQuotePrintHtml(snap);assert.match(html,/تاريخ العرض:<\/b> 2027-01-02/);assert.match(html,/عدد الوحدات:<\/b> 5/);
});

import {createManualStudyRow} from '../lib/mep-estimator.mjs';
import {foundationSections} from '../lib/mep-foundation-sections.mjs';
import {pricingUnitKey,studyUnitRate,studyUnitPriceReference} from '../lib/mep-price-basket.mjs';
test('manual line creation is local to the estimate, respects section, scope and validates manual rates',()=>{
 const p=makeServiceProject('villa-plumbing-foundation',0,scopedTestCatalog),s=p.scenarios[0],original=s.items.slice();
 const section=foundationSections('سباكة')[0].id;
 const input={code:'CUSTOM-test-1',trade:'سباكة',stage:'تأسيس',section,name:'صنف يدوي',description:'مواصفة',unit:'عدد',qty:2,material:80,labor:20,note:'تجريبي'};
 const row=createManualStudyRow(s,input);
 assert.ok(row);assert.equal(row.basketId,undefined);assert.equal(row.basketManual,true);
 assert.deepEqual(row.foundationShares,{[section]:1});assert.deepEqual(row.qty,[2,0,0]);
 assert.equal(rowCost(row).total,200);assert.deepEqual(s.items,original);
 assert.ok(workspaceOK({projects:[{...p,scenarios:[{...s,items:[...s.items,row]}]}]}));
 assert.equal(createManualStudyRow(s,{...input,unit:''}),null);
 assert.equal(createManualStudyRow(s,{...input,material:-1}),null);
 assert.equal(createManualStudyRow(s,{...input,trade:'كهرباء'}),null);
 assert.equal(createManualStudyRow(s,{...input,stage:'تشطيب',section:''}),null);
 assert.equal(createManualStudyRow(s,{...input,section:'wrong'}),null);
});
test('unit-price comparison uses independent catalogue and basket values, while local edits never mutate master prices',()=>{
 const reference={code:'P-COMPARE',trade:'سباكة',unit:'عدد',material:100,labor:30};
 const refs=new Map([[reference.code,reference]]);
 const row={...reference,material:155,labor:45,basketManual:true};
 assert.equal(studyUnitRate(row),200);
 assert.deepEqual(studyUnitPriceReference(row,refs,[]),{kind:'full',value:130});
 assert.equal(reference.material,100);assert.equal(reference.labor,30);
 assert.deepEqual(studyUnitPriceReference({...row,unit:'م.ط'},refs,[]),{kind:'different-unit'});
 assert.deepEqual(studyUnitPriceReference({...row,code:'CUSTOM-no-master'},refs,[]),{kind:'none'});
 const basket=[{id:77,trade:'سباكة',price:230,tax_basis:'شامل الضريبة'}];
 const linked={...row,basketId:77,basketUnits:2,basketRateOverride:true};
 assert.deepEqual(studyUnitPriceReference(linked,refs,basket),{kind:'full',value:130});
 assert.deepEqual(studyUnitPriceReference({...linked,code:'CUSTOM-linked'},refs,basket),{kind:'material',value:100});
 assert.equal(studyUnitRate({...row,material:''}),undefined);
 assert.equal(pricingUnitKey('  متر   طولي  '),'متر طولي');
 assert.equal(studyUnitPriceReference(row,refs,[],true).value,30);
});

import {convertTakeoffToManual} from '../lib/mep-estimator.mjs';
test('conversion unlocks the current takeoff without regenerating rows, totals, reference or project metadata',()=>{
 const p=makeServiceProject('villa-mep',0,scopedTestCatalog),s=p.scenarios[0];
 s.draftQuoteNumber='123';s.draftQuoteYear='2027';s.items[0].qty=[2,3,4];s.items[0].material=178;
 const before=structuredClone(s),converted=convertTakeoffToManual(s);
 assert.equal(takeoffMode(converted),'manual');assert.equal(converted.manualTakeoffConverted,true);
 assert.equal(converted.id,before.id);assert.equal(converted.draftQuoteNumber,'123');assert.equal(converted.draftQuoteYear,'2027');
 assert.deepEqual(converted.items,before.items);assert.equal(totals(converted).pre,totals(before).pre);assert.deepEqual(s,before);
 assert.ok(converted.items.every(r=>!isFixedTakeoffRow(converted,r)));
 assert.equal(convertTakeoffToManual(converted),converted);
 assert.deepEqual(rescale({...converted,area:800},scopedTestCatalog),before.items);
 assert.ok(workspaceOK({projects:[{...p,scenarios:[converted]}]}));
 const complete=makeServiceProject('villa-mep-supply-install',0,scopedTestCatalog),manual=convertTakeoffToManual(complete.scenarios[0]);
 const edited={...manual,items:manual.items.filter(r=>r.stage!=='تأسيس')};
 assert.equal(reconcileCatalog({projects:[{...complete,scenarios:[edited]}]},scopedTestCatalog).changed,false);
});

import {quoteDateOrToday} from '../lib/mep-estimator.mjs';
test('missing offer dates default to Riyadh calendar day but saved dates and blank templates stay unchanged',()=>{
 const now=new Date('2027-01-02T21:15:00Z');
 assert.equal(quoteDateOrToday('',now),'2027-01-03');assert.equal(quoteDateOrToday(undefined,now),'2027-01-03');
 assert.equal(quoteDateOrToday('2026-12-31',now),'2026-12-31');
 const p=makeServiceProject('villa-mep',0,scopedTestCatalog),s=p.scenarios[0];
 s.draftQuoteNumber='4';s.draftQuoteYear='2027';
 assert.equal(quoteSnapshot(p,s).scenario.quoteDate,riyadhQuoteDate());
 assert.equal(quoteSnapshot(p,{...s,quoteDate:'2027-01-01'}).scenario.quoteDate,'2027-01-01');
 assert.equal(blankQuoteSnapshot(p,s).scenario.quoteDate,undefined);
 assert.equal(newPricingMetadata({unitCount:1,quoteDate:''}).quoteDate,riyadhQuoteDate());
});

import {switchTakeoffMode,editablePricingRows} from '../lib/mep-estimator.mjs';
test('saved takeoff switches both directions without resetting edited prices, quantities or references',()=>{
 const p=makeServiceProject('villa-mep',0,scopedTestCatalog),s=p.scenarios[0];
 const manual=switchTakeoffMode(s,'manual',scopedTestCatalog);
 manual.draftQuoteNumber='25';manual.draftQuoteYear='2027';manual.items=manual.items.map((r,i)=>i===0?{...r,name:'صنف مخصص',unit:'طقم',qty:[2,0,0],material:55}:r);
 const auto=switchTakeoffMode(manual,'template',scopedTestCatalog);
 assert.equal(takeoffMode(auto),'template');assert.equal(auto.manualTakeoffConverted,undefined);assert.equal(auto.id,manual.id);
 assert.deepEqual(auto.items,manual.items);assert.equal(auto.draftQuoteNumber,'25');assert.equal(totals(auto).pre,totals(manual).pre);
 assert.ok(workspaceOK({projects:[{...p,scenarios:[auto]}]}));
 const empty=makeServiceScenario('villa-mep',0,scopedTestCatalog,'مسكن الكيان','manual'),seeded=switchTakeoffMode(empty,'template',scopedTestCatalog);
 assert.ok(seeded.items.length);assert.ok(seeded.items.every(r=>r.qty[0]===''));assert.equal(totals(seeded).pre,0);
 assert.equal(editablePricingRows([child,...executionRows(s)]).some(r=>r.code===child.code),true);
});

test('study-specific reference overrides persist, restore the published reference and never affect cost',()=>{
 const master={...catalog[0],material:100,labor:30};
 const project=makeProject(0,false,[master]),scenario=project.scenarios[0],row=scenario.items[0],refs=new Map([[master.code,master]]);
 const updated=applyStudyPricingEdits(row,{referenceUnitPriceOverride:175});
 assert.equal(updated.referenceUnitPriceOverride,175);
 assert.equal(studyUnitPriceReference(updated,refs).value,175);
 assert.equal(rowCost(updated).total,rowCost(row).total);
 assert.equal(studyUnitPriceReference(row,refs).value,130);
 assert.equal(applyStudyPricingEdits(updated,{referenceUnitPriceOverride:-1}).referenceUnitPriceOverride,175);
 const restored=applyStudyPricingEdits(updated,{referenceUnitPriceOverride:undefined});
 assert.equal(studyUnitPriceReference(restored,refs).value,130);
 assert.equal(studyUnitPriceReference(applyStudyPricingEdits(updated,{referenceUnitPriceOverride:''}),refs).value,undefined);
 const doc={projects:[{...project,scenarios:[{...scenario,items:[updated]}]}]};
 assert.ok(workspaceOK(JSON.parse(JSON.stringify(doc))));
 assert.equal(workspaceOK({projects:[{...project,scenarios:[{...scenario,items:[{...updated,referenceUnitPriceOverride:-7}]}]}]}),false);
 const manual=createManualStudyRow(scenario,{code:'CUSTOM-reference',trade:'سباكة',stage:'تأسيس',name:'يدوي',unit:'عدد',qty:2,material:20,labor:5,referenceUnitPriceOverride:30});
 assert.equal(manual.referenceUnitPriceOverride,30);assert.equal(rowCost(manual).total,50);
});

import {applyStudyPricingEdits} from '../lib/mep-price-basket.mjs';
