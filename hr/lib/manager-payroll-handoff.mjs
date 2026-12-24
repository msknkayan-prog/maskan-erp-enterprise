import {isAuthorizedProjectManagerAccount,magdiProjectManagerName} from './project-manager-roster.mjs';

// Review and handoff are independent of finance approval and cannot change amounts.
const account=value=>String(value||'').trim().toLowerCase();
const permissions=member=>{
 try{const value=typeof member?.permissions==='string'?JSON.parse(member.permissions||'{}'):member?.permissions||{};return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}catch{return {};}
};
// A manager may also have a projects, HR or finance role. Current staff ownership
// must still be verified separately on the server for every individual action.
export function managerPayrollHandoffAccess(member,permission){
 if(!account(member?.email)||!isAuthorizedProjectManagerAccount(member,magdiProjectManagerName))return false;
 const p=permissions(member);
 if(p['monthly_submit:approve']===false||p['monthly_submit:view']===false)return false;
 const assignedSalary=member.role==='hr'&&p.assigned_payroll_only===true;
 return (permission(member,'salary_data','view')||assignedSalary)&&permission(member,'payroll','view')&&permission(member,'payroll_batches','view');
}
// An explicitly authorized projects approver can correct a submitted salary.
// Having a projects role alone must not reopen that manager's submitted row.
export function managerPayrollHandoffLocked(row,member,permission){
 if(projectsBasketStamped(row)||individualFinanceReserved(row)||row?.status==='paid'||row?.data?.paid_at)return true;
 if(!row?.data?.manager_projects_sent_at||!account(member?.email))return false;
 if(member.role==='admin'||member.role==='projects_director'&&permission(member,'payroll','approve')&&permission(member,'payroll_batches','approve'))return false;
 return member.role==='project_manager'||row.assigned_for_review===true||account(row.data.manager_projects_sent_by)===account(member.email);
}
// Individual financial handoff reserves the line until an explicit return.
export const individualFinanceReserved=row=>Boolean(row?.data?.individual_finance_sent_at||row?.data?.individual_finance_approved_at);
export function employeePayrollSyncAllowed(row,salaryFieldsChanged=false){
 if(!individualFinanceReserved(row))return true;
 if(salaryFieldsChanged)throw Error('الراتب محال للمالية أو معتمد للصرف في شهر '+String(row.data?.month||'')+'؛ أعده صراحةً للمراجعة المالية قبل تعديل بيانات الأجر أو توزيع الصرف.');
 return false;
}
export const individualPayrollOpen=batch=>['draft','manager_review','projects_review'].includes(batch?.status)&&!batch?.data?._deleted&&!batch?.data?._archived&&!batch?.data?.paid_at;
export const payrollReviewClosed=(row,batch)=>!individualPayrollOpen(batch)||row?.status==='paid'||Boolean(row?.data?.excluded||row?.data?._deleted||row?.data?._archived||row?.data?.paid_at)||individualFinanceReserved(row);
// An administrative approval is a revision-bound queue entry, not a finance handoff.
export const projectsBasketStamped=row=>Boolean(row?.data?.projects_basket_approved_at)&&Number(row?.data?.projects_basket_revision)===Number(row?.revision);
export const projectsManagerRequest=row=>Boolean(row?.data?.manager_projects_sent_at||row?.data?.manager_projects_returned_at);
export const projectsBasketApproved=(row,batch)=>projectsBasketStamped(row)&&!payrollReviewClosed(row,batch);
export function projectsFinanceReady(row,batch){
 const d=row?.data||{},cents=n=>Math.round(Number(n)*100);
 return !payrollReviewClosed(row,batch)&&d.split_confirmed===true&&!d.monthly_inputs_pending&&(!d.needs_review||Boolean(d.exception_note))&&['net','cash_amount','bank_amount'].every(k=>d[k]!=null&&Number.isFinite(Number(d[k]))&&Number(d[k])>=0)&&cents(d.net)===cents(d.cash_amount)+cents(d.bank_amount);
}
// A single send queue contains current administrative approvals and reviewed, eligible
// lines that still require explicit approval. A returned manager must resubmit first.
export function projectsBasketState(row,batch){
 if(!projectsFinanceReady(row,batch))return '';
 if(projectsBasketApproved(row,batch))return 'approved';
 if(row?.data?.projects_basket_approved_at)return ''; // stale approval must be reviewed again
 if(projectsManagerRequest(row)&&!row.data.manager_projects_sent_at)return '';
 return 'reviewed';
}
export function payrollReviewLabel(row,batch){
 const d=row?.data||{};
 if(d.excluded)return 'مستبعد';
 if(row?.status==='paid'||batch?.status==='paid'||d.paid_at)return 'تم الصرف';
 if(d.individual_finance_approved_at)return Number(d.individual_finance_approved_revision)===Number(row.revision)?'معتمد للصرف':'اعتماد سابق · يلزم الإعادة';
 if(d.individual_finance_sent_at)return Number(d.individual_finance_revision)===Number(row.revision)?'معتمد إداريًا · محال للمالية':'إحالة سابقة · يلزم الإعادة';
 if(['finance_review','finance_approved','finance'].includes(batch?.status))return 'معتمد ضمن المسير';
 if(projectsBasketApproved(row,batch))return 'معتمد إداريًا · في سلة الإرسال للمالية';
 if(d.manager_projects_returned_at&&!d.manager_projects_sent_at)return 'أعيد للمدير · بانتظار المراجعة';
 if(d.manager_projects_sent_at)return projectsFinanceReady(row,batch)?'أُرسل لإدارة المشاريع · جاهز للاعتماد':'أُرسل لإدارة المشاريع · يحتاج إعدادًا';
 if(d.monthly_inputs_pending)return 'بانتظار مزامنة الاستحقاقات';
 if(Number(d.bank_amount||0)>Number(d.net||0))return 'الكاش غير كافٍ — مراجعة مالية';
 return d.split_confirmed&&!d.needs_review?'تمت المراجعة':'بانتظار المراجعة';
}
export const managerPayrollOpen=batch=>['draft','manager_review'].includes(batch?.status)&&!batch?.data?._deleted&&!batch?.data?._archived&&!batch?.data?.paid_at;
export function managerPayrollHandoffState(row,batch,actor){
 const d=row?.data||{};
 if(payrollReviewClosed(row,batch)||projectsBasketStamped(row))return 'closed';
 if(d.manager_projects_sent_at)return 'sent';
 if(!managerPayrollOpen(batch)&&!(batch?.status==='projects_review'&&d.manager_projects_returned_at&&individualPayrollOpen(batch)))return 'closed';
 if(d.manager_payroll_review_at&&account(d.manager_payroll_review_by)===account(actor)&&account(actor)&&Number(d.manager_payroll_review_revision)===Number(row.revision))return 'reviewed';
 return 'pending';
}
export function managerPayrollHandoffPatch({row,batch,actor,action,now}){
 const state=managerPayrollHandoffState(row,batch,actor);
 if(!account(actor)||!['pending','reviewed'].includes(state))throw Error('الراتب مرسل أو مغلق للمراجعة');
 if(action==='manager_submit_employee'&&state!=='reviewed')throw Error('يجب مراجعة النسخة الحالية من الراتب قبل الإرسال');
 if(action==='manager_review_employee'&&state==='reviewed')throw Error('تمت مراجعة النسخة الحالية بالفعل');
 if(!['manager_review_employee','manager_submit_employee'].includes(action))throw Error('إجراء غير صالح');
 const nextRevision=Number(row.revision)+1;
 return action==='manager_review_employee'?{manager_payroll_review_at:now,manager_payroll_review_by:account(actor),manager_payroll_review_revision:nextRevision}:{manager_projects_sent_at:now,manager_projects_sent_by:account(actor),manager_projects_sent_revision:nextRevision};
}

