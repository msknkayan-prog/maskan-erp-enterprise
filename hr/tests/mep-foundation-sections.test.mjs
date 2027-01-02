import test from 'node:test';
import assert from 'node:assert/strict';
import {foundationGroups,foundationSections,foundationShares,foundationParts,assignFoundation,moveFoundationQuantity,foundationBreakdown,validFoundationShares,foundationSectionText,foundationRollup,foundationReport,foundationFilterShare,foundationFilterQuantity,foundationNeedsAllocation,FOUNDATION_UNALLOCATED,foundationTableLayout,foundationCandidateLists,setFoundationSectionQuantity,compareFoundationPieces,foundationPieceOrder} from '../lib/mep-foundation-sections.mjs';
import {rowCost,totals,makeProject,workspaceOK,exportRows,addEstimateBasketRows,allocateTakeoffQuantity} from '../lib/mep-estimator.mjs';
const pipe={code:'P-001',trade:'سباكة',stage:'تأسيس',name:'ماسورة حراري PPR تحويل قطر 25 مم',qty:[20,30,50],material:8,labor:2,unit:'م.ط',reviewed:true,basketId:7,basketUnits:1,description:'تحويل'};
test('ordered foundation groups match the civil-services breakdown and electrical proposal',()=>{
 assert.deepEqual(foundationGroups('سباكة').map(x=>x.id),['upvc','ppr','pl-other']);
 assert.ok(foundationSections('سباكة').some(x=>x.id==='upvc-hung-2'));
 assert.ok(foundationSections('سباكة').some(x=>x.id==='ppr-roof-return'));
 assert.ok(foundationSections('كهرباء').some(x=>x.id==='el-slab-0'));
 assert.ok(foundationSections('كهرباء').some(x=>x.id==='el-earth'));
 assert.equal(foundationSections('تكييف').length,0);
});
test('generic material stays shared until an explicit allocation, while definitive items are classified',()=>{
 assert.deepEqual(foundationShares(pipe),{'ppr-common':1});
 assert.deepEqual(foundationShares({...pipe,name:'ماسورة صرف UPVC 110 مم'}),{'upvc-common':1});
 assert.deepEqual(foundationShares({...pipe,name:'ماسورة تهوية صرف UPVC'}),{'upvc-riser':1});
 assert.deepEqual(foundationShares({...pipe,trade:'كهرباء',name:'سلك نحاس الفنار 2.5 مم² (إنارة)'}),{'el-light':1});
});
test('moving quantities between work sections does not duplicate material, wage, tax, basket link or total',()=>{
 const assigned=assignFoundation(pipe,'ppr-hung-0'),split=moveFoundationQuantity(assigned,'ppr-hung-0','ppr-riser',30);
 assert.deepEqual(foundationParts(split),{'ppr-hung-0':70,'ppr-riser':30});
 assert.deepEqual(split.qty,pipe.qty);assert.equal(split.basketId,7);assert.equal(split.material,8);assert.equal(split.labor,2);assert.equal(split.reviewed,false);
 const sums=foundationBreakdown([split],rowCost);assert.equal(sums['ppr-hung-0'].total,700);assert.equal(sums['ppr-riser'].total,300);
 assert.equal(totals({items:[pipe],vat:15}).post,totals({items:[split],vat:15}).post);
 assert.equal(moveFoundationQuantity(split,'ppr-riser','ppr-yard',31),split);
 assert.equal(assignFoundation(split,'el-earth'),split);
 assert.equal(validFoundationShares(split),true);
 assert.equal(validFoundationShares({...split,foundationShares:{'ppr-riser':0.2}}),false);
 assert.equal(validFoundationShares({...split,foundationShares:{'el-earth':1}}),false);
 assert.match(foundationSectionText(split),/70/);
 const resized={...split,qty:[40,60,100]};assert.deepEqual(foundationParts(resized),{'ppr-hung-0':140,'ppr-riser':60});
});
test('allocation persists in the regular study payload and export without changing original pricing or row count',()=>{
 const p=makeProject(0,false,[{...pipe,qty:[[20,30,50],[10,0,0],[10,0,0]]}]);
 p.scenarios[0].items[0]=assignFoundation(p.scenarios[0].items[0],'ppr-yard');
 const stored=JSON.parse(JSON.stringify({projects:[p]}));assert.ok(workspaceOK(stored));
 assert.equal(stored.projects[0].scenarios[0].items.length,1);
 const rows=exportRows(stored.projects[0].scenarios[0]);assert.equal(rows[0].at(-1),'قسم التأسيس');assert.match(rows[1].at(-1),/الأحواش/);
});

