import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {webcrypto} from 'node:crypto';
import * as modules from '../backend/modules.mjs';
import {annualSettlementYears} from '../lib/leave-annual-settlement.mjs';
import {annualWageReviews,annualWageReviewProjection} from '../lib/annual-wage-reconciliation.mjs';
import {buildLeavePayrollIndex,applyLeavePayrollWageCoverage} from '../lib/leave-payroll-wage-coverage.mjs';
import {buildTravelTicketAccounts,travelTicketBalance,validateTravelTicketCount,allocateTravelTicketYears} from '../lib/leave-travel-tickets.mjs';
import {buildActualLeaveAccounts} from '../lib/leave-actual-account.mjs';
import {leaveDuesEligibility} from '../lib/modules.mjs';
import {hrProfileKeys,validateHrProfilePatch,employeeHireDateReviewFlags,groupedEmployeeEditorFields,hrEmployeeFinanceViewGranted,hrEmployeeFinanceProjection,hrEmployeeFinanceFields,hrEmployeeFinanceDisplay} from '../lib/hr-profile-fields.mjs';
import * as roster from '../backend/project-manager-roster.mjs';
import * as handoff from '../lib/manager-payroll-handoff.mjs';
import * as monthlyInputs from '../lib/manager-payroll-inputs.mjs';
import * as scope from '../lib/manager-payroll-scope.mjs';
import * as paidLeave from '../lib/paid-leave.mjs';
import * as inactiveCutoff from '../lib/employee-inactive-cutoff.mjs';
import * as returnToWork from '../lib/return-to-work.mjs';
import * as monthBridges from '../lib/payroll-month-bridges.mjs';
import * as employeeAssignment from '../lib/employee-manager-scope.mjs';
import {employeeProjectCompanyMatches} from '../lib/employee-project-company.mjs';
import * as managerEmployeeStatus from '../lib/manager-employee-status.mjs';
import {operationalActor} from '../backend/gm-execution.mjs';
import {calculateScheduledAdvances,calculatePayrollAdvances,bankAfterAdvance} from '../lib/payroll-advance-schedule.mjs';
import {payrollMonthDays,salaryAbsenceDeduction} from '../lib/payroll-attendance.mjs';
import {mayAssignEmployee} from '../backend/manager-project-assignment.mjs';
import {scheduledDeductionContext,scheduledDeductionSnapshot,scheduledDeductionCalculator} from '../backend/scheduled-deductions.mjs';
import {financeSchedulePlans,financeAdvanceReviewDetails,financeScheduledReviewDetails,financeNewPlanData,financeScheduleRecalculation,financeAdditionalDeduction} from '../lib/finance-deduction-schedule.mjs';
import {validatedProjectAllocation} from '../backend/project-allocation.mjs';
import {calendarPatch} from '../lib/payroll-calendar.mjs';
import {financeChannelPaymentPlan,hasFinanceChannelEvidence,financeChannelProof,financeExecutionSplitPlan,channelAmount} from '../lib/finance-payment-channels.mjs';
import {financeWorkspaceAccess,financeDeductionAccess,financeNoticeSponsorCompany,validSaudiIban} from '../lib/finance-disbursement.mjs';
import {financeNoticeConfirmed,financeSplitAmounts,financeNoticePending,financeNoticeCoversAll} from '../lib/finance-review.mjs';
import {wholeRiyalPayout} from '../lib/financial-entitlement-rounding.mjs';
import * as financeWhatsApp from '../lib/finance-whatsapp.mjs';
import {financeDetailedNoticePdf,financePdfBase64} from '../lib/finance-detailed-notice-pdf.mjs';

