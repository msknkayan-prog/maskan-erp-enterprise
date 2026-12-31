import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {financeChannelPaymentPlan,financeChannelProof,financePendingChannelAmount,hasFinanceChannelEvidence,financeExecutionSplitPlan,channelAmount} from '../lib/finance-payment-channels.mjs';
import {financeWorkflowGroups,financeChannelHistoryGroups,financeCompanyChannelArchive,financePaidRegisterGroups,financeDisbursementPrintHtml,filterFinanceEmployeeItems} from '../lib/finance-disbursement.mjs';
import {payrollRegisterAmounts} from '../lib/payroll-register.mjs';
const now='2026-12-29T16:00:00Z',actor='finance@example.test';
const mk=(bank,cash)=>({id:'r',module:'payroll',revision:2,status:'draft',company:'مسكن الكيان',data:{bank_amount:bank,cash_amount:cash,net:bank+cash,month:'2026-12',individual_finance_sent_at:now}});
const saved=(r,plan)=>({...r,data:{...r.data,finance_payment_channels:plan.channels}});
test('bank and cash evidence balances, cannot duplicate, supports either order and single channel',()=>{
 for(const mode of ['bank','cash']){
  const row=mk(3500,1500),other=mode==='bank'?'cash':'bank',first=financeChannelPaymentPlan(row,mode,mode==='bank'?350000:150000,'ref-1',actor,now);
  assert.equal(first.fullyPaid,false);assert.equal(hasFinanceChannelEvidence(row),false);
  const partial=saved(row,first);assert.equal(financePendingChannelAmount(partial,mode),0);assert.equal(financeChannelProof(partial,other),null);
  assert.throws(()=>financeChannelPaymentPlan(partial,mode,first.channels[mode].amount_cents,'duplicate',actor,now),/سبق/);
  const last=financeChannelPaymentPlan(partial,other,mode==='bank'?150000:350000,'ref-2',actor,now);
  assert.equal(last.fullyPaid,true);assert.equal(last.channels[mode].reference,'ref-1');assert.equal(last.channels[other].reference,'ref-2');
  assert.equal(payrollRegisterAmounts(partial,{status:'draft'}).paidAmount,mode==='bank'?3500:1500);
  assert.equal(payrollRegisterAmounts(partial,{status:'draft'}).remaining,mode==='bank'?1500:3500);
 }
 assert.equal(financeChannelPaymentPlan(mk(5000,0),'bank',500000,'one',actor,now).fullyPaid,true);
 assert.equal(financeChannelPaymentPlan(mk(0,5000),'cash',500000,'one',actor,now).fullyPaid,true);
});
test('invalid references and stale amounts fail without recording evidence',()=>{
 const row=mk(3500,1500),before=JSON.stringify(row);
 for(const [method,amount,ref] of [['bank',350001,'ref'],['cash',0,'ref'],['bank',350000,' '],['bad',350000,'ref']])assert.throws(()=>financeChannelPaymentPlan(row,method,amount,ref,actor,now));
 const stale=saved(row,financeChannelPaymentPlan(row,'bank',350000,'ref',actor,now));stale.data.bank_amount=3000;stale.data.cash_amount=2000;
 assert.throws(()=>financeChannelPaymentPlan(stale,'cash',200000,'ref2',actor,now),/غير متطابقة/);
 assert.equal(JSON.stringify(row),before);
});
test('a confirmed channel disappears from pending print and remains in its own evidence history',()=>{
 const row=mk(3500,1500),partial=saved(row,financeChannelPaymentPlan(row,'bank',350000,'bank-reference',actor,now));
 const opts={identity:()=>({name:'Employee',number:'001'}),employeeFor:()=>null,approved:()=>true,eligible:()=>true};
 const groups=financeWorkflowGroups([partial],opts);
 assert.equal(groups.execution.bank.length,0);assert.equal(groups.execution.cash[0].total,150000);
 const cash=financeDisbursementPrintHtml(groups.execution.cash[0],'cash','2026-12',{execution:true});
 assert.match(cash,/إقرار المستلم/);assert.match(cash,/توقيع المستلم بعد الدفع/);assert.doesNotMatch(cash,/bank-reference|رقم الآيبان/);
 const history=financeChannelHistoryGroups([partial,{...partial,status:'paid'}],'bank',opts);
 assert.equal(history[0].items.length,1);assert.equal(history[0].total,350000);
 const doc=financeDisbursementPrintHtml(history[0],'bank','2026-12',{confirmed:true,logoUrl:'/logo.png'});
 assert.match(doc,/كشف التحويلات البنكية المؤكدة/);assert.match(doc,/bank-reference/);assert.match(doc,/logo.png/);assert.doesNotMatch(doc,/توقيع المستلم بعد الدفع/);
});
test('bank confirmation is scoped and transactional, partial payment never migrates the row or posts a loan installment',()=>{
 const api=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const group=api.slice(api.indexOf("if(action==='finance_pay_channels')"),api.indexOf('const approvedRow='));
 for(const marker of ['financeWorkspaceAccess','FOR UPDATE','db.transaction','batch.revision!==item.batch_revision','row.revision!==item.revision',"action:'pay_employee_finance'"])assert.ok(group.includes(marker),marker);
 const part=api.slice(api.indexOf('if(channelPlan&&!channelPlan.fullyPaid)'),api.indexOf('// Reuse the paid-batch ledger'));
 assert.match(part,/individual_finance_approved_revision:nextRevision/);assert.doesNotMatch(part,/repayments|status='paid'|paid_at:now/);
 assert.doesNotMatch(api,/paymentChannel==='bank'&&!validSaudiIban/);
 assert.match(readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),/channel==='bank'\?'توثيق داخلي BANK-DOC-'\+crypto\.randomUUID\(\)/);
 assert.match(api,/hasFinanceChannelEvidence\(row\)\)throw Error\('تم توثيق جزء/);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),view=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(ui,/action:'finance_pay_channels'/);assert.match(ui,/توقيع الموظف/);assert.match(ui,/تاريخ الاستلام/);
 assert.match(view,/تأكيد جميع التحويلات الجاهزة/);assert.match(view,/تأكيد المحدد/);assert.match(view,/تأكيد الاستلام/);assert.match(view,/سجل التحويلات البنكية الموثقة/);assert.match(view,/سجل التسليمات النقدية الموثقة/);
});

