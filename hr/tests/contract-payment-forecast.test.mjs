import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentForecast,collectionDisplay,collectionRemainingPercent,planContractCollection,siteEntitlement,formatCollectionRatio} from '../lib/contract-payment-forecast.mjs';
const c={contract_status:'active',base_ex_vat:1000,vat_rate:.15,opening_received:345,project_progress_percent:60,signed_date:'2026-01-01'};
const rows=[10,20,30,40].map((p,index)=>({id:'i'+index,status:'scheduled',sequence_no:index+1,payment_percent:p,amount_ex_vat:p*10,progress_percent:0,description:index===0?'عند توقيع العقد':'بعد إنجاز المرحلة'}));
const run=(contract=c,installments=rows,claims=[],receipts=[])=>paymentForecast(contract,{installments,claims,receipts},'2026-12-28');
test('allocates opening credits exactly once by sequence and estimates due at cumulative percentages',()=>{const a=run();assert.equal(a.allocated,345);assert.equal(a.estimated,345);assert.equal(a.rows.get('i0').fullyCovered,true);assert.equal(a.rows.get('i1').fullyCovered,true);assert.equal(a.rows.get('i2').estimate,345);assert.equal(a.rows.get('i3').estimate,0);});
test('opening and progress changes recalculate without mutating contractual schedule',()=>{const a=run({...c,opening_received:100,project_progress_percent:30});assert.equal(a.rows.get('i0').opening,100);assert.equal(a.estimated,245);assert.equal(rows[0].amount_ex_vat,100);});
test('contract value/tax changes recompute cash coverage',()=>{const r=rows.map(i=>({...i,amount_ex_vat:i.amount_ex_vat*2}));const a=run({...c,base_ex_vat:2000},r);assert.equal(a.rows.get('i0').gross,230);assert.equal(a.allocated,345);assert.equal(a.estimated,1035);});
test('future due date and retention release are not inferred from completion',()=>{const r=rows.map((i,j)=>j===2?{...i,description:'حسن أعمال بعد سنة من التسليم'}:j===3?{...i,due_date:'2027-12-28'}:i);const a=run({...c,opening_received:0,project_progress_percent:100},r);assert.equal(a.rows.get('i2').estimate,0);assert.equal(a.rows.get('i3').estimate,0);});
test('linked actual receipts do not create duplicate forecast claims and unlinked receipts block estimation',()=>{const a=run(c,rows,[{id:'cl',installment_id:'i2',status:'issued'}],[{claim_id:'cl',amount_inc_vat:100}]);assert.equal(a.rows.get('i2').estimate,0);assert.equal(a.rows.get('i2').covered,100);assert.equal(run(c,rows,[],[{amount_inc_vat:10}]).estimated,0);});
test('excess receipts and missing progress do not invent a payment',()=>{const a=run({...c,opening_received:2000,project_progress_percent:100});assert.equal(a.unallocated,850);assert.equal(a.estimated,0);assert.equal(a.paidCount,4);assert.equal(run({...c,opening_received:0,project_progress_percent:null,signed_date:null}).estimated,0);});
test('saved confirmed allocations remain authoritative',()=>{const a=run(c,rows.map((i,j)=>({...i,opening_credit_confirmed_at:'2026-12-28',opening_credit_inc_vat:[0,0,345,0][j]})));assert.equal(a.rows.get('i0').opening,0);assert.equal(a.rows.get('i2').opening,345);assert.equal(a.manualValid,true);});