// Run the complete production handler, including its access gates and catch.
// Only identity and persistence are replaced; role, permission and allocation
// decisions use the same production helpers as the deployed endpoint.
const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
const erpSource=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
const executable=stripTypeScriptTypes(source.replace(/^import\b[^;\n]*;\r?\n/gm,'').replace(/^export /gm,''),{mode:'strip'});
const dependencies={financeChannelPaymentPlan,hasFinanceChannelEvidence,financeExecutionSplitPlan,channelAmount,validSaudiIban,buildActualLeaveAccounts,annualSettlementYears,annualWageReviews,annualWageReviewProjection,buildLeavePayrollIndex,applyLeavePayrollWageCoverage,buildTravelTicketAccounts,travelTicketBalance,validateTravelTicketCount,allocateTravelTicketYears,leaveDuesEligibility,wholeRiyalPayout,financeDetailedNoticePdf,financePdfBase64,...financeWhatsApp,...modules,...roster,...handoff,...monthlyInputs,...scope,...employeeAssignment,...paidLeave,...inactiveCutoff,...returnToWork,...monthBridges,operationalActor,calculateScheduledAdvances,calculatePayrollAdvances,bankAfterAdvance,payrollMonthDays,salaryAbsenceDeduction,scheduledDeductionContext,scheduledDeductionSnapshot,scheduledDeductionCalculator,financeSchedulePlans,financeAdvanceReviewDetails,financeScheduledReviewDetails,financeNewPlanData,financeScheduleRecalculation,financeAdditionalDeduction,validatedProjectAllocation,calendarPatch,financeWorkspaceAccess,financeDeductionAccess,financeNoticeSponsorCompany,financeNoticeConfirmed,financeSplitAmounts,financeNoticePending,financeNoticeCoversAll,crypto:webcrypto};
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
function database(records,{conflict='',auditFailure=false,additionalPhone='',executivePhone='',projectsPhone=''}={}){
 let stored=clone(records),recipientSettings=null;
 const audit=[],writes=[],queries=[];
 const packed=row=>row?{...clone(row),data:JSON.stringify(row.data)}:null;
 const select=(sql,args)=>{
  queries.push({sql,args});
  if(sql==='SELECT id,decrypted_secret AS settings FROM vault.decrypted_secrets WHERE name=?'){assert.equal(args[0],'maskan_finance_wa_recipients_v2');return recipientSettings?[{id:'11111111-1111-1111-1111-111111111111',settings:recipientSettings}]:[];}
  if(sql==='SELECT name,decrypted_secret AS phone FROM vault.decrypted_secrets WHERE name IN (?,?,?)'){assert.deepEqual(args,['maskan_finance_wa_executive_phone','maskan_finance_wa_projects_phone','maskan_finance_wa_additional_phone']);return [executivePhone,projectsPhone,additionalPhone].flatMap((phone,i)=>phone?[{name:args[i],phone}]:[]);}
  if(sql.startsWith('SELECT p.data FROM records p JOIN records b')){
   return stored.filter(row=>row.module==='payroll'&&(!args.length||row.data.employee_id===args[0])&&Array.isArray(row.data.scheduled_deduction_allocations)&&stored.some(batch=>batch.module==='payroll_batches'&&batch.id===row.data.batch_id&&batch.status==='paid')).map(packed);
  }
  if(sql.startsWith("SELECT * FROM records WHERE module IN ('projects','project_managers') OR (module IN ('payroll','payroll_batches') AND id IN (")){
   const salary=stored.find(r=>r.module==='payroll'&&r.id===args[2]);
   return stored.filter(r=>['projects','project_managers'].includes(r.module)||['payroll','payroll_batches'].includes(r.module)&&args.slice(0,2).includes(r.id)||r.module==='employees'&&r.id===salary?.data.employee_id).map(packed);
  }
  if(sql.startsWith("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND data::jsonb->>'employee_id'=?"))return stored.filter(r=>['leave','returns','work_suspensions'].includes(r.module)&&r.data.employee_id===args[0]||r.module==='employees'&&r.id===args[1]).map(packed);
  if(sql.startsWith("SELECT * FROM records WHERE module='employees' AND id IN (SELECT jsonb_array_elements_text(?::text::jsonb)) ORDER BY id"))return stored.filter(r=>r.module==='employees'&&JSON.parse(args[0]).includes(r.id)).map(packed);
  if(sql.includes("jsonb_array_elements_text(")&&!sql.includes("data::jsonb->>'batch_id' IN (SELECT jsonb_array_elements_text(")){assert.match(sql,/jsonb_array_elements_text\(\?::text::jsonb\)/,'JSON.stringify input must be bound as text, not serialized again as jsonb');assert.equal(typeof args[0],'string');const ids=JSON.parse(args[0]);assert.ok(Array.isArray(ids));return stored.filter(r=>['payroll','payroll_batches'].includes(r.module)&&ids.includes(r.id)).map(packed);}
  if(sql.startsWith("SELECT p.*,b.status AS linked_batch_status FROM records p LEFT JOIN records b"))return stored.filter(r=>r.module==='payroll'&&r.data.employee_id===args[0]&&r.data.month>=args[1]).map(r=>({...packed(r),linked_batch_status:stored.find(b=>b.id===r.data.batch_id)?.status}));
  if(sql.startsWith("SELECT * FROM records WHERE module='scheduled_deductions' AND status='approved'")&&args.length)return stored.filter(r=>r.module==='scheduled_deductions'&&r.status==='approved'&&r.data.employee_id===args[0]).map(packed);
  if(sql==="SELECT * FROM records WHERE module='payroll' AND data::jsonb->>'employee_id'=? AND data::jsonb->>'month'>=?")return stored.filter(r=>r.module==='payroll'&&r.data.employee_id===args[0]&&r.data.month>=args[1]).map(packed);
  if(sql==="SELECT id,data FROM records WHERE module='payroll' AND data::jsonb->>'employee_id'=? AND data::jsonb->>'month'=?")return stored.filter(r=>r.module==='payroll'&&r.data.employee_id===args[0]&&r.data.month===args[1]).map(packed);
  if(sql==="SELECT * FROM records WHERE module='payroll_batches' AND id IN (SELECT jsonb_array_elements_text(?::text::jsonb)) ORDER BY id FOR UPDATE")return stored.filter(r=>r.module==='payroll_batches'&&JSON.parse(args[0]).includes(r.id)).map(packed);
  if(sql==="SELECT * FROM records WHERE module='payroll' AND data::jsonb->>'batch_id' IN (SELECT jsonb_array_elements_text(?::text::jsonb)) ORDER BY id FOR UPDATE")return stored.filter(r=>r.module==='payroll'&&JSON.parse(args[0]).includes(r.data.batch_id)).map(packed);
  if(sql==="SELECT * FROM records WHERE module IN ('payroll','payroll_batches') AND data::jsonb->>'month'=?")return stored.filter(r=>['payroll','payroll_batches'].includes(r.module)&&r.data.month===args[0]).map(packed);
  if(sql==="SELECT id,data FROM records WHERE module='payroll' AND data::jsonb->>'month'=?")return stored.filter(r=>r.module==='payroll'&&r.data.month===args[0]).map(packed);
  if(sql.startsWith("SELECT * FROM records WHERE module='payroll' AND id=? AND company=? AND data::jsonb->>'batch_id'=?"))return stored.filter(r=>r.module==='payroll'&&r.id===args[0]&&r.company===args[1]&&r.data.batch_id===args[2]).map(packed);
  if(sql==="SELECT count(*) AS n FROM records WHERE module='payroll' AND company=? AND data::jsonb->>'batch_id'=?")return [{n:stored.filter(r=>r.module==='payroll'&&r.company===args[0]&&r.data.batch_id===args[1]).length}];
  if(sql==="SELECT * FROM records WHERE module IN ('leave','returns','work_suspensions') OR (module='employees' AND id=?)")return stored.filter(r=>['leave','returns','work_suspensions'].includes(r.module)||r.module==='employees'&&r.id===args[0]).map(packed);
  if(sql.startsWith("SELECT * FROM records WHERE module='advances' AND status='paid' AND ("))return stored.filter(r=>r.module==='advances'&&r.status==='paid'&&(r.data.employee_id===args[0]||r.data.payroll_deduction_employee_id===args[1])).map(packed);
  if(sql.startsWith("SELECT p.* FROM records p WHERE p.module='repayments' AND ("))return stored.filter(p=>p.module==='repayments'&&(p.data._payroll_row_id===args[0]||stored.some(a=>a.module==='advances'&&a.status==='paid'&&a.id===p.data.advance_id&&(a.data.employee_id===args[1]||a.data.payroll_deduction_employee_id===args[2])))).map(packed);
  if(sql==="SELECT * FROM records WHERE id=? AND module=?")return stored.filter(r=>r.id===args[0]&&r.module===args[1]).map(packed);
  if(sql==="SELECT * FROM records WHERE module='payroll' AND company=? AND data::jsonb->>'batch_id'=? FOR UPDATE")return stored.filter(r=>r.module==='payroll'&&r.company===args[0]&&r.data.batch_id===args[1]).map(packed);
  if(sql==="SELECT * FROM records WHERE module='payroll_batches' OR (module='payroll' AND data::jsonb->>'month'=?)")return stored.filter(r=>r.module==='payroll_batches'||r.module==='payroll'&&r.data.month===args[0]).map(packed);
  let selected=stored;
  const list=sql.match(/module IN \(([^)]+)\)/);
  const single=sql.match(/module='([^']+)'/);
  if(list){const names=[...list[1].matchAll(/'([^']+)'/g)].map(match=>match[1]);selected=selected.filter(row=>names.includes(row.module));}
  else if(single)selected=selected.filter(row=>row.module===single[1]);
  else if(!sql.startsWith('SELECT * FROM records ORDER BY updated_at DESC'))throw Error('Unexpected read query: '+sql);
  const status=sql.match(/\bstatus='([^']+)'/);
  if(status)selected=selected.filter(row=>row.status===status[1]);
  let bound=0;
  for(const match of sql.matchAll(/\b(id|company)=\?/g)){
   const [key,value]=[match[1],args[bound++]];
   selected=selected.filter(row=>row[key]===value);
  }
  if(sql==="SELECT * FROM records WHERE module='payroll' AND data::jsonb->>'month'=?")selected=selected.filter(row=>row.data.month===args[0]);
  if(sql.includes("id IN (")&&sql.includes('ORDER BY id FOR UPDATE'))selected=selected.filter(row=>args.includes(row.id));
  if(sql.includes("company IN (")&&sql.includes('ORDER BY id FOR UPDATE'))selected=selected.filter(row=>args.slice(0,-1).includes(row.company)&&row.data.month===args.at(-1));
  return selected.map(packed);
 };
 const db={
  audit,writes,queries,rollbacks:0,transactions:0,readTransactions:0,transactionDepth:0,
  readTransaction:async fn=>{const before=clone(stored),count=writes.length;db.readTransactions++;const result=await fn();assert.deepEqual(stored,before);assert.equal(writes.length,count);return result;},
  records:()=>clone(stored),
  record:id=>clone(stored.find(row=>row.id===id)),
  replace:row=>{stored=stored.map(item=>item.id===row.id?clone(row):item);},
  transaction:async fn=>{
   const before=clone(stored),beforeSettings=recipientSettings,auditCount=audit.length,writeCount=writes.length;
   db.transactions++;db.transactionDepth++;
   try{return await fn();}catch(error){stored=before;recipientSettings=beforeSettings;audit.length=auditCount;writes.length=writeCount;db.rollbacks++;throw error;}finally{db.transactionDepth--;}
  },
  prepare(sql){return {sql,args:[],bind(...args){this.args=args;return this;},async first(){if(sql==='SELECT vault.create_secret(?,?,?,NULL) AS id'||sql==='SELECT vault.update_secret(?::uuid,?,NULL,NULL,NULL)'){assert.ok(db.transactionDepth>0);if(sql.includes('create_secret')){assert.equal(recipientSettings,null);assert.equal(this.args[1],'maskan_finance_wa_recipients_v2');recipientSettings=this.args[0];}else{assert.ok(recipientSettings);recipientSettings=this.args[1];}writes.push({sql,transactionDepth:db.transactionDepth});return {id:'11111111-1111-1111-1111-111111111111'};}if(sql.startsWith("SELECT nextval('hr.project_code_seq')"))return {serial:'987654'};if(sql==='SELECT details FROM audit WHERE id=? AND record_id=? AND action=?'){const [id,record_id,action]=this.args;const entry=audit.find(x=>x.id===id&&x.record_id===record_id&&x.action===action);return entry?{details:JSON.stringify(entry.details)}:null;}if(sql.startsWith('WITH input AS (')){
    assert.match(sql,/p\.revision=i\.expected_revision/);assert.match(sql,/b\.revision=i\.batch_revision AND b\.status=i\.batch_status/);assert.match(sql,/FROM changed c JOIN input i/);
    assert.match(sql,/jsonb_to_recordset\(\?::text::jsonb\)/,'postgres.js must bind a JSON.stringify payload as text to prevent a JSON scalar');
    const [payload,updated_at,mutation,actor,at]=this.args;assert.equal(typeof payload,'string');const decoded=JSON.parse(payload);assert.ok(Array.isArray(decoded));let updated=0,audited=0;
    for(const i of decoded){const row=stored.find(r=>r.id===i.row_id&&r.module==='payroll'),batch=stored.find(r=>r.id===i.batch_id&&r.module==='payroll_batches');
     if(!row||!batch||row.revision+(conflict==='row revision'?1:0)!==i.expected_revision||batch.revision+(conflict==='batch revision'?1:0)!==i.batch_revision||(conflict==='batch status'?'projects_review':batch.status)!==i.batch_status)continue;
     row.data=JSON.parse(i.updated_data);row.revision++;row.updated_at=updated_at;row.mutation=mutation;updated++;
     writes.push({sql,args:clone(this.args),transactionDepth:db.transactionDepth});
     if(!auditFailure){audit.push({id:i.audit_id,actor,record_id:i.row_id,action:i.audit_action,at,details:JSON.parse(i.audit_details)});audited++;}
    }return {updated,audited};
   }return select(sql,this.args)[0]||null;},async all(){return {results:select(sql,this.args)};}};},
  async batch(statements){
   const results=[];
   for(const statement of statements){
    const {sql,args}=statement;
    if(sql==="SELECT * FROM records WHERE id=? AND module=?"){results.push({results:select(sql,args)});}
    else if(sql.startsWith('UPDATE records SET data=?,revision=revision+1')&&sql.includes("module='payroll_batches' AND status='draft'")){
     const [data,updated_at,mutation,id,revision]=args;
     const batch=stored.find(row=>row.id===id&&row.module==='payroll_batches');
     const allowed=!!batch&&batch.status==='draft'&&batch.revision===revision&&conflict!=='missing batch revision';
     if(allowed){batch.data=JSON.parse(data);batch.revision++;batch.updated_at=updated_at;batch.mutation=mutation;writes.push({sql,args:clone(args),transactionDepth:db.transactionDepth});}
     results.push({meta:{changes:allowed?1:0}});
    }else if(sql.startsWith('INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES')&&args[1]==='payroll_batches'){
     const [id,module,company,code,data,created_by,created_at,updated_at,mutation]=args;
     const allowed=!stored.some(r=>r.module===module&&r.company===company&&r.data.month===JSON.parse(data).month);
     if(allowed){stored.push({id,module,company,code,data:JSON.parse(data),status:'draft',revision:1,created_by,created_at,updated_at,mutation});writes.push({sql,args:clone(args),transactionDepth:db.transactionDepth});}
     results.push({meta:{changes:allowed?1:0}});
    }else if(sql.startsWith('INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation)')&&sql.includes("SELECT ?, 'payroll'")&&sql.includes('AND NOT EXISTS(SELECT 1 FROM records p')){
     const [id,company,code,data,created_by,created_at,updated_at,mutation,batchId,revision,batchMutation,employeeId,month,companyGuard]=args;
     assert.equal(companyGuard,company);
     const batch=stored.find(row=>row.id===batchId&&row.module==='payroll_batches');
     const allowed=!!batch&&batch.status==='draft'&&batch.revision===revision&&batch.mutation===batchMutation&&!stored.some(p=>p.module==='payroll'&&p.data.employee_id===employeeId&&p.data.month===month&&(p.company===company||!p.data.excluded||p.status==='paid'||p.data.paid_at));
     if(allowed){stored.push({id,module:'payroll',company,code,data:JSON.parse(data),status:'draft',revision:1,created_by,created_at,updated_at,mutation});writes.push({sql,args:clone(args),transactionDepth:db.transactionDepth});}
     results.push({meta:{changes:allowed?1:0}});
    }else if(sql.startsWith('INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation)')&&sql.includes("SELECT ?, 'employees'")){
     const [id,company,data,created_by,created_at,updated_at,mutation,projectId,projectRevision]=args;
     assert.match(sql,/WHERE EXISTS\(SELECT 1 FROM records p WHERE p.id=\? AND p.module='projects' AND p.revision=\?\)/);
     const allowed=stored.some(r=>r.id===projectId&&r.module==='projects'&&r.revision===projectRevision);
     if(allowed)stored.push({id,module:'employees',company,code:'70001',data:{...JSON.parse(data),code:'70001'},status:'draft',revision:1,created_by,created_at,updated_at,mutation});
     results.push({meta:{changes:allowed?1:0},results:allowed?[{code:'70001'}]:[]});
    }else if(sql.startsWith("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'payroll_batches'")&&sql.includes("'paid',1")){
     const [id,company,code,data,created_by,created_at,updated_at,mutation]=args;
     const allowed=!stored.some(r=>r.id===id);
     if(allowed){stored.push({id,module:'payroll_batches',company,code,data:JSON.parse(data),status:'paid',revision:1,created_by,created_at,updated_at,mutation});writes.push({sql,args:clone(args),transactionDepth:db.transactionDepth});}
     results.push({meta:{changes:allowed?1:0}});
    }else if(sql.startsWith("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE module='payroll_batches'")){
     const [status,data,updated_at,mutation,id,revision,previous]=args;
     const row=stored.find(r=>r.id===id&&r.module==='payroll_batches'&&r.revision===revision&&r.status===previous);
     if(row){Object.assign(row,{status,data:JSON.parse(data),updated_at,mutation,revision:revision+1});writes.push({sql,args:clone(args),transactionDepth:db.transactionDepth});}
     results.push({meta:{changes:row?1:0}});
    }else if(sql.startsWith("UPDATE records SET data=?,status='paid',revision=revision+1")){
     const [data,updated_at,mutation,id,revision,batchId]=args;
     const row=stored.find(r=>r.id===id&&r.module==='payroll'&&r.revision===revision&&r.data.batch_id===batchId&&!r.data.paid_at);
     if(row){Object.assign(row,{status:'paid',data:JSON.parse(data),updated_at,mutation,revision:revision+1});writes.push({sql,args:clone(args),transactionDepth:db.transactionDepth});}
     results.push({meta:{changes:row?1:0}});
    }else if(sql.startsWith('UPDATE records SET data=?,revision=revision+1')&&sql.includes("module='employees'")){
     const hasStatus=sql.includes('mutation=?,status=?');
     const [data,updated_at,mutation]=args;
     const [id,revision,projectId,projectRevision]=args.slice(hasStatus?4:3);
     const row=stored.find(item=>item.id===id&&item.module==='employees');
     const project=stored.find(item=>item.id===projectId&&item.module==='projects');
     const allowed=!!row&&row.revision===revision&&(!projectId||project?.revision===projectRevision);
     if(allowed){row.data=JSON.parse(data);if(hasStatus)row.status=args[3];row.revision++;row.updated_at=updated_at;row.mutation=mutation;writes.push({sql,args:clone(args),transactionDepth:db.transactionDepth});}
     results.push({meta:{changes:allowed?1:0}});
    }else if(sql==="UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND module=? AND status=?"){
     const [data,updated_at,mutation,id,revision,module,status]=args;
     const row=stored.find(x=>x.id===id&&x.module===module&&x.status===status&&x.revision===revision);
     assert.ok(['advances','scheduled_deductions'].includes(module));
     const allowed=Boolean(row)&&conflict!=='plan revision';
     if(allowed){row.data=JSON.parse(data);row.revision++;row.updated_at=updated_at;row.mutation=mutation;writes.push({sql,args:clone(args),transactionDepth:db.transactionDepth});}
     results.push({meta:{changes:allowed?1:0}});
    }else if(sql.startsWith('UPDATE records SET data=?,revision=revision+1')){
     const handoffUpdate=/WHERE id=\? AND module='payroll' AND revision=\?/.test(sql);
     const employeeUpdate=/WHERE id=\? AND revision=\? AND module='payroll'/.test(sql);
     assert.ok(handoffUpdate||employeeUpdate,'Unknown payroll update guard');
     const exactBatchStatus=handoffUpdate&&sql.includes("AND revision=? AND status=?)");
     if(handoffUpdate&&!exactBatchStatus)assert.match(sql,/id=\? AND module='payroll_batches' AND revision=\? AND status IN \('draft','manager_review'\)/);
     if(exactBatchStatus)assert.match(sql,/id=\? AND module='payroll_batches' AND revision=\? AND status=\?/);
     if(employeeUpdate)assert.match(sql,/EXISTS\(SELECT 1 FROM records b WHERE b.id=\? AND b.status=\?\)/);
     const [data,updated_at,mutation,id,revision,batchId,batchCondition,batchStatus]=args;
     const row=stored.find(item=>item.id===id&&item.module==='payroll');
     const batch=stored.find(item=>item.id===batchId&&item.module==='payroll_batches');
     const liveRevision=(row?.revision??-1)+(conflict==='row revision'?1:0);
     const liveBatchRevision=(batch?.revision??-1)+(conflict==='batch revision'?1:0);
     const liveBatchStatus=conflict==='batch status'?'projects_review':batch?.status;
     const allowed=!!row&&liveRevision===revision&&!!batch&&(handoffUpdate?liveBatchRevision===batchCondition&&(exactBatchStatus?liveBatchStatus===batchStatus:['draft','manager_review'].includes(liveBatchStatus)):liveBatchStatus===batchCondition);
     if(allowed){row.data=JSON.parse(data);row.revision++;row.updated_at=updated_at;row.mutation=mutation;writes.push({sql,args:clone(args),transactionDepth:db.transactionDepth});}
     results.push({meta:{changes:allowed?1:0}});
    }else if(sql==="INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)"&&['finance_payroll_schedule_adjust','finance_notice_recipients_updated','payroll_employee_finance_pay'].includes(args[3])){
     const [id,actor,record_id,action,at,details]=args;
     assert.ok(db.transactionDepth>0);
     if(!auditFailure)audit.push({id,actor,record_id,action,at,details:JSON.parse(details)});
     results.push({meta:{changes:auditFailure?0:1}});
    }else if(sql.startsWith('INSERT INTO audit(')){
     assert.match(sql,/WHERE EXISTS\(SELECT 1 FROM records WHERE id=\? AND (?:module='payroll' AND )?mutation=\?\)/);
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
 const POST=handlerFactory(...Object.values(dependencies),{DB:db,REVIEW_PREVIEW_SECRET:'test-only-preview-secret-not-production-0000000000000'},async()=>member);
 const request=async(action='manager_review_employee',body={})=>{
  const payload={action,batch_id:'batch',row_id:'salary',revision:db.record('salary').revision,confirm:true,...body};
  if(action==='manager_review_employee'&&!Object.hasOwn(body,'preview_receipt')){const batch=db.record(payload.batch_id);const open=await POST({json:async()=>({...payload,action:'review_preview_open',kind:'manager',batch_revision:batch?.revision})});if(open.ok)payload.preview_receipt=(await open.json()).receipt;}
  const response=await POST({json:async()=>payload});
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
  for(const action of ['update','projects_approve','finance_approve','approve_employee_finance','finance_pay','pay_employee_finance'])await expectDenied(h,action,{},403);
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
  ...['excluded','_deleted','_archived','paid_at','individual_finance_sent_at','individual_finance_approved_at','manager_projects_sent_at'].map(key=>records=>{records.find(row=>row.id==='salary').data[key]=true;})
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

test('real POST: a sent manager salary and all legacy bulk actions are blocked for a director without general approval',async()=>{
 const actor={...baseActor,role:'projects_director',permissions:{...permissions,'cost_changes:edit':true,'payroll:edit':true}};
 for(const sentBy of [actor.email,'previous-manager@example.invalid']){
  const records=fixture(actor);Object.assign(records.find(row=>row.id==='salary').data,{manager_projects_sent_at:'2026-12-20T00:00:00Z',manager_projects_sent_by:sentBy,manager_projects_sent_revision:11});
  for(const action of ['update','exclude','restore']){
   const h=harness(actor,records);
   const denied=await expectDenied(h,action,{data:{bonus:999},reason:'اختبار منع التعديل'},403);
   assert.match(denied.body.error,/هذه العملية تتطلب صلاحية اعتماد إدارة المشاريع العامة/);
  }
 }
});

const between=(text,start,end)=>{
 const a=text.indexOf(start),b=text.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'Production test boundary missing: '+start);
 return text.slice(a,b);
};
const monthlySource=between(erpSource,"if(body.action==='monthly_inputs_list'||body.action==='monthly_inputs_save'){","if(!permission(u,'project_changes','edit')&&");
const registerSource="const snapshot={registerRead:await db.prepare('SELECT * FROM records ORDER BY updated_at DESC LIMIT 10000').all()};\n"+between(erpSource,"const sourceRows=snapshot.registerRead.results.map(parse);",'const rawById=new Map(all.map(');
const compileBranch=(source,context)=>new Function(...Object.keys(context),stripTypeScriptTypes('async function run(){\n'+source+'\n}',{mode:'strip'})+'\nreturn run();')(...Object.values(context));
const profileSource=between(erpSource,'const managerProfileFields=','export async function GET');
const firstYearPolicySource=between(erpSource,'function canSetFirstYearLeavePolicy','async function calculateAnnualLeaveSplit');
const canSetFirstYearLeavePolicy=new Function('permittedRead','permittedWrite','permission','managerRegisterIncludes','employeeManagerAssignment',firstYearPolicySource+'\nreturn canSetFirstYearLeavePolicy;')(modules.permittedRead,modules.permittedWrite,modules.permission,employeeAssignment.managerRegisterIncludes,employeeAssignment.employeeManagerAssignment);
const profileHelpers=new Function('permittedRead','permittedWrite','permission','visible','managerRegisterIncludes','employeeManagerAssignment','isAuthorizedProjectManagerAccount','magdiProjectManagerName',profileSource+'\nreturn {managerProfileFields,hrEmployeeProfileAllGranted,scopedManagerEmployeeProfileAllGranted,basicManagerCompanyProfile,assignedEmployeeProfileActor,canCreateManagerEmployeeProfile,canEditAssignedEmployeeProfile};')(modules.permittedRead,modules.permittedWrite,modules.permission,modules.visible,employeeAssignment.managerRegisterIncludes,employeeAssignment.employeeManagerAssignment,roster.isAuthorizedProjectManagerAccount,roster.magdiProjectManagerName);
const erpContext=(u,db)=>({...dependencies,...employeeAssignment,...managerEmployeeStatus,...profileHelpers,canSetFirstYearLeavePolicy,hrProfileKeys,validateHrProfilePatch,employeeHireDateReviewFlags,hrEmployeeFinanceProjection,hrEmployeeFinanceViewGranted,nextContractExpiry:modules.nextContractExpiry,u,db,mayAssignEmployee,payrollMonthDays,parse:row=>({...row,data:JSON.parse(row.data)}),json:value=>value,now:'2026-12-20T00:00:00Z',mutation:'test-mutation'});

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

test('real ERP register mapping: handoff metadata marks the current allocation and hides foreign payroll for manager-only directors',async()=>{
 for(const [label,original] of actors){
  const actor={...original,permissions:JSON.stringify({...original.permissions,'employees:view':true})},records=fixture(actor);
  records.find(row=>row.id==='other-salary').data.manager_email=actor.email;
  const db=database(records);
  const result=await compileBranch(registerSource+'\nreturn rows;',erpContext(actor,db));
  assert.equal(result.find(row=>row.id==='salary')?.assigned_for_review,true,label);
  const foreign=result.find(row=>row.id==='other-salary');
  if(['project_manager','hr'].includes(actor.role)||actor.role==='projects_director'&&original.permissions['payroll:approve']===false)assert.equal(foreign,undefined,label);
  else assert.equal(foreign?.assigned_for_review,false,label);
  assert.equal(db.writes.length,0,label);assert.equal(db.audit.length,0,label);
  assert.deepEqual(db.records(),records,label);
 }
});

const monthlyPermissionKeys={overtime_hours:'monthly_overtime:edit',absence_days:'monthly_absence:edit',bonus:'monthly_bonus:edit',extra_allowance:'monthly_allowance:edit',deductions:'monthly_deductions:edit'};
const monthlyActor=original=>({...original,permissions:{...original.permissions,'monthly_overtime:edit':true}});
function monthlyFixture(actor=monthlyActor(baseActor)){
 const records=fixture(actor);
 Object.assign(records.find(row=>row.id==='worker').data,{basic:3000,housing:500,transport:500,salary:4000,bank_amount:2500,cash_amount:1500,payment_method:'mixed'});
 Object.assign(records.find(row=>row.id==='salary').data,{
  basic:3000,housing:500,transport:500,salary:4000,bonus:100,extra_allowance:50,overtime_hours:0,overtime:0,
  absence_days:0,absence_deduction:0,deductions:25,advance_deduction:200,advance_allocations:[{advance_id:'paid-advance',amount:200}],
  scheduled_deduction:50,scheduled_deduction_allocations:[{deduction_id:'approved-deduction',amount:50}],
  net:3875,bank_amount:2500,cash_amount:1375,method:'mixed',cost_company:company,cost_project_id:'project',
  cost_allocations:[{percent:60,project_id:'project'},{percent:40,project_id:'secondary-project'}],
  cost_project_override:false,employee_allocation_inherited:true,
  notes:'ملاحظة إعداد محفوظة',manager_notes:'ملاحظة مدير محفوظة',exception_note:'',needs_review:false,
  reviewed_by:'preparer@example.invalid',reviewed_at:'2026-12-20T00:00:00Z',split_confirmed:true,
  manager_payroll_review_by:actor.email,manager_payroll_review_at:'2026-12-20T01:00:00Z',manager_payroll_review_revision:11
 });
 records.push(
  {id:'secondary-project',module:'projects',company,status:'draft',revision:2,data:{name:'مشروع تكلفة ثان',manager_email:actor.email}},
  {id:'paid-advance',module:'advances',company,status:'paid',revision:4,data:{employee_id:'worker',amount:1000,date:'2026-12-01',paid_at:'2026-12-01T00:00:00Z',first_month:month,installments:5,monthly_deduction:200}},
  {id:'unpaid-advance',module:'advances',company,status:'approved',revision:2,data:{employee_id:'worker',amount:9000,date:'2026-12-01',first_month:month,installments:1,monthly_deduction:9000}},
  {id:'approved-deduction',module:'scheduled_deductions',company,status:'approved',revision:3,data:{employee_id:'worker',amount:250,first_month:month,installments:5,monthly_deduction:50,projects_approval_at:'2026-12-01T00:00:00Z',projects_approval_decision:'approve'}},
  {id:'unapproved-deduction',module:'scheduled_deductions',company,status:'draft',revision:1,data:{employee_id:'worker',amount:9000,first_month:month,installments:1,monthly_deduction:9000,projects_approval_at:'2026-12-01T00:00:00Z',projects_approval_decision:'approve'}}
 );
 return records;
}
const monthlyHarness=(actor=monthlyActor(baseActor),records=monthlyFixture(actor),options={})=>harness(actor,records,options);

for(const [label,original] of actors){
 test('real monthly update: '+label+' saves granted overtime, recalculates server totals, then separately reviews and sends',async()=>{
  const h=monthlyHarness(monthlyActor(original)),before=h.db.records(),memberBefore=clone(h.actor),old=h.db.record('salary');
  assert.equal(handoff.managerPayrollHandoffState(old,h.db.record('batch'),h.actor.email),'reviewed');
  assert.equal(modules.permission(h.actor,'cost_changes','edit'),false);
  assert.equal(modules.permission(h.actor,'payroll','edit'),false);
  const result=await h.request('manager_update_employee',{data:{overtime_hours:8}});
  assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.ok,true);
  const saved=h.db.record('salary');
  assert.equal(saved.revision,old.revision+1);
  // Eight hours on the 4,000 SAR base add exactly 130 SAR. The approved
  // 200 SAR advance and 50 SAR scheduled deduction retain their authority.
  assert.equal(saved.data.overtime_hours,8);assert.equal(saved.data.overtime,130);
  assert.equal(saved.data.advance_deduction,200);assert.deepEqual(saved.data.advance_allocations,[{advance_id:'paid-advance',amount:200}]);
  assert.equal(saved.data.scheduled_deduction,50);assert.deepEqual(saved.data.scheduled_deduction_allocations,[{deduction_id:'approved-deduction',amount:50}]);
  assert.equal(saved.data.net,4005);assert.equal(saved.data.bank_amount,2500);assert.equal(saved.data.cash_amount,1505);
  for(const key of ['basic','housing','transport','salary','bonus','extra_allowance','absence_days','deductions','cost_company','cost_project_id','cost_allocations','cost_project_override','employee_allocation_inherited','project_id','employee_id','batch_id','month','notes','manager_notes','exception_note'])assert.deepEqual(saved.data[key],old.data[key],key);
  assert.equal(JSON.stringify(saved.data.cost_allocations),JSON.stringify(old.data.cost_allocations));
  assert.equal(saved.data.split_confirmed,false);assert.equal(saved.data.reviewed_by,null);assert.equal(saved.data.reviewed_at,null);
  assert.equal(saved.data.monthly_inputs_pending,false);
  assert.equal(handoff.managerPayrollHandoffState(saved,h.db.record('batch'),h.actor.email),'pending');
  assert.deepEqual(h.db.records().filter(row=>row.id!=='salary'),before.filter(row=>row.id!=='salary'));
  assert.deepEqual(h.actor,memberBefore);
  assert.equal(h.db.writes.length,1);assert.ok(h.db.writes[0].transactionDepth>0);
  assert.equal(h.db.audit.length,1);
  await expectDenied(h,'manager_submit_employee',{},400);
  assert.equal((await h.request('manager_review_employee')).status,200);
  assert.equal((await h.request('manager_submit_employee')).status,200);
  assert.equal(h.db.record('salary').data.split_confirmed,false);
  await expectDenied(h,'manager_update_employee',{data:{overtime_hours:9}});
  await expectDenied(h,'update',{data:{overtime_hours:9}},403);
  await expectDenied(h,'projects_approve',{},403);
 });
}

test('real monthly update: each monthly permission is explicit and independent of submission approval',async()=>{
 const actor=monthlyActor(baseActor);
 for(const permissions of [{...actor.permissions,'monthly_overtime:edit':false},{...baseActor.permissions},{...actor.permissions,'monthly_overtime:edit':'true'}])await expectDenied(monthlyHarness({...actor,permissions}),'manager_update_employee',{data:{overtime_hours:8}});
 for(const field of ['bonus','extra_allowance','absence_days','deductions'])await expectDenied(monthlyHarness(actor),'manager_update_employee',{data:{[field]:1}});
 const saveOnly={...actor,permissions:{...actor.permissions,'monthly_submit:approve':false}},h=monthlyHarness(saveOnly);
 assert.equal((await h.request('manager_update_employee',{data:{overtime_hours:8}})).status,200);
 await expectDenied(h,'manager_review_employee',{},403);
 await expectDenied(h,'manager_submit_employee',{},403);
 const allFields={...actor,permissions:{...actor.permissions,...Object.fromEntries(Object.values(monthlyPermissionKeys).map(key=>[key,true]))}},all=monthlyHarness(allFields);
 const result=await all.request('manager_update_employee',{data:{overtime_hours:8,bonus:120,extra_allowance:60,absence_days:1,deductions:30}});
 assert.equal(result.status,200,JSON.stringify(result));
 const saved=all.db.record('salary').data;
 assert.equal(saved.absence_deduction,129.03);assert.equal(saved.net,3900.97);assert.equal(saved.cash_amount,1400.97);
});

test('real monthly update: full salary, cost, approved deduction, identity, notes and approval fields are rejected',async()=>{
 const fields=['basic','housing','transport','salary','net','overtime','absence_deduction','cash_amount','bank_amount','cost_company','cost_project_id','cost_allocations','advance_deduction','advance_allocations','scheduled_deduction','scheduled_deduction_allocations','employee_id','month','notes','manager_notes','exception_note','split_confirmed','reviewed_by','manager_payroll_review_at','manager_projects_sent_at','individual_finance_approved_at','individual_finance_approved_by','individual_finance_approved_revision'];
 for(const key of fields){
  const h=monthlyHarness(),old=h.db.record('salary').data;
  await expectDenied(h,'manager_update_employee',{data:{overtime_hours:8,[key]:old[key]??'forged'}});
 }
});

test('real monthly update: malformed or out-of-range input fails before mutation',async()=>{
 for(const data of [null,[],{},'8',{overtime_hours:null},{overtime_hours:''},{overtime_hours:true},{overtime_hours:{}},{overtime_hours:'invalid'},{overtime_hours:-1},{overtime_hours:301}])await expectDenied(monthlyHarness(),'manager_update_employee',{data});
 const actor=monthlyActor(baseActor);actor.permissions={...actor.permissions,...Object.fromEntries(Object.values(monthlyPermissionKeys).map(key=>[key,true]))};
 for(const data of [{absence_days:32},{bonus:-1},{bonus:1000001},{extra_allowance:1000001},{deductions:-1}])await expectDenied(monthlyHarness(actor),'manager_update_employee',{data});
});

test('real monthly update: current allocation, account, company, revision and open state remain mandatory',async()=>{
 for(const [change,status] of [[{row_id:'other-salary',revision:13},403],[{row_id:'missing'},undefined],[{revision:10},undefined]])await expectDenied(monthlyHarness(),'manager_update_employee',{data:{overtime_hours:8},...change},status);
 for(const change of [{role:'employee'},{role:'hr',email:'unlisted@example.invalid'},{role:'finance',email:'unlisted@example.invalid'},{is_active:false},{companies:JSON.stringify([otherCompany])},{projects:'[]'}]){
  const actor={...monthlyActor(baseActor),...change};await expectDenied(monthlyHarness(actor),'manager_update_employee',{data:{overtime_hours:8}});
 }
 const edits=[
  records=>{records.find(row=>row.id==='worker').data.delegated_manager_email='other@example.invalid';},
  records=>{records.find(row=>row.id==='worker').data.employment_status='inactive';},
  records=>{records.find(row=>row.id==='worker').data._deleted=true;},
  records=>{records.find(row=>row.id==='batch').status='projects_review';},
  records=>{records.find(row=>row.id==='batch').data._archived=true;},
  records=>{records.find(row=>row.id==='salary').data.manager_projects_sent_at='2026-12-20T00:00:00Z';},
  records=>{records.find(row=>row.id==='salary').data.individual_finance_sent_at='2026-12-20T00:00:00Z';},
  records=>{records.find(row=>row.id==='salary').data.individual_finance_approved_at='2026-12-20T00:00:00Z';},
  records=>{records.find(row=>row.id==='salary').data.paid_at='2026-12-20T00:00:00Z';},
  records=>{records.find(row=>row.id==='salary').data.excluded=true;}
 ];
 for(const edit of edits){const records=monthlyFixture();edit(records);await expectDenied(monthlyHarness(monthlyActor(baseActor),records),'manager_update_employee',{data:{overtime_hours:8}});}
});

test('real monthly update: a wage-base disagreement requires financial preparation even with an existing exception note',async()=>{
 for(const edit of [
  records=>{records.find(row=>row.id==='worker').data.basic=3001;},
  records=>{records.find(row=>row.id==='worker').data.salary=4001;},
  records=>{records.find(row=>row.id==='worker').data.bank_amount=2600;},
  records=>{records.find(row=>row.id==='salary').data.salary=4001;}
 ]){
  const records=monthlyFixture();edit(records);records.find(row=>row.id==='salary').data.exception_note='مبرر مالي سابق لا يمنح تعديل الأجر';
  await expectDenied(monthlyHarness(monthlyActor(baseActor),records),'manager_update_employee',{data:{overtime_hours:8}});
 }
});

test('real monthly update: stale salary, changed batch state or audit failure leaves all financial sources unchanged',async()=>{
 for(const options of [{conflict:'row revision'},{conflict:'batch status'},{auditFailure:true}]){
  const h=monthlyHarness(monthlyActor(baseActor),monthlyFixture(),options);
  await expectDenied(h,'manager_update_employee',{data:{overtime_hours:8}});
  assert.equal(h.db.rollbacks,1);assert.equal(h.db.writes.length,0);assert.equal(h.db.audit.length,0);
 }
});

test('real POST: existing authorized finance decisions retain their cost-permission exemption and separate confirmations',async()=>{
 const original=actors.find(([label])=>label==='linked finance manager')[1];
 const actor={...original,permissions:{...original.permissions,'payroll:pay':true,'payroll_batches:pay':true}};
 const h=harness(actor);
 assert.equal(modules.permission(actor,'cost_changes','edit'),false);
 const approve=await expectDenied(h,'approve_employee_finance',{confirm_approval:false},400);
 assert.match(approve.body.error,/أكد اعتماد الصرف/);
 const pay=await expectDenied(h,'pay_employee_finance',{confirm_payment:false},400);
 assert.match(pay.body.error,/أكد الصرف الفعلي/);
});

test('assigned-only HR can read and save administrative employee profile without financial changes or access to another manager profile',async()=>{
 const actor={...baseActor,role:'hr',companies:'*',projects:'*',permissions:JSON.stringify({...permissions,assigned_payroll_only:true,'salary_data:view':false,'employees:edit':true,'employees:view':true})};
 const records=fixture(actor);Object.assign(records.find(r=>r.id==='worker').data,{phone:'111',salary:4000,health_insurance_expiry:'2026-12-31'});
 const source=between(erpSource,"if(body.action==='save_manager_employee_profile'){","if(body.action==='save_manager_assignment')");
 const db=database(records),invoke=body=>compileBranch(source, {...erpContext(actor,db),body:{action:'save_manager_employee_profile',...body}});
 const projected=await compileBranch(registerSource+'\nreturn rows;',erpContext(actor,db));
 const own=projected.find(r=>r.id==='worker'),foreign=projected.find(r=>r.id==='other-worker');
 assert.equal(own.can_edit_employee_profile,true);assert.equal(own.data.salary,4000);assert.equal(own.data.phone,'111');assert.equal(foreign.can_edit_employee_profile,false);
 assert.deepEqual(await invoke({id:'worker',revision:5,changes:{phone:'222',health_insurance_expiry:'2027-01-01'}}),{ok:true});
 assert.equal(db.record('worker').data.phone,'222');assert.equal(db.record('worker').data.health_insurance_expiry,'2027-01-01');assert.equal(db.record('worker').data.salary,4000);
 await assert.rejects(invoke({id:'other-worker',revision:6,changes:{phone:'333'}}),/403/);
 await assert.rejects(invoke({id:'worker',revision:6,changes:{salary:'9999'}}),/حقول تعديل الموظف غير صالحة/);
});


for(const [label,original] of actors){test('real manager employee status POST: '+label+' protects payroll and scope',async()=>{const actor={...original,permissions:{...original.permissions,'employees:view':true,'employees:edit':true,'employee_status:edit':true}},records=fixture(actor);Object.assign(records.find(r=>r.id==='worker').data,{salary:4000,basic:3000,employee_status:'active'});const source=between(erpSource,"if(body.action==='save_manager_employee_profile'){","if(body.action==='save_manager_assignment')");const db=database(records),invoke=(body,u=actor)=>compileBranch(source,{...erpContext(u,db),saudiDate:()=> '2026-12-20',body:{action:'save_manager_employee_profile',...body}});await assert.rejects(invoke({id:'other-worker',revision:6,changes:{employment_status:'inactive'}}),/403/);await assert.rejects(invoke({id:'worker',revision:5,changes:{employment_status:'inactive'}},{...actor,permissions:{...actor.permissions,'employee_status:edit':false}}),/403/);assert.deepEqual(await invoke({id:'worker',revision:5,changes:{employment_status:'inactive'}}),{ok:true});const worker=db.record('worker');assert.equal(worker.status,'inactive');assert.equal(worker.data.employment_status,'inactive');assert.equal(worker.data.employee_status,'inactive');assert.equal(worker.data.salary,4000);assert.deepEqual(db.record('salary'),records.find(r=>r.id==='salary'));assert.equal(db.audit[0].details.payroll_amounts_unchanged,true);assert.deepEqual(await invoke({id:'worker',revision:6,changes:{employment_status:'active'}}),{ok:true});assert.equal(db.record('worker').status,'active');const stop={id:'stop',module:'work_suspensions',status:'approved',company,data:{employee_id:'worker',start_date:'2026-12-01'}};const lockedDb=database([...records,stop]);await assert.rejects(compileBranch(source,{...erpContext(actor,lockedDb),saudiDate:()=> '2026-12-20',body:{action:'save_manager_employee_profile',id:'worker',revision:5,changes:{employment_status:'inactive'}}}),/إيقاف معتمد/);assert.equal(lockedDb.writes.length,0);});}

// Bulk handoff uses the same endpoint, scopes and current-revision acknowledgements as individual handoff.
function bulkFixture(actor=baseActor){
 const member={...actor,companies:JSON.stringify([company,otherCompany]),projects:JSON.stringify(['project','second-project'])};
 const records=fixture(member);
 records.push({id:'second-batch',module:'payroll_batches',company:otherCompany,status:'draft',revision:4,data:{month,employee_count:1}},
  {id:'second-project',module:'projects',company:otherCompany,status:'draft',revision:1,data:{name:'second',manager_email:member.email}},
  {id:'second-worker',module:'employees',company:otherCompany,status:'active',revision:1,data:{name:'second',employment_status:'active',project_id:'second-project'}},
  {...clone(records.find(r=>r.id==='salary')),id:'second-salary',company:otherCompany,revision:7,data:{...clone(records.find(r=>r.id==='salary').data),employee_id:'second-worker',batch_id:'second-batch',project_id:'second-project'}});
 return {member,records};
}
async function reviewBulkRows(h){
 assert.equal((await h.request()).status,200);
 assert.equal((await h.request('manager_review_employee',{row_id:'second-salary',batch_id:'second-batch',revision:7})).status,200);
 return [{row_id:'salary',batch_id:'batch',revision:12},{row_id:'second-salary',batch_id:'second-batch',revision:8}];
}
for(const [label,actor] of actors)test('manager bulk submits across companies only reviewed assigned snapshots: '+label,async()=>{
 const {member,records}=bulkFixture(actor),h=harness(member,records),items=await reviewBulkRows(h),before=h.db.records();
 const result=await h.request('manager_bulk_submit',{month,items});
 assert.deepEqual(result,{status:200,body:{ok:true,status:'sent',submitted:2,companies:2}});
 for(const item of items){const sent=h.db.record(item.row_id);assert.equal(sent.data.manager_projects_sent_revision,item.revision+1);assert.deepEqual(withoutHandoff(sent.data),withoutHandoff(before.find(r=>r.id===item.row_id).data));}
 assert.deepEqual(h.db.record('other-salary'),before.find(r=>r.id==='other-salary'));
 assert.equal(h.db.audit.filter(x=>x.action==='manager_submit_employee').length,2);
 assert.ok(h.db.audit.filter(x=>x.action==='manager_submit_employee').every(x=>x.details.bulk_count===2&&x.details.bulk_submission));
 await expectDenied(h,'manager_bulk_submit',{month,items},409);
});
test('manager bulk rejects unauthorized, stale, unreviewed, duplicate, cross-month and closed rows atomically',async()=>{
 const {member,records}=bulkFixture(),h=harness(member,records),items=await reviewBulkRows(h);
 await expectDenied(h,'manager_bulk_submit',{month,items:[items[0],{row_id:'other-salary',batch_id:'batch',revision:13}]},403);
 await expectDenied(h,'manager_bulk_submit',{month,items:[items[0],{...items[1],revision:7}]},409);
 await expectDenied(h,'manager_bulk_submit',{month,items:[items[0],items[0]]},400);
 await expectDenied(h,'manager_bulk_submit',{month:'2026-11',items},409);
 await expectDenied(h,'manager_bulk_submit',{month,items,confirm:false},403);
 const updated=h.db.record('second-salary');delete updated.data.manager_payroll_review_at;h.db.replace(updated);
 await expectDenied(h,'manager_bulk_submit',{month,items},400);
 const closed=h.db.record('second-batch');closed.status='projects_review';h.db.replace(closed);
 await expectDenied(h,'manager_bulk_submit',{month,items},400);
});
test('manager bulk rolls back all salary and audit writes on compare-and-swap or audit failure',async()=>{
 const {member,records}=bulkFixture(),h=harness(member,records),items=await reviewBulkRows(h),reviewed=h.db.records();
 for(const options of [{conflict:'batch revision'},{auditFailure:true}]){
  const failure=harness(member,reviewed,options);
  await expectDenied(failure,'manager_bulk_submit',{month,items},400);
  assert.ok(failure.db.rollbacks>0);
 }
});
test('bulk controls available in both salary views, with distinct manager and general-authority actions',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const panel=readFileSync(new URL('../app/manager-actions.tsx',import.meta.url),'utf8');
 assert.ok(panel.includes('إرسال جماعي للرواتب المراجعة'));
 assert.ok(panel.includes('إرسال المحدد'));
 assert.ok(ui.includes('selectedReviewedPayroll(managerBulkCandidates(items),selection)'));
 assert.ok(ui.includes('reviewSelectionBar(filteredPayrollRegister,\'register\')'));
 assert.ok(ui.includes('reviewSelectionBar(payrollManagedReviewRows,\'managed|\'+payrollManagedBatch.id)'));
 assert.ok(ui.includes("action:'manager_bulk_submit'"));
 assert.ok(ui.includes("projectsBasketDecision('projects_basket_send_finance',items,selection)"));
 assert.ok(ui.includes('<UnifiedPayrollBasket'));
});

test('manager bulk submits only the selected reviewed employee and leaves other reviewed salaries intact',async()=>{const {member,records}=bulkFixture(),h=harness(member,records),items=await reviewBulkRows(h),before=h.db.records();const r=await h.request('manager_bulk_submit',{month,items:[items[1]]});assert.equal(r.status,200);assert.equal(r.body.submitted,1);assert.deepEqual(h.db.record('salary'),before.find(row=>row.id==='salary'));assert.equal(h.db.record('second-salary').data.manager_projects_sent_revision,9);assert.deepEqual(h.db.record('other-salary'),before.find(row=>row.id==='other-salary'));});

const generalActor={...baseActor,role:'admin',companies:'*',projects:'*',permissions:{}};
const generalDirector={...baseActor,role:'projects_director',companies:JSON.stringify([company,otherCompany]),projects:'*',permissions:{...permissions,'payroll:approve':true,'payroll_batches:approve':true}};
function preparedBulk(actor=generalActor,submitted=false){
 const {member,records}=bulkFixture(actor);
 // Use self-consistent financials and current project allocations; no loans or attendance.
 for(const r of records.filter(r=>r.module==='employees')){
  Object.assign(r.data,{working_company:r.company,salary:4000,basic:3000,housing:500,transport:500});
 }
 for(const r of records.filter(r=>r.module==='payroll')){
  const emp=records.find(e=>e.id===r.data.employee_id);
  Object.assign(r.data,{salary:4000,basic:3000,housing:500,transport:500,bonus:0,extra_allowance:0,overtime:0,absence_days:0,absence_deduction:0,advance_deduction:0,advance_allocations:[],deductions:0,scheduled_deduction:0,scheduled_deduction_allocations:[],net:4000,cash_amount:1500,bank_amount:2500,cost_company:r.company,cost_project_id:emp.data.project_id,cost_allocations:[{project_id:emp.data.project_id,percent:100}],split_confirmed:true,needs_review:false,manager_projects_sent_at:'2026-12-20T00:00:00Z',manager_projects_sent_revision:r.revision});
 }
 for(const r of records.filter(r=>r.module==='payroll')){if(submitted)r.data.manager_projects_sent_by=baseActor.email;else{delete r.data.manager_projects_sent_at;delete r.data.manager_projects_sent_revision;}}
 const items=[{batch_id:'batch',batch_revision:7,row_id:'salary',revision:11},{batch_id:'second-batch',batch_revision:4,row_id:'second-salary',revision:7}];
 for(const item of items){const row=records.find(r=>r.id===item.row_id),master=records.find(r=>r.id===row.data.employee_id);Object.assign(row.data,{projects_preview_reviewed_at:'2026-12-20',projects_preview_reviewed_by:actor.email,projects_preview_reviewed_revision:row.revision,projects_preview_batch_revision:item.batch_revision,projects_preview_employee_revision:master.revision});}
 return {member,records,items};
}
test('Finance dispatch requires explicit basket staging and only sends the selected prepared salary; no payment',async()=>{
 const {member,records,items}=preparedBulk(generalActor),h=harness(member,records);
 await expectDenied(h,'projects_bulk_send_finance',{month,items:[items[1]]},409);
 const stage=await h.request('projects_stage_selected',{month,items:[items[1]]});assert.equal(stage.status,200,JSON.stringify(stage));
 const staged={...items[1],revision:8};
 const result=await h.request('projects_basket_send_finance',{month,items:[staged]});assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.submitted,1);
 for(const id of ['salary','other-salary'])assert.deepEqual(h.db.record(id),records.find(r=>r.id===id));
 const row=h.db.record('second-salary');assert.ok(row.data.individual_finance_sent_at);assert.equal(row.data.individual_finance_revision,9);assert.equal(row.data.individual_finance_approved_at,null);assert.equal(row.data.paid_at,undefined);
 for(const key of ['salary','basic','housing','transport','net','cash_amount','bank_amount','advance_allocations','cost_allocations'])assert.deepEqual(row.data[key],records.find(r=>r.id===row.id).data[key]);
 assert.equal(h.db.record('second-batch').status,'draft');assert.equal(h.db.audit.at(-1).action,'payroll_employee_finance_send');
 await expectDenied(h,'projects_basket_send_finance',{month,items:[{...staged,revision:9}]},409);
});
test('bulk approval rejects manager without general authority and denies out-of-company, stale, already sent, unprepared or duplicate selections',async()=>{
 const {records,items}=preparedBulk();
 for(const a of [...actors.map(([,a])=>a),generalDirector,{...generalDirector,permissions:{...generalDirector.permissions,'assigned_employee_only:view':true}},{...generalDirector,permissions:{...generalDirector.permissions,'payroll_batches:approve':false}}])await expectDenied(harness(a,records),'projects_bulk_send_finance',{month,items},403);
 await expectDenied(harness({...generalDirector,companies:JSON.stringify([company])},records),'projects_bulk_send_finance',{month,items},403);
 await expectDenied(harness(generalActor,records),'projects_bulk_send_finance',{month,items:[items[0],{...items[1],revision:6}]},409);
 await expectDenied(harness(generalActor,records),'projects_bulk_send_finance',{month,items:[items[0],{...items[1],batch_revision:3}]},409);
 await expectDenied(harness(generalActor,records),'projects_bulk_send_finance',{month,items:[items[0],items[0]]},400);
 for(const patch of [{individual_finance_sent_at:'2026-12-20',individual_finance_revision:7},{individual_finance_approved_at:'2026-12-20'},{paid_at:'2026-12-20'},{split_confirmed:false},{monthly_inputs_pending:true}]){
  const copy=clone(records);Object.assign(copy.find(r=>r.id==='second-salary').data,patch);
  await expectDenied(harness(generalActor,copy),'projects_bulk_send_finance',{month,items});
 }
});
test('bulk staging validates every selected salary before writes and rolls back on audit failure',async()=>{
 const {records,items}=preparedBulk(),h=harness(generalActor,records,{auditFailure:true});await expectDenied(h,'projects_stage_selected',{month,items},400);assert.ok(h.db.rollbacks>0);
 const good=harness(generalActor,records);const stage=await good.request('projects_stage_selected',{month,items});assert.equal(stage.status,200,JSON.stringify(stage));const staged=items.map(item=>({...item,revision:item.revision+1}));
 const denied=harness(generalActor,good.db.records(),{auditFailure:true});await expectDenied(denied,'projects_basket_send_finance',{month,items:staged},400);assert.ok(denied.db.rollbacks);
 const result=await good.request('projects_basket_send_finance',{month,items:staged});assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.submitted,2);assert.equal(good.db.audit.length,4);assert.deepEqual(good.db.record('other-salary'),records.find(r=>r.id==='other-salary'));
});
test('reserved, paid and whole-batch approved rows never reappear in manager review or bulk approval',()=>{
 const {records}=preparedBulk(),row=records.find(r=>r.id==='salary'),batch=records.find(r=>r.id==='batch');
 assert.equal(handoff.projectsFinanceReady(row,batch),true);
 for(const d of [{individual_finance_sent_at:'2026-12-20',individual_finance_revision:row.revision},{individual_finance_sent_at:'2026-12-20',individual_finance_revision:row.revision-1},{individual_finance_approved_at:'2026-12-20'},{paid_at:'2026-12-20'}]){const r={...row,data:{...row.data,...d}};assert.equal(handoff.payrollReviewClosed(r,batch),true);assert.equal(handoff.projectsFinanceReady(r,batch),false);assert.equal(handoff.managerPayrollHandoffState(r,batch,generalActor.email),'closed');assert.notEqual(handoff.payrollReviewLabel(r,batch),'بانتظار المراجعة');}
 for(const status of ['finance_review','finance_approved','paid']){assert.equal(handoff.payrollReviewClosed(row,{...batch,status}),true);assert.equal(handoff.projectsFinanceReady(row,{...batch,status}),false);}
});

