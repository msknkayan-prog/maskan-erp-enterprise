import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogWithBasket,reconcileBasket,linkBasketRow,unlinkBasketRow,validBasketLinks,basketRate} from '../lib/mep-price-basket.mjs';
import {makeProject,totals,costMap,rowCost,workspaceOK} from '../lib/mep-estimator.mjs';
const item={id:1,name:'matching fitting',price:10,trade:'سباكة',unit_hint:'piece',unit_check:false,conflict:false,auto_code:'P-D1',tax_basis:'قبل الضريبة'};
const master=[{code:'P-1',name:'aggregate fitting',trade:'سباكة',stage:'تأسيس',unit:'عدد',material:20,labor:0,qty:[[3,0,0],[1,0,0],[1,0,0]],basis:'initial'},{code:'P-D1',componentOf:'P-1',name:'matching fitting',trade:'سباكة',stage:'تأسيس',unit:'عدد',material:'',labor:0,qty:[[3,0,0],[1,0,0],[1,0,0]],basis:'detail'}];
const row=(s,code)=>s.items.find(r=>r.code===code);
test('seeded prices flow to all three scenarios without double counting aggregate and pieces',()=>{const p=makeProject(0,true,catalogWithBasket(master,[item]));assert.ok(workspaceOK({projects:[p]}));for(const s of p.scenarios){assert.equal(row(s,'P-D1').material,10);assert.equal(row(s,'P-D1').basketId,1);assert.equal(rowCost(row(s,'P-D1'),costMap(s.items)).total,0);row(s,'P-1').detailMode=true;assert.equal(totals(s).pre,(s.type===0?3:1)*10);}});
test('refresh updates linked draft prices and invalidates review, preserves manual prices and quantities',()=>{const p=makeProject(0,true,master);row(p.scenarios[1],'P-D1').material=31;let d={projects:[p]},c=catalogWithBasket(master,[item]);let first=reconcileBasket(d,[item],c);assert.equal(first.changed,true);assert.equal(row(first.doc.projects[0].scenarios[1],'P-D1').material,31);assert.equal(row(first.doc.projects[0].scenarios[0],'P-D1').material,10);row(first.doc.projects[0].scenarios[0],'P-D1').reviewed=true;let changed={...item,price:12};assert.equal(validBasketLinks(first.doc,[changed]),false);let second=reconcileBasket(first.doc,[changed],catalogWithBasket(master,[changed]));const s=second.doc.projects[0].scenarios[0];assert.equal(row(s,'P-D1').material,12);assert.equal(row(s,'P-D1').reviewed,false);assert.deepEqual(row(s,'P-D1').qty,[3,0,0]);assert.ok(validBasketLinks(second.doc,[changed]));assert.equal(reconcileBasket(second.doc,[changed],catalogWithBasket(master,[changed])).changed,false);});
test('ambiguous units and conflicting source prices do not auto link; conversion uses confirmed units',()=>{assert.equal(catalogWithBasket(master,[{...item,unit_check:true}])[1].material,'');assert.equal(catalogWithBasket(master,[{...item,conflict:true}])[1].material,'');assert.equal(basketRate({...item,price:24.12},4),6.03);assert.equal(basketRate({...item,price:115,tax_basis:'شامل الضريبة'},1),100);assert.throws(()=>basketRate(item,0));assert.throws(()=>linkBasketRow({...master[1],trade:'كهرباء'},item));});
test('manual detachment removes link and opts out of re-linking',()=>{const p=makeProject(0,true,catalogWithBasket(master,[item]));const s=p.scenarios[0];s.items=s.items.map(r=>r.code==='P-D1'?{...unlinkBasketRow(r),material:''}:r);const d=reconcileBasket({projects:[p]},[item],catalogWithBasket(master,[item]));assert.equal(row(d.doc.projects[0].scenarios[0],'P-D1').basketId,undefined);assert.equal(row(d.doc.projects[0].scenarios[0],'P-D1').material,'');});
test('stale, tampered or missing prices rejected',()=>{const p=makeProject(0,false,catalogWithBasket(master,[item]));const doc={projects:[p]};assert.ok(validBasketLinks(doc,[item]));assert.equal(validBasketLinks(doc,[]),false);row(p.scenarios[0],'P-D1').material=1;assert.equal(validBasketLinks(doc,[item]),false);});