test('green eligibility is based on confirmed distribution or recorded linked receipts, not proposed opening credit',()=>{
 const proposed=run();
 assert.equal(proposed.rows.get('i0').fullyCovered,true);
 assert.equal(proposed.rows.get('i0').fullyCoveredConfirmed,false);
 assert.equal(proposed.rows.get('i0').confirmedCovered,0);
 const confirmed=run(c,rows.map((i,j)=>({...i,opening_credit_confirmed_at:'2026-12-28',opening_credit_inc_vat:[115,230,0,0][j]})));
 assert.equal(confirmed.rows.get('i0').fullyCoveredConfirmed,true);
 assert.equal(confirmed.rows.get('i0').confirmedCovered,115);
 const claim={id:'cl',installment_id:'i0',status:'issued',amount_inc_vat:115};
 const partial=run({...c,opening_received:0},rows,[claim],[{claim_id:'cl',amount_inc_vat:50}]);
 assert.equal(partial.rows.get('i0').fullyCoveredConfirmed,false);
 assert.equal(partial.rows.get('i0').confirmedCovered,50);
 const full=run({...c,opening_received:0},rows,[claim],[{claim_id:'cl',amount_inc_vat:50},{claim_id:'cl',amount_inc_vat:65}]);
 assert.equal(full.rows.get('i0').fullyCoveredConfirmed,true);
 assert.equal(full.rows.get('i0').confirmedCovered,115);
});


test('collection cells distinguish confirmed full, partial, proposed, due and waiting without using approval as cash',()=>{
 assert.deepEqual(collectionDisplay({gross:115,covered:115,confirmedCovered:115},0),{state:'paid',amount:115,pending:0,remaining:0,percent:100});
 assert.deepEqual(collectionDisplay({gross:115,covered:50,confirmedCovered:50},65),{state:'partial',amount:50,pending:0,remaining:65,percent:43.48});
 assert.deepEqual(collectionDisplay({gross:115,covered:115,confirmedCovered:0},0),{state:'proposed',amount:0,pending:115,remaining:115,percent:0});
 assert.equal(collectionDisplay({gross:115,covered:0,confirmedCovered:0},115).state,'unpaid');
 assert.equal(collectionDisplay({gross:115,covered:0,confirmedCovered:0},0).state,'waiting');
});
test('confirmed opening cash and later linked receipts are separately reported and count exactly once',()=>{
 const installments=rows.map((i,j)=>({...i,opening_credit_confirmed_at:'2026-12-28',opening_credit_inc_vat:[100,0,0,0][j]}));
 const claim={id:'cl',installment_id:'i0',status:'issued',amount_inc_vat:15};
 const p=run({...c,opening_received:100},installments,[claim],[{claim_id:'cl',amount_inc_vat:15}]).rows.get('i0');
 assert.equal(p.confirmedOpening,100);assert.equal(p.confirmedReceipt,15);assert.equal(p.confirmedCovered,115);
 assert.equal(collectionDisplay(p,0).state,'paid');
 const estimate=run({...c,opening_received:100},rows).rows.get('i0');
 assert.equal(estimate.confirmedOpening,0);assert.equal(estimate.confirmedReceipt,0);
 assert.equal(collectionDisplay(estimate,15).state,'proposed');
});

