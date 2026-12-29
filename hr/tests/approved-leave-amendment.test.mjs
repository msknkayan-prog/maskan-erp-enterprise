import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {webcrypto} from 'node:crypto';
import {entitlementRounding} from '../lib/financial-entitlement-rounding.mjs';
import {canReviewLeaveAsDirector} from '../lib/request-approval.mjs';
import * as modules from '../backend/modules.mjs';
import {payrollAttendanceFromRecords} from '../lib/payroll-month-bridges.mjs';
import {payrollMonthDays,salaryAbsenceDeduction} from '../lib/payroll-attendance.mjs';
import {individualFinanceReserved} from '../lib/manager-payroll-handoff.mjs';
import {leaveAmendmentBalance,leaveAmendmentEndDate} from '../lib/leave-amendment.mjs';
const source=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const section=source.slice(source.indexOf("if(body.action==='amend_approved_leave'||body.action==='amend_pending_leave')"),source.indexOf("if(body.action==='amend_suspension')"));
const executable=stripTypeScriptTypes('async function action(){'+section+'}',{mode:'strip'});
const now='2026-12-21T10:00:00Z',mutation='test-amendment',company='مسكن الكيان';
const deps={canReviewLeaveAsDirector,entitlementRounding,...modules,leaveAmendmentBalance,individualFinanceReserved,payrollAttendanceFromRecords,payrollMonthDays,salaryAbsenceDeduction,crypto:webcrypto,now,mutation,mod:'leave',json:v=>v,parse:r=>({...r,data:JSON.parse(r.data)}),usedAnnualLeave:async()=>3,assertUmrahAvailable:async()=>{}};
const run=new Function(...Object.keys(deps),'db','old','body','u',executable+';return action()');
function harness({paid=false,closed=false,role='admin',changes={start:'2026-12-24',end:'2026-12-26'},reason='تصحيح التاريخ',dues=true,returned=false,status='approved',duesStatus='finance',active=true,employeePatch={},leavePatch={}}={}){
 const data={employee_id:'e',leave_type:'annual',leave_payment:'paid',start:'2026-12-24',end:'2026-12-25',days:2,paid_days:2,unpaid_days:0,balance_deducted:true,ticket:'no',holiday_policy:'include',notes:'قديم',manager_approved_at:'before',hr_approved_at:'before',...leavePatch};
 const e={id:'e',module:'employees',company,data:{name:'موظف',hire_date:'2020-01-01',opening_leave_confirmed:'yes',opening_leave:20,leave_payment_ledger:paid?[{leave_id:'l',amount:200}]:[],...employeePatch}};
 const l={id:'l',module:'leave',company,status,revision:2,data};
 const d={id:'d',module:'leave_dues',company,status:paid?'paid':duesStatus,revision:1,data:{leave_id:'l',days:2,salary_basis:3000,travel_amount:0,other_amount:0,deductions:0,net:200,paid_at:paid?'before':null,dues_approval:{director_at:'prior'}}};
 const p={id:'p',module:'payroll',company,status:closed?'paid':'draft',batch_status:closed?'paid':'draft',revision:1,data:{employee_id:'e',month:'2026-12',net:3000}};
 const returnedRecord=returned?{module:'returns',id:'return',status:'completed',company,revision:1,data:{employee_id:'e',leave_id:'l',leave_start:'2026-12-24',leave_end:'2026-12-24',actual_return:'2026-12-25',expected_return:'2026-12-25'}}:null;
 if(returned){Object.assign(l.data,{leave_type:'annual',leave_payment:'unpaid',paid_days:0,unpaid_days:1,balance_deducted:false,days:1,end:'2026-12-24',expected_return:'2026-12-25',actual_return:'2026-12-25',return_record_id:'return',last_work_day:'2026-12-25'});Object.assign(p.data,{salary:3100,net:3000,bank_amount:3100,cash_amount:0,absence_days:1,absence_deduction:100,return_absence_days:1,return_unpaid_leave_days:1,return_late_days:0,return_to_work_at:'2026-12-25',return_record_id:'return',return_parts:[]});}
 const stored=[e,l,p,...(dues?[d]:[]),...(returnedRecord?[returnedRecord]:[])];const writes=[];
 const pack=r=>r?{...r,data:JSON.stringify(r.data)}:null;
 const select=(sql,args)=>{
  if(sql.includes("FROM records p JOIN"))return [pack(p)];
  if(sql.includes("module IN ('leave','returns','work_suspensions')"))return [pack(e),pack(l),...(returnedRecord?[pack(returnedRecord)]:[])];
  if(sql.includes("module='leave_dues'"))return dues?[pack(d)]:[];
  if(sql.includes("module='employees'"))return [pack(e)];
  if(sql.includes("module='returns'"))return returnedRecord?[pack(returnedRecord)]:[];
  if(sql.includes("module='leave'"))return [pack(l)];
  throw Error('unexpected select: '+sql);
 };
 const db={transaction:async fn=>fn(),prepare(sql){return {sql,args:[],bind(...args){this.args=args;return this},async first(){return select(sql,this.args)[0]||null},async all(){return {results:select(sql,this.args)}}}},async batch(statements){for(const s of statements){writes.push(s);if(s.sql.startsWith('UPDATE records SET data=?')){const r=stored.find(r=>r.id===s.args[3]);if(r){r.data=JSON.parse(s.args[0]);r.revision++;}}else if(s.sql.startsWith("UPDATE records SET status='draft'")){const r=stored.find(r=>r.id===s.args[3]);r.data=JSON.parse(s.args[0]);r.status='draft';r.revision++;}}return statements.map(()=>({meta:{changes:1}}));}};
 const u={role,is_active:active,email:'test@invalid.example',companies:'*',projects:'*',permissions:{'leave:edit':true}};
 const call=()=>run(...Object.values(deps),db,pack(l),{action:status==='approved'?'amend_approved_leave':'amend_pending_leave',changes,reason},u);
 return {call,writes,l,d,p,e,returnedRecord};
}
test('approved leave amendment recalculates an unpaid statement and preserves approved status, audit and payroll money',async()=>{
 const h=harness();const r=await h.call();assert.equal(r.ok,true);assert.equal(h.l.status,'approved');assert.equal(h.l.data.days,3);assert.equal(h.l.data.paid_days,3);assert.equal(h.l.data.manager_approved_at,'before');assert.equal(h.d.status,'draft');assert.equal(h.d.data.net,300);assert.deepEqual(h.d.data.dues_approval,{});assert.equal(h.p.data.net,3000);assert.equal(h.p.data.needs_review,true);assert.ok(h.writes.some(s=>s.args.includes('approved_leave_amended')));
});
test('finance and other non-GM actors cannot alter approved leave',async()=>{for(const role of ['finance','hr','project_manager','projects_director']){const h=harness({role});await assert.rejects(h.call,/403/);assert.equal(h.writes.length,0)}});
test('paid amounts and closed payroll block material amendment, with administrative edits still allowed',async()=>{
 for(const opts of [{paid:true},{closed:true}]){const h=harness(opts);await assert.rejects(h.call,/صرف|رواتب معتمدة/);assert.equal(h.writes.length,0);const m=harness({...opts,changes:{notes:'توثيق إضافي'}});await m.call();assert.equal(m.l.data.notes,'توثيق إضافي');assert.equal(m.d.data.net,200);assert.equal(m.p.data.net,3000)}
});
test('an amendment reason is required',async()=>{const h=harness({reason:''});await assert.rejects(h.call,/سبب التعديل/);assert.equal(h.writes.length,0)});