test('ERP monthly input review excludes direct general-manager approved salary and rejects modifications for every assigned role',async()=>{
 for(const [label,original] of actors){const actor={...original,permissions:{...original.permissions,'employees:view':true,'monthly_bonus:edit':true}},records=fixture(actor);const row=records.find(r=>r.id==='salary');Object.assign(row.data,{individual_finance_sent_at:'2026-12-20',individual_finance_revision:row.revision});const db=database(records);const invoke=body=>compileBranch(monthlySource,{...erpContext(actor,db),body:{month,...body}});const result=await invoke({action:'monthly_inputs_list'});assert.equal(result.rows.some(r=>r.id==='salary'),false,label);const snapshot=db.records();await assert.rejects(invoke({action:'monthly_inputs_save',id:'salary',revision:row.revision,data:{bonus:999}}),/الراتب محال للمالية/);assert.deepEqual(db.records(),snapshot);assert.equal(db.writes.length,0);}
});

test('manager-request basket stages an individual or one manager group; finance receives nothing before explicit dispatch',async()=>{
 for(const actor of [generalActor]){
  const {records,items}=preparedBulk(actor,true),h=harness(actor,records);
  await expectDenied(h,'projects_bulk_send_finance',{month,items},409);
  await expectDenied(h,'projects_basket_send_finance',{month,items},409);
  const staged=await h.request('projects_stage_approve',{month,items});
  assert.equal(staged.status,200,JSON.stringify(staged));assert.equal(staged.body.status,'basket_approved');assert.equal(staged.body.submitted,2);
  const stagedItems=items.map(i=>({...i,revision:i.revision+1}));
  for(const i of items){const row=h.db.record(i.row_id);assert.equal(handoff.projectsBasketApproved(row,h.db.record(i.batch_id)),true);assert.equal(row.data.individual_finance_sent_at,undefined);assert.equal(row.data.paid_at,undefined);assert.equal(row.data.net,4000);assert.equal(handoff.managerPayrollHandoffLocked(row,actor,modules.permission),true);}
  assert.equal(h.db.audit[0].action,'payroll_projects_stage_approve');
  await expectDenied(h,'projects_stage_approve',{month,items:stagedItems},409);
  const single=await h.request('projects_basket_send_finance',{month,items:[stagedItems[0]]});assert.equal(single.status,200,JSON.stringify(single));assert.equal(single.body.status,'finance_sent');assert.ok(h.db.record('salary').data.individual_finance_sent_at);
  assert.equal(h.db.record('salary').data.individual_finance_approved_at,null);assert.equal(h.db.record('salary').data.paid_at,undefined);
  assert.equal(handoff.projectsBasketApproved(h.db.record('second-salary'),h.db.record('second-batch')),true);
  const last=await h.request('projects_basket_send_finance',{month,items:[stagedItems[1]]});assert.equal(last.status,200,JSON.stringify(last));
  await expectDenied(h,'projects_basket_send_finance',{month,items:stagedItems.map(i=>({...i,revision:i.revision+1}))},409);
  assert.deepEqual(h.db.record('other-salary'),records.find(r=>r.id==='other-salary'));
 }
});
test('stage approval cannot mix submitting managers or exceed the approver scope; finance-reserved and stale snapshots cannot be restaged',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 for(const actor of actors.map(([,actor])=>actor))await expectDenied(harness(actor,records),'projects_stage_approve',{month,items},403);
 await expectDenied(harness({...generalDirector,companies:JSON.stringify([company])},records),'projects_stage_approve',{month,items},403);
 const mixed=clone(records);mixed.find(r=>r.id==='second-salary').data.manager_projects_sent_by='different@example.invalid';
 await expectDenied(harness(generalActor,mixed),'projects_stage_approve',{month,items},409);
 await expectDenied(harness(generalActor,records),'projects_stage_approve',{month,items:[{...items[0],revision:10}]},409);
 const reserved=clone(records);reserved.find(r=>r.id==='salary').data.individual_finance_sent_at='2026-12-19';await expectDenied(harness(generalActor,reserved),'projects_stage_approve',{month,items},409);
});
test('manager rejection records a reason and clears the sent/review snapshots without changing amounts; manager can review and resend',async()=>{
 const {records,items}=preparedBulk(generalActor,true),h=harness(generalActor,records);
 await expectDenied(h,'projects_return_manager',{month,items:[items[0]],note:''},400);
 const result=await h.request('projects_return_manager',{month,items:[items[0]],note:'راجع احتساب الغياب'});assert.equal(result.status,200,JSON.stringify(result));
 const row=h.db.record('salary');assert.equal(row.data.manager_projects_return_note,'راجع احتساب الغياب');assert.equal(row.data.manager_projects_sent_at,null);assert.equal(row.data.manager_payroll_review_at,null);assert.equal(row.data.manager_projects_return_to,baseActor.email);assert.equal(row.data.net,4000);assert.equal(handoff.managerPayrollHandoffState(row,h.db.record('batch'),baseActor.email),'pending');assert.equal(h.db.audit[0].action,'payroll_projects_return_manager');
 await expectDenied(h,'projects_bulk_send_finance',{month,items:[{...items[0],revision:12}]},409);
 const reassigned=h.db.records();reassigned.find(r=>r.id==='project').data.manager_email=baseActor.email;
 const manager=harness(baseActor,reassigned);assert.equal((await manager.request('manager_review_employee')).status,200);assert.equal((await manager.request('manager_submit_employee')).status,200);
});
test('unstage and stale approval preserve the separation, and audit failure rolls back stage and dispatch',async()=>{
 const {records,items}=preparedBulk(generalActor,true),h=harness(generalActor,records);
 const stage=await h.request('projects_stage_approve',{month,items});assert.equal(stage.status,200,JSON.stringify(stage));
 const stagedItems=items.map(i=>({...i,revision:i.revision+1})),snapshot=h.db.records();
 const failure=harness(generalActor,snapshot,{auditFailure:true});await expectDenied(failure,'projects_basket_send_finance',{month,items:stagedItems});assert.ok(failure.db.rollbacks);
 const failedStage=harness(generalActor,records,{auditFailure:true});await expectDenied(failedStage,'projects_stage_approve',{month,items});assert.ok(failedStage.db.rollbacks);
 const edited=h.db.record('salary');edited.revision++;h.db.replace(edited);assert.equal(handoff.projectsBasketApproved(edited,h.db.record('batch')),false);
 await expectDenied(h,'projects_basket_send_finance',{month,items:[{...stagedItems[0],revision:edited.revision}]},409);
 const reopen=await h.request('projects_unstage',{month,items:[stagedItems[1]],note:'إعادة تدقيق'});assert.equal(reopen.status,200,JSON.stringify(reopen));assert.equal(reopen.body.row_patches.length,1);assert.equal(reopen.body.row_patches[0].id,'second-salary');assert.equal(reopen.body.row_patches[0].changes.projects_basket_approved_at,null);assert.equal(h.db.record('second-salary').data.manager_projects_sent_at,'2026-12-20T00:00:00Z');assert.equal(h.db.record('second-salary').data.projects_basket_approved_at,null);
});
test('approved basket sends different managers together, while one-manager review remains separate',async()=>{
 const {records,items}=preparedBulk(generalActor,true);records.find(r=>r.id==='second-salary').data.manager_projects_sent_by='other@example.invalid';
 const h=harness(generalActor,records);for(const item of items)assert.equal((await h.request('projects_stage_approve',{month,items:[item]})).status,200);
 const result=await h.request('projects_basket_send_finance',{month,items:items.map(item=>({...item,revision:item.revision+1}))});assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.submitted,2);
});

test('project director with all approval grants still cannot access global payroll administration',async()=>{const {records,items}=preparedBulk(generalActor,true);for(const action of ['projects_stage_approve','projects_basket_send_finance','projects_bulk_send_finance'])await expectDenied(harness(generalDirector,records),action,{month,items},403);});

test('direct prepared salaries enter the unified basket and cannot bypass it or be paid before dispatch',async()=>{
 const {records,items}=preparedBulk(generalActor,false),h=harness(generalActor,records);
 const staged=await h.request('projects_stage_approve',{month,items});assert.equal(staged.status,200,JSON.stringify(staged));
 const selected=items.map(i=>({...i,revision:i.revision+1}));
 for(const i of selected){const row=h.db.record(i.row_id);assert.equal(handoff.projectsBasketApproved(row,h.db.record(i.batch_id)),true);assert.equal(row.data.individual_finance_sent_at,undefined);assert.equal(handoff.managerPayrollHandoffState(row,h.db.record(i.batch_id),baseActor.email),'closed');}
 await expectDenied(h,'projects_bulk_send_finance',{month,items:selected},409);
 const result=await h.request('projects_basket_send_finance',{month,items:selected});assert.equal(result.status,200,JSON.stringify(result));
 assert.equal(h.db.record('salary').data.net,4000);assert.ok(h.db.record('salary').data.individual_finance_sent_at);assert.equal(h.db.record('salary').data.individual_finance_approved_at,null);assert.equal(h.db.record('salary').data.paid_at,undefined);
});

test('unified basket requires staging both direct and manager salaries before dispatch',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 const direct=records.find(r=>r.id==='second-salary');delete direct.data.manager_projects_sent_at;delete direct.data.manager_projects_sent_by;delete direct.data.manager_projects_sent_revision;
 const h=harness(generalActor,records);
 assert.equal((await h.request('projects_stage_approve',{month,items:[items[0]]})).status,200);
 const mixed=[{...items[0],revision:items[0].revision+1},items[1]];
 await expectDenied(h,'projects_basket_approve_send',{month,items:mixed},409);
 assert.equal((await h.request('projects_stage_selected',{month,items:[items[1]]})).status,200);
 const staged=items.map(i=>({...i,revision:i.revision+1}));
 const denied=harness(generalActor,h.db.records(),{auditFailure:true});await expectDenied(denied,'projects_basket_send_finance',{month,items:staged});assert.ok(denied.db.rollbacks);
 const send=await h.request('projects_basket_send_finance',{month,items:staged});assert.equal(send.status,200,JSON.stringify(send));assert.equal(send.body.submitted,2);
 for(const i of staged){const r=h.db.record(i.row_id);assert.ok(r.data.individual_finance_sent_at);assert.equal(r.data.individual_finance_approved_at,null);assert.equal(r.data.paid_at,undefined);assert.equal(r.data.net,4000);}
});
test('ready manager salaries can be approved and sent together but unreviewed, stale, returned and out-of-scope rows fail atomically',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 for(const patch of [{split_confirmed:false},{needs_review:true},{monthly_inputs_pending:true},{manager_projects_sent_at:null,manager_projects_returned_at:'2026-12-20'},{projects_basket_approved_at:'2026-12-20',projects_basket_revision:1},{individual_finance_sent_at:'2026-12-20'}]){
  const bad=clone(records);Object.assign(bad.find(r=>r.id==='salary').data,patch);await expectDenied(harness(generalActor,bad),'projects_basket_approve_send',{month,items},409);
 }
 await expectDenied(harness(generalDirector,records),'projects_basket_approve_send',{month,items},403);
 for(const [,actor] of actors)await expectDenied(harness(actor,records),'projects_basket_approve_send',{month,items},403);
 const h=harness(generalActor,records);await expectDenied(h,'projects_basket_approve_send',{month,items},409);assert.equal((await h.request('projects_stage_selected',{month,items})).status,200);assert.equal((await h.request('projects_basket_send_finance',{month,items:items.map(i=>({...i,revision:i.revision+1}))})).status,200);
});
test('returning an unstamped reviewed salary from the basket clears review and leaves every amount intact',async()=>{
 const {records,items}=preparedBulk(generalActor,false),h=harness(generalActor,records);
 const result=await h.request('projects_unstage',{month,items:[items[0]],note:'راجع النسخة'});assert.equal(result.status,200,JSON.stringify(result));const row=h.db.record('salary');
 assert.equal(row.data.split_confirmed,false);assert.equal(row.data.net,4000);assert.equal(row.data.cash_amount,1500);assert.equal(row.data.bank_amount,2500);assert.equal(handoff.projectsBasketState(row,h.db.record('batch')),'');
});

