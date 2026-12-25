import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {annualLeaveBalanceSummary,leaveEntitlement,leaveBalanceCharge,visible,permittedRead,requestApprovalOwners} from '../lib/modules.mjs';
import {employeeRegisterValue} from '../lib/employee-register.mjs';

const src=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const usedSource=src.slice(src.indexOf('async function usedAnnualLeave('),src.indexOf('async function assertUmrahAvailable('));
const splitSource=src.slice(src.indexOf('async function calculateAnnualLeaveSplit('),src.indexOf('async function validateAdvanceRetroMonth('));
const runSQL=new Function('leaveEntitlement','leaveBalanceCharge','departmentSupervisor',stripTypeScriptTypes(usedSource+splitSource,{mode:'strip'})+';return {usedAnnualLeave,calculateAnnualLeaveSplit}')(leaveEntitlement,leaveBalanceCharge,()=>false);
const guardSource=src.slice(src.indexOf("let balanceCondition='';let balanceArgs"),src.indexOf("const coveredApproval="));
const guard=new Function('db','mod','current','next','old','details','leaveEntitlement','leaveBalanceCharge','usedAnnualLeave',stripTypeScriptTypes('async function check(){'+guardSource+';return {balanceCondition,balanceArgs}}',{mode:'strip'})+';return check()');
const uiSource=ui.slice(ui.indexOf('const leaveBalanceFor='),ui.indexOf('const automaticLeaveSplit='));
const uiBalance=new Function('rows','employeeId','company',uiSource+';return leaveBalanceFor(employeeId,company);');
const A='مسكن الكيان',B='شركة احواض الطاقة',E='synthetic-employee';
const employeeData={hire_date:'2021-01-01',leave_balance_mode:'manual',manual_leave_entitlement:10,working_company:A,sponsor_company:A};
const paid=(days=6,employee_id=E)=>({employee_id,leave_type:'annual',leave_payment:'paid',days,paid_days:days,balance_deducted:true,start:'2026-01-01',end:'2026-01-06'});
function fixture(company=A,ed=employeeData){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE records(id TEXT PRIMARY KEY,module TEXT,company TEXT,status TEXT,revision INTEGER,data TEXT);');
 // Match the PostgreSQL runtime adapter's text extraction and special boolean conversion.
 db.function('json_extract',(raw,path)=>{const value=JSON.parse(raw)[path.slice(2)];if(value==null)return null;if(path==='$.balance_deducted')return value===true||value===1||value==='true'||value==='1'?1:0;return typeof value==='object'?JSON.stringify(value):String(value);});
 db.function('GREATEST', (a,b)=>Math.max(a,b));
 const add=(id,module,co,status,data,revision=1)=>db.prepare('INSERT INTO records VALUES(?,?,?,?,?,?)').run(id,module,co,status,revision,JSON.stringify(data));
 const read=id=>db.prepare('SELECT * FROM records WHERE id=?').get(id);
 add(E,'employees',company,'active',ed);
 add('historic','leave',A,'approved',paid());
 add('pending','leave',company,'hr',paid(5));
 const adapter={prepare(sql){return {bind(...args){const stmt=db.prepare(sql);return {async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}}}}}};
 const approval=async details=>guard(adapter,'leave','hr','approved',read('pending'),details,leaveEntitlement,leaveBalanceCharge,runSQL.usedAnnualLeave);
 const apply=({balanceCondition,balanceArgs})=>db.prepare("UPDATE records SET status='approved' WHERE id='pending' AND status='hr'"+balanceCondition).run(...balanceArgs).changes;
 const summary=()=>annualLeaveBalanceSummary(JSON.parse(read(E).data),db.prepare("SELECT data FROM records WHERE module='leave' AND status='approved'").all().map(r=>JSON.parse(r.data)).filter(d=>d.employee_id===E));
 return {db,adapter,add,read,approval,apply,summary};
}
for(const company of [A,B]){
 test('same employee identity: five days denied, four approved before/after company correction '+company,async()=>{
  const h=fixture(company);
  const before=h.read('historic');assert.equal(h.summary().remaining,4);
  await assert.rejects(runSQL.calculateAnnualLeaveSplit(h.adapter,E,company,5,'paid'),/رصيد الإجازة غير كاف/);
  await assert.rejects(h.approval(paid(5)),/رصيد الإجازة غير كاف/);
  const split=await runSQL.calculateAnnualLeaveSplit(h.adapter,E,company,4,'paid');assert.equal(split.available,4);
  assert.equal(h.apply(await h.approval(paid(4))),1);
  assert.deepEqual(h.read('historic'),before);
 });
}
test('actual final SQL prevents a competing approval across companies between precheck and write',async()=>{
 const h=fixture(B);const check=await h.approval(paid(4));
 h.add('concurrent','leave',A,'approved',paid(1));
 assert.equal(h.apply(check),0);assert.equal(h.read('pending').status,'hr');
});
test('legacy blank leave type counts as annual in the transactional guard',async()=>{
 const h=fixture(B);const check=await h.approval(paid(4));
 h.add('legacy-blank','leave',A,'approved',{employee_id:E,leave_type:'',days:1,unpaid_days:'',end:'2026-01-10'});
 assert.equal(h.summary().used,7);
 assert.equal(h.apply(check),0);
});
test('actual final SQL rejects stale employee revision after a settlement/correction',async()=>{
 const h=fixture(B);const check=await h.approval(paid(4));
 h.db.prepare("UPDATE records SET revision=revision+1 WHERE id=?").run(E);
 assert.equal(h.apply(check),0);
});
test('company-scoped viewer uses authoritative summary without receiving any foreign leave row',()=>{
 const h=fixture(B),employee={...h.read(E),data:JSON.parse(h.read(E).data),leave_balance_summary:h.summary()};
 const historic={...h.read('historic'),data:JSON.parse(h.read('historic').data)};
 const actor={role:'hr',email:requestApprovalOwners.hr.email,companies:JSON.stringify([B]),permissions:{'employees:view':true,'leave:view':true}};
 assert.equal(permittedRead(actor,'leave'),true);
 assert.equal(visible(actor,employee,[employee,historic]),true);
 assert.equal(visible(actor,historic,[employee,historic]),false);
 const projected=[employee,historic].filter(r=>visible(actor,r,[employee,historic]));
 assert.deepEqual(projected,[employee]);
 assert.equal(uiBalance(projected,E,B).remaining,4);
 assert.equal(employeeRegisterValue(employee,'current_leave',projected),4);
 assert.deepEqual(Object.keys(employee.leave_balance_summary).sort(),['as_of','entitled','paid_day_limit','remaining','used']);
 assert.equal(uiBalance([{...employee,leave_balance_summary:null}],E,B).remaining,null);
 assert.equal(employeeRegisterValue({...employee,leave_balance_summary:null},'current_leave',[employee]),'رصيد الإجازة غير متاح');
});
test('work company and display sponsorship changes cannot restart leave accrual',async()=>{
 for(const ed of [{...employeeData,working_company:B},{...employeeData,sponsor_company:B,sponsorship:'no'}]){
  const h=fixture(A,ed);assert.equal(h.summary().remaining,4);
  await assert.rejects(runSQL.calculateAnnualLeaveSplit(h.adapter,E,A,5,'paid'),/رصيد الإجازة غير كاف/);
 }
});
test('approved reset date is explicit; prior leave is excluded, undated/crossing leave remains charged',async()=>{
 const h=fixture(B,{...employeeData,hire_date:'2021-01-01',leave_restart_date:'2026-02-01'});
 assert.equal(h.summary().used,0);
 const cross={...paid(2),start:'2026-01-31',end:'2026-02-01'};
 h.add('crossing','leave',A,'approved',cross);
 h.add('undated','leave',A,'approved',{...paid(1),end:''});
 h.add('cancelled','leave',A,'cancelled',paid(7));
 h.add('deleted','leave',A,'approved',{...paid(8),_deleted:true});
 h.add('other-employee','leave',A,'approved',paid(100,'separate-employment'));
 assert.equal(h.summary().used,3);
 assert.equal(await runSQL.usedAnnualLeave(h.adapter,E,'2026-02-01'),3);
 assert.equal(await runSQL.usedAnnualLeave(h.adapter,'separate-employment',''),100);
});
test('projection only adds scalar summary after employee visibility and leave view; no history migration',()=>{
 assert.match(src,/if\(permittedRead\(u,'employees'\)&&permittedRead\(u,'leave'\)\)\{/);
 assert.match(src,/SELECT data FROM records WHERE module='leave' AND status='approved'/);
 assert.match(src,/const rows=all\.filter\([^\n]+visible\(u,r,all,false,payrollScope\)\)\.map/);
 assert.match(src,/leave_balance_summary:snapshot\.leaveBalances\?\.get\(r\.id\)\?\?null/);
 assert.doesNotMatch(uiSource,/reduce\(/);
});