test('completed return: GM can correct annual unpaid to paid Umrah on the same dates, reverse the proven deduction, and preserve the return',async()=>{
 const h=harness({returned:true,dues:false,changes:{leave_type:'umrah',leave_payment:'paid'}});
 const before=structuredClone(h.returnedRecord);const result=await h.call();
 assert.equal(result.payroll_recalculated,1);assert.equal(h.l.data.leave_type,'umrah');assert.equal(h.l.data.leave_payment,'paid');assert.equal(h.l.data.unpaid_days,0);assert.equal(h.l.data.balance_deducted,false);assert.equal(h.l.data.actual_return,'2026-12-25');assert.deepEqual(h.returnedRecord,before);assert.equal(h.p.data.absence_days,0);assert.equal(h.p.data.absence_deduction,0);assert.equal(h.p.data.net,3100);assert.equal(h.p.data.bank_amount,3100);assert.equal(h.p.data.cash_amount,0);
});
test('completed return: changing approved dates remains blocked without changing the return or payroll',async()=>{
 const h=harness({returned:true,dues:false,changes:{end:'2026-12-25'}});await assert.rejects(h.call,/مباشرة مسجلة/);assert.equal(h.writes.length,0);
});

test('GM pending leave amendment saves the current approval stage, recalculates only draft dues and does not change payroll',async()=>{
 for(const status of ['draft','project_manager','projects_director','hr','finance','returned']){
  const h=harness({status,duesStatus:'draft',closed:true,changes:{end:'2026-12-26',employee_id:'forged',approval_tracking:'forged'}});
  const oldPayroll=structuredClone(h.p);
  const out=await h.call();
  assert.equal(out.ok,true);assert.equal(h.l.status,status);assert.equal(h.l.data.days,3);assert.equal(h.l.data.employee_id,'e');assert.equal(h.l.data.manager_approved_at,'before');assert.equal(h.l.data.approval_tracking,undefined);
  assert.equal(h.d.data.net,300);assert.equal(h.d.data.awaiting_leave_approval,true);assert.deepEqual(h.p,oldPayroll);
  assert.equal(out.payroll_review,0);assert.ok(h.writes.some(x=>x.args.includes('pending_leave_reviewed_by_director')));
 }
});
test('pending review denied to other roles, inactive admin, closed records, and linked/paid leaves',async()=>{
 for(const opts of [{role:'hr'},{role:'finance'},{role:'project_manager'},{role:'projects_director'},{active:false},{status:'rejected'},{status:'paid'},{returned:true},{paid:true},{duesStatus:'finance'}]){
  const h=harness({status:'projects_director',duesStatus:'draft',...opts});
  await assert.rejects(h.call);assert.equal(h.writes.length,0,JSON.stringify(opts));
 }
});

