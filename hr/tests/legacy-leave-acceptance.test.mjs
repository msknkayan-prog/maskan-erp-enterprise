import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {webcrypto} from 'node:crypto';
import * as modules from '../backend/modules.mjs';
import * as uiModules from '../lib/modules.mjs';
import {requestReturnToPrevious,leaveAdministrativeActions,directManagerReturnReview,returnedReviewReady} from '../lib/request-approval.mjs';
import {isFullyPaidLeave} from '../lib/paid-leave.mjs';
const src=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const lines=src.split('\n');
const pre=lines.find(l=>l.startsWith('const mod=body.module;'));
const transition=src.slice(src.indexOf("if(body.action==='transition'){if(mod==='leave_dues')"),src.indexOf("if(mod==='employees'&&['archive_employee','restore_employee']"));
const adminActions=src.slice(src.indexOf("if(body.action==='reject_leave_request')"),src.indexOf("if(body.action==='amend_approved_leave')"));
const deps={...modules,requestReturnToPrevious,leaveAdministrativeActions,directManagerReturnReview,returnedReviewReady,isFullyPaidLeave,crypto:webcrypto,
 now:'2026-12-25T04:00:00Z',mutation:'synthetic-only',json:x=>x,
 parse:r=>({...r,data:JSON.parse(r.data)})};
