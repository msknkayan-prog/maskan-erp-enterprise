import {employeeStatusAt,projectEmployeeInactive} from '../lib/employee-inactive-cutoff.mjs';
import {wholeRiyalPayout} from '../lib/financial-entitlement-rounding.mjs';
import {employeeOnLeave,payrollReturnHold,payrollReturnHoldIndex,payrollReturnHoldForMonth,payrollHoldReason,manualSalaryHold} from '../lib/return-to-work.mjs';
import {approvedPaidLeaves,eligibleForPayroll,effectiveSuspensionEmployee,suspensionPayrollInfo,financeHandoffActive,earnedSuspensionAuthorization} from '../lib/paid-leave.mjs';
// @ts-nocheck
// Monthly payroll is a company/month batch, immutable after approval except by explicit return.
// No bank transfer or actual cash payment is performed by this service.
import {operationalActor} from './gm-execution.mjs';
import {financeSplitAmounts,financeNoticePending,financeNoticeCoversAll} from '../lib/finance-review.mjs';
import {financeChannelPaymentPlan,hasFinanceChannelEvidence,financeExecutionSplitPlan,channelAmount} from '../lib/finance-payment-channels.mjs';
import {canGenerateMonthlyPayroll} from '../lib/payroll-generation-access.mjs';
import {financeWorkspaceAccess,financeDeductionAccess,financeNoticeSponsorCompany} from '../lib/finance-disbursement.mjs';
import {financeDetailedNoticePdf,financePdfBase64} from '../lib/finance-detailed-notice-pdf.mjs';
import {financeWhatsAppContacts,financeRecipientSettings,financeRecipientDefaultName,financeRecipientVersion} from '../lib/finance-whatsapp.mjs';
import {env} from './runtime.ts';
import {identity} from './erp.ts';
import {companies,canonicalCompany,permission,isRequestFinanceActor,payrollCompanyScopeAllows,restrictedDirectorPayroll,assignedEmployeeScopeRequired} from './modules.mjs';
import {isAuthorizedProjectManagerAccount,magdiProjectManagerName,magdiGeneralManagerEmail} from './project-manager-roster.mjs';
import {calculatePayrollAdvances,bankAfterAdvance,advanceRepaymentCompany} from '../lib/payroll-advance-schedule.mjs';
import {scheduledDeductionContext,scheduledDeductionSnapshot,scheduledDeductionCalculator} from './scheduled-deductions.mjs';
import {financeSchedulePlans,financeAdvanceReviewDetails,financeScheduledReviewDetails,financeNewPlanData,financeScheduleRecalculation,financeAdditionalDeduction} from '../lib/finance-deduction-schedule.mjs';
import {calendarPatch} from '../lib/payroll-calendar.mjs';
import {salaryAbsenceDeduction,payrollMonthDays} from '../lib/payroll-attendance.mjs';
import {payrollAttendanceForSalary,sentSuspensionView} from '../lib/payroll-month-bridges.mjs';
import {validatedProjectAllocation} from './project-allocation.mjs';
import {employeeManagerAssignment} from '../lib/employee-manager-scope.mjs';
import {managerPayrollScope} from '../lib/manager-payroll-scope.mjs';
import {managerPayrollHandoffAccess,managerPayrollHandoffLocked,managerPayrollHandoffPatch,managerPayrollHandoffState,individualFinanceReserved,individualPayrollOpen,payrollReviewClosed,projectsFinanceReady,projectsBasketStamped,projectsBasketApproved,projectsManagerRequest,projectsBasketState,projectsPreviewReviewed} from '../lib/manager-payroll-handoff.mjs';
import {managerPayrollMonthlyEditKeys,managerPayrollMonthlyInputPatch,managerMonthlyReviewNotice,managerMonthlyReviewReason} from '../lib/manager-payroll-inputs.mjs';

const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const err=(message,status=400)=>response({error:message},status);
const cents=x=>Math.round(Number(x||0)*100);
// Round only a newly approved payout, never the wage components or existing approvals.
function newPayoutRounding(d){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(d.month||''))||d.month<'2026-12'||d.payout_rounding||!['net','bank_amount','cash_amount'].every(k=>d[k]!=null&&Number.isFinite(Number(d[k]))&&Number(d[k])>=0))return {};
 const net=cents(d.net),bank=cents(d.bank_amount),cash=cents(d.cash_amount);
 if(net!==bank+cash)return {};
 const whole=Math.round(net/100),wholeBank=Math.min(whole,Math.round(bank/100)),wholeCash=whole-wholeBank;
 if(net===whole*100&&bank===wholeBank*100&&cash===wholeCash*100)return {};
 return {net:whole,bank_amount:wholeBank,cash_amount:wholeCash,method:wholeBank===0&&wholeCash>0?'cash':wholeCash>0?'mixed':'bank',payout_rounding:{policy:'nearest_riyal',net_before:net/100,bank_before:bank/100,cash_before:cash/100,adjustment:(whole*100-net)/100}};
}
function exactPayoutNet(d){
 const p=d.payout_rounding;if(!p)return cents(d.net);
 const expected=newPayoutRounding({...d,payout_rounding:null,net:p.net_before,bank_amount:p.bank_before,cash_amount:p.cash_before});
 if(p.policy!=='nearest_riyal'||!expected.payout_rounding||expected.net!==Number(d.net)||expected.bank_amount!==Number(d.bank_amount)||expected.cash_amount!==Number(d.cash_amount)||expected.payout_rounding.adjustment!==p.adjustment)throw Error('فرق تقريب الصرف غير متطابق؛ أعد الراتب للمراجعة');
 return cents(p.net_before);
}
function restoreExactPayout(d){
 if(!d.payout_rounding)return {};
 try{exactPayoutNet(d);}catch{return {payout_rounding:null};}const p=d.payout_rounding;
 return {net:p.net_before,bank_amount:p.bank_before,cash_amount:p.cash_before,method:p.bank_before===0&&p.cash_before>0?'cash':p.cash_before>0?'mixed':'bank',payout_rounding:null};
}
const rounded=x=>Math.round(Number(x||0)*100)/100;
const amount=(v,label)=>{const n=Number(v);if(!Number.isFinite(n)||n<0||n>10000000||Math.round(n*100)!==n*100&&Math.abs(Math.round(n*100)-n*100)>0.000001)throw Error('قيمة مالية غير صالحة: '+label);return rounded(n);};
function payrollPaymentDefaults(employee,netValue,advanceDeduction=0){
 const net=Math.max(0,cents(netValue)),method=String(employee?.payment_method||'').trim().toLowerCase();
 const configured=Number(employee?.bank_amount);
 const configuredBank=Number.isFinite(configured)&&employee?.bank_amount!==''&&employee?.bank_amount!=null?Math.max(0,cents(configured)):method==='cash'?0:net;
 const bank=cents(bankAfterAdvance(configuredBank/100,net/100,advanceDeduction));
 return {bank_amount:bank/100,cash_amount:Math.max(0,net-bank)/100,method:bank===0&&net>0?'cash':bank<net?'mixed':'bank'};
}
const monthKsa=()=>new Date(Date.now()+3*3600000).toISOString().slice(0,7);
const allowed=payrollCompanyScopeAllows;
const parse=r=>projectEmployeeInactive({...r,data:JSON.parse(r.data)},new Date(Date.now()+3*3600000).toISOString().slice(0,10));
const db=env.DB;
async function batchOf(id){const b=await db.prepare("SELECT * FROM records WHERE id=? AND module='payroll_batches'").bind(id).first();if(!b)throw Error('المسير غير موجود');return parse(b);}
const isPrep=u=>['admin','administrative_assistant','projects_director'].includes(u.role);
async function managerSalaryEditLocked(u,row){
 if(!row?.data?.manager_projects_sent_at)return false;
 if(!managerPayrollHandoffLocked({...row,assigned_for_review:true},u,permission))return false;
 if(managerPayrollHandoffLocked(row,u,permission))return true;
 if(!isAuthorizedProjectManagerAccount(u,magdiProjectManagerName))return false;
 const all=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
 return managerPayrollHandoffLocked({...row,assigned_for_review:managerPayrollScope(u,all).includes(row)},u,permission);
}
const isManager=u=>['admin','project_manager'].includes(u.role)||u.role==='hr'&&String(u.email||'').trim().toLowerCase()==='magdiosman0@gmail.com';
const canManageProject=async(u,project,company,employeeId='')=>{
 if(u.role==='admin')return true;
 if(employeeId){
  const worker=await db.prepare("SELECT data FROM records WHERE id=? AND module='employees' AND company=?").bind(employeeId,company).first();
  if(!worker)return false;
  const employee=JSON.parse(worker.data||'{}');
  if(String(employee.project_id||'')!==String(project))return false;
  const delegated=String(employee.delegated_manager_email||'').trim().toLowerCase();
  if(delegated)return delegated===String(u.email||'').trim().toLowerCase();
 }
 if(!isManager(u)||!project||!allowed(u,company))return false;
 if(u.projects!=='*'){
  try{if(!JSON.parse(u.projects||'[]').includes(project))return false}catch{return false}
 }
 const row=await db.prepare("SELECT company,data FROM records WHERE id=? AND module='projects'").bind(project).first();
 if(!row)return false;
 const data=JSON.parse(row.data);
 return (row.company===company||Array.isArray(data._shared_companies)&&data._shared_companies.includes(company))&&String(data.manager_email||'').trim().toLowerCase()===String(u.email||'').trim().toLowerCase();
};
const isFinance=u=>['admin','finance'].includes(u.role)||isRequestFinanceActor(u);
const isProjectsDirector=u=>['admin','projects_director'].includes(u.role);
const nowIso=()=>new Date().toISOString();
const ensureAssignedPayrollManager=async(projectId,company,employeeId='')=>{
 if(!projectId)throw Error('يجب تعيين مشروع لكل موظف قبل إرسال المسير لمدراء المشاريع');
 const project=await db.prepare("SELECT company,data FROM records WHERE id=? AND module='projects'").bind(projectId).first();
 if(!project)throw Error('مشروع الموظف غير مسجل في المنصة');
 const p=JSON.parse(project.data);
 if(project.company!==company&&!(Array.isArray(p._shared_companies)&&p._shared_companies.includes(company)))throw Error('مشروع الموظف لا يتبع شركة المسير');
 const worker=employeeId?await db.prepare("SELECT data FROM records WHERE id=? AND module='employees' AND company=?").bind(employeeId,company).first():null;
 if(employeeId&&!worker)throw Error('لم يتم العثور على سجل الموظف المطلوب في شركة المسير');
 if(worker&&String(JSON.parse(worker.data||'{}').project_id||'')!==String(projectId))throw Error('مشروع الموظف في المسير لا يطابق سجل الموظفين');
 const delegated=String(worker?JSON.parse(worker.data||'{}').delegated_manager_email||'':'').trim().toLowerCase();
 const email=delegated||String(p.manager_email||'').trim().toLowerCase();
 if(!email)throw Error('المشروع غير مرتبط بمدير مشروع مخول');
 const manager=await db.prepare('SELECT email,role,is_active,companies,projects FROM members WHERE lower(email)=?').bind(email).first();
 const managerName=delegated?String(worker?JSON.parse(worker.data||'{}').manager||'':''):String(p.manager_name||'');
 if(!isAuthorizedProjectManagerAccount(manager,managerName||magdiProjectManagerName))throw Error('مدير المشروع ليس لديه حساب مشروع نشط: '+email);
 if(manager.companies&&manager.companies!=='*'){
  let eligible=false;try{eligible=JSON.parse(manager.companies).includes(company)}catch{}
  if(!eligible)throw Error('مدير المشروع لا يملك صلاحية شركة المسير: '+email);
 }
 if(!delegated&&manager.projects&&manager.projects!=='*'){
  let eligible=false;try{eligible=JSON.parse(manager.projects).includes(projectId)}catch{}
  if(!eligible)throw Error('مدير المشروع لا يملك صلاحية المشروع في المسير: '+email);
 }
 return email;
};


const validMonth=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m||'');
const monthNumber=m=>{const [y,n]=m.split('-').map(Number);return y*12+n};
const paidLoanContext=async()=>{
 const loans=(await db.prepare("SELECT * FROM records WHERE module='advances' AND status='paid'").all()).results.map(parse).filter(r=>!r.data?._deleted);
 const payments=(await db.prepare("SELECT * FROM records WHERE module='repayments'").all()).results.map(parse).filter(r=>!r.data?._deleted);
 const sums=new Map();
 for(const payment of payments)sums.set(payment.data.advance_id,(sums.get(payment.data.advance_id)||0)+cents(payment.data.amount));
 return {loans,payments,sums};
};
// Finance single-employee options/preview/save use the exact ledger, including transferred
// loans and their original-company repayments. Never fetch every employee's loan data.
const financeEmployeeLoanContext=async(employeeId,rowId)=>{
 const loans=(await db.prepare("SELECT * FROM records WHERE module='advances' AND status='paid' AND (data::jsonb->>'employee_id'=? OR data::jsonb->>'payroll_deduction_employee_id'=?)").bind(employeeId,employeeId).all()).results.map(parse).filter(r=>!r.data?._deleted);
 const payments=(await db.prepare("SELECT p.* FROM records p WHERE p.module='repayments' AND (p.data::jsonb->>'_payroll_row_id'=? OR EXISTS(SELECT 1 FROM records a WHERE a.module='advances' AND a.status='paid' AND a.id=p.data::jsonb->>'advance_id' AND (a.data::jsonb->>'employee_id'=? OR a.data::jsonb->>'payroll_deduction_employee_id'=?)))").bind(rowId,employeeId,employeeId).all()).results.map(parse).filter(r=>!r.data?._deleted);
 const sums=new Map();
 for(const payment of payments)sums.set(payment.data.advance_id,(sums.get(payment.data.advance_id)||0)+cents(payment.data.amount));
 return {loans,payments,sums};
};
// Read after the guarded updates inside the same transaction. Return only updated
// fields and finance verification fields, not an unfiltered record or entire workspace.
const financeScheduleReadback=async(changes,mutation)=>{
 const out=[];
 const verifyKeys=['month','net','bank_amount','cash_amount','advance_deduction','scheduled_deduction','deductions','finance_additional_deduction','individual_finance_revision','individual_finance_approved_at','paid_at','split_confirmed','monthly_deduction','installment_amount','remaining_installments','final_installment'];
 const result=await db.batch(changes.map(({previous})=>db.prepare("SELECT * FROM records WHERE id=? AND module=?").bind(previous.id,previous.module)));
 for(let i=0;i<changes.length;i++){
  const {previous,next}=changes[i],raw=result[i]?.results?.[0],stored=raw?parse(raw):null;
  if(!stored||stored.revision!==previous.revision+1||stored.mutation!==mutation||stored.company!==previous.company||stored.status!==previous.status)throw Error('تعذر مطابقة السجل المحفوظ؛ لم تحفظ التغييرات');
  const keys=new Set([...verifyKeys,...Object.keys(next).filter(k=>JSON.stringify(next[k])!==JSON.stringify(previous.data[k]))]);
  const data=Object.fromEntries([...keys].filter(k=>Object.prototype.hasOwnProperty.call(stored.data,k)).map(k=>[k,stored.data[k]]));
  out.push({id:stored.id,module:stored.module,company:stored.company,status:stored.status,revision:stored.revision,updated_at:stored.updated_at,mutation:stored.mutation,data});
 }
 return out;
};
// PostgreSQL jsonb reorders object keys. Compare flat payroll entries by key/value,
// preserving types, duplicates and every field, independently of serialization order.
const samePayrollParts=(left,right)=>{
 if(!Array.isArray(left)||!Array.isArray(right)||left.length!==right.length)return false;
 const normalize=parts=>parts.map(part=>JSON.stringify(part,Object.keys(part).sort())).sort();
 const valid=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.values(p).every(v=>v===null||typeof v!=='object');
 if(!left.every(valid)||!right.every(valid))return false;
 const a=normalize(left),b=normalize(right);
 return a.every((v,i)=>v===b[i]);
};
const scheduledMatches=(expected,row)=>cents(expected.scheduled_deduction)===cents(row.scheduled_deduction)&&
 samePayrollParts(expected.scheduled_deduction_allocations||[],row.scheduled_deduction_allocations||[]);
const assertScheduledDeduction=(calculate,row,month)=>{
 const expected=calculate(row.employee_id,month,exactPayoutNet(row)/100+Number(row.scheduled_deduction||0),Number(row.bank_amount||0));
 if(!scheduledMatches(expected,row))throw Error('تغيرت الخصومات المعتمدة للموظف '+(row.employee_name||'')+'؛ زامن الخصومات في المسير وراجع توزيع الراتب.');
};
const loanBalanceCents=(loan,context)=>Math.max(0,cents(loan.data.amount)-(context.sums.get(loan.id)||0));
const autoAdvanceAllocations=calculatePayrollAdvances;
// When a previously paid suspension is reclassified, the same interval may already
// have been entered as the entire absence. Never charge those same days twice.
// Preserve unrelated absences and manual days added on top of previous automatic days.
const manualDaysAfterSuspension=(d,attendance,previous,input=d.absence_days)=>{
 const total=Number(input||0),manual=Math.max(0,total-previous);
 if(!manual||previous||total!==Number(d.absence_days)||manual!==attendance.absence_days||
    manual!==attendance.suspension_unpaid_days||attendance.suspension_parts?.length!==1||
    d.suspension_parts?.length!==1)return manual;
 const old=d.suspension_parts[0],current=attendance.suspension_parts[0];
 return current.salary_treatment==='through_last_work_day'&&old.salary_treatment==='paid'&&
   old.suspension_id===current.suspension_id&&old.from===current.from&&old.through===current.through&&
   old.days===manual&&current.days===manual?0:manual;
};
const suspensionFields=a=>({suspension_days:a.suspension_days||0,suspension_unpaid_days:a.suspension_unpaid_days||0,suspension_pending_days:a.suspension_pending_days||0,suspension_parts:a.suspension_parts||[],...(a.resignation_id?{resignation_id:a.resignation_id,resignation_last_day:a.resignation_last_day,resignation_days:a.resignation_days}:{})});
const suspensionChanged=(d,a)=>Boolean(a.resignation_id&&(d.resignation_id!==a.resignation_id||d.resignation_last_day!==a.resignation_last_day||Number(d.resignation_days)!==a.resignation_days))||Number(d.suspension_days||0)!==Number(a.suspension_days||0)||Number(d.suspension_unpaid_days||0)!==Number(a.suspension_unpaid_days||0)||Number(d.suspension_pending_days||0)!==Number(a.suspension_pending_days||0)||!samePayrollParts(d.suspension_parts||[],a.suspension_parts||[]);
const checkSuspensionForApproval=(d,records,month,individual=false)=>{
 const wage=Number(d.salary??(Number(d.basic||0)+Number(d.housing||0)+Number(d.transport||0)));
 const a=payrollAttendanceForSalary(records,d.employee_id,month,wage);
 const days=Number(d.absence_days??0),limit=payrollMonthDays(month);
 const name=d.employee_name||d.employee_number||'';
 if(a.resignation_id&&(d.resignation_id!==a.resignation_id||d.resignation_last_day!==a.resignation_last_day||Number(d.resignation_days)!==a.resignation_days||days<a.absence_days||Number(d.return_absence_days)!==a.absence_days))throw Error('زامن مستحقات الاستقالة حتى تاريخ اعتمادها قبل الاعتماد');
 if(a.suspension_pending_days)throw Error('حدد معاملة الراتب لقرار الإيقاف للموظف '+name+' قبل الاعتماد');
 if(!Number.isFinite(wage)||wage<0||!Number.isFinite(days)||days<0||days>limit||
    !Number.isFinite(Number(d.absence_deduction??0))||cents(d.absence_deduction)!==cents(salaryAbsenceDeduction(wage,days,month)))
   throw Error('راجع أيام الغياب وخصمها في راتب الموظف '+name+' قبل الاعتماد');
 const changed=suspensionChanged(d,a);
 if(!changed&&!a.suspension_days&&!a.resignation_id)return {};
 const prior=Number(d.return_absence_days??(d.return_to_work_at?days:0));
 const manual=days<prior?-1:manualDaysAfterSuspension(d,a,prior);
 const expected=Math.min(limit,manual+a.absence_days);
 // Never replace a reviewed amount, infer pay treatment or add automatic days twice.
 if(!Number.isFinite(prior)||prior<0||manual<0||expected!==days||days<a.absence_days||
    cents(salaryAbsenceDeduction(wage,expected,month))!==cents(d.absence_deduction))
  throw Error('تغير استحقاق الموظف '+name+' بسبب الإيقاف أو الغياب. راجع راتب هذا الموظف واحفظه قبل الاعتماد.');
 const stale=changed||prior!==a.absence_days||Number(d.return_payable_days??(limit-days))!==limit-days;
 if(!stale)return {};
 if(!individual)throw Error('تغير قرار الإيقاف للموظف '+name+'، راجع سجل الموظف قبل اعتماد المسير.');
 // A single handoff saves the corrected snapshot atomically with the approved revision.
 // All remaining salary, project, loan and payment split checks must still succeed.
 return {...suspensionFields(a),return_absence_days:a.absence_days,return_payable_days:limit-days};
};
const suspensionBank=(configured,available,a)=>a.resignation_days>0?Math.min(Math.max(0,available),configured):a.suspension_unpaid_days>0?Math.min(Math.max(0,available),configured):configured;
const allocateEditedAdvanceTotal=(context,employeeId,month,totalCents,existing=[])=>{
 if(totalCents<=0)return [];
 const pool=context.loans.filter(r=>(r.data.payroll_deduction_employee_id||r.data.employee_id)===employeeId&&loanBalanceCents(r,context)>0).sort((a,b)=>String(a.data.first_month||a.data.date).localeCompare(String(b.data.first_month||b.data.date)));
 const original=new Map((Array.isArray(existing)?existing:[]).map(a=>[a.advance_id,cents(a.amount)]));
 let remaining=totalCents;const allocations=[];
 for(const loan of [...pool].sort((a,b)=>Number(original.has(b.id))-Number(original.has(a.id)))){
  const balance=loanBalanceCents(loan,context);
  const part=Math.min(remaining,balance);
  if(part>0){allocations.push({advance_id:loan.id,amount:part/100});remaining-=part}
  if(!remaining)break;
 }
 if(remaining>0)throw Error('خصم السلف يتجاوز الرصيد القائم للسلف المصروفة؛ لا يمكن حفظ خصم زائد');
 return allocations;
};


// Only a privileged, independently recorded audit authorization can enable the
// specific inactive earned-wage line. Client-supplied fields cannot grant this exception.
async function verifyEarnedDueAudit(row,employee,paidIds,records,month){
 const a=row.data?.finance_earned_due_authorization;
 if(!a)return;
 if(!earnedSuspensionAuthorization(row,employee,paidIds,records,month))throw Error('تغيرت بيانات مستحقات الإيقاف المعتمدة؛ راجع التفويض');
 const audit=await db.prepare("SELECT details FROM audit WHERE id=? AND record_id=? AND action=?").bind(a.audit_id,row.id,'finance_earned_due_authorized').first();
 let details;try{details=JSON.parse(audit?.details||'null');}catch{}
 if(!details||Object.keys(a).some(key=>details[key]!==a[key]))throw Error('تفويض صرف مستحقات الإيقاف غير موثق');
}

// The same financial, attendance, allocation and deduction checks protect both individual and selected bulk approvals.
async function validateFinanceHandoff(row,freshBatch,attendanceRecords,shared=null){
    const hold=shared?.returnHolds?payrollReturnHoldForMonth(shared.returnHolds.get(row.data.employee_id),freshBatch.data.month):payrollReturnHold(attendanceRecords,row.data.employee_id,freshBatch.data.month);
    if(hold)throw Error(payrollHoldReason(hold));
 const d=row.data;
    if(individualFinanceReserved(row))throw Error('سبق إحالة الراتب للمالية؛ أعده للمراجعة أولاً');
    if(!projectsFinanceReady(row,freshBatch))throw Error('أكمل مراجعة الراتب وتوزيعه المالي قبل الإرسال');
    const allAttendance=attendanceRecords;
    const attendancePatch=checkSuspensionForApproval(d,allAttendance,freshBatch.data.month,true);
    const masterRow=shared?.masterRows?null:await db.prepare("SELECT * FROM records WHERE id=? AND module='employees'").bind(d.employee_id).first();
    const master=shared?.masterRows?shared.masterRows.get(d.employee_id):(masterRow?parse(masterRow):null);
    const paidIds=shared?.paidIds??new Set(approvedPaidLeaves(allAttendance,freshBatch.data.month).map(r=>r.data.employee_id));
    if(!eligibleForPayroll(master,paidIds,allAttendance,freshBatch.data.month)||canonicalCompany(master.data.working_company||master.company)!==canonicalCompany(freshBatch.company))throw Error('راجع حالة الموظف وشركة العمل قبل الإرسال');
    if(canonicalCompany(d.cost_company||freshBatch.company)!==canonicalCompany(freshBatch.company))throw Error('راجع شركة تحميل الراتب');
    await validatedProjectAllocation(db,d.cost_allocations,payrollAllocationPrimary(d,master.data),canonicalCompany(freshBatch.company),shared?.projectMap??null,payrollAllocationEmployee(d,master.data));
    const calculateScheduled=shared?.calculateScheduled??await scheduledDeductionContext(db);
    assertScheduledDeduction(calculateScheduled,d,freshBatch.data.month);
    const gross=Number(d.salary??(Number(d.basic||0)+Number(d.housing||0)+Number(d.transport||0)));
    const cap=Math.max(0,cents(gross)+cents(d.bonus)+cents(d.extra_allowance)+cents(d.overtime)-cents(d.absence_deduction)-cents(d.deductions));
    const expected=autoAdvanceAllocations(shared?.loans??await paidLoanContext(),d.employee_id,freshBatch.data.month,cap,d.unscheduled_advance_deduction);
    const key=a=>JSON.stringify(a.map(x=>[String(x.advance_id),cents(x.amount)]));
    if(key(expected)!==key(Array.isArray(d.advance_allocations)?d.advance_allocations:[])||cents(d.advance_deduction)!==expected.reduce((n,x)=>n+cents(x.amount),0))throw Error('زامن أقساط السلف قبل اعتماد الراتب');
    const attendance=payrollAttendanceForSalary(allAttendance,d.employee_id,freshBatch.data.month,gross);
    if(Number(d.absence_days||0)<attendance.absence_days||cents(d.absence_deduction)!==cents(salaryAbsenceDeduction(gross,Number(d.absence_days||0),freshBatch.data.month)))throw Error('زامن أيام الغياب والإيقاف قبل الإرسال');
    if(exactPayoutNet(d)!==cents(gross)+cents(d.bonus)+cents(d.extra_allowance)+cents(d.overtime)-cents(d.absence_deduction)-cents(d.advance_deduction)-cents(d.deductions)-cents(d.scheduled_deduction))throw Error('صافي الراتب لا يطابق الاستحقاقات والخصومات');
    return attendancePatch;
}
// Group approval may acknowledge only a fully matching, current financial snapshot.
 // It never fills a missing allocation, changes pay, or overrides a manual rejection.
