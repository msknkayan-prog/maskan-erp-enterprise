import test from 'node:test';
import assert from 'node:assert/strict';
import {organizationDirectory,organizationGroups,matchingManager,approvedPayrollNotice} from '../lib/manager-organization.mjs';
const company='مسكن الكيان',p={id:'p',module:'projects',company,data:{name:'مشروع',manager_email:'a@example.com',manager_name:'أ'}};
const employee=(id,email,extra={})=>({id,module:'employees',company,data:{name:id,job:'مراقب',project_id:'p',manager_email:email,...extra}});
test('independent manager assignment overrides project owner and is printed once',()=>{
 const a=employee('one','b@example.com'),b=employee('two','a@example.com'),c=employee('three','b@example.com',{_archived:true});
 const rows=[p,a,b,c],dir=organizationDirectory(rows,[a,b,c],[p]);
 const owner=dir.find(d=>d.email==='a@example.com'),independent=dir.find(d=>d.email==='b@example.com');
 assert.ok(!matchingManager(a,rows,owner.key));assert.ok(matchingManager(a,rows,independent.key));
 const groups=organizationGroups(rows,[a,a,b,c],independent.key);
 assert.equal(groups.length,1);assert.deepEqual(groups[0].staff.map(s=>[s.name,s.job]),[['one','مشرف']]);
});
test('no WhatsApp sharing before approval or payroll personal data in notice',()=>{
 const batch={company,status:'draft',data:{month:'2026-12',net:9000,employee_name:'private'}};
 assert.equal(approvedPayrollNotice(batch,'https://example.com'),null);
 batch.status='finance_review'; const msg=approvedPayrollNotice(batch,'https://example.com');
 assert.match(msg,/2026-12/);assert.match(msg,/https:\/\/example.com\//);assert.doesNotMatch(msg,/9000|private/);
});

test('approved notice points to exact batch without including salary data',()=>{const batch={id:'batch-123',company,status:'finance_review',data:{month:'2026-12',salary:5500}};const msg=approvedPayrollNotice(batch,'https://example.com');assert.match(msg,/payroll_batch=batch-123/);assert.doesNotMatch(msg,/5500/);assert.equal(approvedPayrollNotice({...batch,status:'draft'},'https://example.com'),null);});

test('organization print uses linked full employee name without changing staff or project bindings',()=>{
 for(const account of ['manager@example.com','hr-test@accounts.maskan.invalid']){
  const fullName='امجد فؤاد محمد راجح';
  const project={...p,data:{...p.data,manager_email:account,manager_name:'أمجد فؤاد'}};
  const directory={id:'directory',module:'project_managers',company,data:{name:'م. أمجد الدعاس',email:account}};
  const manager={id:'manager-employee',module:'employees',company,data:{name:fullName}};
  const worker=employee('worker',account);
  const rows=[project,directory,manager,worker];
  const members=[{email:account,employee_id:manager.id,username:'أمجد فؤاد',is_active:true}];
  const oldView=organizationDirectory(rows,[worker],[project]);
  const view=organizationDirectory(rows,[worker],[project],members);
  assert.equal(view.length,1);
  assert.equal(view[0].name,fullName);
  assert.equal(view[0].key,oldView[0].key);
  assert.equal(view[0].email,oldView[0].email);
  assert.deepEqual(view[0].projects,oldView[0].projects);
  assert.deepEqual(organizationGroups(rows,[worker],view[0].key),organizationGroups(rows,[worker],oldView[0].key));
 }
});

test('executive finance notice aggregates only the actual newly handed-off rows per company and transfer type',async()=>{
 const {financeHandoffNotice}=await import('../lib/finance-handoff-notice.mjs');
 const actor='director@example.invalid',month='2026-12';
 const make=(id,company,bank,cash)=>({id,module:'payroll',company,revision:8,status:'draft',data:{month,batch_id:'batch-'+company,net:bank+cash,bank_amount:bank,cash_amount:cash,individual_finance_sent_at:'2026-12-21',individual_finance_sent_by:actor,individual_finance_revision:8,employee_name:'PRIVATE',iban:'SECRET'}});
 const a=make('one','مسكن الكيان',1000.25,200),b=make('two','مسكن الكيان',50.75,30),c=make('three','رياح الاعمار',400,500),unselected=make('four','أخرى',90000,90000);
 const scope={month,actor,items:[a,b,c].map(r=>({id:r.id,company:r.company,batchId:r.data.batch_id,revision:7}))};
 const msg=financeHandoffNotice([a,b,c,unselected],scope);
 assert.match(msg,/مسكن الكيان\*\n• بنكي: 1,051 ريال\n• نقدي: 230 ريال\n• الإجمالي: 1,281 ريال/);
 assert.match(msg,/الإجمالي العام\*\n• بنكي: 1,451 ريال\n• نقدي: 730 ريال\n• الإجمالي: 2,181 ريال/);
 assert.doesNotMatch(msg,/PRIVATE|SECRET|أخرى|90,000|طلب مراجعة|تم الصرف/);
 for(const patch of [{individual_finance_sent_at:null},{individual_finance_revision:7},{individual_finance_sent_by:'other'},{excluded:true},{bank_amount:999},{paid_at:'date'},{individual_finance_approved_at:'date'},{cash_amount:null}]){
  assert.equal(financeHandoffNotice([{...a,data:{...a.data,...patch}},b,c],scope),'');
 }
 assert.equal(financeHandoffNotice([a,b],scope),'');
 assert.equal(financeHandoffNotice([a,b,c],{...scope,items:[scope.items[0],scope.items[0]]}),'');
 const one=financeHandoffNotice([a,b,c],{...scope,items:[scope.items[0]]});
 assert.match(one,/1,000\.25 ريال/);assert.doesNotMatch(one,/رياح/);
});

test('executive notice uses one verified handoff for all 198 selections and rejects missing confirmations',async()=>{
 const {financeHandoffNotice}=await import('../lib/finance-handoff-notice.mjs');
 const actor='director@example.invalid',month='2026-12';
 const records=Array.from({length:198},(_,i)=>({id:'row'+i,module:'payroll',company:'مسكن الكيان',revision:8,status:'draft',data:{month,batch_id:'b',net:5000,bank_amount:3000,cash_amount:2000,individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:actor,individual_finance_revision:8}}));
 const scope={month,actor,items:records.map(r=>({id:r.id,company:r.company,batchId:'b',revision:7}))};
 assert.match(financeHandoffNotice(records,scope),/990,000 ريال/);
 assert.match(financeHandoffNotice(records,scope),/594,000 ريال/);
 assert.match(financeHandoffNotice(records,scope),/396,000 ريال/);
 assert.equal(financeHandoffNotice(records.slice(1),scope),'');
});

test('preflight prepares the 198 selected salaries but never claims they were sent before the actual handoff',async()=>{
 const {financeHandoffDraft,financeHandoffNotice,executiveWhatsAppPhone}=await import('../lib/finance-handoff-notice.mjs');
 const month='2026-12',actor='director@example.invalid';
 const records=Array.from({length:198},(_,i)=>({id:'pre'+i,module:'payroll',company:'مسكن الكيان',revision:7,status:'draft',data:{month,batch_id:'b',net:5000,bank_amount:3000,cash_amount:2000,projects_basket_approved_at:'date',projects_basket_revision:7}}));
 const scope={month,actor,items:records.map(r=>({id:r.id,company:r.company,batchId:'b',revision:7}))};
 const draft=financeHandoffDraft(records,scope);
 assert.match(draft,/990,000 ريال/);assert.match(draft,/لم تتم الإحالة للمالية بعد/);assert.doesNotMatch(draft,/✅ تم الاعتماد/);
 assert.equal(financeHandoffNotice(records,scope),'');
 assert.equal(financeHandoffDraft(records.slice(1),scope),'');
 const handed=records.map(r=>({...r,revision:8,data:{...r.data,individual_finance_sent_at:'date',individual_finance_sent_by:actor,individual_finance_revision:8}}));
 assert.equal(financeHandoffDraft(handed,scope),'');
 assert.match(financeHandoffNotice(handed,scope),/✅ تم الاعتماد والإحالة للمالية/);
 assert.equal(executiveWhatsAppPhone('0501234567'),'966501234567');
 assert.equal(executiveWhatsAppPhone('+966 50 123 4567'),'966501234567');
 assert.equal(executiveWhatsAppPhone('123'),'');
});