test('missing or invalid IBAN is informational; approved transfers remain documentable and cash stays independent',()=>{
 const row=mk(3500,1500);
 const base={identity:r=>({name:r.id,number:'001'}),approved:()=>true,eligible:()=>true};
 for(const account of [null,'','invalid','SA0380000000608010167519']){
  const employeeFor=()=>account===null?null:{id:'emp',company:row.company,data:{iban:account,bank:'test'}};
  const opts={...base,employeeFor};
  const group=financeWorkflowGroups([row],opts).execution.bank[0];
  assert.equal(group.items[0].executable,true);
  assert.equal(group.executableTotal,350000);
  assert.equal(financeWorkflowGroups([row],opts).execution.cash[0].items[0].executable,true);
  assert.equal(financeWorkflowGroups([row],{...opts,approved:()=>false}).execution.bank.length,0);
  assert.equal(financeWorkflowGroups([row],{...opts,eligible:()=>false}).execution.bank.length,0);
  const partial=saved(row,financeChannelPaymentPlan(row,'bank',350000,'توثيق داخلي BANK-DOC-test',actor,now));
  assert.equal(financeWorkflowGroups([partial],opts).execution.bank.length,0);
  assert.equal(financeChannelHistoryGroups([partial],'bank',opts)[0].items[0].channelProof.reference,'توثيق داخلي BANK-DOC-test');
  assert.equal(financeWorkflowGroups([partial],opts).execution.cash[0].total,150000);
 }
});


