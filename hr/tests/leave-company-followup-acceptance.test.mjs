import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {webcrypto} from 'node:crypto';
import * as m from '../backend/modules.mjs';
import {leaveEntitlement,leaveBalanceCharge} from '../lib/modules.mjs';
import {leaveAdministrativeActions,requestReturnToPrevious} from '../lib/request-approval.mjs';
import {isReturnEligibleLeave} from '../lib/return-to-work.mjs';
import {companyCorrectionLeavePreflight,readCompanyCorrectionLeavePreflight} from '../backend/leave-company-preflight.mjs';

const candidate=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const sources=[['candidate',candidate],...(process.env.MASKAN_BASELINE_ERP?[['V286',readFileSync(process.env.MASKAN_BASELINE_ERP,'utf8')]]:[])];
const A='مسكن الكيان',B='شركة احواض الطاقة',E='synthetic-employee',L='synthetic-started-leave',P='synthetic-pending';
const TODAY='2026-12-25',at=TODAY+'T08:00:00Z';
const employee=(company=A)=>({id:E,module:'employees',company,status:'active',revision:1,data:{leave_balance_mode:'manual',manual_leave_entitlement:10,hire_date:'2021-01-01',working_company:B,sponsor_company:A,salary:3000}});
const leave=(id=L,status='approved',d={})=>({id,module:'leave',company:A,status,revision:1,data:{employee_id:E,leave_type:'annual',leave_payment:'paid',paid_days:id===L?6:4,days:id===L?6:4,balance_deducted:true,start:'2026-12-01',end:'2026-12-06',expected_return:'2026-12-07',approval_tracking:{projects_director:{actor:'last.approver@example.invalid'}},...d}});
const child=(module='returns',d={},status=module==='returns'?'completed':'paid',company=A)=>({id:'synthetic-'+module,module,company,status,revision:1,data:{employee_id:E,leave_id:L,actual_return:'2026-12-07',paid_at:at,...d}});
const actor=(role='hr',scope=[A,B])=>({role,email:role==='admin'?m.requestApprovalOwners.projects_director.email:role==='finance'?m.requestApprovalOwners.finance.email:m.requestApprovalOwners.hr.email,companies:JSON.stringify(scope),is_active:true});
const raw=r=>({...r,data:JSON.stringify(r.data)});
const parse=r=>({...r,data:JSON.parse(r.data)});
function harness(rows){
 const writes=[];
 const data=rows.map(raw);
 const read= (q,args)=>{
  if(q==='SELECT * FROM records')return data;
  if(q.includes("module IN ('employees','projects','project_managers')"))return data.filter(r=>['employees','projects','project_managers'].includes(r.module));
  if(q.includes("module='leave' AND status='approved'"))return data.filter(r=>r.module==='leave'&&r.status==='approved'&&JSON.parse(r.data).employee_id===args.at(-1)&&(!q.includes('company=?')||r.company===args[0]));
  if(q.includes("module='leave_dues' AND company=?"))return data.filter(r=>r.module==='leave_dues'&&r.company===args[0]&&JSON.parse(r.data).leave_id===args[1]);
  if(q.includes("module='returns' AND company=?"))return data.filter(r=>r.module==='returns'&&r.company===args[0]&&r.code===args[1]);
  if(q.includes("id=? AND module='employees' AND company=?"))return data.filter(r=>r.id===args[0]&&r.module==='employees'&&r.company===args[1]);
  if(q.includes('id=? AND module=?'))return data.filter(r=>r.id===args[0]&&r.module===args[1]);
  throw Error('Unexpected read '+q+' '+JSON.stringify(args));
 };
 const statement=(q,args=[])=>({q,args,bind:(...next)=>statement(q,next),async first(){return read(q,args)[0]??null},async all(){return {results:read(q,args)}}});
 const db={prepare:q=>statement(q),async batch(commands){writes.push(...commands);return commands.map(()=>({meta:{changes:1}}))}};
 return {db,writes};
}
function compiled(src,start,end,deps,args,tail=''){
 const i=src.indexOf(start),j=src.indexOf(end,i);
 assert.ok(i>=0&&j>i,[start,end].join(' --> '));
 return new Function(...Object.keys(deps),...args,stripTypeScriptTypes('async function run(){'+src.slice(i,j)+tail+'}',{mode:'strip'})+';return run()').bind(null,...Object.values(deps));
}
for(const [label,src] of sources){
 const deps={...m,parse,isReturnEligibleLeave,saudiDate:()=>TODAY,old:null,selectedEmployeeProject:null,retainingLegacyEmployeeProject:false,previous:null};
 const link=compiled(src,'let returnLeaveRecord:any=null;',"}}if(field.type==='advance')",deps,['db','mod','body','data','u'],"}}}}return {data,returnLeaveRecord};");
 const snapshot=compiled(src,"if(mod!=='employees'&&['leave','advances'","if(mod==='payroll'&&(Number(data.absence_days)",{...deps,entitlementRounding:n=>({rounded:n})},['db','mod','body','data'],"return data;");
 const split=compiled(src,'async function usedAnnualLeave(','async function assertUmrahAvailable(',{leaveBalanceCharge},[],'return usedAnnualLeave;');
 const splitCalc=compiled(src,'async function calculateAnnualLeaveSplit(','async function validateAdvanceRetroMonth(',{leaveEntitlement,departmentSupervisor:()=>false},['usedAnnualLeave'],'return calculateAnnualLeaveSplit;');
 const reject=compiled(src,"if(body.action==='reject_leave_request')","if(body.action==='amend_approved_leave')",{...m,parse,requestReturnToPrevious,leaveAdministrativeActions,crypto:webcrypto,now:at,mutation:'synthetic',json:x=>x},['db','mod','old','body','u']);
 test(label+' pending paid leave cannot be approved after employee registry correction, no row written',async()=>{
  const h=harness([employee(B),leave(),leave(P,'hr')]);
  const calculate=await splitCalc(await split());
  await assert.rejects(calculate(h.db,E,A,4,'paid'),/الموظف المحدد غير موجود/);
  assert.equal(h.writes.length,0);
  assert.equal((await calculate(h.db,E,B,4,'paid')).paid_days,4);
 });
 for(const role of ['admin','hr']){
  test(label+' '+role+' returns pending request to last approver without rewriting its company',async()=>{
   const p=leave(P,'hr'),h=harness([employee(B),leave(),p]);
   const u=actor(role);
   assert.equal(m.visible(u,p,[p,employee(B)]),true);
   assert.equal((await reject(h.db,'leave',raw(p),{action:'reject_leave_request',note:'synthetic registration correction'},u)).ok,true);
   assert.equal(h.writes[0].args[0],'projects_director');
   assert.equal(JSON.parse(h.writes[0].args[1]).return_review.previous_approver.actor,'last.approver@example.invalid');
   assert.doesNotMatch(h.writes[0].q,/SET company/);assert.equal(h.writes[1].args[3],'transition');
   const audit=JSON.parse(h.writes[1].args[5]);assert.equal(audit.from,'hr');assert.equal(audit.to,'projects_director');
  });
 }
 for(const mod of ['returns','leave_dues']){
  const form=()=>({leave_id:L,actual_return:'2026-12-07',salary_basis:3000,travel_amount:0,other_amount:0,deductions:0,notes:'synthetic'});
  test(label+' '+mod+' original company and valid HR scope pass linkage before correction; B cannot reclassify the parent',async()=>{
   const h=harness([employee(A),leave()]);
   const {data}=await link(h.db,mod,{company:A},form(),actor());
   assert.equal(data.employee_id,E);assert.equal(data.leave_id,L);
   const saved=await snapshot(h.db,mod,{company:A},data);
   assert.equal(saved.employee_snapshot.company,A);
   await assert.rejects(link(h.db,mod,{company:B},form(),actor()),/المرجع لا يتبع الشركة/);
   await assert.rejects(link(h.db,mod,{company:A},form(),actor('hr',[B])),/المرجع لا يتبع الشركة/);
   assert.equal(h.writes.length,0);
  });
  test(label+' '+mod+' after correction all-scope HR still cannot use current company B or snapshot in A',async()=>{
   const h=harness([employee(B),leave()]);
   const {data}=await link(h.db,mod,{company:A},form(),actor());
   await assert.rejects(snapshot(h.db,mod,{company:A},data),/الموظف المختار غير موجود في الشركة/);
   await assert.rejects(link(h.db,mod,{company:B},form(),actor()),/المرجع لا يتبع الشركة/);
   assert.equal(h.writes.length,0);
  });
 }
 test(label+' approved original leave dues duplicate is rejected by the actual relation validation',async()=>{
  const h=harness([employee(A),leave(),child('leave_dues')]);
  await assert.rejects(link(h.db,'leave_dues',{company:A},{leave_id:L,salary_basis:3000,actual_return:'2026-12-07'},actor()),/مستحقات هذه الإجازة مسجلة بالفعل/);
  assert.equal(h.writes.length,0);
 });
 test(label+' completed return repeats are rejected by actual duplicate check',async()=>{
  const r={...child(),code:L};
  const h=harness([employee(A),leave(),r]);
  const check=compiled(src,"const existingReturn=await db.prepare("," const employeeRecord=await db.prepare",{},['db','body','data','id','leaveData']);
  await assert.rejects(check(h.db,{company:A},{leave_id:L},'second-return',{}),/تم تسجيل مباشرة هذه الإجازة مسبقًا/);
 });
 test(label+' current backend forbids editing a request into a different company',()=>{
  assert.match(src,/if\(old&&old\.company!==body\.company\)\{\s*if\(mod!=='employees'\)throw Error\('لا تغيّر شركة المعاملة بعد إنشائها'\)/);
 });
}
test('preflight catches paid pending and started approved in original company independent of work/sponsorship',()=>{
 const r=companyCorrectionLeavePreflight(E,[employee(B),leave(),leave(P,'hr')],TODAY);
 assert.equal(r.pending,1);assert.equal(r.openApproved,1);assert.equal(r.requiresReview,true);
});
test('open future approved is also flagged; a completed original return plus documented paid dues is historical',()=>{
 const future=leave(L,'approved',{start:'2027-01-01',end:'2027-01-06'});
 assert.equal(companyCorrectionLeavePreflight(E,[future],TODAY).requiresReview,true);
 const settled=companyCorrectionLeavePreflight(E,[leave(),child(),child('leave_dues')],TODAY);
 assert.deepEqual(settled,{pending:0,openApproved:0,linkedReturns:1,linkedDues:1,unresolvedChildren:0,requiresReview:false});
});
test('mismatched, unverified, duplicate or draft return/dues cannot clear preflight',()=>{
 for(const rows of [
  [leave(),child('returns',{},'completed',B)],
  [leave(),child('returns',{employee_id:'other'})],
  [leave(),child('returns',{actual_return:'2027-01-01'})],
  [leave(),child(),{...child(),id:'duplicate'}],
  [leave(),child(),child('leave_dues',{},'draft')],
  [leave(),child(),child('leave_dues'),{...child('leave_dues'),id:'duplicate-dues'}],
  [child('returns',{leave_id:'missing'})]
 ])assert.equal(companyCorrectionLeavePreflight(E,rows,TODAY).requiresReview,true);
});
test('preflight read query binds stable employee ID, returns counts only and performs no write',async()=>{
 const rows=[leave(),child(),child('leave_dues',{},'draft')].map(raw);
 const db={prepare:q=>{assert.match(q,/^SELECT/);assert.match(q,/data::jsonb->>'leave_id' IN/);return {bind:(...args)=>{assert.deepEqual(args,[E,E,E]);return {read:async()=>({results:rows})}}}}};
 const result=await readCompanyCorrectionLeavePreflight(db,E,TODAY);
 assert.equal(result.requiresReview,true);assert.equal(result.linkedDues,1);assert.equal(JSON.stringify(result).includes(E),false);assert.equal(JSON.stringify(result).includes(L),false);
 assert.match(candidate,/if\(old&&old\.company!==body\.company\)[\s\S]+readCompanyCorrectionLeavePreflight\(db,old\.id,saudiDate\(\)\)/);
});

test('final write lock revalidates registration company against concurrent transfer',async()=>{
 const check=compiled(candidate," if(['leave','returns','leave_dues'].includes(mod)&&data.employee_id){"," if(changingWorkingCompany)",{},['db','mod','data','body']);
 for(const mod of ['leave','returns','leave_dues']){
  const h=harness([employee(B)]);
  await assert.rejects(check(h.db,mod,{employee_id:E},{company:A}),/تغيرت شركة سجل الموظف أثناء الحفظ/);
  await check(h.db,mod,{employee_id:E},{company:B});
  assert.equal(h.writes.length,0);
 }
});