test('direct day editing calculates the inclusive end date with excluded holidays and respects fixed durations',()=>{
 assert.equal(leaveAmendmentEndDate('2026-12-24',3),'2026-12-26');
 assert.equal(leaveAmendmentEndDate('2026-12-24',3,'2026-12-25,2026-12-27','exclude'),'2026-12-28');
 assert.equal(leaveAmendmentEndDate('2026-12-24',2,'','include','umrah'),'');
 assert.equal(leaveAmendmentEndDate('2026-12-24',0),'');
});
test('approved historical deficit can be reduced without issuing new paid days or changing prior approval',async()=>{
 const employeePatch={leave_balance_mode:'manual',manual_leave_entitlement:0};
 const h=harness({employeePatch,changes:{end:'2026-12-24'},leavePatch:{last_work_day:'2026-12-29'}});
 await h.call();
 assert.equal(h.l.data.days,1);assert.equal(h.l.data.paid_days,1);assert.equal(h.l.status,'approved');
 assert.equal(h.l.data.manager_approved_at,'before');
 assert.equal(h.l.data.leave_balance_snapshot.before,-3);
 assert.equal(h.l.data.leave_balance_snapshot.after,-4);
 assert.equal(h.d.data.net,100);
 const increase=harness({employeePatch,changes:{end:'2026-12-26'}});
 await assert.rejects(increase.call,/الرصيد المتاح/);assert.equal(increase.writes.length,0);
 const pending=harness({employeePatch,status:'projects_director',duesStatus:'draft',changes:{end:'2026-12-24'}});
 await assert.rejects(pending.call,/الرصيد المتاح/);assert.equal(pending.writes.length,0);
});
test('GM can document an approved mixed correction with paid days within the available balance, but cannot overdraw or change paid records',async()=>{
 const employeePatch={leave_balance_mode:'manual',manual_leave_entitlement:4};
 const changes={end:'2026-12-26',leave_payment:'mixed',unpaid_days:'2'};
 const h=harness({employeePatch,changes});await h.call();assert.equal(h.l.data.days,3);assert.equal(h.l.data.paid_days,1);assert.equal(h.l.data.unpaid_days,2);assert.equal(h.d.data.net,100);assert.equal(h.l.data.leave_balance_snapshot.after,0);
 const excess=harness({employeePatch,changes:{...changes,unpaid_days:'1'}});await assert.rejects(excess.call,/الرصيد المتاح/);assert.equal(excess.writes.length,0);
 const paid=harness({paid:true,employeePatch,changes});await assert.rejects(paid.call,/صرف/);assert.equal(paid.writes.length,0);
 const pending=harness({employeePatch,changes,status:'projects_director',duesStatus:'draft'});await assert.rejects(pending.call,/تصنيف/);
});
test('approved amendment editor shows the actual remaining balance, takes days input and confirms a new unpaid split',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/aria-label="عدد أيام الإجازة بعد التعديل" type="number"/);
 assert.match(ui,/onChange=\{e=>applyAmendedLeaveDays\(e.target.value\)\}/);
 assert.match(ui,/المتاح لهذا الطلب بعد استبعاد مدته السابقة/);
 assert.match(ui,/المتبقي بعد التعديل/);
 assert.match(ui,/unpaid\(edit.data\)>unpaid\(original.data\)&&!window.confirm/);
});

