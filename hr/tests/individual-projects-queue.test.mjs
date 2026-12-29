import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('individual handoff has its own projects queue and is separate from Finance',()=>{const ui=source('app/ui.tsx');assert.ok(ui.includes('const individualProjectsQueue=cyclePayroll.filter'));assert.ok(ui.includes('row.data.manager_projects_sent_at&&!row.data.individual_finance_sent_at&&!row.data.individual_finance_approved_at'));assert.ok(ui.includes('متابعة مسيرات جميع المدراء'));assert.ok(source('app/manager-actions.tsx').includes('بانتظار المراجعة المباشرة'));assert.ok(ui.includes('payroll_employee_eligible'));});
test('individual projects review is a current row only, does not modify cost allocation or amounts',()=>{const api=source('backend/payroll-cycle.ts');assert.ok(api.includes('singleSubmittedReview&&row.id!==body.row_id'));assert.ok(api.includes('selected.revision!==Number(body.revision)'));assert.ok(api.includes('checkPreviewReceipt(body.preview_receipt,ctx)'));assert.ok(api.includes("review_method:'visual_preview'"));assert.ok(api.includes('projects_preview_employee_revision:master.revision'));assert.ok(api.includes('selected.data.individual_finance_sent_at'));});
test('attendance and performance separate manager direct staff from general approval',()=>{const a=source('backend/attendance.ts'),p=source('backend/performance-reviews.ts');assert.ok(a.includes('visible(u,r,all,true)'));assert.ok(!a.includes('r.id===u.employee_id||visible'));assert.ok(p.includes("u.role==='projects_director'&&!assigned&&review?.status!=='projects_review'"));assert.ok(p.includes('edit:false,submit:false,projects:result.projects'));});

import {groupManagerApprovalRows,payrollManagerOverview,partitionProjectsReviewQueues} from '../lib/manager-approval-groups.mjs';
test('manager approvals group by immutable submitting account and never by display name',()=>{const row=(id,sender)=>({id,data:{manager_projects_sent_by:sender},current_employee_manager_name:'same'});const groups=groupManagerApprovalRows([row('1',' A@example.com '),row('2','a@example.com'),row('3','b@example.com'),row('4',''),row('5','')]);assert.deepEqual(groups.map(g=>g.rows.map(r=>r.id)),[['1','2'],['3'],['4'],['5']]);});
test('group approval enforces sender and uses a single shared validation context',()=>{const api=source('backend/payroll-cycle.ts'),ui=source('app/ui.tsx');assert.ok(api.includes('!==body.manager_key'));assert.ok(api.includes('validateFinanceHandoff(row,freshBatch,employeeAttendance,shared)'));assert.ok(ui.includes("openPayrollReview(selectedReviewedPayroll(groupItems,keys),{managerKey:group.sender})"));assert.ok(ui.includes("action:'projects_review_stage_selected'"));assert.ok(api.includes("combinedReview&&blocked.length"));assert.ok(ui.includes('const managerOverview=payrollManagerOverview('));assert.ok(ui.includes("projectsBasketDecision('projects_basket_send_finance',items,selection)"));assert.ok(api.includes('if(!staged)return err'));assert.ok(ui.includes('await refresh(false,true)'));});


test('overview lists zero-submission managers and direct general-manager reviews without duplicate rows',()=>{
 const roster=[{id:'a',email:'a@test',name:'A'},{id:'gm',email:'gm@test',name:'GM'},{id:'empty',email:'empty@test',name:'Empty'},{id:'profile',name:'No login'}];
 const sent={id:'s',data:{manager_projects_sent_by:'a@test'},owner:'gm@test'},direct={id:'d',data:{},owner:'gm@test'},waiting={id:'w',data:{},owner:'gm@test'};
 const g=payrollManagerOverview({roster,pending:[sent],basket:[direct],waiting:[waiting],ownerFor:r=>r.owner});
 assert.equal(g.length,4);assert.equal(g.find(x=>x.sender==='a@test').pending[0].id,'s');
 assert.equal(g.find(x=>x.sender==='gm@test').basket[0].id,'d');assert.equal(g.find(x=>x.sender==='gm@test').waiting[0].id,'w');
 assert.equal(g.find(x=>x.sender==='empty@test').pending.length,0);assert.equal(g.find(x=>!x.sender).name,'No login');
});
test('basket dispatches directly to finance and removes projects WhatsApp sharing',()=>{
 const ui=source('app/ui.tsx'),panel=source('app/manager-actions.tsx');
 assert.ok(panel.includes('إرسال المحدد للمالية'));assert.ok(panel.includes('إرسال جميع الجاهزة للمالية'));
 assert.ok(!panel.includes('إشعار المدير التنفيذي'));assert.ok(!panel.includes('واتساب'));
 assert.ok(!ui.includes('openDraftPayrollShare'));assert.ok(!ui.includes('financeSendDraft'));assert.ok(!ui.includes('financeNoticeScope'));
 assert.ok(ui.includes("projectsBasketDecision('projects_basket_send_finance',items,selection)"));
 assert.ok(ui.includes("dispatch?items.filter(row=>financeRowAllowed(row)&&basketStateFor(row)==='approved')"));
 assert.ok(ui.includes('result.submitted===selected.length?applyPayrollWorkflowPatches'));
 assert.ok(ui.includes("financeWorkspaceAllowed()&&canPrintPayroll()&&approvedPayrollNotice"));
});

