import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {webcrypto} from 'node:crypto';
import * as modules from '../backend/modules.mjs';
import * as roster from '../backend/project-manager-roster.mjs';
import * as handoff from '../lib/manager-payroll-handoff.mjs';
import * as scope from '../lib/manager-payroll-scope.mjs';
import * as paidLeave from '../lib/paid-leave.mjs';
import * as monthBridges from '../lib/payroll-month-bridges.mjs';
import * as employeeAssignment from '../lib/employee-manager-scope.mjs';
import {operationalActor} from '../backend/gm-execution.mjs';
import {calculateScheduledAdvances} from '../lib/payroll-advance-schedule.mjs';
import {payrollMonthDays} from '../lib/payroll-attendance.mjs';
import {mayAssignEmployee} from '../backend/manager-project-assignment.mjs';

// Run the complete production handler, including its access gates and catch.
// Only identity and persistence are replaced; role, permission and allocation
// decisions use the same production helpers as the deployed endpoint.
const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
const erpSource=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const executable=stripTypeScriptTypes(source.replace(/^import\b[^;\n]*;\r?\n/gm,'').replace(/^export /gm,''),{mode:'strip'});
const dependencies={...modules,...roster,...handoff,...scope,...paidLeave,...monthBridges,operationalActor,calculateScheduledAdvances,crypto:webcrypto};
const handlerFactory=new Function(...Object.keys(dependencies),'env','identity',executable+'\nreturn POST;');
const clone=value=>structuredClone(value);
const company='مسكن الكيان',otherCompany='بيت الكيان',month='2026-12';
const reviewedKeys=['manager_payroll_review_at','manager_payroll_review_by','manager_payroll_review_revision'];
const sentKeys=['manager_projects_sent_at','manager_projects_sent_by','manager_projects_sent_revision'];
const handoffKeys=new Set([...reviewedKeys,...sentKeys]);
const withoutHandoff=data=>Object.fromEntries(Object.entries(data).filter(([key])=>!handoffKeys.has(key)));
const permissions={
 'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,
 'monthly_submit:approve':true,'cost_changes:edit':false,'payroll:edit':false,
 'payroll:approve':false,'payroll_batches:approve':false,'payroll:pay':false,'payroll_batches:pay':false
};
const baseActor={email:'manager@example.invalid',role:'project_manager',is_active:true,employee_id:'manager-employee',companies:JSON.stringify([company]),projects:JSON.stringify(['project']),permissions};
const actors=[
 ['project manager',baseActor],
 ['assigned projects director',{...baseActor,role:'projects_director'}],
 ['assigned-only HR',{...baseActor,role:'hr',email:'magdiosman0@gmail.com',permissions:{...permissions,assigned_payroll_only:true,'salary_data:view':false}}],
 ['linked finance manager',{...baseActor,role:'finance',email:'altoom1900@gmail.com'}]
];

function fixture(actor=baseActor){
 const financials={salary:4820.5,basic:3500,housing:1000,transport:320.5,bonus:100.25,extra_allowance:50,overtime:75.75,absence_deduction:20.5,advance_deduction:300,deductions:26,net:4700,cash_amount:1200,bank_amount:3500,cost_allocations:[{project_id:'cost-project',amount:4700}],split_confirmed:true,notes:'قيمة محفوظة'};
 return [
  {id:'batch',module:'payroll_batches',company,status:'draft',revision:7,data:{month,employee_count:2}},
  {id:'project',module:'projects',company,status:'draft',revision:3,data:{name:'مشروع المدير',manager_email:actor.email}},
  {id:'other-project',module:'projects',company,status:'draft',revision:4,data:{name:'مشروع مدير آخر',manager_email:'other@example.invalid'}},
  {id:'worker',module:'employees',company,status:'draft',revision:5,data:{name:'الموظف المخصص',employment_status:'active',project_id:'project'}},
  {id:'other-worker',module:'employees',company,status:'draft',revision:6,data:{name:'موظف آخر',employment_status:'active',project_id:'other-project'}},
  {id:'salary',module:'payroll',company,status:'draft',revision:11,data:{employee_id:'worker',batch_id:'batch',month,project_id:'project',...financials}},
  {id:'other-salary',module:'payroll',company,status:'draft',revision:13,data:{employee_id:'other-worker',batch_id:'batch',month,project_id:'other-project',...financials}}
 ];
}