test('pending payroll statements show only the linked authorized employee identity, without changing payment eligibility',()=>{
 const row={...mk(3500,1500),data:{...mk(3500,1500).data,employee_id:'emp'}};
 const opts={identity:()=>({name:'Test Employee',number:'001'}),approved:()=>true,eligible:()=>true};
 const employee={id:'emp',company:row.company,data:{identity:'2000000001'}};
 for(const mode of ['review','bank','cash']){
  const group=financeWorkflowGroups([row],{...opts,employeeFor:()=>employee}).execution[mode][0];
  assert.equal(group.items[0].identityNumber,'2000000001');
  assert.equal(group.items[0].executable,true);
  assert.equal(filterFinanceEmployeeItems(group.items,'٢٠٠٠٠٠٠٠٠١').length,1);
  if(mode==='review')continue;
  const doc=financeDisbursementPrintHtml(group,mode,'2026-12',{execution:true});
  assert.match(doc,/رقم الإقامة \/ الهوية/);assert.match(doc,/2000000001/);assert.match(doc,/colspan="8"/);
  assert.doesNotMatch(financeDisbursementPrintHtml(group,mode,'2026-12'),/2000000001/);
 }
 for(const invalid of [null,{...employee,id:'wrong'},{...employee,data:{...employee.data,_deleted:true}},{...employee,data:{}}]){
  const group=financeWorkflowGroups([row],{...opts,employeeFor:()=>invalid}).execution.bank[0];
  assert.equal(group.items[0].identityNumber,'');assert.equal(group.items[0].executable,true);
 }
 const view=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const pending=view.slice(view.indexOf("{mode==='execution'&&"),view.indexOf("{renderChannelArchive(history,mode,false)}"));
 assert.equal((pending.match(/<th>رقم الإقامة \/ الهوية<\/th>/g)||[]).length,2);
 assert.equal((pending.match(/i.identityNumber\|\|'غير مسجل'/g)||[]).length,2);
});