import {payrollWorkspaceTabs,payrollActiveTab,filterPayrollRegister} from '../lib/payroll-workspace.mjs';
test('compact payroll navigation only exposes the existing authorized panels and never changes pending work',()=>{
 const basic=payrollWorkspaceTabs({registerCount:4,showInputs:true});
 assert.deepEqual(basic.map(t=>t.id),['register','inputs','reports']);
 assert.equal(payrollActiveTab(basic,'finance'),'register');
 const full=payrollWorkspaceTabs({registerCount:4,showManagers:true,managerCount:2,showBasket:true,basketCount:3,showFinance:true,financeCount:1,showInputs:true,reviewCount:1});
 assert.deepEqual(full.map(t=>t.id),['register','managers','basket','finance','inputs','reports']);
 assert.equal(full.find(t=>t.id==='managers').count,2);
 assert.equal(payrollActiveTab(full,'basket'),'basket');
 assert.ok(payrollWorkspaceTabs({reviewCount:1}).some(t=>t.id==='inputs'));
});
test('register search operates on already-scoped rows only and preserves the original objects',()=>{
 const list=[{id:'1',company:'أ',data:{name:'موظف أ',number:'40001'}},{id:'2',company:'ب',data:{name:'موظف ب',number:'40002'},current_employee_manager_name:'مدير ب'}];
 const norm=x=>String(x??'').trim().toLowerCase();
 const identity=row=>({...row.data,workingCompany:row.company});
 assert.strictEqual(filterPayrollRegister(list,'',identity,norm),list);
 assert.deepEqual(filterPayrollRegister(list,'40002',identity,norm),[list[1]]);
 assert.deepEqual(filterPayrollRegister(list,'مدير ب',identity,norm),[list[1]]);
 assert.deepEqual(filterPayrollRegister(list,'40003',identity,norm),[]);
});
test('workspace preserves separate review, finance and basket actions and expanded register columns',()=>{
 const ui=source('app/ui.tsx'),css=source('app/payroll-workspace.css');
 for(const id of ['register','managers','basket','finance','inputs','reports'])assert.ok(ui.includes("activePayrollPane==='"+id+"'"));
 for(const marker of ['reviewSelectionBar(filteredPayrollRegister,\'register\')','renderUnifiedBasket(basketVisible','financeBasketVisible.map','ManagerGroupReviewPanel','cycleReviewMatching(b)','cycleTransition(b,\'projects_approve\')','payrollRegisterDetailed','payroll-register-expanded','cycleExcludeEmployee(row)','salaryPrintAction(row)','individualFinanceAction(row)'])assert.ok(ui.includes(marker),marker);
 assert.ok(css.includes('@media(max-width:600px)'));assert.ok(css.includes('position:sticky'));assert.ok(css.includes('overflow:auto'));
});
test('every company and manager review table selects visible revision-bound rows and previews before approval',()=>{
 const ui=source('app/ui.tsx'),panel=source('app/manager-actions.tsx'),modal=source('app/payroll-preview-review.tsx'),api=source('backend/payroll-cycle.ts');
 assert.ok(ui.includes("reviewCheckRow(row,'register')"));assert.ok(ui.includes("reviewCheckRow(row,'managed|'+payrollManagedBatch.id)"));
 assert.ok(panel.includes('onPreviewSelection(selected.map(payrollSelectionKey))'));assert.ok(panel.includes('مراجعة واعتماد المحدد للسلة'));assert.ok(!panel.includes('فتح بيانات المحدد للمراجعة'));assert.ok(ui.includes("preview_receipt:entries[item.row_id].receipt"));assert.ok(api.includes('checkPreviewReceipt(item.preview_receipt'));assert.ok(!panel.includes('اعتماد جماعي للمراجعين'));
 assert.ok(ui.includes("action:'review_preview_open'"));assert.ok(ui.includes('preview_receipt:result.receipt'));
 for(const label of ['بيانات الموظف والتخصيص','مكونات الأجر مقارنة بسجل الموظف','الاستحقاقات والخصومات','توزيع الصرف','تمت المراجعة'])assert.ok(modal.includes(label));
 assert.ok(api.includes('checkPreviewReceipt(body.preview_receipt,ctx)'));assert.ok(api.includes('projectsPreviewReviewed(raw,freshBatch'));assert.ok(ui.includes('const basketIncludes=row=>approvedBasketIds.has(row.id)'));
});

