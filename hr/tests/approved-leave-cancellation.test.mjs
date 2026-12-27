import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {webcrypto} from 'node:crypto';
import * as modules from '../backend/modules.mjs';
import {leaveAdministrativeActions,canReopenRejectedLeave} from '../lib/request-approval.mjs';
import {payrollAttendanceFromRecords} from '../lib/payroll-month-bridges.mjs';
import {payrollMonthDays,salaryAbsenceDeduction,returnPeriodAttendance} from '../lib/payroll-attendance.mjs';
import {individualFinanceReserved} from '../lib/manager-payroll-handoff.mjs';
import {isReturnEligibleLeave} from '../lib/return-to-work.mjs';
const source=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const section=source.slice(source.indexOf("if(body.action==='delete_leave_request'&&old?.status==='approved')"),source.indexOf("if(body.action==='delete_leave_request'){"));
const executable=stripTypeScriptTypes('async function action(){'+section+'}',{mode:'strip'});
const now='2026-12-22T10:00:00Z',mutation='cancel-test',company='Test';
const deps={...modules,leaveAdministrativeActions,individualFinanceReserved,payrollAttendanceFromRecords,payrollMonthDays,salaryAbsenceDeduction,returnPeriodAttendance,isReturnEligibleLeave,crypto:webcrypto,now,mutation,mod:'leave',json:v=>v,parse:r=>({...r,data:JSON.parse(r.data)}),saudiDate:()=>now.slice(0,10)};
const run=new Function(...Object.keys(deps),'db','old','body','u',executable+';return action()');
function harness({paid=false,paidLedger=false,closed=false,role='admin',action='delete_leave_request',reason='تصحيح',confirmed=true,returned=true,duesStatus=null,allocations=false,conflict=false}={}){
 const l={id:'l',module:'leave',company,status:'approved',revision:2,data:{employee_id:'e',leave_type:'unpaid',leave_payment:'unpaid',start:'2026-12-08',end:'2026-12-10',days:3,unpaid_days:3,approval_tracking:{hr:{at:'before'}},...(returned?{actual_return:'2026-12-11',return_record_id:'r'}:{})}};
 const e={id:'e',module:'employees',company,status:'active',revision:1,data:{employment_status:'active',salary:3100,leave_payment_ledger:paidLedger?[{leave_id:'l',amount:100}]:[],...(returned?{last_return_leave_id:'l',last_return_date:'2026-12-11'}:{})}};
 const r={id:'r',module:'returns',company,status:'completed',revision:1,data:{employee_id:'e',leave_id:'l',actual_return:'2026-12-11'}};
 const d={id:'d',module:'leave_dues',company,status:paid?'paid':duesStatus||'draft',revision:1,data:{leave_id:'l',net:300,paid_at:paid?now:null}};
 const p={id:'p',module:'payroll',company,status:closed?'paid':'draft',batch_status:closed?'paid':'draft',revision:1,data:{employee_id:'e',month:'2026-12',salary:3100,net:2800,absence_days:3,absence_deduction:300,return_absence_days:3,bank_amount:0,cash_amount:2800,return_record_id:'r',...(allocations?{advance_deduction:100}: {})}};
 const records=[l,e,p,...(returned?[r]:[]),...(paid||duesStatus?[d]:[])],writes=[];
 const pack=x=>({...x,data:JSON.stringify(x.data)});
 const select=sql=>{
  if(sql.includes('FROM records p JOIN'))return [p].map(pack);
  if(sql.includes("module IN ('leave','returns','work_suspensions')"))return records.filter(x=>['leave','returns','employees'].includes(x.module)).map(pack);
  if(sql.includes("module IN ('leave_dues','returns')"))return records.filter(x=>['leave_dues','returns'].includes(x.module)).map(pack);
  if(sql.includes("module='employees'"))return [e].map(pack);
  if(sql.includes("module='leave'"))return conflict?[]:[l].map(pack);
  throw Error('unexpected query: '+sql);
 };
 const db={transaction:fn=>fn(),prepare(sql){return {sql,args:[],bind(...args){this.args=args;return this},first:async()=>select(sql)[0]||null,all:async()=>({results:select(sql)})}},batch:async commands=>{for(const cmd of commands){writes.push(cmd);if(cmd.sql.startsWith('UPDATE records SET status=?')){const x=records.find(x=>x.id===cmd.args[4]);x.status=cmd.args[0];x.data=JSON.parse(cmd.args[1]);x.revision++;}}return commands.map(()=>({meta:{changes:1}}));}};
 const u={role,email:'test@example.invalid',is_active:true,companies:'*',projects:'*',permissions:{}};
 return {call:()=>run(...Object.values(deps),db,pack(l),{action,note:reason,confirm_cancel_linked:confirmed},u),records,writes,l,r,e,p,d,u};
}
test('approved leave controls are GM-only; final rejection cannot silently re-enter approval',()=>{
 const h=harness();assert.deepEqual(leaveAdministrativeActions(h.u,h.l),{approveAll:false,reject:false,remove:true});
 for(const role of ['hr','finance','project_manager','projects_director'])assert.deepEqual(leaveAdministrativeActions({...h.u,role},h.l),{approveAll:false,reject:false,remove:false});
 assert.equal(leaveAdministrativeActions(h.u,{...h.l,data:{paid_at:now}}).remove,false);
 assert.equal(canReopenRejectedLeave(h.u,{...h.l,status:'rejected',data:{_approved_cancellation:{at:now}}}),false);
});
test('final deletion with explicit linked-return confirmation releases unpaid attendance, preserves approvals and stores audit',async()=>{
 const h=harness({duesStatus:'draft'});const oldApproval=structuredClone(h.l.data.approval_tracking);const out=await h.call();assert.equal(out.status,'cancelled');assert.equal(h.l.status,'cancelled');assert.equal(h.l.data._deleted,true);assert.deepEqual(h.l.data.approval_tracking,oldApproval);assert.equal(h.r.data._deleted,true);assert.equal(h.r.data.actual_return,'2026-12-11');assert.equal(h.d.status,'cancelled');assert.equal(h.e.data.last_return_leave_id,undefined);assert.equal(h.p.data.net,3100);assert.equal(h.p.data.return_absence_days,0);assert.equal(h.p.data.needs_review,true);assert.equal(out.payroll_recalculated,1);assert.ok(h.writes.some(x=>x.args.includes('approved_leave_deleted')));
});
test('final deletion is soft, with a recorded reason and the original approval trail',async()=>{
 const h=harness({action:'delete_leave_request',returned:false});const out=await h.call();assert.equal(out.deleted,true);assert.equal(h.l.status,'cancelled');assert.equal(h.l.data._deleted,true);assert.equal(h.l.data._delete_reason,'تصحيح');assert.ok(h.writes.some(x=>x.args.includes('approved_leave_deleted')));
});
test('unconfirmed linked records, paid ledger, finance dues, paid payroll, stale row, missing reason and unauthorized actors cause no writes',async()=>{
 for(const opts of [{confirmed:false},{paid:true},{paidLedger:true},{duesStatus:'finance_approved'},{closed:true},{role:'hr'},{role:'finance'},{reason:''},{conflict:true}]){
  const h=harness(opts);await assert.rejects(h.call);assert.equal(h.writes.length,0,JSON.stringify(opts));
 }
});
test('complex deductions stay unchanged and force payroll review',async()=>{
 const h=harness({allocations:true});const out=await h.call();assert.equal(out.payroll_recalculated,0);assert.equal(h.p.data.net,2800);assert.equal(h.p.data.needs_review,true);
});
test('register UI requires a reason and confirms effects of approved cancellation',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');assert.doesNotMatch(ui,/رفض الإجازة المعتمدة/);assert.match(ui,/مراجعة وتعديل الطلب/);assert.match(ui,/حذف الإجازة المعتمدة/);assert.match(ui,/confirm_cancel_linked:approved/);assert.match(ui,/سبب حذف الإجازة المعتمدة/);
});
