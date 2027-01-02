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
 const result=markup.indexOf('<PriceBasket catalog={selectionCatalog}');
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
 assert.ok(estimator.includes('makeServiceProject(serviceKey,newType,catalog,company,newTakeoffMode)'));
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

test('service tools appear only after selecting a pricing service, even with saved studies',()=>{
 assert.ok(!estimator.includes('className="mep-block mep-service-empty"'));
 assert.ok(!estimator.includes('لا توجد دراسات محفوظة لهذا القسم'));
 assert.ok(estimator.includes('!basketOpen&&activeService&&!serviceProjects.length?null'));
 const header=estimator.slice(estimator.indexOf('className="mep-heading"><h3>حصر التكاليف وعروض الأسعار'),estimator.indexOf('className="mep-service-grid"'));
 assert.ok(header.includes('{activeService&&<div className="mep-actions mep-service-header-actions"'));
 assert.ok(!header.includes('activeService&&!serviceProjects.length'));
 assert.ok(header.includes('activeService.types.map'));
 assert.ok(header.includes('onClick={addProject}'));
 assert.ok(header.includes('onClick={openStudies}'));
 assert.ok(header.includes('onClick={save}'));
 assert.ok(header.includes('جميع الدراسات والعروض السابقة'));
 assert.ok(estimator.includes("setServiceKey(service.key);setShowStudies(true)"));
 assert.ok(estimator.includes("function openStudies(){setServiceKey('');setShowStudies(true)"));
 assert.ok(estimator.includes('{basketOpen&&<><label>نوع الوحدة<select'));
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

test('unified study has one review and issue action, one scenario selector per workflow, and expandable optional sections',()=>{
 assert.equal((estimator.match(/onClick=\{issueQuote\}/g)||[]).length,1);
 assert.equal((estimator.match(/onClick=\{reviewQuote\}/g)||[]).length,1);
 assert.ok(estimator.includes('mep-top mep-compact-toolbar'));
 assert.ok(estimator.includes('mep-project-compact'));
 assert.ok(estimator.includes('mep-study-controls'));
 assert.ok(!estimator.includes('className="mep-block mep-quote-panel"'));
 assert.ok(estimator.includes('<details className="mep-fold mep-quote-options">'));
 assert.ok(estimator.includes('<details className="mep-fold mep-scenario-settings">'));
 assert.ok(estimator.includes('<details className="mep-fold mep-breakdown-fold">'));
 assert.ok(estimator.includes('<details className="mep-fold mep-contract-templates">'));
 assert.ok(estimator.indexOf('aria-label="ملخص التكاليف"')>estimator.indexOf('<h3>الحصر التفصيلي والأسعار'));
 assert.ok(estimator.includes("s.type===2&&<label>مساحة القبو"));
 assert.ok(estimator.includes("onClick={()=>addScenario(true)}"));
 assert.ok(estimator.includes("onClick={deleteScenario}"));
 assert.ok(estimator.includes("onClick={()=>previewQuote(true)}"));
 assert.ok(estimator.includes("onClick={showQuotes}"));
 assert.ok(estimator.includes('onClick={browseEstimate}'));
 assert.ok(estimator.includes('onClick={browseQuote}'));
 assert.ok(css.includes("grid-template-columns:repeat(auto-fit,minmax(130px,1fr))"));
 assert.match(css,/\.mep-fold\[open\]>summary::after\{content:'−'\}/);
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


test('takeoff type is explicit on creation and alternate modes preserve the current scenario',()=>{
 assert.ok(estimator.includes('aria-label="نوع الحصر للدراسة الجديدة"'));
 assert.ok(estimator.includes("onClick={()=>changeTakeoffMode('template')}"));
 assert.ok(estimator.includes("onClick={()=>changeTakeoffMode('manual')}"));
 assert.ok(estimator.includes('addScenario(false,target,s.type)'));
 assert.ok(estimator.includes('سيظل الحصر الحالي محفوظًا'));
 assert.ok(estimator.includes('fixed=isFixedTakeoffRow(s,r)'));
 assert.ok(estimator.includes('className="mep-item-name-edit"'));
 assert.ok(estimator.includes("onChange={e=>updateRow(r.code,'name',e.target.value)}"));
 assert.ok(estimator.includes('onClick={()=>deleteTakeoffRow(r)}'));
 assert.ok(estimator.includes('الحصر اليدوي فارغ'));
 assert.ok(css.includes('mep-takeoff-mode button.selected'));
});

test('compact takeoff displays one editable total quantity and clear item name without dismantling or floor columns',()=>{
 assert.ok(estimator.includes("['الكود','الصنف','الوصف / المواصفات','الوحدة','الكمية','مواد / وحدة','أجور / وحدة','سعر الوحدة','الإجمالي','المراجعة','ملاحظة']"));
 assert.ok(estimator.includes('value={takeoffTotalQuantity(r.qty)}'));
 assert.ok(estimator.includes('qty:allocateTakeoffQuantity(r.qty,value)'));
 assert.ok(estimator.includes('takeoffDisplayRows(estimateScenario.items)'));
 assert.ok(!estimator.includes('onClick={()=>toggleDetail(r)}'));
 assert.ok(!estimator.includes("...zones,'الكمية'"));
 assert.ok(!estimator.includes('فصل السعر عن السلة'));
 assert.ok(estimator.includes('لن يتغير سعر الصنف في سلة الأسعار العامة'));
 assert.ok(estimator.includes('tradeReviewCounts.incomplete'));
 assert.ok(css.includes('mep-compact-items col.mep-col-description{width:13%}'));
});


test('finishing potential items use their own expandable control and remain inside the pricing table',()=>{
 assert.match(estimator,/stage===phases\[1\]/);
 assert.match(estimator,/finishingPotentialCandidates\(s,selectionCatalog,estimateMode,search\)/);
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
 assert.match(estimator,/حفظ التعديلات/);assert.match(estimator,/void saveStudy\(next\)/);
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