test('date-driven leave summary counts September 1 through 21 inclusively and never changes payment classification',async()=>{
 const {leaveDurationBreakdown,leaveDraftDurationFields}=await import('../lib/leave-duration-display.mjs');
 const d={start:'2026-09-01',end:'2026-09-21',days:'44',leave_type:'annual',leave_payment:'paid'};
 const before=structuredClone(d);
 assert.deepEqual(leaveDurationBreakdown(d),{calendar:21,total:21,excluded:0,paid:21,unpaid:0,annualCharged:21,reason:''});
 assert.deepEqual(leaveDraftDurationFields(d),{days:'21',paid_days:21,unpaid_days:'0'});
 assert.deepEqual(d,before);
 assert.equal(leaveDurationBreakdown({...d,leave_payment:'unpaid'}).unpaid,21);
 assert.equal(leaveDurationBreakdown({...d,leave_payment:'mixed',unpaid_days:5}).paid,16);
 assert.equal(leaveDurationBreakdown({...d,leave_payment:''}).paid,null);
 assert.equal(leaveDurationBreakdown({...d,leave_payment:''},{legacyPaid:true}).paid,21);
 const holiday=leaveDurationBreakdown({...d,holiday_dates:'2026-09-06,2026-09-07',holiday_policy:'exclude'});
 assert.equal(holiday.calendar,21);assert.equal(holiday.total,19);assert.equal(holiday.paid,19);assert.equal(holiday.excluded,2);
 assert.equal(leaveDurationBreakdown({...d,leave_type:'sick'}).annualCharged,0);
 assert.equal(leaveDurationBreakdown({...d,leave_type:'sick'}).paid,21);
 assert.equal(leaveDurationBreakdown({...d,leave_type:'unpaid'}).paid,0);
 assert.equal(leaveDurationBreakdown({...d,leave_type:'umrah',end:d.start}).paid,1);
 assert.equal(leaveDurationBreakdown({...d,leave_type:'umrah'}).total,null);
 assert.equal(leaveDurationBreakdown({...d,end:'2026-08-31'}).total,null);
 assert.equal(leaveDurationBreakdown({...d,leave_payment:'mixed',unpaid_days:21}).paid,null);
 assert.equal(leaveDurationBreakdown({...d,holiday_dates:'2026-08-31'}).total,null);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/<LeaveDurationSummary data=\{edit.data\} legacyPaid actualReturn=\{linked.actual\}/);
 assert.match(ui,/f.type==='leave_duration_preview'\?<LeaveDurationSummary/);
 assert.match(ui,/leaveDraftDurationFields\(row.data,\{legacyPaid:true\}\)/);
});

test('late return difference excludes the actual return day, uses this leave only, and protects other approved dates',async()=>{
 const {leaveReturnDelay,linkedLeaveReturn}=await import('../lib/leave-duration-display.mjs');
 const leave={id:'leave1',company:'c',data:{employee_id:'e',start:'2026-09-01',end:'2026-09-21',last_return:'2026-10-23',leave_type:'annual',leave_payment:'paid'}};
 assert.deepEqual(leaveReturnDelay(leave.data,'2026-10-23'),{expected:'2026-09-22',actual:'2026-10-23',delayDays:31,unpaidLateDays:31,coveredDays:0});
 assert.equal(leaveReturnDelay(leave.data,'2026-09-22').unpaidLateDays,0);
 assert.equal(leaveReturnDelay(leave.data,'2026-09-20').unpaidLateDays,0);
 assert.equal(leaveReturnDelay(leave.data,'').unpaidLateDays,null);
 assert.equal(leaveReturnDelay(leave.data,'2026-02-31').unpaidLateDays,null);
 assert.equal(linkedLeaveReturn(leave,[]).actual,'');
 const linked={id:'r',module:'returns',status:'completed',company:'c',data:{leave_id:'leave1',employee_id:'e',actual_return:'2026-10-23'}};
 assert.equal(linkedLeaveReturn(leave,[linked]).actual,'2026-10-23');
 assert.equal(linkedLeaveReturn(leave,[{...linked,data:{...linked.data,leave_id:'leave2'}}]).actual,'');
 const other=[{start:'2026-09-24',end:'2026-09-26'},{start:'2026-09-26',end:'2026-09-27'}];
 const split=leaveReturnDelay(leave.data,'2026-10-23',other);
 assert.equal(split.delayDays,31);assert.equal(split.coveredDays,4);assert.equal(split.unpaidLateDays,27);
 const {returnPeriodAttendance}=await import('../lib/payroll-attendance.mjs');
 const sum=['2026-09','2026-10'].reduce((n,m)=>n+returnPeriodAttendance(leave.data,'2026-10-23',m,[],null,other).late_days,0);
 assert.equal(sum,split.unpaidLateDays);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/المباشرة الفعلية لهذه الإجازة/);assert.match(ui,/openLeaveReturnFromReview/);
 assert.match(ui,/أيام التأخر غير المدفوعة/);
});