test('specialized optional foundation sections distinguish rainwater, PPR risers and specific electrical feeder loads',()=>{
 assert.deepEqual(foundationShares({...pipe,name:'رايزر PPR 32 مم'}),{'ppr-riser':1});
 assert.deepEqual(foundationShares({...pipe,name:'صفاية صرف أمطار'}),{'upvc-storm':1});
 assert.deepEqual(foundationShares({...pipe,name:'غرفة التفتيش'}),{'upvc-inspection':1});
 assert.deepEqual(foundationShares({...pipe,trade:'كهرباء',name:'كابل تغذية التكييف'}),{'el-ac':1});
 assert.deepEqual(foundationShares({...pipe,trade:'كهرباء',name:'سلك مضخة'}),{'el-mechanical':1});
 assert.deepEqual(foundationShares({...pipe,name:'سليف PPR وUPVC'}),{'pl-common':1});
});
test('unique active-item count and distribution review are independent from price review and zero quantities',()=>{
 const split=moveFoundationQuantity(pipe,'ppr-common','ppr-yard',30);
 const zero={...pipe,code:'P-ZERO',qty:[0,0,0],reviewed:false};
 const missing={...pipe,code:'P-MISSING',qty:['',0,0],material:'',labor:'',reviewed:false};
 const excluded={...pipe,code:'P-EXCLUDED',excluded:true};
 const rows=[split,zero,missing,excluded],summary=foundationRollup(rows,rowCost);
 assert.equal(summary.active,2);assert.equal(summary.unallocated,2);assert.equal(summary.pending,2);
 assert.equal(summary.material,800);assert.equal(summary.labor,200);assert.equal(summary.total,1000);assert.equal(summary.unallocatedCost,700);
 assert.equal(foundationFilterShare(split,FOUNDATION_UNALLOCATED),0.7);
 assert.equal(foundationFilterQuantity(split,FOUNDATION_UNALLOCATED),70);
 assert.equal(foundationNeedsAllocation(zero,rowCost(zero)),false);
 assert.equal(foundationNeedsAllocation(missing,rowCost(missing)),true);
 const fully=assignFoundation(split,'ppr-yard');assert.equal(foundationRollup([fully],rowCost).percent,100);
 assert.equal(moveFoundationQuantity(split,'ppr-common','ppr-yard',0.0000001),split);
});
test('the internal foundation Excel report has one allocation line per section and reconciles materials, labor and total',()=>{
 const split=moveFoundationQuantity(pipe,'ppr-common','ppr-yard',30);
 const missing={...pipe,code:'P-MISSING',qty:['',0,0],material:'',labor:'',reviewed:false};
 const result=foundationReport([split,missing,{...pipe,trade:'كهرباء',code:'E-X'}],rowCost,'سباكة');
 const lines=result.details.slice(1);assert.equal(lines.length,3);
 assert.equal(lines.reduce((n,r)=>n+r[9],0),800);assert.equal(lines.reduce((n,r)=>n+r[10],0),200);assert.equal(lines.reduce((n,r)=>n+r[11],0),1000);
 assert.equal(lines.find(r=>r[2]==='P-MISSING')[6],'');
 assert.equal(result.summary.at(-1)[5],1000);assert.equal(result.summary.at(-1)[2],2);
 assert.equal(result.rollup.total,1000);
});

