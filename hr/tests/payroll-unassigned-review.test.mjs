import test from 'node:test';
import assert from 'node:assert/strict';
import {payrollManagerReviewStatus,payrollUnassignedReviewRows} from '../lib/manager-payroll-scope.mjs';
const co='مسكن الكيان',other='رياح الاعمار';
const emp=(id,data={},company=co)=>({id,module:'employees',company,status:'active',data:{name:id,employment_status:'active',...data}});
const project={id:'p',module:'projects',company:co,data:{manager_email:'manager@example.com',manager_name:'مدير',_shared_companies:[other]}};
const directory=[project,{id:'m',module:'project_managers',company:co,data:{name:'مدير',email:'manager@example.com'}}];
const cases=[
 ['none',{},'unassigned'],['direct',{manager_email:'manager@example.com'},'assigned'],['delegate',{delegated_manager_email:'manager@example.com'},'assigned'],['supervisor',{supervisor_account:'manager@example.com'},'assigned'],['project',{project_id:'p'},'assigned'],['directory id',{direct_manager_id:'m'},'assigned'],['directory name',{manager:'مدير'},'assigned'],['manual unresolved',{manager:'غير معروف'},'unresolved'],['explicit exclusion',{project_id:'p',_manager_assignment_excluded:true},'unassigned'],['archived',{_archived:true},'ineligible'],['deleted',{_deleted:true},'ineligible'],['no manager cost allocations only',{cost_allocations:[{project_id:'p',percent:100}]},'unassigned']
];
for(const [name,data,expected] of cases)test(name,()=>assert.equal(payrollManagerReviewStatus(emp(name,data),directory),expected));
test('shared project assignment follows working company',()=>assert.equal(payrollManagerReviewStatus(emp('shared',{project_id:'p',working_company:other}),directory),'assigned'));
test('nonmatching project company cannot imply manager assignment',()=>assert.equal(payrollManagerReviewStatus(emp('other',{project_id:'p'},'سمارت برووف'),directory),'unassigned'));
const withState=(id,state,data={},company=co)=>({...emp(id,data,company),current_manager_review_status:state});
const pay=(id,employee_id,excluded=false,month='2026-12',company=co)=>({id,module:'payroll',company,data:{employee_id,month,excluded}});
test('review displays only current unassigned, deduplicates, hides exclusions and ignores old payroll manager snapshot',()=>{
 const employees=[withState('a','unassigned'),withState('a','unassigned'),withState('b','assigned'),withState('c','unresolved'),withState('d','unassigned'),emp('e'),withState('f','ineligible')];
 const records=[{...pay('1','a'),data:{...pay('1','a').data,manager_email:'old@example.com'}},pay('2','b'),pay('3','d',true),pay('4','c',true,'2026-11')];
 const result=payrollUnassignedReviewRows(employees,records,'2026-12');
 assert.deepEqual(result.map(x=>[x.employee.id,x.generated]),[['a',true],['c',false]]);
});
test('one allocated employee disappears on refresh without altering salary data',()=>{let e=withState('a','unassigned');const records=[pay('1','a')];assert.equal(payrollUnassignedReviewRows([e],records,'2026-12').length,1);e={...e,current_manager_review_status:'assigned'};assert.equal(payrollUnassignedReviewRows([e],records,'2026-12').length,0);assert.equal(records[0].data.excluded,false)});
test('company scope is based on work company and exact id, not name',()=>{const e=withState('a','unassigned',{working_company:other});assert.equal(payrollUnassignedReviewRows([e],[pay('1','a',true)],'2026-12')[0].company,other)});
test('inaccessible director stub never appears',()=>assert.equal(payrollUnassignedReviewRows([{...withState('a','unassigned'),in_manager_register:false}],[],'2026-12').length,0));

test('backend exposes only authorized current allocation status and UI uses projection',async()=>{
 const {readFileSync}=await import('node:fs');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(erp,/canReviewUnassigned&&r\.module==='employees'&&r\.in_manager_register!==false/);
 assert.match(erp,/scopeIncludes\(u\.companies,work,canonicalCompany\)\)r=\{\.\.\.r,current_manager_review_status:payrollManagerReviewStatus\(raw,managerReviewDirectory\)/);
 assert.match(ui,/payrollUnassignedReviewRows\(payrollEmployees,rows,payrollMonth\)/);
});