// This small D1-shaped adapter evaluates the handoff's compare-and-swap and
// audit guards. Unknown write shapes fail the test rather than being accepted.
function database(records,{conflict='',auditFailure=false}={}){
 let stored=clone(records);
 const audit=[],writes=[],queries=[];
 const packed=row=>row?{...clone(row),data:JSON.stringify(row.data)}:null;
 const select=(sql,args)=>{
  queries.push({sql,args});
  let selected=stored;
  const list=sql.match(/module IN \(([^)]+)\)/);
  const single=sql.match(/module='([^']+)'/);
  if(list){const names=[...list[1].matchAll(/'([^']+)'/g)].map(match=>match[1]);selected=selected.filter(row=>names.includes(row.module));}
  else if(single)selected=selected.filter(row=>row.module===single[1]);
  else if(!sql.startsWith('SELECT * FROM records ORDER BY updated_at DESC'))throw Error('Unexpected read query: '+sql);
  let bound=0;
  for(const match of sql.matchAll(/\b(id|company)=\?/g)){
   const [key,value]=[match[1],args[bound++]];
   selected=selected.filter(row=>row[key]===value);
  }
  return selected.map(packed);
 };
 const db={
  audit,writes,queries,rollbacks:0,
  records:()=>clone(stored),
  record:id=>clone(stored.find(row=>row.id===id)),
  replace:row=>{stored=stored.map(item=>item.id===row.id?clone(row):item);},
  transaction:async fn=>{
   const before=clone(stored),auditCount=audit.length,writeCount=writes.length;
   try{return await fn();}catch(error){stored=before;audit.length=auditCount;writes.length=writeCount;db.rollbacks++;throw error;}
  },
  prepare(sql){return {sql,args:[],bind(...args){this.args=args;return this;},async first(){return select(sql,this.args)[0]||null;},async all(){return {results:select(sql,this.args)};}};},
  async batch(statements){
   const results=[];
   for(const statement of statements){
    const {sql,args}=statement;
    if(sql.startsWith('UPDATE records SET data=?,revision=revision+1')){
     assert.match(sql,/WHERE id=\? AND module='payroll' AND revision=\?/);
     assert.match(sql,/id=\? AND module='payroll_batches' AND revision=\? AND status IN \('draft','manager_review'\)/);
     const [data,updated_at,mutation,id,revision,batchId,batchRevision]=args;
     const row=stored.find(item=>item.id===id&&item.module==='payroll');
     const batch=stored.find(item=>item.id===batchId&&item.module==='payroll_batches');
     const liveRevision=(row?.revision??-1)+(conflict==='row revision'?1:0);
     const liveBatchRevision=(batch?.revision??-1)+(conflict==='batch revision'?1:0);
     const liveBatchStatus=conflict==='batch status'?'projects_review':batch?.status;
     const allowed=!!row&&liveRevision===revision&&!!batch&&liveBatchRevision===batchRevision&&['draft','manager_review'].includes(liveBatchStatus);
     if(allowed){row.data=JSON.parse(data);row.revision++;row.updated_at=updated_at;row.mutation=mutation;writes.push({sql,args:clone(args)});}
     results.push({meta:{changes:allowed?1:0}});
    }else if(sql.startsWith('INSERT INTO audit(')){
     assert.match(sql,/WHERE EXISTS\(SELECT 1 FROM records WHERE id=\? AND mutation=\?\)/);
     const [id,actor,record_id,action,at,details,rowId,mutation]=args;
     const allowed=!auditFailure&&stored.some(row=>row.id===rowId&&row.mutation===mutation);
     if(allowed)audit.push({id,actor,record_id,action,at,details:JSON.parse(details)});
     results.push({meta:{changes:allowed?1:0}});
    }else throw Error('Unexpected mutation: '+sql);
   }
   return results;
  }
 };
 return db;
}
function harness(actor=baseActor,records=fixture(actor),options={}){
 const member=clone(actor),db=database(records,options);
 const POST=handlerFactory(...Object.values(dependencies),{DB:db},async()=>member);
 const request=async(action='manager_review_employee',body={})=>{
  const response=await POST({json:async()=>({action,batch_id:'batch',row_id:'salary',revision:db.record('salary').revision,confirm:true,...body})});
  return {status:response.status,body:await response.json()};
 };
 return {actor:member,db,request};
}
const expectDenied=async(h,action,body,status)=>{
 const before=h.db.records(),auditBefore=clone(h.db.audit),writesBefore=h.db.writes.length;
 const result=await h.request(action,body);
 if(status)assert.equal(result.status,status,JSON.stringify(result));else assert.ok(result.status>=400,JSON.stringify(result));
 assert.ok(result.body.error,JSON.stringify(result));
 assert.doesNotMatch(result.body.error,/Unexpected|is not defined/);
 assert.deepEqual(h.db.records(),before);
 assert.deepEqual(h.db.audit,auditBefore);
 assert.equal(h.db.writes.length,writesBefore);
 return result;
};

