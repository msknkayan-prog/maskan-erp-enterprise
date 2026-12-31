import test from 'node:test';import assert from 'node:assert/strict';
import {groupedProjectOptions,summarizeUnifiedCosts,projectWorkScope,unifiedProjectCode,employeeProjectChoices} from '../lib/project-groups.mjs';
import * as front from '../lib/modules.mjs';import * as back from '../backend/modules.mjs';
const names=['structural','finishing','mep'];const company='مسكن الكيان';
const projects=names.map((scope,i)=>({id:'project-'+i,module:'projects',company,data:{name:'درة الملك خالد',code:String(1000+i),work_scope:scope,contract_no:'contract-'+i,_project_group_id:'legacy',_project_group_code:'1000'}}));
test('three contracts with one name retain three independent choices and codes',()=>{assert.equal(groupedProjectOptions(projects).length,3);assert.deepEqual(projects.map(unifiedProjectCode),['1000','1001','1002']);assert.equal(employeeProjectChoices(projects,{company,data:{}},'contract-2').found[0].id,'project-2')});
test('payroll costs never merge by name or prior reporting group',()=>{const items=projects.map((p,i)=>({project_id:p.id,company,employee_ids:['same'],net:i+1,gross:i+2,bank:i+1,remaining:0}));const result=summarizeUnifiedCosts(items,projects);assert.equal(result.length,3);assert.equal(result.reduce((a,r)=>a+r.net,0),6);assert.equal(result.every(r=>r.count===1),true);assert.deepEqual(result.map(r=>r.contract_no),['contract-0','contract-1','contract-2'])});
test('classification uses explicit fields, leaves unknown legacy records unclassified',()=>{assert.equal(projectWorkScope({data:{department:'القسم الانشائي'}}),'structural');assert.equal(projectWorkScope({data:{name:'مشروع'}}),'');assert.equal(projectWorkScope({data:{department:'قسم التشطيبات'}}),'finishing');assert.equal(projectWorkScope({data:{department:'السباكة والكهرباء'}}),'mep')});
for(const [side,m] of [['client',front],['server',back]])test(side+' stores independent scope and contract without changing identity',()=>{const data=m.normalize('projects',{company,data:{name:'مشروع',code:'1002',work_scope:'mep',contract_no:'A-02'}});assert.equal(data.work_scope,'mep');assert.equal(data.contract_no,'A-02');assert.equal(data.code,'1002');assert.throws(()=>m.normalize('projects',{company,data:{name:'مشروع',code:'1002',work_scope:'bad'}}))});

import {projectCostRegister,visibleProjectCostTotals,projectCostExportSheets} from '../lib/project-cost-register.mjs';
import {readFileSync} from 'node:fs';
const month='2026-12',batch=(id='b',status='draft',m=month)=>({id,module:'payroll_batches',company,status,data:{month:m}});
const payroll=(id,patch={},props={})=>({id,module:'payroll',company,status:'draft',payroll_employee_eligible:true,assigned_for_review:true,data:{batch_id:'b',month,employee_id:id,employee_name:id,salary:1200,net:1000.42,bank_amount:1000.42,cash_amount:0,project_id:'project-0',...patch},...props});
test('cost register uses rounded monthly payout, exact gross shares and de-duplicates employee count across projects',()=>{
 const row=payroll('e',{cost_allocations:[{project_id:'project-0',percent:33.33},{project_id:'project-1',percent:66.67}]});
 const result=projectCostRegister([batch(),row,row],month);
 assert.equal(result.availableRows,1);assert.equal(result.byProject.get('project-0').net,333.3);
 assert.equal(result.byProject.get('project-1').net,666.7);
 assert.equal(result.byProject.get('project-0').details[0].percent,33.33);
 assert.deepEqual(visibleProjectCostTotals(projects,result.byProject),{gross:1200,net:1000,loaded:2,employees:1});
});
test('paid snapshot preserves historical project and exact historical amount even when employee inactive',()=>{
 const row=payroll('paid',{batch_id:'prior',month:'2026-11',cost_project_id:'project-1',working_company:'new',cost_company:'old'},{payroll_employee_eligible:false});
 const employee={id:'paid',module:'employees',data:{project_id:'project-2'}};
 const result=projectCostRegister([batch('prior','paid','2026-11'),row,employee],'2026-11');
 assert.equal(result.byProject.get('project-1').net,1000.42);
 assert.equal(result.byProject.get('project-1').details[0].company,'old');
 assert.equal(result.byProject.has('project-2'),false);
});
test('no excluded, held, archived, deleted or unassigned manager rows in open month',()=>{
 const rows=[batch(),payroll('normal'),payroll('excluded',{excluded:true}),payroll('held',{}, {payroll_return_hold:{}}),payroll('inactive',{}, {payroll_employee_eligible:false}),payroll('archived',{_archived:true}),payroll('deleted',{_deleted:true}),payroll('other',{}, {assigned_for_review:false}),payroll('last-month',{month:'2026-11'})];
 const result=projectCostRegister(rows,month,{assignedOnly:true});assert.equal(result.availableRows,1);assert.equal(result.byProject.get('project-0').count,1);
});
test('no batch means no costs, and invalid/absent data never fabricates totals',()=>{
 assert.equal(projectCostRegister([payroll('e')],month).availableRows,0);
 const result=projectCostRegister([batch(),payroll('bad',{salary:null}),payroll('unlinked',{project_id:''}),payroll('fallback',{cost_allocations:[null]})],month);
 assert.equal(result.incomplete,1);assert.equal(result.unallocated,1);
 assert.equal(result.byProject.get('project-0').count,1);assert.equal(result.byProject.get('project-0').details[0].allocationReview,true);
});
test('selected company or search totals include only shown independent centers',()=>{
 const result=projectCostRegister([batch(),payroll('e',{cost_allocations:[{project_id:'project-0',percent:60},{project_id:'project-1',percent:40}]})],month);
 assert.deepEqual(visibleProjectCostTotals([projects[1]],result.byProject),{gross:480,net:400,loaded:1,employees:1});
});
test('project register protects financial summaries and export with all three existing read grants',()=>{
 const source=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const component=source.slice(source.indexOf('function canExportProjectCosts('),source.indexOf('function CustomerProjectRegister('));
 assert.match(component,/permittedRead\(user,'payroll'\)&&permittedRead\(user,'payroll_batches'\)&&permission\(user,'salary_data','view'\)/);
 assert.match(component,/canViewCosts\?projectCostRegister/);
 assert.match(component,/downloadProjectCostExport\(\{rows,members,user,projects:shown,month:costMonth,register:costRegister,company\}\)/);
 assert.match(component,/canViewCosts&&costDetail/);
});

