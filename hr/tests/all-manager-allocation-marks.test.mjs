import test from 'node:test';
import assert from 'node:assert/strict';
import {prioritizeManagerProjects,projectAssignmentSummary,savedManagerAllocation,pendingManagerAllocation,projectTransferCheckboxState} from '../lib/manager-assignment.mjs';
import {readFileSync} from 'node:fs';
test('saved allocation markers cover other managers without changing active manager checkboxes',()=>{
 const company='مسكن الكيان',a='a@example.test',b='b@example.test';
 const p=(id,manager_email)=>({id,module:'projects',company,data:{manager_email}});
 const e=(id,project_id,manager_email)=>({id,module:'employees',company,data:{project_id,manager_email,employment_status:'active'}});
 const p1=p('mine',a),p2=p('other',b),p3=p('unassigned','');
 const staff=[e('staff-a','other',a),e('staff-b','other',b)];
 const rows=[p3,p2,p1,...staff];
 assert.deepEqual(savedManagerAllocation(rows,a).ids,['other','mine']);
 assert.deepEqual(savedManagerAllocation(rows,b).ids,['other']);
 assert.deepEqual(prioritizeManagerProjects([p3,p1,p2],['other','mine'],[],false).map(p=>p.id),['mine','other','unassigned']);
 assert.deepEqual(prioritizeManagerProjects([p3,p1,p2],['other','mine'],[],true).map(p=>p.id),['mine','other']);
 assert.deepEqual(projectAssignmentSummary(p2,staff,rows),{projectManagerEmail:b,projectManagerName:'',staffManagers:[{email:a,name:'',count:1},{email:b,name:'',count:1}]});
 // Ownership of another manager is not an editable checkbox for the opened account.
 assert.equal(savedManagerAllocation([p1,p2],a).ids.includes('other'),false);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/disabled=\{savedProject\|\|!isEligible\(r\)\|\|managerSetupBusy\} checked=\{selectedProject\}/);
 assert.match(ui,/<SavedAllocationMark label=\{'مدير المشروع: '/);
 assert.match(ui,/savedSummary.staffManagers.map\(m=><SavedAllocationMark/);
 assert.match(ui,/savedOnly:true,projectSearch:'',projectCompanyFilter:''/);
});

test('project management stays visibly checked after saving, without queuing another whole-project transfer',()=>{
 const p={id:'p',module:'projects',company:'مسكن الكيان',data:{manager_email:'manager@example.test'}};
 const target='manager@example.test', other='other@example.test';
 assert.deepEqual(projectTransferCheckboxState(p,target),{saved:true,pending:false,checked:true});
 assert.deepEqual(projectTransferCheckboxState(p,target,['p']),{saved:true,pending:false,checked:true});
 assert.deepEqual(projectTransferCheckboxState(p,other),{saved:false,pending:false,checked:false});
 assert.deepEqual(projectTransferCheckboxState(p,other,['p']),{saved:false,pending:true,checked:true});
 assert.equal(projectTransferCheckboxState({...p,data:{manager_email:''}},'').checked,false);
 const restored=savedManagerAllocation([p],target);
 assert.deepEqual(restored.transferProjects,[]);
 assert.deepEqual(pendingManagerAllocation([{project_id:'p',mode:'staff',employees:[]}],restored),[]);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/checked=\{ownership.checked\} disabled=\{ownership.saved/);
 assert.match(ui,/mode:projectTransferCheckboxState\(project,email,managerSetup.transferProjects\|\|\[\]\).pending\?'all':'staff'/);
});

test('canonical job titles merge spelling variants but retain specialty and rank',async()=>{
 const {normalizedJobTitle,jobTitleChoices}=await import('../lib/job-titles.mjs');
 for(const [old,title] of [['مهنديس انشائي','مهندس إنشائي'],['مهندس انشائي','مهندس إنشائي'],['مهندس كهرباي','مهندس كهربائي'],['مهندس كهرباء','مهندس كهربائي'],['مهندس ميكانيكا','مهندس ميكانيكي'],['مشرف كهربائي','مشرف كهرباء'],['مسئوول مشتريات','مسؤول مشتريات'],['حارس ليل','حارس ليلي'],['حارس -بديل','حارس - بديل']])assert.equal(normalizedJobTitle(old),title);
 for(const title of ['مهندس مدني','مهندس معماري','مهندس متدرب','مشرف','مدير مشاريع','مدير مشروع','مندوب مشتريات','مدير مشتريات','س'])assert.equal(normalizedJobTitle(title),title);
 const rows=['مهنديس انشائي','مهندس انشائي','مهندس مدني','مهندس كهرباي','مهندس كهرباء'].map(job=>({module:'employees',data:{job}}));
 const choices=jobTitleChoices(rows);
 assert.equal(choices.filter(x=>x==='مهندس إنشائي').length,1);
 assert.equal(choices.filter(x=>x==='مهندس كهربائي').length,1);
 assert.ok(choices.includes('مهندس مدني'));
 assert.ok(!choices.includes('مهنديس انشائي'));
});

test('professional screen tables preserve the full payroll column set and independent print styling',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/professional-workspace.css',import.meta.url),'utf8');
 const layout=readFileSync(new URL('../app/layout.tsx',import.meta.url),'utf8');
 assert.match(layout,/import '\.\/professional-workspace.css'/);
 const table=ui.slice(ui.indexOf('className="payroll-readable-grid"'),ui.indexOf('<tbody>{payrollManagedReviewRows.map'));
 const cols=[...table.matchAll(/<col className="[^"]+"(?: span=\{(\d+)\})?\/>/g)].reduce((n,m)=>n+Number(m[1]||1),0);
 assert.equal(cols,21);
 assert.equal((table.match(/<th>/g)||[]).length,22);
 assert.match(table,/<th>سلف غير مجدولة<\/th>/);
 assert.match(table,/reviewCheckAll\(payrollManagedReviewRows/);
 assert.ok(table.includes("المتبقي للصرف")&&table.includes("حالة الصرف"));
 assert.match(css,/table-layout:fixed!important/);
 assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/@media screen and \(max-width:760px\)/);
 assert.doesNotMatch(css,/@media print/);
 assert.match(css,/not\(\.record-paper table,\.maskan-standard-paper table,\.cf-certificate table\)/);
});

test('saved assignments are always included in the draft summary and cannot be lost by clearing selections',async()=>{
 const {includeSavedManagerAllocation,pendingManagerAllocation}=await import('../lib/manager-assignment.mjs');
 const saved={ids:['a','b'],employeeSelections:{a:['1','2'],b:['3']},transferProjects:[]};
 const draft={ids:['a','c'],employeeSelections:{a:['1','4'],c:['5']},transferProjects:['c']};
 const current=includeSavedManagerAllocation(draft,saved);
 assert.deepEqual(current.ids,['a','b','c']);
 assert.deepEqual(current.employeeSelections,{a:['1','2','4'],b:['3'],c:['5']});
 assert.deepEqual(current.transferProjects,['c']);
 assert.deepEqual(includeSavedManagerAllocation({ids:[],employeeSelections:{}},saved).employeeSelections,saved.employeeSelections);
 const changes=pendingManagerAllocation(current.ids.map(project_id=>({project_id,mode:'staff',employees:current.employeeSelections[project_id].map(id=>({id}))})),saved);
 assert.deepEqual(changes,[{project_id:'a',mode:'staff',employees:[{id:'4'}]},{project_id:'c',mode:'staff',employees:[{id:'5'}]}]);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/includeSavedManagerAllocation\(managerSetup,savedAllocation\)/);
 assert.match(ui,/استعادة التخصيص المحفوظ/);
 assert.match(ui,/savedStaff.has\(e.id\)\|\|!isEligible/);
});

test('employee register uses compact screen-only horizontal cells without changing permissions or print layouts',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/professional-workspace.css',import.meta.url),'utf8');
 const compact=css.slice(css.indexOf('/* Employee register: size columns'));
 assert.match(ui,/employee-register employee-register-limited employee-register-compact/);
 assert.match(ui,/employee-register employee-register-compact/);
 assert.match(ui,/data-employee-field=\{module==='employees'\?f.key:undefined\}/);
 assert.match(compact,/@media screen/);
 assert.match(compact,/width:max-content!important; min-width:100%!important/);
 assert.match(compact,/white-space:nowrap!important; overflow-wrap:normal!important/);
 assert.match(compact,/\.employee-actions-horizontal \{\s*flex-wrap:nowrap!important/);
 assert.match(compact,/\.employee-direct-manager-editing \{/);
 assert.match(compact,/max-width:1049px/);
 assert.doesNotMatch(compact,/@media print/);
});