test('detailed finance payment lists restricted to named finance account, split without duplicate amounts and print all approved including missing IBAN',async()=>{
 const {financeWorkspaceAccess,financeDisbursementGroups,financeDisbursementPrintHtml}=await import('../lib/finance-disbursement.mjs');
 const yes=()=>true,actor={email:'altoom1900@gmail.com',role:'finance',is_active:true};
 assert.equal(financeWorkspaceAccess(actor,yes),true);
 assert.equal(financeWorkspaceAccess({email:'other@example.invalid',role:'admin'},yes),false);
 assert.equal(financeWorkspaceAccess({...actor,is_active:false},yes),false);
 assert.equal(financeWorkspaceAccess(actor,()=>false),false);
 const row=(id,company,bank,cash,approved)=>({id,company,status:'draft',data:{employee_id:id,net:bank+cash,bank_amount:bank,cash_amount:cash,individual_finance_sent_at:'date',approved}});
 const a=row('a','مسكن الكيان',3000,5000,true),b=row('b','رياح الاعمار',1000,0,false),c=row('c','مسكن الكيان',2000,0,true);
 const employees={a:{company:'مسكن الكيان',data:{iban:'SA0380000000608010167519',bank:'Bank'}},b:{company:'رياح الاعمار',data:{}},c:{company:'مسكن الكيان',data:{iban:'invalid'}}};
 const options={identity:r=>({name:r.id,number:r.id}),employeeFor:r=>employees[r.id],approved:r=>r.data.approved,eligible:yes};
 const bank=financeDisbursementGroups([a,b,c,a],'bank',options),cash=financeDisbursementGroups([a,b,c],'cash',options);
 assert.equal(bank.reduce((sum,g)=>sum+g.total,0),600000);assert.equal(cash.reduce((sum,g)=>sum+g.total,0),500000);
 const company=bank.find(g=>g.company==='مسكن الكيان');
 assert.equal(company.executableTotal,500000);assert.equal(company.items.filter(i=>i.executable).length,2);
 assert.equal(company.items.find(i=>i.row.id==='c').iban,'');assert.equal(company.items.find(i=>i.row.id==='c').executable,true);
 assert.equal(bank.find(g=>g.company==='رياح الاعمار').items[0].executable,false);
 const print=financeDisbursementPrintHtml(company,'bank','2026-12',{execution:true});
 assert.match(print,/3,000.00/);assert.match(print,/2,000.00/);assert.match(print,/5,000.00/);assert.match(print,/يستكمل الحساب قبل التحويل/);assert.match(print,/يتطلب استكمال بيانات الحساب/);assert.doesNotMatch(print,/invalid/);
 assert.match(financeDisbursementPrintHtml(cash[0],'cash','2026-12',{execution:true}),/توقيع المستلم بعد الدفع/);
 assert.match(financeDisbursementPrintHtml(company,'bank','2026-12'),/لا يستخدم لتنفيذ الصرف/);
 assert.ok(source('app/ui.tsx').includes('financeDeductionAllowed()?<FinanceDisbursementWorkspace deductionOnly={!financeWorkspaceAllowed()}'));
});

test('already approved inactive salaries stay held and never return as review requests, with 73 ready and 3 held',()=>{
 const sender='manager@example.invalid';
 const staged=Array.from({length:76},(_,i)=>({id:String(i),data:{manager_projects_sent_by:sender},active:i<73}));
 const pending={id:'new-active',data:{manager_projects_sent_by:sender},active:true};
 const stopped={id:'new-held',data:{manager_projects_sent_by:sender},active:false};
 const p=partitionProjectsReviewQueues({submitted:[...staged,pending,stopped,staged[0]],staged,isFinanceEligible:r=>r.active});
 assert.equal(p.basket.length,73);assert.deepEqual(p.pending,[pending]);assert.equal(p.held.length,4);
 assert.equal(p.stagedIds.size,76);assert.equal(p.heldIds.has('73'),true);
 const g=payrollManagerOverview({roster:[{id:'m',email:sender,name:'Manager'}],pending:p.pending,basket:p.basket,held:p.held,ownerFor:()=>sender})[0];
 assert.equal(g.pending.length,1);assert.equal(g.basket.length,73);assert.equal(g.held.length,4);
 const restored=staged.map(r=>r.id==='73'?{...r,active:true}:r);
 const next=partitionProjectsReviewQueues({submitted:restored,staged:restored,isFinanceEligible:r=>r.active});
 assert.equal(next.pending.length,0);assert.equal(next.basket.length,74);assert.equal(next.held.length,2);
 const ui=source('app/ui.tsx');
 assert.ok(ui.includes('const pendingManagerApprovals=projectQueuePartition.pending'));
 assert.ok(ui.includes('محجوبة عن الإرسال: {group.held.length}'));
 assert.ok(ui.includes('groupItems.length>0&&<ManagerGroupReviewPanel'));
});