// These are generated synchronization markers, not unresolved financial exceptions.
const projectSyncNotices=new Set(['تغير مشروع الموظف','تغير تخصيص مشاريع الموظف','تم ربط المشروع المركزي','نقل مسودة الراتب إلى شركة العمل الفعلية بناء على طلب المستخدم']);
const groupSyncNotices=new Set([...projectSyncNotices,managerMonthlyReviewNotice,'تصحيح خصم الإجازة المعتمدة','استحقاق الأجر حتى آخر يوم عمل','استحقاق الراتب حتى اعتماد الاستقالة','يلزم المراجعة','تحديث تلقائي لقسط السلفة بعد توثيق صرفها','مزامنة قسط السلفة من الكاش أولًا ثم التحويل عند عدم كفايته','مزامنة الخصم المجدول من الكاش ثم التحويل البنكي','تجب مراجعة توزيع الراتب','مزامنة توزيع الكاش والتحويل من سجل الموظفين','تغير الراتب أو توزيع الصرف من سجل الموظفين','يلزم إعادة المراجعة','مزامنة آلية لخصم السلف والغياب بعد المباشرة','يلزم إعادة مراجعة توزيع الراتب','اعتماد مباشرة الموظف','يلزم مراجعة حضور الشهر وتوزيع الراتب','مطابقة الراتب مع سجل الموظف','مطابقة الراتب وتوزيع الصرف مع سجل الموظف','استكمال مركز التكلفة من سجل الموظف','نقل المسير لشركة العمل حسب سجل الموظف']);
const payrollReviewNotices=d=>[...new Set(String(d.review_reason||'').split('؛').map(x=>x.trim()).filter(Boolean))];
const knownSyncReview=(notices,allowEmpty=false)=>notices.length?notices.every(x=>groupSyncNotices.has(x)):allowEmpty;
function payrollAllocationEmployee(d,master){
 const recorded=String(d.project_id||'');
 // Use the recorded assignment for this month's financial validation. Access to
 // the row still uses the employee's current manager and existing role checks.
 return recorded?{...master,project_id:recorded,delegated_manager_email:d.payroll_assignment_manager_email??(recorded===master.project_id?master.delegated_manager_email:'')}:master;
}
function payrollAllocationPrimary(d,master){return d.cost_project_id||d.project_id||master.project_id;}
function groupReviewedSnapshot(row,batch,master,actor,now){
 const d=row.data;
 if(!master||master.data._deleted||master.data._archived)throw Error('سجل الموظف غير موجود');
 if(d.monthly_inputs_pending)throw Error('استحقاقات الموظف تحتاج مزامنة قبل الاعتماد');
 if(projectsFinanceReady(row,batch))return row; // a previously confirmed exception remains subject to handoff validation
 const md=master.data;
 if(['salary','basic','housing','transport'].some(k=>md[k]==null||d[k]==null||!Number.isFinite(Number(md[k]))||!Number.isFinite(Number(d[k]))||cents(md[k])!==cents(d[k])))throw Error('اختلاف الراتب عن سجل الموظف');
 if(cents(d.salary)!==cents(d.basic)+cents(d.housing)+cents(d.transport))throw Error('الراتب الأساسي والبدلات لا تطابق إجمالي الأجر');
 const notices=payrollReviewNotices(d);
 const syncOnly=knownSyncReview(notices,Boolean(d.manager_projects_sent_at));
 if(d.needs_review&&!syncOnly){
  const unknown=notices.filter(x=>!groupSyncNotices.has(x)).join('؛ ');
  throw Error('استثناء يحتاج مراجعة فردية: '+(unknown||'سبب المراجعة غير محدد')+' — افتح تعديل البيانات أو أعد الراتب للمدير لتصحيحه، ثم أعد المعاينة');
 }
 if(!['net','cash_amount','bank_amount'].every(k=>d[k]!=null&&Number.isFinite(Number(d[k]))&&Number(d[k])>=0))throw Error('بيانات الصرف غير مكتملة');
 const split=payrollPaymentDefaults(md,d.net,Number(d.absence_deduction||0)+Number(d.advance_deduction||0)+Number(d.scheduled_deduction||0));
 if(Number(d.suspension_unpaid_days||0)>0){split.bank_amount=Math.min(split.bank_amount,Number(d.net||0));split.cash_amount=rounded(Math.max(0,Number(d.net||0)-split.bank_amount));}
 if(cents(split.bank_amount)!==cents(d.bank_amount)||cents(split.cash_amount)!==cents(d.cash_amount))throw Error('توزيع الصرف مختلف عن السجل');
 return {...row,data:{...d,split_confirmed:true,needs_review:syncOnly?false:d.needs_review,reviewed_by:actor,reviewed_at:now,review_method:'manager_group_matching',review_notice_resolved_at:syncOnly?now:d.review_notice_resolved_at}};
}
// A short-lived signed receipt proves this exact authorized preview was fetched.
const previewReceiptWindow=30*60*1000;
async function previewSigningKey(){
 const secret=env.REVIEW_PREVIEW_SECRET||globalThis.Deno?.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(typeof secret!=='string'||secret.length<32)throw Error('معاينة الرواتب غير متاحة مؤقتًا؛ حاول لاحقًا');
 return crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
function previewReceiptText({row,batch,master,actor,kind,time,nonce}){
 return JSON.stringify(['maskan-payroll-preview-v1',String(actor).toLowerCase(),kind,row.id,row.revision,batch.id,batch.revision,master.id,master.revision,time,nonce]);
}
async function createPreviewReceipt(context){
 const time=Date.now(),nonce=crypto.randomUUID(),key=await previewSigningKey();
 const signature=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(previewReceiptText({...context,time,nonce})));
 return {time,nonce,signature:Array.from(new Uint8Array(signature),x=>x.toString(16).padStart(2,'0')).join('')};
}
async function checkPreviewReceipt(receipt,context){
 if(!receipt||!Number.isSafeInteger(receipt.time)||receipt.time>Date.now()+1000||Date.now()-receipt.time>previewReceiptWindow||!/^[0-9a-f-]{36}$/i.test(String(receipt.nonce||''))||!/^[0-9a-f]{64}$/.test(String(receipt.signature||'')))return false;
 const bytes=Uint8Array.from(receipt.signature.match(/../g),x=>parseInt(x,16));
 return crypto.subtle.verify('HMAC',await previewSigningKey(),bytes,new TextEncoder().encode(previewReceiptText({...context,time:receipt.time,nonce:receipt.nonce})));
}
function safePayrollPreview(row,batch,master,directory){
 const d=row.data,m=master.data,projectName=id=>{const p=directory.find(x=>x.module==='projects'&&x.id===id);return p?.data?.name||'غير محدد'};
 const fields=['basic','housing','transport','salary','overtime_hours','overtime','bonus','extra_allowance','absence_days','absence_deduction','advance_deduction','unscheduled_advance_deduction','scheduled_deduction','deductions','net','cash_amount','bank_amount','suspension_days','suspension_unpaid_days','monthly_inputs_pending','review_reason','exception_note'];
 const masterFields=['name','code','employee_number','job','employment_status','basic','housing','transport','salary','bank_amount','payment_method','working_company'];
 return {employee:Object.fromEntries(masterFields.map(k=>[k,m[k]??null])),employee_name:m.name||d.employee_name||'',employee_number:m.code||m.employee_number||d.employee_number||'',company:batch.company,source_company:master.company,month:batch.data.month,project:projectName(m.project_id),payroll_project:d.project_name||projectName(d.project_id),payroll_project_stale:String(d.project_id||'')!==String(m.project_id||''),cost_company:d.cost_company||batch.company,allocations:(Array.isArray(d.cost_allocations)?d.cost_allocations:[]).map(a=>({project:projectName(a.project_id),percent:a.percent})),cost_project:d.cost_project_name||projectName(d.cost_project_id||d.project_id),manager_name:d.manager_name||m.manager||m.direct_manager||'',salary:Object.fromEntries(fields.map(k=>[k,d[k]??null])),payout_rounding_preview:newPayoutRounding(d),revision:row.revision,batch_revision:batch.revision,employee_revision:master.revision};
}
// Missing enrollments are determined from the whole payroll period, not the currently visible queue.
function missingPayrollEnrollmentCandidates(staff,batches,periodRows,month,currentMonth,requestedCompanies,mayCreateBatch){
 const paid=new Set(approvedPaidLeaves(staff,month).map(r=>r.data.employee_id));
 const holds=payrollReturnHoldIndex(staff);
 const byEmployee=new Map();
 for(const row of periodRows){
  if(row.data.month!==month)continue;
  const id=row.data.employee_id;
  if(!byEmployee.has(id))byEmployee.set(id,[]);
  byEmployee.get(id).push(row);
 }
 const activeBatches=batches.filter(b=>!b.data._deleted&&!b.data._archived);
 const result=[];
 for(const employee of staff){
  if(employee.module!=='employees'||employee.data._deleted||employee.data._archived)continue;
  const d=employee.data,company=canonicalCompany(d.working_company||employee.company);
  if(!requestedCompanies.includes(company))continue;
  if(d.hire_date&&String(d.hire_date).slice(0,7)>month)continue;
  const history=byEmployee.get(employee.id)||[];
  // An explicit same-company exclusion requires the separate restore workflow.
  // A paid or non-excluded record at another company also prevents duplicate pay.
  if(history.some(r=>r.company===company||!r.data.excluded||r.status==='paid'||r.data.paid_at||individualFinanceReserved(r)))continue;
  const status=String(employeeStatusAt(employee,month)||'').trim();
  const hold=payrollReturnHoldForMonth(holds.get(employee.id),month);
  const eligible=eligibleForPayroll({...employee,payroll_return_hold:hold},paid,staff,month);
  const active=['active','نشط','على رأس العمل','علي راس العمل'].includes(status);
  if(!eligible&&!active&&!d.manager_profile_pending_finance&&!hold)continue;
  const companyBatches=activeBatches.filter(b=>b.company===company&&b.data.month===month);
  const batch=companyBatches.length===1?companyBatches[0]:null;
  let reason='';
  const salary=Number(d.salary??d.total_monthly_salary??(Number(d.basic||0)+Number(d.housing||0)+Number(d.transport||0)));
  const components=[d.basic??d.basic_salary??0,d.housing??d.housing_allowance??0,d.transport??d.transport_allowance??0].map(Number);
  if(hold)reason=payrollHoldReason(hold);
  else if(d.manager_profile_pending_finance===true)reason='بانتظار استكمال البيانات المالية';
  else if(!eligible)reason='الحالة الوظيفية غير مؤهلة للمسير';
  else if(!Number.isFinite(salary)||salary<=0||salary>10000000||components.some(n=>!Number.isFinite(n)||n<0||n>10000000))reason='يرجى استكمال ومراجعة الراتب في سجل الموظف';
  else if(companyBatches.length>1)reason='توجد مسيرات متكررة للشركة؛ يلزم مراجعتها';
  else if(activeBatches.some(b=>b.company===company&&b.data.month>month))reason='تم توليد مسير أحدث للشركة';
  else if(batch&&(batch.status!=='draft'||batch.data.paid_at))reason='المسير غير متاح للإضافة إلا بعد إعادته للتجهيز';
  else if(!batch&&(month!==currentMonth||!mayCreateBatch))reason='لا يوجد مسير مفتوح للشركة لهذا الشهر';
  else if(!batch&&batches.some(b=>b.company===company&&b.data.month===month))reason='يوجد مسير مؤرشف أو محذوف؛ يلزم مراجعته';
  result.push({employee_id:employee.id,employee_revision:employee.revision,company,source_company:employee.company,employee_name:String(d.name||d.employee_name||''),employee_number:String(d.code||d.employee_number||employee.code||''),job:String(d.job||''),project:String(d.project_name||''),manager:String(d.manager||''),hire_date:String(d.hire_date||''),batch_id:batch?.id||null,batch_revision:batch?.revision??null,can_add:!reason,reason:reason||(!batch?'إنشاء مسير الشركة':'جاهز للإضافة')});
 }
 return result.sort((a,b)=>a.company.localeCompare(b.company,'ar')||a.employee_name.localeCompare(b.employee_name,'ar'));
}
async function missingPayrollSnapshot(month){
 const staff=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','leave','returns','work_suspensions')").all()).results.map(parse);
 const batches=(await db.prepare("SELECT * FROM records WHERE module='payroll_batches'").all()).results.map(parse);
 const periodRows=(await db.prepare("SELECT * FROM records WHERE module='payroll' AND data::jsonb->>'month'=?").bind(month).all()).results.map(parse);
 return {staff,batches,periodRows};
}
export async function POST(req){
 try{
  // The Next.js proxy validates the browser Origin against the site Origin.
  // Supabase edge routing can rewrite req.url, so comparing that internal URL
  // with the public Origin incorrectly blocks authorized payroll generation.
  // All mutations still require verified JWT, active session, role and scope.
  const u=operationalActor(await identity());
  const input=await req.json();
  const execute=async(body=input,financeShared=null)=>{
  const requestedAction=String(body.action||'');
  const managerInputs=requestedAction==='manager_update_employee';
  const action=managerInputs?'update':requestedAction;
  const generationAllowed=action==='generate'&&canGenerateMonthlyPayroll(u,permission);
  if(action==='generate'&&!generationAllowed)return err('توليد مسير الرواتب من اختصاص المدير العام والإدارة المالية فقط',403);
  // Recipient numbers are read from the server-only Vault, never embedded in the public frontend or repository.
  const recipientSettingsName='maskan_finance_wa_recipients_v2';
  const loadNoticeContacts=async()=>db.readTransaction(async()=>{
   const names=['maskan_finance_wa_executive_phone','maskan_finance_wa_projects_phone','maskan_finance_wa_additional_phone'];
   const stored=(await db.prepare('SELECT name,decrypted_secret AS phone FROM vault.decrypted_secrets WHERE name IN (?,?,?)').bind(...names).all()).results;
   const saved=Object.fromEntries(stored.map(r=>[r.name,String(r.phone||'').trim()]));
   if(stored.some(r=>!/^9665\d{8}$/.test(saved[r.name])))throw Error('إعداد مستلمي إشعار المالية غير صالح');
   const extra=saved[names[2]]||'',fallbacks={EXECUTIVE_PHONE:saved[names[0]],PROJECTS_PHONE:saved[names[1]]};
   const initial=financeWhatsAppContacts(undefined,extra,fallbacks).map(r=>({...r,name:financeRecipientDefaultName(r.role)}));
   const setting=await db.prepare('SELECT id,decrypted_secret AS settings FROM vault.decrypted_secrets WHERE name=?').bind(recipientSettingsName).first();
   const contacts=setting?financeRecipientSettings(JSON.parse(setting.settings),initial.map(r=>r.role)):initial;
   const version=await financeRecipientVersion(contacts);
   return {extra,fallbacks,contacts,version,settingId:setting?.id||null,override:setting?contacts:null};
  });
  const pendingFinanceNotices=async(month)=>{
    const records=(await db.prepare("SELECT * FROM records WHERE module IN ('payroll','payroll_batches') AND data::jsonb->>'month'=?").bind(month).all()).results.map(parse);
    const batches=new Map(records.filter(r=>r.module==='payroll_batches').map(r=>[r.id,r]));
    return records.filter(r=>financeNoticePending(r)&&individualPayrollOpen(batches.get(r.data.batch_id)));
   };
   const recipientResponse=data=>{
   return {ok:true,status:'finance_notice_recipients',contacts:data.contacts,recipient_version:data.version,automatic_ready:false,automatic_status:'manual_only'};
  };
  if(action==='finance_notice_recipients'||action==='finance_notice_recipients_save'){
   if(!financeWorkspaceAccess(u,permission))return err('إعداد مستلمي الإشعار مخصص للمدير المالي',403);
   if(action==='finance_notice_recipients')return response(recipientResponse(await loadNoticeContacts()));
   if(body.confirm_save!==true||typeof body.recipient_version!=='string')return err('أكد حفظ إعدادات المستلمين',400);
   return await db.transaction(async()=>{
    const current=await loadNoticeContacts();
    if(body.recipient_version!==current.version)return err('تغيرت إعدادات المستلمين؛ أعد التحميل قبل الحفظ',409);
    const contacts=financeRecipientSettings(body.contacts,current.contacts.map(r=>r.role)),version=await financeRecipientVersion(contacts);
    if(version===current.version)return response(recipientResponse(current));
    const secret=JSON.stringify(contacts);
    if(current.settingId)await db.prepare('SELECT vault.update_secret(?::uuid,?,NULL,NULL,NULL)').bind(current.settingId,secret).first();
    else await db.prepare('SELECT vault.create_secret(?,?,?,NULL) AS id').bind(secret,recipientSettingsName,'إعدادات مستلمي إشعار اعتماد الرواتب').first();
    const audited=await db.batch([db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),u.email,recipientSettingsName,'finance_notice_recipients_updated',nowIso(),JSON.stringify({previous_version:current.version,version,changed_roles:contacts.filter((c,i)=>c.phone!==current.contacts[i].phone||c.name!==current.contacts[i].name).map(c=>c.role)}))]);
    if(Number(audited[0]?.meta?.changes)!==1)throw Error('تعذر تسجيل سجل التدقيق؛ لم تحفظ التعديلات');
    const updated=await loadNoticeContacts();if(updated.version!==version)throw Error('تعذر التحقق من حفظ إعدادات المستلمين');
    return response(recipientResponse(updated));
   });
  }
  const previewAction=['review_preview_open','review_preview_confirm'].includes(action),previewKind=String(body.kind||'');
  const managerHandoff=['manager_review_employee','manager_submit_employee','manager_bulk_submit'].includes(action)||previewAction&&previewKind==='manager';
   if(restrictedDirectorPayroll(u)&&!managerHandoff&&!managerInputs)return err('هذه العملية تتطلب صلاحية اعتماد إدارة المشاريع العامة؛ استخدم مدخلات الموظف المخصص ومراجعته وإرساله',403);
  // Project managers submit only explicitly granted monthly inputs through ERP.
  // A separately designated finance actor retains its existing finance actions.
  if(u.role==='project_manager'&&!managerHandoff&&!managerInputs&&!generationAllowed&&!(isFinance(u)&&['finance_approve','approve_employee_finance','finance_approve_selected','finance_confirm_notice','finance_notice_pdf','finance_adjust_split','finance_schedule_options','finance_schedule_preview','finance_schedule_save','finance_pay','return','return_employee_finance','pay_employee_finance','finance_pay_channels'].includes(action)))return err('هذه العملية ليست ضمن صلاحيات مدير المشروع',403);
  if(assignedEmployeeScopeRequired(u)&&!managerHandoff&&!managerInputs&&!generationAllowed&&!(isFinance(u)&&['approve_employee_finance','finance_approve_selected','finance_confirm_notice','finance_notice_pdf','finance_adjust_split','finance_schedule_options','finance_schedule_preview','finance_schedule_save','return_employee_finance','pay_employee_finance','finance_pay_channels'].includes(action)))return err('إجراء المسير العام ليس ضمن تخصيص مدير المشروع',403);
  const perms=typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{};
  const restrictedSubmit=action==='submit'&&u.role==='administrative_assistant'&&perms['monthly_submit:approve']===true&&permission(u,'payroll_batches','view');
  if(!restrictedSubmit&&!(managerHandoff&&managerPayrollHandoffAccess(u,permission))&&!(managerInputs&&managerPayrollMonthlyEditKeys(u,permission).length)&&(!permission(u,'salary_data','view')||!permission(u,'payroll','view')))return err('غير مخول بالوصول إلى الرواتب',403);
  // Conservative restriction until non-cost payroll operations are individually classified.
  const costRestricted=!permission(u,'cost_changes','edit');
  const financeDecision=isFinance(u)&&permission(u,'payroll','pay')&&permission(u,'payroll_batches','pay')&&['finance_approve','approve_employee_finance','finance_approve_selected','finance_confirm_notice','finance_notice_pdf','finance_adjust_split','finance_schedule_options','finance_schedule_preview','finance_schedule_save','finance_pay','return','return_employee_finance','pay_employee_finance','finance_pay_channels'].includes(action);
  const singleSubmittedReview=action==='review_matching'&&typeof body.row_id==='string'&&Boolean(body.row_id);
  const directorDecision=isProjectsDirector(u)&&permission(u,'payroll','approve')&&(['review_preview_open','review_preview_confirm','projects_approve','send_employee_finance','projects_bulk_send_finance','projects_stage_approve','projects_stage_selected','projects_review_stage_selected','projects_return_manager','projects_unstage','projects_basket_send_finance','projects_basket_approve_send','projects_manager_group_approve','projects_manager_group_reject','return'].includes(action)||singleSubmittedReview&&permission(u,'payroll_batches','approve'));
  const monthlyFields={overtime_hours:'monthly_overtime:edit',absence_days:'monthly_absence:edit',bonus:'monthly_bonus:edit',extra_allowance:'monthly_allowance:edit',deductions:'monthly_deductions:edit',unscheduled_advance_deduction:'monthly_deductions:edit'};
  const limitedUpdate=!managerInputs&&action==='update'&&isPrep(u)&&permission(u,'payroll','edit')&&Object.values(monthlyFields).some(k=>perms[k]===true);
  if(!restrictedSubmit&&!managerHandoff&&!managerInputs&&costRestricted&&!financeDecision&&!directorDecision&&!limitedUpdate&&!generationAllowed)return err('تعديل المسير مقيد بصلاحيات التكاليف',403);
  const modern=true; // Enforce the current workflow for all clients.
  const prepAllowed=isPrep(u);
  const now=nowIso(),mutation=crypto.randomUUID();
  // A manual WhatsApp confirmation is an audited workflow step, never a payment.
  // Validate every exact approved revision and its company before writing any marker.
  if(action==='finance_confirm_notice'||action==='finance_notice_pdf'){
   const pdfOnly=action==='finance_notice_pdf';
   if(!financeWorkspaceAccess(u,permission))return err('تأكيد إشعار الصرف مخصص للمدير المالي',403);
   if(!pdfOnly&&body.method&&body.method!=='manual_whatsapp_confirmation')return err('الإرسال الآلي متوقف؛ استخدم واتساب يدويًا',400);
   const {contacts,version,override}=pdfOnly?{contacts:[],version:null}:await loadNoticeContacts();
   const roles=contacts.map(r=>r.role);
   if(!pdfOnly&&(override||body.recipient_version)&&body.recipient_version!==version)return err('تغيرت بيانات المستلمين؛ أعد فتح إشعار واتساب',409);
   if(!pdfOnly&&(body.recipient_version!==version||!Array.isArray(body.recipient_roles)||body.recipient_roles.length!==roles.length||!roles.every(role=>body.recipient_roles.includes(role))))return err('أكد إرسال الإشعار لجميع المستلمين المعتمدين',400);
   return await (pdfOnly?db.readTransaction:db.transaction)(async()=>{
   if(!pdfOnly&&(await loadNoticeContacts()).version!==version)throw Error('تغيرت بيانات المستلمين؛ تحقق من الإرسال وأعد فتح الإشعار');
   if(!financeWorkspaceAccess(u,permission))return err('تأكيد إشعار الصرف مخصص للمدير المالي',403);
   const selected=body.items;
   if((pdfOnly?body.confirm_pdf!==true:body.confirm_notice!==true)||!validMonth(body.month)||!Array.isArray(selected)||!selected.length||selected.length>1000||selected.some(x=>!x||typeof x.row_id!=='string'||!x.row_id||typeof x.batch_id!=='string'||!x.batch_id||!Number.isSafeInteger(x.revision)||!Number.isSafeInteger(x.batch_revision))||new Set(selected.map(x=>x.row_id)).size!==selected.length)return err('حدد الرواتب المعتمدة وأكد إرسال الإشعار للمستلمين',400);
   const pending=await pendingFinanceNotices(body.month);
    if(!financeNoticeCoversAll(pending,selected))return err('يجب إرسال كامل الرواتب المعتمدة غير المرسلة لجميع الشركات؛ حدّث الإشعار',409);
    const ids=[...new Set(selected.flatMap(i=>[i.batch_id,i.row_id]))];
   const all=(await db.prepare("SELECT * FROM records WHERE module IN ('payroll','payroll_batches') AND id IN (SELECT jsonb_array_elements_text(?::text::jsonb)) ORDER BY id"+(pdfOnly?"":" FOR UPDATE")).bind(JSON.stringify(ids)).all()).results.map(parse);
   const byId=new Map(all.map(r=>[r.id,r])),mutations=[],noticeRows=[];
   const employeeIds=[...new Set(selected.map(i=>byId.get(i.row_id)?.data?.employee_id).filter(Boolean))];
   const noticeEmployees=new Map((await db.prepare("SELECT * FROM records WHERE module='employees' AND id IN (SELECT jsonb_array_elements_text(?::text::jsonb)) ORDER BY id"+(pdfOnly?"":" FOR SHARE")).bind(JSON.stringify(employeeIds)).all()).results.map(parse).map(r=>[r.id,r]));
   const directory=assignedEmployeeScopeRequired(u)?(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse):null;
   for(const i of selected){
    const row=byId.get(i.row_id),b=byId.get(i.batch_id),d=row?.data||{};
    if(!b||b.module!=='payroll_batches'||!allowed(u,b.company)||!row||directory&&!managerPayrollScope(u,directory).includes(row))return err('الراتب خارج نطاق الصلاحيات',403);
    if(row.module!=='payroll'||row.company!==b.company||d.batch_id!==b.id||d.month!==body.month||b.data.month!==body.month||b.revision!==i.batch_revision||row.revision!==i.revision||!individualPayrollOpen(b)||row.status==='paid'||d.excluded||d._deleted||d._archived||d.paid_at||!d.individual_finance_sent_at||Number(d.individual_finance_revision)!==row.revision||!d.individual_finance_approved_at||Number(d.individual_finance_approved_revision)!==row.revision||!d.split_confirmed||cents(d.net)<=0||cents(d.bank_amount)+cents(d.cash_amount)!==cents(d.net))throw Error('تغيرت حالة راتب أو اعتماده؛ حدّث كشف الإشعار');
    
    const sponsor=financeNoticeSponsorCompany(row,noticeEmployees.get(d.employee_id));
    if(!sponsor||i.notice_company!==sponsor)throw Error('تغيرت الشركة الكفيلة أو نسخة الإشعار؛ حدّث الصفحة وأعد تجهيز الإشعار');
    // Only the outgoing aggregate is projected; the original payroll company
    // and revision remain the authority for accounting and optional notice auditing.
    noticeRows.push({...row,company:sponsor});
    if(pdfOnly)continue;
    const next=row.revision+1,updated={...d,individual_finance_revision:next,individual_finance_approved_revision:next,finance_notice_confirmed_at:now,finance_notice_confirmed_by:u.email,finance_notice_approval_at:d.individual_finance_approved_at,finance_notice_confirmed_revision:next};
    mutations.push({row_id:row.id,expected_revision:row.revision,batch_id:b.id,batch_revision:b.revision,batch_status:b.status,updated_data:JSON.stringify(updated),audit_id:crypto.randomUUID(),audit_action:'payroll_finance_notice_confirmed',audit_details:JSON.stringify({batch_id:b.id,month:body.month,notice_company:sponsor,payroll_company:row.company,net:d.net,bank:d.bank_amount,cash:d.cash_amount,approval_revision:row.revision,confirmed_revision:next,recipient_roles:roles,recipient_version:version,method:'manual_whatsapp_confirmation'})});
   }
   if(pdfOnly){const pdf=await financeDetailedNoticePdf(noticeRows,body.month);return response({ok:true,status:'finance_notice_pdf',filename:'Maskan-HR-Payroll-'+body.month+'.pdf',pdf_base64:financePdfBase64(pdf),count:noticeRows.length});}
   const result=await db.prepare(`WITH input AS (
      SELECT * FROM jsonb_to_recordset(?::text::jsonb) AS x(row_id text,expected_revision integer,batch_id text,batch_revision integer,batch_status text,updated_data text,audit_id text,audit_action text,audit_details text)
     ), changed AS (
      UPDATE records p SET data=i.updated_data,revision=p.revision+1,updated_at=?,mutation=?
      FROM input i WHERE p.id=i.row_id AND p.module='payroll' AND p.revision=i.expected_revision
       AND EXISTS(SELECT 1 FROM records b WHERE b.id=i.batch_id AND b.module='payroll_batches' AND b.revision=i.batch_revision AND b.status=i.batch_status)
      RETURNING p.id
     ), logged AS (
      INSERT INTO audit(id,actor,record_id,action,at,details)
      SELECT i.audit_id,?,c.id,i.audit_action,?,i.audit_details FROM changed c JOIN input i ON i.row_id=c.id
      RETURNING record_id
     ) SELECT (SELECT count(*)::int FROM changed) AS updated,(SELECT count(*)::int FROM logged) AS audited`).bind(JSON.stringify(mutations),now,mutation,u.email,now).first();
   if(Number(result?.updated)!==mutations.length||Number(result?.audited)!==mutations.length)throw Error('تغير المسير؛ لم يتم توثيق الإشعار');
   return response({ok:true,status:'finance_notice_confirmed',count:mutations.length});
   });
  }
  // Fetch the exact current employee/payroll snapshot before confirming review.
  if(previewAction)return await (action==='review_preview_open'?db.readTransaction:db.transaction)(async()=>{
   const managerKind=previewKind==='manager',projectsKind=previewKind==='projects',prepKind=previewKind==='prep';
   const general=isProjectsDirector(u)&&!restrictedDirectorPayroll(u)&&!assignedEmployeeScopeRequired(u)&&permission(u,'payroll','approve')&&permission(u,'payroll_batches','approve')&&permission(u,'salary_data','view')&&permission(u,'payroll','view')&&permission(u,'payroll_batches','view');
   const preparer=isPrep(u)&&!restrictedDirectorPayroll(u)&&!assignedEmployeeScopeRequired(u)&&permission(u,'salary_data','view')&&permission(u,'payroll','view')&&permission(u,'payroll','edit')&&permission(u,'payroll_batches','view')&&permission(u,'cost_changes','edit');
   if(!(managerKind&&managerPayrollHandoffAccess(u,permission)||projectsKind&&general||prepKind&&preparer))return err('لا تملك صلاحية مراجعة هذا الراتب',403);
   const all=(await db.prepare("SELECT * FROM records WHERE module IN ('projects','project_managers') OR (module IN ('payroll','payroll_batches') AND id IN (?,?)) OR (module='employees' AND id=(SELECT data::jsonb->>'employee_id' FROM records WHERE module='payroll' AND id=?))").bind(String(body.batch_id||''),String(body.row_id||''),String(body.row_id||'')).all()).results.map(parse);
   const byId=new Map(all.map(r=>[r.id,r])),batch=byId.get(String(body.batch_id||'')),row=byId.get(String(body.row_id||''));
   if(!batch||batch.module!=='payroll_batches'||!allowed(u,batch.company)||!row||row.module!=='payroll'||row.company!==batch.company||row.data.batch_id!==batch.id||row.data.month!==batch.data.month)return err('الراتب خارج نطاق المسير أو الصلاحيات',403);
   if(managerKind&&!managerPayrollScope(u,all).includes(row))return err('الموظف خارج تخصيصك',403);
   if(prepKind&&row.data.manager_projects_sent_at||projectsKind&&projectsManagerRequest(row)&&!row.data.manager_projects_sent_at)return err('الطلب أعيد للمدير أو تجاوز مرحلة إعداد المسير',409);
   if(payrollReviewClosed(row,batch)||projectsBasketStamped(row)||Number(body.revision)!==row.revision||Number(body.batch_revision)!==batch.revision)return err('تغير الراتب أو المسير أو أُغلق؛ حدّث الصفحة',409);
   const master=byId.get(row.data.employee_id);
   if(!master||master.module!=='employees'||master.data._deleted||master.data._archived||canonicalCompany(master.data.working_company||master.company)!==canonicalCompany(batch.company))return err('سجل الموظف غير متاح أو تغيرت شركة العمل؛ راجع التخصيص',409);
   const attendance=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND data::jsonb->>'employee_id'=?) OR (module='employees' AND id=?)").bind(row.data.employee_id,row.data.employee_id).all()).results.map(parse);
   if(payrollReturnHold(attendance,row.data.employee_id,batch.data.month))return err(payrollHoldReason(payrollReturnHold(attendance,row.data.employee_id,batch.data.month)),409);
   const ctx={row,batch,master,actor:u.email,kind:previewKind};
   if(action==='review_preview_open')return response({ok:true,preview:safePayrollPreview(row,batch,master,all),receipt:await createPreviewReceipt(ctx)});
   if(managerKind)return err('استخدم تأكيد مراجعة المدير بعد المعاينة',400);
   if(body.confirm_review!==true||!await checkPreviewReceipt(body.preview_receipt,ctx))return err('افتح بيانات الموظف واطّلع على النسخة الحالية قبل تأكيد المراجعة',409);
   const reviewed=groupReviewedSnapshot(sentSuspensionView(row,attendance),batch,master,u.email,now);
   const attendancePatch=await validateFinanceHandoff(reviewed,batch,attendance);
   const d=reviewed.data;
   const updated={...d,...attendancePatch,reviewed_by:u.email,reviewed_at:now,review_method:'visual_preview',...(projectsKind?{projects_preview_reviewed_at:now,projects_preview_reviewed_by:u.email,projects_preview_reviewed_revision:row.revision+1,projects_preview_batch_revision:batch.revision,projects_preview_employee_revision:master.revision}:{prep_preview_reviewed_at:now,prep_preview_reviewed_revision:row.revision+1})};
   const result=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND revision=? AND status=?)").bind(JSON.stringify(updated),now,mutation,row.id,row.revision,batch.id,batch.revision,batch.status),db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,row.id,projectsKind?'payroll_projects_visual_review':'payroll_preparation_visual_review',now,JSON.stringify({batch_id:batch.id,month:batch.data.month,reviewed_revision:row.revision,employee_revision:master.revision,batch_revision:batch.revision,net:d.net}),row.id,mutation)]);
   if(result.length!==2||result.some(x=>Number(x?.meta?.changes)!==1))throw Error('تغير الراتب؛ أعد المعاينة');
   return response({ok:true,reviewed:1,revision:row.revision+1});
  });
  // Manager handoffs acknowledge reviewed salary snapshots only, not an entire company batch.
  // Preflight every selected row before writing any of them; one transaction covers all companies.
  if(managerHandoff)return await db.transaction(async()=>{
   if(!managerPayrollHandoffAccess(u,permission)||body.confirm!==true)return err('غير مخول لمراجعة وإرسال راتب موظف',403);
   const bulk=action==='manager_bulk_submit';
   const selected=bulk?body.items:[{batch_id:body.batch_id,row_id:body.row_id,revision:body.revision}];
   if(bulk&&(!Array.isArray(selected)||selected.length===0||selected.length>1000||selected.some(x=>!x||typeof x.batch_id!=='string'||!x.batch_id||typeof x.row_id!=='string'||!x.row_id||!Number.isSafeInteger(Number(x.revision))||Number(x.revision)<1)||new Set(selected.map(x=>x.row_id)).size!==selected.length))return err('حدد رواتب مستقلة ومراجعة للإرسال',400);
   if(bulk&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(body.month||'')))return err('حدد شهر المسير',400);
   const all=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers','payroll','payroll_batches')").all()).results.map(parse);
   const scope=managerPayrollScope(u,all);
   const byId=new Map(all.map(r=>[r.id,r]));
   const attendance=(await db.prepare("SELECT * FROM records WHERE module IN ('leave','returns','work_suspensions','employees')").all()).results.map(parse);
   const paidByMonth=new Map(),statements=[],companiesSent=new Set();
   const handoffAction=bulk?'manager_submit_employee':action;
   for(const item of selected){
    const batch=byId.get(item.batch_id),row=byId.get(item.row_id);
    if(!batch||batch.module!=='payroll_batches'||!allowed(u,batch.company))return err('الشركة خارج نطاقك',403);
    if(!row||row.module!=='payroll'||row.data.batch_id!==batch.id||row.company!==batch.company||row.data.month!==batch.data.month||!scope.includes(row))return err('الموظف خارج تخصيصك',403);
    if(bulk&&batch.data.month!==body.month)return err('لا يمكن إرسال رواتب من شهر آخر',409);
    if(row.data.individual_finance_approved_at)return err('الراتب معتمد من المالية؛ يجب إعادته للمراجعة أولاً',409);
    if(row.revision!==Number(item.revision))return err('تغير الراتب؛ حدّث الصفحة وأعد مراجعة النسخة الحالية',409);
    const master=byId.get(row.data.employee_id);
    if(!paidByMonth.has(batch.data.month))paidByMonth.set(batch.data.month,new Set(approvedPaidLeaves(attendance,batch.data.month).map(r=>r.data.employee_id)));
    const paidIds=paidByMonth.get(batch.data.month);
    if(payrollReturnHold(attendance,row.data.employee_id,batch.data.month))return err(payrollHoldReason(payrollReturnHold(attendance,row.data.employee_id,batch.data.month)),409);
    if(!eligibleForPayroll(master,paidIds,attendance,batch.data.month))return err('لا يمكن مراجعة راتب موظف غير نشط',409);
    if(row.data.monthly_inputs_pending)return err('استحقاقات الموظف معدلة وتنتظر إعداد المسير؛ لا يمكن إرسال نسخة غير محدثة',409);
    if(!Number.isFinite(Number(row.data.net))||Number(row.data.net)<0||cents(row.data.cash_amount)+cents(row.data.bank_amount)!==cents(row.data.net))return err('راجع توزيع صافي الراتب مع إدارة المشاريع',409);
    const patch=managerPayrollHandoffPatch({row,batch,actor:u.email,action:handoffAction,now});
    if(handoffAction==='manager_review_employee'&&!await checkPreviewReceipt(body.preview_receipt,{row,batch,master,actor:u.email,kind:'manager'}))return err('افتح بيانات الموظف واطّلع على النسخة الحالية قبل تأكيد المراجعة',409);
    statements.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND revision=? AND status=?)").bind(JSON.stringify({...row.data,...patch}),now,mutation,row.id,row.revision,batch.id,batch.revision,batch.status),db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,row.id,handoffAction,now,JSON.stringify({batch_id:batch.id,month:batch.data.month,reviewed_revision:row.revision,...(bulk?{bulk_submission:mutation,bulk_count:selected.length}:{})}),row.id,mutation));
    companiesSent.add(batch.company);
   }
   const result=await db.batch(statements);
   if(result.length!==statements.length||result.some(x=>Number(x?.meta?.changes)!==1))throw Error('تغير المسير؛ لم يتم تنفيذ الإجراء');
   return response({ok:true,status:handoffAction==='manager_submit_employee'?'sent':'reviewed',...(bulk?{submitted:selected.length,companies:companiesSent.size}:{})});
  });
  // General projects approval: only explicitly selected prepared lines, across allowed companies.
  // Approval sends to Finance, but does not approve payment, pay, or alter the company batch.
  if(['projects_bulk_send_finance','projects_stage_approve','projects_stage_selected','projects_review_stage_selected','projects_return_manager','projects_unstage','projects_basket_send_finance','projects_basket_approve_send','projects_manager_group_approve','projects_manager_group_reject'].includes(action))return await db.transaction(async()=>{
   const combinedReview=action==='projects_review_stage_selected';
   const groupApprove=action==='projects_manager_group_approve',groupReject=action==='projects_manager_group_reject',grouped=groupApprove||groupReject||combinedReview&&body.manager_key!==undefined;
   const stage=action==='projects_stage_approve'||action==='projects_stage_selected'||combinedReview||groupApprove,reject=action==='projects_return_manager'||groupReject,unstage=action==='projects_unstage',basketSend=['projects_basket_send_finance','projects_basket_approve_send'].includes(action);
   const note=String(body.note||'').trim().slice(0,1000);
   if((reject||unstage)&&!note)return err('سبب الرفض أو الإعادة مطلوب',400);
   if(!isProjectsDirector(u)||restrictedDirectorPayroll(u)||!permission(u,'payroll','approve')||!permission(u,'payroll_batches','approve')||body.confirm!==true)return err('لا تملك صلاحية الاعتماد الجماعي وإرسال الرواتب للمالية',403);
   const selected=body.items;
   if(combinedReview&&(body.confirm_review!==true||!permission(u,'salary_data','view')||!permission(u,'payroll','view')||!permission(u,'payroll_batches','view')||assignedEmployeeScopeRequired(u)))return err('يلزم تأكيد مراجعة البيانات وصلاحية الاعتماد العامة',403);
   if(!validMonth(body.month)||!Array.isArray(selected)||!selected.length||selected.length>1000||selected.some(x=>!x||typeof x.batch_id!=='string'||!x.batch_id||typeof x.row_id!=='string'||!x.row_id||!Number.isSafeInteger(x.revision)||x.revision<1||!Number.isSafeInteger(x.batch_revision)||x.batch_revision<1)||new Set(selected.map(x=>x.row_id)).size!==selected.length)return err('حدد رواتب مراجعة مستقلة من الشهر الحالي',400);
   if(action==='projects_bulk_send_finance')return err('الإرسال للمالية من السلة الموحدة فقط',409);
   const pureReturn=reject||unstage;
   const allAttendance=pureReturn?[]:(await db.prepare("SELECT * FROM records WHERE module IN ('leave','returns','work_suspensions','employees')").all()).results.map(parse);
   const selectedIds=[...new Set(selected.flatMap(i=>[i.batch_id,i.row_id]))];
   // Returning a salary changes workflow only: fetch the selected rows/batches, not every month or attendance record.
   const all=(pureReturn?await db.prepare("SELECT * FROM records WHERE module IN ('payroll','payroll_batches') AND id IN (SELECT jsonb_array_elements_text(?::text::jsonb))").bind(JSON.stringify(selectedIds)).all():await db.prepare("SELECT * FROM records WHERE module='payroll_batches' OR (module='payroll' AND data::jsonb->>'month'=?)").bind(body.month).all()).results.map(parse);
   const byId=new Map(all.map(r=>[r.id,r])),mutations=[],patches=[],companies=new Set(),staff=new Set(),blocked=[];
   const managerKey=String(body.manager_key||'').trim().toLowerCase();
   if(grouped&&(!managerKey||managerKey!==body.manager_key))return err('حدد مديرًا واحدًا للعملية',400);
   const directory=(grouped||stage||(!reject&&!unstage))?(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse):[];
   const masterById=new Map(directory.filter(r=>r.module==='employees').map(r=>[r.id,r]));
   const shared=reject||unstage?null:{paidIds:new Set(approvedPaidLeaves(allAttendance,body.month).map(r=>r.data.employee_id)),calculateScheduled:await scheduledDeductionContext(db),loans:await paidLoanContext(),returnHolds:payrollReturnHoldIndex(allAttendance),masterRows:masterById,projectMap:new Map(directory.filter(r=>r.module==='projects').map(r=>[r.id,r]))};
   // Index once: attendance, leave and suspension validation only need the selected employee's records.
   const attendanceByEmployee=new Map();
   for(const record of allAttendance){const id=record.module==='employees'?record.id:record.data?.employee_id;if(!id)continue;if(!attendanceByEmployee.has(id))attendanceByEmployee.set(id,[]);attendanceByEmployee.get(id).push(record);}
   let senderGroup=null;
   const employeeCounts=new Map();for(const r of all)if(r.module==='payroll'&&r.data.month===body.month&&!r.data.excluded&&!r.data._deleted&&!r.data._archived)employeeCounts.set(r.data.employee_id,(employeeCounts.get(r.data.employee_id)||0)+1);
   for(const item of selected){
    const freshBatch=byId.get(item.batch_id),raw=byId.get(item.row_id);
    if(!freshBatch||freshBatch.module!=='payroll_batches'||!allowed(u,freshBatch.company))return err('الشركة خارج نطاق صلاحياتك',403);
    if(!raw||raw.module!=='payroll'||raw.company!==freshBatch.company||raw.data.batch_id!==freshBatch.id||raw.data.month!==freshBatch.data.month||freshBatch.data.month!==body.month)return err('الراتب خارج المسير أو الشهر المحدد',409);
    if(freshBatch.revision!==item.batch_revision||raw.revision!==item.revision)return err('تغير المسير أو الراتب؛ حدّث الصفحة وأعد التحديد',409);
    if(payrollReviewClosed(raw,freshBatch))return err('الراتب معتمد أو محال للمالية أو مغلق؛ لم يتم اعتماد المجموعة',409);
    if(!grouped&&body.manager_key!==undefined&&(!raw.data.manager_projects_sent_at||String(raw.data.manager_projects_sent_by||'').trim().toLowerCase()!==body.manager_key||!body.manager_key))return err('الراتب لا ينتمي لطلبات المدير المحدد',409);
    const staged=projectsBasketApproved(raw,freshBatch);
    if(grouped){
     if(staged||projectsManagerRequest(raw)&&!raw.data.manager_projects_sent_at)return err('الراتب ليس ضمن طلبات المدير المفتوحة للمراجعة',409);
     const master=masterById.get(raw.data.employee_id);
     const sender=raw.data.manager_projects_sent_at?String(raw.data.manager_projects_sent_by||'').trim().toLowerCase():(master&&employeeManagerAssignment(master,directory).email===magdiGeneralManagerEmail?magdiGeneralManagerEmail:'');
     if(!sender||sender!==managerKey)return err('الراتب لا ينتمي لطلبات المدير المحدد',409);
    }else if(stage||reject){
     if(staged||((reject||projectsManagerRequest(raw))&&!raw.data.manager_projects_sent_at))return err('الطلب ليس بانتظار مراجعة إدارة المشاريع',409);
     const sender=raw.data.manager_projects_sent_at?(String(raw.data.manager_projects_sent_by||'').trim().toLowerCase()||'unknown:'+raw.id):'direct';
     if(action!=='projects_stage_selected'&&!combinedReview&&senderGroup!==null&&senderGroup!==sender)return err('اعتمد أو ارفض طلبات مدير واحد فقط في العملية',409);
     senderGroup=sender;
    }else if(basketSend){
     if(!staged)return err('الطلب ليس في سلة الرواتب المعتمدة أو تغيرت نسخته؛ حدّث الصفحة',409);
    }else if(unstage){
     if(!(unstage&&staged)&&!projectsBasketState(raw,freshBatch))return err('الطلب ليس جاهزًا في سلة الاعتماد؛ حدّث الصفحة وأكمل المراجعة',409);
    }else if(projectsManagerRequest(raw)||staged)return err('طلب المدير يجب أن يمر بالمراجعة والاعتماد ثم سلة الإرسال للمالية',409);
    if(!reject&&!unstage&&(staff.has(raw.data.employee_id)||employeeCounts.get(raw.data.employee_id)!==1)){
     if(groupApprove||combinedReview){blocked.push({id:raw.id,name:raw.data.employee_name||raw.data.employee_number||'',reasons:['يوجد قيد راتب مكرر؛ راجع المسير']});continue;}
     return err('لا يمكن إحالة راتب الموظف نفسه مرتين؛ راجع القيد المكرر',409);
    }
    staff.add(raw.data.employee_id);
    const employeeAttendance=attendanceByEmployee.get(raw.data.employee_id)||[];
    let row=reject||unstage?raw:sentSuspensionView(raw,employeeAttendance);
    if(combinedReview){
     const master=masterById.get(raw.data.employee_id);
     try{
      if(!master||master.data._deleted||master.data._archived||canonicalCompany(master.data.working_company||master.company)!==canonicalCompany(freshBatch.company))throw Error('سجل الموظف غير متاح أو تغيرت شركة العمل');
      if(!await checkPreviewReceipt(item.preview_receipt,{row:raw,batch:freshBatch,master,actor:u.email,kind:'projects'}))throw Error('المعاينة غير صالحة أو تغير السجل؛ افتح النسخة الحالية وأعد المراجعة');
      row=groupReviewedSnapshot(row,freshBatch,master,u.email,now);
     }catch(error){blocked.push({id:raw.id,name:raw.data.employee_name||raw.data.employee_number||'',reasons:[String(error.message||'تحتاج مراجعة')]});continue;}
    }else if(stage&&(!masterById.has(raw.data.employee_id)||!projectsPreviewReviewed(raw,freshBatch,masterById.get(raw.data.employee_id)))){
     const message='لم تتم معاينة ومراجعة النسخة الحالية للموظف؛ افتح بياناته أولًا';
     if(groupApprove){blocked.push({id:raw.id,name:raw.data.employee_name||raw.data.employee_number||'',reasons:[message]});continue;}
     return err(message,409);
    }
    const d=row.data;
    let attendancePatch={};
    try{attendancePatch=reject||unstage?{}:await validateFinanceHandoff(row,freshBatch,employeeAttendance,shared);if(basketSend){if(!financeHandoffActive(row,masterById.get(d.employee_id),shared.paidIds,employeeAttendance,body.month))throw Error('موظف غير نشط أو موقوف؛ لا يمكن إرسال راتبه للمالية');await verifyEarnedDueAudit(row,masterById.get(d.employee_id),shared.paidIds,employeeAttendance,body.month);}}catch(error){if(!groupApprove&&!combinedReview)throw error;blocked.push({id:raw.id,name:raw.data.employee_name||raw.data.employee_number||'',reasons:[String(error.message||'تحتاج مراجعة')]});continue;}
    // Approval records the exact reviewed snapshot; rejection never changes salary or employee allocation.
    const clearStamp={projects_basket_approved_at:null,projects_basket_approved_by:null,projects_basket_revision:null};
    const updated=stage?{...d,...attendancePatch,...newPayoutRounding(d),...(combinedReview?{reviewed_by:u.email,reviewed_at:now,review_method:'visual_preview',projects_preview_reviewed_at:now,projects_preview_reviewed_by:u.email,projects_preview_reviewed_revision:raw.revision+1,projects_preview_batch_revision:freshBatch.revision,projects_preview_employee_revision:masterById.get(raw.data.employee_id).revision}:{}),projects_basket_approved_at:now,projects_basket_approved_by:u.email,projects_basket_revision:row.revision+1}:
     groupReject&&!d.manager_projects_sent_at?{...d,...clearStamp,projects_manager_review_rejected_at:now,projects_manager_review_rejected_by:u.email,projects_manager_review_reject_note:note,split_confirmed:false,reviewed_by:null,reviewed_at:null}:
     reject?{...d,...clearStamp,...(groupReject?{split_confirmed:false,reviewed_by:null,reviewed_at:null}:{}),manager_projects_returned_at:now,manager_projects_returned_by:u.email,manager_projects_return_to:d.manager_projects_sent_by||null,manager_projects_return_note:note,manager_projects_sent_at:null,manager_projects_sent_by:null,manager_projects_sent_revision:null,manager_payroll_review_at:null,manager_payroll_review_by:null,manager_payroll_review_revision:null}:
     unstage?{...d,...restoreExactPayout(d),...clearStamp,projects_basket_returned_at:now,projects_basket_returned_by:u.email,projects_basket_return_note:note,split_confirmed:false,reviewed_by:null,reviewed_at:null}:
     {...d,...attendancePatch,...clearStamp,individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,individual_finance_sent_at:now,individual_finance_sent_by:u.email,individual_finance_revision:row.revision+1,individual_finance_return_note:null};
    const auditAction=combinedReview?'payroll_projects_visual_review_stage':groupApprove?'payroll_manager_group_approve':groupReject&&!d.manager_projects_sent_at?'payroll_manager_group_return_review':stage?'payroll_projects_stage_approve':reject?'payroll_projects_return_manager':unstage?'payroll_projects_unstage':'payroll_employee_finance_send';
    mutations.push({row_id:row.id,expected_revision:row.revision,batch_id:freshBatch.id,batch_revision:freshBatch.revision,batch_status:freshBatch.status,updated_data:JSON.stringify(updated),audit_id:crypto.randomUUID(),audit_action:auditAction,audit_details:JSON.stringify({batch_id:freshBatch.id,month:freshBatch.data.month,net:updated.net,payout_rounding:updated.payout_rounding||null,manager:d.manager_projects_sent_by||null,note:note||null,bulk_submission:mutation,bulk_count:selected.length,attendance_refreshed:Object.keys(attendancePatch).length>0})});
    // Send only server-confirmed changed workflow fields, never the underlying employee snapshot.
    const changes=Object.fromEntries(Object.entries(updated).filter(([key,value])=>key!=='employee_snapshot'&&JSON.stringify(value)!==JSON.stringify(raw.data[key])));
    patches.push({id:row.id,batch_id:freshBatch.id,batch_revision:freshBatch.revision,previous_revision:raw.revision,revision:raw.revision+1,updated_at:now,mutation,changes});
    companies.add(freshBatch.company);
   }
   if(combinedReview&&blocked.length)return response({error:'تعذر اعتماد '+blocked.length+' من المحدد؛ لم يعتمد أي راتب. راجع الأسباب ثم أعد المحاولة.',blocked},409);
   // One set-based update and audit insert in the existing locked transaction. Every revision and batch state is checked.
   // Bind JSON.stringify payloads as text before casting to jsonb: postgres.js serializes a direct jsonb-typed string again, yielding a scalar.
   if(mutations.length){
    const result=await db.prepare(`WITH input AS (
      SELECT * FROM jsonb_to_recordset(?::text::jsonb) AS x(row_id text,expected_revision integer,batch_id text,batch_revision integer,batch_status text,updated_data text,audit_id text,audit_action text,audit_details text)
     ), changed AS (
      UPDATE records p SET data=i.updated_data,revision=p.revision+1,updated_at=?,mutation=?
      FROM input i WHERE p.id=i.row_id AND p.module='payroll' AND p.revision=i.expected_revision
       AND EXISTS(SELECT 1 FROM records b WHERE b.id=i.batch_id AND b.module='payroll_batches' AND b.revision=i.batch_revision AND b.status=i.batch_status)
      RETURNING p.id
     ), logged AS (
      INSERT INTO audit(id,actor,record_id,action,at,details)
      SELECT i.audit_id,?,c.id,i.audit_action,?,i.audit_details FROM changed c JOIN input i ON i.row_id=c.id
      RETURNING record_id
     ) SELECT (SELECT count(*)::int FROM changed) AS updated,(SELECT count(*)::int FROM logged) AS audited`).bind(JSON.stringify(mutations),now,mutation,u.email,now).first();
    if(Number(result?.updated)!==mutations.length||Number(result?.audited)!==mutations.length)throw Error('تغير المسير؛ لم يتم اعتماد المجموعة');
   }
   return response({ok:true,submitted:groupApprove?selected.length-blocked.length:selected.length,companies:companies.size,status:stage?'basket_approved':reject?'returned_to_manager':unstage?'returned_to_projects':'finance_sent',row_patches:patches,...(groupApprove?{blocked}:{})});
  });
    // Finance approval packets share one locked snapshot and one transaction.
  // Reuse the exact individual approval path; no new payment or bypass route.
  if(action==='finance_approve_selected'){
   if(!financeWorkspaceAccess(u,permission)||!isFinance(u)||!permission(u,'payroll','pay')||!permission(u,'payroll_batches','pay'))return err('اعتماد المجموعة مخصص لحساب المدير المالي',403);
   const selected=body.items;
   if(body.confirm_approval!==true||!validMonth(body.month)||!Array.isArray(selected)||!selected.length||selected.length>12||selected.some(x=>!x||typeof x.row_id!=='string'||!x.row_id||typeof x.batch_id!=='string'||!x.batch_id||!Number.isSafeInteger(x.revision)||x.revision<1||!Number.isSafeInteger(x.batch_revision)||x.batch_revision<1||!Number.isSafeInteger(x.confirmed_net_cents)||x.confirmed_net_cents<0)||new Set(selected.map(x=>x.row_id)).size!==selected.length)return err('حدد الرواتب المراجعة للشهر الحالي',400);
   return await db.transaction(async()=>{
    const batchIds=[...new Set(selected.map(x=>x.batch_id))];
    const batches=new Map((await db.prepare("SELECT * FROM records WHERE module='payroll_batches' AND id IN (SELECT jsonb_array_elements_text(?::text::jsonb)) ORDER BY id FOR UPDATE").bind(JSON.stringify(batchIds)).all()).results.map(parse).map(r=>[r.id,r]));
    for(const item of selected){const batch=batches.get(item.batch_id);if(!batch||!allowed(u,batch.company)||batch.data.month!==body.month||batch.revision!==item.batch_revision)throw Error('تغير المسير أو الشركة؛ حدّث السلة وأعد المراجعة');}
    const locked=(await db.prepare("SELECT * FROM records WHERE module='payroll' AND data::jsonb->>'batch_id' IN (SELECT jsonb_array_elements_text(?::text::jsonb)) ORDER BY id FOR UPDATE").bind(JSON.stringify(batchIds)).all()).results.map(parse);
    const itemsByBatch=new Map();for(const row of locked){const id=row.data.batch_id,batch=batches.get(id);if(!batch||row.company!==batch.company)continue;if(!itemsByBatch.has(id))itemsByBatch.set(id,[]);itemsByBatch.get(id).push(row);}
    const activeByEmployee=new Map();for(const row of (await db.prepare("SELECT id,data FROM records WHERE module='payroll' AND data::jsonb->>'month'=?").bind(body.month).all()).results.map(parse)){if(row.data.excluded||row.data._deleted)continue;const id=row.data.employee_id;if(!activeByEmployee.has(id))activeByEmployee.set(id,[]);activeByEmployee.get(id).push(row);}
    const history=(await db.prepare("SELECT * FROM records WHERE module IN ('leave','returns','work_suspensions','employees')").all()).results.map(parse);
    const directory=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
    const shared={batches,itemsByBatch,activeByEmployee,history,directory,masters:new Map(history.filter(r=>r.module==='employees').map(r=>[r.id,r])),paidIds:new Set(approvedPaidLeaves(history,body.month).map(r=>r.data.employee_id)),projectMap:new Map(directory.filter(r=>r.module==='projects').map(r=>[r.id,r])),calculateScheduled:await scheduledDeductionContext(db),loans:await paidLoanContext()};
    let completed=0;
    for(const item of selected){
     try{
      const result=await execute({action:'approve_employee_finance',batch_id:item.batch_id,batch_revision:item.batch_revision,row_id:item.row_id,revision:item.revision,confirmed_net_cents:item.confirmed_net_cents,confirm_approval:true},shared);
      const data=await result.json();if(!result.ok||data.status!=='finance_approved')throw Error(data.error||'لم يتأكد الاعتماد');completed++;
     }catch(error){throw Error('لم تعتمد هذه المجموعة (الراتب '+(completed+1)+' من '+selected.length+'): '+String(error.message||'راجع الراتب'));}
    }
    return response({ok:true,status:'finance_selected_approved',approved:completed});
   });
  }
  // A confirmation records evidence only; each bounded packet uses the existing
  // individual finalization transaction and re-reads the batch after each reparent.
  if(action==='finance_pay_channels'){
   if(!financeWorkspaceAccess(u,permission)||!isFinance(u)||!permission(u,'payroll','pay')||!permission(u,'payroll_batches','pay'))return err('توثيق كشف الصرف مخصص لحساب المدير المالي',403);
   const selected=body.items,channel=body.payment_channel,reference=typeof body.reference==='string'?body.reference.trim():'';
   if(!['bank','cash'].includes(channel)||body.confirm_payment!==true||!reference||reference.length>200||!validMonth(body.month)||!Array.isArray(selected)||!selected.length||selected.length>12||(channel==='cash'&&selected.length!==1)||selected.some(x=>!x||typeof x.row_id!=='string'||!x.row_id||typeof x.batch_id!=='string'||!x.batch_id||!Number.isSafeInteger(x.revision)||x.revision<1||!Number.isSafeInteger(x.batch_revision)||x.batch_revision<1||!Number.isSafeInteger(x.confirmed_net_cents)||x.confirmed_net_cents<=0||!Number.isSafeInteger(x.confirmed_channel_cents)||x.confirmed_channel_cents<=0)||new Set(selected.map(x=>x.row_id)).size!==selected.length)return err('حدد القناة والرواتب والمرجع الفعلي للشهر الحالي',400);
   return await db.transaction(async()=>{
    const batchIds=[...new Set(selected.map(x=>x.batch_id))];
    const batches=new Map((await db.prepare("SELECT * FROM records WHERE module='payroll_batches' AND id IN (SELECT jsonb_array_elements_text(?::text::jsonb)) ORDER BY id FOR UPDATE").bind(JSON.stringify(batchIds)).all()).results.map(parse).map(r=>[r.id,r]));
    const locked=new Map((await db.prepare("SELECT * FROM records WHERE module='payroll' AND data::jsonb->>'batch_id' IN (SELECT jsonb_array_elements_text(?::text::jsonb)) ORDER BY id FOR UPDATE").bind(JSON.stringify(batchIds)).all()).results.map(parse).map(r=>[r.id,r]));
    for(const item of selected){
     const batch=batches.get(item.batch_id),row=locked.get(item.row_id);
     if(!batch||!allowed(u,batch.company)||batch.data.month!==body.month||batch.revision!==item.batch_revision||!row||row.revision!==item.revision||row.company!==batch.company||row.data.batch_id!==batch.id||row.data.month!==body.month)throw Error('تغير المسير أو الراتب؛ حدّث كشف الصرف');
     financeChannelPaymentPlan(row,channel,item.confirmed_channel_cents,reference,u.email,now);
    }
    // Reuse the locked monthly snapshot for the entire packet. Keep all individual
    // validation, authorization, revision checks and audit writes inside the same transaction.
    const itemsByBatch=new Map();for(const row of locked.values()){const id=row.data.batch_id,batch=batches.get(id);if(!batch||row.company!==batch.company)continue;if(!itemsByBatch.has(id))itemsByBatch.set(id,[]);itemsByBatch.get(id).push(row);}
    const activeByEmployee=new Map();for(const row of (await db.prepare("SELECT id,data FROM records WHERE module='payroll' AND data::jsonb->>'month'=?").bind(body.month).all()).results.map(parse)){if(row.data.excluded||row.data._deleted)continue;const id=row.data.employee_id;if(!activeByEmployee.has(id))activeByEmployee.set(id,[]);activeByEmployee.get(id).push(row);}
    const history=(await db.prepare("SELECT * FROM records WHERE module IN ('leave','returns','work_suspensions','employees')").all()).results.map(parse);
    const directory=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
    const shared={batches,itemsByBatch,activeByEmployee,history,directory,masters:new Map(history.filter(r=>r.module==='employees').map(r=>[r.id,r])),paidIds:new Set(approvedPaidLeaves(history,body.month).map(r=>r.data.employee_id)),projectMap:new Map(directory.filter(r=>r.module==='projects').map(r=>[r.id,r])),calculateScheduled:await scheduledDeductionContext(db),loans:await paidLoanContext()};
    const confirmed=[];
    for(const item of selected){
     const batch=shared.batches.get(item.batch_id),row=locked.get(item.row_id);
     if(!shared.loans)shared.loans=await paidLoanContext();
     if(!shared.calculateScheduled)shared.calculateScheduled=await scheduledDeductionContext(db);
     const result=await execute({action:'pay_employee_finance',batch_id:batch.id,batch_revision:batch.revision,row_id:item.row_id,revision:item.revision,confirmed_net_cents:item.confirmed_net_cents,confirmed_channel_cents:item.confirmed_channel_cents,payment_channel:channel,reference,confirm_payment:true},shared);
     const data=await result.json();
     if(!result.ok||!['paid','finance_channel_confirmed'].includes(data.status))throw Error('لم يوثق كشف الصرف: '+String(data.error||'راجع الراتب'));
     if(data.status==='paid'){
      // Full settlement can move a row into a new paid batch and write ledgers.
      // Re-read the changed batch; invalidate its membership and any affected ledger snapshot.
      shared.batches.set(item.batch_id,await batchOf(item.batch_id));
      shared.itemsByBatch.delete(item.batch_id);
      if((row.data.advance_allocations||[]).length)shared.loans=null;
      if((row.data.scheduled_deduction_allocations||[]).length)shared.calculateScheduled=null;
     }
     confirmed.push({row_id:item.row_id,fully_paid:data.status==='paid'});
    }
    return response({ok:true,status:'finance_channels_confirmed',confirmed});
   });
  }
  const approvedRow=r=>Boolean(r.data.individual_finance_approved_at)&&Number(r.data.individual_finance_approved_revision)===r.revision;
  // Opening the editor is read-only: never queue behind the global write lock.
  // Full payroll, allocation, deductions and eligibility checks still run on preview/save.
  if(action==='finance_schedule_options'){
   if(!financeDeductionAccess(u,permission)||!isFinance(u)||!permission(u,'payroll','pay')||!permission(u,'payroll_batches','pay'))return err('جدولة الخصومات متاحة للمدير العام والمدير المالي حسب الصلاحية',403);
   return await db.readTransaction(async()=>{
    const source=await batchOf(String(body.batch_id||''));
    if(!allowed(u,source.company)||!validMonth(source.data.month)||source.revision!==body.batch_revision||!['draft','manager_review','projects_review'].includes(source.status)||source.data._deleted||source.data._archived||source.data.paid_at)throw Error('تغير المسير؛ حدّث الصفحة');
    const raw=await db.prepare("SELECT * FROM records WHERE id=? AND module='payroll'").bind(String(body.row_id||'')).first(),selected=raw?parse(raw):null,d=selected?.data;
    if(!selected||selected.company!==source.company||selected.revision!==body.revision||selected.status==='paid'||d.paid_at||d.excluded||d._deleted||d._archived||d.month!==source.data.month||d.batch_id!==source.id||!d.employee_id||!d.individual_finance_sent_at||!d.individual_finance_sent_by||Number(d.individual_finance_revision)!==selected.revision||d.individual_finance_approved_at&&body.review_only!==true||!d.split_confirmed||cents(d.net)!==body.confirmed_net_cents)throw Error('تغير الراتب أو لم يعد متاحًا للتعديل؛ حدّث المسير');
    if(assignedEmployeeScopeRequired(u)){
     const directory=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
     if(!managerPayrollScope(u,directory).includes(selected))return err('الموظف خارج تخصيصك',403);
    }
    // The detail view is scoped to this exact unpaid salary revision, with no write path.
    if(body.review_only===true){
     const advance_review=financeAdvanceReviewDetails(selected,await financeEmployeeLoanContext(d.employee_id,selected.id),co=>allowed(u,co));
     const scheduled_review=body.include_scheduled===true?financeScheduledReviewDetails(selected,await scheduledDeductionSnapshot(db,d.employee_id),co=>allowed(u,co)):undefined;
     return response({ok:true,status:'finance_schedule_options',advance_review,...(scheduled_review?{scheduled_review}:{})});
    }
    if(d.finance_earned_due_authorization)throw Error('أعد مستحقات الإيقاف الخاصة للمراجعة الإدارية قبل تعديل الجدولة');
    const loans=await financeEmployeeLoanContext(d.employee_id,selected.id),scheduled=await scheduledDeductionSnapshot(db,d.employee_id);
    const plans=financeSchedulePlans(selected,loans,scheduled,co=>allowed(u,co));
    const advance_review=financeAdvanceReviewDetails(selected,loans,co=>allowed(u,co));
    return response({ok:true,status:'finance_schedule_options',plans,advance_review,additional_cents:cents(d.finance_additional_deduction)});
   });
  }
  if(['pay_employee_finance','approve_employee_finance','finance_adjust_split','finance_schedule_options','finance_schedule_preview','finance_schedule_save'].includes(action)){
   const scheduling=['finance_schedule_options','finance_schedule_preview','finance_schedule_save'].includes(action);
   const adjusting=action==='finance_adjust_split'||scheduling,approving=action==='approve_employee_finance',executionAdjustment=action==='finance_adjust_split'&&body.execution_only===true;
   if(scheduling&&!financeDeductionAccess(u,permission))return err('تعديل الخصومات متاح للمدير العام والمدير المالي حسب الصلاحية',403);
   if(adjusting&&!scheduling&&!financeWorkspaceAccess(u,permission))return err('تعديل توزيع الصرف متاح لحساب المدير المالي فقط',403);
   if(action==='finance_adjust_split'&&!executionAdjustment)throw Error('تعديل التوزيع متاح أثناء تنفيذ الصرف فقط بعد اعتماد المالية');
   if(!isFinance(u)||!permission(u,'payroll','pay')||!permission(u,'payroll_batches','pay'))
    return err('توثيق صرف الراتب متاح للمالية أو المدير العام فقط',403);
   const reference=typeof body.reference==='string'?body.reference.trim():'';
   const paymentChannel=action==='pay_employee_finance'&&body.payment_channel?String(body.payment_channel):'';
   if(paymentChannel&&(!['bank','cash'].includes(paymentChannel)||!financeWorkspaceAccess(u,permission)))return err('توثيق قناة الصرف مخصص لحساب المدير المالي',403);
   if(approving&&body.confirm_approval!==true)throw Error('أكد اعتماد الصرف دون تسجيل الدفع');
   if(!approving&&!adjusting&&(body.confirm_payment!==true||!reference||reference.length>200))throw Error('أكد الصرف الفعلي وأدخل مرجع الحوالة أو سند الصرف');
   return await (action==='finance_schedule_preview'?db.readTransaction:db.transaction)(async()=>{
    const source=financeShared?.batches.get(body.batch_id)??await batchOf(String(body.batch_id||'')),month=source.data.month;
    if(!allowed(u,source.company)||!permission(u,'payroll','view')||!validMonth(month)||source.revision!==body.batch_revision||
       !['draft','manager_review','projects_review'].includes(source.status)||source.data._deleted||source.data._archived||source.data.paid_at)
     throw Error('تغير المسير أو انتقل إلى الصرف الجماعي؛ حدّث الصفحة');
    const items=scheduling?[]:financeShared?.itemsByBatch.get(source.id)??(await db.prepare("SELECT * FROM records WHERE module='payroll' AND company=? AND data::jsonb->>'batch_id'=? FOR UPDATE").bind(source.company,source.id).all()).results.map(parse);
    const selectedRaw=scheduling?await db.prepare("SELECT * FROM records WHERE module='payroll' AND id=? AND company=? AND data::jsonb->>'batch_id'=?"+(action==='finance_schedule_save'?' FOR UPDATE':'')).bind(String(body.row_id||''),source.company,source.id).first():null;
    const selected=scheduling?(selectedRaw?parse(selectedRaw):null):items.find(item=>item.id===body.row_id);
    const itemCount=scheduling?Number((await db.prepare("SELECT count(*) AS n FROM records WHERE module='payroll' AND company=? AND data::jsonb->>'batch_id'=?").bind(source.company,source.id).first())?.n):items.length;
    if(assignedEmployeeScopeRequired(u)){
     const directory=financeShared?.directory??(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
     if(!selected||!managerPayrollScope(u,directory).includes(selected))return err('الموظف خارج تخصيصك',403);
    }
    if(!selected||itemCount!==Number(source.data.employee_count)||selected.revision!==body.revision||
       selected.status==='paid'||selected.data.paid_at||selected.data.excluded||selected.data._deleted||selected.data._archived||
       selected.data.month!==month||selected.data.batch_id!==source.id||!selected.data.employee_id||
       !selected.data.individual_finance_sent_at||!selected.data.individual_finance_sent_by||Number(selected.data.individual_finance_revision)!==selected.revision)
     throw Error('الراتب غير محال للمالية بهذه النسخة أو تم صرفه بالفعل');
    if((approving||adjusting&&!executionAdjustment)&&approvedRow(selected)||adjusting&&!executionAdjustment&&selected.data.individual_finance_approved_at)throw Error('سبق اعتماد الصرف لهذه النسخة');
    if(!approving&&!adjusting&&!approvedRow(selected))throw Error('يجب اعتماد الصرف أولاً لهذه النسخة من الراتب');
    if(executionAdjustment&&!approvedRow(selected))throw Error('يجب اعتماد الصرف أولاً قبل تعديل توزيع التنفيذ');
    if((approving||adjusting)&&hasFinanceChannelEvidence(selected))throw Error('تم توثيق جزء من الراتب؛ لا يمكن إعادة اعتماده أو تعديل مبالغه');
    if(!approving&&!adjusting&&!paymentChannel&&(hasFinanceChannelEvidence(selected)||selected.data.finance_execution_split||channelAmount(selected,'bank')>0&&channelAmount(selected,'cash')>0))throw Error('وثق كل جزء من الراتب من كشف التحويل أو الكاش المستقل');
    // Optional manual notices never authorize or block an otherwise valid payment.
    const history=financeShared?.history??(scheduling?(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND data::jsonb->>'employee_id'=?) OR (module='employees' AND id=?)").bind(selected.data.employee_id,selected.data.employee_id).all()).results.map(parse):(await db.prepare("SELECT * FROM records WHERE module IN ('leave','returns','work_suspensions','employees')").all()).results.map(parse));
    const d=sentSuspensionView(selected,history).data;
    if(payrollReturnHold(history,d.employee_id,month))throw Error(payrollHoldReason(payrollReturnHold(history,d.employee_id,month)));
    const active=financeShared?(financeShared.activeByEmployee.get(d.employee_id)||[]):(await db.prepare("SELECT id,data FROM records WHERE module='payroll' AND data::jsonb->>'employee_id'=? AND data::jsonb->>'month'=?").bind(d.employee_id,month).all()).results.map(parse).filter(r=>!r.data.excluded&&!r.data._deleted);
    if(active.length!==1||active[0].id!==selected.id)throw Error('راجع تكرار قيد الراتب للموظف في الشهر نفسه');
    if(!d.split_confirmed||d.needs_review&&!d.exception_note||d.monthly_inputs_pending||
       !['net','bank_amount','cash_amount','salary'].every(k=>d[k]!=null&&Number.isFinite(Number(d[k]))&&Number(d[k])>=0)||
       (cents(d.net)<=0&&!(d.payout_rounding&&exactPayoutNet(d)>0))||cents(d.net)!==body.confirmed_net_cents||cents(d.bank_amount)+cents(d.cash_amount)!==cents(d.net)||
       cents(d.salary)+cents(d.bonus)+cents(d.extra_allowance)+cents(d.overtime)-cents(d.deductions)-cents(d.scheduled_deduction)-cents(d.advance_deduction)-cents(d.absence_deduction)!==exactPayoutNet(d))
      throw Error('راجع صافي الراتب وتوزيعه قبل توثيق الصرف');
    if(!adjusting&&month>='2026-12'&&!wholeRiyalPayout(d,true))throw Error('أعد الراتب للمراجعة لجبر الكسور قبل الاعتماد أو الصرف');
    checkSuspensionForApproval(d,history,month);
    const rawMaster=financeShared||scheduling?null:await db.prepare("SELECT * FROM records WHERE module='employees' AND id=?").bind(d.employee_id).first();
    const master=financeShared?financeShared.masters.get(d.employee_id):scheduling?history.find(r=>r.module==='employees'&&r.id===d.employee_id):(rawMaster?parse(rawMaster):null),company=canonicalCompany(source.company);
    const paidIds=financeShared?.paidIds??new Set(approvedPaidLeaves(history,month).map(r=>r.data.employee_id));
    if(!master||!eligibleForPayroll(master,paidIds,history,month)||
       canonicalCompany(master.data.working_company||master.company)!==company||canonicalCompany(d.cost_company||source.company)!==company)
     throw Error('راجع حالة الموظف وشركة تحميل الراتب');
    await verifyEarnedDueAudit(selected,master,paidIds,history,month);
    await validatedProjectAllocation(db,d.cost_allocations,payrollAllocationPrimary(d,master.data),company,financeShared?.projectMap??null,payrollAllocationEmployee(d,master.data));
    const scheduleSnapshot=scheduling?await scheduledDeductionSnapshot(db,d.employee_id):null;
    const calculateScheduled=financeShared?.calculateScheduled??(scheduleSnapshot?scheduledDeductionCalculator(scheduleSnapshot):await scheduledDeductionContext(db));
    assertScheduledDeduction(calculateScheduled,d,month);
    const loans=financeShared?.loans??(scheduling?await financeEmployeeLoanContext(d.employee_id,selected.id):await paidLoanContext());
    const cap=Math.max(0,cents(d.salary)+cents(d.bonus)+cents(d.extra_allowance)+cents(d.overtime)-cents(d.absence_deduction)-cents(d.deductions));
    const due=autoAdvanceAllocations(loans,d.employee_id,month,cap,d.unscheduled_advance_deduction);
    if(!samePayrollParts(d.advance_allocations||[],due)||cents(d.advance_deduction)!==due.reduce((s,a)=>s+cents(a.amount),0)||
       loans.payments.some(p=>p.data._payroll_row_id===selected.id))throw Error('تغيرت أقساط السلف أو سبق تسجيلها؛ راجع الراتب');
    if(scheduling){
      // Special Finance route: adjust a disbursed/approved repayment plan; never approve or settle payroll.
      if(!financeDeductionAccess(u,permission))return err('جدولة الخصومات متاحة للمدير العام والمدير المالي حسب الصلاحية',403);
      if(d.finance_earned_due_authorization)throw Error('أعد مستحقات الإيقاف الخاصة للمراجعة الإدارية قبل تعديل الجدولة');
      const scheduled=scheduleSnapshot;
      const plans=financeSchedulePlans(selected,loans,scheduled,co=>allowed(u,co));
      if(action==='finance_schedule_options')return response({ok:true,status:'finance_schedule_options',plans,additional_cents:cents(d.finance_additional_deduction)});
      if(body.plan_kind==='additional'){
       // Finance-only, one-off adjustment of this exact unpaid payroll revision.
       // Maintain existing approved installments rather than silently reallocating them.
       const exact=financeAdditionalDeduction(selected,exactPayoutNet(d),body.installment_cents);
       const capAfter=cents(exact.salary)+cents(exact.bonus)+cents(exact.extra_allowance)+cents(exact.overtime)-cents(exact.absence_deduction)-cents(exact.deductions);
       const revisedAdvances=autoAdvanceAllocations(loans,d.employee_id,month,capAfter,exact.unscheduled_advance_deduction);
       if(!samePayrollParts(exact.advance_allocations||[],revisedAdvances)||cents(exact.advance_deduction)!==revisedAdvances.reduce((sum,item)=>sum+cents(item.amount),0))throw Error('الخصم الإضافي يتعارض مع أقساط السلف المعتمدة؛ راجع الجدولة أولًا');
       const next={...exact,...newPayoutRounding(exact),split_confirmed:true,individual_finance_revision:selected.revision+1,
        finance_additional_deduction_by:u.email,finance_additional_deduction_at:now,finance_additional_deduction_note:typeof body.note==='string'?body.note.trim():null,
        individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,
        finance_notice_confirmed_at:null,finance_notice_confirmed_by:null,finance_notice_approval_at:null,finance_notice_confirmed_revision:null};
       assertScheduledDeduction(calculateScheduled,next,month);
       const summary={net_cents:cents(next.net),bank_cents:cents(next.bank_amount),cash_cents:cents(next.cash_amount),advance_cents:cents(next.advance_deduction),scheduled_cents:cents(next.scheduled_deduction),other_cents:cents(next.deductions),installment_cents:body.installment_cents};
       if(action==='finance_schedule_preview')return response({ok:true,status:'finance_schedule_preview',preview:summary});
       if(body.confirm_schedule!==true||typeof body.note!=='string'||!body.note.trim()||body.note.trim().length>300||
          body.confirmed_new_net_cents!==summary.net_cents||body.confirmed_bank_cents!==summary.bank_cents||body.confirmed_cash_cents!==summary.cash_cents||
          body.confirmed_advance_cents!==summary.advance_cents||body.confirmed_scheduled_cents!==summary.scheduled_cents||body.confirmed_other_cents!==summary.other_cents)
        throw Error('أكد معاينة الخصم الإضافي والصافي والتوزيع الجديد وأدخل السبب');
       if(exactPayoutNet(next)!==capAfter-cents(next.advance_deduction)-cents(next.scheduled_deduction)||cents(next.bank_amount)+cents(next.cash_amount)!==cents(next.net))throw Error('لم تتطابق المستحقات مع التوزيع الجديد');
       const audit={batch_id:source.id,month,employee_id:d.employee_id,previous_additional_cents:cents(d.finance_additional_deduction),previous_net_cents:cents(d.net),...summary,note:body.note.trim(),mutation};
       const results=await db.batch([
        db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND revision=? AND status=?)").bind(JSON.stringify(next),now,mutation,selected.id,selected.revision,source.id,source.revision,source.status),
        db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,selected.id,'finance_payroll_additional_deduction',now,JSON.stringify(audit),selected.id,mutation)
       ]);
       if(results.length!==2||results.some(r=>Number(r.meta?.changes)!==1))throw Error('تعارض في الخصم؛ حدث الصفحة وأعد المحاولة');
       const records=await financeScheduleReadback([{previous:selected,next}],mutation);
       return response({ok:true,status:'finance_schedule_adjusted',preview:summary,records});
      }
      const plan=plans.find(p=>p.id===body.plan_id&&p.kind===body.plan_kind&&p.revision===body.plan_revision);
      if(!plan||!validMonth(plan.first_month))throw Error('تغير سجل الجدولة أو لم يعد خصمه متاحًا؛ أعد فتح النافذة');
      const record=(plan.kind==='advance'?loans.loans:scheduled.requests).find(r=>r.id===plan.id);
      // Never silently change a second payroll, including a later paid month. An earlier
      // paid payroll stays historical. Other open periods must be reconciled first.
      const overlapping=(await db.prepare("SELECT p.*,b.status AS linked_batch_status FROM records p LEFT JOIN records b ON b.id=p.data::jsonb->>'batch_id' AND b.module='payroll_batches' WHERE p.module='payroll' AND p.data::jsonb->>'employee_id'=? AND p.data::jsonb->>'month'>=?").bind(d.employee_id,plan.first_month).all()).results.map(parse)
       .some(r=>r.id!==selected.id&&!r.data.excluded&&!r.data._deleted&&!r.data._archived&&(r.data.month>month||r.linked_batch_status!=='paid'&&r.status!=='paid'&&!r.data.paid_at));
      if(overlapping)throw Error('للموظف مسير آخر ضمن فترة الجدولة؛ راجع المسير الآخر قبل تعديل القسط');
      const nextPlan=financeNewPlanData(record,plan,body.installment_cents,u.email,now);
      const exact=financeScheduleRecalculation(selected,loans,scheduled,plan,record,nextPlan);
      const next={...exact,...newPayoutRounding(exact),split_confirmed:true,individual_finance_revision:selected.revision+1,
       finance_schedule_edited_at:now,finance_schedule_edited_by:u.email,finance_schedule_edit_note:typeof body.note==='string'?body.note.trim():null,
       individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,
       finance_notice_confirmed_at:null,finance_notice_confirmed_by:null,finance_notice_approval_at:null,finance_notice_confirmed_revision:null};
      const summary={net_cents:cents(next.net),bank_cents:cents(next.bank_amount),cash_cents:cents(next.cash_amount),advance_cents:cents(next.advance_deduction),scheduled_cents:cents(next.scheduled_deduction),remaining_installments:nextPlan.remaining_installments,final_installment_cents:cents(nextPlan.final_installment),installment_cents:body.installment_cents};
      if(action==='finance_schedule_preview')return response({ok:true,status:'finance_schedule_preview',preview:summary});
      if(body.confirm_schedule!==true||typeof body.note!=='string'||!body.note.trim()||body.note.trim().length>300||
         body.confirmed_new_net_cents!==summary.net_cents||body.confirmed_bank_cents!==summary.bank_cents||body.confirmed_cash_cents!==summary.cash_cents||
         body.confirmed_advance_cents!==summary.advance_cents||body.confirmed_scheduled_cents!==summary.scheduled_cents)
       throw Error('راجع القسط وصافي الراتب والتوزيع الجديد، وأكد المعاينة وأدخل سبب التعديل');
      if(exactPayoutNet(next)!==cents(next.salary)+cents(next.bonus)+cents(next.extra_allowance)+cents(next.overtime)-cents(next.absence_deduction)-cents(next.deductions)-cents(next.advance_deduction)-cents(next.scheduled_deduction)||cents(next.bank_amount)+cents(next.cash_amount)!==cents(next.net))throw Error('لم تتطابق المستحقات مع التوزيع الجديد');
      const audit={batch_id:source.id,month,employee_id:d.employee_id,plan_id:plan.id,kind:plan.kind,previous_monthly_cents:plan.monthly,new_monthly_cents:body.installment_cents,balance_cents:plan.balance,previous_net_cents:cents(d.net),...summary,note:body.note.trim(),mutation};
      const statements=[
       db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND module=? AND status=?").bind(JSON.stringify(nextPlan),now,mutation,record.id,record.revision,record.module,record.status),
       db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND revision=? AND status=?)").bind(JSON.stringify(next),now,mutation,selected.id,selected.revision,source.id,source.revision,source.status),
       ...[record.id,selected.id].map(id=>db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),u.email,id,'finance_payroll_schedule_adjust',now,JSON.stringify(audit)))
      ];
      const result=await db.batch(statements);if(result.length!==statements.length||result.some(r=>Number(r.meta?.changes)!==1))throw Error('تعارض في الجدولة؛ لم تحفظ التغييرات، حدّث الصفحة');
      const records=await financeScheduleReadback([{previous:record,next:nextPlan},{previous:selected,next}],mutation);
      return response({ok:true,status:'finance_schedule_adjusted',preview:summary,records});
    }
    if(executionAdjustment){
     const split=financeExecutionSplitPlan(selected,body.bank_cents,body.note,u.email,now),nextRevision=selected.revision+1;
     const nextData={...selected.data,finance_execution_split:split,individual_finance_revision:nextRevision,individual_finance_approved_revision:nextRevision,
       ...(Number(selected.data.finance_notice_confirmed_revision)===selected.revision?{finance_notice_confirmed_revision:nextRevision}:{})};
     const result=await db.batch([
      db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND revision=? AND status=?)").bind(JSON.stringify(nextData),now,mutation,selected.id,selected.revision,source.id,source.revision,source.status),
      db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,selected.id,'finance_execution_split_adjust',now,JSON.stringify({batch_id:source.id,month,previous:{bank_cents:channelAmount(selected,'bank'),cash_cents:channelAmount(selected,'cash')},execution:split,approved_payroll_unchanged:true}),selected.id,mutation)
     ]);
     if(result.length!==2||result.some(r=>Number(r.meta?.changes)!==1))throw Error('تعارض في توزيع التنفيذ؛ حدّث الكشف');
     return response({ok:true,status:'finance_execution_split_adjusted',revision:nextRevision});
    }
    if(adjusting){
     if(typeof body.note!=='string'||!body.note.trim()||body.note.trim().length>300)throw Error('أدخل سبب تعديل توزيع الصرف');
     const split=financeSplitAmounts(d,body.bank_cents);
     // Preserve the exact wage, including the sub-riyal adjustment. Reconstruct
     // a valid pre-rounding allocation for the new payment channels.
     let nextData={...selected.data,...split};
     if(d.payout_rounding){
      const raw=exactPayoutNet(d),rawBank=Math.min(raw,body.bank_cents);
      const exact={...nextData,payout_rounding:null,net:raw/100,bank_amount:rawBank/100,cash_amount:(raw-rawBank)/100};
      nextData={...nextData,payout_rounding:null,...newPayoutRounding(exact)};
     }
     if(exactPayoutNet(nextData)!==exactPayoutNet(d)||cents(nextData.net)!==cents(d.net)||cents(nextData.bank_amount)!==body.bank_cents||cents(nextData.bank_amount)+cents(nextData.cash_amount)!==cents(d.net))throw Error('تعذر مطابقة توزيع الصرف');
     await Promise.resolve(assertScheduledDeduction(await scheduledDeductionContext(db),nextData,month));
     nextData={...nextData,individual_finance_revision:selected.revision+1,finance_split_edited_at:now,finance_split_edited_by:u.email,finance_split_edit_note:body.note.trim()};
     const results=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND revision=? AND status=?)").bind(JSON.stringify(nextData),now,mutation,selected.id,selected.revision,source.id,source.revision,source.status),db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,selected.id,'payroll_finance_split_adjust',now,JSON.stringify({batch_id:source.id,net:d.net,before:{bank:d.bank_amount,cash:d.cash_amount},after:split,note:body.note.trim()}),selected.id,mutation)]);
     if(results.some(r=>Number(r.meta?.changes)!==1))throw Error('تعارض في تعديل توزيع الصرف؛ حدّث الصفحة');
     return response({ok:true,status:'finance_split_adjusted'});
    }
    if(approving){
     const nextData={...selected.data,individual_finance_approved_at:now,individual_finance_approved_by:u.email,individual_finance_approved_revision:selected.revision+1,individual_finance_revision:selected.revision+1,finance_notice_confirmed_at:null,finance_notice_confirmed_by:null,finance_notice_approval_at:null,finance_notice_confirmed_revision:null};
     const results=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND revision=? AND status=?)").bind(JSON.stringify(nextData),now,mutation,selected.id,selected.revision,source.id,source.revision,source.status),db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,selected.id,'payroll_employee_finance_approve',now,JSON.stringify({batch_id:source.id,net:d.net,revision:selected.revision+1}),selected.id,mutation)]);
     if(results.some(r=>Number(r.meta?.changes)!==1))throw Error('تعارض في اعتماد الصرف؛ حدّث الصفحة');
     return response({ok:true,status:'finance_approved'});
    }
    const channelPlan=paymentChannel?financeChannelPaymentPlan(selected,paymentChannel,body.confirmed_channel_cents,reference,u.email,now):null;
    // This is internal documentation of a transfer already made externally, not a bank instruction.
    // A missing IBAN in the HR profile is informational, not a financial approval or payment-evidence gate.
    if(channelPlan&&!channelPlan.fullyPaid){
     const nextRevision=selected.revision+1;
     const nextData={...selected.data,finance_payment_channels:channelPlan.channels,individual_finance_revision:nextRevision,individual_finance_approved_revision:nextRevision,
      ...(Number(selected.data.finance_notice_confirmed_revision)===selected.revision?{finance_notice_confirmed_revision:nextRevision}:{})};
     const results=await db.batch([
      db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND revision=? AND status=?)").bind(JSON.stringify(nextData),now,mutation,selected.id,selected.revision,source.id,source.revision,source.status),
      db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,selected.id,'payroll_finance_channel_confirmed',now,JSON.stringify({batch_id:source.id,month,channel:paymentChannel,amount_cents:body.confirmed_channel_cents,reference,fully_paid:false,approved_revision:selected.revision}),selected.id,mutation)]);
     if(results.length!==2||results.some(r=>Number(r.meta?.changes)!==1))throw Error('تغير الراتب؛ لم يتم توثيق قناة الصرف');
     return response({ok:true,status:'finance_channel_confirmed',row_id:selected.id,channel:paymentChannel,revision:nextRevision});
    }
    // Reuse the paid-batch ledger, receipts, and immutability rules. Reparent
    // the original line rather than copying it or settling the other employees.
    const split=items.some(x=>x.id!==selected.id&&!x.data.excluded);
    const paidId=split?crypto.randomUUID():source.id;
    const proof={individual_payment:true,individual_payroll_id:selected.id,projects_approved_at:d.individual_finance_sent_at,
     projects_approved_by:d.individual_finance_sent_by,finance_approved_at:d.individual_finance_approved_at,finance_approved_by:d.individual_finance_approved_by,
     paid_at:now,paid_by:u.email,payment_reference:reference,workflow_version:3};
    const updated={...d,...(channelPlan?{finance_payment_channels:channelPlan.channels}:{}),batch_id:paidId,individual_payment:true,paid_at:now,paid_by:u.email,payment_reference:reference,
      individual_source_batch_id:source.id,individual_paid_revision:selected.revision};
    const statements=[];
    if(split){
     const one={...proof,month,employee_count:1,source:'individual_finance',source_batch_id:source.id,generated_at:now,generated_by:u.email};
     statements.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'payroll_batches',?,?,?,'paid',1,?,?,?,?)")
      .bind(paidId,source.company,'IND-'+selected.id,JSON.stringify(one),u.email,now,now,mutation));
    }
    const remaining=split?{...source.data,employee_count:items.length-1}:{...source.data,...proof};
    statements.push(db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE module='payroll_batches' AND id=? AND revision=? AND status=?")
     .bind(split?source.status:'paid',JSON.stringify(remaining),now,mutation,source.id,source.revision,source.status));
    statements.push(db.prepare("UPDATE records SET data=?,status='paid',revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND data::jsonb->>'batch_id'=? AND data::jsonb->>'paid_at' IS NULL")
     .bind(JSON.stringify(updated),now,mutation,selected.id,selected.revision,source.id));
    for(const a of due){
     const loan=loans.loans.find(l=>l.id===a.advance_id);
     if(!loan||cents(a.amount)<=0||cents(a.amount)>loanBalanceCents(loan,loans))throw Error('تحقق من رصيد السلفة أولًا');
     const code='PAYROLL-'+paidId+'-'+selected.id+'-'+loan.id;
     const entry={advance_id:loan.id,employee_id:loan.data.employee_id,payroll_employee_id:d.employee_id,payroll_company:selected.company,advance_original_company:loan.company,amount:a.amount,date:now.slice(0,10),code,payroll_month:month,payroll_reference:reference,method:'payroll',notes:'استقطاع قسط سلفة من صرف راتب فردي',_payroll_batch_id:paidId,_payroll_row_id:selected.id};
     statements.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'repayments',?,?,?,'draft',1,?,?,?,?)")
      .bind(crypto.randomUUID(),advanceRepaymentCompany(loan,d.employee_id,month),code,JSON.stringify(entry),u.email,now,now,mutation));
    }
    const audit=JSON.stringify({source_batch_id:source.id,paid_batch_id:paidId,row_id:selected.id,month,approved_revision:selected.revision,net:d.net,bank:d.bank_amount,cash:d.cash_amount,reference,payment_channel:paymentChannel||null,channel_evidence:channelPlan?.channels??null,installments:due.length,mutation});
    for(const id of new Set([selected.id,source.id,paidId]))statements.push(db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)")
     .bind(crypto.randomUUID(),u.email,id,'payroll_employee_finance_pay',now,audit));
    const results=await db.batch(statements);
    if(results.length!==statements.length||results.some(r=>Number(r.meta?.changes)!==1))throw Error('تعارض في تسجيل الصرف؛ لم يتم توثيق الراتب');
    return response({ok:true,paid_batch_id:paidId,paid_row_id:selected.id,status:'paid'});
   });
  }
  if(action==='sync_calendar'){
   if(!prepAllowed||!permission(u,'payroll','edit')||!permission(u,'payroll_batches','view'))
    return err('مزامنة أيام الاستحقاق تتطلب صلاحية إعداد المسير',403);
   return await db.transaction(async()=>{
  const batch=await batchOf(String(body.batch_id||''));
    if(!allowed(u,batch.company))return err('الشركة خارج نطاق الصلاحيات',403);
    if(!['draft','manager_review'].includes(batch.status)||batch.data._deleted||batch.data._archived||
       batch.data.paid_at||batch.revision!==Number(body.batch_revision))return err('تغير المسير أثناء المزامنة',409);
    const rows=(await db.prepare("SELECT * FROM records WHERE module='payroll' AND company=? AND data::jsonb->>'batch_id'=? FOR UPDATE").bind(batch.company,batch.id).all()).results.map(parse);
    const updates=[];
    for(const row of rows){
     if(projectsBasketStamped(row)||individualFinanceReserved(row)||row.status==='paid'||row.data.paid_at)continue;
     const patch=calendarPatch(row,batch);
     if(!patch)continue;
     if(row.data.individual_finance_approved_at)return err('أعد الراتب المعتمد من المالية للمراجعة قبل المزامنة',409);
     if(await managerSalaryEditLocked(u,row))return err('المسير يشمل راتبًا أرسله المدير؛ المزامنة من صلاحية الإدارة المخولة',403);
     const before=Object.fromEntries(Object.keys(patch).map(k=>[k,row.data[k]??null]));
     updates.push({id:row.id,rev:row.revision,data:JSON.stringify({...row.data,...patch}),
      audit_id:crypto.randomUUID(),details:JSON.stringify({month:batch.data.month,batch_id:batch.id,from_revision:row.revision,before,after:patch,mutation})});
    }
    if(!updates.length)return response({ok:true,updated:0});
    const result=await db.prepare(`WITH changes AS (
     SELECT * FROM jsonb_to_recordset(?::text::jsonb) AS x(id text,rev bigint,data text,audit_id text,details text)
    ), saved AS (
     UPDATE records r SET data=c.data,revision=r.revision+1,updated_at=?,mutation=?
     FROM changes c WHERE r.id=c.id AND r.module='payroll' AND r.revision=c.rev
      AND r.data::jsonb->>'batch_id'=? AND r.status IN ('draft','manager_review')
      AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.module='payroll_batches'
       AND b.status IN ('draft','manager_review') AND b.revision=? AND b.company=r.company)
     RETURNING r.id
    ), logged AS (
     INSERT INTO audit(id,actor,record_id,action,at,details)
     SELECT c.audit_id,?,c.id,'payroll_calendar_sync',?,c.details FROM changes c JOIN saved s ON s.id=c.id RETURNING id
    ) SELECT count(*) AS changed FROM logged`).bind(JSON.stringify(updates),now,mutation,batch.id,batch.id,batch.revision,u.email,now).first();
    if(Number(result?.changed)!==updates.length)throw Error('تغيرت الرواتب أثناء المزامنة، حدّث البيانات');
    return response({ok:true,updated:updates.length});
   });
  }
  if(action==='missing_employees_list'||action==='add_missing_employees'){
   if(!prepAllowed||!permission(u,'payroll','edit')||!permission(u,'payroll','create')||!permission(u,'payroll_batches','view')||!permission(u,'payroll_batches','edit')||!permission(u,'employees','view')||!permission(u,'cost_changes','edit')||assignedEmployeeScopeRequired(u))return err('صلاحية إعداد المسير مطلوبة',403);
   const month=String(body.month||''),currentMonth=monthKsa();
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month>currentMonth)return err('اختر شهرًا صحيحًا غير لاحق',400);
   const requested=body.company==='__all__'?companies.filter(co=>allowed(u,co)):[String(body.company||'')];
   if(!requested.length||requested.some(co=>!companies.includes(co)||!allowed(u,co)))return err('الشركة خارج نطاق الصلاحيات',403);
   const mayCreateBatch=permission(u,'payroll_batches','create')&&permission(u,'payroll_batches','edit');
   if(action==='missing_employees_list'){
    const snapshot=await missingPayrollSnapshot(month);
    return response({ok:true,month,employees:missingPayrollEnrollmentCandidates(snapshot.staff,snapshot.batches,snapshot.periodRows,month,currentMonth,requested,mayCreateBatch)});
   }
   const items=body.items;
   if(body.confirm!==true||!Array.isArray(items)||!items.length||items.length>500||items.some(x=>!x||typeof x.employee_id!=='string'||!x.employee_id||!Number.isSafeInteger(x.employee_revision)||x.employee_revision<1||x.batch_id!==null&&(typeof x.batch_id!=='string'||!Number.isSafeInteger(x.batch_revision)||x.batch_revision<1))||new Set(items.map(x=>x.employee_id)).size!==items.length)return err('حدد الموظفين للمراجعة والإضافة مرة واحدة',400);
   return await db.transaction(async()=>{
    // Serialize against other additions and employee/company changes. Check again after locking.
    await db.prepare("SELECT id FROM records WHERE module='employees' AND id IN ("+items.map(()=>'?').join(',')+") ORDER BY id FOR UPDATE").bind(...items.map(x=>x.employee_id)).all();
    await db.prepare("SELECT id FROM records WHERE module='payroll_batches' AND company IN ("+requested.map(()=>'?').join(',')+") AND data::jsonb->>'month'=? ORDER BY id FOR UPDATE").bind(...requested,month).all();
    const snapshot=await missingPayrollSnapshot(month);
    const candidates=new Map(missingPayrollEnrollmentCandidates(snapshot.staff,snapshot.batches,snapshot.periodRows,month,currentMonth,requested,mayCreateBatch).map(x=>[x.employee_id,x]));
    const groups=new Map(),employees=new Map(snapshot.staff.filter(r=>r.module==='employees').map(r=>[r.id,r]));
    for(const item of items){
     const candidate=candidates.get(item.employee_id);
     if(!candidate||!candidate.can_add||candidate.employee_revision!==item.employee_revision||candidate.batch_id!==item.batch_id||candidate.batch_revision!==item.batch_revision)return err('تغيرت حالة أحد الموظفين أو المسير؛ حدّث قائمة غير المدرجين قبل الإضافة',409);
     if(!groups.has(candidate.company))groups.set(candidate.company,[]);
     groups.get(candidate.company).push(candidate);
    }
    const advanceContext=await paidLoanContext(),calculateScheduled=await scheduledDeductionContext(db);
    const statements=[],batchResults=[];
    for(const [co,selected] of groups){
     const batch=snapshot.batches.find(b=>b.id===selected[0].batch_id);
     const id=batch?.id||crypto.randomUUID();
     if(batch){
      const newData={...batch.data,employee_count:Number(batch.data.employee_count||0)+selected.length};
      statements.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll_batches' AND status='draft' AND revision=?").bind(JSON.stringify(newData),now,mutation,batch.id,batch.revision));
     }else{
      const data={month,employee_count:selected.length,generated_at:now,generated_by:u.email,source:'missing_employees',version:1};
      statements.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,?,?,?,?,'draft',1,?,?,?,?)").bind(id,'payroll_batches',co,co+':'+month,JSON.stringify(data),u.email,now,now,mutation));
     }
     for(const candidate of selected){
      const employee=employees.get(candidate.employee_id),rowId=crypto.randomUUID();
      const row={...initialPayrollRow(employee,id,co,month,snapshot.staff,advanceContext,calculateScheduled),excluded:false,added_to_batch_at:now,added_to_batch_by:u.email};
      const revision=batch?batch.revision+1:1;
      statements.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) SELECT ?, 'payroll', ?, ?, ?, 'draft',1,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND status='draft' AND revision=? AND mutation=?) AND NOT EXISTS(SELECT 1 FROM records p WHERE p.module='payroll' AND p.data::jsonb->>'employee_id'=? AND p.data::jsonb->>'month'=? AND (p.company=? OR COALESCE(p.data::jsonb->>'excluded','false') NOT IN ('true','1') OR p.status='paid' OR NULLIF(p.data::jsonb->>'paid_at','') IS NOT NULL))").bind(rowId,co,employee.id+':'+month+':'+id,JSON.stringify(row),u.email,now,now,mutation,id,revision,mutation,employee.id,month,co));
      statements.push(db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll' AND mutation=?)").bind(crypto.randomUUID(),u.email,rowId,'payroll_employee_add_missing',now,JSON.stringify({batch_id:id,month,employee_id:employee.id}),rowId,mutation));
     }
     batchResults.push({company:co,count:selected.length,batch_id:id});
    }
    const result=await db.batch(statements);
    if(result.length!==statements.length||result.some(r=>Number(r?.meta?.changes)!==1))throw Error('تعارض أثناء إضافة الموظفين؛ لم يتم اعتماد الدفعة، حدّث القائمة');
    return response({ok:true,added:items.length,batches:batchResults});
   });
  }
  if(action==='generate')return await db.transaction(async()=>{
   if(!generationAllowed)return err('توليد مسير الرواتب من اختصاص المدير العام والإدارة المالية فقط',403);
   const month=String(body.month||'');
   if(month!==monthKsa())throw Error('يسمح بإنشاء مسير للشهر الحالي فقط؛ لا يمكن إنشاء مسير لشهر سابق أو لاحق');
   const requested=body.company==='__all__'?companies.filter(co=>allowed(u,co)):[String(body.company||'')];
   if(!requested.length||requested.some(co=>!companies.includes(co)||!allowed(u,co)))return err('الشركة خارج نطاق الصلاحيات',403);
   const all=(await db.prepare("SELECT * FROM records WHERE module='employees'").all()).results.map(parse);
   const existing=(await db.prepare("SELECT company,data FROM records WHERE module='payroll_batches'").all()).results.map(r=>({...r,data:JSON.parse(r.data)}));
   const advanceContext=await paidLoanContext();
   const calculateScheduled=await scheduledDeductionContext(db);
   const attendanceRecords=(await db.prepare("SELECT * FROM records WHERE module IN ('leave','returns','work_suspensions','employees')").all()).results.map(parse);
   if(requested.some(co=>existing.some(b=>b.company===co&&b.data.month===month)))throw Error('تم توليد مسير لهذا الشهر مسبقًا لإحدى الشركات المختارة. افتح المسير الموجود للمراجعة.');
   // For employee transfers, old company payroll may be retained as excluded.
   // Creating another active payroll for the same employment/month remains forbidden.
   const periodRows=(await db.prepare("SELECT company,data FROM records WHERE module='payroll'").all()).results.map(r=>({company:r.company,data:JSON.parse(r.data)}));
   const statements=[],results=[],batchIds=[];
   const paidEmployeeIds=new Set(approvedPaidLeaves(attendanceRecords,month).map(r=>r.data.employee_id));
   for(const co of requested){
    const employees=all.filter(e=>canonicalCompany(e.data.working_company||e.company)===co&&eligibleForPayroll(e,paidEmployeeIds,attendanceRecords,month));
    if(!employees.length)continue;
    const activeConflict=employees.map(e=>({employee:e,existing:periodRows.find(p=>p.data.employee_id===e.id&&p.data.month===month&&!p.data.excluded)})).find(x=>x.existing);
    if(activeConflict)throw Error('يوجد قيد رواتب سابق غير مستبعد للموظف رقم '+(activeConflict.employee.data.code||activeConflict.employee.code||'')+' لدى شركة '+activeConflict.existing.company+' للشهر نفسه؛ راجع المسير السابق قبل التوليد.');
    const id=crypto.randomUUID();
    batchIds.push(id);
    const data={month,employee_count:employees.length,generated_at:now,generated_by:u.email,source:'employees',version:1};
    statements.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,?,?,?,?,'draft',1,?,?,?,?)").bind(id,'payroll_batches',co,co+':'+month,JSON.stringify(data),u.email,now,now,mutation));
    const employeeInserts=[];
    for(const e of employees){
     const row=initialPayrollRow(e,id,co,month,attendanceRecords,advanceContext,calculateScheduled);
     employeeInserts.push([crypto.randomUUID(),'payroll',co,e.id+':'+month+':'+id,JSON.stringify(row),u.email,now,now,mutation]);
    }
    // Send one multi-row insert per company instead of hundreds of network round-trips.
    const bulkSql="INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES "+
      employeeInserts.map(()=>" (?,?,?,?,?,'draft',1,?,?,?,?)").join(',');
    statements.push(db.prepare(bulkSql).bind(...employeeInserts.flat()));
    results.push({company:co,count:employees.length,id});
   }
   if(!statements.length)throw Error('لا يوجد موظفون في الشركات المحددة');
   statements.push(db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),u.email,batchIds[0],'payroll_batch_generate',now,JSON.stringify({month,companies:results.map(x=>x.company),count:results.reduce((n,x)=>n+x.count,0)})));
   await db.batch(statements);
   return response({ok:true,generated:results});
  });
  if(action==='bulk_submit'){
   if(!prepAllowed||!permission(u,'payroll','edit'))return err('الإرسال الجماعي من صلاحيات إعداد المسير فقط',403);
   const ids=body.batch_ids;
   if(!Array.isArray(ids)||!ids.length||ids.length>50||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'))throw Error('قائمة المسيرات غير صحيحة');
   const revisions=body.revisions||{},stmts=[];
   const bulkEmployees=new Map((await db.prepare("SELECT id,data FROM records WHERE module='employees'").all()).results.map(parse).map(r=>[r.id,r.data]));
   const bulkProjects=new Map((await db.prepare("SELECT id,company,data FROM records WHERE module='projects'").all()).results.map(p=>[p.id,p]));
   const bulkLoanContext=await paidLoanContext();
   const bulkAttendance=(await db.prepare("SELECT * FROM records WHERE module IN ('leave','returns','work_suspensions','employees')").all()).results.map(parse);
   const calculateScheduled=await scheduledDeductionContext(db);
   for(const id of ids){
     const b=await batchOf(id);
     if(!allowed(u,b.company)||b.status!=='draft'||b.data.month!==String(body.month||''))throw Error('مسير غير صالح للإرسال: '+b.company);
     if(b.revision!==Number(revisions[id]))throw Error('تغير المسير؛ حدّث الصفحة: '+b.company);
     const details=(await db.prepare("SELECT * FROM records WHERE module='payroll' AND company=?").bind(b.company).all()).results.map(parse).filter(row=>row.data.batch_id===id).map(row=>sentSuspensionView(row,bulkAttendance));
     if(details.some(r=>!r.data.excluded&&payrollReturnHold(bulkAttendance,r.data.employee_id,b.data.month)))throw Error('توجد رواتب محجوبة مؤقتًا بسبب إيقاف الراتب أو انتظار المباشرة'+'؛ استخدم اعتماد وإرسال الرواتب غير المحجوبة من السلة الموحدة.');
     if(details.some(r=>!r.data.excluded&&!r.data._deleted&&!r.data._archived&&(projectsManagerRequest(r)||projectsBasketStamped(r))))throw Error('راجع طلبات مدراء المشاريع واعتمدها من السلة قبل أي إرسال جماعي للمسير');
     if(details.some(individualFinanceReserved))throw Error('أكمل صرف الرواتب المحالة فردياً أو أعدها للمراجعة أولاً؛ استخدم الإرسال الفردي الجماعي لبقية الموظفين');
     if(details.length!==Number(b.data.employee_count)||!details.some(row=>!row.data.excluded))throw Error('قائمة المسير غير مكتملة: '+b.company);
     for(const row of details.filter(row=>!row.data.excluded)){
      const d=row.data;
      checkSuspensionForApproval(d,bulkAttendance,b.data.month);
      assertScheduledDeduction(calculateScheduled,d,b.data.month);
      const gross=Number(d.salary??Number(d.basic||0)+Number(d.housing||0)+Number(d.transport||0));
      const cap=Math.max(0,cents(gross)+cents(d.bonus)+cents(d.extra_allowance)+cents(d.overtime)-cents(d.absence_deduction)-cents(d.deductions));
      const auto=autoAdvanceAllocations(bulkLoanContext,d.employee_id,b.data.month,cap,d.unscheduled_advance_deduction);
      const current=Array.isArray(d.advance_allocations)?d.advance_allocations:[];
      const keyed=a=>JSON.stringify(a.map(x=>[String(x.advance_id),cents(x.amount)]));
      if(keyed(auto)!==keyed(current)||cents(d.advance_deduction)!==auto.reduce((n,x)=>n+cents(x.amount),0))
       throw Error('تغيرت أقساط سلف الموظف '+(d.employee_name||'')+'؛ حدّث أقساط السلف والغياب داخل المسير قبل إرساله');
      if(!row.data.split_confirmed||!Number.isFinite(Number(row.data.net))||cents(row.data.cash_amount)+cents(row.data.bank_amount)!==cents(row.data.net)||row.data.needs_review&&!row.data.exception_note)throw Error('مراجعة الأجور غير مكتملة: '+b.company);
      const master=bulkEmployees.get(d.employee_id);
      if(!master)throw Error('سجل الموظف غير موجود');
      await validatedProjectAllocation(db,d.cost_allocations,payrollAllocationPrimary(d,master),canonicalCompany(b.company),bulkProjects,payrollAllocationEmployee(d,master));
     }
     stmts.push(db.prepare("UPDATE records SET status='projects_review',revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll_batches' AND revision=? AND status='draft'").bind(now,mutation,id,b.revision));
     stmts.push(db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND mutation=? AND status='projects_review')").bind(crypto.randomUUID(),u.email,id,'payroll_batch_bulk_submit',now,JSON.stringify({company:b.company,month:b.data.month}),id,mutation));
   }
   const results=await db.batch(stmts);
   if(results.filter((_,i)=>i%2===0).some(r=>!r.meta.changes))throw Error('تعارض في تحديث المسيرات؛ حدّث القائمة');
   return response({ok:true,submitted:ids.length,status:'projects_review'});
  }
  const batch=await batchOf(String(body.batch_id||''));
  if(!allowed(u,batch.company)||(!restrictedSubmit&&!permission(u,'payroll','view')))return err('ليس ضمن نطاق صلاحياتك',403);
  const attendanceRecords=(await db.prepare("SELECT * FROM records WHERE module IN ('leave','returns','work_suspensions','employees')").all()).results.map(parse);
  const monthly=(await db.prepare("SELECT * FROM records WHERE module='payroll' AND company=?").bind(batch.company).all()).results.map(parse).filter(r=>r.data.batch_id===batch.id).map(row=>sentSuspensionView(row,attendanceRecords));
  const paidEmployeeIds=new Set(approvedPaidLeaves(attendanceRecords,batch.data.month).map(r=>r.data.employee_id));
  if(restrictedSubmit){
   if(Number(body.batch_revision)!==batch.revision||batch.status!=='draft'||body.confirm_submit!==true)return err('راجع المسير وأكد الإرسال',409);
   if(u.projects&&u.projects!=='*'){let scope;try{scope=JSON.parse(u.projects)}catch{return err('نطاق غير صالح',403)};const masters=new Map((await db.prepare("SELECT * FROM records WHERE module='employees'").all()).results.map(parse).map(r=>[r.id,r]));if(!Array.isArray(scope)||monthly.some(r=>!r.data.excluded&&!scope.includes(String(masters.get(r.data.employee_id)?.data?.project_id||''))))return err('المسير يشمل مشاريع خارج نطاقك',403);}
   if(monthly.some(r=>!r.data.excluded&&!r.data.split_confirmed))return err('المسير يحتاج استكمال المراجعة قبل الإرسال',409);
  }
  // Finance records an already completed disbursement. The selected line is
  // settled once, under the same transaction lock as handoff and batch payment.
  // A finance-approved individual line is immutable until explicitly returned.
  if(['update','exclude','restore'].includes(action)&&monthly.some(r=>r.id===body.row_id&&r.data.individual_finance_approved_at))throw Error('أعد الراتب المعتمد من المالية للمراجعة قبل تعديله');
  if(['submit','projects_approve'].includes(action)&&monthly.some(r=>!r.data.excluded&&!r.data._deleted&&!r.data._archived&&(projectsManagerRequest(r)||projectsBasketStamped(r))))throw Error('طلبات مدراء المشاريع تُراجع وتُعتمد أولاً ثم تُرسل من سلة المالية؛ لا يمكن تجاوز المسار');
  if(['submit','projects_approve'].includes(action)&&monthly.some(individualFinanceReserved))throw Error('يوجد راتب محال للمالية فردياً؛ استخدم الإرسال الفردي الجماعي لبقية الموظفين أو أعد الراتب للمراجعة');
  if(['update','exclude','restore'].includes(action)&&monthly.some(r=>r.id===body.row_id&&projectsBasketStamped(r)))throw Error('أعد الراتب من سلة الاعتماد للمراجعة قبل التعديل');
  if(['update','exclude','restore'].includes(action)&&monthly.some(r=>r.id===body.row_id&&individualFinanceReserved(r)))throw Error('أعد الراتب المحال للمالية للمراجعة أولاً');
  // Individual approval is a revision-bound handoff to Finance, not a payment.
  // The batch workflow stays unchanged. Any subsequent payroll mutation invalidates the handoff.
  if(['send_employee_finance','return_employee_finance'].includes(action))return await db.transaction(async()=>{
   const returning=action==='return_employee_finance';
   if(returning?!isFinance(u):(!isProjectsDirector(u)||!permission(u,'payroll','approve')||!permission(u,'payroll_batches','approve')))return err('لا تملك صلاحية هذا الإجراء',403);
   const freshBatch=await batchOf(batch.id);
   if(freshBatch.data._deleted||freshBatch.data._archived||freshBatch.data.paid_at||!['draft','manager_review','projects_review'].includes(freshBatch.status))throw Error('المسير تجاوز مرحلة الاعتماد الفردي');
   const raw=await db.prepare("SELECT * FROM records WHERE id=? AND module='payroll' AND company=?").bind(String(body.row_id||''),freshBatch.company).first();
   if(!raw)throw Error('الموظف غير مرتبط بالمسير');
   const row=sentSuspensionView(parse(raw),attendanceRecords),d=row.data;
   if(assignedEmployeeScopeRequired(u)){
    const directory=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
    if(!managerPayrollScope(u,directory).includes(row))return err('الموظف خارج تخصيصك',403);
   }
   let attendancePatch={};
   if(d.batch_id!==freshBatch.id||d.month!==freshBatch.data.month||row.revision!==Number(body.revision)||d.excluded||d._deleted||d._archived||d.paid_at)throw Error('تغير سجل الموظف أو تم استبعاده؛ حدّث الصفحة');
   const sent=Number(d.individual_finance_revision||0)===Number(row.revision)&&Boolean(d.individual_finance_sent_at);
   const note=String(body.note||'').trim().slice(0,1000);
   if(returning){
    if(hasFinanceChannelEvidence(row))throw Error('تم توثيق جزء من الراتب؛ لا يمكن إعادته للمراجعة قبل تسوية الصرف');
    if((!individualFinanceReserved(row))||!note)throw Error('الراتب غير محال للمالية أو سبب الإعادة غير محدد');
   }else{
    throw Error('اعتمد الطلب بعد المعاينة وأرسله من سلة الرواتب المعتمدة');
   }
   const updated=returning?{...d,...restoreExactPayout(d),finance_execution_split:null,projects_basket_approved_at:null,projects_basket_approved_by:null,projects_basket_revision:null,individual_finance_sent_at:null,individual_finance_revision:null,individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,individual_finance_returned_at:now,individual_finance_returned_by:u.email,individual_finance_return_note:note,split_confirmed:false,reviewed_by:null,reviewed_at:null}:{...d,...attendancePatch,individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,individual_finance_sent_at:now,individual_finance_sent_by:u.email,individual_finance_revision:Number(row.revision)+1,individual_finance_return_note:null};
   const result=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll' AND revision=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND revision=? AND status=?)").bind(JSON.stringify(updated),now,mutation,row.id,row.revision,freshBatch.id,freshBatch.revision,freshBatch.status),db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=?)").bind(crypto.randomUUID(),u.email,row.id,returning?'payroll_employee_finance_return':'payroll_employee_finance_send',now,JSON.stringify({batch_id:freshBatch.id,month:freshBatch.data.month,net:d.net,note:note||null,attendance_refreshed:Object.keys(attendancePatch).length>0}),row.id,mutation)]);
   if(!result[0]?.meta?.changes)throw Error('تغير المسير؛ حدّث الصفحة');
   return response({ok:true,individual_finance_sent:!returning});
  });
  if(action==='review_matching'){
   if(body.validation_only!==true)return err('افتح بيانات الموظفين قبل تأكيد المراجعة؛ استخدم نافذة المعاينة',409);
   if(!prepAllowed||!permission(u,'payroll','edit')||!['draft','manager_review'].includes(batch.status))return err('المراجعة الجماعية للمسير المفتوح فقط',403);
   if(Number(body.batch_revision)!==batch.revision)throw Error('تغير المسير؛ حدّث الصفحة');
   if(body.confirm_review!==true)throw Error('يلزم تأكيد المراجعة');
   if(singleSubmittedReview){if(!isProjectsDirector(u)||!permission(u,'payroll','approve')||!permission(u,'payroll_batches','approve'))return err('مراجعة الراتب المرسل تتطلب صلاحية اعتماد إدارة المشاريع',403);const selected=monthly.find(r=>r.id===body.row_id);if(!selected||selected.revision!==Number(body.revision)||!selected.data.manager_projects_sent_at||selected.data.individual_finance_sent_at||selected.data.individual_finance_approved_at||selected.data.paid_at||selected.data.excluded||selected.data._deleted||selected.data._archived||selected.data.monthly_inputs_pending)throw Error('تغير الراتب المرسل أو لم يعد متاحًا للمراجعة');}
   const masters=new Map((await db.prepare("SELECT * FROM records WHERE module='employees'").all()).results.map(parse).map(r=>[r.id,r]));
   const projects=new Map((await db.prepare("SELECT * FROM records WHERE module='projects'").all()).results.map(parse).map(r=>[r.id,r]));
   const loans=await paidLoanContext();
   const statements=[],blocked=[],eligible=[];
   const company=canonicalCompany(batch.company);
   const validProject=id=>{const p=projects.get(id);return p&&!p.data._deleted&&!p.data._archived&&(canonicalCompany(p.company)===company||(p.data._shared_companies||[]).some(c=>canonicalCompany(c)===company));};
   for(const row of monthly){
    const d=row.data;if(singleSubmittedReview&&row.id!==body.row_id)continue;if(projectsBasketStamped(row)||payrollReviewClosed(row,batch)||d.split_confirmed&&!d.needs_review)continue;
    if(await managerSalaryEditLocked(u,row)){blocked.push({id:row.id,code:d.employee_number||'',name:d.employee_name||'',reasons:['أُرسل لإدارة المشاريع؛ مراجعة المدير مغلقة']});continue;}
    const m=masters.get(d.employee_id),reasons=[];
    if(payrollReturnHold(attendanceRecords,d.employee_id,batch.data.month))reasons.push(payrollHoldReason(payrollReturnHold(attendanceRecords,d.employee_id,batch.data.month)));
    else if(!eligibleForPayroll(m,paidEmployeeIds,attendanceRecords,batch.data.month))reasons.push('سجل الموظف غير نشط أو غير موجود');
    if(m&&canonicalCompany(m.data.working_company||m.company)!==company)reasons.push('شركة العمل مختلفة');
    if(m&&['salary','basic','housing','transport'].some(k=>!Number.isFinite(Number(m.data[k]))||cents(m.data[k])!==cents(d[k])))reasons.push('اختلاف الراتب عن السجل');
    // Only known synchronization notices can be resolved by the full matching checks below.
    const notices=payrollReviewNotices(d);
    const syncOnly=knownSyncReview(notices,singleSubmittedReview);
    if(d.needs_review&&!d.exception_note&&!syncOnly)reasons.push('استثناء يحتاج مراجعة فردية: '+(notices.filter(x=>!groupSyncNotices.has(x)).join('؛ ')||'سبب المراجعة غير محدد'));
    const gross=cents(d.salary),net=cents(d.net),addition=cents(d.bonus)+cents(d.extra_allowance)+cents(d.overtime),deduction=cents(d.absence_deduction)+cents(d.advance_deduction)+cents(d.deductions)+cents(d.scheduled_deduction);
    if(!['salary','net','bank_amount','cash_amount'].every(k=>Number.isFinite(Number(d[k]))&&Number(d[k])>=0)||gross!==cents(d.basic)+cents(d.housing)+cents(d.transport)||net!==gross+addition-deduction||net!==cents(d.bank_amount)+cents(d.cash_amount))reasons.push('عدم تطابق الحساب');
    if(m){const split=payrollPaymentDefaults(m.data,d.net,Number(d.absence_deduction||0)+Number(d.advance_deduction||0)+Number(d.scheduled_deduction||0));if(Number(d.suspension_unpaid_days||0)>0){split.bank_amount=Math.min(split.bank_amount,Number(d.net||0));split.cash_amount=rounded(Math.max(0,Number(d.net||0)-split.bank_amount));}if(cents(split.bank_amount)!==cents(d.bank_amount)||cents(split.cash_amount)!==cents(d.cash_amount))reasons.push('توزيع الصرف مختلف عن السجل');}
    const primary=String(d.cost_project_id||d.project_id||m?.data.project_id||'');
    const parts=d.cost_allocations?.length?d.cost_allocations:[{project_id:primary,percent:100}];
    if(m)try{await validatedProjectAllocation(db,parts,primary,company,projects,payrollAllocationEmployee(d,m.data))}catch(error){reasons.push(error.message)}
    if(!validProject(primary)||!Array.isArray(parts)||new Set(parts.map(a=>a.project_id)).size!==parts.length||parts.some(a=>!validProject(a.project_id)||!Number.isFinite(Number(a.percent))||Number(a.percent)<=0)||parts.reduce((n,a)=>n+cents(a.percent),0)!==10000)reasons.push('مركز التكلفة أو توزيع المشاريع غير صالح');
    if(canonicalCompany(d.cost_company||batch.company)!==company)reasons.push('شركة تحميل التكلفة مختلفة');
    let expected=[];try{expected=autoAdvanceAllocations(loans,d.employee_id,batch.data.month,Math.max(0,gross+addition-cents(d.absence_deduction)-cents(d.deductions)),d.unscheduled_advance_deduction);}catch(error){reasons.push(error.message);}
    const compare=a=>JSON.stringify(a.map(x=>[String(x.advance_id),cents(x.amount)]).sort((x,y)=>x[0].localeCompare(y[0])));
    if(compare(expected)!==compare(Array.isArray(d.advance_allocations)?d.advance_allocations:[])||cents(d.advance_deduction)!==expected.reduce((n,x)=>n+cents(x.amount),0))reasons.push('أقساط السلف تحتاج مزامنة');
    const attendance=payrollAttendanceForSalary(attendanceRecords,d.employee_id,batch.data.month,Number(d.salary||0));
    if(attendance.suspension_pending_days||suspensionChanged(d,attendance))reasons.push('قرار الإيقاف يحتاج تحديد المعاملة أو مزامنة');
    if(Number(d.absence_days||0)<attendance.absence_days||cents(d.absence_deduction)!==cents(salaryAbsenceDeduction(Number(d.salary||0),Number(d.absence_days||0),batch.data.month)))reasons.push('الغياب يحتاج مراجعة');
    if(reasons.length){blocked.push({code:d.employee_number,name:d.employee_name,reasons});continue;}
    eligible.push(row.id);
   }
   return response({ok:true,reviewed:0,matched:eligible.length,blocked});
  }
  if(action==='sync_deductions'){
   if(!prepAllowed||!permission(u,'payroll','edit')||!['draft','manager_review'].includes(batch.status))
    return err('مزامنة الخصومات متاحة للمسيرات المفتوحة فقط بصلاحية إعداد المسير',403);
   if(Number(body.batch_revision)!==batch.revision)throw Error('تغير المسير أثناء المزامنة؛ حدّث الصفحة');
   const calculateScheduled=await scheduledDeductionContext(db);
   const loans=await paidLoanContext();
   const employeeRecords=(await db.prepare("SELECT id,data FROM records WHERE module='employees'").all()).results;
   const employeeProjectById=new Map(employeeRecords.map(row=>[String(row.id),String(JSON.parse(row.data||'{}').project_id||'')]));
   const employeeMasterById=new Map(employeeRecords.map(row=>[String(row.id),JSON.parse(row.data||'{}')]));
   const updates=[];
   for(const row of monthly){
    if(projectsBasketStamped(row)||payrollReviewClosed(row,batch)||payrollReturnHold(attendanceRecords,row.data.employee_id,batch.data.month))continue;
    if(await managerSalaryEditLocked(u,row))return err('المسير يشمل راتبًا أرسله المدير؛ المزامنة من صلاحية الإدارة المخولة',403);
    const d=row.data;
    const employeeProject=employeeProjectById.get(String(d.employee_id));
    const employeeProjectId=String(d.project_id||employeeProject||'');
    const costProjectId=String(d.cost_project_id||employeeProjectId);
    const wage=rounded(Number(d.basic||0)+Number(d.housing||0)+Number(d.transport||0));
    const attendance=payrollAttendanceForSalary(attendanceRecords,d.employee_id,batch.data.month,wage);
    const oldReturnDays=Number.isFinite(Number(d.return_absence_days))?Number(d.return_absence_days):d.return_to_work_at?Number(d.absence_days||0):0;
    const manualAbsence=manualDaysAfterSuspension(d,attendance,oldReturnDays);
    const absence_days=Math.min(payrollMonthDays(batch.data.month),manualAbsence+attendance.absence_days);
    const absence_deduction=salaryAbsenceDeduction(wage,absence_days,batch.data.month);
    const overtime=rounded(wage*0.65/30/8*1.5*Number(d.overtime_hours||0));
    const master=employeeMasterById.get(String(d.employee_id));
    const defaults=master?payrollPaymentDefaults(master,wage):null;
    let bank=suspensionBank(defaults?defaults.bank_amount:Math.max(0,Number(d.bank_amount||0)),rounded(wage+overtime+Number(d.bonus||0)+Number(d.extra_allowance||0)-absence_deduction-Number(d.deductions||0)),attendance);
    const scheduled=autoAdvanceAllocations(loans,d.employee_id,batch.data.month,Math.max(0,cents(wage)+cents(overtime)+cents(d.bonus)+cents(d.extra_allowance)-cents(absence_deduction)-cents(d.deductions)),d.unscheduled_advance_deduction);
    const advance_deduction=rounded(scheduled.reduce((n,x)=>n+Number(x.amount),0));
    const bonus=Number(d.bonus||0),allowance=Number(d.extra_allowance||0),other=Number(d.deductions||0);
    const beforeScheduled=rounded(wage+overtime+bonus+allowance-absence_deduction-advance_deduction-other);
    bank=bankAfterAdvance(bank,beforeScheduled,absence_deduction+advance_deduction);
    if(beforeScheduled<0)throw Error('خصومات الموظف '+(d.employee_name||d.employee_number||'')+' تتجاوز المستحق؛ راجع البيانات قبل المزامنة');
    const current=JSON.stringify((Array.isArray(d.advance_allocations)?d.advance_allocations:[]).map(x=>({advance_id:x.advance_id,amount:Number(x.amount)})));
    const upcoming=JSON.stringify(scheduled);
    
    const approved=calculateScheduled(d.employee_id,batch.data.month,beforeScheduled,bank);
    const net=rounded(beforeScheduled-approved.scheduled_deduction);
    bank=bankAfterAdvance(bank,net,approved.scheduled_deduction);
    const expectedCash=rounded(Math.max(0,net-bank));
    const expectedMethod=bank===0&&net>0?'cash':bank<net?'mixed':'bank';
    const splitChanged=cents(bank)!==cents(d.bank_amount)||cents(expectedCash)!==cents(d.cash_amount)||expectedMethod!==d.method;
    const employee_name=String(master?.name||master?.employee_name||d.employee_name||'');
    const employee_number=String(master?.code||master?.employee_number||d.employee_number||'');
    const identityChanged=employee_name!==String(d.employee_name||'')||employee_number!==String(d.employee_number||'');
    const linkedReturn=d.return_record_id&&attendanceRecords.find(record=>
      record.module==='returns'&&record.id===d.return_record_id&&!record.data._deleted&&record.data.employee_id===d.employee_id);
    const returnDate=linkedReturn?.data?.actual_return||attendance.return_to_work_at||d.return_to_work_at||null;
    const parts=attendance.return_parts;
    const unpaidDays=parts.reduce((sum,part)=>sum+part.unpaid_leave_days,0);
    const lateDays=parts.reduce((sum,part)=>sum+part.late_days,0);
    const attendanceChanged=suspensionChanged(d,attendance)||(d.return_to_work_at||null)!==returnDate
      ||oldReturnDays!==attendance.absence_days||Number(d.absence_days||0)!==absence_days
      ||Number(d.return_payable_days??(payrollMonthDays(batch.data.month)-absence_days))!==payrollMonthDays(batch.data.month)-absence_days
      ||Number(d.return_unpaid_leave_days||0)!==unpaidDays||Number(d.return_late_days||0)!==lateDays
      ||!samePayrollParts(d.return_parts||[],parts);
    const samePayroll=cents(d.net)===cents(net)&&String(d.project_id||'')===employeeProjectId
      &&String(d.cost_project_id||'')===costProjectId&&cents(d.overtime)===cents(overtime)
      &&cents(d.advance_deduction)===cents(advance_deduction)&&cents(d.absence_deduction)===cents(absence_deduction);
    if(!splitChanged&&!identityChanged&&!attendanceChanged&&samePayroll&&scheduledMatches(approved,d)&&current===upcoming)continue;
    const updated={...d,...approved,...suspensionFields(attendance),employee_name,employee_number,cost_project_id:costProjectId,project_id:employeeProjectId,advance_deduction,advance_allocations:scheduled,absence_days,absence_deduction,return_absence_days:attendance.absence_days,
      return_payable_days:payrollMonthDays(batch.data.month)-absence_days,return_parts:parts,return_to_work_at:returnDate,
      return_unpaid_leave_days:unpaidDays,return_late_days:lateDays,
      overtime,net,bank_amount:bank,cash_amount:rounded(Math.max(0,net-bank)),method:bank===0&&net>0?'cash':bank<net?'mixed':'bank',split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,
      reviewed_by:null,reviewed_at:null,review_reason:[d.review_reason,'مزامنة آلية للخصومات المعتمدة والإضافي والسلف والغياب؛ يلزم إعادة مراجعة توزيع الراتب'].filter(Boolean).join('؛ '),
      payroll_deductions_synced_at:now};
    updates.push({id:row.id,revision:row.revision,data:JSON.stringify(updated)});
   }
   if(!updates.length)return response({ok:true,updated:0});
   // Validate the entire snapshot under the database adapter's transaction lock.
   // A stale batch or row must not produce partial changes or a misleading audit.
   const result=await db.prepare(`WITH payload AS (
    SELECT * FROM jsonb_to_recordset(?::text::jsonb) AS x(id text,revision bigint,data text)
   ), eligible AS (
    SELECT p.id FROM payload p JOIN records r ON r.id::text=p.id
    WHERE r.module='payroll' AND r.revision=p.revision AND r.data::jsonb->>'batch_id'=?
   ), guard AS (
    SELECT 1 FROM records b WHERE b.id=? AND b.module='payroll_batches' AND b.revision=?
    AND b.status IN ('draft','manager_review')
    AND (SELECT count(*) FROM eligible)=(SELECT count(*) FROM payload)
   ), saved AS (
    UPDATE records r SET data=p.data,revision=r.revision+1,updated_at=?,mutation=?
    FROM payload p WHERE r.id::text=p.id AND r.module='payroll' AND r.revision=p.revision
    AND EXISTS(SELECT 1 FROM guard) RETURNING r.id
   ), logged AS (
    INSERT INTO audit(id,actor,record_id,action,at,details)
    SELECT ?,?,?, 'payroll_deductions_sync',?,jsonb_build_object('month',?::text,'updated',count(*))::text
    FROM saved HAVING count(*)>0
   ) SELECT count(*) AS changed FROM saved`).bind(JSON.stringify(updates),batch.id,batch.id,batch.revision,now,mutation,
    crypto.randomUUID(),u.email,batch.id,now,batch.data.month).first();
   if(Number(result?.changed)!==updates.length)throw Error('تغير المسير أثناء المزامنة؛ حدّث الصفحة ثم أعد المحاولة');
   return response({ok:true,updated:updates.length});
  }
  if(action==='add_employee'){
   if(!prepAllowed||!permission(u,'payroll','edit')||batch.status!=='draft')return err('الإضافة متاحة لمسير قيد التجهيز وبصلاحية إعداد المسير فقط',403);
   const currentMonth=monthKsa();
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(batch.data.month))||batch.data.month>currentMonth)throw Error('لا يمكن إضافة موظف إلى مسير شهر لاحق');
   if(batch.data.month<currentMonth){
    const newer=await db.prepare("SELECT id FROM records WHERE module='payroll_batches' AND company=? AND data::jsonb->>'month'>? AND COALESCE(data::jsonb->>'_deleted','false') NOT IN ('true','1') LIMIT 1").bind(batch.company,batch.data.month).first();
    if(newer)throw Error('تم توليد مسير أحدث لهذه الشركة؛ لا يمكن إضافة موظف إلى المسير السابق');
   }
   if(batch.revision!==Number(body.batch_revision))throw Error('تغيّر المسير؛ أعد تحميل الصفحة');
   const employeeId=String(body.employee_id||'');
   const employee=await db.prepare("SELECT * FROM records WHERE module='employees' AND id=?").bind(employeeId).first();
   if(!employee)throw Error('الموظف غير موجود في سجل الموظفين');
   const original=parse(employee),d=original.data;
   if(canonicalCompany(d.working_company||original.company)!==batch.company)throw Error('الموظف يتبع شركة عمل مختلفة عن شركة المسير؛ عدّل الشركة التي يعمل بها في سجل الموظفين أولًا');
   const status=String(employeeStatusAt(original,batch.data.month)||'').trim();
   if(payrollReturnHold(attendanceRecords,employeeId,batch.data.month))throw Error(payrollHoldReason(payrollReturnHold(attendanceRecords,employeeId,batch.data.month)));
   if(!eligibleForPayroll(original,paidEmployeeIds,attendanceRecords,batch.data.month))throw Error('لا يمكن إدراج موظف غير نشط في المسير دون مراجعة حالته بسجل الموظفين');
   if(monthly.some(r=>r.data.employee_id===employeeId))throw Error('الموظف مدرج بالفعل في هذا المسير، يمكنك إعادته إذا كان مستبعدًا');
   // The same employment record may have an excluded old-company payroll
   // after a company transfer. Do not reuse its globally unique legacy code.
   // Still reject simultaneous active payroll in any company for this month.
   const periodRows=(await db.prepare("SELECT company,data FROM records WHERE module='payroll' AND data::jsonb->>'employee_id'=? AND data::jsonb->>'month'=?").bind(employeeId,batch.data.month).all()).results;
   if(periodRows.some(r=>r.company===batch.company&&!JSON.parse(r.data).excluded))throw Error('الموظف مسجل في مسير آخر أو تم صرف راتبه لهذا الشهر');
   const activeElsewhere=periodRows.map(r=>({company:r.company,data:JSON.parse(r.data)})).find(r=>r.company!==batch.company&&!r.data.excluded);
   if(activeElsewhere)throw Error('للموظف قيد رواتب غير مستبعد في شركة '+activeElsewhere.company+' للشهر نفسه؛ استبعده من المسير السابق أو راجع شؤون الموظفين قبل إضافته هنا.');
   const basic=amount(d.basic??d.basic_salary??0,'الراتب الأساسي');
   const housing=amount(d.housing??d.housing_allowance??0,'بدل السكن');
   const transport=amount(d.transport??d.transport_allowance??0,'بدل النقل');
   const salary=rounded(basic+housing+transport);
   const declared=rounded(d.salary??d.total_monthly_salary??salary);
   const mismatch=Math.abs(cents(declared)-cents(salary))>1;
   const advanceContext=await paidLoanContext();
   const calculateScheduled=await scheduledDeductionContext(db);
   const attendance=payrollAttendanceForSalary(attendanceRecords,employeeId,batch.data.month,salary);
   const advanceAllocations=autoAdvanceAllocations(advanceContext,employeeId,batch.data.month,Math.max(0,cents(salary)-cents(attendance.absence_deduction)));
   const beforeScheduled=rounded(salary-attendance.absence_deduction-advanceAllocations.reduce((sum,a)=>sum+Number(a.amount),0));
   const payment=payrollPaymentDefaults(d,salary);
 const limitedBank=bankAfterAdvance(suspensionBank(payment.bank_amount,beforeScheduled,attendance),beforeScheduled,attendance.absence_deduction+advanceAllocations.reduce((sum,a)=>sum+Number(a.amount),0));payment.bank_amount=limitedBank;payment.cash_amount=rounded(Math.max(0,beforeScheduled-limitedBank));payment.method=limitedBank===0&&beforeScheduled>0?'cash':limitedBank<beforeScheduled?'mixed':'bank';
   const approved=calculateScheduled(employeeId,batch.data.month,beforeScheduled,payment.bank_amount);
   const scheduledNet=rounded(beforeScheduled-approved.scheduled_deduction);
   payment.bank_amount=bankAfterAdvance(payment.bank_amount,scheduledNet,approved.scheduled_deduction);payment.method=payment.bank_amount===0&&scheduledNet>0?'cash':payment.bank_amount<scheduledNet?'mixed':'bank';
   const rowId=crypto.randomUUID();
   const data={batch_id:batch.id,employee_id:employeeId,source_company:original.company,working_company:batch.company,month:batch.data.month,employee_name:d.name||d.employee_name||'',employee_number:d.code||d.employee_number||original.code||'',employment_status:status,project_id:d.project_id||'',project_name:d.project_name||'',project_number:d.project_number||'',payroll_assignment_manager_email:d.delegated_manager_email||'',cost_project_name:d.project_name||'',cost_company:batch.company,cost_project_id:d.project_id||'',...(d.cost_allocations?.length?{cost_allocations:d.cost_allocations,employee_allocation_inherited:true}:{}),manager_reviewed:false,manager_notes:'',
    basic,housing,transport,salary,bonus:0,extra_allowance:0,overtime_hours:0,overtime:0,absence_days:attendance.absence_days,absence_deduction:attendance.absence_deduction,...suspensionFields(attendance),return_absence_days:attendance.absence_days,return_payable_days:attendance.payable_days,return_to_work_at:attendance.return_to_work_at,return_parts:attendance.return_parts,advance_deduction:advanceAllocations.reduce((sum,a)=>sum+cents(a.amount),0)/100,advance_allocations:advanceAllocations,deductions:0,
    ...approved,net:rounded(beforeScheduled-approved.scheduled_deduction),...payment,cash_amount:rounded(Math.max(0,beforeScheduled-payment.bank_amount-approved.scheduled_deduction)),split_confirmed:false,excluded:false,
    exception_note:'',needs_review:mismatch,review_reason:mismatch?'اختلاف إجمالي الراتب عن مكوناته':'',
    notes:'',added_to_batch_at:now,added_to_batch_by:u.email};
   const newBatch={...batch.data,employee_count:Number(batch.data.employee_count)+1};
   const result=await db.batch([
    db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll_batches' AND status='draft' AND revision=?").bind(JSON.stringify(newBatch),now,mutation,batch.id,batch.revision),
    db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) SELECT ?, 'payroll', ?, ?, ?, 'draft',1,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND status='draft' AND revision=? AND mutation=?)").bind(rowId,batch.company,employeeId+':'+batch.data.month+':'+batch.id,JSON.stringify(data),u.email,now,now,mutation,batch.id,batch.revision+1,mutation),
    db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll' AND mutation=?)").bind(crypto.randomUUID(),u.email,rowId,'payroll_employee_add',now,JSON.stringify({batch_id:batch.id,month:batch.data.month,employee_id:employeeId}),rowId,mutation)
   ]);
   if(!result[0].meta.changes||!result[1].meta.changes)throw Error('تعارض في تحديث المسير؛ أعد التحميل');
   return response({ok:true,row_id:rowId,needs_review:mismatch});
  }
  if(action==='exclude'||action==='restore'){
   if(!prepAllowed||!permission(u,'payroll','edit')||batch.status!=='draft')return err('استبعاد الموظف أو إعادته متاحان في مرحلة تجهيز المسير فقط',403);
   const employee=monthly.find(r=>r.id===String(body.row_id||''));
   if(!employee)throw Error('هذا الموظف غير مرتبط بالمسير');
   if(await managerSalaryEditLocked(u,employee))return err('تم إرسال راتب الموظف لإدارة المشاريع؛ لا يمكن تعديله أو مراجعته',403);
   if(employee.revision!==body.revision)throw Error('تغير سجل الموظف، حدّث الصفحة');
   const excluding=action==='exclude';
   if(!excluding&&payrollReturnHold(attendanceRecords,employee.data.employee_id,batch.data.month))throw Error(payrollHoldReason(payrollReturnHold(attendanceRecords,employee.data.employee_id,batch.data.month)));
   if(!excluding){const paid=await db.prepare("SELECT id FROM records WHERE module='payroll' AND data::jsonb->>'employee_id'=? AND data::jsonb->>'month'=? AND id<>? AND COALESCE(data::jsonb->>'excluded','false')<>'true' LIMIT 1").bind(employee.data.employee_id,batch.data.month,employee.id).first();if(paid)throw Error('الموظف مسجل في مسير آخر أو تم صرف راتبه لهذا الشهر');}
   if(!excluding){const master=await db.prepare("SELECT data FROM records WHERE module='employees' AND id=?").bind(employee.data.employee_id).first();const d=master?JSON.parse(master.data):null;if(!eligibleForPayroll({id:employee.data.employee_id,data:d},paidEmployeeIds,attendanceRecords,batch.data.month))throw Error('لا يمكن إعادة موظف غير نشط إلى المسير');}
   const reason=String(body.reason||'').trim().slice(0,1000);
   if(excluding&&!reason)throw Error('يجب كتابة سبب استبعاد الموظف من مسير الشهر');
   if(excluding&&employee.data.excluded)return err('الموظف مستبعد بالفعل');
   if(!excluding&&!employee.data.excluded)return err('الموظف مدرج بالفعل');
   const updated={...employee.data,excluded:excluding,
     excluded_at:excluding?now:null,excluded_by:excluding?u.email:null,
     exclusion_reason:excluding?reason:null,split_confirmed:excluding?false:employee.data.split_confirmed,
     ...(excluding?{cash_amount:0,bank_amount:0}:{})};
   const results=await db.batch([
    db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND module='payroll' AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.status='draft')")
      .bind(JSON.stringify(updated),now,mutation,employee.id,employee.revision,batch.id),
    db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll' AND mutation=?)")
      .bind(crypto.randomUUID(),u.email,employee.id,excluding?'payroll_employee_exclude':'payroll_employee_restore',now,JSON.stringify({batch_id:batch.id,month:batch.data.month,reason}),employee.id,mutation)
   ]);
   if(!results[0].meta.changes)throw Error('تعذر تعديل المسير، حدّث الصفحة');
   return response({ok:true,excluded:excluding});
  }
  if(action==='update'){
   const managerEditing=managerInputs;
   const prepEditing=!managerEditing&&prepAllowed&&['draft','manager_review','projects_review'].includes(batch.status);
   if(managerEditing?!managerPayrollMonthlyEditKeys(u,permission).length:!permission(u,'payroll','edit')||!prepEditing)return err('التعديل متاح حسب صلاحيات المدخلات الشهرية أو إعداد المسير',403);
   const employee=monthly.find(r=>r.id===body.row_id);if(!employee)throw Error('الموظف غير مرتبط بالمسير');
   if(await managerSalaryEditLocked(u,employee))return err('تم إرسال راتب الموظف لإدارة المشاريع؛ لا يمكن تعديله أو مراجعته',403);
   if(employee.revision!==body.revision)throw Error('تم تعديل بيانات الموظف من مستخدم آخر؛ أعد التحميل');
   if(employee.data.excluded)throw Error('أعد الموظف إلى المسير أولًا قبل تعديل بياناته');
   if(managerEditing){
    const directory=(await db.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(parse);
    if(employee.data.month!==batch.data.month||!managerPayrollScope(u,directory).includes(employee))return err('الموظف خارج تخصيصك',403);
    if(!['pending','reviewed'].includes(managerPayrollHandoffState(employee,batch,u.email)))return err('الراتب مرسل أو مغلق للمدخلات الشهرية',409);
   }
   const old=employee.data;
   const monthlyPatch=managerEditing?managerPayrollMonthlyInputPatch(u,permission,body.data,batch.data.month):null;
   const input=managerEditing?{...old,...monthlyPatch}:body.data||{};
   if(costRestricted&&!managerEditing){
    if(!limitedUpdate)return err('تعديل الرواتب مقيد بالصلاحيات',403);
    if(u.projects&&u.projects!=='*'){let scope;try{scope=JSON.parse(u.projects)}catch{return err('نطاق المشاريع غير صالح',403)};const master=await db.prepare("SELECT data FROM records WHERE id=? AND module='employees'").bind(old.employee_id).first();if(!Array.isArray(scope)||!master||!scope.includes(String(JSON.parse(master.data).project_id||'')))return err('الموظف خارج نطاق المشاريع',403);}
    for(const k of ['basic','housing','transport'])if(cents(input[k])!==cents(old[k]))return err('تغيير مكونات الراتب الأساسي يتطلب صلاحية التكاليف',403);
    for(const [k,permissionKey] of Object.entries(monthlyFields))if(Number(input[k]||0)!==Number(old[k]||0)&&perms[permissionKey]!==true)return err('لا تملك صلاحية تعديل هذا البند الشهري',403);
   }
   // Payroll cost allocation is independent of the employee's legal employer
   // (records.company) and of the project used to route manager approvals.
   const cost_company=canonicalCompany(old.working_company||batch.company);
   if(cost_company!==canonicalCompany(batch.company))throw Error('شركة العمل لا تطابق شركة المسير؛ راجع سجل الموظف');
   if(input.cost_company&&canonicalCompany(input.cost_company)!==cost_company)throw Error('تحمل تكلفة الراتب كاملة على شركة العمل فقط');
   if(!companies.includes(cost_company)||!allowed(u,cost_company))return err('شركة تحميل الراتب خارج نطاق الصلاحيات أو غير مسجلة',403);
   if(managerEditing&&cost_company!==canonicalCompany(old.cost_company||batch.company))return err('تغيير شركة تحميل الراتب من صلاحية إعداد المسير فقط',403);
   const linkedEmployee=await db.prepare("SELECT company,data FROM records WHERE id=? AND module='employees'").bind(old.employee_id).first();
   const employeeMaster=linkedEmployee?JSON.parse(linkedEmployee.data||'{}'):null;
   if(!employeeMaster||canonicalCompany(employeeMaster.working_company||linkedEmployee.company)!==cost_company)throw Error('راجع شركة العمل الحالية في سجل الموظف قبل مراجعة المسير');
   const assignedProjectId=String(old.project_id||employeeMaster.project_id||'').trim();
   const cost_project_id=String(input.cost_project_id||old.cost_project_id||assignedProjectId).trim();
   if(cost_project_id!==String(old.cost_project_id||assignedProjectId)&&(!prepAllowed||managerEditing||costRestricted))return err('تغيير مركز التكلفة من صلاحيات إعداد المسير فقط',403);
   if(!cost_project_id)throw Error('حدد مركز تكلفة المشروع الذي سيتحمل الراتب');
   const costProject=await db.prepare("SELECT company,data FROM records WHERE id=? AND module='projects'").bind(cost_project_id).first();
   if(!costProject)throw Error('مركز تكلفة المشروع غير موجود في سجل المشاريع');
   const costProjectData=JSON.parse(costProject.data||'{}');
   if(costProjectData._deleted||costProjectData._archived||canonicalCompany(costProject.company)!==cost_company&&!(Array.isArray(costProjectData._shared_companies)&&costProjectData._shared_companies.some(c=>canonicalCompany(c)===cost_company)))throw Error('المشروع لا يتبع شركة العمل؛ اختر مشروعاً صحيحاً في سجل الموظف');
   if(managerEditing&&cost_project_id!==String(old.cost_project_id||old.project_id||''))return err('تغيير مركز تكلفة المشروع من صلاحية إعداد المسير؛ يمكن لمدير المشروع مراجعة تكليف موظفيه فقط',403);
   const cost_allocations=await validatedProjectAllocation(db,input.cost_allocations??old.cost_allocations,cost_project_id,cost_company,null,payrollAllocationEmployee(old,employeeMaster));
   const priorParts=old.cost_allocations?.length?old.cost_allocations:[{project_id:old.cost_project_id||assignedProjectId,percent:100}];
   const allocationEdited=!managerEditing&&JSON.stringify(cost_allocations)!==JSON.stringify(priorParts);
   if(allocationEdited&&(!prepAllowed||managerEditing||!permission(u,'cost_changes','edit')))return err('تغيير نسب التكلفة يتطلب صلاحية إعداد المسير وتعديل التكاليف',403);
   const basic=amount(input.basic,'الراتب الأساسي');
   const housing=amount(input.housing,'بدل السكن');
   const transport=amount(input.transport,'بدل النقل');
   const salary=rounded(basic+housing+transport);
   if(managerEditing&&(!Number.isFinite(Number(old.salary))||cents(old.salary)!==cents(salary)))throw Error('إجمالي الأجر لا يطابق مكوناته؛ يلزم مراجعة مخول إعداد المسير');
   const bonus=amount(input.bonus??0,'المكافآت');
   const extra_allowance=amount(input.extra_allowance??0,'بدلات إضافية');
   const overtime_hours=Number(input.overtime_hours||0);
   const automatic=payrollAttendanceForSalary(attendanceRecords,old.employee_id,batch.data.month,salary);
   const priorAutomatic=Number(old.return_absence_days||0);
   const absence_days=automatic.resignation_id||old.resignation_id||automatic.suspension_days||Number(old.suspension_days||0)?Math.min(payrollMonthDays(batch.data.month),manualDaysAfterSuspension(old,automatic,priorAutomatic,input.absence_days)+automatic.absence_days):Number(input.absence_days||0);
   if(!Number.isFinite(overtime_hours)||overtime_hours<0||overtime_hours>300||!Number.isFinite(absence_days)||absence_days<0||absence_days>payrollMonthDays(batch.data.month))throw Error('ساعات إضافية أو أيام غياب غير صالحة');
   const overtime=rounded(overtime_hours*(salary*0.65/30/8*1.5));
   const absence_deduction=salaryAbsenceDeduction(salary,absence_days,batch.data.month);
   const deductions=amount(input.deductions??0,'خصومات أخرى');
   const advanceContext=await paidLoanContext();
   let bank_amount=amount(suspensionBank(payrollPaymentDefaults(employeeMaster,salary).bank_amount,rounded(salary+bonus+extra_allowance+overtime-absence_deduction-deductions),automatic),'التحويل البنكي من سجل الموظف');
   const scheduledCap=Math.max(0,cents(salary+bonus+extra_allowance+overtime-absence_deduction-deductions));
   const unscheduled_advance_deduction=amount(input.unscheduled_advance_deduction??old.unscheduled_advance_deduction??0,'خصم السلف غير المجدولة');
   const advance_allocations=autoAdvanceAllocations(advanceContext,old.employee_id,batch.data.month,scheduledCap,unscheduled_advance_deduction);
   const advance_deduction=rounded(advance_allocations.reduce((total,a)=>total+Number(a.amount),0));
   const beforeScheduled=rounded(salary+bonus+extra_allowance+overtime-absence_deduction-advance_deduction-deductions);
   bank_amount=bankAfterAdvance(bank_amount,beforeScheduled,absence_deduction+advance_deduction);
   if(beforeScheduled<0)throw Error('الصافي سالب');
   
   const calculateScheduled=await scheduledDeductionContext(db);
   const approved=calculateScheduled(old.employee_id,batch.data.month,beforeScheduled,bank_amount);
   
   const net=rounded(beforeScheduled-approved.scheduled_deduction);
   bank_amount=bankAfterAdvance(bank_amount,net,approved.scheduled_deduction);
   // A permitted monthly edit may change the system-derived split. First
   // reproduce the previous split from the current master and saved inputs;
   // if the approved bank configuration changed independently, keep the
   // financial-preparation gate. No manager can submit bank_amount itself.
   if(costRestricted&&cents(bank_amount)!==cents(old.bank_amount)){
    const priorGross=rounded(salary+Number(old.bonus||0)+Number(old.extra_allowance||0)+Number(old.overtime||0)-Number(old.absence_deduction||0)-Number(old.deductions||0));
    const priorNetBeforeScheduled=rounded(priorGross-Number(old.advance_deduction||0));
    let priorBank=suspensionBank(payrollPaymentDefaults(employeeMaster,salary).bank_amount,priorGross,old);
    priorBank=bankAfterAdvance(priorBank,priorNetBeforeScheduled,Number(old.absence_deduction||0)+Number(old.advance_deduction||0));
    priorBank=bankAfterAdvance(priorBank,rounded(priorNetBeforeScheduled-Number(old.scheduled_deduction||0)),old.scheduled_deduction);
    // An older draft may contain the exact legacy uncapped absence split. Allow its repair only when that split still matches the current master and saved paid inputs.
    let legacyBank=suspensionBank(payrollPaymentDefaults(employeeMaster,salary).bank_amount,priorGross,old);
    legacyBank=bankAfterAdvance(legacyBank,priorNetBeforeScheduled,old.advance_deduction);
    const priorNet=rounded(priorNetBeforeScheduled-Number(old.scheduled_deduction||0));
    legacyBank=bankAfterAdvance(legacyBank,priorNet,old.scheduled_deduction);
    const legacyAbsenceConflict=Number(old.absence_deduction||0)>0&&cents(old.net)===cents(priorNet)&&cents(old.bank_amount)>cents(priorNet)&&cents(old.bank_amount)===cents(legacyBank)&&cents(old.cash_amount)===0;
    if(!managerEditing||cents(priorBank)!==cents(old.bank_amount)&&!legacyAbsenceConflict)return err('تغير التحويل البنكي؛ راجع المخول بتعديل التكاليف',403);
   }
   const cash_amount=rounded(Math.max(0,net-bank_amount));
   if(cents(cash_amount)+cents(bank_amount)!==cents(net))throw Error('صافي الراتب بعد الغياب والخصومات أقل من التحويل البنكي المعتمد؛ راجع سجل الموظف والخصومات قبل الحفظ');
   const exception_note=String(input.exception_note||'').trim().slice(0,1000);
   if(payrollReturnHold(attendanceRecords,old.employee_id,batch.data.month))throw Error(payrollHoldReason(payrollReturnHold(attendanceRecords,old.employee_id,batch.data.month)));
   const activeEmployee=eligibleForPayroll({id:old.employee_id,data:employeeMaster},paidEmployeeIds,attendanceRecords,batch.data.month);
   if(!activeEmployee)throw Error('لا يمكن مراجعة راتب موظف غير نشط؛ يجب استبعاده');
   const requiresException=['salary','basic','housing','transport'].some(k=>!Number.isFinite(Number(employeeMaster[k]))||cents(employeeMaster[k])!==cents(({salary,basic,housing,transport})[k]));
   if(managerEditing&&requiresException)throw Error('الأجر الأساسي لا يطابق سجل الموظف؛ يلزم تصحيحه من مخول إعداد المسير قبل حفظ المدخلات الشهرية');
   if(requiresException&&!exception_note)throw Error('اختلاف الأجر عن سجل الموظف يتطلب مبرراً');
   const data={...old,employee_allocation_inherited:old.employee_allocation_inherited&&!allocationEdited,cost_company,cost_project_id,cost_allocations,cost_project_override:cost_project_id!==assignedProjectId,basic,housing,transport,...(!managerEditing&&cost_project_id!==String(old.cost_project_id||old.project_id||'')?{cost_project_name:costProjectData.name||''}:{}),...(!old.project_id&&!managerEditing?{project_id:assignedProjectId,project_name:employeeMaster.project_name||'',project_number:employeeMaster.project_number||''}:{}),salary,bonus,extra_allowance,overtime_hours,absence_days,...(automatic.resignation_id||old.resignation_id||automatic.suspension_days||Number(old.suspension_days||0)?{...suspensionFields(automatic),return_absence_days:automatic.absence_days,return_parts:automatic.return_parts,return_payable_days:payrollMonthDays(batch.data.month)-absence_days}:{}),overtime,absence_deduction,advance_deduction,unscheduled_advance_deduction,advance_allocations,deductions,...approved,net,cash_amount,bank_amount,split_confirmed:true,monthly_inputs_pending:false,needs_review:requiresException,exception_note,notes:String(input.notes||'').slice(0,2000),method:cash_amount&&bank_amount?'mixed':cash_amount?'cash':'bank',reviewed_by:u.email,reviewed_at:now,manager_reviewed:managerEditing?true:false,manager_notes:managerEditing?String(input.manager_notes||'').trim().slice(0,2000):old.manager_notes||'',manager_reviewed_by:managerEditing?u.email:null,manager_reviewed_at:managerEditing?now:null};
   if(old.payout_rounding)data.payout_rounding=null;
   if(managerEditing){
    for(const key of ['cost_company','cost_project_id','cost_allocations','cost_project_override','employee_allocation_inherited','notes','manager_notes','exception_note']){if(Object.prototype.hasOwnProperty.call(old,key))data[key]=old[key];else delete data[key];}
    Object.assign(data,{split_confirmed:false,reviewed_by:null,reviewed_at:null,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,monthly_inputs_pending:false,monthly_inputs_updated_at:now,monthly_inputs_updated_by:u.email,needs_review:true,review_reason:managerMonthlyReviewReason(old)});
   }
   const res=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND module='payroll' AND EXISTS(SELECT 1 FROM records b WHERE b.id=? AND b.status=?)")
    .bind(JSON.stringify(data),now,mutation,employee.id,employee.revision,batch.id,batch.status),
    db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll' AND mutation=?)").bind(crypto.randomUUID(),u.email,employee.id,managerEditing?'manager_monthly_update':'payroll_employee_edit',now,JSON.stringify({batch_id:batch.id,month:batch.data.month,...(managerEditing?{fields:Object.keys(monthlyPatch)}:{cost_company,cost_project_id,previous_cost_company:old.cost_company||batch.company,previous_cost_project_id:old.cost_project_id||old.project_id||''})}),employee.id,mutation)]);
   if(!res[0].meta.changes||managerEditing&&Number(res[1]?.meta?.changes)!==1)throw Error('المسير تغير؛ أعد التحميل');
   return response({ok:true});
  }
  // Enforce employment status at every approval/payment boundary, including
  // batches created before the employee became inactive.
  const financeAllocations=[];
  if(['submit','managers_approve','projects_approve','finance_pay','admin_approve','finance_approve'].includes(action)&&monthly.some(r=>!r.data.excluded&&payrollReturnHold(attendanceRecords,r.data.employee_id,batch.data.month)))throw Error('توجد رواتب محجوبة مؤقتًا بسبب إيقاف الراتب أو انتظار المباشرة'+'؛ أرسل الرواتب غير المحجوبة من السلة الموحدة.');
  // A loan that becomes payable after the monthly payroll was reviewed cannot
  // silently disappear from payroll. Require a fresh sync and renewed approvals.
  if(['submit','projects_approve','finance_approve','finance_pay'].includes(action)){
   const context=await paidLoanContext();
   const calculateScheduled=await scheduledDeductionContext(db);
   for(const row of monthly.filter(r=>!r.data.excluded)){
    const d=row.data;
    assertScheduledDeduction(calculateScheduled,d,batch.data.month);
    const gross=Number(d.salary??Number(d.basic||0)+Number(d.housing||0)+Number(d.transport||0));
    const cap=Math.max(0,cents(gross)+cents(d.bonus)+cents(d.extra_allowance)+cents(d.overtime)-cents(d.absence_deduction)-cents(d.deductions));
    const expected=autoAdvanceAllocations(context,d.employee_id,batch.data.month,cap,d.unscheduled_advance_deduction);
    const current=Array.isArray(d.advance_allocations)?d.advance_allocations:[];
    const comparable=a=>a.map(x=>({advance_id:String(x.advance_id),amount:cents(x.amount)}));
    if(JSON.stringify(comparable(expected))!==JSON.stringify(comparable(current))||
     cents(d.advance_deduction)!==expected.reduce((total,x)=>total+cents(x.amount),0))
     throw Error('أقساط السلف تغيرت لدى الموظف '+(d.employee_name||d.employee_number||'')+'؛ يجب إعادة المسير إلى التجهيز ومزامنة الخصومات ومراجعتها قبل الاعتماد أو الصرف');
   }
  }
  if(['submit','managers_approve','projects_approve','finance_pay','admin_approve','finance_approve'].includes(action)){
   const included=monthly.filter(r=>!r.data.excluded);
    for(const row of included)checkSuspensionForApproval(row.data,attendanceRecords,batch.data.month);
    if(included.length){
    const employeeIds=included.map(r=>String(r.data.employee_id||''));
    const employeeRows=(await db.prepare("SELECT id,company,data FROM records WHERE module='employees'").all()).results.map(parse);
    const masters=new Map(employeeRows.map(r=>[r.id,r.data]));
    const approvalProjects=new Map((await db.prepare("SELECT id,company,data FROM records WHERE module='projects'").all()).results.map(p=>[p.id,p]));
    for(const e of included){
     const master=masters.get(e.data.employee_id);
     if(!master)throw Error('سجل الموظف غير موجود');
     const chargedProjectId=payrollAllocationPrimary(e.data,master),chargedCompany=canonicalCompany(batch.company);
     await validatedProjectAllocation(db,e.data.cost_allocations,chargedProjectId,chargedCompany,approvalProjects,payrollAllocationEmployee(e.data,master));
    }
    const activeIds=new Set(employeeRows.filter(r=>eligibleForPayroll(r,paidEmployeeIds,attendanceRecords,batch.data.month)).map(r=>r.id));
    const invalid=employeeIds.find(id=>!activeIds.has(id));
    if(invalid)throw Error('يوجد موظف غير نشط في المسير؛ يجب استبعاده أو تعديل حالته إلى نشط في سجل الموظفين قبل الاعتماد أو الصرف');
   }
  }
  if(action==='submit'||action==='projects_approve'){
   if(action==='submit'&&(!prepAllowed||batch.status!=='draft'))return err('الإرسال من صلاحيات إعداد المسير فقط',403);
   if(action==='projects_approve'&&(!isProjectsDirector(u)||!permission(u,'payroll','approve')||!['draft','manager_review','projects_review'].includes(batch.status)))return err('اعتماد إدارة المشاريع ليس ضمن صلاحياتك أو المرحلة الحالية',403);
   if(action==='projects_approve')return err('راجع الموظفين واعتمدهم في السلة الموحدة ثم أرسلهم للمالية',409);
   if(monthly.length!==Number(batch.data.employee_count))throw Error('قائمة الموظفين غير مكتملة');
   if(monthly.every(r=>r.data.excluded))throw Error('لا يمكن إرسال مسير استُبعد منه جميع الموظفين');
   const approvalProjects=new Map((await db.prepare("SELECT id,company,data FROM records WHERE module='projects'").all()).results.map(p=>[p.id,p]));
   for(const e of monthly.filter(r=>!r.data.excluded)){
    if(!e.data.split_confirmed||!Number.isFinite(Number(e.data.net))||cents(e.data.cash_amount)+cents(e.data.bank_amount)!==cents(e.data.net))throw Error('يجب مراجعة وتوزيع صافي راتب جميع الموظفين قبل الإرسال');
    if(e.data.needs_review&&!e.data.exception_note)throw Error('راجع استثناءات الموظفين غير النشطين أو اختلاف بيانات الرواتب');
    const chargedCompany=canonicalCompany(e.data.working_company||batch.company);
    if(chargedCompany!==canonicalCompany(batch.company)||canonicalCompany(e.data.cost_company||batch.company)!==chargedCompany)throw Error('راجع تحميل الراتب على شركة العمل قبل إرسال المسير');
    const chargedProjectId=String(e.data.cost_project_id||'');
    if(!companies.includes(chargedCompany)||!chargedProjectId)throw Error('يجب تحديد شركة تحميل الراتب ومركز تكلفة المشروع لكل موظف قبل إرسال المسير');
    const chargedProject=approvalProjects.get(chargedProjectId);
    if(!chargedProject)throw Error('مركز تكلفة مشروع أحد الموظفين غير موجود');
    const chargedData=JSON.parse(chargedProject.data||'{}');
    if(chargedData._deleted||chargedData._archived||(canonicalCompany(chargedProject.company)!==chargedCompany&&!(Array.isArray(chargedData._shared_companies)&&chargedData._shared_companies.some(c=>canonicalCompany(c)===chargedCompany))))throw Error('مركز تكلفة مشروع أحد الموظفين لا يتبع شركة عمله');

     // Director approval validates payroll and cost allocation without a manager approval.
   }
  }else if(['finance_approve','finance_pay'].includes(action)){
   if(!isFinance(u)||!permission(u,'payroll','pay')||!permission(u,'payroll_batches','pay')||!['finance_review','finance_approved','finance'].includes(batch.status))return err('الصرف متاح للمالية أو المدير العام بعد اعتماد إدارة المشاريع',403);
   if(Number(body.batch_revision)!==batch.revision)throw Error('تغير المسير؛ حدّث الصفحة');
   const snapshot=monthly.map(r=>[r.id,r.revision]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
   const approved=batch.status==='finance_approved'&&Boolean(batch.data.finance_approved_at)&&Number(batch.data.finance_approved_revision)===batch.revision&&JSON.stringify(batch.data.finance_approved_rows)===JSON.stringify(snapshot);
   if(action==='finance_approve'){if(approved||body.confirm_approval!==true)throw Error('سبق الاعتماد أو لم يتم تأكيده');}
   else{
    if(monthly.some(r=>!r.data.excluded&&r.data.finance_execution_split))throw Error('وثق التوزيع التنفيذي من كشف التحويل أو الكاش المستقل');
    if(!approved)throw Error('يجب اعتماد الصرف لهذه النسخة من المسير أولاً');
    // Payment requires current approval and actual payment evidence, not notice delivery.
    if(!String(body.reference||'').trim()||String(body.reference).length>200)throw Error('مرجع الصرف مطلوب');
    if(body.confirm_payment!==true)throw Error('يجب تأكيد الصرف الفعلي قبل إصدار السندات');
   }
   if(monthly.length!==Number(batch.data.employee_count)||monthly.every(r=>r.data.excluded))throw Error('قائمة المسير غير مكتملة');
   const advanceContext=await paidLoanContext();
   const pendingLoanSums=new Map();
   for(const row of monthly.filter(r=>!r.data.excluded)){
    const d=row.data;
    if(!Array.isArray(d.advance_allocations)){
     if(cents(d.advance_deduction)>0)throw Error('خصم السلف للموظف '+(d.employee_name||'')+' غير مربوط بسلفة محددة. افتح الموظف في المسير وأعد حفظ الخصم للربط الصحيح.');
     continue;
    }
    if(d.advance_allocations.reduce((n,a)=>n+cents(a.amount),0)!==cents(d.advance_deduction))throw Error('مبالغ أقساط السلف غير متطابقة مع إجمالي خصم الموظف');
    for(const a of d.advance_allocations){
     const loan=advanceContext.loans.find(l=>l.id===a.advance_id&&(l.data.payroll_deduction_employee_id||l.data.employee_id)===d.employee_id);
     if(!loan)throw Error('السلفة المرتبطة بخصم الرواتب غير موجودة أو لم تُصرف');
     const due=cents(a.amount),already=pendingLoanSums.get(loan.id)||0;
     if(due<=0||due+already>loanBalanceCents(loan,advanceContext))throw Error('خصم السلف تجاوز الرصيد الفعلي أو تم تسجيل سداد آخر أثناء اعتماد المسير');
     pendingLoanSums.set(loan.id,already+due);
     financeAllocations.push({loan,amount:due/100,row});
    }
   }
   for(const row of monthly.filter(r=>!r.data.excluded)){
    if(!row.data.split_confirmed||cents(row.data.cash_amount)+cents(row.data.bank_amount)!==cents(row.data.net))throw Error('لا يمكن صرف مسير غير معتمد أو غير متطابق');
    if(batch.data.month>='2026-12'&&!wholeRiyalPayout(row.data,true))throw Error('أعد المسير للمراجعة لجبر الكسور قبل الاعتماد أو الصرف');
    if(row.data.needs_review&&!row.data.exception_note)throw Error('استثناء دون مبرر');
   }
  }else if(action==='return'){
   if(!String(body.note||'').trim())throw Error('سبب الإعادة مطلوب');
   if(!((isProjectsDirector(u)&&['manager_review','projects_review','admin_review'].includes(batch.status))||(isFinance(u)&&['finance_review','finance_approved','finance'].includes(batch.status))))return err('لا تملك صلاحية إعادة هذا المسير',403);
  }else throw Error('عملية غير معروفة');
  const next={submit:'projects_review',projects_approve:'finance_review',finance_approve:'finance_approved',finance_pay:'paid',return:'draft'}[action];
  const newData={...batch.data,
   ...(action==='projects_approve'?{projects_approved_at:now,projects_approved_by:u.email,workflow_version:3}:{}),
   ...(action==='finance_approve'?{finance_approved_at:now,finance_approved_by:u.email,finance_approved_revision:batch.revision+1,finance_approved_rows:monthly.map(r=>[r.id,r.revision]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))}:{}),
   ...(action==='finance_pay'?{paid_at:now,paid_by:u.email,payment_reference:String(body.reference).trim()}:{}),
   ...(action==='return'?{finance_approved_at:null,finance_approved_by:null,finance_approved_revision:null,finance_approved_rows:null,returned_at:now,return_note:String(body.note).trim().slice(0,1000)}:{})};
  const ledgerStatements=[];
  if(action==='finance_pay'){
   for(const allocation of financeAllocations){
    const reference='PAYROLL-'+batch.id+'-'+allocation.row.id+'-'+allocation.loan.id;
    const repayment={advance_id:allocation.loan.id,employee_id:allocation.loan.data.employee_id,payroll_employee_id:allocation.row.data.employee_id,payroll_company:allocation.row.company,advance_original_company:allocation.loan.company,amount:allocation.amount,date:now.slice(0,10),code:reference,payroll_month:batch.data.month,payroll_reference:String(body.reference).trim(),method:'payroll',notes:'استقطاع قسط سلفة من مسير الرواتب',_payroll_batch_id:batch.id,_payroll_row_id:allocation.row.id};
    ledgerStatements.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) SELECT ?,'repayments',?,?,?,'draft',1,?,?,?,? WHERE EXISTS (SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND status='paid' AND mutation=?) AND NOT EXISTS(SELECT 1 FROM records WHERE module='repayments' AND code=?)")
     .bind(crypto.randomUUID(),advanceRepaymentCompany(allocation.loan,allocation.row.data.employee_id,batch.data.month),reference,JSON.stringify(repayment),u.email,now,now,mutation,batch.id,mutation,reference));
   }
  }
  const guards=['finance_approve','finance_pay'].includes(action)?monthly:[];
  const res=await db.batch([db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND status=?"+guards.map(()=>" AND EXISTS(SELECT 1 FROM records WHERE id=? AND revision=?)").join(""))
   .bind(next,JSON.stringify(newData),now,mutation,batch.id,batch.revision,batch.status,...guards.flatMap(r=>[r.id,r.revision])),
   ...ledgerStatements,
   db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND module='payroll_batches' AND mutation=? AND status=?)").bind(crypto.randomUUID(),u.email,batch.id,'payroll_batch_'+action,now,JSON.stringify({from:batch.status,to:next,note:body.note||'',reference:action==='finance_pay'?String(body.reference):undefined,advance_installments:ledgerStatements.length}),batch.id,mutation,next)]);
  if(!res[0].meta.changes||action==='finance_pay'&&ledgerStatements.some((_,i)=>!res[i+1]?.meta?.changes))throw Error('تعارض في صرف المسير أو تسجيل أقساط السلف؛ حدث الصفحة وراجع السجل المالي');
  return response({ok:true,status:next});
  };
  return input.action==='manager_update_employee'?await db.transaction(()=>execute()):await execute();
 }catch(error){return err(error.message||'تعذر تنفيذ العملية',String(error.message||'').includes('UNIQUE')?409:400);}
}

