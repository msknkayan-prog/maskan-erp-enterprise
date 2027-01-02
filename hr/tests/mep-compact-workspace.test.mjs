import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const estimator=readFileSync(new URL('../app/mep-estimator.jsx',import.meta.url),'utf8');
const basket=readFileSync(new URL('../app/price-basket.jsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/mep-estimator.css',import.meta.url),'utf8');
test('price basket uses one compact study panel, top charcoal tabs and the unchanged selection workflow',()=>{
 const start=estimator.indexOf('return <section className="mep"');
 const markup=estimator.slice(start);
 const tabs=markup.indexOf('className="mep-tabs mep-workspace-tabs"');
 const study=markup.indexOf('className="mep-block mep-study-panel"');
 const context=markup.indexOf('className="mep-basket-context"');
 const result=markup.indexOf('<PriceBasket catalog={scopedSelectionCatalog}');
 assert.ok(tabs>=0&&tabs<study&&study<context&&context<result);
 assert.ok(markup.includes('onAdd={addFromPriceBasket}'));
 assert.ok(markup.includes('onClick={issueQuote}'));
 assert.ok(markup.includes('onClick={save}'));
 assert.ok(markup.includes('aria-pressed={basketOpen}'));
 assert.ok(basket.includes('onClick={()=>add(catalog.filter(r=>selectedSet.has(r.code)))}'));
 assert.ok(basket.includes('visible.map(r=>'));
 assert.match(css,/\.mep-workspace-tabs button\s*\{[\s\S]*?background:#303034!important/);
 assert.match(css,/\.mep-basket-summary>div\s*\{[\s\S]*?background:#29292d!important/);
 assert.match(css,/\.mep table th\s*\{[\s\S]*?background:#29292d!important/);
 assert.ok(css.includes('@media(max-width:680px)'));
});

test('residential service navigator is above the study panel with ordered scoped navigation and distinct legacy access',()=>{
 const nav=estimator.indexOf('className="mep-block mep-service-navigator"');
 const study=estimator.indexOf('className="mep-block mep-study-panel"');
 assert.ok(nav>=0&&nav<study);
 assert.ok(estimator.includes('serviceGroups.map(group=>'));
 assert.ok(estimator.includes('onClick={()=>openService(service)}'));
 assert.ok(estimator.includes('x.scenarios.some(v=>v.serviceKey===serviceKey)'));
 assert.ok(estimator.includes('makeServiceProject(serviceKey,newDraft.type,catalog,company,newDraft.mode)'));
 assert.ok(estimator.includes('جميع الدراسات والعروض السابقة'));
 assert.ok(estimator.includes('allowedTrades={estimateDestination?'));
 assert.ok(css.includes('grid-template-columns:repeat(3,minmax(0,1fr))'));
});

test('each residential service group folds independently with a keyboard-accessible white heading',()=>{
 assert.ok(estimator.includes('useState({})'));
 assert.ok(estimator.includes('setFoldedServiceGroups(prev=>({...prev,[key]:!prev[key]}))'));
 assert.ok(estimator.includes('aria-expanded={expanded} aria-controls={panelId}'));
 assert.ok(estimator.includes('onClick={()=>toggleServiceGroup(group.key)}'));
 assert.ok(estimator.includes('hidden={!expanded}'));
 assert.match(css,/\.mep-service-group h4 \.mep-service-toggle\{[^}]*color:#fff!important/);
 assert.match(css,/\.mep-service-options\[hidden\]\{display:none!important\}/);
});

test('new draft entry belongs to the opened BOQ, not the service navigator',()=>{
 const nav=estimator.slice(estimator.indexOf('className="mep-block mep-service-navigator"'),estimator.indexOf('className="mep-service-grid"'));
 assert.ok(!nav.includes('onClick={addProject}'));assert.ok(nav.includes('onClick={openStudies}'));
 const form=estimator.indexOf('aria-label="بيانات المسودة الجديدة"');
 const table=estimator.indexOf('<h3>الحصر التفصيلي والأسعار');
 assert.ok(form>0&&form<table);
 assert.ok(estimator.includes('!basketOpen&&newDraft?'));
 assert.ok(estimator.includes('onSubmit={saveNewDraft}'));
 assert.ok(estimator.includes('حفظ كمسودة وبدء التسعير'));
 assert.ok(estimator.includes('if(await saveStudy(next,{commitDocument:true})){'));
 assert.ok(estimator.includes('if(result.created){setNewDraft('));
 assert.ok(!estimator.includes('if(result.created){setDoc(result.doc)'));
 assert.ok(estimator.includes('onClick={addProject}'));
 assert.ok(estimator.includes('aria-label="فلاتر الدراسات"'));
 assert.ok(estimator.includes('filterStudies(activeService?serviceProjects:doc.projects,{client:clientFilter,city:cityFilter})'));
});

test('compact service pills fit content and detailed BOQ has separate trade tabs',()=>{
 assert.match(css,/\.mep-service-grid\{max-width:1080px/);
 assert.match(css,/\.mep-service-options button\{width:auto!important;flex:0 1 auto!important/);
 assert.ok(estimator.includes('mep-estimate-trade-tabs'));
 assert.ok(estimator.includes('r.trade===estimateMode'));
 assert.ok(estimator.includes('onClick={browseEstimate}'));
 assert.ok(basket.includes("purpose==='estimate'"));
});

import {pricingPermission,pricingPermissionChoice,pricingPermissionKey} from '../lib/mep-pricing-permissions.mjs';
test('technical estimation permissions are independent of project costs and financial records',()=>{
 const grants={'projects:view':false,'technical_estimation:view':true,'technical_estimation:create':true,'technical_estimation:edit':true,'technical_estimation:print':true,'technical_estimation:export':true};
 const assistant={role:'administrative_assistant',is_active:true,permissions:JSON.stringify(grants)};
 for(const action of ['view','create','edit','print','export']) assert.equal(pricingPermission(assistant,action),true);
 for(const action of ['delete','approve']) assert.equal(pricingPermission(assistant,action),false);
 assert.equal(pricingPermission({...assistant,is_active:false},'view'),false);
 assert.equal(pricingPermissionChoice('hr',{},'view'),false);
 assert.equal(pricingPermissionChoice('project_manager',{},'view'),true);
 assert.equal(pricingPermissionChoice('projects_director',{'technical_estimation:view':false},'edit'),false);
 assert.equal(pricingPermissionChoice('finance',{},'view'),true);
 assert.equal(pricingPermissionChoice('admin',{},'approve'),true);
 const shell=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.equal(pricingPermissionKey,'technical_estimation');
 assert.ok(shell.includes("pricingPermission(user,'view')"));
 assert.ok(shell.includes("k==='projects'?[k,pricingPermissionKey]"));
 assert.ok(shell.includes('pricingPermissionChoice(memberRole,memberPermissions,action)'));
});

test('unified study retains one review and issue action without scenario or quote-options controls',()=>{
 assert.equal((estimator.match(/onClick=\{issueQuote\}/g)||[]).length,1);
 assert.equal((estimator.match(/onClick=\{reviewQuote\}/g)||[]).length,1);
 assert.ok(estimator.includes('mep-top mep-compact-toolbar'));
 assert.ok(estimator.includes('mep-project-compact'));
 assert.ok(!estimator.includes('السيناريو الحالي'));
 assert.ok(!estimator.includes('<details className="mep-fold mep-quote-options">'));
 assert.ok(!estimator.includes('<details className="mep-fold mep-scenario-settings">'));
 assert.ok(estimator.includes('<details className="mep-fold mep-estimate-settings">'));
 assert.ok(estimator.includes('<details className="mep-fold mep-breakdown-fold">'));
 assert.ok(estimator.includes('<details className="mep-fold mep-contract-templates">'));
 assert.ok(estimator.indexOf('aria-label="ملخص التكاليف"')>estimator.indexOf('<h3>الحصر التفصيلي والأسعار'));
 assert.ok(estimator.includes("s.type===2&&<label>مساحة القبو"));
 assert.ok(!estimator.includes("onClick={()=>addScenario(true)}"));
 assert.ok(!estimator.includes("onClick={deleteScenario}"));
 assert.ok(estimator.includes('x.project.scenarios.length>1'));
 assert.ok(estimator.includes("onClick={showQuotes}"));
 assert.ok(estimator.includes('onClick={browseEstimate}'));
 assert.ok(estimator.includes('onClick={browseQuote}'));
});

import {openServiceStudy,makeProject,makeServiceProject,estimateTradeOptions,workspaceOK,addEstimateBasketRows,estimatePricingScenario,quotePricingScenario,totals} from '../lib/mep-estimator.mjs';
import {serviceGroups} from '../lib/mep-service-navigation.mjs';
import {sourceBasketCatalog,catalogWithBasket,reconcileBasket} from '../lib/mep-price-basket.mjs';
const sampleCatalog=['سباكة','كهرباء','تكييف'].map((trade,i)=>({code:'S-'+i,trade,stage:'تأسيس',name:trade,unit:'عدد',material:10,labor:1,basis:'test',qty:[[1,0,0],[1,0,0],[1,0,0]]}));
test('selecting every service opens a draft only with create permission, and reopening does not duplicate',()=>{
 const doc={projects:[makeProject(0,false,sampleCatalog)]};
 for(const group of serviceGroups)for(const service of group.services){
  const denied=openServiceStudy(doc,service.key,service.types[0],sampleCatalog,'مسكن الكيان','','',false);assert.ok(denied.error);assert.strictEqual(denied.doc,doc);
  const opened=openServiceStudy(doc,service.key,service.types[0],sampleCatalog,'مسكن الكيان');assert.ok(opened.created,service.key);assert.ok(workspaceOK(opened.doc));assert.equal(opened.scenario.serviceKey,service.key);
  const again=openServiceStudy(opened.doc,service.key,service.types[0],sampleCatalog,'مسكن الكيان',opened.project.id,opened.scenario.id,false);assert.equal(again.created,false);assert.strictEqual(again.doc,opened.doc);assert.equal(again.scenario.id,opened.scenario.id);
 }
 assert.ok(estimator.includes('openServiceStudy(doc,service.key,service.types[0],catalog,company,selected,scenario,canCreate)'));
 assert.ok(estimator.includes('ref={studyPanelRef} className="mep-block mep-study-panel"'));
});
test('expanded source basket offers other and structure independently, never in default residential BOQ or fixed Riah MEP quote',()=>{
 const source=[{id:1,name:'General',price:25,trade:'أخرى',stage:'توريد',unit_check:false,tax_basis:'قبل الضريبة',auto_units:1},{id:2,name:'Steel',price:15,trade:'عظم',stage:'تأسيس',unit_check:false,tax_basis:'قبل الضريبة',auto_units:1},{id:3,name:'Legacy duplicate',price:25,trade:'أخرى',stage:'توريد',tax_basis:'قبل الضريبة',superseded_by:1,auto_units:1}];
 const items=sourceBasketCatalog(source,sampleCatalog);assert.ok(items.some(r=>r.code==='SRC-001'));assert.ok(!items.some(r=>r.code==='SRC-003'));
 const p=makeServiceProject('villa-mep',0,sampleCatalog,'رياح الإعمار'),s=p.scenarios[0];assert.deepEqual(estimateTradeOptions(s),['سباكة','كهرباء']);
 const result=addEstimateBasketRows(s,items.filter(r=>r.code.startsWith('SRC-')));assert.equal(result.added.length,2);const next={...s,items:result.rows};assert.ok(workspaceOK({projects:[{...p,scenarios:[next]}]}));
 assert.deepEqual(estimateTradeOptions(next),['سباكة','كهرباء','عظم','أخرى']);assert.ok(next.items.filter(r=>r.addedFromBasket).every(r=>r.qty[0]===''));assert.ok(!quotePricingScenario(next).items.some(r=>['عظم','أخرى'].includes(r.trade)));
 const structure=makeServiceProject('villa-structure-material',0,sampleCatalog).scenarios[0];assert.equal(addEstimateBasketRows(structure,items.filter(r=>r.code.startsWith('SRC-'))).added.length,2);
});
test('automatic source links update material price and keep quantities unchanged; suggested links and retired IDs never auto-link',()=>{
 const base=sampleCatalog[0],row={id:7,name:'New P',price:20,trade:base.trade,stage:base.stage,tax_basis:'قبل الضريبة',auto_code:base.code,auto_units:1,unit_check:false};
 const next=catalogWithBasket(sampleCatalog,[row]);assert.equal(next[0].material,20);
 const doc={projects:[makeProject(0,false,sampleCatalog)]};const refreshed=reconcileBasket(doc,[row],next,sampleCatalog);assert.equal(refreshed.doc.projects[0].scenarios[0].items[0].material,20);assert.deepEqual(refreshed.doc.projects[0].scenarios[0].items[0].qty,doc.projects[0].scenarios[0].items[0].qty);
 assert.equal(catalogWithBasket(sampleCatalog,[{...row,superseded_by:99}])[0].material,10);
});


test('takeoff mode is chosen before first save and manual conversion preserves the same scenario',()=>{
 assert.ok(estimator.includes('aria-label="نوع الحصر للدراسة الجديدة"'));
 assert.ok(estimator.includes("draftField('mode',e.target.value)"));
 assert.ok(!estimator.includes("onClick={()=>changeTakeoffMode('template')}"));
 assert.ok(estimator.includes('aria-label="تغيير نوع الحصر"'));
 assert.match(estimator,/switchTakeoffMode\(s,mode,catalog,company\)/);
 assert.ok(estimator.includes('fixed=isFixedTakeoffRow(s,r)'));
 assert.ok(estimator.includes('className="mep-item-name-edit"'));
 assert.ok(estimator.includes("onChange={e=>updateRow(r.code,'name',e.target.value)}"));
 assert.ok(estimator.includes('onClick={()=>deleteTakeoffRow(r)}'));
 assert.ok(estimator.includes('الحصر اليدوي فارغ'));
});

test('compact takeoff displays one editable total quantity and clear item name without dismantling or floor columns',()=>{
 assert.ok(estimator.includes("['الكود','الصنف','الوصف / المواصفات','الوحدة','الكمية','مواد / وحدة','نسبة الهدر %','أجور / وحدة','سعر الوحدة المرجعي','سعر الوحدة (الدراسة)','الإجمالي','المراجعة','ملاحظة']"));
 assert.ok(estimator.includes('value={takeoffTotalQuantity(r.qty)}'));
 assert.ok(estimator.includes('qty:allocateTakeoffQuantity(r.qty,value)'));
 assert.ok(estimator.includes('editablePricingRows(estimateScenario.items)'));
 assert.ok(!estimator.includes('onClick={()=>toggleDetail(r)}'));
 assert.ok(!estimator.includes("...zones,'الكمية'"));
 assert.ok(!estimator.includes('فصل السعر عن السلة'));
 assert.ok(estimator.includes('لن يتغير سعر الصنف في سلة الأسعار العامة'));
 assert.ok(estimator.includes('tradeReviewCounts.incomplete'));
 assert.ok(css.includes('mep-compact-items col.mep-col-description{width:13%}'));
});


test('finishing potential items use their own expandable control and remain inside the pricing table',()=>{
 assert.match(estimator,/stage===phases\[1\]/);
 assert.match(estimator,/finishingPotentialCandidates\(s,scopedSelectionCatalog\.filter\(unitMatches\),estimateMode,search\)/);
 assert.match(estimator,/withFinishingPotentialRows\(basePricingTableRows,finishingCandidates\)/);
 assert.match(estimator,/entry.kind==='finishing-candidates'/);
 assert.match(estimator,/عرض أصناف محتملة إضافية/);
 assert.match(estimator,/aria-expanded=\{finishingPotentialOpen\}/);
 assert.match(estimator,/finishingPotentialOpen&&finishingCandidates.slice/);
 assert.match(estimator,/onApply=\{applyFinishingPotential\}/);
 assert.match(estimator,/commitPotentialStudyRow\(s,candidate,target,quantity,edits/);
 assert.match(css,/mep-finishing-potential-toggle/);
});

test('pricing grid permits all row field edits and places cost summary, profit and save below the grid',()=>{
 const table=estimator.indexOf('className="mep-block mep-takeoff-panel"');
 assert.ok(estimator.indexOf('className="mep-cost-summary"')>table);
 assert.ok(estimator.indexOf('className="mep-scenario-settings"')===-1||estimator.indexOf('mep-fold mep-scenario-settings')>table);
 assert.ok(estimator.indexOf('mep-post-pricing-profit')>table);
 assert.match(estimator,/حفظ التعديلات/);assert.match(estimator,/await saveStudy\(next,\{commitDocument:true/);
 assert.match(estimator,/input\('name','الصنف'/);assert.match(estimator,/rateInput\('material','سعر المواد'/);
 assert.match(estimator,/profitPricing\(s,t.pre\).selling/);
});

test('pricing row display matches the compact charcoal and alternating finance register theme',()=>{
 const theme=css.slice(css.lastIndexOf('/* Pricing rows — same compact contract and claims register theme'));
 assert.match(theme,/^\/\* Pricing rows[\s\S]*@media screen\s*\{/);
 assert.match(theme,/--mep-register-head:#303034/);
 assert.match(theme,/--mep-register-line:#ddd7cc/);
 assert.match(theme,/--mep-register-alt:#f5f6f7/);
 assert.match(theme,/> thead > tr > th\s*\{[\s\S]*?color:#fff!important/);
 assert.match(theme,/> td\s*\{\s*height:31px!important;padding:3px 6px!important/);
 assert.match(theme,/:nth-child\(even\) > td\{background:var\(--mep-register-alt\)!important\}/);
 assert.match(theme,/mep-foundation-table-section > td\{\s*background:#e9ebee!important/);
 assert.match(theme,/mep-foundation-potential-action:not\(:disabled\)/);
});

test('folded and opened hierarchy headings use the same 31px contract row sizing',()=>{
 const theme=css.slice(css.lastIndexOf('/* Foldable pricing hierarchy'));
 assert.match(theme,/tr:is\(\.mep-group,\.mep-total-row,[^\n]+> td\{\s*box-sizing:border-box!important;height:31px!important;padding:3px 6px!important/);
 assert.match(theme,/tr:is\(\.mep-group,\.mep-foundation-potential-more,\.mep-foundation-section-empty\) button\{\s*box-sizing:border-box!important;min-height:24px!important;height:auto!important/);
 assert.match(theme,/mep-foundation-table-section:nth-child\(even\) > td\{\s*background:var\(--mep-register-alt,#f5f6f7\)!important/);
 assert.match(theme,/mep-foundation-fold-sign\{\s*width:16px!important;height:16px!important/);
 assert.match(theme,/mep-foundation-group-label,\.mep-foundation-section-label\) b\{\s*font-size:11.5px!important/);
 assert.match(estimator,/mep-foundation-section-label" aria-expanded=\{entry.open\}/);
 assert.match(estimator,/mep-foundation-group-label" aria-expanded=\{entry.open\}/);
});

test('each editable pricing row can save draft inputs, candidate fields reset only after server success',()=>{
 assert.match(estimator,/className="mep-foundation-potential-action mep-save-inputs"/);
 assert.match(estimator,/onClick=\{\(\)=>saveLine\(r.code,section\)\}/);
 assert.match(estimator,/const accepted=await onApply\(candidate,section.id,quantity,edits\);if\(accepted===true\)\{setEdits\(\{\}\);setQuantity\(''\)/);
 assert.match(estimator,/const prepared=synced.basket\?reconcileBasket\(next,synced.basket,synced.catalog,synced.rawCatalog\).doc:next/); assert.match(estimator,/const saved=await saveStudy\(prepared,\{commitDocument:true/);
 assert.match(estimator,/if\(!saved\)\{[^\n]*return false;\}/);
 assert.match(estimator,/if\(!r.ok\)throw Error\(b.error\|\|'تعذر الحفظ'\);[\s\S]*?setDoc\(b.payload\)/);
 assert.match(estimator,/saveRequestRef.current=request/);
 assert.match(estimator,/await saveStudy\(doc,\{successMessage:'تم حفظ مدخلات الصنف/);
 assert.match(css,/button\.mep-save-inputs:not\(:disabled\)/);
});

test('pricing print actions keep internal cost and approved customer quote separate',()=>{
 const start=estimator.indexOf('className="mep-top mep-compact-toolbar"',estimator.indexOf('aria-label="بيانات الدراسة والعرض الحالي"'));
 assert.ok(start>=0&&estimator.slice(start,start+2400).includes('onClick={printCurrentQuote}'));
 assert.match(estimator,/onClick=\{printEstimate\}[^>]*>طباعة التسعيرة الإجمالية/);
 assert.match(estimator,/latestScenario='\+encodeURIComponent\(s.id\)/);
 assert.match(estimator,/issued\?\.snapshot\?\.approval\?\.approved/);
 assert.match(estimator,/writePrint\(w,issued.snapshot,issued\)/);
 const route=readFileSync(new URL('../app/api/mep-quotes/route.js',import.meta.url),'utf8');
 assert.match(route,/url.searchParams.set\('scenario_id','eq.'\+latestScenario\)/);
 assert.match(route,/snapshot\?\.approval\?\.approved===true/);
});


test('internal estimate print includes full totals and margin but not zero-quantity items',async()=>{
 const {buildMepEstimatePrintHtml,buildMepQuotePrintHtml}=await import('../lib/mep-quote-print.mjs');
 const p=makeProject(0,false,[]);p.name='مشروع اختبار';p.client='عميل اختبار';
 const row={code:'TEST1',name:'أنبوب اختبار',trade:'سباكة',stage:'مواد التأسيس',unit:'م',qty:[2,0,0],material:25,labor:5,reviewed:true};
 const s={...p.scenarios[0],items:[row,{...row,code:'TEST2',name:'صنف بلا كمية',qty:[0,0,0]}],profitMarginPercent:20};
 const html=buildMepEstimatePrintHtml(p,s,{company:'مسكن الكيان',printedAt:'2027-01-02'});
 assert.match(html,/التسعيرة الإجمالية للمقايسة/);assert.match(html,/أنبوب اختبار/);assert.doesNotMatch(html,/صنف بلا كمية/);
 assert.match(html,/60\.00/);assert.match(html,/75\.00/);assert.match(html,/مستند داخلي/);
 assert.doesNotMatch(buildMepQuotePrintHtml({project:p,scenario:s},{company:'مسكن الكيان'}),/ملخص هامش الربح والتسعير/);
});

test('study search retains only client and city filters and clears them together',()=>{
 for(const label of ['فلتر اسم العميل','فلتر اسم المدينة'])assert.ok(estimator.includes('aria-label="'+label+'"'));
 assert.match(estimator,/const clearStudyFilters=\(\)=>\{setClientFilter\(''\);setCityFilter\(''\);\}/);
 assert.match(estimator,/onClick=\{clearStudyFilters\} disabled=\{!filtersActive\}/);
 assert.match(css,/mep-study-filters label\{flex:1 1 145px/);
});

test('applicable services independently fold two pricing scopes without opening a draft on their parent',()=>{
 assert.match(estimator,/const choices=serviceScopeOptions\(service.key\)/);
 assert.match(estimator,/aria-expanded=\{scopeExpanded\} aria-controls=\{scopePanel\}/);
 assert.match(estimator,/className="mep-scope-options" hidden=\{!scopeExpanded\}/);
 assert.match(estimator,/onClick=\{\(\)=>openService\(choice\)\}/);
 assert.match(estimator,/draftService\?\.workScope==='supply-install'\?\[\]:foundationGroups/);
 assert.match(estimator,/const scopedSelectionCatalog=useMemo/);
 assert.match(css,/mep-scope-options\[hidden\]\{display:none!important\}/);
});
test('quote reference is read-only; project lookup supports manual entries and district remains manual',()=>{
 assert.ok(estimator.includes('aria-label="رقم العرض (تلقائي)"'));
 assert.ok(estimator.includes('يولد تلقائيًا عند الحفظ'));
 assert.ok(estimator.includes('requestQuoteNumber:true'));
 assert.ok(estimator.includes('setDoc(b.payload)'));
 assert.ok(estimator.includes('value={draftReference(s)'));
 assert.ok(estimator.includes('value={newDraft.projectName}'));
 assert.ok(estimator.includes('value={newDraft.district}'));
 assert.ok(!estimator.includes('فلتر اسم الحي'));
 assert.ok(!estimator.includes('districtFilter'));
 const link=estimator.slice(estimator.indexOf('function linkStudyProject('),estimator.indexOf('async function saveNewDraft'));
 assert.ok(link.includes("pricingProjectSelection"));assert.ok(link.includes("pricingProjectManual"));assert.ok(!link.includes('district'));
});

test('customer selector searches scoped Projects & Cost Centers names in both new and saved studies while preserving manual typing',()=>{
 assert.match(estimator,/const customerChoices=useMemo\(\(\)=>pricingCustomerOptions\(projects\),\[projects\]\)/);
 assert.match(estimator,/PricingCustomerPicker key="new-draft-client" value=\{newDraft.client\} options=\{customerChoices\}/);
 assert.match(estimator,/PricingCustomerPicker key=\{p.id\+'-saved-client'\} value=\{p.client\|\|''\} options=\{customerChoices\}/);
 assert.match(estimator,/filterPricingCustomers\(options,query\)/);
 assert.match(estimator,/onChange\(e.target.value\);setQuery\(e.target.value\)/);
 assert.match(estimator,/role="combobox"/);assert.match(estimator,/role="listbox"/);
 assert.match(estimator,/لا توجد نتائج مطابقة؛ يمكنك إدخال اسم عميل جديد/);
 assert.ok(!estimator.includes('فلتر اسم الحي'));assert.ok(!estimator.includes('فلتر اسم المشروع'));
 assert.match(css,/mep-customer-options\{display:grid;max-height:220px;overflow-y:auto/);
});

test('every priced and proposed BOQ item keeps its controls inline without changing allocation or saving',()=>{
 const horizontal=css.slice(css.lastIndexOf('/* One horizontal line for every priced'));
 assert.match(estimator,/className="mep-review-cell"><div className="mep-review-inline"><span/);
 assert.match(estimator,/className="mep-item-description"><div className="mep-item-inline"/);
 assert.match(estimator,/className="mep-material-cell"><div className="mep-cell-inline mep-material-inline"/);
 assert.match(estimator,/className="mep-row-save"><button/);
 assert.match(horizontal,/\.mep-review-inline,\.mep-row-checks,\.mep-row-save,\.mep-price-source,\.mep-candidate-note/);
 assert.match(horizontal,/flex-flow:row nowrap!important/);
 assert.match(horizontal,/col\.mep-col-review\{width:310px!important\}/);
 assert.match(horizontal,/min-width:1940px!important/);
 assert.match(horizontal,/\.mep-foundation-distribution\[open\]/);
 assert.match(css,/\.mep-takeoff-scroll\{max-width:100%;overflow:auto\}/);
});

test('project name picker links visible register IDs in new and saved pricing studies',()=>{
 assert.match(estimator,/const projectChoices=useMemo\(\(\)=>pricingProjectOptions\(projects\),\[projects\]\)/);
 assert.match(estimator,/PricingProjectPicker key="new-draft-project" value=\{newDraft.projectName\} projectId=\{newDraft.projectId\} options=\{projectChoices\}/);
 assert.match(estimator,/PricingProjectPicker key=\{p.id\+'-saved-project'\} value=\{p.projectName\?\?p.name\}/);
 assert.match(estimator,/filterPricingProjects\(options,query\)/);
 assert.match(estimator,/onSelect\(option.id\)/);
 assert.match(estimator,/projectChoices.map\(x=><option value=\{x.id\}/);
 assert.match(estimator,/pricingProjectSelection\(d,projectChoices,value\)/);
 assert.match(estimator,/pricingProjectSelection\(x,projectChoices,value\)/);
 assert.match(estimator,/pricingProjectManual\(d,name\)/);
 assert.match(estimator,/pricingProjectManual\(x,name\)/);
 assert.match(estimator,/عرض قائمة المشاريع والتكاليف/);
});

test('top pricing tabs open distinct project and issued quote registers with collapsible project groups',()=>{
 assert.match(estimator,/projectsOpen=pane==='projects',quotesOpen=pane==='quotes'/);
 assert.match(estimator,/aria-pressed=\{projectsOpen\} onClick=\{openStudies\}>المشاريع تحت التسعير/);
 assert.match(estimator,/aria-pressed=\{quotesOpen\} onClick=\{showQuotes\}>العروض السابقة/);
 assert.match(estimator,/registerGroups=useMemo\(\(\)=>pricingStudyRegister\(revision>0\?doc.projects:\[\]/);
 assert.match(estimator,/aria-expanded=\{projectRegisterExpanded\}/);
 assert.match(estimator,/hidden=\{!projectRegisterExpanded\}/);
 assert.match(estimator,/aria-expanded=\{expanded\} onClick=\{\(\)=>setExpandedProjects/);
 assert.match(estimator,/expanded&&group.studies.map/);
 assert.match(estimator,/onClick=\{\(\)=>openRegisteredStudy\(project,variant\)\}/);
 assert.match(estimator,/setSelected\(project.id\);setScenario\(variant.id\)/);
 assert.match(estimator,/quotesOpen&&company&&company!=='الكل'\)void loadQuotes\(\)/);
 assert.match(estimator,/filterIssuedPricingQuotes\(quoteList,quoteSearch\)/);
 assert.match(estimator,/onClick=\{\(\)=>openQuote\(q\)\}/);
 assert.match(estimator,/onClick=\{\(\)=>shareApproved\(q\)\}/);
 assert.match(css,/\.mep-register-panel \[hidden\]\{display:none!important\}/);
});

test('original plumbing and electric BOQ is preserved while optional execution and site services live in separate folded panels',()=>{
 assert.match(estimator,/displayRows=useMemo\(\(\)=>editablePricingRows\(estimateScenario.items\)/);
 assert.match(estimator,/onClick=\{showOriginalPricingItems\}>عرض جميع البنود/);
 assert.match(estimator,/function showOriginalPricingItems\(\)\{setStage\('all'\);setReview\('all'\);setSearch\(''\);setFoundationFilter\('all'\)/);
 assert.match(estimator,/className="mep-fold mep-project-services mep-execution-extras"/);
 assert.match(estimator,/estimateScenario.items.filter\(isExecutionRow\).map/);
 assert.match(estimator,/className="mep-fold mep-project-services">/);
});

test('draft and saved pricing metadata include editable unit count and quote date, and original foundation recovery',()=>{
 assert.match(estimator,/unitCount:1,quoteDate:riyadhQuoteDate\(\)/);
 assert.match(estimator,/pricingMeta=newPricingMetadata\(newDraft\)/);
 assert.match(estimator,/\.\.\.v,\.\.\.pricingMeta/);
 assert.match(estimator,/value=\{quoteDateOrToday\(newDraft.quoteDate\)\} required/);
 assert.match(estimator,/value=\{newDraft.unitCount\} required/);
 assert.match(estimator,/value=\{quoteDateOrToday\(s.quoteDate\)\}/);
 assert.match(estimator,/updateScenario\('unitCount',count\)/);
 assert.match(estimator,/onClick=\{recoverFoundationItems\}>استعادة بنود التأسيس/);
 assert.match(estimator,/restoreFoundationCatalog\(s,catalog\)/);
 assert.match(estimator,/choice.workScope==='foundation'/);
});


test('trade tabs and review filters share one non-wrapping horizontal control row',()=>{
 const start=estimator.indexOf('className="mep-takeoff-inline-controls"');
 const filters=estimator.indexOf('className="mep-filters"',start);
 const controls=estimator.slice(start,filters);
 assert.ok(start>=0&&controls.includes('className="mep-tabs mep-estimate-trade-tabs"')&&controls.includes('className="mep-reviews"'));
 const styles=readFileSync(new URL('../app/mep-estimator.css',import.meta.url),'utf8');
 assert.match(styles,/\.mep-takeoff-inline-controls\{[^}]*flex-flow:row nowrap[^}]*overflow-x:auto/);
});


test('takeoff header is title only; operational controls remain below the table',()=>{
 const start=estimator.indexOf('className="mep-block mep-takeoff-panel"');
 const end=estimator.indexOf('className="mep-takeoff-inline-controls"',start);
 const header=estimator.slice(start,end);
 assert.ok(header.includes('الحصر التفصيلي والأسعار'));
 assert.ok(!header.includes('<button')&&!header.includes('mep-actions'));
 const footer=estimator.slice(estimator.indexOf('className="mep-actions mep-takeoff-footer-actions"'),estimator.indexOf('mep-execution-extras'));
 assert.ok(footer.includes('حفظ التعديلات')&&footer.includes('إضافة من سلة البنود والأسعار')&&footer.includes('إضافة بند جديد'));
 assert.ok(!header.includes('mep-execution-shortcuts')&&!header.includes('mep-takeoff-mode'));
 assert.ok(estimator.includes('executionRows(s)'));
});

test('manual item entry stays inside its pricing section and comparison column has correct table alignment',()=>{
 assert.match(estimator,/onClick=\{\(\)=>addRow\(x.id\)\}>\+ إضافة بند جديد/);
 assert.match(estimator,/entry.open&&manualEntry\?\.section===x.id/);
 assert.match(estimator,/ManualPricingRow key=\{manualEntry.code\}/);
 assert.match(estimator,/createManualStudyRow\(scenario,\{\.\.\.entry,\.\.\.fields\}\)/);
 assert.match(estimator,/saveStudy\(next,\{commitDocument:true,successMessage:'تم حفظ البند الجديد في المقايسة فقط'/);
 assert.match(estimator,/aria-label="فلتر وحدة الصنف"/);
 assert.match(estimator,/unitMatches\(r\)&&\(stage/);
 assert.match(estimator,/foundationCandidateLists\(tradeRows\.filter\(unitMatches\),scopedSelectionCatalog\.filter\(unitMatches\)/);
 assert.match(estimator,/finishingPotentialCandidates\(s,scopedSelectionCatalog\.filter\(unitMatches\)/);
 assert.match(estimator,/mep-col-reference/);
 assert.match(estimator,/سعر الوحدة المرجعي','سعر الوحدة \(الدراسة\)'/);
 assert.match(estimator,/PricingReferenceCell row=\{r\} catalogMap=\{masterPriceMap\}/);
 assert.match(estimator,/PricingReferenceCell row=\{shown\}/);
 assert.match(estimator,/mep-foundation-table-section"><td colSpan=\{10\}/);
 assert.match(estimator,/mep-foundation-section-empty"><td colSpan=\{13\}/);
 assert.match(css,/col\.mep-col-reference\{width:120px!important\}/);
});

test('pricing group and phase headings are compact without shrinking item inputs or changing colors',()=>{
 const theme=css.slice(css.lastIndexOf('/* Compact only the foldable heading rows'),css.indexOf('/* Reduce the vertical density'));
 assert.match(theme,/tr\.mep-group:is\(\.mep-foundation-table-group,\.mep-foundation-table-section,\.mep-pricing-phase\) > td\{\s*box-sizing:border-box!important;height:24px!important;min-height:0!important;padding:1px 6px!important/);
 assert.match(theme,/tr\.mep-group:is\([^\n]+\) button\{\s*box-sizing:border-box!important;min-height:20px!important/);
 assert.match(theme,/\.mep-foundation-fold-sign\{\s*width:14px!important;height:14px!important/);
 assert.doesNotMatch(theme,/background:|\bcolor:|tr:not\(\.mep-group\)/);
});

test('actual and proposed detail rows have compact vertical spacing and a synchronized unit header filter',()=>{
 const theme=css.slice(css.lastIndexOf('/* Reduce the vertical density'));
 assert.match(theme,/tr:is\(\.mep-foundation-potential-row,:has\(>td\.mep-item-code\)\) > td\{\s*box-sizing:border-box!important;height:24px!important;min-height:0!important;padding-block:1px!important/);
 assert.match(theme,/min-height:20px!important;height:20px!important;padding-block:1px!important/);
 assert.match(estimator,/className="mep-unit-column-filter" aria-label="فلتر الوحدة في الجدول"[^\n]*value=\{unitFilter\} onChange=\{e=>\{setUnitFilter\(e.target.value\);setLimit\(80\);\}\}/);
 assert.match(estimator,/className="mep-unit-column-filter"[^\n]*unitChoices.map\(unit=>/);
});

test('both takeoff modes share a saved selector and aggregate candidates remain editable',()=>{
 assert.match(estimator,/aria-label="تغيير نوع الحصر" value=\{takeoffMode\(s\)\}[^\n]*changeTakeoffMode\(e.target.value\)/);
 assert.match(estimator,/<option value="template">تلقائي<\/option><option value="manual">يدوي<\/option>/);
 assert.match(estimator,/const enabled=canEdit&&\(existing\|\|canCreate\)/);
 assert.match(estimator,/مرتبط ببند مجمع<\/span>\}<button type="button" className="mep-foundation-potential-action mep-save-inputs"/);
 assert.match(estimator,/displayRows=useMemo\(\(\)=>editablePricingRows\(estimateScenario.items\)/);
});

test('covered candidates retain an editable draft save button and do not display an independent total',()=>{
 const row=estimator.slice(estimator.indexOf('function FoundationPotentialRow'),estimator.indexOf('export default function MepEstimator'));
 assert.match(row,/const enabled=canEdit&&\(existing\|\|canCreate\)/);
 assert.match(row,/\{blocked&&<span className="mep-tag gray"/);
 assert.match(row,/\{blocked\?'—':priced/);
 assert.match(row,/disabled=\{!enabled\|\|!valid\|\|submitting\}/);
 assert.doesNotMatch(estimator,/if\(!canEdit\|\|candidate.blocked/);
});

test('all actual and proposed pricing rows expose a local reference editor and new manual lines accept it',()=>{
 assert.match(estimator,/aria-label=\{'سعر الوحدة المرجعي '\+row.code\}/);
 assert.match(estimator,/onChange=\{value=>updateRow\(r.code,'referenceUnitPriceOverride',value\)\}/);
 assert.match(estimator,/onChange=\{value=>change\('referenceUnitPriceOverride',value\)\}/);
 assert.match(estimator,/rateField\('referenceUnitPriceOverride','سعر الوحدة المرجعي'\)/);
 assert.match(estimator,/استعادة المرجع الأصلي/);
});