import {multiSheetWorkbookBytes,workbookBytes} from '../lib/sheets.mjs';
import {unzipSync,strFromU8} from 'fflate';
test('finance export includes exactly visible cost centers, reconciles gross and net and preserves employee identifiers',()=>{
 const result=projectCostRegister([batch(),payroll('e',{employee_number:'00042',cost_allocations:[{project_id:'project-0',percent:60},{project_id:'project-1',percent:40}]}),payroll('hidden',{project_id:'project-2'})],month);
 const [summary,details]=projectCostExportSheets([projects[0],projects[1]],result,month,{linkedCount:()=>1});
 assert.equal(summary.rows[1][2],'1000');assert.equal(summary.rows[2][2],'1001');
 assert.deepEqual(summary.rows[3].slice(9),[1,1200,1000]);
 assert.equal(details.rows.length,3);assert.equal(details.rows[1][4],'00042');
 assert.equal(details.rows.slice(1).reduce((n,r)=>n+r[9],0),1000);
 assert.ok(!JSON.stringify([summary,details]).includes('hidden'));
 const files=unzipSync(multiSheetWorkbookBytes([summary,details]));
 const book=strFromU8(files['xl/workbook.xml']);
 assert.match(book,/ملخص مراكز التكلفة/);assert.match(book,/تفاصيل تحميل الموظفين/);
 for(const path of ['xl/worksheets/sheet1.xml','xl/worksheets/sheet2.xml'])assert.match(strFromU8(files[path]),/rightToLeft="1"/);
 assert.match(strFromU8(files['xl/worksheets/sheet1.xml']),/<v>1200<\/v>/);
 assert.match(strFromU8(files['xl/worksheets/sheet2.xml']),/00042/);
 const legacy=unzipSync(workbookBytes([['name'],['example']]));assert.match(strFromU8(legacy['xl/workbook.xml']),/الموظفون/);
});
test('unavailable payroll stays blank rather than fabricating zero totals in the Excel report',()=>{
 const report=projectCostExportSheets([projects[0]],projectCostRegister([],month),month);
 assert.deepEqual(report[0].rows[1].slice(9),['','','']);
 assert.deepEqual(report[0].rows[2].slice(9),['','','']);
 assert.equal(report[1].rows.length,1);
});
test('finance account can export from payroll only with project and salary read access; the company filter remains applied',()=>{
 const source=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const access=source.slice(source.indexOf('function canExportProjectCosts('),source.indexOf('function downloadProjectCostExport('));
 const canExport=new Function('permittedRead','permission',access+';return canExportProjectCosts;')(front.permittedRead,front.permission);
 const actor={role:'finance',is_active:true,permissions:{'payroll:view':true,'payroll_batches:view':true}};
 assert.equal(canExport(actor),true);
 for(const key of ['projects:view','payroll:view','payroll_batches:view','salary_data:view'])assert.equal(canExport({...actor,permissions:{...actor.permissions,[key]:false}}),false);
 assert.match(source,/financeOnlyWorkspace&&canExportProjectCosts\(user\)&&<button[^>]*onClick=\{exportFinanceProjectCosts\}/);
 const direct=source.slice(source.indexOf('function exportFinanceProjectCosts('),source.indexOf('function cycleExport('));
 assert.match(direct,/canonicalCompany\(r.company\)===canonicalCompany\(co\)/);
 assert.match(direct,/month:payrollMonth/);
});