function initialPayrollRow(e,id,co,month,attendanceRecords,advanceContext,calculateScheduled){
 const d=e.data;
 const basic=rounded(d.basic??d.basic_salary??0);
 const housing=rounded(d.housing??d.housing_allowance??0);
 const transport=rounded(d.transport??d.transport_allowance??0);
 const salary=rounded(d.salary??d.total_monthly_salary??basic+housing+transport);
 const status=employeeStatusAt(e,month);
 const salaryMismatch=Math.abs(cents(salary)-cents(basic+housing+transport))>1;
 const attendance=payrollAttendanceForSalary(attendanceRecords,e.id,month,salary);
 const advanceAllocations=autoAdvanceAllocations(advanceContext,e.id,month,Math.max(0,cents(salary)-cents(attendance.absence_deduction)));
 const beforeScheduled=rounded(salary-attendance.absence_deduction-advanceAllocations.reduce((sum,a)=>sum+Number(a.amount),0));
 const payment=payrollPaymentDefaults(d,salary);
 const limitedBank=bankAfterAdvance(suspensionBank(payment.bank_amount,beforeScheduled,attendance),beforeScheduled,attendance.absence_deduction+advanceAllocations.reduce((sum,a)=>sum+Number(a.amount),0));payment.bank_amount=limitedBank;payment.cash_amount=rounded(Math.max(0,beforeScheduled-limitedBank));payment.method=limitedBank===0&&beforeScheduled>0?'cash':limitedBank<beforeScheduled?'mixed':'bank';
 const approved=calculateScheduled(e.id,month,beforeScheduled,payment.bank_amount);
 const scheduledNet=rounded(beforeScheduled-approved.scheduled_deduction);
 payment.bank_amount=bankAfterAdvance(payment.bank_amount,scheduledNet,approved.scheduled_deduction);payment.method=payment.bank_amount===0&&scheduledNet>0?'cash':payment.bank_amount<scheduledNet?'mixed':'bank';
 const row={batch_id:id,employee_id:e.id,source_company:e.company,working_company:co,month,employee_name:d.name||d.employee_name||'',employee_number:d.code||d.employee_number||e.code||'',employment_status:status,project_id:d.project_id||'',project_name:d.project_name||'',project_number:d.project_number||'',payroll_assignment_manager_email:d.delegated_manager_email||'',cost_project_name:d.project_name||'',cost_company:co,cost_project_id:d.project_id||'',...(d.cost_allocations?.length?{cost_allocations:d.cost_allocations,employee_allocation_inherited:true}:{}),manager_reviewed:false,manager_notes:'',
   basic,housing,transport,salary,bonus:0,extra_allowance:0,overtime_hours:0,overtime:0,
   absence_days:attendance.absence_days,absence_deduction:attendance.absence_deduction,...suspensionFields(attendance),return_absence_days:attendance.absence_days,return_payable_days:attendance.payable_days,return_to_work_at:attendance.return_to_work_at,return_parts:attendance.return_parts,advance_deduction:advanceAllocations.reduce((sum,a)=>sum+cents(a.amount),0)/100,advance_allocations:advanceAllocations,deductions:0,
   ...approved,net:rounded(beforeScheduled-approved.scheduled_deduction),...payment,cash_amount:rounded(Math.max(0,beforeScheduled-payment.bank_amount-approved.scheduled_deduction)),split_confirmed:false,
   exception_note:'',needs_review:salaryMismatch,review_reason:salaryMismatch?'اختلاف إجمالي الراتب عن مكوناته':'',notes:''};
 return row;
}

