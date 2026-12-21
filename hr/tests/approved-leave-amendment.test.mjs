import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {webcrypto} from 'node:crypto';
import * as modules from '../backend/modules.mjs';
import {individualFinanceReserved} from '../lib/manager-payroll-handoff.mjs';
const source=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const section=source.slice(source.indexOf("if(body.action==='amend_approved_leave')"),source.indexOf("if(body.action==='amend_suspension')"));
const executable=stripTypeScriptTypes('async function action(){'+section+'}',{mode:'strip'});
const now='2026-12-21T10:00:00Z',mutation='test-amendment',company='مسكن الكيان';
const deps={...modules,individualFinanceReserved,crypto:webcrypto,now,mutation,mod:'leave',json:v=>v,parse:r=>({...r,data:JSON.parse(r.data)}),usedAnnualLeave:async()=>3,assertUmrahAvailable:async()=>{}};
const run=new Function(...Object.keys(deps),'db','old','body','u',executable+';return action()');
function harness({paid=false,closed=false,role='admin',changes={start:'2026-12-24',end:'2026-12-26'},reason='تصحيح التاريخ',dues=true}={}){
 const data={employee_id:'e',leave_type:'annual',leave_payment:'paid',start:'2026-12-24',end:'2026-12-25',days:2,paid_days:2,unpaid_days:0,balance_deducted:true,ticket:'no',holiday_policy:'include',notes:'قديم',manager_approved_at:'before',hr_approved_at:'before'};
 const e={id:'e',module:'employees',company,data:{name:'موظف',hire_date:'2020-01-01',opening_leave_confirmed:'yes',opening_leave:20,leave_payment_ledger:paid?[{leave_id:'l',amount:200}]:[]}};
 const l={id:'l',module:'leave',company,status:'approved',revision:2,data};
 const d={id:'d',module:'leave_dues',company,status:paid?'paid':'finance',revision:1,data:{leave_id:'l',days:2,salary_basis:3000,travel_amount:0,other_amount:0,deductions:0,net:200,paid_at:paid?'before':null,dues_approval:{director_at:'prior'}}};
 const p={id:'p',module:'payroll',company,status:closed?'paid':'draft',batch_status:closed?'paid':'draft',revision:1,data:{employee_id:'e',month:'2026-12',net:3000}};
 const stored=[e,l,p,...(dues?[d]:[])];const writes=[];
 const pack=r=>r?{...r,data:JSON.stringify(r.data)}:null;
 const select=(sql,args)=>{
  if(sql.includes("FROM records p JOIN"))return [pack(p)];
  if(sql.includes("module='leave_dues'"))return dues?[pack(d)]:[];
  if(sql.includes("module='employees'"))return [pack(e)];
  if(sql.includes("module='returns'"))return [];
  if(sql.includes("module='leave'"))return [pack(l)];
  throw Error('unexpected select: '+sql);
 };
 const db={transaction:async fn=>fn(),prepare(sql){return {sql,args:[],bind(...args){this.args=args;return this},async first(){return select(sql,this.args)[0]||null},async all(){return {results:select(sql,this.args)}}}},async batch(statements){for(const s of statements){writes.push(s);if(s.sql.startsWith('UPDATE records SET data=?')){const r=stored.find(r=>r.id===s.args[3]);if(r){r.data=JSON.parse(s.args[0]);r.revision++;}}else if(s.sql.startsWith("UPDATE records SET status='draft'")){const r=stored.find(r=>r.id===s.args[3]);r.data=JSON.parse(s.args[0]);r.status='draft';r.revision++;}}return statements.map(()=>({meta:{changes:1}}));}};
 const u={role,email:'test@invalid.example',companies:'*',projects:'*',permissions:{'leave:edit':true}};
 const call=()=>run(...Object.values(deps),db,pack(l),{action:'amend_approved_leave',changes,reason},u);
 return {call,writes,l,d,p,e};
}
test('approved leave amendment recalculates an unpaid statement and preserves approved status, audit and payroll money',async()=>{
 const h=harness();const r=await h.call();assert.equal(r.ok,true);assert.equal(h.l.status,'approved');assert.equal(h.l.data.days,3);assert.equal(h.l.data.paid_days,3);assert.equal(h.l.data.manager_approved_at,'before');assert.equal(h.d.status,'draft');assert.equal(h.d.data.net,300);assert.deepEqual(h.d.data.dues_approval,{});assert.equal(h.p.data.net,3000);assert.equal(h.p.data.needs_review,true);assert.ok(h.writes.some(s=>s.args.includes('approved_leave_amended')));
});
test('finance and other non-GM actors cannot alter approved leave',async()=>{for(const role of ['finance','hr','project_manager','projects_director']){const h=harness({role});await assert.rejects(h.call,/403/);assert.equal(h.writes.length,0)}});
test('paid amounts and closed payroll block material amendment, with administrative edits still allowed',async()=>{
 for(const opts of [{paid:true},{closed:true}]){const h=harness(opts);await assert.rejects(h.call,/صرف|رواتب معتمدة/);assert.equal(h.writes.length,0);const m=harness({...opts,changes:{notes:'توثيق إضافي'}});await m.call();assert.equal(m.l.data.notes,'توثيق إضافي');assert.equal(m.d.data.net,200);assert.equal(m.p.data.net,3000)}
});
test('an amendment reason is required',async()=>{const h=harness({reason:''});await assert.rejects(h.call,/سبب التعديل/);assert.equal(h.writes.length,0)});
