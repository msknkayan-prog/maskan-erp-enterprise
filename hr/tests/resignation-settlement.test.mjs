import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resignationSettlementSnapshot,reviewedResignationSettlement,validResignationSettlement,pendingInboxOpen} from '../lib/resignation-settlement.mjs';
import {createResignationSettlement,resignationSettlementWorkflow} from '../backend/resignation-settlement.mjs';
import {leaveEntitlement} from '../lib/modules.mjs';
import {employeeRegisterValue} from '../lib/employee-register.mjs';
const company='مسكن الكيان',cutoff='2026-12-24',now='2026-12-24T09:00:00Z',actor='finance@example.invalid';
const employee=(hire='2021-12-25',data={})=>({id:'employee-res',module:'employees',company,status:'inactive',revision:2,code:'TEST-1',data:{name:'Test employee',salary:6000,employment_status:'inactive',hire_date:hire,resignation_final:{id:'res-test',date:cutoff,at:now,by:'hr@example.invalid',previous_status:'active'},...data}});
const leave=(id,start,end,days,extra={})=>({id,module:'leave',status:'approved',data:{employee_id:'employee-res',leave_type:'annual',start,end,days,paid_days:days,balance_deducted:true,...extra}});
test('regular resignation award respects the inclusive two, five, and ten year thresholds',()=>{
 for(const [hire,expected,factor] of [['2024-12-26',0,0],['2024-12-25',2000,1/3],['2021-12-25',5000,1/3],['2016-12-25',45000,1]]){
  const d=resignationSettlementSnapshot(employee(hire),[],cutoff);assert.equal(d.service_amount,expected,hire);assert.equal(d.service_fraction,factor);
 }
 const d=resignationSettlementSnapshot(employee('2020-12-25'),[],cutoff);
 assert.equal(d.service_amount,14000);assert.equal(d.service_fraction,2/3);
});
test('final leave balance includes first-year accrual and only used annual leave before cutoff',()=>{
 const e=employee('2026-07-01');
 const d=resignationSettlementSnapshot(e,[leave('used','2026-08-01','2026-08-03',3),leave('future','2026-12-26','2026-12-30',5),leave('sick','2026-09-01','2026-09-05',5,{leave_type:'sick'})],cutoff);
 assert.ok(d.leave_entitlement>10&&d.leave_entitlement<11);assert.equal(d.leave_entitlement,leaveEntitlement(e.data,'2026-12-25'),'first-year accrual must not be added twice');assert.equal(d.leave_used,3);
 assert.equal(d.leave_amount,Math.round(d.leave_days*6000/30*100)/100);assert.equal(d.wages_amount,0);assert.equal(d.service_amount,0);
 const crossing=resignationSettlementSnapshot(e,[leave('cross','2026-12-23','2026-12-28',6)],cutoff);
 assert.equal(crossing.leave_used,2);assert.ok(crossing.review_flags.some(x=>x.includes('ممتدة')));
});
test('manual or incomplete data is flagged and cannot be approved with blank or invalid money',()=>{
 const missing=resignationSettlementSnapshot(employee('',{salary:0}),[],cutoff);assert.equal(missing.net,null);assert.ok(missing.review_flags.length>0);
 assert.throws(()=>reviewedResignationSettlement(missing,{monthly_salary:'',service_amount:'0',leave_days:'0',reason:'verified'}));
 const draft={...resignationSettlementSnapshot(employee('2021-12-25'),[],cutoff),source:'resignation'};
 const full=reviewedResignationSettlement(draft,{monthly_salary:6000,service_amount:10000,leave_days:3.22,reason:'Verified exceptional full entitlement'});
 assert.equal(full.amount,10644);assert.equal(full.net,10644);assert.ok(validResignationSettlement(full));
 assert.throws(()=>reviewedResignationSettlement(draft,{monthly_salary:6000,service_amount:0,leave_days:0,reason:''}));
 assert.equal(validResignationSettlement({...full,wages_amount:100}),false);
 assert.equal(validResignationSettlement({...full,net:full.net+1}),false);
});
test('general pending register excludes all approved and paid statuses, including deductions and final settlements',()=>{
 for(const module of ['scheduled_deductions','advances','leave_dues','resignations','terminations','payroll_batches','settlements']){
  for(const status of ['approved','finance_approved','paid','completed','rejected','cancelled'])assert.equal(pendingInboxOpen({module,status,data:{}}),false,module+' '+status);
 }
 assert.equal(pendingInboxOpen({module:'terminations',status:'draft',data:{}}),true);
 assert.equal(pendingInboxOpen({module:'settlements',status:'finance',data:{source:'resignation'}}),false);
 assert.equal(pendingInboxOpen({module:'leave',status:'hr',data:{_deleted:true}}),false);
});
const request={id:'res-test',module:'resignations',company,code:'RES-TEST',status:'hr',revision:1,data:{employee_id:'employee-res'}};
const detail={employee_id:'employee-res',resignation_effective_date:cutoff,resignation_payroll_month:'2026-12',resignation_payroll_id:'payroll-final',resignation_payroll_sync_state:'pending_review'};
const fixture=()=>{
 let rows=[employee(),structuredClone(request),{id:'payroll-final',module:'payroll',company,status:'draft',revision:1,data:{employee_id:'employee-res',net:4800,month:'2026-12'}},leave('used','2026-08-01','2026-08-05',5)];
 const audits=[];
 const pack=r=>r?{...r,data:JSON.stringify(r.data)}:null;
 const prepare=sql=>({sql,args:[],bind(...args){return {...this,args}},async all(){
  const [id]=this.args;
  if(sql.includes("module='settlements' AND data::jsonb->>'employee_id'"))return {results:rows.filter(r=>r.module==='settlements'&&r.data.employee_id===id).map(pack)};
  if(sql.includes("module='leave' AND data::jsonb->>'employee_id'"))return {results:rows.filter(r=>r.module==='leave'&&r.data.employee_id===id).map(pack)};
  return {results:rows.filter(r=>r.id===id).map(pack)};
 },async first(){return (await this.all()).results[0]||null}});
 const db={prepare,async batch(statements){
  for(const {sql,args} of statements){
   if(sql.startsWith('INSERT INTO audit')){audits.push(args);continue;}
   if(sql.startsWith('INSERT INTO records')){const [id,module,company,code,data]=args;rows.push({id,module,company,code,status:'finance',revision:1,data:JSON.parse(data)});continue;}
   if(sql.startsWith('UPDATE records SET status=')){const [status,data,,,id,revision]=args,r=rows.find(x=>x.id===id);assert.equal(r.revision,revision);r.status=status;r.data=JSON.parse(data);r.revision++;continue;}
   if(sql.startsWith('UPDATE records SET data=')){const [data,,,id,revision]=args,r=rows.find(x=>x.id===id);assert.equal(r.revision,revision);r.data=JSON.parse(data);r.revision++;continue;}
   throw Error('Unexpected query: '+sql);
  }
  return statements.map(()=>({meta:{changes:1}}));
 },async transaction(fn){const before=structuredClone(rows),n=audits.length;try{return await fn()}catch(e){rows=before;audits.length=n;throw e;}}};
 return {db,audits,rows:()=>rows};
};
test('production workflow creates a linked settlement atomically, reviews, pays once, and never pays salary twice',async()=>{
 const f=fixture(),created=await f.db.transaction(()=>createResignationSettlement(f.db,request,detail,now,'hr@example.invalid','m1'));
 const r=()=>f.rows().find(x=>x.id===created.resignation_settlement_id),emp=()=>f.rows().find(x=>x.id==='employee-res');
 const req=f.rows().find(x=>x.id===request.id);req.status='approved';Object.assign(req.data,created);
 const original=structuredClone(f.rows().find(x=>x.id==='payroll-final'));
 assert.equal(r().status,'finance');assert.equal(r().data.payroll_id,original.id);assert.equal(r().data.wages_amount,0);assert.equal(emp().data.resignation_leave_settled,false);
 assert.equal(employeeRegisterValue(emp(),'current_leave',f.rows()),r().data.leave_days);
 await assert.rejects(()=>resignationSettlementWorkflow(f.db,r(),{decision:'pay',reference:'UNAPPROVED',method:'bank'},actor,now,'m2'));
 await assert.rejects(()=>createResignationSettlement(f.db,request,detail,now,'hr@example.invalid','duplicate'));
 await resignationSettlementWorkflow(f.db,r(),{decision:'approve',review:{monthly_salary:r().data.monthly_salary,service_amount:r().data.service_amount,leave_days:r().data.leave_days,reason:'Verified final dues'}},actor,now,'m3');
 assert.equal(r().status,'finance_approved');
 await resignationSettlementWorkflow(f.db,r(),{decision:'pay',method:'bank',reference:'TEST-REF'},actor,now,'m4');
 assert.equal(r().status,'paid');assert.equal(emp().data.resignation_settlement_ledger.length,1);assert.equal(emp().data.resignation_leave_settled,true);
 assert.equal(employeeRegisterValue(emp(),'current_leave',f.rows()),0);
 await assert.rejects(()=>resignationSettlementWorkflow(f.db,r(),{decision:'pay',method:'bank',reference:'REPEAT'},actor,now,'m5'));
 assert.deepEqual(f.rows().find(x=>x.id==='payroll-final'),original);
});
test('a prior same-period settlement blocks approval and preserves existing records',async()=>{
 const f=fixture();f.rows().push({id:'existing',module:'settlements',company,status:'paid',revision:1,data:{employee_id:'employee-res',date:cutoff,net:1000}});
 const created=await createResignationSettlement(f.db,request,detail,now,'hr@example.invalid','m1');
 const r=()=>f.rows().find(x=>x.id===created.resignation_settlement_id);
 const req=f.rows().find(x=>x.id===request.id);req.status='approved';Object.assign(req.data,created);
 assert.equal(r().data.prior_settlements.length,1);
 await assert.rejects(()=>resignationSettlementWorkflow(f.db,r(),{decision:'approve',review:{monthly_salary:6000,service_amount:5000,leave_days:5,reason:'test'}},actor,now,'m2'));
 assert.equal(r().status,'finance');assert.equal(f.rows().find(x=>x.id==='existing').data.net,1000);
});
test('endpoint wires financial authorization and final approval in one transaction; finance basket has a separate review action',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8'),ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(erp,/await syncResignationPayroll\(old,details,now,u.email,mutation\)[\s\S]*?await createResignationSettlement\(db,old,details,now,u.email,mutation\)/);
 assert.match(erp,/coveredApproval\|\|resignationApproval\?db.transaction\(saveTransition\)/);
 assert.match(erp,/resignation_settlement_workflow[\s\S]*?requestApprovalOwners.finance.email[\s\S]*?permission\(u,'settlements','pay'\)/);
 assert.match(ui,/pendingRequestRows=allPendingRequestRows.filter\(r=>pendingInboxOpen\(r\)/);
 assert.match(ui,/<ResignationSettlements records=\{rows\}/);
});