test('customer project linking is shown only in Projects and Costs with existing permissions',()=>{
 const source=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.equal([...source.matchAll(/<CustomerProjectRegister\b/g)].length,1);
 assert.match(source,/\{module==='project_customers'&&allowed\.includes\('projects'\)&&<CustomerProjectRegister\b/);
 assert.match(source,/onClick=\{\(\)=>setModule\('project_customers'\)\}>ربط العملاء بالمشاريع<\/button>/);
 assert.match(source,/\{module==='client_finance'&&clientFinanceAuthorized&&<ClientFinance\b/);
 const component=source.slice(source.indexOf('function CustomerProjectRegister('),source.indexOf('function ApprovalStageCell('));
 assert.match(component,/const canEdit=permittedWrite\(user\|\|\{\},'projects'\)/);
 assert.match(component,/!company\|\|r\.company===company/);
 assert.match(component,/if\(!canEdit\|\|!customer\|\|busy\|\|!pending\.length\)return/);
});

import {projectDetailsDraft,projectDetailsChanges,projectDetailsSavePayload,projectDetailsFields} from '../lib/project-details-edit.mjs';
test('project detail editor edits customer and city independently, with immutable project identity and financial linkage',()=>{
 const p={id:'original-project',module:'projects',status:'draft',company:'مسكن الكيان',revision:13,code:'1012',data:{name:'البندرية',code:'1012',main_customer:'عميل قديم',city:'الرياض',project_status:'قائم',manager_email:'responsible@example.test',director_email:'director@example.test',_shared_companies:['مسكن الكيان','رياح الإعمار'],_contract_reference:'ref',latitude:'24.5'}};
 const before=JSON.stringify(p),draft=projectDetailsDraft(p);
 assert.deepEqual(projectDetailsChanges(p,draft),{});
 const payload=projectDetailsSavePayload(p,{...draft,main_customer:'عميل جديد',city:'الخبر',project_manager_name:'مدير المشروع',code:'9999',manager_email:'other@example.test',director_email:'other@example.test',id:'other',company:'شركة أخرى'});
 assert.equal(payload.id,p.id);assert.equal(payload.company,p.company);assert.equal(payload.revision,p.revision);
 assert.equal(payload.data.code,'1012');assert.equal(payload.data.main_customer,'عميل جديد');assert.equal(payload.data.city,'الخبر');
 assert.equal(payload.data.manager_email,p.data.manager_email);assert.equal(payload.data.director_email,p.data.director_email);
 assert.deepEqual(payload.data._shared_companies,p.data._shared_companies);assert.equal(payload.data._contract_reference,'ref');assert.equal(payload.data.latitude,'24.5');
 assert.equal(JSON.stringify(p),before);
 assert.throws(()=>projectDetailsSavePayload({...p,status:'paid'},draft));
 assert.throws(()=>projectDetailsSavePayload({...p,data:{...p.data,_archived:true}},draft));
 assert.throws(()=>projectDetailsSavePayload(p,{...draft,name:' '}));
});
test('both schema layers persist editable city and customer using existing validation',()=>{
 for(const m of [front,back]){
  const data=m.normalize('projects',{company,data:{name:'مشروع',code:'1012',main_customer:'عميل',city:'الخبر',contract_no:'C-01',work_scope:'mep'}});
  assert.equal(data.city,'الخبر');assert.equal(data.main_customer,'عميل');assert.equal(data.contract_no,'C-01');
  assert.equal(m.modules.projects.fields.some(f=>f.key==='city'),true);
 }
 assert.equal(projectDetailsFields.some(f=>f.key==='code'||f.key==='manager_email'||f.key==='director_email'),false);
});
test('new project selector exposes metadata editor and saves by existing project ID, not a new record',()=>{
 const source=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const component=source.slice(source.indexOf('function UnifiedProjectList('),source.indexOf('function CustomerProjectRegister('));
 assert.match(component,/تعديل بيانات المشروع/);
 assert.match(component,/حفظ جميع بيانات المشروع/);
 assert.match(component,/projectDetailsFields\.map/);
 assert.match(component,/onSaveDetails\(projectDetailsSavePayload\(renameTarget,renameDraft\)\)/);
 assert.match(component,/canEdit&&user\?\.role==='admin'&&permission\(user,'projects','edit'\)/);
 assert.match(component,/p\.data\?\.city/);
 assert.match(source,/onSaveDetails=\{async\(payload\)=>\{await post\(payload\);await refresh\(\)\}\}/);
});
