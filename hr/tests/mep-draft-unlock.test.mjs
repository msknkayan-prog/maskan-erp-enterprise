import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeProject,commitPotentialStudyRow,rowCost,workspaceOK} from '../lib/mep-estimator.mjs';
import {pricingUnitKey} from '../lib/mep-price-basket.mjs';
import {pricingPermission} from '../lib/mep-pricing-permissions.mjs';
const ui=readFileSync(new URL('../app/mep-estimator.jsx',import.meta.url),'utf8');
const accessSrc=ui.slice(ui.indexOf('const canBrowse=ready'),ui.indexOf(';if(!ready)return <section',ui.indexOf('const canBrowse=ready')));
const access=(company,user,scopedBasket=true,saving=false)=>new Function('ready','loading','saving','quoteBusy','pendingIssue','catalogBusy','mayEdit','mayCreate','mayDelete','scopedBasket','company',accessSrc+';return {canBrowse,canEdit,canCreate,canAddDraftItems,hasIssuer}')(true,false,saving,false,false,false,pricingPermission(user,'edit'),pricingPermission(user,'create'),pricingPermission(user,'delete'),scopedBasket,company);
const admin={role:'admin',is_active:true};
test('general drafts and named-company drafts share exactly the same draft edit/add permission',()=>{
 for(const company of ['', 'الكل', 'مسكن الكيان']){
  const a=access(company,admin);
  assert.equal(a.canEdit,true);assert.equal(a.canAddDraftItems,true);
  assert.equal(a.hasIssuer,company==='مسكن الكيان');
  assert.equal(access(company,admin,false).canAddDraftItems,false);
  assert.equal(access(company,admin,true,true).canAddDraftItems,false);
  assert.equal(access(company,{...admin,is_active:false}).canAddDraftItems,false);
  const viewer={role:'hr',permissions:{'technical_estimation:view':true,'technical_estimation:edit':false,'technical_estimation:create':false}};
  assert.equal(access(company,viewer).canEdit,false);
 }
 const editor={role:'hr',permissions:{'technical_estimation:view':true,'technical_estimation:edit':true,'technical_estimation:create':false}};
 assert.equal(access('الكل',editor).canEdit,true);assert.equal(access('الكل',editor).canAddDraftItems,false);
});
test('new proposed finishing line can be edited and saved from general draft without inserting duplicates or changing the master',async()=>{
 const code='P-PROPOSED',master={code,trade:'سباكة',stage:'تشطيب',name:'صنف مقترح',unit:'عدد',material:72,labor:0,qty:[[0,0,0],[0,0,0],[0,0,0]]};
 const candidate={row:master,existing:false,blocked:false};
 const p=makeProject(0,false,[],'manual'),s=p.scenarios[0],doc={projects:[p]},initial=structuredClone(doc),before=structuredClone(master);
 const fn=ui.slice(ui.indexOf('async function persistPotential('),ui.indexOf('async function applyFoundationPotential('));
 for(const company of ['', 'الكل','مسكن الكيان']){
  const a=access(company,admin),saved=[],errors=[];
  const run=new Function('canEdit','canAddDraftItems','estimateMode','commitPotentialStudyRow','s','draftService','doc','p','workspaceOK','saveStudy','setError','setReviewedSnapshot','company','pricingUnitKey','syncUnitToBasket',fn+';return persistPotential')(
   a.canEdit,a.canAddDraftItems,'سباكة',commitPotentialStudyRow,s,undefined,doc,p,workspaceOK,async next=>{saved.push(next);return true},e=>errors.push(e),()=>{},company,pricingUnitKey,async()=>({ok:true}));
  assert.equal(await run(candidate,'finishing','3',{description:'مواصفة جديدة',unit:'قطعة',material:75,labor:10,wastePercent:10,referenceUnitPriceOverride:90}),true);
  assert.equal(saved.length,1);assert.equal(errors.length,0);
  const line=saved[0].projects[0].scenarios[0].items.find(r=>r.code===code);
  assert.ok(line);assert.equal(line.description,'مواصفة جديدة');assert.equal(line.unit,'قطعة');assert.equal(line.material,75);assert.equal(line.labor,10);assert.equal(line.wastePercent,10);assert.equal(line.referenceUnitPriceOverride,90);assert.equal(rowCost(line).total,277.5);
  assert.equal(saved[0].projects[0].scenarios[0].items.filter(r=>r.code===code).length,1);
  assert.deepEqual(doc,initial);assert.deepEqual(master,before);
 }
});
test('all proposed rows and basket insertion use the shared draft rule; customer issue remains company-specific',()=>{
 assert.equal((ui.match(/canCreate=\{canAddDraftItems\}/g)||[]).length,2);
 assert.match(ui,/if\(!candidate.existing&&!canAddDraftItems\)/);
 assert.match(ui,/function addToEstimateBasket\(candidates\)[\s\S]*?if\(!canAddDraftItems\)/);
 assert.match(ui,/async function issueQuote\(\)[\s\S]*?if\(!hasIssuer\)/);
 assert.match(ui,/function previewQuote\(blank=false\)[\s\S]*?if\(!hasIssuer\)/);
 assert.match(ui,/onClick=\{printEstimate\} disabled=\{!mayPrint\|\|!canBrowse\}/);
 assert.match(ui,/officialName:'تسعيرة داخلية — غير مرتبطة بشركة'/);
});
