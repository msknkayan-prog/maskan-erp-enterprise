import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {webcrypto} from 'node:crypto';
import {managerAccountDisplayName,isAuthorizedProjectManagerAccount,isMagdiGeneralManagerAccount,magdiProjectManagerName,magdiGeneralManagerEmail,preferredManagerForName,preferredProjectManagers} from '../backend/project-manager-roster.mjs';
import {canonicalCompany,employeeProjectCompanyMatches} from '../lib/employee-project-company.mjs';
import {isEmployeeAllocationEligible} from '../lib/employee-manager-scope.mjs';
import {departmentChoices} from '../lib/department-review.mjs';

const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const frontend=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const fullName='امجد فؤاد محمد راجح',alias='م. أمجد الدعاس',company='مسكن الكيان';
const member={email:'amjad@example.com',username:'amjad',employee_id:'manager',role:'project_manager',is_active:true,companies:'*',projects:'*'};
const managerEmployee={id:'manager',module:'employees',company:'رياح الاعمار',data:{name:fullName,employment_status:'active'}};
const directory={id:'directory',module:'project_managers',company,data:{name:alias,email:member.email,phone:'0500000000',department:'إدارة المشاريع'}};
const project={id:'project',module:'projects',company,revision:4,data:{name:'المشروع',manager_email:'',manager_name:''}};
const worker={id:'worker',module:'employees',company,revision:2,status:'draft',data:{name:'عامل المشروع',project_id:project.id,employment_status:'active'}};
const parse=r=>({...r,data:JSON.parse(r.data||'{}')});
const packed=r=>({...r,data:JSON.stringify(r.data||{})});
const between=(source,start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,`Missing production boundary: ${start}`);return source.slice(a,b);};
const compile=(code,context)=>new Function(...Object.keys(context),stripTypeScriptTypes('async function run(){\n'+code+'\n}',{mode:'strip'})+'\nreturn run();').bind(null,...Object.values(context));
const helperSource=between(backend,'async function linkedManagerName(','async function validateLinkedEmployee(');
const helpers=new Function('managerAccountDisplayName','isAuthorizedProjectManagerAccount','isMagdiGeneralManagerAccount','magdiProjectManagerName',stripTypeScriptTypes(helperSource,{mode:'strip'})+';return {linkedManagerName,resolveEmployeeDirectManager};')(managerAccountDisplayName,isAuthorizedProjectManagerAccount,isMagdiGeneralManagerAccount,magdiProjectManagerName);

function database({account=member,employees=[managerEmployee,worker],directories=[directory],projects=[project]}={}){
 const writes=[];
 return {writes,transaction:async fn=>fn(),batch:async commands=>{writes.push(...commands);return commands.map(()=>({meta:{changes:1}}));},prepare(sql){
  const statement={sql,args:[],bind(...args){this.args=args;return this;},async first(){
   if(sql.includes('FROM members WHERE employee_id='))return null;
   if(sql.includes('FROM members'))return account;
   if(sql.includes("module='employees'"))return employees.find(r=>r.id===this.args[0])?packed(employees.find(r=>r.id===this.args[0])):null;
   if(sql.includes("module='projects'"))return projects.find(r=>r.id===this.args[0])?packed(projects.find(r=>r.id===this.args[0])):null;
   throw Error('Unexpected first query: '+sql);
  },async all(){
   if(sql.includes("module='project_managers'"))return {results:directories.filter(r=>!sql.includes('company=?')||r.company===this.args[0]).map(packed)};
   if(sql.includes("module='employees'"))return {results:employees.filter(r=>!sql.includes('company=?')||r.company===this.args[0]).map(packed)};
   if(sql.includes("module='projects'"))return {results:projects.map(packed)};
   if(sql.includes("module IN ('work_suspensions','terminations')"))return {results:[]};
   throw Error('Unexpected all query: '+sql);
  }};return statement;
 }};
}

test('direct-manager resolution uses the linked full name across companies and ignores archived directory aliases',async()=>{
 const db=database({directories:[{...directory,id:'archived',data:{...directory.data,name:'اسم مؤرشف',_archived:true}},directory]});
 const selected=await helpers.resolveEmployeeDirectManager(db,company,member.email,alias,true);
 assert.equal(selected.name,fullName);
 assert.equal(selected.email,member.email);
 assert.equal(selected.directory_id,directory.id);
 assert.equal(selected.phone,directory.data.phone);
});

