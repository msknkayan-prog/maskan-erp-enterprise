import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {financeProjectPayrollRegister,financeProjectMatches,financeProjectCities,financeSelectedProjectPayroll} from '../lib/finance-project-payroll.mjs';
import {financeChannelPaymentPlan,financeExecutionSplitPlan} from '../lib/finance-payment-channels.mjs';
const month='2026-12',now='2026-12-30T10:00:00Z',actor='finance@example.test';
const projects=[{id:'p1',module:'projects',company:'مسكن الكيان',data:{name:'أرجان',code:'MK-001',address:'الرياض'}},{id:'p2',module:'projects',company:'مسكن الكيان',data:{name:'الربوة',code:'MK-002',address:'الخبر'}}];
const mk=(id,bank,cash,parts=[{project_id:'p1',percent:100}])=>({id,module:'payroll',company:'مسكن الكيان',revision:1,status:'draft',data:{month,net:bank+cash,bank_amount:bank,cash_amount:cash,employee_name:id,cost_allocations:parts,project_id:'p1'}});
const identity=r=>({name:r.data.employee_name,number:r.id});
const register=(rows,extra={})=>financeProjectPayrollRegister({rows,projects,month,identity,...extra});
test('project search reads saved month allocation, splits channels to cents and never duplicates a payroll across source queues',()=>{
 const raw=mk('employee',3500,1500,[{project_id:'p1',percent:60},{project_id:'p2',percent:40}]);
 const bank=financeChannelPaymentPlan(raw,'bank',350000,'REF',actor,now);
 const partial={...raw,revision:2,current_employee_project_name:'مشروع آخر',data:{...raw.data,finance_payment_channels:bank.channels}};
 const groups=register([raw],{historyRows:[partial,partial]});
 const a=groups.find(p=>p.id==='p1'),b=groups.find(p=>p.id==='p2');
 assert.equal(a.items.length,1);assert.equal(b.items.length,1);
 assert.deepEqual([a.bank,a.cash,a.bankPaid,a.cashPaid],[210000,90000,210000,0]);
 assert.deepEqual([b.bank,b.cash,b.bankPaid,b.cashPaid],[140000,60000,140000,0]);
 assert.equal(a.items[0].bankStatus,'مصروف');assert.equal(a.items[0].cashStatus,'غير مصروف');
 assert.equal(a.bank+b.bank,350000);assert.equal(a.cash+b.cash,150000);
 assert.ok(financeProjectMatches(a,'ارجان MK-001'));assert.ok(!financeProjectMatches(a,'MK-002'));
});
test('project report respects company/month and the execution-only split, with no changes to payroll',()=>{
 const raw=mk('r',3000,2000),split=financeExecutionSplitPlan(raw,0,'cash only',actor,now),row={...raw,data:{...raw.data,finance_execution_split:split}};
 const wrongMonth={...mk('other',100,0),data:{...mk('other',100,0).data,month:'2027-01'}};
 const wrongCompany={...mk('other-company',100,0),company:'شركة البلد المتحدة'};
 const excluded={...mk('excluded',300,0),data:{...mk('excluded',300,0).data,excluded:true}};
 const before=JSON.stringify(row),g=register([row,wrongMonth,wrongCompany,excluded],{company:'مسكن الكيان'})[0];
 assert.deepEqual([g.bank,g.cash,g.items.length],[0,500000,1]);assert.equal(g.items[0].bankStatus,'لا يوجد');assert.equal(g.items[0].cashStatus,'غير مصروف');assert.equal(JSON.stringify(row),before);
 const paid={...row,status:'paid',data:{...row.data,paid_at:now}};
 assert.equal(register([],{paidRows:[paid]})[0].cashPaid,500000);
});
test('invalid payment splits are visible without contributing misleading totals and unallocated rows stay identifiable',()=>{
 const row=mk('bad',5,5),bad={...row,data:{...row.data,net:11}};
 const unknown={...mk('unknown',1,2,[]),data:{...mk('unknown',1,2,[]).data,project_id:''}};
 const groups=register([bad,unknown]);assert.equal(groups.find(p=>p.id==='p1').invalid,1);assert.equal(groups.find(p=>p.id==='p1').bank,0);assert.equal(groups.find(p=>p.id==='p1').items[0].bank,null);
 assert.equal(groups.find(p=>p.name==='غير محدد في المسير').cash,200);
});
test('finance project search uses only scoped payment queues, is hidden from deduction-only access and is read only',()=>{
 const source=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8'),ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const panel=source.slice(source.indexOf('function FinanceProjectPayrollSearch'),source.indexOf('export default function FinanceDisbursementWorkspace'));
 assert.match(source,/!deductionOnly&&<FinanceProjectPayrollSearch/);
 assert.match(ui,/historyRows=\{financeHistoryRows\} projects=\{financeWorkspaceAllowed\(\)\?rows.filter/);
 assert.match(panel,/بحث الرواتب حسب المشروع/);assert.match(panel,/حالة التحويل/);assert.match(panel,/حالة الكاش/);
 assert.doesNotMatch(panel,/onRecord|onApprove|onEdit|fetch\(/);
});

test('city filter and project name combine; multiple selected projects aggregate disjoint shares and count payroll once',()=>{
 const mixed=mk('mixed',3500,1500,[{project_id:'p1',percent:60},{project_id:'p2',percent:40}]),other=mk('other',1000,250);
 const groups=register([mixed,other]);
 assert.deepEqual(new Set(financeProjectCities(groups)),new Set(['الرياض','الخبر']));
 assert.equal(groups.filter(p=>financeProjectMatches(p,'ارجان','الرياض')).length,1);
 assert.equal(groups.filter(p=>financeProjectMatches(p,'ارجان','الخبر')).length,0);
 assert.equal(groups.filter(p=>financeProjectMatches(p,'الخبر')).length,1);
 const one=financeSelectedProjectPayroll(groups,['p1']);
 assert.deepEqual([one.bank,one.cash,one.payrollCount,one.items.length],[310000,115000,2,2]);
 const both=financeSelectedProjectPayroll(groups,['p1','p2','p1','missing']);
 assert.deepEqual([both.bank,both.cash,both.payrollCount,both.items.length],[450000,175000,2,3]);
 assert.equal(both.groups.length,2);assert.equal(new Set(both.items.map(i=>i.projectId+'|'+i.id)).size,3);
});
test('city uses recorded project site, prefers actual city field and never guesses missing values',()=>{
 const directory=[{...projects[0],data:{...projects[0].data,city:'جدة'}},{...projects[1],data:{...projects[1].data,address:''}}];
 const groups=register([mk('r',100,100,[{project_id:'p1',percent:50},{project_id:'p2',percent:50}])],{projects:directory});
 assert.equal(groups.find(g=>g.id==='p1').city,'جدة');
 assert.equal(groups.find(g=>g.id==='p2').city,'غير محددة');
 assert.equal(financeProjectCities(groups).at(-1),'غير محددة');
});
test('project search exposes city selector, checkboxes, selection retention and grouped detail',()=>{
 const source=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8');
 const panel=source.slice(source.indexOf('function FinanceProjectPayrollSearch'),source.indexOf('export default function FinanceDisbursementWorkspace'));
 assert.match(panel,/جميع المدن/);assert.match(panel,/financeProjectMatches\(p,query,city\)/);
 assert.match(panel,/type="checkbox" checked=\{selection.has\(p.id\)\}/);
 assert.match(panel,/financeSelectedProjectPayroll\(register,selected\)/);
 assert.match(panel,/عدد الرواتب دون تكرار/);assert.match(panel,/تحديد نتائج البحث/);assert.match(panel,/مسح التحديد/);
 assert.match(panel,/onChange=\{e=>setCity\(e.target.value\)\}/);assert.match(panel,/onChange=\{e=>setQuery\(e.target.value\)\}/);
 assert.match(panel,/summary\.groups\.map/);assert.match(panel,/summary\.items\.map/);
});