test('all schedule fields show financial coverage from recorded allocation, without certifying physical progress',()=>{
 const payments=rows.map((i,j)=>({...i,opening_credit_confirmed_at:'2026-12-28',opening_credit_inc_vat:[115,100,0,0][j]}));
 const original=JSON.stringify(payments),a=run({...c,opening_received:215,project_progress_percent:0},payments);
 assert.equal(a.rows.size,4);
 assert.equal(a.rows.get('i0').coveragePercent,100);
 assert.equal(a.rows.get('i0').confirmedPercent,100);
 assert.equal(a.rows.get('i0').estimate,0);
 assert.equal(a.rows.get('i1').coveragePercent,43.48);
 assert.equal(a.rows.get('i1').confirmedPercent,43.48);
 assert.equal(a.rows.get('i1').remaining,130);
 assert.equal(a.rows.get('i1').estimate,130);
 assert.equal(a.rows.get('i1').estimateFromPartial,true);
 assert.equal(a.rows.get('i1').verified,false);
 assert.equal(a.rows.get('i2').coveragePercent,0);
 assert.equal(a.rows.get('i2').estimate,0);
 assert.equal(JSON.stringify(payments),original);
});
test('partial allocation or receipts never round to full payment and cannot certify the stage',()=>{
 const a=run({...c,opening_received:114.99,project_progress_percent:0});
 assert.equal(a.rows.get('i0').coveragePercent,99.99);
 assert.equal(a.rows.get('i0').confirmedPercent,0);
 assert.equal(a.rows.get('i0').remaining,.01);
 assert.equal(a.rows.get('i0').fullyCovered,false);
 assert.equal(a.rows.get('i0').verified,false);
 assert.equal(collectionDisplay({gross:115,covered:114.99,confirmedCovered:114.99},.01).percent,99.99);
 const r=run({...c,opening_received:0},rows,[{id:'cl',installment_id:'i1',status:'issued',amount_inc_vat:230}],[{claim_id:'cl',amount_inc_vat:100}]);
 assert.equal(r.rows.get('i1').coveragePercent,43.48);
 assert.equal(r.rows.get('i1').confirmedPercent,43.48);
 assert.equal(r.rows.get('i1').remaining,130);
 assert.equal(r.rows.get('i1').estimate,0);
});
test('a partial payment is an amount for review but cannot override explicit due dates or warranty conditions',()=>{
 const future=rows.map((i,j)=>j===1?{...i,due_date:'2027-01-01'}:i);
 const warrant=rows.map((i,j)=>j===1?{...i,description:'بعد انتهاء فترة الضمان'}:i);
 for(const payments of [future,warrant]){
  const a=run({...c,opening_received:215,project_progress_percent:0},payments);
  assert.equal(a.rows.get('i1').remaining,130);
  assert.equal(a.rows.get('i1').coveragePercent,43.48);
  assert.equal(a.rows.get('i1').estimate,0);
 }
});

test('confirmed capped schedule with excess opening cash shows full coverage but never authorizes excess',()=>{
 const payments=rows.map((i,j)=>({...i,opening_credit_confirmed_at:'2026-12-28',opening_credit_inc_vat:[115,230,345,460][j]}));
 const a=run({...c,opening_received:1400},payments);
 assert.equal(a.manualValid,true);assert.equal(a.allocated,1150);assert.equal(a.excess,250);assert.equal(a.unallocated,250);
 assert.equal(a.estimated,0);assert.equal(a.rows.get('i0').blockedScope,true);
 for(const r of a.rows.values()){assert.equal(collectionDisplay(r,0).state,'paid');assert.equal(r.remaining,0);}
 const bad=payments.map((i,j)=>({...i,opening_credit_inc_vat:i.opening_credit_inc_vat+(j===0?1:j===1?-1:0)}));
 assert.equal(run({...c,opening_received:1400},bad).manualValid,false);
});

 test('remaining distribution percentage is the complement of allocated cash, independent of milestone certification',()=>{
 assert.equal(collectionRemainingPercent({gross:100,covered:0}),100);
 assert.equal(collectionRemainingPercent({gross:100,covered:60,verified:false}),40);
 assert.equal(collectionRemainingPercent({gross:115,covered:50}),56.52);
 assert.equal(collectionRemainingPercent({gross:100,covered:100}),0);
 assert.equal(collectionRemainingPercent({gross:100,covered:120}),0);
 assert.equal(collectionRemainingPercent({gross:0,covered:0}),0);
 assert.equal(collectionRemainingPercent({gross:100000,covered:99999.99}),.01);
 assert.equal(collectionRemainingPercent({gross:100,covered:60,confirmedCovered:0}),40);
 });