// Administrative review acknowledges the exact row, company batch and employee
// record displayed to an authorized reviewer; preparation alone is not approval.
export function projectsPreviewReviewed(row,batch,master){
 const d=row?.data||{};
 return Boolean(d.projects_preview_reviewed_at&&d.projects_preview_reviewed_by&&
  Number(d.projects_preview_reviewed_revision)===Number(row?.revision)&&
  Number(d.projects_preview_batch_revision)===Number(batch?.revision)&&
  Number.isSafeInteger(Number(d.projects_preview_employee_revision))&&Number(d.projects_preview_employee_revision)>0&&
  (!master||Number(d.projects_preview_employee_revision)===Number(master.revision))&&projectsFinanceReady(row,batch));
}

// A newly disbursed advance is a financial event, not an administrative handoff.
// Keep the submitted line in Finance when its new exact amounts are consistent.
// A changed amount always requires a fresh human approval and notification.
export function financeAdvanceReviewRefresh(row,next,now){
 const d=row?.data||{},c=v=>Math.round(Number(v||0)*100);
 if(!d.individual_finance_sent_at||!d.individual_finance_sent_by||Number(d.individual_finance_revision)!==Number(row.revision)||
    row.status==='paid'||d.paid_at||d.excluded||d._deleted||d._archived||d.monthly_inputs_pending||d.needs_review||
    d.split_confirmed!==true||d.finance_earned_due_authorization||
    (d.individual_finance_approved_at&&Number(d.individual_finance_approved_revision)!==Number(row.revision)))return null;
 if(!['net','bank_amount','cash_amount','salary','advance_deduction','scheduled_deduction'].every(k=>next[k]!=null&&Number.isFinite(Number(next[k]))&&Number(next[k])>=0))return null;
 const net=c(next.net),bank=c(next.bank_amount),cash=c(next.cash_amount);
 const due=c(next.salary)+c(next.bonus)+c(next.extra_allowance)+c(next.overtime)-c(next.deductions)-c(next.absence_deduction)-c(next.advance_deduction)-c(next.scheduled_deduction);
 if(net<=0||net!==bank+cash||net!==due)return null;
 if(!Array.isArray(next.advance_allocations)||next.advance_allocations.reduce((sum,a)=>sum+c(a.amount),0)!==c(next.advance_deduction)||
    !Array.isArray(next.scheduled_deduction_allocations)||next.scheduled_deduction_allocations.reduce((sum,a)=>sum+c(a.amount),0)!==c(next.scheduled_deduction))return null;
 let payout={net:net/100,bank_amount:bank/100,cash_amount:cash/100,payout_rounding:null};
 if(next.month>='2026-12'){
  const whole=Math.round(net/100),wholeBank=Math.min(whole,Math.round(bank/100)),wholeCash=whole-wholeBank;
  if(whole<=0)return null;
  if(net!==whole*100||bank!==wholeBank*100||cash!==wholeCash*100)payout={net:whole,bank_amount:wholeBank,cash_amount:wholeCash,payout_rounding:{policy:'nearest_riyal',net_before:net/100,bank_before:bank/100,cash_before:cash/100,adjustment:(whole*100-net)/100}};
 }
 return {...payout,method:payout.bank_amount===0?'cash':payout.cash_amount>0?'mixed':'bank',
  individual_finance_revision:Number(row.revision)+1,split_confirmed:true,needs_review:false,review_reason:'',
  individual_finance_approved_at:null,individual_finance_approved_by:null,individual_finance_approved_revision:null,
  finance_notice_confirmed_at:null,finance_notice_confirmed_by:null,finance_notice_approval_at:null,finance_notice_confirmed_revision:null,
  finance_advance_review_refreshed_at:now,finance_advance_review_previous_net:d.net,
  finance_advance_review_reason:'تحديث قسط السلفة بعد الإحالة؛ الصافي الجديد للمراجعة والاعتماد من المالية'};
}