test('canonical naming does not bypass inactive-account, role, or company scope checks',async()=>{
 for(const account of [{...member,is_active:false},{...member,role:'employee'},{...member,companies:JSON.stringify(['بيت الكيان'])}]){
  await assert.rejects(helpers.resolveEmployeeDirectManager(database({account}),company,account.email,alias,true));
 }
 const admin={...member,email:magdiGeneralManagerEmail,role:'admin',employee_id:'magdi'};
 const magdi={...managerEmployee,id:'magdi',data:{name:'مجدي محجوب إبراهيم عثمان'}};
 assert.equal((await helpers.resolveEmployeeDirectManager(database({account:admin,employees:[magdi],directories:[]}),company,admin.email,magdiProjectManagerName,true)).name,magdi.data.name);
 assert.equal(admin.role,'admin');
});

const directorySave=between(backend,"if(mod==='project_managers'){\n if(!['admin','hr']","if(mod==='projects'&&String(data.manager_email");
test('directory save accepts the linked full name and rejects an old directory alias',async()=>{
 const save=async name=>{const data={...directory.data,name};await compile(directorySave,{db:database(),mod:'project_managers',u:{role:'admin'},body:{company},old:directory,data,departmentChoices,isAuthorizedProjectManagerAccount,isMagdiGeneralManagerAccount,magdiProjectManagerName,...helpers})();return data;};
 assert.equal((await save(fullName)).name,fullName);
 await assert.rejects(save(alias),/يجب اختيار اسم المدير/);
});

const projectSave=between(backend,"if(mod==='projects'&&String(data.manager_email","const transferringEmployee=");
test('new and existing project saves cannot replace a linked employee full name with a stale alias',async()=>{
 for(const old of [null,{...project,data:{...project.data,manager_email:member.email,manager_name:fullName}}]){
  const data={manager_email:member.email,manager_name:alias};
  await compile(projectSave,{db:database(),mod:'projects',old,previous:old?.data,body:{company},data,isAuthorizedProjectManagerAccount,isMagdiGeneralManagerAccount,preferredManagerForName,magdiProjectManagerName,...helpers})();
  assert.equal(data.manager_name,fullName);
  assert.equal(data.manager_email,member.email);
 }
});

const assign=between(backend,"if(body.action==='assign_project_manager'){","if(body.action==='assign_manager_employees'&&body.assignment_mode");
const assignmentContext=(db,body)=>({db,body,u:{role:'admin',email:'admin@example.com'},now:'2026-12-20T00:00:00Z',mutation:'test-mutation',json:v=>v,crypto:webcrypto,parse,isAuthorizedProjectManagerAccount,isMagdiGeneralManagerAccount,preferredManagerForName,magdiProjectManagerName,isEmployeeAllocationEligible,employeeProjectCompanyMatches,pendingManagerUpdates:async()=>[],...helpers});
test('assign_project_manager saves one canonical name to the project and assigned employees',async()=>{
 const db=database();const originalAccount=JSON.stringify(member);
 const result=await compile(assign,assignmentContext(db,{action:'assign_project_manager',project_id:project.id,manager_email:member.email,revision:project.revision}))();
 const projectWrite=db.writes.find(w=>w.sql.startsWith('UPDATE records')&&w.sql.includes("module='projects'"));
 const employeeWrite=db.writes.find(w=>w.sql.startsWith('UPDATE records')&&w.sql.includes("module='employees'"));
 assert.equal(JSON.parse(projectWrite.args[0]).manager_name,fullName);
 assert.equal(JSON.parse(employeeWrite.args[0]).manager,fullName);
 assert.equal(result.manager_name,fullName);
 assert.equal(JSON.stringify(member),originalAccount);
 assert.ok(!db.writes.some(w=>w.sql.includes('UPDATE members')));
});