test('confirmed six-meter pipe price updates all existing untouched templates and retains custom rates',()=>{const pipe={...master[0],code:'P-2',unit:'م.ط',material:8,name:'test pipe',qty:[[60,0,0],[24,0,0],[36,0,0]]};const ref={...item,auto_code:'P-2',auto_units:6,price:60};const base=[pipe],p=makeProject(0,true,base);p.scenarios[1].items[0].material=9;const c=catalogWithBasket(base,[ref]);assert.equal(c[0].material,10);assert.equal(c[0].basketUnits,6);const result=reconcileBasket({projects:[p]},[ref],c,base);assert.equal(result.doc.projects[0].scenarios[0].items[0].material,10);assert.equal(result.doc.projects[0].scenarios[1].items[0].material,9);assert.equal(totals(result.doc.projects[0].scenarios[0]).pre,600);assert.equal(totals(result.doc.projects[0].scenarios[2]).pre,360);});

import {sourceBasketCatalog} from '../lib/mep-price-basket.mjs';
import {addBasketRows} from '../lib/price-basket.mjs';
test('source purchasing unit and converted estimate link cannot duplicate; selected quote follows changed source',()=>{const ref={...item,auto_code:'P-D1'};const c=catalogWithBasket(master,[ref]);const selection=sourceBasketCatalog([ref],c);const source=selection[0];const result=addBasketRows([], [source,row({items:c},'P-D1')]);assert.equal(result.rows.length,1);assert.equal(result.rows[0].basketId,1);const p=makeProject(0,false,c);p.scenarios[0].quoteItems=result.rows;p.scenarios[0].quoteSource='basket';const synced=reconcileBasket({projects:[p]},[{...ref,price:11}],c);assert.equal(synced.doc.projects[0].scenarios[0].quoteItems[0].material,11);assert.equal(validBasketLinks(synced.doc,[{...ref,price:11}]),true);});

import {applySourceOverrides,validateCatalogEdit,applyCatalogOverrides} from '../lib/mep-catalog-admin.mjs';
test('master edits are validated and displayed before tax; archived source stays available to existing links',()=>{
 const edit={code:'SRC-001',revision:0,action:'edit',name:'Edited fitting',unit:'عدد',basis:'Reference',material:125,labor:15};
 const patch=validateCatalogEdit(edit);assert.ok(patch);assert.equal(validateCatalogEdit({...edit,material:-1}),null);assert.equal(validateCatalogEdit({...edit,material:''}),null);
 const o={...patch,code:edit.code,revision:1};const raw={...item,price:115,tax_basis:'شامل الضريبة'};
 const effective=applySourceOverrides([raw],[o]);assert.equal(basketRate(effective[0]),125);assert.equal(raw.price,115);
 const priced=catalogWithBasket(master,effective),selection=sourceBasketCatalog(effective,priced,[o]);const source=selection.find(r=>r.code===o.code);assert.equal(source.name,edit.name);assert.equal(source.labor,15);assert.equal(source.material,125);assert.equal(source.catalogRevision,1);
 const result=addBasketRows([], [source]);const p=makeProject(0,false,priced);p.scenarios[0].quoteItems=result.rows;p.scenarios[0].quoteSource='basket';const saved=JSON.stringify(p);
 assert.ok(validBasketLinks({projects:[p]},effective));
 const archived={...o,deleted:true,revision:2};const after=applySourceOverrides([raw],[archived]);assert.equal(sourceBasketCatalog(after,catalogWithBasket(master,after),[archived]).some(r=>r.code===o.code),false);
 assert.ok(validBasketLinks({projects:[p]},after));assert.equal(JSON.stringify(p),saved);
});
test('manual base catalogue edits and deletion affect selectable rows without altering original master',()=>{
 const o={code:'P-1',revision:1,edited:true,deleted:false,name:'New name',unit:'م.ط',basis:'New spec',material:45,labor:3};
 const rows=applyCatalogOverrides(master,[o]);assert.equal(rows[0].material,45);assert.equal(rows[0].labor,3);assert.equal(rows[0].name,'New name');assert.equal(master[0].material,20);
 const result=addBasketRows([], [rows[0]]);assert.equal(result.rows[0].basketManual,true);
 assert.equal(applyCatalogOverrides(master,[{...o,deleted:true}]).some(r=>r.code==='P-1'),false);
 assert.equal(validateCatalogEdit({...o,action:'edit',material:0,labor:''}).material,0);
});