async function previewAndReview(h,item,kind='projects'){
 const opened=await h.request('review_preview_open',{...item,kind});assert.equal(opened.status,200,JSON.stringify(opened));assert.ok(opened.body.preview);assert.ok(opened.body.receipt);
 const result=await h.request('review_preview_confirm',{...item,kind,confirm_review:true,preview_receipt:opened.body.receipt});assert.equal(result.status,200,JSON.stringify(result));return {...item,revision:result.body.revision};
}
test('manager group approval cannot auto-review matching salaries; explicit preview is required and blocked rows stay unchanged',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 for(const r of records.filter(r=>r.module==='employees'))Object.assign(r.data,{bank_amount:2500,payment_method:'mixed'});
 for(const r of records.filter(r=>r.module==='payroll')){r.data.split_confirmed=false;delete r.data.projects_preview_reviewed_at;}
 records.find(r=>r.id==='second-salary').data.monthly_inputs_pending=true;
 const h=harness(generalActor,records),params={month,manager_key:baseActor.email};
 const automatic=await h.request('projects_manager_group_approve',{...params,items});assert.equal(automatic.status,200);assert.equal(automatic.body.submitted,0);assert.equal(automatic.body.blocked.length,2);
 const reviewed=await previewAndReview(h,items[0]);
 const result=await h.request('projects_manager_group_approve',{...params,items:[reviewed,items[1]]});
 assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.submitted,1,JSON.stringify(result));assert.equal(result.body.blocked.length,1);assert.equal(result.body.blocked[0].id,'second-salary');
 const row=h.db.record('salary');assert.equal(handoff.projectsBasketApproved(row,h.db.record('batch')),true);assert.equal(row.data.net,4000);assert.equal(row.data.cash_amount,1500);assert.equal(row.data.bank_amount,2500);assert.equal(row.data.individual_finance_sent_at,undefined);
 for(const id of ['second-salary','other-salary'])assert.deepEqual(h.db.record(id),records.find(r=>r.id===id));assert.equal(h.db.audit.at(-1).action,'payroll_manager_group_approve');
});
test('direct general manager group can stage and reject only its own salaries and a rejected salary requires individual review',async()=>{
 const gm={...generalActor,email:roster.magdiGeneralManagerEmail};
 const {records,items}=preparedBulk(gm,false);
 for(const r of records.filter(r=>r.module==='employees'))Object.assign(r.data,{bank_amount:2500,payment_method:'mixed'});
 records.find(r=>r.id==='salary').data.split_confirmed=false;
 const h=harness(gm,records),group={month,manager_key:gm.email};
 const reviewed=await previewAndReview(h,items[0]);const stage=await h.request('projects_manager_group_approve',{...group,items:[reviewed]});assert.equal(stage.status,200,JSON.stringify(stage));assert.equal(stage.body.submitted,1,JSON.stringify(stage));
 const reject=await h.request('projects_manager_group_reject',{...group,items:[items[1]],note:'راجع الاستحقاقات'});assert.equal(reject.status,200,JSON.stringify(reject));assert.equal(reject.body.submitted,1);
 const row=h.db.record('second-salary');assert.equal(row.data.projects_manager_review_reject_note,'راجع الاستحقاقات');assert.equal(row.data.split_confirmed,false);assert.equal(row.data.net,4000);assert.equal(row.data.individual_finance_sent_at,undefined);
 const retry=await h.request('projects_manager_group_approve',{...group,items:[{...items[1],revision:8}]});assert.equal(retry.status,200,JSON.stringify(retry));assert.equal(retry.body.submitted,0);assert.equal(retry.body.blocked.length,1);
 await expectDenied(h,'projects_manager_group_approve',{...group,items:[{...items[0],revision:13}]},409);
 await expectDenied(h,'projects_manager_group_approve',{...group,items:[{row_id:'other-salary',batch_id:'batch',batch_revision:7,revision:13}]},409);
});
test('manager group decisions deny another manager, stale selection, missing reason and unprivileged actors atomically',async()=>{
 const {records,items}=preparedBulk(generalActor,true);records.find(r=>r.id==='second-salary').data.manager_projects_sent_by='other@example.invalid';
 const group={month,manager_key:baseActor.email};
 for(const action of ['projects_manager_group_approve','projects_manager_group_reject']){
  const args={...group,items,note:'راجع السجل'};
  await expectDenied(harness(generalActor,records),action,args,409);
  await expectDenied(harness(generalActor,records),action,{...args,items:[{...items[0],revision:10}]},409);
  await expectDenied(harness(generalDirector,records),action,args,403);
  const failure=harness(generalActor,records,{auditFailure:true});await expectDenied(failure,action,{...args,items:[items[0]]},400);assert.ok(failure.db.rollbacks>0);
 }
 const h=harness(generalActor,records);
 await expectDenied(h,'projects_manager_group_reject',{...group,items:[items[0]],note:''},400);
 const reject=await h.request('projects_manager_group_reject',{...group,items:[items[0]],note:'راجعه مجدداً'});
 assert.equal(reject.status,200,JSON.stringify(reject));const row=h.db.record('salary');assert.equal(row.data.manager_projects_return_to,baseActor.email);assert.equal(row.data.manager_projects_return_note,'راجعه مجدداً');assert.equal(row.data.manager_projects_sent_at,null);assert.equal(row.data.split_confirmed,false);assert.equal(row.data.net,4000);assert.deepEqual(h.db.record('second-salary'),records.find(r=>r.id==='second-salary'));
});

test('payroll preview receipt is bound to actor, employee, row, batch and their revisions; no money changes on viewing',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 for(const r of records.filter(r=>r.module==='payroll')){delete r.data.projects_preview_reviewed_at;r.data.split_confirmed=false;}
 for(const r of records.filter(r=>r.module==='employees'))Object.assign(r.data,{bank_amount:2500,payment_method:'mixed'});
 const h=harness(generalActor,records),item=items[0];
 const before=h.db.records(),open=await h.request('review_preview_open',{...item,kind:'projects'});assert.equal(open.status,200,JSON.stringify(open));assert.equal(open.body.preview.salary.net,4000);assert.equal(open.body.preview.employee.basic,3000);assert.deepEqual(h.db.records(),before);assert.equal(h.db.audit.length,0);
 const confirm={...item,kind:'projects',confirm_review:true};
 await expectDenied(h,'review_preview_confirm',confirm,409);
 await expectDenied(h,'review_preview_confirm',{...confirm,preview_receipt:{...open.body.receipt,signature:'0'.repeat(64)}},409);
 await expectDenied(h,'review_preview_confirm',{...confirm,preview_receipt:{...open.body.receipt,time:0}},409);
 await expectDenied(h,'review_preview_confirm',{...items[1],kind:'projects',confirm_review:true,preview_receipt:open.body.receipt},409);
 await expectDenied(harness({...generalActor,email:'another-admin@example.invalid'},records),'review_preview_confirm',{...confirm,preview_receipt:open.body.receipt},409);
 const changed=clone(records);changed.find(r=>r.id==='worker').revision++;
 await expectDenied(harness(generalActor,changed),'review_preview_confirm',{...confirm,preview_receipt:open.body.receipt},409);
 const reviewed=await h.request('review_preview_confirm',{...confirm,preview_receipt:open.body.receipt});assert.equal(reviewed.status,200,JSON.stringify(reviewed));
 const row=h.db.record('salary');assert.equal(row.revision,12);assert.equal(handoff.projectsPreviewReviewed(row,h.db.record('batch'),h.db.record('worker')),true);
 for(const key of ['salary','basic','housing','transport','net','cash_amount','bank_amount','advance_allocations','cost_allocations'])assert.deepEqual(row.data[key],before.find(r=>r.id===row.id).data[key]);
 assert.deepEqual(h.db.record('second-salary'),before.find(r=>r.id==='second-salary'));assert.equal(row.data.projects_basket_approved_at,undefined);assert.equal(row.data.individual_finance_sent_at,undefined);
 await expectDenied(h,'review_preview_confirm',{...confirm,revision:12,preview_receipt:open.body.receipt},409);
 const revisedMaster=h.db.record('worker');revisedMaster.revision++;h.db.replace(revisedMaster);
 const group=await h.request('projects_manager_group_approve',{month,manager_key:baseActor.email,items:[{...item,revision:12}]});assert.equal(group.status,200);assert.equal(group.body.submitted,0);assert.equal(group.body.blocked.length,1);
});
test('assigned manager must open own employee payroll before review, and cannot preview another manager or use projects confirmation',async()=>{
 const h=harness(baseActor),item={batch_id:'batch',batch_revision:7,row_id:'salary',revision:11};
 await expectDenied(h,'manager_review_employee',{...item,preview_receipt:null},409);
 await expectDenied(h,'review_preview_open',{...item,kind:'projects'},403);
 await expectDenied(h,'review_preview_open',{...item,row_id:'other-salary',revision:13,kind:'manager'},403);
 const open=await h.request('review_preview_open',{...item,kind:'manager'});assert.equal(open.status,200,JSON.stringify(open));
 await expectDenied(h,'manager_review_employee',{...item,preview_receipt:{...open.body.receipt,signature:'0'.repeat(64)}},409);
 assert.equal((await h.request('manager_review_employee',{...item,preview_receipt:open.body.receipt})).status,200);
 assert.equal((await h.request('manager_submit_employee')).status,200);
});
test('unviewed direct salary cannot enter basket; a viewed selected mix is staged but only explicit dispatch reaches Finance',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 for(const r of records.filter(r=>r.module==='payroll'))delete r.data.projects_preview_reviewed_at;
 const direct=records.find(r=>r.id==='second-salary');delete direct.data.manager_projects_sent_at;delete direct.data.manager_projects_sent_by;delete direct.data.manager_projects_sent_revision;
 const h=harness(generalActor,records);
 await expectDenied(h,'projects_stage_selected',{month,items},409);
 await expectDenied(h,'projects_basket_send_finance',{month,items},409);
 const first=await previewAndReview(h,items[0]);
 await expectDenied(h,'projects_stage_selected',{month,items:[first,items[1]]},409);
 const second=await previewAndReview(h,items[1]);
 const stage=await h.request('projects_stage_selected',{month,items:[first,second]});assert.equal(stage.status,200,JSON.stringify(stage));assert.equal(stage.body.submitted,2);
 for(const item of items){const row=h.db.record(item.row_id);assert.equal(handoff.projectsBasketApproved(row,h.db.record(item.batch_id)),true);assert.equal(row.data.individual_finance_sent_at,undefined);}
 const send=await h.request('projects_basket_send_finance',{month,items:[{...first,revision:first.revision+1}]});assert.equal(send.status,200,JSON.stringify(send));assert.equal(send.body.submitted,1);
 assert.ok(h.db.record(first.row_id).data.individual_finance_sent_at);assert.equal(h.db.record(second.row_id).data.individual_finance_sent_at,undefined);
});

test('operational group toolbar starts preview at zero reviewed and stages only after explicit second approval',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 for(const r of records.filter(r=>r.module==='payroll')){delete r.data.projects_preview_reviewed_at;r.data.split_confirmed=false;}
 for(const r of records.filter(r=>r.module==='employees'))Object.assign(r.data,{bank_amount:2500,payment_method:'mixed'});
 const {dispatchPayrollSelection,payrollSelectionKey}=await import('../lib/manager-actions.mjs');
 const h=harness(generalActor,records),otherBefore=h.db.record('other-salary');
 let current=items.map(item=>h.db.record(item.row_id)),selected=current.map(payrollSelectionKey),reviewedCount=0,stageCount=0;
 const ready=row=>handoff.projectsPreviewReviewed(row,h.db.record(row.data.batch_id),h.db.record(row.data.employee_id));
 const preview=async keys=>{assert.equal(keys.length,2);for(const item of items){const before=h.db.record(item.row_id);const opened=await h.request('review_preview_open',{...item,kind:'projects'});assert.equal(opened.status,200,JSON.stringify(opened));assert.deepEqual(h.db.record(item.row_id),before);assert.ok(opened.body.preview.employee);const result=await h.request('review_preview_confirm',{...item,kind:'projects',confirm_review:true,preview_receipt:opened.body.receipt});assert.equal(result.status,200,JSON.stringify(result));reviewedCount++;const saved=h.db.record(item.row_id);selected=selected.map(key=>key===payrollSelectionKey(before)?payrollSelectionKey(saved):key);assert.equal(saved.data.individual_finance_sent_at,undefined);assert.equal(saved.data.projects_basket_approved_at,undefined);}current=items.map(item=>h.db.record(item.row_id));};
 const approve=async keys=>{stageCount++;assert.deepEqual(keys,selected);const result=await h.request('projects_manager_group_approve',{month,manager_key:baseActor.email,items:current.map(row=>({...items.find(item=>item.row_id===row.id),revision:row.revision}))});assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.submitted,2);};
 assert.equal(current.filter(ready).length,0);
 await dispatchPayrollSelection(current,ready,false,preview,approve);assert.equal(reviewedCount,2);assert.equal(stageCount,0);assert.equal(current.filter(ready).length,2);
 await dispatchPayrollSelection(current,ready,false,preview,approve);assert.equal(stageCount,1);
 for(const item of items){const row=h.db.record(item.row_id);assert.ok(handoff.projectsBasketApproved(row,h.db.record(item.batch_id)));assert.equal(row.data.net,4000);assert.equal(row.data.individual_finance_sent_at,undefined);assert.equal(row.data.paid_at,undefined);}
 assert.deepEqual(h.db.record('other-salary'),otherBefore);
});

test('group preview loads both actual server receipts before review, then separately stages selected salaries',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 for(const r of records.filter(r=>r.module==='payroll')){delete r.data.projects_preview_reviewed_at;r.data.split_confirmed=false;}
 for(const r of records.filter(r=>r.module==='employees'))Object.assign(r.data,{bank_amount:2500,payment_method:'mixed'});
 const {loadPayrollPreviewPool,groupReviewCandidates,reviewItemPayload}=await import('../lib/payroll-group-preview.mjs');
 const h=harness(generalActor,records),before=h.db.records(),otherBefore=h.db.record('other-salary'),entries={};
 const queue={kind:'projects',group:true,items};
 await loadPayrollPreviewPool(items,async item=>{const opened=await h.request('review_preview_open',{...reviewItemPayload(item),kind:'projects'});assert.equal(opened.status,200,JSON.stringify(opened));return opened.body;},(item,result)=>entries[item.row_id]=result);
 assert.equal(Object.keys(entries).length,2);
 assert.ok(items.every(item=>entries[item.row_id].preview&&entries[item.row_id].receipt));
 assert.deepEqual(h.db.records(),before);
 const selected=groupReviewCandidates(queue,entries,items.map(item=>item.row_id));
 assert.equal(selected.length,2);
 const reviewed=[];
 for(const item of selected){
  const confirm=await h.request('review_preview_confirm',{...reviewItemPayload(item),kind:'projects',preview_receipt:entries[item.row_id].receipt,confirm_review:true,confirm:true});
  assert.equal(confirm.status,200,JSON.stringify(confirm));
  reviewed.push({...item,revision:confirm.body.revision});
  const r=h.db.record(item.row_id);assert.equal(r.data.projects_basket_approved_at,undefined);assert.equal(r.data.individual_finance_sent_at,undefined);
 }
 const stage=await h.request('projects_stage_selected',{month,items:reviewed});assert.equal(stage.status,200,JSON.stringify(stage));assert.equal(stage.body.submitted,2);
 for(const item of items){const r=h.db.record(item.row_id);assert.ok(handoff.projectsBasketApproved(r,h.db.record(item.batch_id)));assert.equal(r.data.individual_finance_sent_at,undefined);assert.equal(r.data.paid_at,undefined);}
 assert.deepEqual(h.db.record('other-salary'),otherBefore);
});

function projectSyncFixture(){
 const {records,items}=preparedBulk(generalActor,true);
 for(const item of items){
  const row=records.find(r=>r.id===item.row_id),master=records.find(r=>r.id===row.data.employee_id);
  Object.assign(master.data,{salary:3700,basic:2405,housing:925,transport:370,bank_amount:3700,payment_method:'bank'});
  Object.assign(row.data,{project_id:master.data.project_id,salary:3700,basic:2405,housing:925,transport:370,net:3700,cash_amount:0,bank_amount:3700,split_confirmed:false,needs_review:true,review_reason:'تغير مشروع الموظف؛ يلزم إعادة المراجعة؛ تغير تخصيص مشاريع الموظف؛ يلزم إعادة المراجعة؛ تغير تخصيص مشاريع الموظف؛ يلزم إعادة المراجعة'});
  delete row.data.projects_preview_reviewed_at;
 }
 records.find(r=>r.id===items[1].row_id).data.review_reason='تم ربط المشروع المركزي؛ يلزم إعادة المراجعة';
 return {records,items};
}
test('project assignment synchronization notices matching the reported 3700 bank-only salary can be acknowledged together; amounts and allocations unchanged',async()=>{
 const {records,items}=projectSyncFixture(),h=harness(generalActor,records),revised=[];
 for(const item of items){
  const before=h.db.record(item.row_id),open=await h.request('review_preview_open',{...item,kind:'projects'});
  assert.equal(open.status,200,JSON.stringify(open));
  assert.equal(open.body.preview.salary.net,3700);assert.deepEqual(h.db.record(item.row_id),before);
  const reviewed=await h.request('review_preview_confirm',{...item,kind:'projects',confirm_review:true,preview_receipt:open.body.receipt});
  assert.equal(reviewed.status,200,JSON.stringify(reviewed));
  const row=h.db.record(item.row_id);assert.equal(row.data.needs_review,false);assert.equal(row.data.split_confirmed,true);
  assert.ok(row.data.review_notice_resolved_at);
  for(const k of ['salary','basic','housing','transport','net','cash_amount','bank_amount','project_id','cost_project_id','cost_allocations','review_reason'])assert.deepEqual(row.data[k],before.data[k]);
  assert.equal(row.data.projects_basket_approved_at,undefined);assert.equal(row.data.individual_finance_sent_at,undefined);
  revised.push({...item,revision:reviewed.body.revision});
 }
 const stage=await h.request('projects_stage_selected',{month,items:revised});
 assert.equal(stage.status,200,JSON.stringify(stage));assert.equal(stage.body.submitted,2);
 for(const item of items){const row=h.db.record(item.row_id);assert.equal(row.data.net,3700);assert.ok(handoff.projectsBasketApproved(row,h.db.record(item.batch_id)));assert.equal(row.data.individual_finance_sent_at,undefined);}
 assert.deepEqual(h.db.record('other-salary'),records.find(r=>r.id==='other-salary'));
});
test('project synchronization notices do not bypass real exceptions, invalid historical assignment, financial mismatch or pending inputs',async()=>{
 for(const [mutate,expected] of [
  [(row)=>row.data.review_reason+='؛ خصم غير موثق',/خصم غير موثق/],
  [(row)=>row.data.project_id='old-project',/راجع المشروع الأساسي للموظف/],
  [(row,master)=>{row.data.employee_allocation_inherited=true;row.data.cost_allocations=[{project_id:master.data.project_id,percent:50}]},/100%/],
  [(row)=>{row.data.bank_amount=3600;row.data.cash_amount=100},/توزيع الصرف مختلف/],
  [(row)=>{row.data.net=3600;row.data.cash_amount=0;row.data.bank_amount=3600},/توزيع الصرف مختلف|صافي الراتب/],
  [(row)=>row.data.monthly_inputs_pending=true,/مزامنة/],
  [(row)=>row.data.basic=2305,/اختلاف الراتب/],
 ]){
  const {records,items}=projectSyncFixture(),item=items[0],row=records.find(r=>r.id===item.row_id),master=records.find(r=>r.id===row.data.employee_id);mutate(row,master);
  const h=harness(generalActor,records),before=h.db.records(),open=await h.request('review_preview_open',{...item,kind:'projects'});
  assert.equal(open.status,200,JSON.stringify(open));
  const result=await h.request('review_preview_confirm',{...item,kind:'projects',confirm_review:true,preview_receipt:open.body.receipt});
  assert.notEqual(result.status,200,JSON.stringify(result));assert.match(result.body.error,expected);assert.deepEqual(h.db.records(),before);
 }
});

async function combinedReceipts(h,items){
 const opened=await Promise.all(items.map(item=>h.request('review_preview_open',{...item,kind:'projects'})));
 opened.forEach(result=>assert.equal(result.status,200,JSON.stringify(result)));
 return items.map((item,i)=>({...item,preview_receipt:opened[i].body.receipt}));
}
test('one explicit combined request approves all selected rows across companies; no sequential review or finance dispatch',async()=>{
 const {records,items}=projectSyncFixture(),h=harness(generalActor,records),before=h.db.records();
 const selected=await combinedReceipts(h,items);
 assert.deepEqual(h.db.records(),before);
 assert.equal(h.db.readTransactions,items.length);assert.equal(h.db.transactions,0);
 assert.ok(h.db.queries.some(q=>q.sql.includes("AND id IN (?,?)")));
 const transactions=h.db.transactions,queryStart=h.db.queries.length;
 const result=await h.request('projects_review_stage_selected',{month,manager_key:baseActor.email,items:selected,confirm_review:true});
 assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.submitted,2);
 assert.equal(h.db.transactions-transactions,1);assert.equal(h.db.audit.length,2);
 assert.ok(!h.db.queries.slice(queryStart).some(q=>q.sql==="SELECT * FROM records WHERE id=? AND module='employees'"||q.sql==="SELECT company,data FROM records WHERE id=? AND module='projects'"));
 for(const item of items){
  const row=h.db.record(item.row_id),old=before.find(r=>r.id===item.row_id);
  assert.equal(row.revision,item.revision+1);
  assert.equal(row.data.projects_preview_reviewed_revision,row.revision);
  assert.equal(row.data.projects_basket_revision,row.revision);
  assert.equal(handoff.projectsBasketApproved(row,h.db.record(item.batch_id)),true);
  for(const k of ['net','cash_amount','bank_amount','salary','cost_allocations','project_id'])assert.deepEqual(row.data[k],old.data[k]);
  assert.equal(row.data.individual_finance_sent_at,undefined);assert.equal(row.data.paid_at,undefined);
 }
 assert.deepEqual(h.db.record('other-salary'),before.find(r=>r.id==='other-salary'));
 assert.ok(h.db.audit.every(r=>r.action==='payroll_projects_visual_review_stage'));
});
test('combined approval refuses an entire selected group if one receipt is stale or one salary has unresolved exception',async()=>{
 for(const mutate of ['invalid receipt','pending inputs','wrong manager','revision']){
  const {records,items}=projectSyncFixture(),second=records.find(r=>r.id===items[1].row_id);
  if(mutate==='pending inputs')second.data.monthly_inputs_pending=true;
  if(mutate==='wrong manager')second.data.manager_projects_sent_by='other@example.invalid';
  const h=harness(generalActor,records),selected=await combinedReceipts(h,items);
  if(mutate==='invalid receipt')selected[1].preview_receipt.signature='0'.repeat(64);
  if(mutate==='revision')selected[1].revision--;
  const before=h.db.records();
  const result=await h.request('projects_review_stage_selected',{month,manager_key:baseActor.email,items:selected,confirm_review:true});
  assert.equal(result.status,409,JSON.stringify(result));assert.deepEqual(h.db.records(),before);assert.equal(h.db.audit.length,0);
  if(['invalid receipt','pending inputs'].includes(mutate))assert.equal(result.body.blocked[0].id,second.id);
 }
});
test('combined endpoint denies restricted actors and missing explicit consent; exact selected rows only',async()=>{
 const {records,items}=preparedBulk(generalActor,true),h=harness(generalActor,records);
 const selected=await combinedReceipts(h,items);
 await expectDenied(h,'projects_review_stage_selected',{month,items:selected},403);
 await expectDenied(harness(generalDirector,records),'projects_review_stage_selected',{month,items:selected,confirm_review:true},403);
 await expectDenied(harness(baseActor,records),'projects_review_stage_selected',{month,items:selected,confirm_review:true},403);
 const result=await h.request('projects_review_stage_selected',{month,items:[selected[0]],confirm_review:true});
 assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.submitted,1);
 assert.deepEqual(h.db.record(items[1].row_id),records.find(r=>r.id===items[1].row_id));
});
test('the requested nine selected salaries are approved in a single backend transaction with nine distinct audit entries',async()=>{
 const {records,items}=projectSyncFixture();
 const template=records.find(r=>r.id===items[0].row_id),master=records.find(r=>r.id===template.data.employee_id);
 for(let i=2;i<9;i++){
  const emp={...clone(master),id:'bulk-employee-'+i},salary={...clone(template),id:'bulk-salary-'+i};
  salary.data.employee_id=emp.id;records.push(emp,salary);items.push({batch_id:items[0].batch_id,batch_revision:items[0].batch_revision,row_id:salary.id,revision:salary.revision});
 }
 const h=harness(generalActor,records),selected=await combinedReceipts(h,items),before=h.db.transactions;
 const response=await h.request('projects_review_stage_selected',{month,manager_key:baseActor.email,items:selected,confirm_review:true});
 assert.equal(response.status,200,JSON.stringify(response));assert.equal(response.body.submitted,9);assert.equal(h.db.transactions-before,1);
 assert.equal(h.db.audit.length,9);
 assert.ok(items.every(item=>handoff.projectsBasketApproved(h.db.record(item.row_id),h.db.record(item.batch_id))));
 assert.ok(items.every(item=>!h.db.record(item.row_id).data.individual_finance_sent_at));
});