test('pricing table renders ordered group and section rows with each allocated item in its section and no stored duplicates',()=>{
 const split=moveFoundationQuantity(assignFoundation(pipe,'ppr-hung-0'),'ppr-hung-0','ppr-riser',30);
 const finish={...pipe,code:'F-1',stage:'تشطيب'};
 const entries=foundationTableLayout([split,finish],'سباكة');
 assert.deepEqual(entries.filter(e=>e.kind==='group').map(e=>e.group.id),['upvc','ppr','pl-other']);
 const lines=entries.filter(e=>e.kind==='item'&&e.row===split);
 assert.deepEqual(new Set(lines.map(e=>e.section)),new Set(['ppr-hung-0','ppr-riser']));
 assert.equal(lines.reduce((sum,e)=>sum+rowCost(e.row).total*foundationShares(e.row)[e.section],0),rowCost(split).total);
 assert.equal(entries.filter(e=>e.kind==='item'&&e.row===finish).length,1);
 const focused=foundationTableLayout([split],'سباكة','ppr-riser');
 assert.equal(focused.filter(e=>e.kind==='section').length,1);
 assert.equal(focused.filter(e=>e.kind==='item').length,1);
 assert.equal(foundationParts(split)['ppr-riser'],30);
});

test('unallocated filter only renders shared allocation rows in the pricing table',()=>{
 const split=moveFoundationQuantity(pipe,'ppr-common','ppr-yard',30);
 const rows=foundationTableLayout([split],'سباكة',FOUNDATION_UNALLOCATED).filter(e=>e.kind==='item');
 assert.equal(rows.length,1);assert.equal(rows[0].section,'ppr-common');
 assert.equal(rowCost(split).total*foundationShares(split)['ppr-common'],700);
});

test('potential foundation items are relevant to their system, available for reuse, and never duplicated against the basket or current section',()=>{
 const already=assignFoundation(pipe,'ppr-hung-0'),newPipe={...pipe,code:'P-NEW',basketId:8,name:'ماسورة PPR قطر 40 مم'},duplicate={...pipe,code:'SRC-007',basketId:7},drain={...pipe,code:'P-DRAIN',basketId:9,name:'ماسورة صرف UPVC 110 مم'};
 const options=foundationCandidateLists([already],[newPipe,duplicate,drain],[already],'سباكة');
 assert.ok(options['ppr-hung-0'].some(c=>!c.existing&&c.row.code==='P-NEW'));
 assert.ok(!options['ppr-hung-0'].some(c=>c.row.code===already.code));
 assert.ok(!options['ppr-hung-0'].some(c=>c.row.code==='SRC-007'));
 assert.ok(options['ppr-hung-1'].some(c=>c.existing&&c.row.code===already.code));
 assert.ok(options['upvc-grade'].some(c=>c.row.code==='P-DRAIN'));
 assert.ok(!options['upvc-grade'].some(c=>c.row.code==='P-NEW'));
 assert.equal(foundationCandidateLists([already],[newPipe,drain],[already],'سباكة','40')['ppr-yard'].length,1);
});
test('main and sub-section folding independently preserves ordered rows and only renders candidates when open',()=>{
 const row=assignFoundation(pipe,'ppr-hung-0'),potential={row:{...pipe,code:'NEW'},existing:false},candidates={'ppr-hung-0':[potential]};
 const folded=foundationTableLayout([row],'سباكة','all',{groups:{ppr:false},sections:{},candidates});
 assert.ok(folded.some(e=>e.kind==='group'&&e.group.id==='ppr'&&!e.open));
 assert.ok(!folded.some(e=>e.kind==='section'&&e.group.id==='ppr'));
 const closed=foundationTableLayout([row],'سباكة','ppr-hung-0',{sections:{'ppr-hung-0':false},candidates});
 assert.deepEqual(closed.map(e=>e.kind),['group','section']);
 const opened=foundationTableLayout([row],'سباكة','ppr-hung-0',{sections:{'ppr-hung-0':true},candidates});
 assert.deepEqual(opened.slice(0,2).map(e=>e.kind),['group','section']);assert.deepEqual(opened.slice(2).map(e=>e.kind).sort(),['item','potential']);
 assert.equal(opened.filter(e=>e.kind==='item').length,1);
 assert.equal(rowCost(row).total,1000);
});
test('choosing a new suggested item adds a single blank-quantity line, preserving linked prices and old totals',()=>{
 const p=makeProject(0,false,[{...pipe,qty:[[20,30,50],[10,0,0],[10,0,0]]}]),s=p.scenarios[0];
 const next={...pipe,code:'P-NEW',basketId:8,name:'ماسورة PPR قطر 40 مم',qty:[['',0,0],['',0,0],['',0,0]]};
 const selected=addEstimateBasketRows(s,[next]);assert.deepEqual(selected.added,['P-NEW']);
 const items=selected.rows.map(r=>r.code==='P-NEW'?assignFoundation(r,'ppr-grade'):r);
 assert.equal(items.length,2);assert.deepEqual(items.find(r=>r.code==='P-NEW').qty,['',0,0]);assert.equal(items.find(r=>r.code==='P-NEW').basketId,8);
 assert.equal(totals({...s,items}).pre,totals(s).pre);
 assert.equal(addEstimateBasketRows({...s,items},[next]).added.length,0);
});