test('finance channel archive is independent of active queue and batch status',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),view=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const source=ui.slice(ui.indexOf('const financeHistoryRows='),ui.indexOf('const showOwnManagerPayroll='));
 assert.match(source,/rows\.filter/);assert.match(source,/row\.data\?\.month===payrollMonth/);assert.match(source,/financeSelectedCompany\(row\)/);assert.doesNotMatch(source,/cyclePayroll|visibleCycleIds|financeUnifiedRows|financePaidVisible/);
 assert.match(ui,/historyRows=\{financeHistoryRows\}/);assert.match(ui,/if\(confirmed\)\{const scoped=financeHistoryRows/);
 assert.match(view,/financeChannelHistoryGroups\(historyRows,'bank'/);assert.match(view,/financeChannelHistoryGroups\(historyRows,'cash'/);
 const records=Array.from({length:5},(_,i)=>({...mk(3500,i<3?1500:0),id:'history-'+i})).map(row=>{const plan=financeChannelPaymentPlan(row,'bank',350000,'historical-reference',actor,now);return {...saved(row,plan),status:plan.fullyPaid?'paid':'draft'};});
 const options={identity:r=>({name:r.id,number:r.id})};
 const archive=financeChannelHistoryGroups(records,'bank',options);
 assert.equal(archive[0].items.length,5);
 assert.equal(archive[0].items.filter(i=>i.row.status==='paid').length,2);
 assert.equal(financeChannelHistoryGroups(records,'cash',options).length,0);
});

test('bulk payment reuses one locked context and invalidates only changed financial snapshots',async()=>{
 const api=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const branch=api.slice(api.indexOf("if(action==='finance_pay_channels')"),api.indexOf('const approvedRow='));
 assert.match(branch,/const shared=\{batches,itemsByBatch,activeByEmployee,history,directory/);
 assert.match(branch,/confirm_payment:true\},shared\)/);
 assert.match(branch,/shared\.batches\.set\(item\.batch_id,await batchOf\(item\.batch_id\)\)/);
 assert.match(branch,/shared\.itemsByBatch\.delete\(item\.batch_id\)/);
 assert.match(branch,/advance_allocations\|\|\[\]\)\.length\)shared\.loans=null/);
 assert.match(branch,/scheduled_deduction_allocations\|\|\[\]\)\.length\)shared\.calculateScheduled=null/);
 // Execute the actual packet branch with a fake transaction and fake individual
 // payment writer; no real payroll rows, bank transfers or database writes.
 const four=Array.from({length:4},(_,i)=>({id:'r'+i,module:'payroll',status:'draft',company:'مسكن الكيان',revision:2,data:{batch_id:'batch',employee_id:'e'+i,month:'2026-12',bank_amount:3500,cash_amount:i===1?0:1500,net:i===1?3500:5000,advance_allocations:i===1?[{advance_id:'loan',amount:10}]:[],scheduled_deduction_allocations:i===1?[{deduction_id:'ded',amount:10}]:[]}}));
 let batch={id:'batch',module:'payroll_batches',company:'مسكن الكيان',status:'draft',revision:2,data:{month:'2026-12',employee_count:4}};
 const items=four.map(row=>({batch_id:batch.id,batch_revision:2,row_id:row.id,revision:2,confirmed_net_cents:row.data.net*100,confirmed_channel_cents:350000}));
 const body={items,month:'2026-12',payment_channel:'bank',reference:'TEST',confirm_payment:true};
 let loans=0,scheduled=0,historyReads=0,writes=0;
 const db={transaction:fn=>fn(),prepare:sql=>({bind:()=>({all:()=>query(sql)}),all:()=>query(sql)})};
 function query(sql){let found;if(sql.includes("module='payroll_batches'"))found=[batch];else if(sql.includes("batch_id"))found=four;else if(sql.includes("month"))found=four;else if(sql.includes("'leave','returns'")){historyReads++;found=[];}else found=[];return {results:found};}
 const execute=async(payload,shared)=>{assert.equal(payload.batch_revision,batch.revision);assert.ok(shared.history);assert.ok(shared.loans);assert.ok(shared.calculateScheduled);writes++;if(payload.row_id==='r1'){batch={...batch,revision:3,data:{...batch.data,employee_count:3}};return {ok:true,json:async()=>({status:'paid'})};}if(payload.row_id==='r2')assert.equal(shared.itemsByBatch.has('batch'),false);return {ok:true,json:async()=>({status:'finance_channel_confirmed'})};};
 const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const run=new AsyncFunction('action','body','u','db','permission','financeWorkspaceAccess','isFinance','validMonth','allowed','parse','financeChannelPaymentPlan','approvedPaidLeaves','scheduledDeductionContext','paidLoanContext','batchOf','execute','response','err','now',branch);
 const result=await run('finance_pay_channels',body,{email:actor},db,()=>true,()=>true,()=>true,()=>true,()=>true,r=>r,financeChannelPaymentPlan,()=>[],async()=>{scheduled++;return ()=>{};},async()=>{loans++;return {};},async()=>batch,execute,x=>x,(msg)=>{throw Error(msg);},now);
 assert.equal(result.status,'finance_channels_confirmed');assert.equal(result.confirmed.length,4);assert.equal(writes,4);assert.equal(historyReads,1);assert.equal(loans,2);assert.equal(scheduled,2);
});

 test('paid register groups complete and partial records by company without double counting',()=>{
 const a={...mk(3500,1500),id:'partial'},b={...mk(5000,0),id:'full'},c={...mk(0,2000),id:'cash',company:'رياح الاعمار'};
 const one=saved(a,financeChannelPaymentPlan(a,'bank',350000,'ref-a',actor,now));
 const two={...saved(b,financeChannelPaymentPlan(b,'bank',500000,'ref-b',actor,now)),status:'paid'};
 const three={...saved(c,financeChannelPaymentPlan(c,'cash',200000,'ref-c',actor,now)),status:'paid'};
 const groups=financePaidRegisterGroups([two,three],[one,two,three,one],{identity:r=>({name:r.id,number:r.id}),companyFor:r=>r.company});
 assert.equal(groups.length,2);assert.equal(groups.reduce((n,g)=>n+g.total,0),1050000);
 const maskan=groups.find(g=>g.company==='مسكن الكيان');assert.equal(maskan.items.length,2);assert.equal(maskan.bank,850000);assert.equal(maskan.cash,0);
 assert.equal(maskan.items.find(i=>i.row.id==='partial').remaining,150000);assert.equal(maskan.items.find(i=>i.row.id==='partial').full,false);
 assert.equal(maskan.items.find(i=>i.row.id==='full').full,true);
 });

test('execution routing moves a payroll from bank list to cash list without changing payroll amounts',()=>{
 const row=mk(4000,0),execution=financeExecutionSplitPlan(row,0,'cash delivery',actor,now),adjusted={...row,data:{...row.data,finance_execution_split:execution}};
 const options={identity:r=>({name:r.id,number:r.id}),employeeFor:()=>null,approved:()=>true,eligible:()=>true};
 const groups=financeWorkflowGroups([adjusted],options);assert.equal(groups.execution.bank.length,0);assert.equal(groups.execution.cash[0].total,400000);assert.equal(adjusted.data.bank_amount,4000);assert.equal(adjusted.data.cash_amount,0);
 const plan=financeChannelPaymentPlan(adjusted,'cash',400000,'cash',actor,now);assert.equal(plan.fullyPaid,true);const paid=saved(adjusted,plan);assert.equal(financeChannelProof(paid,'cash').amount_cents,400000);assert.throws(()=>financeExecutionSplitPlan(paid,400000,'retry',actor,now));assert.equal(channelAmount(adjusted,'bank'),0);
});