for(const [label,actor] of actors){
 test('real POST: '+label+' reviews then sends only the assigned current salary without finance rights',async()=>{
  const h=harness(actor),before=h.db.records(),memberBefore=clone(h.actor);
  assert.equal(modules.permission(h.actor,'cost_changes','edit'),false);
  assert.equal(modules.permission(h.actor,'payroll','approve'),false);
  const reviewed=await h.request('manager_review_employee',{data:{salary:999999,net:1,bank_amount:1,cash_amount:0},employee_id:'other-worker'});
  assert.deepEqual(reviewed,{status:200,body:{ok:true,status:'reviewed'}});
  assert.equal(h.db.record('salary').revision,12);
  assert.equal(h.db.record('salary').data.manager_payroll_review_by,actor.email.toLowerCase());
  assert.equal(h.db.record('salary').data.manager_payroll_review_revision,12);
  assert.deepEqual(withoutHandoff(h.db.record('salary').data),before.find(row=>row.id==='salary').data);
  const submitted=await h.request('manager_submit_employee');
  assert.deepEqual(submitted,{status:200,body:{ok:true,status:'sent'}});
  const sent=h.db.record('salary');
  assert.equal(sent.revision,13);
  assert.equal(sent.data.manager_projects_sent_revision,13);
  assert.equal(sent.data.manager_projects_sent_by,actor.email.toLowerCase());
  assert.deepEqual(withoutHandoff(sent.data),before.find(row=>row.id==='salary').data);
  assert.deepEqual(h.db.records().filter(row=>row.id!=='salary'),before.filter(row=>row.id!=='salary'));
  assert.deepEqual(h.actor,memberBefore);
  assert.deepEqual(h.db.audit.map(entry=>entry.action),['manager_review_employee','manager_submit_employee']);
  assert.deepEqual(h.db.audit.map(entry=>entry.details),[{batch_id:'batch',month,reviewed_revision:11},{batch_id:'batch',month,reviewed_revision:12}]);
  await expectDenied(h,'manager_review_employee',{},400);
  await expectDenied(h,'manager_submit_employee',{},400);
  for(const action of ['update','projects_approve','finance_pay','pay_employee_finance'])await expectDenied(h,action,{},403);
 });
}

test('real POST: send requires this actor to review this exact salary revision',async()=>{
 const h=harness();
 await expectDenied(h,'manager_submit_employee',{},400);
 assert.equal((await h.request()).status,200);
 await expectDenied(h,'manager_review_employee',{},400);
 await expectDenied(h,'manager_submit_employee',{revision:11},409);
 const changed=h.db.record('salary');changed.revision++;h.db.replace(changed);
 await expectDenied(h,'manager_submit_employee',{},400);
 assert.equal((await h.request()).status,200);
 const reviewed=h.db.record('salary');reviewed.data.manager_payroll_review_by='previous-manager@example.invalid';h.db.replace(reviewed);
 await expectDenied(h,'manager_submit_employee',{},400);
});

test('real POST: malformed request, foreign employee, batch, month and company fail before mutation',async()=>{
 const requestCases=[['confirmation false',{confirm:false},403],['confirmation string',{confirm:'true'},403],['foreign row',{row_id:'other-salary'},403],['missing row',{row_id:'missing'},403],['object row',{row_id:{id:'salary'}},403],['stale revision',{revision:10},409],['invalid revision',{revision:'NaN'},409],['fractional revision',{revision:11.5},409]];
 for(const [label,body,status] of requestCases){const result=await expectDenied(harness(),'manager_review_employee',body,status);assert.ok(result.body.error,label);}
 const rowCases=[['employee_id','other-worker'],['employee_id','missing'],['employee_id',{id:'worker'}],['batch_id','other-batch'],['month','2026-11']];
 for(const [field,value] of rowCases){const records=fixture();records.find(row=>row.id==='salary').data[field]=value;await expectDenied(harness(baseActor,records),'manager_review_employee',{},403);}
 const records=fixture();records.find(row=>row.id==='salary').company=otherCompany;
 await expectDenied(harness(baseActor,records),'manager_review_employee',{},403);
});

