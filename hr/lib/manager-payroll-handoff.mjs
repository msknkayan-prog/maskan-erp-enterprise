// Review and handoff are independent of finance approval and cannot change amounts.
const account=value=>String(value||'').trim().toLowerCase();
export const managerPayrollOpen=batch=>['draft','manager_review'].includes(batch?.status)&&!batch?.data?._deleted&&!batch?.data?._archived&&!batch?.data?.paid_at;
export function managerPayrollHandoffState(row,batch,actor){
 const d=row?.data||{};
 if(d.manager_projects_sent_at)return 'sent';
 if(!managerPayrollOpen(batch)||d.excluded||d._deleted||d._archived||d.paid_at||d.individual_finance_sent_at)return 'closed';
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