// Final resignation approval and payroll changes share the caller's database transaction.
// No payroll is paid here, and no already-paid record or repayment is rewritten.
export async function syncResignationPayroll(request,details,now,actor,mutation){
 const employeeId=String(details.employee_id||''),date=new Date(Date.parse(now)+10800000).toISOString().slice(0,10),month=date.slice(0,7);
 const raw=await db.prepare("SELECT * FROM records WHERE id=? AND module='employees'").bind(employeeId).first();
 if(!raw)throw Error('سجل الموظف المرتبط بالاستقالة غير موجود');
 const master=parse(raw),original=master.data;
 if(canonicalCompany(master.company)!==canonicalCompany(request.company)||original._deleted||original._archived||original.resignation_final||['terminated','منتهي الخدمة'].includes(original.employment_status||original.employee_status)||original.hire_date&&date<original.hire_date)throw Error('راجع حالة الموظف وشركته؛ لا يمكن تكرار اعتماد الاستقالة');
 const company=canonicalCompany(original.working_company||master.company);
 if(!companies.includes(company))throw Error('راجع شركة العمل الفعلية للموظف');
 const final={id:request.id,date,at:now,by:actor,previous_status:original.employment_status||original.employee_status||master.status};
 const employee={...master,status:'inactive',data:{...original,employment_status:'inactive',employee_status:'inactive',resignation_final:final}};
 const records=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND json_extract(data,'$.employee_id')=?) OR (module='employees' AND id=?)").bind(employeeId,employeeId).all()).results.map(parse).map(r=>r.id===employeeId?employee:r);
 const history=(await db.prepare("SELECT * FROM records WHERE module='payroll' AND data::jsonb->>'employee_id'=? AND data::jsonb->>'month'>=?").bind(employeeId,month).all()).results.map(parse).filter(r=>!r.data._deleted&&!r.data._archived);
 const batches=(await db.prepare("SELECT * FROM records WHERE module='payroll_batches' AND data::jsonb->>'month'>=?").bind(month).all()).results.map(parse);
 const batchById=new Map(batches.filter(b=>!b.data._deleted&&!b.data._archived).map(b=>[b.id,b]));
 const paid=r=>r.status==='paid'||Boolean(r.data.paid_at)||batchById.get(r.data.batch_id)?.status==='paid'||Boolean(batchById.get(r.data.batch_id)?.data.paid_at);
 const open=r=>individualPayrollOpen(batchById.get(r.data.batch_id))&&['draft','manager_review','projects_review'].includes(r.status);
 if(history.some(r=>!paid(r)&&hasFinanceChannelEvidence(r)))throw Error('يوجد راتب موثق جزئيًا؛ راجع المالية لإتمام تسوية الصرف قبل اعتماد الاستقالة');
 const current=history.filter(r=>r.data.month===month&&(!r.data.excluded||paid(r)));
 if(current.length>1)throw Error('توجد قيود رواتب متكررة لنفس الموظف والشهر؛ راجعها قبل اعتماد الاستقالة');
 const future=history.filter(r=>r.data.month>month&&!r.data.excluded&&!paid(r));
 if(future.some(r=>!open(r)))throw Error('يوجد مسير لاحق مغلق وغير مصروف؛ أعده للمراجعة قبل اعتماد الاستقالة');
 const currentRow=current[0],commands=[];
 const checkComputed=d=>{if(!['net','bank_amount','cash_amount','absence_deduction','advance_deduction','scheduled_deduction'].every(k=>Number.isFinite(Number(d[k]))&&Number(d[k])>=0)||cents(d.net)!==cents(d.bank_amount)+cents(d.cash_amount))throw Error('لم يتوازن حساب مستحق الاستقالة؛ راجع المبالغ والخصومات قبل الاعتماد');};
 const audit=(id,action,data)=>db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),actor,id,action,now,JSON.stringify({resignation_id:request.id,employee_id:employeeId,month,...data}));
 const update=(row,next,action)=>{commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=? AND module='payroll' AND status=?").bind(JSON.stringify(next),now,mutation,row.id,row.revision,row.status),audit(row.id,action,{previous_net:row.data.net,net:next.net,previous_revision:row.revision,cutoff:date}));};
 const reset=d=>({...d,...restoreExactPayout(d),employment_status:'inactive',payout_rounding:null,split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null,monthly_inputs_pending:false,manager_payroll_review_at:null,manager_payroll_review_by:null,manager_payroll_review_revision:null,projects_preview_reviewed_at:null,projects_preview_reviewed_by:null,projects_preview_reviewed_revision:null,projects_preview_batch_revision:null,projects_preview_employee_revision:null,projects_basket_approved_at:null,projects_basket_approved_by:null,projects_basket_revision:null,individual_finance_sent_at:null,individual_finance_sent_by:null,individual_finance_revision:null,individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,finance_notice_confirmed_at:null,finance_notice_confirmed_by:null,finance_notice_approval_at:null,finance_notice_confirmed_revision:null,finance_earned_due_authorization:null,
  ...(d.manager_projects_sent_at||d.manager_projects_returned_at?{manager_projects_sent_at:null,manager_projects_sent_by:null,manager_projects_sent_revision:null,manager_projects_returned_at:now,manager_projects_returned_by:actor,manager_projects_return_note:'استقالة معتمدة؛ راجع الراتب حتى تاريخ الاعتماد'}:{}),needs_review:true,review_reason:'استحقاق الراتب حتى اعتماد الاستقالة'});
 let payrollId=currentRow?.id||null,state='pending_review';
 if(currentRow&&paid(currentRow)){
  state='previously_paid'; // preserve historical payout; no duplicate salary or automatic clawback
 }else{
  if(currentRow&&(!open(currentRow)||canonicalCompany(currentRow.company)!==company))throw Error('راتب شهر الاستقالة في مسير مغلق أو شركة مختلفة؛ أعده للمراجعة قبل الاعتماد');
  if(!currentRow&&history.some(r=>r.data.month===month&&r.data.excluded&&canonicalCompany(r.company)===company))throw Error('راتب شهر الاستقالة مستبعد؛ راجع سبب الاستبعاد وأعده للمسير قبل الاعتماد');
  const wage=Number(original.salary??original.total_monthly_salary??(Number(original.basic||0)+Number(original.housing||0)+Number(original.transport||0)));
  if(!Number.isFinite(wage)||wage<=0||wage>10000000||original.manager_profile_pending_finance)throw Error('استكمل بيانات راتب الموظف قبل اعتماد الاستقالة');
  const loans=await paidLoanContext(),calculate=await scheduledDeductionContext(db);
  if(currentRow){
   const d=currentRow.data,salary=Number(d.salary??(Number(d.basic||0)+Number(d.housing||0)+Number(d.transport||0)));
   if(!Number.isFinite(salary)||salary<=0||salary>10000000)throw Error('راجع الأجر الشهري المحفوظ في المسير');
   const a=payrollAttendanceForSalary(records,employeeId,month,salary);
   const previous=Number(d.return_absence_days??(d.return_to_work_at?d.absence_days:0))||0;
   const days=Math.min(payrollMonthDays(month),manualDaysAfterSuspension(d,a,previous)+a.absence_days);
   const deduction=salaryAbsenceDeduction(salary,days,month);
   const before=rounded(salary+Number(d.bonus||0)+Number(d.extra_allowance||0)+Number(d.overtime||0)-deduction-Number(d.deductions||0));
   if(!Number.isFinite(before)||before<0||loans.payments.some(p=>p.data._payroll_row_id===currentRow.id))throw Error('راجع الخصومات أو السدادات السابقة؛ لا يمكن إنشاء مستحق راتب سالب أو مكرر');
   const advances=autoAdvanceAllocations(loans,employeeId,month,cents(before),d.unscheduled_advance_deduction);
   const advance=rounded(advances.reduce((n,x)=>n+Number(x.amount),0)),beforeScheduled=rounded(before-advance);
   let bank=suspensionBank(payrollPaymentDefaults(original,salary).bank_amount,before,a);
   bank=bankAfterAdvance(bank,beforeScheduled,deduction+advance);
   const approved=calculate(employeeId,month,beforeScheduled,bank),net=rounded(beforeScheduled-approved.scheduled_deduction);
   bank=bankAfterAdvance(bank,net,approved.scheduled_deduction);
   const next={...reset(d),...approved,...suspensionFields(a),absence_days:days,absence_deduction:deduction,return_absence_days:a.absence_days,return_payable_days:payrollMonthDays(month)-days,return_parts:a.return_parts,advance_deduction:advance,advance_allocations:advances,net,bank_amount:bank,cash_amount:rounded(net-bank),method:bank===0&&net>0?'cash':bank<net?'mixed':'bank',resignation_payroll_synced_at:now};
   checkComputed(next);update(currentRow,next,'resignation_payroll_sync');
  }else{
   const candidates=batches.filter(b=>!b.data._deleted&&!b.data._archived&&canonicalCompany(b.company)===company&&b.data.month===month&&individualPayrollOpen(b));
   if(candidates.length>1)throw Error('توجد مسيرات مفتوحة متكررة للشركة؛ راجعها أولًا');
   const batch=candidates[0],batchId=batch?.id||crypto.randomUUID();
   if(batch)commands.push(db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='payroll_batches' AND revision=? AND status=?").bind(JSON.stringify({...batch.data,employee_count:Number(batch.data.employee_count||0)+1}),now,mutation,batch.id,batch.revision,batch.status));
   else{
    const batchData={month,employee_count:1,generated_at:now,generated_by:actor,source:'resignation',version:1};
    const existing=batches.some(b=>canonicalCompany(b.company)===company&&b.data.month===month);
    commands.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,?,?,?,?,'draft',1,?,?,?,?)").bind(batchId,'payroll_batches',company,existing?'RES-'+request.id:company+':'+month,JSON.stringify(batchData),actor,now,now,mutation));
   }
   payrollId=crypto.randomUUID();
   const row={...initialPayrollRow(employee,batchId,company,month,records,loans,calculate),needs_review:true,review_reason:'استحقاق الراتب حتى اعتماد الاستقالة',resignation_payroll_synced_at:now};
   checkComputed(row);
   commands.push(db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,?,?,?,?,'draft',1,?,?,?,?)").bind(payrollId,'payroll',company,employeeId+':'+month+':'+batchId,JSON.stringify(row),actor,now,now,mutation),audit(payrollId,'resignation_payroll_enrolled',{batch_id:batchId,cutoff:date,net:row.net}));
  }
 }
 for(const row of future)update(row,{...reset(row.data),net:row.data.net,bank_amount:row.data.bank_amount,cash_amount:row.data.cash_amount,payout_rounding:row.data.payout_rounding??null,excluded:true,exclusion_reason:'استقالة معتمدة قبل شهر المسير',excluded_at:now,excluded_by:actor,resignation_id:request.id,resignation_last_day:date},'resignation_future_payroll_excluded');
 commands.push(db.prepare("UPDATE records SET status='inactive',data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=?").bind(JSON.stringify(employee.data),now,mutation,employeeId,master.revision),audit(employeeId,'resignation_employment_sync',{previous_status:final.previous_status,status:'inactive',cutoff:date}));
 const results=await db.batch(commands);
 if(results.length!==commands.length||results.some(r=>Number(r.meta?.changes)!==1))throw Error('تعارض في مزامنة الاستقالة مع سجل الموظف والرواتب؛ لم تحفظ التغييرات');
 return {resignation_approved_at:now,resignation_approved_by:actor,resignation_effective_date:date,resignation_payroll_month:month,resignation_payroll_id:payrollId,resignation_payroll_sync_state:state,resignation_future_excluded:future.length,resignation_future_paid_preserved:history.filter(r=>r.data.month>month&&paid(r)).length};
}