test('split salary produces two distinct individual receipts only after the respective payment is documented',()=>{
 const opts={identity:()=>({name:'Employee',number:'001'}),employeeFor:()=>null,approved:()=>true,eligible:()=>true};
 const row=mk(3500,1500),partial=saved(row,financeChannelPaymentPlan(row,'bank',350000,'BANK-REF-ONLY',actor,now));
 const bank=financeChannelHistoryGroups([partial],'bank',opts)[0];
 const doc=financeDisbursementPrintHtml(bank,'bank','2026-12',{confirmed:true,receipt:true});
 assert.match(doc,/سند التحويل البنكي/); assert.match(doc,/3,500/);assert.match(doc,/BANK-REF-ONLY/);assert.match(doc,/PAY-BANK-2026-12-r/);
 assert.doesNotMatch(doc,/1,500|5,000|سند الاستلام النقدي/);
 assert.equal(financeChannelHistoryGroups([partial],'cash',opts).length,0);
 assert.equal(financeWorkflowGroups([partial],opts).execution.cash[0].total,150000);
 assert.equal(financeDisbursementPrintHtml(bank,'cash','2026-12',{confirmed:true,receipt:true}),'');
 assert.equal(financeDisbursementPrintHtml(bank,'bank','2026-12',{receipt:true}),'');
 assert.equal(financeDisbursementPrintHtml({...bank,items:[...bank.items,...bank.items]},'bank','2026-12',{confirmed:true,receipt:true}),'');
 const done=saved(partial,financeChannelPaymentPlan(partial,'cash',150000,'CASH-REF-ONLY',actor,now));
 const cash=financeChannelHistoryGroups([done],'cash',opts)[0],cashDoc=financeDisbursementPrintHtml(cash,'cash','2026-12',{confirmed:true,receipt:true});
 assert.match(cashDoc,/سند الاستلام النقدي/);assert.match(cashDoc,/1,500/);assert.match(cashDoc,/CASH-REF-ONLY/);assert.match(cashDoc,/PAY-CASH-2026-12-r/);assert.match(cashDoc,/توقيع المستلم/);
 assert.doesNotMatch(cashDoc,/3,500|5,000|BANK-REF-ONLY/);
 assert.equal(financeWorkflowGroups([done],opts).execution.cash.length,0);
});

test('company-first confirmed register keeps each bank and cash history separate without double counting mixed payrolls',()=>{
 const opts={identity:r=>({name:r.id,number:r.id})};
 const mixed={...mk(3500,1500),id:'mixed'},bankOnly={...mk(2000,0),id:'bank-only'},cashOnly={...mk(0,600),id:'cash-only',company:'رياح الإعمار'};
 const partial=saved(mixed,financeChannelPaymentPlan(mixed,'bank',350000,'bank-mixed',actor,now));
 const done=saved(partial,financeChannelPaymentPlan(partial,'cash',150000,'cash-mixed',actor,now));
 const bank=saved(bankOnly,financeChannelPaymentPlan(bankOnly,'bank',200000,'bank-only',actor,now));
 const cash=saved(cashOnly,financeChannelPaymentPlan(cashOnly,'cash',60000,'cash-only',actor,now));
 const history=[done,bank,cash,done],bankHistory=financeChannelHistoryGroups(history,'bank',opts),cashHistory=financeChannelHistoryGroups(history,'cash',opts);
 const groups=financeCompanyChannelArchive(bankHistory,cashHistory),a=groups.find(g=>g.company===bankHistory[0].company),b=groups.find(g=>g.company!==a.company);
 assert.equal(groups.length,2);assert.deepEqual([a.bank,a.cash,a.total,a.items.length],[550000,150000,700000,2]);
 assert.deepEqual([b.bank,b.cash,b.total,b.items.length],[0,60000,60000,1]);assert.equal(b.bankGroup,null);
 assert.deepEqual(a.bankGroup.items.map(i=>i.row.id).sort(),['bank-only','mixed']);assert.deepEqual(a.cashGroup.items.map(i=>i.row.id),['mixed']);
 const bankDoc=financeDisbursementPrintHtml(a.bankGroup,'bank','2026-12',{confirmed:true});
 const cashDoc=financeDisbursementPrintHtml(a.cashGroup,'cash','2026-12',{confirmed:true});
 assert.match(bankDoc,/bank-mixed/);assert.doesNotMatch(bankDoc,/cash-mixed|cash-only/);
 assert.match(cashDoc,/cash-mixed/);assert.doesNotMatch(cashDoc,/bank-mixed|bank-only|cash-only/);
});