test('direct section quantity uses unallocated stock first and never changes other assigned sections',()=>{
 const first=setFoundationSectionQuantity(pipe,'ppr-yard',30,allocateTakeoffQuantity);
 assert.deepEqual(foundationParts(first),{'ppr-common':70,'ppr-yard':30});
 assert.equal(rowCost(first).total,1000);
 const second=setFoundationSectionQuantity(first,'ppr-riser',80,allocateTakeoffQuantity);
 assert.deepEqual(foundationParts(second),{'ppr-yard':30,'ppr-riser':80});
 assert.equal(rowCost(second).total,1100);
 const reduced=setFoundationSectionQuantity(second,'ppr-yard',20,allocateTakeoffQuantity);
 assert.deepEqual(foundationParts(reduced),{'ppr-yard':20,'ppr-riser':80});
 assert.equal(rowCost(reduced).total,1000);assert.ok(validFoundationShares(reduced));
 assert.equal(setFoundationSectionQuantity(reduced,'ppr-yard',-1,allocateTakeoffQuantity),reduced);
 assert.equal(setFoundationSectionQuantity(reduced,'ppr-yard','',allocateTakeoffQuantity),reduced);
});
test('riser pipe, socket and elbow are sorted by matching labelled size and individual piece type',()=>{
 const names=['كوع UPVC 110 ملم','جلبة UPVC 110 ملم','ماسورة UPVC 110 ملم','ماسورة UPVC 50 ملم','كوع UPVC ٥٠ ملم'];
 const items=names.map((name,i)=>({...pipe,code:'U-'+i,basketId:100+i,name,qty:['',0,0]}));
 const suggestions=foundationCandidateLists([],items,[],'سباكة');
 const lines=foundationTableLayout([],'سباكة','upvc-riser',{candidates:suggestions}).filter(r=>r.kind==='potential');
 assert.deepEqual(lines.map(r=>r.candidate.row.name),[names[2],names[1],names[0],names[3],names[4]]);
 assert.equal(foundationPieceOrder({name:'ماسورة ٤ بوصة'},'upvc-riser').priority,0);
 assert.equal(foundationPieceOrder({name:'جلبة 110 ملم'},'upvc-riser').type,1);
});
test('covered catalogue pieces remain visible without allowing duplicate pricing',()=>{
 const parent={...pipe,code:'P-PARENT',basketId:undefined,name:'بند صرف مجمع UPVC'};
 const child={...pipe,code:'P-FIT',basketId:undefined,componentOf:parent.code,name:'جلبة صرف UPVC 110 مم'};
 const options=foundationCandidateLists([parent],[child],[parent,child],'سباكة');
 assert.ok(options['upvc-riser'].some(c=>c.row.code===child.code&&c.blocked));
});
test('new potential piece commits entered quantity and linked unit price in one action',()=>{
 const p=makeProject(0,false,[{...pipe,qty:[[20,30,50],[10,0,0],[10,0,0]]}]),s=p.scenarios[0];
 const fresh={...pipe,code:'P-NEW',basketId:8,name:'جلبة PPR 40 مم',qty:[['',0,0],['',0,0],['',0,0]]};
 const added=addEstimateBasketRows(s,[fresh]);const rows=added.rows.map(r=>r.code===fresh.code?setFoundationSectionQuantity(r,'ppr-grade',3,allocateTakeoffQuantity):r);
 const row=rows.find(r=>r.code===fresh.code);assert.equal(rowCost(row).qty,3);assert.equal(rowCost(row).total,30);assert.equal(row.basketId,8);assert.deepEqual(foundationParts(row),{'ppr-grade':3});assert.ok(workspaceOK({projects:[{...p,scenarios:[{...s,items:rows}]}]}));
});

