import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {financeChannelPaymentPlan,financeChannelProof,financePendingChannelAmount,hasFinanceChannelEvidence} from '../lib/finance-payment-channels.mjs';
import {financeWorkflowGroups,financeChannelHistoryGroups,financeDisbursementPrintHtml,filterFinanceEmployeeItems} from '../lib/finance-disbursement.mjs';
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
 assert.match(view,/تأكيد جميع التحويلات الجاهزة/);assert.match(view,/تأكيد المحدد/);assert.match(view,/تأكيد الاستلام/);assert.match(view,/سجل التحويلات المؤكدة/);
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
 const pending=view.slice(view.indexOf("{mode==='execution'&&"),view.indexOf("{history.length>0&&"));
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