test('same-manager assignment stays a no-op and invalid email never reaches writes',async()=>{
 const saved={...project,data:{...project.data,manager_email:member.email,manager_name:fullName}};
 const db=database({projects:[saved]});
 const result=await compile(assign,assignmentContext(db,{action:'assign_project_manager',project_id:saved.id,manager_email:member.email,revision:saved.revision}))();
 assert.equal(result.unchanged,true);assert.equal(db.writes.length,0);
 for(const invalid of ['bad address@example.com','manager.example.com','manager@examplecom']){
  await assert.rejects(compile(assign,assignmentContext(db,{action:'assign_project_manager',project_id:saved.id,manager_email:invalid,revision:saved.revision}))());
 }
 assert.equal(db.writes.length,0);
});

const onboarding=between(backend,"if(body.action==='onboard_project_manager'){","if(body.action==='register_project_manager')");
const onboardStart=onboarding.indexOf(" const email=String(body.email||'')");
const onboardStop=onboarding.indexOf(' const allocationDecisions=');
const onboardingIdentity=onboarding.slice(onboardStart,onboardStop)+'\nreturn name;';
test('onboarding uses the employee link that will be saved while preserving re-link rejection',async()=>{
 const context=(db,body)=>({db,body,isMagdiGeneralManagerAccount,isAuthorizedProjectManagerAccount,magdiGeneralManagerEmail,magdiProjectManagerName,...helpers});
 const body={email:member.email,name:alias,phone:'',username:'amjad',project_ids:[project.id]};
 assert.equal(await compile(onboardingIdentity,context(database(),body))(),fullName);
 assert.equal(await compile(onboardingIdentity,context(database({account:{...member,employee_id:null}}),{...body,name:fullName,employee_id:managerEmployee.id}))(),fullName);
 const other={...managerEmployee,id:'other',data:{name:'موظف آخر',employment_status:'active'}};
 await assert.rejects(compile(onboardingIdentity,context(database({employees:[managerEmployee,other]}),{...body,name:other.data.name,employee_id:other.id}))(),/مرتبط بموظف آخر/);
});

test('project/direct-manager UI choices display full names while keeping account keys and scope',()=>{
 const source=between(frontend,'function directManagerChoices(','function costProjectForReviewer(');
 const choices=new Function('preferredProjectManagers','preferredManagerForName','managerAccountDisplayName','isMagdiGeneralManagerAccount','magdiProjectManagerName','magdiGeneralManagerEmail','isAllocationManagerAccount',source+';return directManagerChoices;')(preferredProjectManagers,preferredManagerForName,managerAccountDisplayName,isMagdiGeneralManagerAccount,magdiProjectManagerName,magdiGeneralManagerEmail,isAuthorizedProjectManagerAccount);
 const records=[managerEmployee,directory];
 const selected=choices(records,[member],company).find(r=>r.email===member.email);
 assert.equal(selected.name,fullName);assert.equal(selected.eligible,true);
 for(const bad of [{...member,is_active:false},{...member,companies:JSON.stringify(['بيت الكيان'])}])assert.ok(!choices(records,[bad],company).some(r=>r.email===bad.email&&r.eligible));
 const labelSource=between(frontend,'const projectManagerName=(row,displayFallback=true)=>{','const projectRegisterFields=');
 const label=new Function('rows','members','managerAccountDisplayName',labelSource+';return projectManagerName;')(records,[member],managerAccountDisplayName);
 assert.equal(label({...project,data:{manager_email:member.email,manager_name:alias}}),fullName);
 const enrichedLabel=new Function('rows','members','managerAccountDisplayName',labelSource+';return projectManagerName;')([directory],[],managerAccountDisplayName);
 assert.equal(enrichedLabel({...project,data:{manager_email:member.email,manager_name:fullName}}),fullName);
 assert.equal(enrichedLabel({...project,data:{manager_email:'',manager_name:''}}),'غير معيّن');
 assert.equal(enrichedLabel({...project,data:{manager_email:'',manager_name:''}},false),'');
 assert.equal(enrichedLabel({...project,data:{manager_email:'unknown@example.com',manager_name:''}},false),'');
 assert.ok(frontend.includes('manager:projectManagerName(r,false)'));
 assert.ok(frontend.includes("manager:automatic?(chosenProject?projectManagerName(chosenProject,false):'')"));
});