test('scheduled advance uses cash first then bank, and bank-only salary is reviewable and staged',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 const row=records.find(r=>r.id==='salary'),worker=records.find(r=>r.id===row.data.employee_id);
 Object.assign(worker.data,{salary:9000,basic:5850,housing:2250,transport:900,bank_amount:9000,cash_amount:0,payment_method:'bank'});
 Object.assign(row.data,{salary:9000,basic:5850,housing:2250,transport:900,net:8500,advance_deduction:500,advance_allocations:[{advance_id:'test-loan',amount:500}],bank_amount:8500,cash_amount:0,method:'bank'});
 records.push({id:'test-loan',module:'advances',company,status:'paid',revision:1,data:{employee_id:worker.id,amount:3000,paid_at:'2026-12-06T00:00:00Z',first_month:month,installments:6,monthly_deduction:500}});
 const h=harness(generalActor,records);
 assert.equal(bankAfterAdvance(9000,8500,500),8500);
 assert.equal(bankAfterAdvance(8800,8500,500),8500);
 assert.equal(bankAfterAdvance(8000,8500,500),8000);
 const stage=await h.request('projects_stage_selected',{month,items:[items[0]]});
 assert.equal(stage.status,200,JSON.stringify(stage));
 assert.equal(h.db.record('salary').data.net,8500);
 assert.equal(h.db.record('salary').data.bank_amount,8500);
 assert.equal(h.db.record('salary').data.advance_deduction,500);
 assert.equal(h.db.record('salary').data.paid_at,undefined);
});

test('dual-role finance manager: enabling only monthly submission opens own review/send across the same scoped API, not projects approval',async()=>{
 const old={...actors.find(([label])=>label==='linked finance manager')[1],companies:'*',projects:'*',permissions:{...permissions,'monthly_submit:approve':false,'payroll:pay':true,'payroll_batches:pay':true}};
 const enabled={...old,permissions:{...old.permissions,'monthly_submit:approve':true}};
 const denied=harness(old);
 await expectDenied(denied,'review_preview_open',{batch_revision:7,kind:'manager'},403);
 const h=harness(enabled),before=h.db.records();
 assert.equal(modules.permission(enabled,'payroll','pay'),modules.permission(old,'payroll','pay'));
 assert.equal(modules.permission(enabled,'payroll_batches','pay'),modules.permission(old,'payroll_batches','pay'));
 await expectDenied(h,'review_preview_open',{batch_revision:7,kind:'manager',row_id:'other-salary',revision:13},403);
 const open=await h.request('review_preview_open',{batch_revision:7,kind:'manager'});assert.equal(open.status,200,JSON.stringify(open));
 const review=await h.request('manager_review_employee',{batch_revision:7,preview_receipt:open.body.receipt});assert.equal(review.status,200,JSON.stringify(review));
 const send=await h.request('manager_bulk_submit',{month,items:[{batch_id:'batch',row_id:'salary',revision:12}],confirm:true});assert.equal(send.status,200,JSON.stringify(send));assert.equal(send.body.submitted,1);
 const saved=h.db.record('salary');assert.equal(saved.data.manager_projects_sent_by,enabled.email);assert.equal(saved.data.individual_finance_sent_at,undefined);assert.equal(saved.data.paid_at,undefined);
 assert.deepEqual(withoutHandoff(saved.data),before.find(r=>r.id==='salary').data);
 assert.deepEqual(h.db.record('other-salary'),before.find(r=>r.id==='other-salary'));
 await expectDenied(h,'projects_stage_selected',{month,items:[{batch_id:'batch',row_id:'salary',revision:saved.revision,batch_revision:7}]},403);
});

test('ended approved leave holds even active bank-only employee; a real completed return releases it',()=>{
 const {payrollReturnHold,payrollReturnHoldIndex,payrollRowReturnHold}=returnToWork;
 const e={id:'e',module:'employees',data:{employment_status:'active'}};
 const leave={id:'l',module:'leave',status:'approved',data:{employee_id:'e',start:'2026-12-05',end:'2026-12-10',expected_return:'2026-12-11',leave_type:'sick'}};
 const records=[leave]; const today='2026-12-21';
 assert.equal(payrollReturnHold(records,'e','2026-12',today)?.leave_id,'l');
 assert.equal(payrollReturnHold(records,'e','2026-11',today),null);
 assert.equal(payrollReturnHold(records,'e','2026-12','2026-12-10'),null);
 for(const status of ['draft','project_manager','projects_director','hr','rejected','cancelled']){
  assert.equal(payrollReturnHold([{...leave,status}],'e','2026-12',today),null);
 }
 for(const type of ['annual','unpaid','sick','annual_personal_day','umrah','other']){
  assert.ok(payrollReturnHold([{...leave,data:{...leave.data,leave_type:type}}],'e','2026-12',today));
 }
 const ret={id:'r',module:'returns',status:'completed',data:{leave_id:'l',employee_id:'e',actual_return:'2026-12-11'}};
 assert.equal(payrollReturnHold([...records,{...ret,status:'draft'}],'e','2026-12',today)?.leave_id,'l');
 assert.equal(payrollReturnHold([...records,{...ret,data:{...ret.data,employee_id:'different'}}],'e','2026-12',today)?.leave_id,'l');
 assert.equal(payrollReturnHold([...records,{...ret,data:{...ret.data,_deleted:true}}],'e','2026-12',today)?.leave_id,'l');
 assert.equal(payrollReturnHold([...records,ret],'e','2026-12',today),null);
 const row={status:'draft',data:{employee_id:e.id,month:'2026-12',net:9000}};
 const holds=payrollReturnHoldIndex(records,today);
 assert.ok(payrollRowReturnHold(row,{status:'draft'},holds));
 assert.equal(payrollRowReturnHold(row,{status:'paid'},holds),null);
 assert.equal(payrollRowReturnHold({...row,status:'paid'},{status:'draft'},holds),null);
 assert.equal(paidLeave.eligibleForPayroll({...e,payroll_return_hold:holds.get('e')},new Set(),[],'2026-12'),false);
 assert.equal(paidLeave.eligibleForPayroll({...e,payroll_return_hold:null},new Set(),[],'2026-12'),true);
});
test('a held salary cannot be previewed, staged or sent to finance even with a stale basket; other selected salaries remain available',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 const row=records.find(r=>r.id==='salary');
 const ended={id:'pending-return',module:'leave',company,status:'approved',revision:1,data:{employee_id:row.data.employee_id,leave_type:'sick',start:'2026-12-01',end:'2026-12-02',expected_return:'2026-12-03'}};
 const h=harness(generalActor,[...records,ended]);
 const blocked=await h.request('review_preview_open',{...items[0],kind:'projects',review_kind:'projects'});
 assert.equal(blocked.status,409,JSON.stringify(blocked));assert.match(blocked.body.error,/المباشرة/);
 const stage=await h.request('projects_stage_selected',{month,items:[items[0]]});
 assert.ok([400,409].includes(stage.status),JSON.stringify(stage));assert.match(stage.body.error,/المباشرة/);
 const other=await h.request('projects_stage_selected',{month,items:[items[1]]});
 assert.equal(other.status,200,JSON.stringify(other));
 assert.deepEqual(h.db.record('salary'),row);
 const completed={id:'recorded-return',module:'returns',company,status:'completed',revision:1,data:{employee_id:row.data.employee_id,leave_id:ended.id,actual_return:'2026-12-03'}};
 const released=harness(generalActor,[...records,ended,completed]);
 const allowed=await released.request('projects_stage_selected',{month,items:[items[0]]});
 assert.equal(allowed.status,200,JSON.stringify(allowed));
 const beforeHold=harness(generalActor,records);
 const approved=await beforeHold.request('projects_stage_selected',{month,items:[items[0]]});
 assert.equal(approved.status,200,JSON.stringify(approved));
 const stagedRow=beforeHold.db.record('salary');
 const stale=harness(generalActor,[...beforeHold.db.records(),ended]);
 const dispatch=await stale.request('projects_basket_send_finance',{month,items:[{...items[0],revision:stagedRow.revision}]});
 assert.ok([400,409].includes(dispatch.status),JSON.stringify(dispatch));assert.match(dispatch.body.error,/المباشرة/);
 assert.deepEqual(stale.db.record('salary'),stagedRow);
});

test('unscheduled advance: only disbursed own manual balances are selected, after scheduled installments, once',()=>{
 const loan=(id,data,status='paid')=>({id,status,data:{employee_id:'worker',paid_at:'2026-12-02',amount:1000,schedule_mode:'manual',...data}});
 const context={loans:[loan('auto',{schedule_mode:'auto',installments:5,monthly_deduction:200}),loan('manual-a',{paid_at:'2026-12-01'}),loan('manual-b',{}),loan('other',{employee_id:'other-worker'}),loan('future',{paid_at:'2027-01-01'}),loan('not-paid',{},'approved'),loan('deleted',{_deleted:true})],sums:new Map([['manual-a',80000],['manual-b',90000]])};
 assert.deepEqual(calculatePayrollAdvances(context,'worker',month,100000,250),[{advance_id:'auto',amount:200},{advance_id:'manual-a',amount:200},{advance_id:'manual-b',amount:50}]);
 assert.deepEqual(calculatePayrollAdvances(context,'worker',month,100000,0),[{advance_id:'auto',amount:200}]);
 assert.throws(()=>calculatePayrollAdvances(context,'worker',month,100000,301),/الرصيد المتبقي/);
 assert.throws(()=>calculatePayrollAdvances(context,'worker',month,40000,250),/مستحق الراتب/);
 for(const bad of [-1,0.001,Infinity,'bad'])assert.throws(()=>calculatePayrollAdvances(context,'worker',month,100000,bad),/غير صالح/);
 const paidContext={...context,sums:new Map([['manual-a',100000],['manual-b',95000]])};
 assert.throws(()=>calculatePayrollAdvances(paidContext,'worker',month,100000,250),/الرصيد المتبقي/);
});
test('manager salary window is visible with salary view but no monthly edit grant; only deduction grant allows manual advance',()=>{
 assert.equal(monthlyInputs.managerPayrollMonthlyViewAccess(baseActor,modules.permission),true);
 assert.deepEqual(monthlyInputs.managerPayrollMonthlyEditKeys(baseActor,modules.permission),[]);
 const actor={...baseActor,permissions:{...baseActor.permissions,'monthly_deductions:edit':true}};
 assert.deepEqual(monthlyInputs.managerPayrollMonthlyEditKeys(actor,modules.permission),['deductions','unscheduled_advance_deduction']);
 assert.equal(monthlyInputs.managerPayrollMonthlyViewAccess({...actor,is_active:false},modules.permission),false);
 assert.equal(monthlyInputs.managerPayrollMonthlyViewAccess({...actor,permissions:{...actor.permissions,'salary_data:view':false}},modules.permission),false);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/cycleManagerWindowOpen\(row\).*\?'view'/s);
 assert.match(ui,/row\.assigned_for_review===true&&managerPayrollMonthlyViewAccess/);
 assert.match(ui,/if\(!cycleEdit\|\|cycleEdit\.readOnly\)return/);
});
test('real monthly update saves a one-off advance without creating repayment, preserves it during later edits and previews',async()=>{
 const actor={...monthlyActor(baseActor),permissions:{...monthlyActor(baseActor).permissions,'monthly_deductions:edit':true}};
 const records=monthlyFixture(actor);
 records.push({id:'manual-paid',module:'advances',company,status:'paid',revision:1,data:{employee_id:'worker',amount:800,schedule_mode:'manual',paid_at:'2026-12-01T00:00:00Z'}});
 const h=monthlyHarness(actor,records);
 await expectDenied(monthlyHarness(monthlyActor(baseActor),records),'manager_update_employee',{data:{unscheduled_advance_deduction:100}});
 await expectDenied(h,'manager_update_employee',{data:{unscheduled_advance_deduction:801}});
 const before=h.db.records().filter(r=>r.id!=='salary');
 const response=await h.request('manager_update_employee',{data:{unscheduled_advance_deduction:300}});
 assert.equal(response.status,200,JSON.stringify(response));
 let saved=h.db.record('salary').data;
 assert.equal(saved.unscheduled_advance_deduction,300);
 assert.equal(saved.advance_deduction,500);
 assert.equal(saved.net,3575);
 assert.deepEqual(saved.advance_allocations,[{advance_id:'paid-advance',amount:200},{advance_id:'manual-paid',amount:300}]);
 assert.deepEqual(h.db.records().filter(r=>r.id!=='salary'),before);
 assert.equal((await h.request('manager_update_employee',{data:{overtime_hours:8}})).status,200);
 saved=h.db.record('salary').data;
 assert.equal(saved.unscheduled_advance_deduction,300);
 assert.equal(saved.advance_deduction,500);
 assert.equal(saved.net,3705);
 const open=await h.request('review_preview_open',{batch_revision:7,kind:'manager'});
 assert.equal(open.status,200,JSON.stringify(open));
 assert.equal(open.body.preview.salary.unscheduled_advance_deduction,300);
 assert.equal((await h.request('manager_review_employee')).status,200);
 assert.equal((await h.request('manager_submit_employee')).status,200);
 assert.equal(h.db.records().filter(r=>r.module==='repayments').length,0);
});

test('manual salary hold blocks every month and keeps unrelated leave holds after release',()=>{
 const e={id:'employee',module:'employees',status:'active',data:{employment_status:'active',salary_hold_active:true,salary_hold_at:'2026-12-21T08:00:00Z'}};
 const l={id:'leave',module:'leave',status:'approved',data:{employee_id:e.id,start:'2026-12-01',end:'2026-12-02'}};
 assert.equal(returnToWork.payrollReturnHold([e,l],e.id,'2026-11','2026-12-21').kind,'salary_stop');
 assert.equal(paidLeave.eligibleForPayroll(e,new Set(),[],'2026-12'),false);
 e.data.salary_hold_active=false;
 assert.equal(returnToWork.payrollReturnHold([e,l],e.id,'2026-12','2026-12-21').leave_id,l.id);
 assert.equal(returnToWork.payrollReturnHold([e],e.id,'2026-12','2026-12-21'),null);
 assert.equal(paidLeave.eligibleForPayroll(e,new Set(),[],'2026-12'),true);
});
test('salary hold action preserves employment and amounts, blocks managers, releases only explicitly',async()=>{
 const {records}=preparedBulk(generalActor);
 const row=records.find(r=>r.id==='salary'),employee=records.find(r=>r.id===row.data.employee_id);
 const held=harness(generalActor,records);
 const action={action:'set_employee_salary_hold',id:employee.id,revision:employee.revision,held:true};
 const source=between(erpSource,"if(body.action==='set_employee_salary_hold'){","if(body.action==='save_job_classification')");
 const invoke=(actor,db,body)=>compileBranch(source,{...erpContext(actor,db),hasFinanceChannelEvidence,body});
 const denied=harness(baseActor,records);
 await assert.rejects(invoke(baseActor,denied.db,action),/403/);assert.equal(denied.db.writes.length,0);
 const result=await invoke(generalActor,held.db,action);
 assert.equal(result.ok,true);
 const updated=held.db.record(employee.id);
 assert.equal(updated.data.salary_hold_active,true);
 assert.equal(updated.data.employment_status,employee.data.employment_status);
 assert.equal(updated.data.salary,employee.data.salary);
 assert.equal(held.db.record('salary').data.net,row.data.net);
 assert.equal(held.db.record('salary').data.projects_basket_approved_at,null);
 assert.equal(held.db.record('salary').data.needs_review,true);
 const release=await invoke(generalActor,held.db,{...action,revision:updated.revision,held:false});
 assert.equal(release.ok,true);assert.equal(held.db.record(employee.id).data.salary_hold_active,false);
 assert.equal(held.db.record(employee.id).data.employment_status,employee.data.employment_status);
});
test('manual salary hold blocks project approval and allows another employee',async()=>{
 const {records,items}=preparedBulk(generalActor);
 const row=records.find(r=>r.id==='salary'),employee=records.find(r=>r.id===row.data.employee_id);
 employee.data.salary_hold_active=true;
 const h=harness(generalActor,records);
 const blocked=await h.request('projects_stage_selected',{month,items:[items[0]]});
 assert.ok([400,409].includes(blocked.status),JSON.stringify(blocked));assert.match(blocked.body.error,/إيقاف الراتب/);
 assert.deepEqual(h.db.record('salary'),row);
 const other=await h.request('projects_stage_selected',{month,items:[items[1]]});
 assert.equal(other.status,200,JSON.stringify(other));
});

test('site change: an existing monthly payroll retains the historical project when staged and sent',async()=>{
 const {records,items}=preparedBulk(generalActor,true);
 const salary=records.find(r=>r.id==='salary');
 salary.data.project_id='other-project';salary.data.cost_project_id='other-project';
 salary.data.cost_allocations=[{project_id:'other-project',percent:100}];
 const h=harness(generalActor,records);
 const result=await h.request('projects_stage_selected',{month,items:[items[0]]});
 assert.equal(result.status,200,JSON.stringify(result));
 assert.equal(h.db.record('salary').data.project_id,'other-project');
 assert.equal(h.db.record('salary').data.cost_project_id,'other-project');
 assert.equal(h.db.record('salary').data.net,4000);
 const staged=h.db.record('salary');
 const send=await h.request('projects_basket_send_finance',{month,items:[{...items[0],revision:staged.revision}]});
 assert.equal(send.status,200,JSON.stringify(send));
 assert.equal(h.db.record('salary').data.project_id,'other-project');
 assert.equal(h.db.record('salary').data.net,4000);
});

// Regression: the same editable administrative data must be hydrated for both salary-view choices.
for(const role of ['project_manager','projects_director'])for(const salaryView of [true,false])test('manager employee profile projection and save, '+role+' salary view='+salaryView,async()=>{
 const actor={...baseActor,role,permissions:JSON.stringify({...permissions,'salary_data:view':salaryView,'manager_employee_profile:edit':true,'employees:view':true})};
 const records=fixture(actor);
 const master=records.find(r=>r.id==='worker');
 Object.assign(master.data,{phone:'111',home_phone:'222',email:'worker@example.invalid',identity:'example-id',job:'job',department:'department',nationality:'nationality',gender:'male',iqama_expiry:'2027-01-01',health_insurance_expiry:'2027-02-01',notes:'Administrative note',hire_date:'2026-01-01',contract_start:'2026-01-01',salary:4000,basic:3000,housing:600,transport:400,bank_amount:2500,cash_amount:1500,iban:'private-account',bank:'private-bank'});
 const db=database(records),source=between(erpSource,"if(body.action==='save_manager_employee_profile'){","if(body.action==='save_manager_assignment')");
 const result=await compileBranch(registerSource+'\nreturn rows;',erpContext(actor,db));
 const own=result.find(r=>r.id==='worker');assert.equal(own.can_edit_employee_profile,true);assert.equal(result.some(r=>r.id==='other-worker'),false);
 for(const k of ['phone','home_phone','email','identity','job','department','nationality','gender','iqama_expiry','health_insurance_expiry','notes','hire_date','contract_start'])assert.equal(own.data[k],master.data[k],k);
 for(const k of ['salary','basic','housing','transport','bank_amount','cash_amount','iban','bank'])assert.equal(own.data[k],undefined,k);
 const invoke=(body,u=actor)=>compileBranch(source,{...erpContext(u,db),body:{action:'save_manager_employee_profile',...body}});
 const changes={phone:'333',home_phone:'444',email:'updated@example.invalid',identity:'updated-id',notes:'Updated note',iqama_expiry:'2027-03-01'};
 assert.deepEqual(await invoke({id:'worker',revision:5,changes}),{ok:true});
 const saved=db.record('worker');
 for(const [key,value] of Object.entries(changes))assert.equal(saved.data[key],value,key);
 for(const k of ['salary','basic','housing','transport','bank_amount','cash_amount','iban','bank','project_id','hire_date','contract_start'])assert.equal(saved.data[k],master.data[k],k);
 for(const key of ['salary','basic','housing','transport','bank_amount','cash_amount','bank','iban','payment_method','cost_allocations','working_company','project_id','manager_email','salary_hold_active','manual_leave_entitlement','opening_leave'])await assert.rejects(invoke({id:'worker',revision:6,changes:{[key]:'unauthorized'}}),/حقول تعديل الموظف غير صالحة/);
 await assert.rejects(invoke({id:'other-worker',revision:6,changes:{phone:'555'}}),/403/);
 for(const key of ['employees:edit','manager_employee_profile:edit'])await assert.rejects(invoke({id:'worker',revision:6,changes:{phone:'555'}},{...actor,permissions:JSON.stringify({...JSON.parse(actor.permissions),[key]:false})}),/403/);
 assert.equal(db.record('worker').revision,6);
});

test('manager create and edit administrative employee: limited to assigned projects; pending finance blocks payroll',async()=>{
 for(const role of ['project_manager','projects_director']){
  const actor={...baseActor,role},records=fixture(actor),db=database(records);
  const createSource=between(erpSource,"if(body.action==='create_manager_employee_profile'){","if(body.action==='save_manager_employee_profile')");
  const editSource=between(erpSource,"if(body.action==='save_manager_employee_profile'){","if(body.action==='save_manager_assignment')");
  const body={action:'create_manager_employee_profile',company,project_id:'project',profile:{name:'موظف اختبار',job:'مهندس',identity:'111222333',email:'test@example.invalid',phone:'123'}};
  const invoke=(change={},u=actor)=>compileBranch(createSource,{...erpContext(u,db),employeeProjectCompanyMatches,body:{...body,...change}});
  await assert.rejects(invoke({profile:{...body.profile,salary:'5000'}}),/البيانات الإدارية فقط/);
  await assert.rejects(invoke({profile:{...body.profile,employment_status:'active'}}),/البيانات الإدارية فقط/);
  await assert.rejects(invoke({company:otherCompany}),/403/);
  await assert.rejects(invoke({project_id:'other-project'}),/المشاريع المخصصة/);
  await assert.rejects(invoke({}, {...actor,permissions:{...actor.permissions,'manager_employee_profile:create':false}}),/403/);
  await assert.rejects(invoke({}, {...actor,role:'employee'}),/403/);
  const result=await invoke(),employee=db.record(result.id);
  assert.equal(result.code,'70001');assert.equal(result.financial_review_pending,true);
  assert.equal(employee.data.employment_status,'needs_review');assert.equal(employee.data.manager_email,actor.email);
  assert.equal(employee.data.manager_profile_pending_finance,true);
  for(const key of ['salary','basic','housing','transport','bank_amount','cash_amount','iban'])assert.ok(!(key in employee.data),key);
  assert.equal(paidLeave.eligibleForPayroll({...employee,data:{...employee.data,employment_status:'active'}},new Set()),false);
  assert.equal(db.audit.at(-1).action,'manager_employee_profile_created');
  await assert.rejects(invoke(),/بنفس الهوية/);
  const edit=(changes)=>compileBranch(editSource,{...erpContext(actor,db),body:{action:'save_manager_employee_profile',id:result.id,revision:1,changes}});
  await assert.rejects(edit({employment_status:'active'}),/استكمال البيانات المالية/);
  await assert.rejects(edit({salary:'1000'}),/حقول تعديل الموظف غير صالحة/);
  assert.deepEqual(await edit({phone:'456'}),{ok:true});
  assert.equal(db.record(result.id).data.phone,'456');
 }
});