test('actual leave account preserves approved annual charge, separates late days by month and verifies payroll evidence',async()=>{
 const {buildActualLeaveAccounts}=await import('../lib/leave-actual-account.mjs');
 const l={id:'l',company:'c',module:'leave',status:'approved',data:{employee_id:'e',start:'2026-09-01',end:'2026-09-21',days:21,paid_days:21,unpaid_days:0,leave_type:'annual',leave_payment:'paid',balance_deducted:true}};
 const r={id:'r',company:'c',module:'returns',status:'completed',data:{employee_id:'e',leave_id:'l',actual_return:'2026-10-23'}};
 const before=structuredClone([l,r]);
 let a=buildActualLeaveAccounts([l,r]).byLeave.get('l');
 assert.equal(a.actual_calendar_days,52);assert.equal(a.annual_balance_days,21);
 assert.equal(a.late_days,31);assert.equal(a.unpaid_days,31);assert.equal(a.pending_days,31);
 assert.deepEqual(a.months.map(m=>[m.month,m.days,m.status]),[['2026-09',9,'pending'],['2026-10',22,'pending']]);
 const p=(month,days,status,amount,extra={})=>({id:month,module:'payroll',status,data:{employee_id:'e',month,salary:3100,absence_deduction:amount,return_parts:[{leave_id:'l',actual_return:r.data.actual_return,late_days:days,unpaid_leave_days:0}],...extra}});
 a=buildActualLeaveAccounts([l,r,p('2026-09',9,'paid',930),p('2026-10',22,'draft',2200)]).byLeave.get('l');
 assert.equal(a.paid_payroll_days,9);assert.equal(a.open_payroll_days,22);assert.equal(a.pending_days,0);
 a=buildActualLeaveAccounts([l,r,p('2026-09',9,'paid',0),p('2026-10',22,'paid',2200,{return_parts:[]})]).byLeave.get('l');
 assert.equal(a.paid_payroll_days,0);assert.equal(a.pending_days,31);
 const p2={...r,id:'r2',data:{...r.data,leave_id:'l2'}};
 const l2={...l,id:'l2',data:{...l.data,start:'2026-09-01',end:'2026-09-21'}};
 const all=buildActualLeaveAccounts([l,r,l2,p2]);
 assert.equal(all.byEmployee.get('e').unpaid_days,31); // overlapping dates cannot debit twice
 assert.deepEqual([l,r],before);
 assert.equal(buildActualLeaveAccounts([l]).byLeave.has('l'),false);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/حساب الإجازات الفعلية والأيام غير المدفوعة/);
 const back=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(back,/insufficient_entitlement_review/);
 assert.match(back,/buildActualLeaveAccounts\(all\)/);
});

test('return registration preserves existing individual finance approvals even when the payroll and batch are draft',()=>{
 const back=source.slice(source.indexOf('const resetReturnReview'),source.indexOf('const centsOf=',source.indexOf('const resetReturnReview')));
 const start=back.indexOf('if(current&&(individualFinanceReserved(parse(current))');
 const end=back.indexOf('){',start);
 assert.ok(start>0&&end>start);
 const predicate=back.slice(start+3,end);
 const blocked=new Function('current','individualFinanceReserved','parse','return Boolean('+predicate+')');
 const parse=r=>({...r,data:JSON.parse(r.data)});
 for(const data of [{individual_finance_sent_at:'sent'},{individual_finance_approved_at:'approved'},{paid_at:'paid'}]){
  const row={status:'draft',data:JSON.stringify(data)};
  assert.equal(blocked(row,individualFinanceReserved,parse),true);
 }
 assert.equal(blocked({status:'finance_approved',data:'{}'},individualFinanceReserved,parse),true);
 assert.equal(blocked({status:'draft',data:'{}'},individualFinanceReserved,parse),false);
 assert.match(back,/payroll_sync_status='finance_approval_preserved'/);
 assert.match(back,/prior\.paid_at\|\|\['approved','finance_approved','paid'\]\.includes\(row\.status\)\|\|individualFinanceReserved\(\{data:prior\}\)\)continue/);
 assert.ok(back.indexOf("status='finance_approval_preserved'")<back.indexOf('const updated={...prior,...resetReturnReview(prior)'));
});