test('new receipts cover issued claim first then unclaimed installment and never reduce claim twice',()=>{
 const contract={...c,opening_received:0,project_progress_percent:30};
 const claims=[{id:'cl',installment_id:'i0',amount_inc_vat:115,status:'issued'}];
 const receipts=[{claim_id:'cl',amount_inc_vat:50}];
 const legs=planContractCollection(contract,{installments:rows,claims,receipts},100,'2026-12-28');
 assert.deepEqual(legs.map(l=>[l.claim_id,l.installment_id,l.amount_inc_vat]),[['cl',null,65],[null,'i1',35]]);
 const f=paymentForecast(contract,{installments:rows,claims,receipts:[...receipts,...legs]},'2026-12-28');
 assert.equal(f.rows.get('i0').fullyCoveredConfirmed,true);
 assert.equal(f.rows.get('i1').directReceipt,35);assert.equal(f.rows.get('i1').remaining,195);assert.equal(f.rows.get('i1').estimate,195);
 assert.equal(f.rows.get('i1').verified,false);
 // A later issued claim is for the net only, and the direct amount is not counted again.
 const later={id:'cl2',installment_id:'i1',status:'issued',amount_inc_vat:195};
 const settled=paymentForecast(contract,{installments:rows,claims:[...claims,later],receipts:[...receipts,...legs,{claim_id:'cl2',amount_inc_vat:195}]},'2026-12-28');
 assert.equal(settled.rows.get('i1').confirmedCovered,230);assert.equal(settled.rows.get('i1').remaining,0);
});
test('rejects unconfirmed opening, unlinked receipts, retention, hold, and amounts beyond unclaimed/issued capacity',()=>{
 const input={installments:rows,claims:[],receipts:[]};
 assert.throws(()=>planContractCollection(c,input,10,'2026-12-28'));
 assert.throws(()=>planContractCollection({...c,opening_received:0,retention_percent:10},input,10,'2026-12-28'));
 assert.throws(()=>planContractCollection({...c,opening_received:0,notes:'مراجعة إلزامية قبل المطالبة: تحقق'},input,10,'2026-12-28'));
 assert.throws(()=>planContractCollection({...c,opening_received:0},{...input,receipts:[{amount_inc_vat:1}]},10,'2026-12-28'));
 assert.throws(()=>planContractCollection({...c,opening_received:0},{...input,claims:[{id:'ready',installment_id:'i0',status:'ready',amount_inc_vat:115}]},1100,'2026-12-28'));
});

test('site-certified entitlement persists independently of cash, forecasts, progress and partial or full payment',()=>{const i={...rows[0],site_due_confirmed_at:'2026-12-25T10:00:00Z',site_due_date:'2026-12-25'};const state=(confirmedCovered,covered=confirmedCovered,date='2026-12-28')=>siteEntitlement(i,{gross:115,confirmedCovered,covered},date);assert.deepEqual(state(0),{confirmed:true,revoked:false,due:115,overdue:true,dueDate:'2026-12-25',status:'site_overdue'});assert.equal(state(20).due,95);assert.equal(state(20).status,'site_overdue');assert.equal(state(115).status,'site_paid');assert.equal(state(115).confirmed,true);assert.equal(state(0,115).due,115);assert.equal(state(0,0,'2026-12-25').status,'site_due');assert.equal(siteEntitlement({...i,site_due_confirmed_at:null,site_due_revoked_at:'2026-12-28'}, {gross:115,confirmedCovered:0},'2026-12-28').status,'revoked');assert.equal(siteEntitlement({...rows[0],progress_percent:100},{gross:115,confirmedCovered:115},'2026-12-28').confirmed,false);});

test('collection percentages show tiny nonzero residuals and cannot round a partially paid payment to 100%',()=>{assert.equal(formatCollectionRatio(0,931286.10),'0.00%');assert.equal(formatCollectionRatio(931286.10,931286.10),'100.00%');assert.equal(formatCollectionRatio(931285.95,931286.10),'>99.99%');assert.equal(formatCollectionRatio(.15,931286.10),'<0.01%');assert.equal(formatCollectionRatio(1396929,4656430.5),'30.00%');assert.equal(formatCollectionRatio(60,100),'60.00%');});