test('missing payroll enrollment lists only unregistered employees; batch add is atomic, scoped and leaves existing payroll intact',async()=>{
 const m=new Date(Date.now()+3*3600000).toISOString().slice(0,7);
 const records=fixture(generalActor).map(r=>({...r,data:{...r.data,...(r.data.month?{month:m}:{})}}));
 const make=(id,co=company,extra={})=>({id,module:'employees',company:co,status:'draft',revision:1,data:{name:id,code:id,working_company:co,employment_status:'active',salary:4000,basic:2600,housing:1000,transport:400,bank_amount:4000,...extra}});
 records.push(make('new-worker'),make('second-worker'),make('new-company-worker',otherCompany),make('held-worker',company,{salary_hold_active:true}),make('incomplete-worker',company,{manager_profile_pending_finance:true,employment_status:'needs_review'}),make('excluded-worker'),make('foreign-payroll'),make('zero-worker',company,{salary:0,basic:0,housing:0,transport:0}));
 records.push({id:'excluded-pay',module:'payroll',company,status:'draft',revision:1,data:{month:m,batch_id:'batch',employee_id:'excluded-worker',excluded:true}},{id:'foreign-pay',module:'payroll',company:otherCompany,status:'paid',revision:1,data:{month:m,batch_id:'foreign',employee_id:'foreign-payroll',paid_at:'2026-12-20'}});
 const h=harness(generalActor,records);
 const request={month:m,company:'__all__'};
 const list=await h.request('missing_employees_list',request);
 assert.equal(list.status,200,JSON.stringify(list));
 const rows=list.body.employees;
 assert.deepEqual(new Set(rows.filter(r=>r.can_add).map(r=>r.employee_id)),new Set(['new-worker','second-worker','new-company-worker']));
 assert.ok(rows.find(r=>r.employee_id==='held-worker')&&!rows.find(r=>r.employee_id==='held-worker').can_add);
 assert.ok(rows.find(r=>r.employee_id==='incomplete-worker')&&!rows.find(r=>r.employee_id==='incomplete-worker').can_add);
 assert.ok(!rows.some(r=>['excluded-worker','foreign-payroll','worker','other-worker'].includes(r.employee_id)));
 const items=rows.filter(r=>r.can_add).map(({employee_id,employee_revision,batch_id,batch_revision})=>({employee_id,employee_revision,batch_id,batch_revision}));
 const before=h.db.record('salary');
 const stale=await h.request('add_missing_employees',{...request,confirm:true,items:[{...items[0],employee_revision:99},...items.slice(1)]});
 assert.equal(stale.status,409);assert.deepEqual(h.db.record('salary'),before);
 const result=await h.request('add_missing_employees',{...request,confirm:true,items});
 assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.added,3);
 assert.deepEqual(h.db.record('salary'),before);
 assert.equal(h.db.record('batch').data.employee_count,4);
 const added=h.db.records().filter(r=>r.module==='payroll'&&items.some(x=>x.employee_id===r.data.employee_id));
 assert.equal(added.length,3);
 for(const r of added){assert.equal(r.status,'draft');assert.equal(r.data.split_confirmed,false);assert.equal(r.data.net,4000);assert.equal(r.data.manager_reviewed,false);}
 assert.equal(h.db.audit.filter(a=>a.action==='payroll_employee_add_missing').length,3);
 assert.equal((await h.request('add_missing_employees',{...request,confirm:true,items})).status,409);
 assert.equal((await h.request('missing_employees_list',request)).body.employees.filter(r=>r.can_add).length,0);
 const restricted=harness(baseActor,records);
 assert.equal((await restricted.request('missing_employees_list',request)).status,403);
 const rollback=harness(generalActor,records,{auditFailure:true});
 assert.equal((await rollback.request('add_missing_employees',{...request,confirm:true,items})).status,400);
 assert.equal(rollback.db.rollbacks,1);assert.deepEqual(rollback.db.records(),records);
 const closed=harness(generalActor,records.map(r=>r.id==='batch'?{...r,status:'paid'}:r));
 const blocked=await closed.request('missing_employees_list',request);
 assert.equal(blocked.body.employees.find(r=>r.employee_id==='new-worker').can_add,false);
});


test('bank-only salary with approved scheduled installment is reviewed and staged with the reduced bank amount; a missing deduction is rejected',async()=>{
 for(const omitted of [false,true]){
  const {records,items}=projectSyncFixture(),item=items[0],row=records.find(r=>r.id===item.row_id);
  records.push({id:'bank-installment',module:'scheduled_deductions',company:row.company,status:'approved',revision:2,data:{employee_id:row.data.employee_id,amount:320,installments:1,monthly_deduction:320,first_month:month,projects_approval_at:'2026-12-01T00:00:00Z',projects_approval_decision:'approve'}});
  if(!omitted)Object.assign(row.data,{scheduled_deduction:320,scheduled_deduction_allocations:[{deduction_id:'bank-installment',amount:320}],net:3380,bank_amount:3380,cash_amount:0,needs_review:true,review_reason:'مزامنة الخصم المجدول من الكاش ثم التحويل البنكي'});
  const h=harness(generalActor,records),before=h.db.records(),selected=await combinedReceipts(h,[item]);
  const result=await h.request('projects_review_stage_selected',{month,manager_key:baseActor.email,items:selected,confirm_review:true});
  if(omitted){assert.notEqual(result.status,200,JSON.stringify(result));assert.deepEqual(h.db.records(),before);}
  else{assert.equal(result.status,200,JSON.stringify(result));const saved=h.db.record(row.id);assert.equal(saved.data.bank_amount,3380);assert.equal(saved.data.net,3380);assert.equal(saved.data.scheduled_deduction,320);assert.ok(handoff.projectsBasketApproved(saved,h.db.record(item.batch_id)));}
 }
});


test('all JSON array expansion parameters in payroll keep the validated string-to-text-to-jsonb binding contract',()=>{
 const expansions=[...source.matchAll(/jsonb_(?:to_recordset|array_elements_text)\((\?::[^)]+)\)/g)];
 assert.ok(expansions.length>=4);
 for(const match of expansions)assert.equal(match[1],'?::text::jsonb',match[0]);
});

test('authorized monthly input recomputes the bank split from master and approved deductions without granting financial edits',async()=>{
 for(const [label,original] of actors){
  const actor=monthlyActor(original),records=monthlyFixture(actor);
  Object.assign(records.find(r=>r.id==='worker').data,{bank_amount:4000,cash_amount:0,payment_method:'bank'});
  Object.assign(records.find(r=>r.id==='salary').data,{bank_amount:3875,cash_amount:0,method:'bank'});
  const h=monthlyHarness(actor,records),before=h.db.records();
  await expectDenied(h,'manager_update_employee',{data:{bank_amount:1,overtime_hours:8}});
  const result=await h.request('manager_update_employee',{data:{overtime_hours:8}});
  assert.equal(result.status,200,label+': '+JSON.stringify(result));
  const saved=h.db.record('salary').data;
  assert.equal(saved.net,4005);assert.equal(saved.bank_amount,4000);assert.equal(saved.cash_amount,5);
  assert.equal(saved.split_confirmed,false);assert.equal(saved.needs_review,true);
  assert.equal(saved.advance_deduction,200);assert.equal(saved.scheduled_deduction,50);
  assert.deepEqual(h.db.records().filter(r=>r.id!=='salary'),before.filter(r=>r.id!=='salary'));
  // The decrease is also automatic when reversing the newly edited overtime.
  const restored=await h.request('manager_update_employee',{data:{overtime_hours:0}});
  assert.equal(restored.status,200,JSON.stringify(restored));
  const final=h.db.record('salary').data;
  assert.equal(final.net,3875);assert.equal(final.bank_amount,3875);assert.equal(final.cash_amount,0);
 }
});

test('calculated absence exhausts cash then caps bank in the open monthly payroll, without changing employee master',async()=>{
 for(const [label,original] of actors){
  const actor={...monthlyActor(original),permissions:{...monthlyActor(original).permissions,'monthly_absence:edit':true}};
  const records=monthlyFixture(actor).filter(r=>!['advances','scheduled_deductions'].includes(r.module));
  Object.assign(records.find(r=>r.id==='worker').data,{basic:3900,housing:1500,transport:600,salary:6000,bank_amount:5100,cash_amount:900,payment_method:'mixed'});
  Object.assign(records.find(r=>r.id==='salary').data,{basic:3900,housing:1500,transport:600,salary:6000,bonus:0,extra_allowance:0,overtime_hours:0,overtime:0,absence_days:0,absence_deduction:0,deductions:0,advance_deduction:0,advance_allocations:[],scheduled_deduction:0,scheduled_deduction_allocations:[],net:6000,bank_amount:5100,cash_amount:900,method:'mixed'});
  const h=monthlyHarness(actor,records),before=h.db.records();
  await expectDenied(h,'manager_update_employee',{data:{bank_amount:4258.06,absence_days:9}});
  const saved=await h.request('manager_update_employee',{data:{absence_days:9}});
  assert.equal(saved.status,200,label+': '+JSON.stringify(saved));
  const d=h.db.record('salary').data;
  assert.equal(d.absence_deduction,1741.94);assert.equal(d.net,4258.06);assert.equal(d.bank_amount,4258.06);assert.equal(d.cash_amount,0);
  assert.equal(d.split_confirmed,false);assert.equal(d.needs_review,true);
  assert.deepEqual(h.db.records().filter(r=>r.id!=='salary'),before.filter(r=>r.id!=='salary'));
  const restored=await h.request('manager_update_employee',{data:{absence_days:0}});
  assert.equal(restored.status,200,label+': '+JSON.stringify(restored));
  const final=h.db.record('salary').data;
  assert.equal(final.net,6000);assert.equal(final.bank_amount,5100);assert.equal(final.cash_amount,900);
 }
});

test('general payroll preparation saves the screenshot case with exact cents, then restores the configured split when absence is removed',async()=>{
 const records=monthlyFixture(generalActor).filter(r=>!['advances','scheduled_deductions'].includes(r.module));
 Object.assign(records.find(r=>r.id==='worker').data,{basic:3900,housing:1500,transport:600,salary:6000,bank_amount:5100,cash_amount:900,payment_method:'mixed'});
 Object.assign(records.find(r=>r.id==='salary').data,{basic:3900,housing:1500,transport:600,salary:6000,bonus:0,extra_allowance:0,overtime_hours:0,overtime:0,absence_days:0,absence_deduction:0,deductions:0,advance_deduction:0,advance_allocations:[],scheduled_deduction:0,scheduled_deduction_allocations:[],net:6000,bank_amount:5100,cash_amount:900,method:'mixed'});
 const h=harness(generalActor,records),before=h.db.records();
 const saved=await h.request('update',{data:{...h.db.record('salary').data,absence_days:9,bank_amount:4258.06,cash_amount:0}});
 assert.equal(saved.status,200,JSON.stringify(saved));
 const d=h.db.record('salary').data;
 assert.equal(d.absence_deduction,1741.94);assert.equal(d.net,4258.06);assert.equal(d.bank_amount,4258.06);assert.equal(d.cash_amount,0);assert.equal(d.split_confirmed,true);
 assert.deepEqual(h.db.records().filter(r=>r.id!=='salary'),before.filter(r=>r.id!=='salary'));
 const restored=await h.request('update',{data:{...d,absence_days:0,bank_amount:5100,cash_amount:900}});
 assert.equal(restored.status,200,JSON.stringify(restored));
 assert.equal(h.db.record('salary').data.net,6000);assert.equal(h.db.record('salary').data.bank_amount,5100);assert.equal(h.db.record('salary').data.cash_amount,900);
});

test('new basket approvals round actual payout to nearest riyal while preserving the exact wage and return snapshot',async()=>{
 for(const [absence,exact,bank,expected] of [[9,4258.06,4258.06,4258],[1,5806.45,5100,5806],[6,4838.71,4838.71,4839]]){
  const {records,items}=preparedBulk(generalActor);const d=records.find(r=>r.id==='salary').data;
  Object.assign(records.find(r=>r.id==='worker').data,{basic:3900,housing:1500,transport:600,salary:6000,bank_amount:5100,cash_amount:900,payment_method:'mixed'});
  Object.assign(d,{basic:3900,housing:1500,transport:600,salary:6000,absence_days:absence,absence_deduction:salaryAbsenceDeduction(6000,absence,month),net:exact,bank_amount:bank,cash_amount:Math.round((exact-bank)*100)/100,method:bank===exact?'bank':'mixed'});
  const h=harness(generalActor,records),before=h.db.records(),item=items[0];
  const preview=await h.request('review_preview_open',{...item,kind:'projects'});
  assert.equal(preview.status,200,JSON.stringify(preview));
  assert.equal(preview.body.preview.payout_rounding_preview.net,expected);
  const staged=await h.request('projects_stage_selected',{month,items:[item]});
  assert.equal(staged.status,200,JSON.stringify(staged));
  const approved=h.db.record('salary').data;
  assert.equal(approved.net,expected);assert.equal(approved.bank_amount+approved.cash_amount,expected);
  assert.ok(Number.isInteger(approved.bank_amount)&&Number.isInteger(approved.cash_amount));
  assert.equal(approved.payout_rounding.net_before,exact);assert.equal(approved.payout_rounding.adjustment,Math.round((expected-exact)*100)/100);
  assert.equal(approved.absence_deduction,d.absence_deduction);
  assert.deepEqual(h.db.records().filter(r=>r.id!=='salary'),before.filter(r=>r.id!=='salary'));
  const reopened=await h.request('projects_unstage',{month,items:[{...item,revision:item.revision+1}],note:'مراجعة'});
  assert.equal(reopened.status,200,JSON.stringify(reopened));
  const restored=h.db.record('salary').data;assert.equal(restored.net,exact);assert.equal(restored.bank_amount,bank);assert.equal(restored.payout_rounding,null);
  const rereview=await h.request('review_preview_open',{...item,revision:item.revision+2,kind:'projects'});
  assert.equal(rereview.status,200,JSON.stringify(rereview));
 }
});
test('dispatch preserves already approved legacy amounts and sends newly rounded amounts without paying them',async()=>{
 const {records,items}=preparedBulk(generalActor);
 const d=records.find(r=>r.id==='salary').data;
 Object.assign(d,{bonus:0.51,net:4000.51,cash_amount:1500.51});
 const legacy=records.find(r=>r.id==='second-salary');
 Object.assign(legacy.data,{bonus:0.49,net:4000.49,cash_amount:1500.49,projects_basket_approved_at:'2026-12-20T12:00:00Z',projects_basket_approved_by:generalActor.email,projects_basket_revision:legacy.revision});
 const h=harness(generalActor,records);
 const approved=await h.request('projects_stage_selected',{month,items:[items[0]]});assert.equal(approved.status,200,JSON.stringify(approved));
 const send=await h.request('projects_basket_send_finance',{month,items:[{...items[0],revision:items[0].revision+1},items[1]]});
 assert.equal(send.status,200,JSON.stringify(send));
 assert.equal(h.db.record('salary').data.net,4001);assert.equal(h.db.record('salary').data.cash_amount,1501);
 assert.equal(h.db.record('second-salary').data.net,4000.49);assert.equal(h.db.record('second-salary').data.payout_rounding,undefined);
 assert.ok(h.db.record('salary').data.individual_finance_sent_at);assert.equal(h.db.record('salary').data.paid_at,undefined);
});

test('finance validates new rounded payout against accurate deductions and refuses an altered rounding record',async()=>{
 const {records,items}=preparedBulk(generalActor);
 Object.assign(records.find(r=>r.id==='salary').data,{bonus:0.51,net:4000.51,cash_amount:1500.51});
 const h=harness(generalActor,records);const item=items[0];
 assert.equal((await h.request('projects_stage_selected',{month,items:[item]})).status,200);
 assert.equal((await h.request('projects_basket_send_finance',{month,items:[{...item,revision:item.revision+1}]})).status,200);
 const sent=h.db.records();const data={batch_id:item.batch_id,batch_revision:item.batch_revision,row_id:item.row_id,revision:item.revision+2,confirmed_net_cents:400100,confirm_approval:true};
 const bad=clone(sent);bad.find(r=>r.id==='salary').data.payout_rounding.adjustment=1;
 await expectDenied(harness(generalActor,bad),'approve_employee_finance',data);
 await expectDenied(harness(generalActor,sent),'approve_employee_finance',{...data,confirmed_net_cents:400051});
 const approval=await h.request('approve_employee_finance',data);
 assert.equal(approval.status,200,JSON.stringify(approval));
 assert.ok(h.db.record('salary').data.individual_finance_approved_at);
 assert.equal(h.db.record('salary').data.net,4001);
 assert.equal(h.db.record('salary').data.paid_at,undefined);
});

test('finance dispatch blocks a newly inactive, stopped or excluded employee even after staging; never marks payment',async()=>{
 const {records,items}=preparedBulk(generalActor),h=harness(generalActor,records);
 assert.equal((await h.request('projects_stage_selected',{month,items})).status,200);
 const staged=items.map(i=>({...i,revision:i.revision+1})),snapshot=h.db.records();
 for(const kind of ['inactive','salary_hold','excluded','open_suspension']){
  const copy=clone(snapshot),row=copy.find(r=>r.id===staged[0].row_id),master=copy.find(r=>r.id===row.data.employee_id);
  if(kind==='inactive')Object.assign(master.data,{employment_status:'inactive',employee_status:'inactive'});
  if(kind==='salary_hold')master.data.salary_hold_active=true;
  if(kind==='excluded')row.data.excluded=true;
  if(kind==='open_suspension')copy.push({id:'finance-stop',module:'work_suspensions',company:row.company,status:'approved',revision:1,data:{employee_id:master.id,start_date:'2026-12-01',salary_treatment:'paid'}});
  const blocked=harness(generalActor,copy);const result=await blocked.request('projects_basket_send_finance',{month,items:staged});
  assert.ok([400,409].includes(result.status),kind+' '+JSON.stringify(result));assert.equal(blocked.db.record(row.id).data.individual_finance_sent_at,undefined);assert.equal(blocked.db.record(staged[1].row_id).data.individual_finance_sent_at,undefined);
 }
 const dispatched=await h.request('projects_basket_send_finance',{month,items:staged});assert.equal(dispatched.status,200);assert.equal(dispatched.body.submitted,2);assert.equal(h.db.record(staged[0].row_id).data.paid_at,undefined);
});

test('a documented exact earned-wage exception can dispatch an inactive employee without changing employment or paying salary; forged or changed amounts are blocked',async()=>{
 const {records,items}=preparedBulk(generalActor),row=records.find(r=>r.id===items[0].row_id),master=records.find(r=>r.id===row.data.employee_id);
 const stop={id:'stop-due',module:'work_suspensions',company:row.company,status:'approved',revision:7,data:{employee_id:master.id,start_date:'2026-12-16',last_work_day:'2026-12-15',salary_treatment:'through_last_work_day'}};
 records.push(stop);master.status='inactive';Object.assign(master.data,{employment_status:'inactive',employee_status:'inactive',suspension_status_id:stop.id});
 const deduction=salaryAbsenceDeduction(4000,16,month),net=Math.round((4000-deduction)*100)/100;
 const part={suspension_id:stop.id,start_date:'2026-12-16',last_work_day:'2026-12-15',resume_date:null,from:'2026-12-16',through:'2026-12-31',days:16,salary_treatment:'through_last_work_day'};
 Object.assign(row.data,{absence_days:16,absence_deduction:deduction,return_absence_days:16,return_payable_days:15,return_parts:[],suspension_days:16,suspension_unpaid_days:16,suspension_pending_days:0,suspension_parts:[part],net,bank_amount:0,cash_amount:net,projects_basket_approved_at:'2026-12-20',projects_basket_approved_by:generalActor.email,projects_basket_revision:row.revision});
 const auth={audit_id:'approval-audit',payroll_id:row.id,employee_id:master.id,month,net_cents:Math.round(net*100),absence_days:16,absence_deduction_cents:Math.round(deduction*100),suspension_id:stop.id,suspension_revision:7,last_work_day:'2026-12-15'};
 row.data.finance_earned_due_authorization=auth;
 assert.equal(paidLeave.financeHandoffActive(row,master,new Set(),[master,stop],month),true);
 assert.equal(paidLeave.financeHandoffActive({...row,data:{...row.data,finance_earned_due_authorization:null}},master,new Set(),[master,stop],month),false);
 assert.equal(paidLeave.financeHandoffActive({...row,data:{...row.data,net:net+1}},master,new Set(),[master,stop],month),false);
 assert.equal(paidLeave.financeHandoffActive({...row,data:{...row.data,excluded:true}},master,new Set(),[master,stop],month),false);
 const h=harness(generalActor,records);
 await expectDenied(h,'projects_basket_send_finance',{month,items:[items[0]]});
 h.db.audit.push({id:auth.audit_id,record_id:row.id,action:'finance_earned_due_authorized',details:auth});
 const result=await h.request('projects_basket_send_finance',{month,items:[items[0]]});
 assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.submitted,1);
 assert.equal(h.db.record(master.id).data.employment_status,'inactive');assert.equal(h.db.record(stop.id).status,'approved');assert.equal(h.db.record(row.id).data.net,net);assert.equal(h.db.record(row.id).data.paid_at,undefined);
});

test('designated finance manager confirms exact approved salaries in one audited transaction without paying; stale or unauthorized confirmation is rejected',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const records=fixture(actor);const row=records.find(r=>r.id==='salary');Object.assign(row.data,{individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:row.revision,individual_finance_approved_at:'2026-12-23',individual_finance_approved_revision:row.revision,individual_finance_approved_by:actor.email});
 records.find(r=>r.id===row.data.employee_id).data.sponsor_company=otherCompany;
 const payload={month,confirm_notice:true,items:[{row_id:row.id,batch_id:'batch',batch_revision:7,revision:row.revision,notice_company:otherCompany}]};
 const h=harness(actor,records);
 const missingReference=await expectDenied(h,'pay_employee_finance',{batch_id:'batch',batch_revision:7,row_id:row.id,revision:row.revision,confirmed_net_cents:Math.round(row.data.net*100),confirm_payment:true,reference:''});
 assert.match(missingReference.body.error,/مرجع الحوالة أو سند الصرف/);
 const unnotified=harness(actor,records);
 const gateCheck=await unnotified.request('pay_employee_finance',{batch_id:'batch',batch_revision:7,row_id:row.id,revision:row.revision,confirmed_net_cents:Math.round(row.data.net*100),confirm_payment:true,reference:'test receipt',payment_channel:'cash',confirmed_channel_cents:Math.round(row.data.cash_amount*100)});
 assert.match(String(gateCheck.body.error||''),/راجع أيام الغياب وخصمها/); // Reaches the normal attendance validation rather than a notice gate.
 assert.equal(unnotified.db.record(row.id).data.paid_at,undefined);
 const contacts=await h.request('finance_notice_recipients');
 assert.equal(contacts.body.automatic_ready,false);assert.equal(contacts.body.automatic_status,'manual_only');
 await expectDenied(h,'finance_confirm_notice',{...payload,method:'automatic_whatsapp'},400);
 Object.assign(payload,{recipient_version:contacts.body.recipient_version,recipient_roles:contacts.body.contacts.map(c=>c.role)});
 await expectDenied(h,'finance_confirm_notice',{...payload,items:[{...payload.items[0],notice_company:company}]});
 const result=await h.request('finance_confirm_notice',payload);assert.equal(result.status,200,JSON.stringify(result));
 const saved=h.db.record(row.id);assert.equal(financeNoticeConfirmed(saved),true);assert.equal(saved.data.net,row.data.net);assert.equal(saved.data.paid_at,undefined);assert.equal(h.db.audit.at(-1).action,'payroll_finance_notice_confirmed');assert.equal(h.db.audit.at(-1).details.notice_company,otherCompany);assert.equal(h.db.audit.at(-1).details.payroll_company,company);assert.equal(saved.company,company);
 await expectDenied(h,'finance_confirm_notice',payload);
 await expectDenied(harness(generalActor,records),'finance_confirm_notice',payload,403);
});

test('real finance schedule route: authorized finance previews, revises a loan and keeps exact salary in finance without approval or payment',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const {records,items}=preparedBulk(generalActor),item=items[0],row=records.find(r=>r.id===item.row_id);
 Object.assign(row.data,{advance_deduction:1000,advance_allocations:[{advance_id:'finance-loan',amount:1000}],net:3000,bank_amount:2500,cash_amount:500,individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:row.revision});
 records.push({id:'finance-loan',module:'advances',company:row.company,status:'paid',revision:4,data:{employee_id:row.data.employee_id,amount:1000,first_month:month,paid_at:'2026-12-01T00:00:00Z',schedule_mode:'auto',installments:1,monthly_deduction:1000}});
 const h=harness(actor,records);const payload={...item,confirmed_net_cents:300000};
 const options=await h.request('finance_schedule_options',payload);assert.equal(options.status,200,JSON.stringify(options));assert.equal(options.body.plans.length,1);assert.equal(options.body.plans[0].balance,100000);assert.equal(options.body.advance_review.totals.original_cents,100000);assert.equal(options.body.advance_review.totals.balance_cents,100000);assert.equal(h.db.writes.length,0);
 const request={...payload,plan_id:'finance-loan',plan_kind:'advance',plan_revision:4,installment_cents:30000};
 const preview=await h.request('finance_schedule_preview',request);assert.equal(preview.status,200,JSON.stringify(preview));assert.equal(preview.body.preview.net_cents,370000);assert.equal(h.db.writes.length,0);assert.equal(h.db.transactions,0);assert.equal(h.db.readTransactions,2);
 const p=preview.body.preview,save={...request,note:'مراجعة مالية',confirm_schedule:true,confirmed_new_net_cents:p.net_cents,confirmed_bank_cents:p.bank_cents,confirmed_cash_cents:p.cash_cents,confirmed_advance_cents:p.advance_cents,confirmed_scheduled_cents:p.scheduled_cents};
 await expectDenied(h,'finance_schedule_save',{...save,confirmed_new_net_cents:1});
 await expectDenied(harness(generalActor,records),'finance_schedule_options',payload,403);
 await expectDenied(harness(actor,records,{conflict:'plan revision'}),'finance_schedule_save',save);
 await expectDenied(harness(actor,records,{auditFailure:true}),'finance_schedule_save',save);
 const saved=await h.request('finance_schedule_save',save);assert.equal(saved.status,200,JSON.stringify(saved));
 assert.equal(saved.body.records.length,2);assert.equal(saved.body.records.find(r=>r.id===row.id).data.net,3700);assert.equal(saved.body.records.find(r=>r.id==='finance-loan').data.monthly_deduction,300);
 const updated=h.db.record(row.id);assert.equal(updated.data.net,3700);assert.equal(updated.data.cash_amount,1200);assert.equal(updated.data.bank_amount,2500);assert.equal(updated.data.advance_deduction,300);assert.equal(updated.data.individual_finance_revision,updated.revision);assert.equal(updated.data.individual_finance_approved_at,null);assert.equal(updated.data.paid_at,undefined);
 assert.equal(h.db.record('finance-loan').data.amount,1000);assert.equal(h.db.record('finance-loan').data.monthly_deduction,300);assert.equal(h.db.record('finance-loan').data.final_installment,100);assert.equal(h.db.audit.length,2);
 assert.deepEqual(h.db.records().filter(r=>![row.id,'finance-loan'].includes(r.id)),records.filter(r=>![row.id,'finance-loan'].includes(r.id)));
 await expectDenied(h,'finance_schedule_save',save);
 await expectDenied(h,'finance_adjust_split',{...payload,revision:updated.revision,confirmed_net_cents:370000,bank_cents:200000,note:'تعديل توزيع'});assert.equal(h.db.record(row.id).data.cash_amount,1200);assert.equal(h.db.record(row.id).data.net,3700);
});