test('documented bank/cash history and final register show searchable linked identity only from authorized employee projection',()=>{
 const original=mk(3500,1500),row={...original,data:{...original.data,employee_id:'emp'}};
 const partial=saved(row,financeChannelPaymentPlan(row,'bank',350000,'bank-proof',actor,now));
 const done=saved(partial,financeChannelPaymentPlan(partial,'cash',150000,'cash-proof',actor,now));
 const employee={id:'emp',company:row.company,data:{identity:'2000000001'}},opts={identity:()=>({name:'Employee',number:'001'}),employeeFor:()=>employee};
 for(const method of ['bank','cash']){
  const g=financeChannelHistoryGroups([done],method,opts)[0];
  assert.equal(g.items[0].identityNumber,'2000000001');
  assert.equal(filterFinanceEmployeeItems(g.items,'٢٠٠٠٠٠٠٠٠١').length,1);
  for(const receipt of [false,true]){
   const doc=financeDisbursementPrintHtml(g,method,'2026-12',{confirmed:true,receipt});
   assert.match(doc,/رقم الإقامة \/ الهوية/);assert.match(doc,/2000000001/);
   if(!receipt)assert.match(doc,/colspan="4">الإجمالي الموثق/);
  }
  for(const invalid of [undefined,null,{...employee,id:'other'},{...employee,data:{...employee.data,_deleted:true}}]){
   const g=financeChannelHistoryGroups([done],method,{...opts,employeeFor:()=>invalid})[0];assert.equal(g.items[0].identityNumber,'');
   assert.doesNotMatch(financeDisbursementPrintHtml(g,method,'2026-12',{confirmed:true}),/2000000001/);
  }
 }
 assert.equal(financePaidRegisterGroups([done],[done],opts)[0].items[0].identityNumber,'2000000001');
 const view=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(view,/financeChannelHistoryGroups\(historyRows,'bank',\{identity,employeeFor,companyFor\}\)/);
 assert.match(view,/financeChannelHistoryGroups\(historyRows,'cash',\{identity,employeeFor,companyFor\}\)/);
 const archive=view.slice(view.indexOf('const renderChannelTable='),view.indexOf('const renderChannelPrint='));
 assert.match(archive,/<th>رقم الإقامة \/ الهوية<\/th>/);assert.match(archive,/i.identityNumber\|\|'غير مسجل'/);
});

 test('finance execution edit accepts optional reason, routes all cash and preserves unconfirmed payout',()=>{
 const source=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 assert.match(source,/const note=edit\.note\.trim\(\)\|\|/);
 assert.match(source,/disabled=\{saving\|\|!preview\} onClick=\{saveExecutionSplit\}/);
 assert.match(source,/setMode\(cashCents>0\?'cash':'bank'\)/);
 assert.match(source,/bank:'0'/);
 const row=mk(3350,2850),opts={identity:r=>({name:r.id,number:r.id}),employeeFor:()=>null,approved:()=>true,eligible:()=>true};
 const split=financeExecutionSplitPlan(row,0,'auto audit reason',actor,now),adjusted={...row,data:{...row.data,finance_execution_split:split}};
 const g=financeWorkflowGroups([adjusted],opts);assert.equal(g.execution.bank.length,0);assert.equal(g.execution.cash[0].total,620000);assert.equal(adjusted.data.net,6200);assert.equal(adjusted.data.bank_amount,3350);assert.equal(adjusted.data.cash_amount,2850);assert.equal(hasFinanceChannelEvidence(adjusted),false);
 });