test('settlement register provides direct review, printable request and financial stage without generic transitions',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),settlementUi=readFileSync(new URL('../app/resignation-settlements.tsx',import.meta.url),'utf8');
 assert.match(ui,/const approvable=!\(module==='settlements'&&row.data\?\.source==='resignation'\)/);
 assert.match(ui,/<SettlementRegisterActions row=\{row\} records=\{rows\}/);
 assert.match(ui,/function resignationSettlementAllowed\(\).*requestApprovalOwners.finance.email.*permission\(user,'settlements','pay'\)/);
 assert.match(settlementUi,/readOnly=\{!canApprove\}/);
 assert.match(settlementUi,/!readOnly&&r.status==='finance'&&<form/);
 assert.match(settlementUi,/الاعتماد النهائي من المالية/);
 assert.match(settlementUi,/printScopedRecord\(window,printRef.current,\{landscape:false,suppressBrowserHeaders:true\}\)/);
 assert.match(settlementUi,/!readOnly&&approved\(r\)&&!paid\(r\)/);
});
test('manager employee register and profile show recorded hire date and clearly flag missing values',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/if\(f.key==='hire_date'\)return row.data\?\.hire_date\|\|'غير مسجل'/);
 assert.match(ui,/edit.data.hire_date\|\|'غير مسجل في سجل الموظف'/);
 assert.match(ui,/restrictedEmployeeEditable\('hire_date'\)/);
 assert.match(ui,/order=\['working_company','code','name','hire_date','entitled_leave','used_leave','current_leave','first_year_leave_policy'\]/);
});

