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

test('empty service has no separate panel; create, type selection and save remain in the navigator header',()=>{
 assert.ok(!estimator.includes('className="mep-block mep-service-empty"'));
 assert.ok(!estimator.includes('لا توجد دراسات محفوظة لهذا القسم'));
 assert.ok(estimator.includes('!basketOpen&&activeService&&!serviceProjects.length?null'));
 const header=estimator.slice(estimator.indexOf('mep-service-header-actions'),estimator.indexOf('className="mep-service-grid"'));
 assert.ok(header.includes('activeService&&!serviceProjects.length'));
 assert.ok(header.includes('activeService.types.length>1'));
 assert.ok(header.includes('onClick={addProject}'));
 assert.ok(header.includes('onClick={save}'));
});

test('compact service pills fit content and detailed BOQ has separate trade tabs',()=>{
 assert.match(css,/\.mep-service-grid\{max-width:1080px/);
 assert.match(css,/\.mep-service-options button\{width:auto!important;flex:0 1 auto!important/);
 assert.ok(estimator.includes('mep-estimate-trade-tabs'));
 assert.ok(estimator.includes('r.trade===estimateMode'));
 assert.ok(estimator.includes('onClick={browseEstimate}'));
 assert.ok(basket.includes("purpose==='estimate'"));
});
