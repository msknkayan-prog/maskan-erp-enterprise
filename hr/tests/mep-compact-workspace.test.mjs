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
 assert.ok(estimator.includes('makeServiceProject(serviceKey,newType,catalog,company)'));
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
 assert.ok(estimator.includes("function openService(service){setServiceKey(service.key);setShowStudies(true)"));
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
 assert.ok(estimator.indexOf('aria-label="ملخص التكاليف"')<estimator.indexOf('<h3>الحصر التفصيلي والأسعار'));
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