const run=new Function(...Object.keys(deps),'db','body','u',stripTypeScriptTypes('async function run(){'+pre+'\n'+adminActions+'\n'+transition+'}',{mode:'strip'})+';return run()');
const uiDecl=ui.split('\n').find(l=>l.includes('const requestCanApprove=(row)'));
const uiDeps={...uiModules,directManagerReturnReview,returnedReviewIsReady:returnedReviewReady,canReviewReturned:()=>false,duesAwaitFinance:()=>false,rows:[]};
const renderRule=new Function(...Object.keys(uiDeps),'user','row',uiDecl+';return requestCanApprove(row);');
const [sponsor,work]=['شركة احواض الطاقة','مسكن الكيان'];
const roles={
 gm:{role:'admin',email:modules.requestApprovalOwners.projects_director.email,companies:'*'},
 hr:{role:'hr',email:modules.requestApprovalOwners.hr.email,companies:JSON.stringify([sponsor]),permissions:{'leave:view':true,'leave:edit':true,'leave:approve':true,'leave:delete':true}},
 finance:{role:'finance',email:modules.requestApprovalOwners.finance.email,companies:'*'},
 wrongHr:{role:'hr',email:'synthetic-unassigned@example.invalid',companies:'*',permissions:{'leave:view':true,'leave:edit':true,'leave:approve':true,'leave:delete':true}},
};
roles.noApprove={...roles.hr,permissions:{...roles.hr.permissions,'leave:approve':false,'leave:delete':false}};
roles.outside={...roles.hr,companies:JSON.stringify([work])};
function harness({status='hr',actor='hr',action='transition',decision='approve',extra={},linked=false}={}){
 const u={is_active:true,...roles[actor]};
 const d={employee_id:'synthetic-employee',leave_type:'other',leave_payment:'unpaid',balance_deducted:false,days:2,start:'2026-12-25',end:'2026-12-26',
 approval_tracking:{project_manager:{actor:'previous-direct'},projects_director:{actor:'previous-projects'},hr:{actor:'previous-hr'}},...extra};
 const row={id:'synthetic-leave',module:'leave',company:sponsor,status,revision:3,data:JSON.stringify(d)};
 const emp={id:d.employee_id,module:'employees',company:sponsor,status:'active',data:JSON.stringify({working_company:work,sponsor_company:sponsor})};
 const writes=[];
 const db={prepare(sql){return {bind(...args){return {sql,args,async first(){if(sql.includes('WHERE id=? AND module=?'))return args[1]==='leave'?row:args[1]==='employees'&&args[2]===sponsor?emp:null;throw Error('Unexpected read '+sql)},async all(){throw Error('Unexpected bound all '+sql)}}},async all(){if(sql==='SELECT * FROM records')return {results:[row,emp]};throw Error('Unexpected read '+sql)}}},async batch(commands){if(linked&&commands[0].sql.includes('NOT EXISTS'))return [{meta:{changes:0}},{meta:{changes:0}}];writes.push(...commands);return commands.map(()=>({meta:{changes:1}}))}};
 const r={...row,data:d};
 const visible=modules.visible(u,r,[r,{...emp,data:JSON.parse(emp.data)}]);
 const button=visible&&renderRule(...Object.values(uiDeps),u,r);
 const actions=visible?leaveAdministrativeActions(u,r):{approveAll:false,reject:false,remove:false};
 const call=()=>run(...Object.values(deps),db,{module:'leave',id:row.id,revision:row.revision,action,decision,note:'synthetic reason'},u);
 return {call,writes,button,actions,row};
}
for(const status of ['finance','hr']){
 for(const actor of ['gm','hr']){
  test(status+' '+actor+' approve: button, persisted target and audit agree for sponsor/work mismatch',async()=>{
   const h=harness({status,actor});assert.equal(h.button,true);assert.equal((await h.call()).ok,true);assert.equal(h.writes[0].args[0],'approved');
   const a=JSON.parse(h.writes.at(-1).args[5]);assert.equal(a.from,status);assert.equal(a.to,'approved');
   const saved=JSON.parse(h.writes[0].args[1]);if(status==='finance')assert.equal(saved.legacy_finance_stage_migrated_by,roles[actor].email);else assert.equal(saved.approval_tracking.hr.actor,roles[actor].email);
  });
 }
 for(const actor of ['finance','wrongHr','noApprove','outside']){
  test(status+' '+actor+' cannot approve and cannot see approval button',async()=>{
   const h=harness({status,actor});assert.equal(h.button,false);await assert.rejects(h.call);assert.equal(h.writes.length,0);
  });
 }
 for(const actor of ['gm','hr']){
  test(status+' '+actor+' pending rejection returns to last approver with audit and clears later approvals',async()=>{
   const h=harness({status,actor,action:'reject_leave_request'});assert.equal(h.actions.reject,true);assert.equal((await h.call()).ok,true);
   const target=status==='finance'?'hr':'projects_director';assert.equal(h.writes[0].args[0],target);const d=JSON.parse(h.writes[0].args[1]);
   assert.equal(d.return_review.previous_approver.actor,status==='finance'?'previous-hr':'previous-projects');
   const a=JSON.parse(h.writes[1].args[5]);assert.equal(a.to,target);assert.equal(a.administrative_rejection,true);
  });
  test(status+' '+actor+' pending deletion is logical deletion with audit',async()=>{
   const h=harness({status,actor,action:'delete_leave_request'});assert.equal(h.actions.remove,true);assert.equal((await h.call()).deleted,true);assert.equal(JSON.parse(h.writes[0].args[0])._deleted,true);assert.equal(h.writes[1].args[3],'leave_request_deleted');
  });
 }
}
for(const action of ['reject_leave_request','delete_leave_request']){
 for(const actor of ['gm','hr']){
  test(actor+' cannot '+action+' on linked/past payout or return records',async()=>{
   for(const extra of [{paid_at:'prior'},{payment_reference:'prior'},{actual_return:'prior'},{return_record_id:'prior'}]){
    const h=harness({actor,action,extra});await assert.rejects(h.call);assert.equal(h.writes.length,0);
   }
   const h=harness({actor,action,linked:true});await assert.rejects(h.call);assert.equal(h.writes.length,0);
  });
 }
 for(const actor of ['finance','noApprove','outside']){
  test(actor+' cannot '+action+' pending',async()=>{const h=harness({actor,action});await assert.rejects(h.call);assert.equal(h.writes.length,0);});
 }
}