test('editable potential rows save local name, specification, unit, rates and optional quantity while preserving basket identity',async()=>{
 const {commitPotentialStudyRow}=await import('../lib/mep-estimator.mjs');
 const {linkBasketRow,validBasketLinks,applyStudyPricingEdits,reconcileBasket}=await import('../lib/mep-price-basket.mjs');
 const basketItem={id:800,name:'ماسورة PPR',price:10,trade:'سباكة',stage:'تأسيس',tax_basis:'قبل الضريبة'};
 const source=linkBasketRow({...pipe,code:'P-EDIT-NEW',name:'ماسورة PPR',unit:'عدد',qty:[['',0,0],['',0,0],['',0,0]]},basketItem);
 const p=makeProject(0,false,[{...pipe,qty:[[20,30,50],[10,0,0],[10,0,0]]}]),s=p.scenarios[0];
 const edits={name:'ماسورة مختارة',description:'مواصفات خاصة',unit:'طقم',material:13,labor:3,note:'مراجعة'};
 const fresh=commitPotentialStudyRow(s,{row:source,existing:false},'ppr-grade',2,edits);
 assert.equal(fresh.changed,true);const line=fresh.rows.find(r=>r.code===source.code);
 assert.equal(line.name,edits.name);assert.equal(line.description,edits.description);assert.equal(line.unit,edits.unit);assert.equal(line.material,13);assert.equal(line.labor,3);assert.equal(line.basketId,800);assert.equal(line.basketRateOverride,true);assert.equal(rowCost(line).total,32);
 const next={...p,scenarios:[{...s,items:fresh.rows}]};assert.ok(workspaceOK({projects:[next]}));
 const doc={projects:[next]};const testBasket=[basketItem,{id:7,name:'ماسورة',trade:'سباكة',price:8,tax_basis:'قبل الضريبة'}];
 // Validate the edited row's exact price reference independently of unrelated fixtures.
 const only={projects:[{...p,scenarios:[{...s,items:[line]}]}]};assert.ok(validBasketLinks(only,[basketItem]));
 assert.equal(reconcileBasket(only,[{...basketItem,price:20}],[],[]).doc.projects[0].scenarios[0].items[0].material,13);
 assert.equal(commitPotentialStudyRow(next.scenarios[0],{row:source,existing:false},'ppr-grade',2,edits).changed,false);
 const unquantified=commitPotentialStudyRow(s,{row:source,existing:false},'ppr-grade','',{material:15});
 const zero=unquantified.rows.find(r=>r.code===source.code);assert.equal(rowCost(zero).total,0);assert.deepEqual(zero.foundationShares,{'ppr-grade':1});
 const existing=commitPotentialStudyRow(s,{row:s.items[0],existing:true},'ppr-riser','',{labor:4});assert.equal(existing.rows[0].labor,4);assert.deepEqual(existing.rows[0].qty,s.items[0].qty);
 const direct=applyStudyPricingEdits(line,{name:'اسم جديد',material:8});assert.equal(direct.basketId,800);assert.equal(direct.material,8);
 const renamed=applyStudyPricingEdits(pipe,{name:'اسم يدوي'});assert.deepEqual(foundationShares(renamed),foundationShares(pipe));
});

import {commitPotentialStudyRow} from '../lib/mep-estimator.mjs';
test('related aggregate components can be locally edited or added without double charging',()=>{
 const parent={...pipe,code:'P-PARENT',basketId:undefined,basketUnits:undefined,name:'بند صرف مجمع UPVC',qty:[2,0,0],material:100,labor:0};
 const source={...pipe,code:'P-FITTING',basketId:undefined,basketUnits:undefined,componentOf:parent.code,name:'جلبة صرف UPVC 110 مم',qty:['',0,0]};
 const s={id:'S',items:[parent],type:0};const before=totals(s).pre;
 const added=commitPotentialStudyRow(s,{row:source,existing:false,blocked:true},'upvc-riser',3,{name:'جلبة معدلة',unit:'عدد',material:25,labor:5});
 assert.equal(added.changed,true);const r=added.rows.find(v=>v.code===source.code);assert.equal(r.componentOf,parent.code);assert.equal(r.material,25);assert.equal(r.qty[0],3);assert.equal(totals({...s,items:added.rows}).pre,before);
 const edited=commitPotentialStudyRow({...s,items:added.rows},{row:r,existing:true,blocked:true},'upvc-riser',4,{material:33});
 assert.equal(edited.changed,true);assert.equal(totals({...s,items:edited.rows}).pre,before);
 const independent={...r,componentOf:undefined,sourceParent:parent.code};
 const existingParts={...s,items:[independent]};
 const included=commitPotentialStudyRow(existingParts,{row:parent,existing:false,blocked:true},'upvc-riser',1,{material:150});
 assert.equal(included.changed,true);assert.equal(included.rows.find(v=>v.code===parent.code).detailMode,true);
 assert.equal(totals({...existingParts,items:included.rows}).pre,totals(existingParts).pre);
});

