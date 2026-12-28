import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectSelectionGroups,projectChoiceDetail,groupedProjectOptions,employeeProjectChoices,financeProjectChoices,contractProjectMatches} from '../lib/project-groups.mjs';
import {visible,permittedRead} from '../backend/modules.mjs';
const co='مسكن الكيان',other='رياح الاعمار';
const p=(id,code,patch={},company=co)=>({id,module:'projects',company,code,data:{code,name:'مشروع موحد',manager_email:'manager@example.test',...patch}});
const primary=p('A','1001',{contract_no:'MK-01',department:'السباكة والكهرباء',_approved_project_name_aliases:['المسمى البديل']});
const separate=p('B','1002',{contract_no:'MK-02',department:'القسم الانشائي'});
const allocation=p('C','1003',{_approved_project_name_role:'allocation_alias'});
const outside=p('D','1004',{},other);
const archived=p('E','1005',{_archived:true});
const group=p('F','1006',{name:'مجموعة المشاريع',_approved_project_name_role:'allocation_group'});
const rows=[primary,separate,allocation,outside,archived,group];
test('display grouping has unique titles but retains exact distinct project identifiers',()=>{
 const selected=projectSelectionGroups([...rows,primary]);
 assert.equal(selected.length,2);
 assert.equal(selected.find(g=>g.name==='مشروع موحد').projects.length,4);
 assert.deepEqual(new Set(selected.flatMap(g=>g.projects.map(p=>p.id))),new Set(['A','B','C','D','F']));
 assert.equal(new Set(selected.flatMap(g=>g.projects.map(projectChoiceDetail))).size,5);
 assert.equal(groupedProjectOptions([primary,separate]).length,2,'accounting reporting must stay independent');
});
test('employee choice keeps current id, company authorization and alias lookup',()=>{
 const employee={company:co,data:{project_id:'C',working_company:co,cost_allocations:[{project_id:'C',percent:100}]}};
 const before=JSON.stringify(employee);
 const {available,found}=employeeProjectChoices(rows,employee,'المسمى البديل',{role:'project_manager',email:'manager@example.test'});
 assert.ok(available.some(x=>x.id==='C'));
 assert.ok(!available.some(x=>x.id==='D'||x.id==='E'));
 assert.deepEqual(found.map(p=>p.id),['A']);
 assert.equal(JSON.stringify(employee),before);
});
test('financial dropdown excludes new allocation-only choices but preserves existing link',()=>{
 assert.deepEqual(financeProjectChoices(rows,co).map(p=>p.id),['A','B']);
 assert.deepEqual(financeProjectChoices(rows,co,'C').map(p=>p.id),['A','B','C']);
 assert.equal(projectSelectionGroups(financeProjectChoices(rows,co)).length,1);
});
test('contract mapping checks the approved alias, exact contract number and department',()=>{
 assert.equal(contractProjectMatches(rows,{company:co,proposed_project_name:'المسمى البديل',contract_no:'MK-01'}).at(0).id,'A');
 assert.equal(contractProjectMatches(rows,{company:co,project_name:'مشروع موحد',contract_no:'MK-02',department:'القسم الانشائي'}).at(0).id,'B');
 assert.equal(contractProjectMatches(rows,{company:co,project_name:'مشروع موحد',contract_no:'NOT-A-CONTRACT'}).length,0);
 assert.equal(contractProjectMatches(rows,{company:co,project_name:'مشروع موحد'}).length,2,'ambiguous independent centers must not be auto-merged');
});
test('grouping is performed only after role and company filtering',()=>{
 const manager={role:'project_manager',email:'manager@example.test',companies:JSON.stringify([co]),projects:JSON.stringify(['A','B']),permissions:'{}'};
 const scoped=rows.filter(r=>permittedRead(manager,r.module)&&visible(manager,r,rows));
 const ids=projectSelectionGroups(scoped).flatMap(g=>g.projects.map(p=>p.id));
 assert.deepEqual(new Set(ids),new Set(['A','B']));
});
test('employee and finance component paths render grouped labels without changing the value of project IDs',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const finance=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 assert.match(ui,/projectFilterGroups\.map\(g=><option key=\{g.key\} value=\{g.key\}>\{g.name\}/);
 assert.match(ui,/group\.projects\.some\(p=>employeeHasProject\(r.data,p.id\)\)/);
 assert.match(ui,/function ProjectSelectOptions/);
 assert.match(ui,/project_id:r.id,project_name:r.data.name/);
 assert.match(finance,/function ContractProjectOptions/);
 assert.match(finance,/projectOptions\(editContract.company\|\|current.company,editContract.project_record_id\)/);
 assert.match(finance,/contractProjectMatches\(profiles,row\)/);
});