test('finance staff can preview and save a one-off deduction only against the current unpaid row, with cash-first allocation and audit',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true,'cost_changes:edit':false}};
 const {records,items}=preparedBulk(generalActor),item=items[0],row=records.find(r=>r.id===item.row_id);
 Object.assign(row.data,{net:4000,bank_amount:3500,cash_amount:500,individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:row.revision});
 const h=harness(actor,records),payload={...item,confirmed_net_cents:400000,plan_kind:'additional',installment_cents:60000};
 const options=await h.request('finance_schedule_options',payload);assert.equal(options.status,200,JSON.stringify(options));assert.equal(options.body.additional_cents,0);
 const preview=await h.request('finance_schedule_preview',payload);assert.equal(preview.status,200,JSON.stringify(preview));const p=preview.body.preview;assert.equal(p.net_cents,340000);assert.equal(p.bank_cents,340000);assert.equal(p.cash_cents,0);assert.equal(h.db.writes.length,0);
 const save={...payload,note:'خصم إضافي تجريبي',confirm_schedule:true,confirmed_new_net_cents:p.net_cents,confirmed_bank_cents:p.bank_cents,confirmed_cash_cents:p.cash_cents,confirmed_advance_cents:p.advance_cents,confirmed_scheduled_cents:p.scheduled_cents,confirmed_other_cents:p.other_cents};
 await expectDenied(h,'finance_schedule_save',{...save,confirmed_other_cents:1});
 await expectDenied(harness(generalActor,records),'finance_schedule_preview',payload,403);
 await expectDenied(harness(actor,records,{auditFailure:true}),'finance_schedule_save',save);
 const result=await h.request('finance_schedule_save',save);assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.records.length,1);assert.equal(result.body.records[0].data.finance_additional_deduction,600);const updated=h.db.record(row.id);assert.equal(updated.data.net,3400);assert.equal(updated.data.finance_additional_deduction,600);assert.equal(updated.data.deductions,600);assert.equal(updated.data.individual_finance_revision,updated.revision);assert.equal(updated.data.individual_finance_approved_at,null);assert.equal(updated.data.paid_at,undefined);assert.equal(h.db.audit.at(-1).action,'finance_payroll_additional_deduction');
 await expectDenied(h,'finance_schedule_save',save);
 assert.deepEqual(h.db.records().filter(r=>r.id!==row.id),records.filter(r=>r.id!==row.id));
});

test('finance approval packet checks every row and rolls back earlier decisions if the last row is stale',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const {records,items}=preparedBulk(generalActor);
 for(const i of items){const r=records.find(x=>x.id===i.row_id);Object.assign(r.data,{individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:r.revision});}
 const selected=items.map(i=>({...i,confirmed_net_cents:400000}));
 await expectDenied(harness(actor,records),'finance_approve_selected',{month,items:[selected[0],{...selected[1],revision:selected[1].revision-1}],confirm_approval:true});
 const h=harness(actor,records),approved=await h.request('finance_approve_selected',{month,items:selected,confirm_approval:true});
 assert.equal(approved.status,200,JSON.stringify(approved));assert.equal(approved.body.approved,2);
 for(const i of selected){const r=h.db.record(i.row_id);assert.equal(r.revision,i.revision+1);assert.ok(r.data.individual_finance_approved_at);assert.equal(r.data.paid_at,undefined);}
 assert.equal(h.db.audit.filter(a=>a.action==='payroll_employee_finance_approve').length,2);
 await expectDenied(harness(baseActor,records),'finance_approve_selected',{month,items:selected,confirm_approval:true},403);
});
test('opening the schedule reads only and avoids the write transaction and full attendance scan',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const {records,items}=preparedBulk(generalActor),item=items[0],row=records.find(r=>r.id===item.row_id);
 Object.assign(row.data,{individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:row.revision});
 const h=harness(actor,records),result=await h.request('finance_schedule_options',{...item,confirmed_net_cents:400000});
 assert.equal(result.status,200,JSON.stringify(result));assert.equal(h.db.transactions,0);assert.equal(h.db.readTransactions,1);assert.equal(h.db.writes.length,0);assert.equal(h.db.audit.length,0);
});


test('finance loan review is scoped and read-only, reports actual repayment separately from current payroll allocation',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',companies:JSON.stringify([company]),permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const {records,items}=preparedBulk(generalActor),item=items[0],row=records.find(r=>r.id===item.row_id);
 Object.assign(row.data,{advance_deduction:500,advance_allocations:[{advance_id:'review-loan',amount:500}],net:3500,bank_amount:2500,cash_amount:1000,individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:row.revision});
 const loan={id:'review-loan',module:'advances',company:row.company,status:'paid',revision:4,data:{employee_id:row.data.employee_id,document_no:'ADV-TEST',amount:2000,first_month:month,paid_at:'2026-12-01T00:00:00Z',schedule_mode:'auto',installments:4,monthly_deduction:500}};
 records.push(loan,{...loan,id:'deferred-loan',data:{...loan.data,document_no:'DEFERRED',deferred_months:[month]}},{...loan,id:'manual-loan',data:{...loan.data,document_no:'MANUAL',schedule_mode:'manual'}},{...loan,id:'wrong-employee',data:{...loan.data,employee_id:'another-employee'}},{...loan,id:'other-company-loan',company:otherCompany},{...loan,id:'deleted-loan',data:{...loan.data,_deleted:true}},
 {id:'prior-payment',module:'repayments',company:row.company,status:'paid',revision:1,data:{advance_id:loan.id,amount:500}});
 const h=harness(actor,records),payload={...item,confirmed_net_cents:350000,review_only:true};
 const result=await h.request('finance_schedule_options',payload);assert.equal(result.status,200,JSON.stringify(result));
 const review=result.body.advance_review;assert.equal(review.complete,true);
 const applied=review.details.find(p=>p.id===loan.id);
 assert.deepEqual([applied.original_cents,applied.repaid_cents,applied.balance_cents,applied.current_cents,applied.projected_balance_cents],[200000,50000,150000,50000,100000]);
 assert.equal(review.details.find(p=>p.id==='deferred-loan')?.state,'deferred');
 assert.equal(review.details.find(p=>p.id==='manual-loan')?.state,'manual');
 assert.equal(review.details.length,3);assert.equal(review.allocated_cents,50000);assert.equal(result.body.plans,undefined);
 assert.equal(h.db.transactions,0);assert.equal(h.db.readTransactions,1);assert.equal(h.db.writes.length,0);assert.equal(h.db.audit.length,0);
 await expectDenied(h,'finance_schedule_options',{...payload,revision:row.revision-1});
 await expectDenied(harness(generalActor,records),'finance_schedule_options',payload,403);
 await expectDenied(harness({...actor,companies:JSON.stringify([otherCompany])},records),'finance_schedule_options',payload);
});

 test('third payroll notice recipient is private, finance-only, and manual confirmation must include all three roles',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const records=fixture(actor),row=records.find(r=>r.id==='salary');
 Object.assign(row.data,{individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:row.revision,individual_finance_approved_at:'2026-12-23',individual_finance_approved_revision:row.revision,individual_finance_approved_by:actor.email});
 const options={additionalPhone:'966500000003',executivePhone:'966500000001',projectsPhone:'966500000002'},h=harness(actor,records,options),roles=['executive','projects_director','additional_recipient'];
 const contacts=await h.request('finance_notice_recipients');assert.equal(contacts.status,200,JSON.stringify(contacts));assert.deepEqual(contacts.body.contacts.map(r=>r.role),roles);assert.deepEqual(contacts.body.contacts.map(c=>c.phone),[options.executivePhone,options.projectsPhone,options.additionalPhone]);assert.equal(h.db.writes.length,0);assert.equal(h.db.transactions,0);
 await expectDenied(harness(generalActor,records,options),'finance_notice_recipients',{},403);
 const payload={month,confirm_notice:true,items:[{row_id:row.id,batch_id:'batch',batch_revision:7,revision:row.revision,notice_company:company}]};
 await expectDenied(h,'finance_confirm_notice',{...payload,recipient_roles:roles.slice(0,2),recipient_version:contacts.body.recipient_version},400);
 const result=await h.request('finance_confirm_notice',{...payload,recipient_roles:roles,recipient_version:contacts.body.recipient_version});assert.equal(result.status,200,JSON.stringify(result));assert.deepEqual(h.db.audit.at(-1).details.recipient_roles,roles);assert.equal(h.db.record(row.id).data.paid_at,undefined);
 });

test('finance approval preview loads scoped loan and scheduled-deduction details read-only for the same payroll revision',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',companies:JSON.stringify([company]),permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const {records,items}=preparedBulk(generalActor),item=items[0],row=records.find(r=>r.id===item.row_id);Object.assign(row.data,{advance_deduction:0,advance_allocations:[],scheduled_deduction:150,scheduled_deduction_allocations:[{deduction_id:'review-deduction',amount:150}],net:3850,bank_amount:2500,cash_amount:1350,individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:row.revision});
 const plan={id:'review-deduction',module:'scheduled_deductions',company:row.company,status:'approved',revision:4,data:{employee_id:row.data.employee_id,document_no:'SD-TEST',deduction_type:'scheduled_absence',amount:600,monthly_deduction:150,first_month:'2026-11',date:'2026-11-01',projects_approval_decision:'approve',notes:'سبب تجريبي'}};
 records.push(plan,{...plan,id:'wrong-employee',data:{...plan.data,employee_id:'other'}},{...plan,id:'other-company',company:otherCompany},{...plan,id:'pending',status:'draft'},{...plan,id:'deleted',data:{...plan.data,_deleted:true}},{id:'paid-prev-batch',module:'payroll_batches',company:row.company,status:'paid',revision:1,data:{month:'2026-11'}},{id:'paid-prev-row',module:'payroll',company:row.company,status:'paid',revision:1,data:{month:'2026-11',batch_id:'paid-prev-batch',employee_id:row.data.employee_id,scheduled_deduction_allocations:[{deduction_id:plan.id,amount:150}]}});
 const h=harness(actor,records),payload={...item,confirmed_net_cents:385000,review_only:true,include_scheduled:true};const result=await h.request('finance_schedule_options',payload);assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.advance_review.details.length,0);const review=result.body.scheduled_review;assert.equal(review.complete,true);assert.equal(review.details.length,1);const d=review.details[0];assert.deepEqual([d.original_cents,d.repaid_cents,d.balance_cents,d.current_cents,d.projected_balance_cents],[60000,15000,45000,15000,30000]);assert.equal(d.notes,'سبب تجريبي');assert.equal(d.deduction_type,'scheduled_absence');assert.equal(h.db.transactions,0);assert.equal(h.db.readTransactions,1);assert.equal(h.db.writes.length,0);assert.equal(h.db.audit.length,0);
 await expectDenied(h,'finance_schedule_options',{...payload,revision:row.revision-1});await expectDenied(harness(generalActor,records),'finance_schedule_options',payload,403);
});

test('finance recipient settings save all three with validation, revision checks, audit and no payroll mutation',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const {records}=preparedBulk(generalActor),options={additionalPhone:'966500000003',executivePhone:'966500000001',projectsPhone:'966500000002'};
 const h=harness(actor,records,options),read=await h.request('finance_notice_recipients');
 assert.equal(read.status,200);assert.equal(read.body.contacts.length,3);assert.equal(read.body.contacts[0].name,'المدير التنفيذي');
 const payload={contacts:read.body.contacts.map((c,i)=>i===2?{...c,name:'مستلم جديد',phone:'٠٥٠٠٠٠٠٠٠٤'}:c),recipient_version:read.body.recipient_version,confirm_save:true};
 await expectDenied(harness(generalActor,records,options),'finance_notice_recipients_save',payload,403);
 await expectDenied(h,'finance_notice_recipients_save',{...payload,contacts:payload.contacts.map((c,i)=>i===2?{...c,phone:payload.contacts[0].phone}:c)},400);
 await expectDenied(h,'finance_notice_recipients_save',{...payload,contacts:payload.contacts.slice(0,2)},400);
 const saved=await h.request('finance_notice_recipients_save',payload);assert.equal(saved.status,200,JSON.stringify(saved));
 assert.notEqual(saved.body.recipient_version,read.body.recipient_version);
 assert.equal(saved.body.contacts[2].phone,'966500000004');assert.equal(saved.body.contacts[2].name,'مستلم جديد');
 assert.deepEqual(h.db.records(),records);assert.equal(h.db.audit.at(-1).action,'finance_notice_recipients_updated');
 assert.deepEqual(h.db.audit.at(-1).details.changed_roles,['additional_recipient']);assert.doesNotMatch(JSON.stringify(h.db.audit.at(-1)),/966500000004/);
 const reread=await h.request('finance_notice_recipients');assert.deepEqual(reread.body.contacts,saved.body.contacts);
 await expectDenied(h,'finance_notice_recipients_save',payload,409);
 const next=await h.request('finance_notice_recipients_save',{...payload,recipient_version:saved.body.recipient_version,contacts:saved.body.contacts.map((c,i)=>i===0?{...c,name:'الاسم المعدل'}:c)});
 assert.equal(next.status,200,JSON.stringify(next));assert.equal(next.body.contacts[0].name,'الاسم المعدل');
});

test('designated GM can preview and save one-off deduction from the restricted GM review interface, but not finance-only split controls',async()=>{
 const actor={...generalActor,email:'mskn.kayan@gmail.com'}, {records,items}=preparedBulk(generalActor),item=items[0],row=records.find(r=>r.id===item.row_id);
 Object.assign(row.data,{net:4000,bank_amount:3500,cash_amount:500,individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:row.revision});
 const h=harness(actor,records),payload={...item,confirmed_net_cents:400000,plan_kind:'additional',installment_cents:60000};
 assert.equal((await h.request('finance_schedule_options',payload)).status,200);
 const result=await h.request('finance_schedule_preview',payload);assert.equal(result.status,200,JSON.stringify(result));const p=result.body.preview;
 assert.equal(p.net_cents,340000);assert.equal(h.db.writes.length,0);
 const save={...payload,note:'اختبار حفظ المدير العام',confirm_schedule:true,confirmed_new_net_cents:p.net_cents,confirmed_bank_cents:p.bank_cents,confirmed_cash_cents:p.cash_cents,confirmed_advance_cents:p.advance_cents,confirmed_scheduled_cents:p.scheduled_cents,confirmed_other_cents:p.other_cents};
 const saved=await h.request('finance_schedule_save',save);assert.equal(saved.status,200,JSON.stringify(saved));assert.equal(h.db.record(row.id).data.finance_additional_deduction,600);assert.equal(h.db.record(row.id).data.net,3400);
 await expectDenied(h,'finance_schedule_save',save);
 await expectDenied(h,'finance_adjust_split',{...payload,revision:h.db.record(row.id).revision,confirmed_net_cents:340000,bank_cents:300000,note:'غير متاح'},403);
});


// V267: exercise the production resignation synchronizer with isolated records and no live payroll writes.
const resignationFactory=new Function(...Object.keys(dependencies),'env','identity',executable+'\nreturn syncResignationPayroll;');
const resignationRecord={id:'res-test',company,module:'resignations',status:'hr',data:{employee_id:'res-employee'}};
const resignationMaster={id:'res-employee',module:'employees',company,status:'active',revision:1,data:{code:'TEST-1',name:'Test employee',employment_status:'active',employee_status:'active',working_company:company,basic:3100,housing:0,transport:0,salary:3100,bank_amount:2000,payment_method:'mixed'}};
const resignationBatch=(id,month,status='draft')=>({id,module:'payroll_batches',company,status,revision:1,data:{month,employee_count:1}});
const resignationRow=(id,batch,month,status='draft')=>({id,module:'payroll',company,status,revision:1,data:{employee_id:resignationMaster.id,batch_id:batch,month,basic:3100,housing:0,transport:0,salary:3100,net:3100,bank_amount:2000,cash_amount:1100,absence_days:0,return_absence_days:0,absence_deduction:0,advance_deduction:0,scheduled_deduction:0,split_confirmed:true,individual_finance_sent_at:'sent',individual_finance_approved_at:'approved',finance_notice_confirmed_at:'notified'}});
function resignationDB(rows){
 const records=structuredClone(rows),writes=[];
 const pack=r=>({...r,data:JSON.stringify(r.data)});
 const prepare=sql=>{const stmt={sql,args:[],bind(...args){return {...this,args}},async first(){return (await this.all()).results[0]||null},async all(){
 const [a,b]=this.args;
 if(sql.includes("id=? AND module='employees'"))return {results:records.filter(r=>r.id===a&&r.module==='employees').map(pack)};
 if(sql.includes("module IN ('leave','returns','work_suspensions')"))return {results:records.filter(r=>r.id===b&&r.module==='employees'||['leave','returns','work_suspensions'].includes(r.module)&&r.data.employee_id===a).map(pack)};
 if(sql.includes("module='payroll' AND data::jsonb->>'employee_id'=?"))return {results:records.filter(r=>r.module==='payroll'&&r.data.employee_id===a&&r.data.month>=b).map(pack)};
 if(sql.includes("module='payroll_batches' AND data::jsonb->>'month'>=?"))return {results:records.filter(r=>r.module==='payroll_batches'&&r.data.month>=a).map(pack)};
 if(sql.includes("module='advances'")||sql.includes("module='repayments'")||sql.includes("module='scheduled_deductions'")||sql.includes("SELECT p.data FROM"))return {results:[]};
 throw Error('Unexpected resignation read: '+sql);
 }};return stmt};
 const db={prepare,async batch(stmts){for(const st of stmts){const {sql,args}=st;writes.push(st);if(sql.startsWith('INSERT INTO audit'))continue;
  if(sql.startsWith('INSERT INTO records')){const [id,module,company,code,data]=args;records.push({id,module,company,code,status:'draft',revision:1,data:JSON.parse(data)});continue}
  if(sql.startsWith('UPDATE records SET ')){const [data,, ,id]=args;const r=records.find(x=>x.id===id);assert.ok(r);r.data=JSON.parse(data);r.revision++;if(sql.includes("SET status='inactive'"))r.status='inactive';continue}
  throw Error('Unexpected resignation write: '+sql);
 }return stmts.map(()=>({meta:{changes:1}}))}};
 return {db,records,writes,run:now=>resignationFactory(...Object.values(dependencies),{DB:db},()=>null)(resignationRecord,resignationRecord.data,now,'hr@example.invalid','mutation-test')};
}
test('resignation automatically preserves the current earned wage, invalidates prior reviews, excludes future pay and keeps paid history',async()=>{
 const previous=resignationRow('nov','prior','2026-11','paid');
 const setup=resignationDB([resignationMaster,resignationBatch('current','2026-12'),resignationBatch('next','2027-01'),resignationRow('current-row','current','2026-12'),resignationRow('future-row','next','2027-01'),previous]);
 const result=await setup.run('2026-12-24T07:00:00Z');
 const curr=setup.records.find(r=>r.id==='current-row'),emp=setup.records.find(r=>r.id===resignationMaster.id),future=setup.records.find(r=>r.id==='future-row');
 assert.equal(result.resignation_effective_date,'2026-12-24');assert.equal(result.resignation_payroll_id,curr.id);
 assert.equal(emp.status,'inactive');assert.equal(emp.data.employment_status,'inactive');assert.equal(curr.data.resignation_last_day,'2026-12-24');
 assert.equal(curr.data.absence_days,7);assert.equal(curr.data.absence_deduction,700);assert.equal(curr.data.net,2400);
 assert.equal(curr.data.bank_amount+curr.data.cash_amount,2400);assert.equal(curr.data.individual_finance_sent_at,null);assert.equal(curr.data.individual_finance_approved_at,null);assert.equal(curr.data.finance_notice_confirmed_at,null);assert.equal(curr.data.split_confirmed,false);
 assert.equal(future.data.excluded,true);assert.deepEqual(setup.records.find(r=>r.id==='nov'),previous);
 assert.equal(paidLeave.eligibleForPayroll(emp,new Set(),[emp],'2026-12'),true);assert.equal(paidLeave.eligibleForPayroll(emp,new Set(),[emp],'2027-01'),false);
 assert.equal(paidLeave.financeHandoffActive(curr,emp,new Set(),[emp],'2026-12'),true);
 assert.equal(paidLeave.financeHandoffActive({...curr,data:{...curr.data,resignation_last_day:'2026-12-25'}},emp,new Set(),[emp],'2026-12'),false);
 await assert.rejects(()=>setup.run('2026-12-24T08:00:00Z')); 
});
test('resignation creates only the final approved Saudi-time payroll month if the payroll line does not exist',async()=>{
 const setup=resignationDB([resignationMaster]);
 const result=await setup.run('2026-12-31T22:00:00Z');
 assert.equal(result.resignation_effective_date,'2027-01-01');assert.equal(result.resignation_payroll_month,'2027-01');
 const lines=setup.records.filter(r=>r.module==='payroll');assert.equal(lines.length,1);assert.equal(lines[0].data.net,100);assert.equal(lines[0].data.resignation_days,30);
 assert.equal(setup.records.filter(r=>r.module==='payroll_batches').length,1);
});
test('final resignation leaves a paid current payroll immutable and creates no duplicate payment',async()=>{
 const paid=resignationRow('paid','current','2026-12','paid');
 const setup=resignationDB([resignationMaster,resignationBatch('current','2026-12','paid'),paid]);
 const result=await setup.run('2026-12-24T07:00:00Z');
 assert.equal(result.resignation_payroll_sync_state,'previously_paid');
 assert.deepEqual(setup.records.find(r=>r.id==='paid'),paid);
 assert.equal(setup.records.filter(r=>r.module==='payroll').length,1);
});
test('resignation cutoff is inclusive and allows zero absence at month end; manual salary holds and overlapping days remain protected',()=>{
 const emp={...resignationMaster,status:'inactive',data:{...resignationMaster.data,employment_status:'inactive',resignation_final:{id:'r',date:'2026-12-31',at:'2026-12-31T10:00:00Z',by:'hr@example.invalid',previous_status:'active'}}};
 assert.equal(monthBridges.payrollAttendanceForSalary([emp],emp.id,'2026-12',3100).absence_days,0);
 assert.equal(paidLeave.eligibleForPayroll(emp,new Set(),[emp],'2026-12'),true);
 const held={...emp,data:{...emp.data,salary_hold_active:true}};
 assert.equal(paidLeave.eligibleForPayroll(held,new Set(),[held],'2026-12'),false);
 const early={...emp,data:{...emp.data,resignation_final:{...emp.data.resignation_final,date:'2026-12-24'}}};
 const stop={id:'stop',module:'work_suspensions',status:'approved',data:{employee_id:emp.id,start_date:'2026-12-26',salary_treatment:'unpaid'}};
 assert.equal(monthBridges.payrollAttendanceForSalary([early,stop],emp.id,'2026-12',3100).absence_days,7);
});
test('a closed unpaid payroll conflict stops resignation synchronization before writes',async()=>{
 const setup=resignationDB([resignationMaster,resignationBatch('current','2026-12','approved'),resignationRow('current-row','current','2026-12','approved')]);
 await assert.rejects(()=>setup.run('2026-12-24T07:00:00Z'));assert.equal(setup.writes.length,0);
});