test('all covered pieces can be edited and saved without double charging the group',async()=>{
 const {commitPotentialStudyRow}=await import('../lib/mep-estimator.mjs');
 const parent={...pipe,code:'P-GROUP',basketId:undefined,name:'بند صرف UPVC مجمع',qty:[[10,0,0],[10,0,0],[10,0,0]]};
 const child={...pipe,code:'P-CHILD',basketId:undefined,componentOf:parent.code,name:'جلبة صرف UPVC 110 مم',qty:[[5,0,0],[5,0,0],[5,0,0]]};
 const fresh={...child,code:'P-NEW-CHILD',name:'كوع صرف UPVC 110 مم'};
 const p=makeProject(0,false,[parent,child]),s=p.scenarios[0],before=totals(s).pre;
 const candidates=foundationCandidateLists([s.items.find(r=>r.code===parent.code)],[child,fresh],s.items,'سباكة');
 const stored=candidates['upvc-riser'].find(c=>c.row.code===child.code);
 assert.ok(stored.existing&&stored.blocked);
 const changed=commitPotentialStudyRow(s,stored,'upvc-riser',8,{name:'جلبة معدلة',material:99,note:'ملاحظة'});
 assert.equal(changed.changed,true);
 const edited=changed.rows.find(r=>r.code===child.code);
 assert.equal(edited.material,99);assert.equal(edited.componentOf,parent.code);
 assert.equal(totals({...s,items:changed.rows}).pre,before);
 const candidate=candidates['upvc-riser'].find(c=>c.row.code===fresh.code);
 const result=commitPotentialStudyRow({...s,items:changed.rows},candidate,'upvc-riser',4,{material:50});
 assert.equal(result.changed,true);
 assert.equal(result.rows.find(r=>r.code===fresh.code).componentOf,parent.code);
 assert.equal(totals({...s,items:result.rows}).pre,before);
 assert.ok(workspaceOK({projects:[{...p,scenarios:[{...s,items:result.rows}]}]}));
 const after=foundationCandidateLists([result.rows.find(r=>r.code===parent.code)],[fresh],result.rows,'سباكة');
 const saved=after['upvc-riser'].find(c=>c.row.code===fresh.code);assert.ok(saved.existing&&saved.blocked);assert.equal(saved.row.material,50);
});
test('editing a proposed lump sum while its components are individual lines keeps the proposal noncharging',async()=>{
 const {commitPotentialStudyRow}=await import('../lib/mep-estimator.mjs');
 const lump={...pipe,code:'P-GROUP',basketId:undefined,name:'بند صرف UPVC مجمع'};
 const child={...pipe,code:'P-CHILD',basketId:undefined,sourceParent:lump.code,name:'جلبة صرف UPVC 110 مم',qty:[[2,0,0],[2,0,0],[2,0,0]]};
 const p=makeProject(0,false,[child]),s=p.scenarios[0];
 const r=commitPotentialStudyRow(s,{row:lump,existing:false,blocked:true},'upvc-riser',10,{material:120});
 assert.equal(r.changed,true);assert.equal(r.rows.find(v=>v.code===lump.code).detailMode,true);
 assert.equal(totals({...s,items:r.rows}).pre,totals(s).pre);
 assert.ok(workspaceOK({projects:[{...p,scenarios:[{...s,items:r.rows}]}]}));
});
