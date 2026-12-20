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
 if(!row?.data?.manager_projects_sent_at||!account(member?.email))return false;
 if(member.role==='admin'||member.role==='projects_director'&&permission(member,'payroll','approve')&&permission(member,'payroll_batches','approve'))return false;
 return member.role==='project_manager'||row.assigned_for_review===true||account(row.data.manager_projects_sent_by)===account(member.email);
}
export const managerPayrollOpen=batch=>['draft','manager_review'].includes(batch?.status)&&!batch?.data?._deleted&&!batch?.data?._archived&&!batch?.data?.paid_at;
export function managerPayrollHandoffState(row,batch,actor){
 const d=row?.data||{};
 if(d.manager_projects_sent_at)return 'sent';
 if(!managerPayrollOpen(batch)||d.excluded||d._deleted||d._archived||d.paid_at||d.individual_finance_sent_at||d.individual_finance_approved_at)return 'closed';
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
