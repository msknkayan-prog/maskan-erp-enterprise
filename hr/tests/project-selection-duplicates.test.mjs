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


import {canonicalCustomerName,customerOptions,customerMatchesQuery,sameCustomer,canonicalCustomerRecordSave,canonicalFinancialCustomerSave} from '../lib/customer-names.mjs';
test('customer selections deduplicate the legacy reference list and approved aliases without merging unrelated clients',()=>{
 const input=['شركة مسكن الين العقارية','شركة مسكن ألين العقارية','مسكن سيل العقارية','شركة مسكن سيل العقارية','شركة سنام الربيع العقارية','شركة سنام  للتطوير العقاري','شركة سنام العقارية','شركة ارجان بلوم العقارية','شركة أرجان العقارية المعمارية','شركة بيت الكيان','شركة بيت الكيان للمقاولات','شركة رصافة العقارية','شركة رصافة للتطوير العقاري','شركة ازدان العقارية','شركة إزدان للتطوير العقاري والاستثمار','السيد عبدالله العقيل','عبدالله العقيل','شركة منزل المسكن العقارية','شركة مكين للعقارات'];
 const options=customerOptions(input);
 for(const name of ['شركة مسكن ألين العقارية','شركة سنام للتطوير العقاري','شركة أرجان العقارية المعمارية','شركة بيت الكيان للمقاولات','شركة رصافة للتطوير العقاري','شركة إزدان للتطوير العقاري والاستثمار','السيد عبدالله العقيل']){
   assert.equal(options.filter(x=>sameCustomer(x,name)).length,1);
   assert.ok(options.includes(name));
 }
 for(const name of ['شركة مسكن الين العقارية','مسكن سيل العقارية','شركة سنام الربيع العقارية','شركة ارجان بلوم العقارية','عبدالله العقيل'])assert.ok(!options.includes(name));
 for(const name of ['شركة منزل المسكن العقارية','شركة مكين للعقارات','شركة عوائد العقارية'])assert.ok(options.includes(name));
 assert.ok(!sameCustomer('شركة منزل المسكن العقارية','شركة مسكن ألين العقارية'));
 assert.ok(!sameCustomer('هارون الرشيد','انس الرشيد'));
 assert.ok(!sameCustomer('',''));
 assert.ok(customerMatchesQuery('شركة مسكن ألين العقارية','مسكن سيل'));
 assert.ok(customerMatchesQuery('شركة سنام للتطوير العقاري','سنام الربيع'));
});
test('canonical customer saves preserve project identity, contract amounts and unrelated payloads',()=>{
 const project={action:'save',module:'projects',id:'pj-1',data:{main_customer:'مسكن سيل العقارية',name:'مشروع قائم',code:'MK-123'}};
 assert.deepEqual(canonicalCustomerRecordSave(project),{...project,data:{...project.data,main_customer:'شركة مسكن ألين العقارية'}});
 assert.equal(project.data.main_customer,'مسكن سيل العقارية');
 const claim={action:'create_contract',customer:'شركة سنام الربيع العقارية',base_ex_vat:12345,project_record_id:'pj-1'};
 assert.deepEqual(canonicalFinancialCustomerSave(claim),{...claim,customer:'شركة سنام للتطوير العقاري'});
 const review={action:'save_import_review',draft:{customer:'شركة ارجان بلوم العقارية',base_ex_vat:3000},source_values:{'اسم العميل':'شركة ارجان بلوم العقارية'}};
 assert.deepEqual(canonicalFinancialCustomerSave(review),{...review,draft:{...review.draft,customer:'شركة أرجان العقارية المعمارية'}});
 const unchanged={action:'approve_installment',customer:'شركة سنام الربيع العقارية'};assert.equal(canonicalFinancialCustomerSave(unchanged),unchanged);
 const manual={action:'save',module:'projects',data:{main_customer:'شركة جديدة مستقلة'}};assert.equal(canonicalCustomerRecordSave(manual),manual);
});
test('all project customer menus and writes use one canonical registry without the old static list',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const finance=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const review=readFileSync(new URL('../app/client-contract-import-review.tsx',import.meta.url),'utf8');
 assert.match(ui,/const options=customerOptions\(/);
 assert.match(ui,/const clients=customerOptions\(/);
 assert.match(ui,/const names=customerOptions\(projects.map/);
 assert.match(ui,/customerOptions\(scoped.filter/);
 assert.match(ui,/sameCustomer\(r.data\?\.main_customer,customer\)/);
 assert.match(ui,/body=canonicalCustomerRecordSave\(body\)/);
 assert.doesNotMatch(ui,/const referenceCustomerNames=/);
 assert.match(finance,/JSON.stringify\(canonicalFinancialCustomerSave\(obj\)\)/);
 assert.match(review,/JSON.stringify\(canonicalFinancialCustomerSave\(\{action,review_id/);
});
