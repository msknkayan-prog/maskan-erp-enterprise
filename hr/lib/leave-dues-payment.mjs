// Saving a draft is distinct from approving it or documenting a payout.
export function leaveDuesSaveRoute({requested,approvedLeave,canDirector,actor,now}){
 if(!requested)return {status:'draft',approval:null};
 if(!approvedLeave)throw Error('اعتمد طلب الإجازة أولًا قبل إحالة المستحقات');
 if(!actor)throw Error('لا يمكن إحالة المستحقات دون حساب مخوّل');
 const submitted={submitted_by:actor,submitted_at:now};
 return canDirector?{status:'finance',approval:{...submitted,director_by:actor,director_at:now,director_name:'المدير العام',finance_notified_at:now}}:{status:'projects_director',approval:submitted};
}
export function leaveDuesFinanceNotice(row){
 const stage=leaveDuesFinanceStage(row);
 return stage==='finance'?'بانتظار اعتماد المالية':stage==='approved'?'بانتظار اعتماد الصرف وحفظ السند':'';
}
export function leaveDuesReceipt({row,details,leave,employee,reference,method,actor,now}){
 if(row.status!=='finance_approved'||details.paid_at||details.payment_reference||details.payment_receipt)throw Error('تم توثيق الصرف سابقًا أو لم يعتمد البيان ماليًا');
 const amount=Number(details.net);
 if(!Number.isFinite(amount)||amount<0||!String(reference||'').trim()||!['bank','cash'].includes(method))throw Error('بيانات سند الصرف غير صالحة');
 const documentNo=String(details.document_no||row.id);
 return {receipt_no:'LDR-'+documentNo.replace(/^LDU-/,''),dues_id:row.id,document_no:documentNo,leave_id:details.leave_id,company:row.company,
  employee_id:employee.id,employee_name:String(employee.data?.name||details.employee_snapshot?.name||''),employee_number:String(employee.data?.code||details.employee_snapshot?.code||''),leave_start:leave.start||'',leave_end:leave.end||'',days:Number(details.days||0),
  salary_basis:Number(details.salary_basis||0),travel_amount:Number(details.travel_amount||0),other_amount:Number(details.other_amount||0),deductions:Number(details.deductions||0),amount,method,reference,paid_at:now,paid_by:actor,director_by:details.dues_approval?.director_by||'',finance_by:details.dues_approval?.finance_by||''};
}

// Register stages are disjoint. Administrative/draft records and inconsistent
// legacy records remain available in the complete register, never in a payment queue.
export function leaveDuesFinanceStage(row){
 if(row?.module!=='leave_dues'||row.data?._deleted||row.data?._archived)return '';
 if(row.status==='paid')return row.data?.paid_at&&row.data?.payment_reference?'paid':'';
 if(row.data?.paid_at||row.data?.payment_reference||row.data?.payment_receipt||row.data?.awaiting_leave_approval)return '';
 if(['finance','approved'].includes(row.status))return 'finance';
 if(row.status==='finance_approved')return 'approved';
 return '';
}
export function splitLeaveDuesFinanceRows(rows){
 const stages={finance:[],approved:[],paid:[]};
 for(const row of rows||[]){
  const stage=leaveDuesFinanceStage(row);
  if(stage)stages[stage].push(row);
 }
 return stages;
}
