import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canonicalCompany,employeeProjectCompanyMatches} from '../lib/employee-project-company.mjs';
// Compile the actual implementation with explicit permission and database doubles.
const load=name=>readFileSync(new URL('../backend/'+name+'.mjs',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
const validatedProjectAllocation=new Function('canonicalCompany',load('project-allocation')+'\nreturn validatedProjectAllocation;')(canonicalCompany);
const saveManagerAssignment=new Function('employeeProjectCompanyMatches','canonicalCompany','permittedRead','visible','validatedProjectAllocation',load('manager-project-assignment')+'\nreturn saveManagerAssignment;')(employeeProjectCompanyMatches,canonicalCompany,(u,m)=>u.read.includes(m),(u,r)=>u.visible.includes(r.id),validatedProjectAllocation);
// Synthetic database adapter: exercises real save/validation functions but not SQL/RLS.
const A='مسكن الكيان',B='رياح الإعمار',C='المعايير العصرية',email='manager@example.invalid';
function setup(work,registered=B,company=B,shared=[]){
 const rows=[{id:'e',module:'employees',company:registered,revision:3,data:{working_company:work,project_id:'p',project_name:'Old',cost_allocations:[]}},{id:'p',module:'projects',company,data:{name:'Project',manager_email:email,_shared_companies:shared}},{id:'q',module:'projects',company:A,data:{name:'Other',manager_email:email}}];
 let writes=[];
 const db={prepare(sql){return {all:async()=>({results:rows.map(r=>({...r,data:JSON.stringify(r.data)}))}),bind(...args){return {first:async()=>{writes.push({sql,args});return {id:'e'};}}}};}};
 const u={role:'project_manager',email,read:['employees','projects'],visible:['e','p','q']};
 const body={id:'e',revision:3,project_id:'p',cost_allocations:[{project_id:'p',percent:100}]};
 return {db,u,body,writes};
}
const save=f=>saveManagerAssignment(f.db,f.u,f.body,'2026-12-21T16:00:00Z','test-mutation');
for(const [label,work,registered,company,shared] of [
 ['ASCII spaces', '   ',B,B,[]],['Unicode whitespace','\u00a0\t\n',B,B,[]],['null',null,B,B,[]],['empty','',B,B,[]],['working company precedence',A,B,A,[]],['shared project', ' ',B,A,[B]],['canonical company alias',' مؤسسة المعايير العصرية لأعمال التكييف ',B,C,[]]
])test(label,async()=>{const f=setup(work,registered,company,shared);await save(f);assert.equal(f.writes.length,1);assert.deepEqual(JSON.parse(f.writes[0].args[0]).cost_allocations,f.body.cost_allocations);assert.equal(JSON.parse(f.writes[0].args.at(-1)).preserve_existing_payroll,true);});
test('foreign company project rejected without write',async()=>{const f=setup(' ',B,A);await assert.rejects(save(f),/المشروع الأساسي/);assert.equal(f.writes.length,0);});
test('foreign company cost project rejected without write',async()=>{const f=setup(B);f.body.cost_allocations=[{project_id:'p',percent:50},{project_id:'q',percent:50}];await assert.rejects(save(f),/شركة العمل/);assert.equal(f.writes.length,0);});
test('out of scope cost project rejected without write',async()=>{const f=setup(B);f.u.visible=['e','p'];f.body.cost_allocations=[{project_id:'q',percent:100}];await assert.rejects(save(f),/خارج نطاقك/);assert.equal(f.writes.length,0);});
test('stale revision rejected without write',async()=>{const f=setup(B);f.body.revision=2;await assert.rejects(save(f),/تغير سجل الموظف/);assert.equal(f.writes.length,0);});