test('real POST: allocation follows the current master and delegation, never salary or cost snapshots',async()=>{
 for(const edit of [
  records=>{records.find(row=>row.id==='worker').data.project_id='other-project';},
  records=>{records.find(row=>row.id==='worker').data.delegated_manager_email='other@example.invalid';},
  records=>{records.find(row=>row.id==='worker').data._direct_manager_manual=true;records.find(row=>row.id==='worker').data.manager='اسم غير محلول';},
  records=>{records.find(row=>row.id==='worker').data._deleted=true;},
  records=>{records.find(row=>row.id==='worker').data._archived=true;},
  records=>{records.splice(records.findIndex(row=>row.id==='worker'),1);},
  records=>{records.find(row=>row.id==='project').data._archived=true;}
 ]){
  const records=fixture();edit(records);
  records.find(row=>row.id==='salary').data.manager_email=baseActor.email;
  records.find(row=>row.id==='salary').data.cost_allocations=[{project_id:'project',amount:4700}];
  await expectDenied(harness(baseActor,records),'manager_review_employee',{},403);
 }
 const delegatedActor={...baseActor,projects:'[]'},records=fixture(delegatedActor);
 records.find(row=>row.id==='worker').data.delegated_manager_email=delegatedActor.email;
 records.find(row=>row.id==='project').data.manager_email='other@example.invalid';
 assert.equal((await harness(delegatedActor,records).request()).status,200);
});

test('real POST: company and project scopes fail closed for foreign or malformed scopes',async()=>{
 for(const companies of [JSON.stringify([otherCompany]),'[]','not-json',null,'',JSON.stringify([company,1])])await expectDenied(harness({...baseActor,companies}),'manager_review_employee',{},403);
 for(const projects of ['[]','not-json',JSON.stringify(['other-project']),JSON.stringify(['project',1])])await expectDenied(harness({...baseActor,projects}),'manager_review_employee',{},403);
});

test('real POST: role, account and explicit negative permissions cannot be replaced by an assignment',async()=>{
 for(const change of [
  {role:'employee'},{role:'administrative_assistant'},{role:'admin'},
  {role:'hr',email:'ordinary-hr@example.invalid'},
  {role:'finance',email:'ordinary-finance@example.invalid'},
  {role:'finance',email:'altoom1900@gmail.com',employee_id:null},
  {role:'projects_director',employee_id:null},{is_active:false},{email:''}
 ])await expectDenied(harness({...baseActor,...change}),'manager_review_employee',{},403);
 for(const key of ['salary_data:view','payroll:view','payroll_batches:view','monthly_submit:approve','monthly_submit:view'])await expectDenied(harness({...baseActor,permissions:{...permissions,[key]:false}}),'manager_review_employee',{},403);
 const hr=actors.find(([label])=>label==='assigned-only HR')[1];
 await expectDenied(harness(hr),'manager_review_employee',{row_id:'other-salary'},403);
 await expectDenied(harness({...hr,permissions:{...hr.permissions,'payroll:view':false}}),'manager_review_employee',{},403);
});

test('real POST: closed, excluded, deleted, archived, paid or finance-sent salaries cannot be acknowledged',async()=>{
 const edits=[
  ...['projects_review','finance_review','finance_approved','paid'].map(status=>records=>{records.find(row=>row.id==='batch').status=status;}),
  ...['_deleted','_archived','paid_at'].map(key=>records=>{records.find(row=>row.id==='batch').data[key]=true;}),
  ...['excluded','_deleted','_archived','paid_at','individual_finance_sent_at','manager_projects_sent_at'].map(key=>records=>{records.find(row=>row.id==='salary').data[key]=true;})
 ];
 for(const edit of edits){const records=fixture();edit(records);await expectDenied(harness(baseActor,records),'manager_review_employee',{});}
});

test('real POST: inactive employees, pending inputs and inconsistent salary splits require correction first',async()=>{
 for(const patch of [{monthly_inputs_pending:true},{net:-1},{net:'invalid'},{cash_amount:1200.01},{bank_amount:'invalid'}]){
  const records=fixture();Object.assign(records.find(row=>row.id==='salary').data,patch);
  await expectDenied(harness(baseActor,records),'manager_review_employee',{},409);
 }
 const records=fixture();records.find(row=>row.id==='worker').data.employment_status='inactive';
 await expectDenied(harness(baseActor,records),'manager_review_employee',{},409);
});

