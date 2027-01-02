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

test('if service draft cannot be created the navigator retains its controls and error feedback',()=>{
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
import {openServiceStudy,makeProject,makeServiceProject,estimateTradeOptions,workspaceOK} from '../lib/mep-estimator.mjs';
import {serviceGroups} from '../lib/mep-service-navigation.mjs';
const serviceCatalog=['سباكة','كهرباء','تكييف'].map((trade,i)=>({code:'SERVICE-'+i,trade,stage:'تأسيس',name:trade,unit:'عدد',material:10,labor:1,basis:'اختبار',qty:[[1,0,0],[1,0,0],[1,0,0]]}));
test('every service pill opens a scoped new unsaved study on first click and reopens it without duplication',()=>{
 const original={projects:[makeProject(0,false,serviceCatalog)]};
 for(const group of serviceGroups)for(const service of group.services){
  const opened=openServiceStudy(original,service.key,service.types[0],serviceCatalog,'مسكن الكيان');
  assert.equal(opened.created,true,service.key);assert.equal(opened.scenario.serviceKey,service.key);
  assert.equal(opened.scenario.type,service.types[0]);assert.equal(opened.doc.projects.length,2);
  assert.deepEqual(estimateTradeOptions(opened.scenario),service.trades);assert.ok(workspaceOK(opened.doc));assert.equal(original.projects.length,1);
  const again=openServiceStudy(opened.doc,service.key,service.types[0],serviceCatalog,'مسكن الكيان',opened.project.id,opened.scenario.id);
  assert.equal(again.created,false);assert.strictEqual(again.doc,opened.doc);assert.equal(again.scenario.id,opened.scenario.id);
 }
});
test('service navigation preserves the selected existing scenario, company-specific template, and draft cap',()=>{
 const existing=makeServiceProject('villa-mep',0,serviceCatalog,'رياح الإعمار');
 const other=makeServiceProject('villa-mep',3,serviceCatalog,'رياح الإعمار');
 const doc={projects:[existing,other]};
 const opened=openServiceStudy(doc,'villa-mep',3,serviceCatalog,'رياح الإعمار',existing.id,existing.scenarios[0].id);
 assert.equal(opened.project.id,existing.id);assert.equal(opened.scenario.type,0);assert.equal(opened.created,false);assert.ok(opened.scenario.riahMepDraft);
 const limit={projects:Array.from({length:30},()=>makeProject(0,false,serviceCatalog))};
 const failed=openServiceStudy(limit,'villa-mep',3,serviceCatalog,'مسكن الكيان');
 assert.ok(failed.error);assert.strictEqual(failed.doc,limit);
});
test('service click wires the successful result into selection, the unsaved document, and scrolls the actual panel',()=>{
 assert.ok(estimator.includes('const result=openServiceStudy(doc,service.key'));
 assert.ok(estimator.includes('setSelected(result.project.id);setScenario(result.scenario.id)'));
 assert.ok(estimator.includes('if(result.created){setDoc(result.doc);setDirty(true)'));
 assert.ok(estimator.includes('ref={studyPanelRef} className="mep-block mep-study-panel"'));
 assert.ok(estimator.includes('studyPanelRef.current?.scrollIntoView'));
});