// Called inside the leave approval transaction. Locked/paid batches and explicit exclusions stay authoritative.
export async function missingPaidLeavePayrollRows(leave,attendanceRecords,now,actor,mutation){
 const master=await db.prepare("SELECT * FROM records WHERE module='employees' AND id=?").bind(leave.data.employee_id).first();
 if(!master)return [];
 const employee=parse(master);
 if(employee.data._deleted||employee.data._archived||manualSalaryHold(employee)||!employeeOnLeave(employee))return [];
 const company=canonicalCompany(employee.data.working_company||employee.company);
 const batches=(await db.prepare(`SELECT b.id,b.data FROM records b WHERE b.module='payroll_batches' AND b.company=?
  AND b.status IN ('draft','manager_review') AND COALESCE(b.data::jsonb->>'_deleted','false') NOT IN ('true','1')
  AND b.data::jsonb->>'month' BETWEEN ? AND ?
  AND NOT EXISTS (SELECT 1 FROM records p WHERE p.module='payroll' AND p.data::jsonb->>'employee_id'=?
   AND (p.data::jsonb->>'batch_id'=b.id OR (p.data::jsonb->>'month'=b.data::jsonb->>'month'
    AND COALESCE(p.data::jsonb->>'excluded','false') NOT IN ('true','1'))))`)
  .bind(company,leave.data.start.slice(0,7),leave.data.end.slice(0,7),employee.id).all()).results.map(parse);
 if(!batches.length)return [];
 const loans=await paidLoanContext(),deductions=await scheduledDeductionContext(db),commands=[];
 for(const batch of batches){
  const month=batch.data.month,lineId=crypto.randomUUID();
  if(payrollReturnHold(attendanceRecords,employee.id,month))continue;
  const row=initialPayrollRow(employee,batch.id,company,month,attendanceRecords,loans,deductions);
  commands.push(db.prepare(`WITH added AS (
   INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation)
   SELECT ?,'payroll',?,?,?,'draft',1,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND mutation=? AND status='approved')
   RETURNING id
  ), counted AS (
   UPDATE records SET data=(data::jsonb||jsonb_build_object('employee_count',coalesce((data::jsonb->>'employee_count')::int,0)+1))::text,
    revision=revision+1,updated_at=?,mutation=? WHERE id=? AND EXISTS(SELECT 1 FROM added)
  ) INSERT INTO audit SELECT ?,?,id,'payroll_enrolled_on_paid_leave',?,? FROM added`)
   .bind(lineId,company,employee.id+':'+month+':'+batch.id,JSON.stringify(row),actor,now,now,mutation,leave.id,mutation,
    now,mutation,batch.id,crypto.randomUUID(),actor,now,JSON.stringify({leave_id:leave.id,batch_id:batch.id,month})));
 }
 return commands;
}