import {setStudyMaterialRate,studyReferenceRate,restoreStudyMaterialRate} from '../lib/mep-price-basket.mjs';
import {exportRows,quoteSnapshot,validQuoteSnapshot} from '../lib/mep-estimator.mjs';
import {buildMepQuotePrintHtml} from '../lib/mep-quote-print.mjs';
test('study description and negotiated rate retain reference, survive refresh and stay independent',()=>{
 const p=makeProject(0,true,catalogWithBasket(master,[item]));
 const s=p.scenarios[0],r=row(s,'P-D1');row(s,'P-1').detailMode=true;
 const updated=setStudyMaterialRate({...r,description:'نوع خاص <12> مم'},17.5);
 s.items=s.items.map(v=>v.code===r.code?updated:v);
 const doc={projects:[p]};assert.ok(workspaceOK(doc));assert.ok(validBasketLinks(doc,[item]));
 assert.equal(updated.basketId,item.id);assert.equal(studyReferenceRate(updated,[item]),10);
 assert.equal(totals(s).pre,52.5);assert.equal(row(p.scenarios[1],'P-D1').material,10);assert.equal(item.price,10);
 const changed={...item,price:21};const next=reconcileBasket(doc,[changed],catalogWithBasket(master,[changed])).doc;
 const kept=row(next.projects[0].scenarios[0],'P-D1');
 assert.equal(kept.material,17.5);assert.equal(kept.description,'نوع خاص <12> مم');assert.equal(kept.basketRateOverride,true);
 assert.equal(studyReferenceRate(kept,[changed]),21);assert.ok(validBasketLinks(next,[changed]));
 const restored=restoreStudyMaterialRate(kept,[changed]);assert.equal(restored.material,21);assert.equal(restored.basketRateOverride,undefined);assert.equal(restored.description,kept.description);assert.equal(restored.reviewed,false);
 assert.equal(setStudyMaterialRate(kept,-1),kept);
 kept.material=-1;assert.equal(validBasketLinks(next,[changed]),false);kept.material=17.5;
 const exported=exportRows(next.projects[0].scenarios[0]);assert.ok(exported[0].includes('الوصف / المواصفات'));assert.ok(exported.some(v=>v.includes('نوع خاص <12> مم')));
 const snap=quoteSnapshot(next.projects[0],next.projects[0].scenarios[0]);assert.ok(validQuoteSnapshot(snap));const print=buildMepQuotePrintHtml(snap,{includeAll:true});assert.match(print,/نوع خاص &lt;12&gt; مم/);assert.doesNotMatch(print,/نوع خاص <12> مم/);
 kept.description='x'.repeat(501);assert.equal(workspaceOK(next),false);
});
test('selected quote rate override is validated, not silently replaced on refresh',()=>{
 const p=makeProject(0,false,catalogWithBasket(master,[item]));
 const s=p.scenarios[0];s.quoteSource='basket';s.quoteItems=addBasketRows([],sourceBasketCatalog([item],catalogWithBasket(master,[item])).filter(r=>r.code==='SRC-001')).rows;
 s.quoteItems[0]=setStudyMaterialRate({...s.quoteItems[0],description:'مقاس محدد',qty:[2,0,0]},8);
 const doc={projects:[p]};assert.ok(workspaceOK(doc));assert.ok(validBasketLinks(doc,[item]));
 const latest={...item,price:14};const next=reconcileBasket(doc,[latest],catalogWithBasket(master,[latest])).doc;
 assert.equal(next.projects[0].scenarios[0].quoteItems[0].material,8);
 assert.ok(validBasketLinks(next,[latest]));assert.equal(quoteSnapshot(next.projects[0],next.projects[0].scenarios[0]).amounts.pre,16);
});