test('finance notice PDF requires exact approved sponsor, covers all pending, and makes no payment or write',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const records=fixture(actor),row=records.find(r=>r.id==='salary');
 Object.assign(row.data,{employee_name:'موظف تجريبي',employee_number:'10001',individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:row.revision,individual_finance_approved_at:'2026-12-23',individual_finance_approved_revision:row.revision,individual_finance_approved_by:actor.email});
 records.find(r=>r.id===row.data.employee_id).data.sponsor_company=otherCompany;
 const h=harness(actor,records),payload={month,confirm_pdf:true,items:[{row_id:row.id,batch_id:'batch',batch_revision:7,revision:row.revision,notice_company:otherCompany}]};
 await expectDenied(h,'finance_notice_pdf',{...payload,items:[{...payload.items[0],notice_company:company}]});
 await expectDenied(harness(generalActor,records),'finance_notice_pdf',payload,403);
 const result=await h.request('finance_notice_pdf',payload);assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.count,1);assert.equal(Buffer.from(result.body.pdf_base64,'base64').subarray(0,5).toString(),'%PDF-');
 assert.equal(h.db.writes.length,0);assert.equal(h.db.audit.length,0);assert.equal(h.db.record(row.id).data.paid_at,undefined);assert.equal(h.db.record(row.id).revision,row.revision);
});

test('explicit HR register authority grants administrative editing for other managers without expanding payroll or financial fields',async()=>{
 const actor={...baseActor,role:'hr',companies:'*',projects:'*',permissions:JSON.stringify({...permissions,assigned_payroll_only:true,'salary_data:view':false,'employees:view':true,'employees:edit':true,'manager_employee_profile:edit':true,'hr_employee_profile_all:edit':true})};
 const records=fixture(actor);const foreign=records.find(r=>r.id==='other-worker');
 Object.assign(foreign.data,{phone:'111',identity:'private-id',hire_date:'2020-01-01',opening_leave:4,leave_balance_mode:'auto',salary:6000,basic:4000,bank:'private bank',iban:'private iban'});
 const db=database(records),source=between(erpSource,"if(body.action==='save_manager_employee_profile'){","if(body.action==='save_manager_assignment')");
 const invoke=(changes,u=actor)=>compileBranch(source,{...erpContext(u,db),body:{action:'save_manager_employee_profile',id:foreign.id,revision:6,changes}});
 const projected=await compileBranch(registerSource+'\nreturn rows;',erpContext(actor,db)),row=projected.find(r=>r.id===foreign.id);
 assert.equal(row.can_edit_employee_profile,true);assert.equal(row.data.phone,'111');assert.equal(row.data.identity,'private-id');assert.equal(row.data.hire_date,'2020-01-01');assert.equal(row.data.opening_leave,4);
 assert.equal(row.data.salary,undefined);assert.equal(row.data.iban,undefined);assert.equal(row.data.bank,undefined);
 assert.equal(projected.some(r=>r.id==='other-salary'),false);
 await assert.rejects(invoke({salary:'9999'}),/حقول تعديل/);
 await assert.rejects(invoke({phone:'333'},{...actor,permissions:JSON.stringify({...JSON.parse(actor.permissions),'hr_employee_profile_all:edit':false})}),/403/);
 await assert.rejects(invoke({phone:'333'},{...actor,companies:JSON.stringify([otherCompany])}),/403/);
 await assert.rejects(invoke({phone:'333'},{...actor,permissions:JSON.stringify({...JSON.parse(actor.permissions),'employees:edit':false})}),/403/);
 await assert.rejects(invoke({opening_leave:'-2'}),/رصيد إجازات/);
 await assert.rejects(invoke({bank_amount:'1000'}),/حقول تعديل/);
 await assert.rejects(invoke({working_company:otherCompany}),/حقول تعديل/);
 await assert.rejects(invoke({contract_expiry_mode:'manual',contract_expiry:'2019-01-01'}),/انتهاء عقد/);
 await assert.rejects(invoke({probation_start:'2026-12-10',probation_end:'2026-12-01'}),/فترة التجربة/);
 assert.equal((await invoke({phone:'222',hire_date:'2021-01-01',opening_leave:'7.25',opening_leave_confirmed:'yes',contract_start:'2026-01-01',contract_expiry_mode:'auto',probation_start:'2021-01-01',probation_end:'2021-03-31',sponsorship:'yes'})).ok,true);
 assert.equal(db.record(foreign.id).data.hire_date,'2021-01-01');assert.equal(db.record(foreign.id).data.opening_leave,'7.25');assert.equal(db.record(foreign.id).data.contract_start,'2026-01-01');assert.equal(db.record(foreign.id).data.probation,'90 يومًا');assert.equal(db.record(foreign.id).data.sponsor_company,company);
 assert.equal(db.record(foreign.id).data.phone,'222');assert.equal(db.record(foreign.id).data.salary,6000);assert.equal(db.record(foreign.id).data.iban,'private iban');
 assert.equal(db.record('other-salary').revision,13);assert.equal(db.audit.at(-1).details.profile_scope,'hr_visible_register');
});

 test('scheduled deduction categories retain the existing installment math, and manager views remain assigned-only',()=>{
  const data={employee_id:'worker',deduction_type:'scheduled_absence',amount:300,date:'2026-12-27',installments:3,first_month:'2026-12',notes:'غياب سابق غير مخصوم'};
  const normal=modules.normalize('scheduled_deductions',{company,data});
  assert.equal(normal.deduction_type,'scheduled_absence');assert.equal(normal.monthly_deduction,100);assert.equal(normal.final_installment,100);
  assert.throws(()=>modules.normalize('scheduled_deductions',{company,data:{...data,deduction_type:'invalid'}}),/اختيار غير صالح/);
  assert.throws(()=>modules.normalize('scheduled_deductions',{company,data:{...data,deduction_type:''}}),/نوع الخصم/);
  assert.equal(modules.normalize('scheduled_deductions',{id:'legacy',company,data:{...data,deduction_type:''}}).deduction_type,'unclassified');
  for(const role of ['project_manager','projects_director']){
   const actor={...baseActor,role,permissions:{...permissions,'scheduled_deductions:view':false,'scheduled_deductions:edit':true}};
   const records=fixture(actor);const own={id:'d-own',module:'scheduled_deductions',company,status:'draft',data};const foreign={...own,id:'d-foreign',data:{...data,employee_id:'other-worker'}};
   assert.equal(modules.permittedRead(actor,'scheduled_deductions'),true);
   assert.equal(modules.visible(actor,own,records),true);assert.equal(modules.visible(actor,foreign,records),false);
   if(role==='project_manager')for(const action of ['create','edit','delete','approve'])assert.equal(modules.permission(actor,'scheduled_deductions',action),false);
  }
 });

 test('actual manager register exposes the assigned deduction even without general salary-data access',async()=>{
 const actor={...baseActor,permissions:{...permissions,'salary_data:view':false,'scheduled_deductions:view':false}};
 const records=fixture(actor),data={employee_id:'worker',deduction_type:'scheduled_absence',amount:300,installments:3,first_month:month,notes:'غياب سابق',employee_snapshot:{salary:9000,iban:'secret'}};
 records.push({id:'visible-deduction',module:'scheduled_deductions',company,status:'draft',revision:1,data},{id:'foreign-deduction',module:'scheduled_deductions',company,status:'draft',revision:1,data:{...data,employee_id:'other-worker'}});
 const rows=await compileBranch(registerSource+'\nreturn rows;',erpContext(actor,database(records)));
 const own=rows.find(r=>r.id==='visible-deduction');assert.equal(own.data.deduction_type,'scheduled_absence');assert.equal(own.data.amount,300);assert.equal(own.data.employee_id,'worker');assert.equal(own.data.employee_snapshot,undefined);assert.equal(rows.some(r=>r.id==='foreign-deduction'),false);
 });

 test('authorized HR uses the full employee register form with the narrow profile save route',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes("edit.profileOnly&&!wideHrEmployeeForm&&<ManagerEmployeeProfileEditor"));
 assert.ok(ui.includes("edit.profileOnly&&!wideHrEmployeeForm||edit.managerCreateOnly"));
 assert.ok(ui.includes("body")&&ui.includes("save_manager_employee_profile"));
 assert.ok(ui.includes("wideHrEmployeeForm||managerEmployeeRole||Boolean(edit?.profileOnly"));
 });

test('authorized HR can supply missing hire date and adjust leave settlement with unchanged payroll and unrelated review flags',async()=>{
 const actor={...baseActor,role:'hr',companies:'*',projects:'*',permissions:JSON.stringify({...permissions,assigned_payroll_only:true,'salary_data:view':false,'employees:view':true,'employees:edit':true,'manager_employee_profile:edit':true,'hr_employee_profile_all:edit':true})};
 const records=fixture(actor);const target=records.find(r=>r.id==='other-worker');
 Object.assign(target.data,{hire_date:'',salary:7000,bank:'private',iban:'private',_review_flags:['تاريخ التعيين غير متوفر','رقم الإقامة أو الهوية غير متوفر']});
 const db=database(records),source=between(erpSource,"if(body.action==='save_manager_employee_profile'){","if(body.action==='save_manager_assignment')");
 const invoke=changes=>compileBranch(source,{...erpContext(actor,db),body:{action:'save_manager_employee_profile',id:target.id,revision:db.record(target.id).revision,changes}});
 const projected=await compileBranch(registerSource+'\nreturn rows;',erpContext(actor,db));const row=projected.find(r=>r.id===target.id);
 assert.equal(row.can_edit_employee_profile,true);assert.equal(row.data.hire_date,'');assert.ok(!row.data.salary);
 await assert.rejects(invoke({leave_restart_date:'2026-01-01'}),/تاريخ تسوية/);
 await assert.rejects(invoke({hire_date:'2099-01-01'}),/تاريخ التعيين/);
 assert.equal((await invoke({hire_date:'2023-05-01',leave_restart_date:'2025-05-01'})).ok,true);
 const updated=db.record(target.id);
 assert.equal(updated.data.hire_date,'2023-05-01');assert.equal(updated.data.leave_restart_date,'2025-05-01');assert.deepEqual(updated.data._review_flags,['رقم الإقامة أو الهوية غير متوفر']);
 assert.equal(updated.data.salary,7000);assert.equal(updated.data.iban,'private');assert.equal(db.record('other-salary').revision,13);
 await assert.rejects(invoke({leave_restart_date:'2023-04-30'}),/تاريخ تسوية/);
 await assert.rejects(invoke({hire_date:'2025-06-01'}),/تاريخ تسوية/);
 assert.equal(db.record(target.id).data.hire_date,'2023-05-01');
});
test('employee form always renders hire date first and retains every authorized field exactly once',()=>{
 const fields=modules.modules.employees.fields.filter(f=>f.type!=='internal'&&!['salary','basic','bank_amount','cash_amount','payment_method','bank','iban'].includes(f.key));
 const grouped=groupedEmployeeEditorFields(fields);
 assert.equal(grouped[0].sectionId,'employment');assert.equal(grouped[1].key,'hire_date');
 const data=grouped.filter(f=>f.type!=='employee_section');
 assert.deepEqual(data.map(f=>f.key).sort(),fields.map(f=>f.key).sort());
 assert.ok(!grouped.some(f=>f.sectionId==='finance'));
 assert.ok(grouped.some(f=>f.key==='leave_restart_date'));
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/type="date" aria-label="تاريخ التعيين" max=\{today\}/);
 assert.ok(ui.includes("employeeEditorFields.filter(f=>"));
 assert.ok(ui.includes("employeeEditorModalRef.current.scrollTop=0"));
 assert.ok(ui.includes("wideHrEmployeeForm&&restrictedEmployeeEditable('leave_restart_date')"));
 assert.ok(ui.includes("غير مسجل — أدخل تاريخ التعيين الصحيح"));
});

test('explicit HR financial register grant shows reference payroll amounts of visible employees without payroll access or edit',async()=>{
 const actor={...baseActor,role:'hr',companies:'*',projects:'*',permissions:JSON.stringify({...permissions,assigned_payroll_only:true,'salary_data:view':false,'salary_data:edit':false,'cost_changes:edit':false,'employees:view':true,'employees:edit':true,'manager_employee_profile:edit':true,'hr_employee_profile_all:edit':true,'hr_employee_finance:view':true})};
 const records=fixture(actor);const target=records.find(r=>r.id==='other-worker');
 Object.assign(target.data,{salary:7000,basic:4550,housing:1750,transport:700,bank_amount:5000,cash_amount:2000,payment_method:'mixed',bank:'Example Bank',iban:'SA0000000000000000005432'});
 const db=database(records),project=await compileBranch(registerSource+'\nreturn rows;',erpContext(actor,db));
 const row=project.find(r=>r.id===target.id);
 assert.deepEqual(row.hr_employee_finance_summary,{salary:7000,basic:4550,housing:1750,transport:700,bank_amount:5000,cash_amount:2000,payment_method:'mixed',bank:'Example Bank',iban:'•••• 5432'});
 assert.equal(row.data.salary,undefined);assert.equal(row.data.iban,undefined);assert.ok(!JSON.stringify(row).includes('SA0000000000000000005432'));
 assert.ok(!project.some(r=>r.id==='other-salary'));
 const source=between(erpSource,"if(body.action==='save_manager_employee_profile'){","if(body.action==='save_manager_assignment')");
 for(const [key,value] of Object.entries({salary:'9999',basic:'9999',housing:'9999',transport:'9999',bank_amount:'1',cash_amount:'1',bank:'Other',iban:'Other',payment_method:'cash'})){
  await assert.rejects(compileBranch(source,{...erpContext(actor,db),body:{action:'save_manager_employee_profile',id:target.id,revision:target.revision,changes:{[key]:value}}}),/حقول تعديل/);
 }
 assert.equal(db.record(target.id).data.salary,7000);assert.equal(db.record('other-salary').revision,13);
 for(const u of [{...actor,permissions:JSON.stringify({...JSON.parse(actor.permissions),'hr_employee_finance:view':false})},{...actor,role:'project_manager'},{...actor,is_active:false}]){
  assert.equal(hrEmployeeFinanceProjection(u,target),null);
 }
 const scoped={...actor,companies:JSON.stringify([otherCompany])};
 const visible=await compileBranch(registerSource+'\nreturn rows;',erpContext(scoped,db));assert.ok(!visible.some(r=>r.id===target.id));
 assert.equal(hrEmployeeFinanceProjection(actor,{...target,data:{...target.data,_archived:true}}),null);
});
test('financial register section never adds editable fields or raw account number',()=>{
 const fields=groupedEmployeeEditorFields(hrEmployeeFinanceFields);
 assert.equal(fields[0].sectionId,'finance');assert.ok(fields.slice(1).every(f=>f.type==='employee_finance_readonly'));
 assert.ok(hrEmployeeFinanceFields.every(f=>!hrProfileKeys.includes(f.key)));
 assert.equal(hrEmployeeFinanceDisplay({},'salary'),'غير مسجل');assert.equal(hrEmployeeFinanceDisplay({payment_method:'mixed'},'payment_method'),'كاش وتحويل بنكي');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes("user?.hr_employee_finance_view===true"));assert.ok(ui.includes("f.type==='employee_finance_readonly'?<label"));
 assert.ok(ui.includes("readOnly aria-label={f.label+' (عرض فقط)'} value={hrEmployeeFinanceDisplay"));
});

test('explicit full administrative project-manager grant stays individually scoped and cannot change salary, assignment or leave policy',async()=>{
 const actor={...baseActor,role:'projects_director',projects:'*',permissions:JSON.stringify({...permissions,'employees:view':true,'employees:edit':true,'manager_employee_profile:edit':true,'manager_employee_profile_all:edit':true,'salary_data:view':false,'leave:view':true,'company_profiles:view':true,'manager_company_profile_basic:view':true,'company_profiles:edit':false})};
 const records=fixture(actor),target=records.find(r=>r.id==='worker');
 Object.assign(target.data,{hire_date:'2026-07-01',contract_start:'2026-07-01',contract_expiry_mode:'auto',opening_leave:'2',opening_leave_confirmed:'yes',leave_balance_mode:'auto',first_year_leave_policy:'after_year',salary:7000,iban:'private',notes:'original'});
 records.push({id:'company-profile',module:'company_profiles',company,status:'draft',revision:1,data:{name:'Company',commercial_registration:'123',bank_account:'private-account',iban:'private-iban'}});
 const db=database(records),source=between(erpSource,"if(body.action==='save_manager_employee_profile'){","if(body.action==='save_manager_assignment')");
 const project=await compileBranch(registerSource+'\nreturn rows;',erpContext(actor,db));const row=project.find(r=>r.id===target.id);
 assert.equal(row.can_edit_employee_profile,true);assert.equal(row.data.hire_date,'2026-07-01');assert.equal(row.data.opening_leave,'2');assert.equal(row.data.salary,undefined);assert.equal(row.data.iban,undefined);assert.ok(!project.some(r=>r.id==='other-worker'));
 const profile=project.find(r=>r.id==='company-profile');assert.equal(profile.data.commercial_registration,'123');assert.equal(profile.data.bank_account,undefined);assert.equal(profile.data.iban,undefined);
 const invoke=(changes,id=target.id,revision=db.record(id).revision,user=actor)=>compileBranch(source,{...erpContext(user,db),body:{action:'save_manager_employee_profile',id,revision,changes}});
 assert.equal((await invoke({hire_date:'2026-06-01',contract_start:'2026-06-01',opening_leave:'3',notes:'updated'})).ok,true);
 const updated=db.record(target.id);assert.equal(updated.data.hire_date,'2026-06-01');assert.equal(updated.data.opening_leave,'3');assert.equal(updated.data.salary,7000);assert.equal(updated.data.iban,'private');assert.equal(updated.data.first_year_leave_policy,'after_year');assert.equal(updated.data.project_id,'project');
 await assert.rejects(invoke({notes:'foreign'},'other-worker'),/403/);
 await assert.rejects(invoke({notes:'stale'},target.id,target.revision),/تغير سجل الموظف/);
 for(const [key,value] of Object.entries({salary:'9999',bank_amount:'5',iban:'changed',project_id:'other-project',working_company:otherCompany,first_year_leave_policy:'allow_early'}))await assert.rejects(invoke({[key]:value}),/حقول تعديل/);
 const before=db.record(target.id);await assert.rejects(invoke({hire_date:'2099-01-01'}),/تاريخ التعيين/);assert.deepEqual(db.record(target.id),before);
 const limited={...actor,permissions:JSON.stringify({...JSON.parse(actor.permissions),'manager_employee_profile_all:edit':false})};await assert.rejects(invoke({hire_date:'2026-05-01'},target.id,db.record(target.id).revision,limited),/حقول تعديل/);
 assert.equal(db.record('other-salary').revision,13);
 const salaryReadActor={...actor,permissions:JSON.stringify({...JSON.parse(actor.permissions),'salary_data:view':true})},read=await compileBranch(registerSource+'\nreturn rows;',erpContext(salaryReadActor,db));
 assert.equal(read.find(r=>r.id===target.id).data.opening_leave,'3');assert.equal(read.find(r=>r.id==='company-profile').data.iban,undefined);
});

test('real channel endpoint: two mixed bank payments are independently recorded, then signed cash completes one salary',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const {records,items}=preparedBulk(generalActor);
 const iban='SA0380000000608010167519';assert.ok(validSaudiIban(iban));
 for(const i of items){
  const r=records.find(x=>x.id===i.row_id);Object.assign(r.data,{individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:r.revision,individual_finance_approved_at:'2026-12-23',individual_finance_approved_by:actor.email,individual_finance_approved_revision:r.revision});
  records.find(x=>x.id===r.data.employee_id).data.iban=iban;
 }
 const payload={month,payment_channel:'bank',confirm_payment:true,reference:'BANK-FILE-EXAMPLE',items:items.map(i=>({...i,confirmed_net_cents:400000,confirmed_channel_cents:250000}))};
 await expectDenied(harness(baseActor,records),'finance_pay_channels',payload,403);
 await expectDenied(harness(actor,records),'finance_pay_channels',{...payload,items:[payload.items[0],{...payload.items[1],revision:1}]});
 const h=harness(actor,records),confirmation=await h.request('finance_pay_channels',payload);
 assert.equal(confirmation.status,200,JSON.stringify(confirmation));assert.equal(confirmation.body.confirmed.length,2);
 for(const i of items){const row=h.db.record(i.row_id);assert.equal(row.data.net,4000);assert.equal(row.status,'draft');assert.equal(financeChannelProof(row,'bank')?.reference,'BANK-FILE-EXAMPLE');assert.equal(financeChannelProof(row,'cash'),null);assert.equal(row.data.paid_at,undefined);assert.equal(row.revision,i.revision+1);}
 assert.equal(h.db.audit.filter(x=>x.action==='payroll_finance_channel_confirmed').length,2);
 const current=h.db.record(items[0].row_id),batch=h.db.record(current.data.batch_id);
 const pending={row_id:current.id,revision:current.revision,batch_id:batch.id,batch_revision:batch.revision,confirmed_net_cents:400000,confirmed_channel_cents:250000};
 await expectDenied(h,'finance_pay_channels',{...payload,items:[pending]});
 await expectDenied(h,'return_employee_finance',{row_id:current.id,batch_id:batch.id,revision:current.revision,note:'example'});
 const complete=await h.request('finance_pay_channels',{...payload,payment_channel:'cash',reference:'SIGNED-CASH-EXAMPLE',items:[{...pending,confirmed_channel_cents:150000}]});
 assert.equal(complete.status,200,JSON.stringify(complete));assert.equal(complete.body.confirmed[0].fully_paid,true);
 const paid=h.db.record(current.id);
 assert.equal(paid.status,'paid');assert.equal(paid.data.net,4000);assert.equal(financeChannelProof(paid,'bank').reference,'BANK-FILE-EXAMPLE');assert.equal(financeChannelProof(paid,'cash').reference,'SIGNED-CASH-EXAMPLE');assert.equal(h.db.record(paid.data.batch_id).status,'paid');
 assert.equal(h.db.record(items[1].row_id).status,'draft');assert.equal(h.db.records().filter(r=>r.module==='repayments').length,0);
});

test('real employee status POST after day 28 schedules next month without altering payroll',async()=>{
 const actor={...actors[0][1],permissions:{...actors[0][1].permissions,'employees:view':true,'employees:edit':true,'employee_status:edit':true}},records=fixture(actor),db=database(records);
 Object.assign(records.find(r=>r.id==='worker').data,{salary:4000,basic:3000,employee_status:'active'});
 const source=between(erpSource,"if(body.action==='save_manager_employee_profile'){","if(body.action==='save_manager_assignment')");
 assert.deepEqual(await compileBranch(source,{...erpContext(actor,db),saudiDate:()=> '2026-12-30',body:{action:'save_manager_employee_profile',id:'worker',revision:5,changes:{employment_status:'inactive'}}}),{ok:true});
 const worker=db.record('worker');assert.equal(worker.data.employment_status,'active');assert.equal(worker.data.deferred_inactive.effective_date,'2027-01-01');assert.deepEqual(db.record('salary'),records.find(r=>r.id==='salary'));
});

test('finance execution can move salary to cash without changing the approved payroll or reparenting it until payment',async()=>{
 const actor={...generalActor,role:'finance',email:'altoom1900@gmail.com',permissions:{'salary_data:view':true,'payroll:view':true,'payroll_batches:view':true,'payroll:pay':true,'payroll_batches:pay':true}};
 const {records,items}=preparedBulk(generalActor),item=items[0],row=records.find(x=>x.id===item.row_id);
 Object.assign(row.data,{individual_finance_sent_at:'2026-12-22',individual_finance_sent_by:'admin',individual_finance_revision:row.revision,individual_finance_approved_at:'2026-12-23',individual_finance_approved_by:actor.email,individual_finance_approved_revision:row.revision});
 const h=harness(actor,records),payload={...item,confirmed_net_cents:400000,bank_cents:0,note:'تسليم نقدي',execution_only:true};
 await expectDenied(harness(generalActor,records),'finance_adjust_split',payload,403);
 const changed=await h.request('finance_adjust_split',payload);assert.equal(changed.status,200,JSON.stringify(changed));assert.equal(changed.body.status,'finance_execution_split_adjusted');
 const next=h.db.record(row.id);assert.equal(next.data.bank_amount,2500);assert.equal(next.data.cash_amount,1500);assert.equal(next.data.net,4000);assert.equal(next.data.batch_id,row.data.batch_id);assert.equal(next.status,'draft');assert.equal(next.data.individual_finance_approved_revision,next.revision);assert.equal(channelAmount(next,'bank'),0);assert.equal(channelAmount(next,'cash'),400000);
 await expectDenied(h,'finance_pay_channels',{month,payment_channel:'bank',confirm_payment:true,reference:'BANK',items:[{...item,revision:next.revision,confirmed_net_cents:400000,confirmed_channel_cents:250000}]});
 const paid=await h.request('finance_pay_channels',{month,payment_channel:'cash',confirm_payment:true,reference:'SIGNED-CASH',items:[{...item,revision:next.revision,confirmed_net_cents:400000,confirmed_channel_cents:400000}]});assert.equal(paid.status,200,JSON.stringify(paid));assert.equal(paid.body.confirmed[0].fully_paid,true);assert.equal(h.db.record(row.id).data.bank_amount,2500);assert.equal(financeChannelProof(h.db.record(row.id),'cash').amount_cents,400000);
});