export async function syncSuspensionPayroll(employeeId,now,actor,mutation){
 return await db.transaction(async()=>{
 const master=await db.prepare("SELECT * FROM records WHERE id=? AND module='employees'").bind(employeeId).first();
 if(!master)return 0;
 const records=(await db.prepare("SELECT * FROM records WHERE (module IN ('leave','returns','work_suspensions') AND json_extract(data,'$.employee_id')=?) OR (module='employees' AND id=?)").bind(employeeId,employeeId).all()).results.map(parse);
 const original=parse(master),effective=effectiveSuspensionEmployee(original,records,new Date(Date.parse(now)+10800000).toISOString().slice(0,10));
 const employee=effective.data;
 if(effective.status!==original.status||JSON.stringify(employee)!==JSON.stringify(original.data)){
  const changes=await db.batch([db.prepare("UPDATE records SET status=?,data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?").bind(effective.status,JSON.stringify(employee),now,mutation,employeeId,original.revision),db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),actor,employeeId,'suspension_employment_sync',now,JSON.stringify({previous_status:original.status,status:effective.status,suspension_id:employee.suspension_status_id||null}))]);
  if(!changes[0]?.meta?.changes)throw Error('تغير سجل الموظف؛ أعد المزامنة');
 }
 const rows=(await db.prepare(`SELECT p.* FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id' AND b.module='payroll_batches' AND b.status IN ('draft','manager_review') WHERE p.module='payroll' AND p.data::jsonb->>'employee_id'=?`).bind(employeeId).all()).results.map(parse);
 const loans=await paidLoanContext(),calculate=await scheduledDeductionContext(db);
 let changed=0;
 for(const row of rows){
 const d=row.data;if(d.excluded||d._deleted||d._archived||d.paid_at||d.individual_finance_sent_at||d.individual_finance_approved_at||d.manager_projects_sent_at)continue;
 const period=suspensionPayrollInfo(effective,records,d.month);
 if(period.affected&&!period.eligible){
  const excluded={...d,excluded:true,suspension_auto_excluded:true,exclusion_reason:'إيقاف ساري طوال شهر المسير',excluded_at:now,excluded_by:actor,split_confirmed:false,manager_reviewed:false};
  const result=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?").bind(JSON.stringify(excluded),now,mutation,row.id,row.revision),db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),actor,row.id,'payroll_suspension_exclude',now,JSON.stringify({employee_id:employeeId,month:d.month}))]);
  if(!result[0]?.meta?.changes)throw Error('تغير المسير؛ أعد المزامنة');changed++;continue;
 }
 const wage=rounded(Number(d.salary??(Number(d.basic||0)+Number(d.housing||0)+Number(d.transport||0))));
 const a=payrollAttendanceForSalary(records,employeeId,d.month,wage);
 if(!suspensionChanged(d,a))continue;
 const previous=Number(d.return_absence_days??(d.return_to_work_at?d.absence_days:0))||0;
 const days=Math.min(payrollMonthDays(d.month),manualDaysAfterSuspension(d,a,previous)+a.absence_days);
 const deduction=salaryAbsenceDeduction(wage,days,d.month);
 const before=rounded(wage+Number(d.bonus||0)+Number(d.extra_allowance||0)+Number(d.overtime||0)-deduction-Number(d.deductions||0));
 const reset={...d,...suspensionFields(a),split_confirmed:false,manager_reviewed:false,manager_reviewed_by:null,manager_reviewed_at:null,reviewed_by:null,reviewed_at:null,review_reason:'تغير قرار الإيقاف؛ يلزم مراجعة الراتب',payroll_deductions_synced_at:now};
 let updated=reset;
 if(before>=0){
 const configured=payrollPaymentDefaults(employee,wage).bank_amount;
 let bank=suspensionBank(configured,before,a);
 const advances=autoAdvanceAllocations(loans,employeeId,d.month,Math.max(0,cents(before)),d.unscheduled_advance_deduction);
 const advance=rounded(advances.reduce((n,x)=>n+Number(x.amount),0)),beforeScheduled=rounded(before-advance);
 bank=bankAfterAdvance(bank,beforeScheduled,deduction+advance);
 const approved=calculate(employeeId,d.month,beforeScheduled,bank);
 const net=rounded(beforeScheduled-approved.scheduled_deduction);
 bank=bankAfterAdvance(bank,net,approved.scheduled_deduction);
 updated={...reset,...approved,absence_days:days,absence_deduction:deduction,return_absence_days:a.absence_days,return_payable_days:payrollMonthDays(d.month)-days,return_parts:a.return_parts,advance_deduction:advance,advance_allocations:advances,net,bank_amount:bank,cash_amount:rounded(Math.max(0,net-bank)),method:bank===0&&net>0?'cash':bank<net?'mixed':'bank'};
 }else updated={...reset,needs_review:true,review_reason:'الإيقاف والخصومات الأخرى تتجاوز المستحق؛ يلزم تسوية مالية قبل الاعتماد'};
 const result=await db.batch([db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND revision=?").bind(JSON.stringify(updated),now,mutation,row.id,row.revision),db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),actor,row.id,'payroll_suspension_sync',now,JSON.stringify({employee_id:employeeId,month:d.month,days:a.suspension_days,unpaid_days:a.suspension_unpaid_days,pending_days:a.suspension_pending_days}))]);
 if(!result[0]?.meta?.changes)throw Error('تغير المسير؛ أعد مزامنة قرار الإيقاف');
 changed++;
 }
 return changed;
 });
}

