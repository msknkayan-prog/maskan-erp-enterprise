import test from 'node:test';
import assert from 'node:assert/strict';
import {foundationGroups,foundationSections,foundationShares,foundationParts,assignFoundation,moveFoundationQuantity,foundationBreakdown,validFoundationShares,foundationSectionText} from '../lib/mep-foundation-sections.mjs';
import {rowCost,totals,makeProject,workspaceOK,exportRows} from '../lib/mep-estimator.mjs';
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