test('real POST: compare-and-swap conflict or missing audit rolls back the whole handoff',async()=>{
 for(const options of [{conflict:'row revision'},{conflict:'batch revision'},{conflict:'batch status'},{auditFailure:true}]){
  const h=harness(baseActor,fixture(),options);
  await expectDenied(h,'manager_review_employee',{},400);
  assert.equal(h.db.rollbacks,1);
  assert.equal(h.db.audit.length,0);
 }
});

test('real POST: a sent manager salary remains locked even when the same director can normally edit costs',async()=>{
 const actor={...baseActor,role:'projects_director',permissions:{...permissions,'cost_changes:edit':true,'payroll:edit':true}};
 for(const sentBy of [actor.email,'previous-manager@example.invalid']){
  const records=fixture(actor);Object.assign(records.find(row=>row.id==='salary').data,{manager_projects_sent_at:'2026-12-20T00:00:00Z',manager_projects_sent_by:sentBy,manager_projects_sent_revision:11});
  for(const action of ['update','exclude','restore']){
   const h=harness(actor,records);
   const denied=await expectDenied(h,action,{data:{bonus:999},reason:'اختبار منع التعديل'},403);
   assert.match(denied.body.error,/تم إرسال راتب الموظف/);
  }
 }
});

const between=(text,start,end)=>{
 const a=text.indexOf(start),b=text.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'Production test boundary missing: '+start);
 return text.slice(a,b);
};
const monthlySource=between(erpSource,"if(body.action==='monthly_inputs_list'||body.action==='monthly_inputs_save'){","if(!permission(u,'project_changes','edit')&&");
const registerSource=between(erpSource,"const all=(await db.prepare('SELECT * FROM records ORDER BY updated_at DESC LIMIT 10000')",'const rawById=new Map(all.map(');
const compileBranch=(source,context)=>new Function(...Object.keys(context),stripTypeScriptTypes('async function run(){\n'+source+'\n}',{mode:'strip'})+'\nreturn run();')(...Object.values(context));
const erpContext=(u,db)=>({...dependencies,...employeeAssignment,u,db,mayAssignEmployee,payrollMonthDays,parse:row=>({...row,data:JSON.parse(row.data)}),json:value=>value,now:'2026-12-20T00:00:00Z',mutation:'test-mutation'});

test('real ERP monthly inputs: every assigned manager role sees and enforces the post-send lock',async()=>{
 for(const [label,original] of actors){
  const actor={...original,permissions:{...original.permissions,'employees:view':true,'monthly_bonus:edit':true}},records=fixture(actor),db=database(records);
  const invoke=body=>compileBranch(monthlySource,{...erpContext(actor,db),body:{month,...body}});
  const before=await invoke({action:'monthly_inputs_list'});
  assert.equal(before.rows.find(row=>row.id==='salary')?.editable,true,label);
  const sent=db.record('salary');Object.assign(sent.data,{manager_projects_sent_at:'2026-12-20T00:00:00Z',manager_projects_sent_by:actor.email,manager_projects_sent_revision:sent.revision});db.replace(sent);
  const after=await invoke({action:'monthly_inputs_list'});
  assert.equal(after.rows.find(row=>row.id==='salary')?.editable,false,label);
  const recordsBefore=db.records();
  await assert.rejects(invoke({action:'monthly_inputs_save',id:'salary',revision:sent.revision,data:{bonus:999}}),/تم إرسال راتب الموظف/);
  assert.deepEqual(db.records(),recordsBefore,label);
  assert.equal(db.writes.length,0,label);assert.equal(db.audit.length,0,label);
 }
});

test('real ERP register mapping: handoff metadata marks only the current manager allocation and retains existing visibility',async()=>{
 for(const [label,original] of actors){
  const actor={...original,permissions:JSON.stringify({...original.permissions,'employees:view':true})},records=fixture(actor);
  records.find(row=>row.id==='other-salary').data.manager_email=actor.email;
  const db=database(records);
  const result=await compileBranch(registerSource+'\nreturn rows;',erpContext(actor,db));
  assert.equal(result.find(row=>row.id==='salary')?.assigned_for_review,true,label);
  const foreign=result.find(row=>row.id==='other-salary');
  if(['project_manager','hr'].includes(actor.role))assert.equal(foreign,undefined,label);
  else assert.equal(foreign?.assigned_for_review,false,label);
  assert.equal(db.writes.length,0,label);assert.equal(db.audit.length,0,label);
  assert.deepEqual(db.records(),records,label);
 }
});
