// Reuse the actual, recorded administrative decision, never the current editor's identity.
export function leaveDuesAdministrativeApproval(parent,directorEmail,legacy=null){
 if(parent?.status!=='approved'||!parent.id)return null;
 const d=typeof parent.data==='string'?JSON.parse(parent.data||'{}'):parent.data||{};
 if(d._deleted||d._archived)return null;
 const email=String(directorEmail||'').trim().toLowerCase();
 if(!email)return null;
 const isDirector=actor=>String(actor||'').trim().toLowerCase()===email;
 const tracking=d.approval_tracking||{};
 const stage=tracking.projects_director;
 // This stage is completed by the authorized director or an administrator in the server workflow.
 const approved=stage?.actor&&stage?.at&&(isDirector(stage.actor)||stage.admin_override===true)?stage:
  tracking.finance?.at&&isDirector(tracking.finance.actor)?tracking.finance:
  legacy?.at&&isDirector(legacy.actor)?legacy:null;
 if(!approved)return null;
 return {director_by:approved.actor,director_at:approved.at,director_name:'المدير العام',director_source:'approved_leave',director_leave_id:parent.id};
}
// Saving a draft is distinct from approving it or documenting a payout.
export function leaveDuesSaveRoute({requested,approvedLeave,canDirector,actor,now,inheritedApproval=null}){
 if(!requested)return {status:'draft',approval:null};
 if(!approvedLeave)throw Error('اعتمد طلب الإجازة أولًا قبل إحالة المستحقات');
 if(!actor||!canDirector)throw Error('إعداد وإحالة المستحقات من اختصاص المدير العام فقط');
 const submitted={submitted_by:actor,submitted_at:now};
 if(inheritedApproval?.director_by&&inheritedApproval?.director_at&&inheritedApproval?.director_leave_id)return {status:'finance',approval:{...submitted,...inheritedApproval,finance_notified_at:now}};
 return {status:'finance',approval:{...submitted,director_by:actor,director_at:now,director_name:'المدير العام',finance_notified_at:now}};
}
export function leaveDuesFinanceNotice(row){
 const stage=leaveDuesFinanceStage(row);
 return stage==='finance'?'بانتظار اعتماد المالية':stage==='approved'?'بانتظار اعتماد الصرف وحفظ السند':'';
}
export function leaveDuesPaymentReference(row,input){
 const provided=String(input||'').trim();
 if(provided.length>200)throw Error('مرجع الصرف يتجاوز 200 حرف');
 if(provided)return {reference:provided,reference_kind:'external'};
 if(!row?.id)throw Error('بيان المستحقات غير موجود');
 return {reference:'LDP-'+String(row.id),reference_kind:'internal'};
}
export function leaveDuesReceipt({row,details,leave,employee,reference,reference_kind='external',method,actor,now}){
 if(row.status!=='finance_approved'||details.paid_at||details.payment_reference||details.payment_receipt)throw Error('تم توثيق الصرف سابقًا أو لم يعتمد البيان ماليًا');
 const amount=Number(details.net);
 if(!Number.isFinite(amount)||amount<0||!String(reference||'').trim()||!['bank','cash'].includes(method))throw Error('بيانات سند الصرف غير صالحة');
 const documentNo=String(details.document_no||row.id);
 return {receipt_no:'LDR-'+documentNo.replace(/^LDU-/,''),dues_id:row.id,document_no:documentNo,leave_id:details.leave_id,company:row.company,
  employee_id:employee.id,employee_name:String(employee.data?.name||details.employee_snapshot?.name||''),employee_number:String(employee.data?.code||details.employee_snapshot?.code||''),leave_start:leave.start||'',leave_end:leave.end||'',days:Number(details.days||0),
  salary_basis:Number(details.salary_basis||0),ticket_count:Number(details.ticket_count??(Number(details.travel_amount)>0?1:0)),ticket_years:details.ticket_years||[],...(details.source==='balance_settlement'?{source:details.source,settlement_as_of:details.settlement_as_of,settlement_year:details.settlement_year,service_year_start:details.service_year_start}:{}),travel_amount:Number(details.travel_amount||0),other_amount:Number(details.other_amount||0),deductions:Number(details.deductions||0),amount,method,reference,reference_kind,paid_at:now,paid_by:actor,director_by:details.dues_approval?.director_by||'',finance_by:details.dues_approval?.finance_by||''};
}

// Finance return is a correction of a previously approved leave, not a new draft.
// Legacy drafts with recorded Finance rejection remain editable until migrated.
export function isFinanceReturnedLeaveDues(row){
 if(row?.module!=='leave_dues'||!['returned','draft'].includes(row.status))return false;
 const d=typeof row.data==='string'?JSON.parse(row.data||'{}'):row.data||{},a=d.dues_approval||{};
 return Boolean(String(a.finance_return_reason||'').trim()&&!a.finance_notified_at&&!d._deleted&&!d._archived&&!d.paid_at&&!d.payment_reference&&!d.payment_receipt);
}
export function isEditableLeaveDues(row){
 return Boolean(row?.module==='leave_dues'&&(row.status==='draft'||isFinanceReturnedLeaveDues(row)));
}
export function returnedLeaveDuesForParent(records,parent){
 if(!parent||parent.module!=='leave'||!['approved','historical_consumed'].includes(parent.status))return [];
 return (records||[]).filter(r=>isFinanceReturnedLeaveDues(r)&&r.company===parent.company&&r.data?.leave_id===parent.id);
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

// Requests that need preparation are distinct from actual finance-approved dues.
// Only approved annual paid/mixed leaves (or a requested ticket) without any
// linked statement, plus explicit unfinished statements, appear here.
// Never synthesize a payable amount, authorize a transfer or recreate a prior statement.
export function leaveDuesPreparationQueue(records){
 const key=(company,id)=>JSON.stringify([company,String(id||'')]);
 const statements=new Map(),settledLeaveIds=new Set();
 for(const row of records||[]){
  if(row?.module==='employees'&&Array.isArray(row.data?.leave_payment_ledger))for(const entry of row.data.leave_payment_ledger)if(entry?.leave_id&&entry.source!=='balance_settlement')settledLeaveIds.add(String(entry.leave_id));
  if(row?.module!=='leave_dues'||!row.data?.leave_id||row.data?.source==='balance_settlement')continue;
  const k=key(row.company,row.data.leave_id);
  if(!statements.has(k))statements.set(k,[]);
  statements.get(k).push(row);
 }
 const output=[];
 for(const due of records||[])if(due?.module==='leave_dues'&&due.data?.source==='balance_settlement'&&isEditableLeaveDues(due)&&!due.data._deleted&&!due.data._archived){const leave=records.find(r=>r.module==='leave'&&r.id===due.data.leave_id&&r.company===due.company&&['approved','historical_consumed'].includes(r.status));if(leave)output.push({leave,dues:due,phase:isFinanceReturnedLeaveDues(due)?'returned':'draft'});}
 for(const leave of records||[]){
  if(leave?.module!=='leave'||!['approved','historical_consumed'].includes(leave.status)||leave.data?._deleted||leave.data?._archived||leave.data?.paid_at||leave.data?.payment_reference||leave.data?.payment_receipt||settledLeaveIds.has(String(leave.id)))continue;
  const related=statements.get(key(leave.company,leave.id))||[];
  if(leave.status==='historical_consumed')continue;
  if(related.length){
   // Never requeue an already-paid, forwarded, rejected or historical duplicate.
   // A conflicting link remains available in the original register for manual review.
   if(related.length!==1)continue;
   const dues=related[0],d=dues.data||{};
   if(d._deleted||d._archived||d.paid_at||d.payment_reference||d.payment_receipt)continue;
   const returnedFromFinance=isFinanceReturnedLeaveDues(dues);
   if(!returnedFromFinance&&(leave.leave_dues_eligibility?.payroll_review_required||leave.leave_dues_eligibility?.payable_wage_days===0&&!Number(d.travel_amount||0)&&!Number(d.ticket_count||0)&&!Number(d.other_amount||0)))continue;
   if(isEditableLeaveDues(dues)||dues.status==='projects_director')output.push({leave,dues,phase:returnedFromFinance?'returned':dues.status==='draft'?'draft':'director'});
   continue;
  }
  const d=leave.data||{},total=Math.max(0,Number(d.days)||0);
  const recordedPaid=d.leave_payment==='unpaid'?0:Math.max(0,Number(d.paid_days??(total-Math.max(0,Number(d.unpaid_days)||0)))||0);
  const eligible=Number(leave.leave_dues_eligibility?.payable_wage_days??leave.leave_dues_eligibility?.paid)||0;
  const needsAnnualReview=d.leave_type==='annual'&&!leave.leave_dues_eligibility?.payroll_review_required&&(leave.leave_dues_eligibility?.payable_wage_days!=null?eligible>0:recordedPaid>0||eligible>0);
  if(needsAnnualReview||d.ticket==='yes')output.push({leave,dues:null,phase:'prepare'});
 }
 return output;
}

// A visible workflow control is not itself an authorization. Its enabled state
// mirrors the current record; the server still checks identity, revision and amounts.
export function leaveDuesFinanceActionState({row,parent,eligibilityPaid,relatedCount=1,priorPayment=false,inheritedApproval=null,canApprove=false,canPay=false,canPrint=false,financeEmail=''}={}){
 const result={review:false,pay:false,print:false,reason:''};
 if(row?.module!=='leave_dues'||row.data?._deleted||row.data?._archived)return result;
 const d=row.data||{};
 if(row.status==='paid'){
  result.print=Boolean(canPrint&&d.paid_at&&d.payment_reference);
  return result;
 }
 if(d.source==='balance_settlement'&&Number(d.days)>0){result.reason='لا تصرف الأيام غير المستخدمة؛ تسوية الأجور المأخوذة وحفظ الرصيد من المسار المستقل';return result;}
 if(!parent||!(parent.status==='approved'||d.source==='balance_settlement'&&parent.status==='historical_consumed')||parent.id!==d.leave_id||parent.company!==row.company||parent.data?._deleted||parent.data?._archived){result.reason='يجب أن يكون طلب الإجازة المرتبط معتمدًا';return result;}
 if(relatedCount!==1||priorPayment||d.paid_at||d.payment_reference||d.payment_receipt||(d.source!=='balance_settlement'&&(parent.data?.paid_at||parent.data?.payment_reference||parent.data?.payment_receipt))){result.reason='راجع وجود بيان مكرر أو صرف سابق قبل المتابعة';return result;}
 if(d.source!=='balance_settlement'&&parent?.leave_dues_eligibility?.payroll_review_required){result.reason='توجد خصومات في المسير تحتاج تحقق؛ لا يصرف أجر الإجازة قبل المراجعة';return result;}
 if(eligibilityPaid==null||!Number.isFinite(Number(eligibilityPaid))||d.days==null||Number(d.days)!==Number(eligibilityPaid)){result.reason='راجع عدد الأيام المؤهلة قبل التعميد أو الصرف';return result;}
 if(d.net==null||String(d.net).trim()===''||!Number.isFinite(Number(d.net))||Number(d.net)<0){result.reason='راجع صافي المستحقات قبل التعميد';return result;}
 const routed=['finance','approved'].includes(row.status)&&!d.awaiting_leave_approval;
 result.review=Boolean(canApprove&&routed);
 result.pay=Boolean(canPay&&row.status==='finance_approved'&&!d.awaiting_leave_approval&&d.dues_approval?.finance_at&&d.dues_approval?.finance_by===financeEmail);
 result.print=Boolean(canPrint&&result.pay);
 if(row.status==='finance_approved'&&!result.pay&&canPay)result.reason='لا يوجد تعميد مالي موثق لهذا البيان؛ راجع السجل';
 if(isFinanceReturnedLeaveDues(row))result.reason='معاد من المالية — لدى المدير العام للتصحيح وإعادة الإحالة';
 else if(['draft','projects_director'].includes(row.status))result.reason='البيان بانتظار إعداد المدير العام وإحالته للمالية';
 return result;
}

// This is a work-queue projection, not deletion of leave records or financial statements.
const liveSettlement=row=>row?.module==='leave_dues'&&row.data?.source==='balance_settlement'&&!row.data?._deleted&&!row.data?._archived;
export const isForwardedLeaveSettlement=row=>Boolean(liveSettlement(row)&&['finance','approved','finance_approved','paid'].includes(row.status));
export const annualWageReviewNeedsGm=review=>Boolean(review&&['required','returned','reconciled'].includes(review.state));
export function forwardedLeaveSettlementYears(records,employeeId){
 return new Set((records||[]).filter(r=>isForwardedLeaveSettlement(r)&&r.data.employee_id===employeeId&&r.data.settlement_year).map(r=>r.data.settlement_year));
}
export function gmLeaveSettlementHiddenIds(records){
 const hidden=new Set(),sentParents=new Set(),pendingParents=new Set();
 const key=(company,id)=>JSON.stringify([company,String(id||'')]);
 for(const row of records||[]){
  if(row?.module!=='leave_dues'||row.data?._deleted||row.data?._archived||!row.data?.leave_id)continue;
  const parentKey=key(row.company,row.data.leave_id);
  if(isForwardedLeaveSettlement(row)||row.data.annual_claim_no&&['finance','approved','finance_approved','paid'].includes(row.status)){
   hidden.add(row.id);sentParents.add(parentKey);
  }else if(['draft','returned','projects_director'].includes(row.status)){
   pendingParents.add(parentKey);
  }
 }
 for(const row of records||[]){
  if(row?.module!=='leave'||!['approved','historical_consumed'].includes(row.status))continue;
  const parentKey=key(row.company,row.id),review=row.annual_wage_reconciliation;
  // A returned/new draft remains actionable. The documentary year-close action also
  // stays in its own queue after finance reconciliation; never remove it from data.
  if(!pendingParents.has(parentKey)&&(sentParents.has(parentKey)||['finance','closed'].includes(review?.state)))hidden.add(row.id);
 }
 return hidden;
}

// A sent wage statement becomes stale when its leave wage was already included in a paid salary.
export function leaveDuesPayrollReview(row,parent){
 if(row?.module!=='leave_dues'||row?.data?.source==='balance_settlement'||!['finance','approved','finance_approved'].includes(row.status)||row.data?._deleted||row.data?._archived||row.data?.paid_at||row.data?.payment_reference||row.data?.payment_receipt)return null;
 const e=parent?.leave_dues_eligibility;
 if(!e)return null;
 if(e.payroll_review_required)return {reason:'تحتاج مراجعة خصم المسير',covered:false,paidDays:e.paid_via_salary||0,payable:e.payable_wage_days,months:e.payroll_review_months||[]};
 if(e.paid_via_salary>0&&Number(row.data.days)!==e.payable_wage_days)return {reason:'أجور مدفوعة مع الراتب — بيان يحتاج تصحيح',covered:e.payable_wage_days===0&&!Number(row.data.travel_amount||0)&&!Number(row.data.ticket_count||0)&&!Number(row.data.other_amount||0),paidDays:e.paid_via_salary,payable:e.payable_wage_days,months:e.payroll_paid_months||[]};
 return null;
}

// Only completed, unforwarded service years with an available ticket may be prepared
// from a historical consumed request. Unused leave days never become payable here.
export function availableLeaveSettlementYears(account,tickets,forwarded=new Set(),draft=null){
 const available=new Set(tickets?.available_years||[]);
 return (account?.years||[]).filter(y=>y.completed&&!y.paid&&!forwarded.has(y.date)&&(available.has(y.date)||(draft?.status==='draft'||isFinanceReturnedLeaveDues(draft))&&draft.data?.settlement_year===y.date));
}

// Only the assigned finance actor may return an unpaid statement; a paid receipt remains immutable.
export function canFinanceReturnLeaveDues(row,assignedFinance=false){
 const d=row?.data||{};
 return Boolean(assignedFinance&&row?.module==='leave_dues'&&['finance','approved','finance_approved'].includes(row.status)&&!d._deleted&&!d._archived&&!d.paid_at&&!d.payment_reference&&!d.payment_receipt);
}

// A completed financial register is read-only. Pending approval is never a receipt.
export function leaveDuesRegisterReceiptKind(row,financeEmail){
 const d=row?.data||{},stage=leaveDuesFinanceStage(row);
 if(stage==='paid')return 'paid';
 if(stage==='approved'&&financeEmail&&d.dues_approval?.finance_at&&d.dues_approval?.finance_by===financeEmail)return 'approved';
 return '';
}
export function leaveDuesRegisterIdentity(row,employee=null,parent=null){
 const d=row?.data||{},receipt=d.payment_receipt||{},snapshot=d.employee_snapshot||{},person=employee?.data||{},leave=parent?.data||{},old=leave.employee_snapshot||{};
 return {name:receipt.employee_name||person.name||snapshot.name||old.name||'—',number:receipt.employee_number||person.code||employee?.code||snapshot.code||old.code||'—',job:person.job||snapshot.job||old.job||'',leaveNo:leave.document_no||parent?.code||d.leave_document_no||snapshot.leave_document_no||'—'};
}

// Register-only work list: preserve all unapproved statements, even when an
// ineligible/ambiguous link prevents financial preparation. No new approval authority.
export function isUnapprovedLeaveDuesRegisterRecord(row){
 const d=row?.data||{};
 return row?.module==='leave_dues'&&['draft','returned','project_manager','projects_director','hr','manager_review','projects_review'].includes(row.status)&&!d._deleted&&!d._archived&&!d.paid_at&&!d.payment_reference&&!d.payment_receipt;
}
export function leaveDuesRegisterReviewQueue(records,preparations=leaveDuesPreparationQueue(records)){
 const output=preparations.filter(item=>item?.leave&&(!item.dues||isUnapprovedLeaveDuesRegisterRecord(item.dues)));
 const seen=new Set(output.filter(item=>item.dues).map(item=>item.dues.id));
 const parents=new Map((records||[]).filter(r=>r?.module==='leave'&&!r.data?._deleted&&!r.data?._archived).map(r=>[JSON.stringify([r.company,r.id]),r]));
 for(const due of records||[]){
  if(!due?.id||!isUnapprovedLeaveDuesRegisterRecord(due)||seen.has(due.id))continue;
  const leave=parents.get(JSON.stringify([due.company,due.data?.leave_id]))||null;
  const pending=leave&&['draft','returned','project_manager','projects_director','hr','finance'].includes(leave.status);
  output.push({leave,dues:due,phase:pending?'pending_leave':'verify'});
  seen.add(due.id);
 }
 return output;
}

// Join the review queue by company and leave ID, never by employee or name.
// A statement without a visible parent stays in the same register as a
// separate review row, rather than disappearing or exposing new controls.
export function unifyLeaveRegisterRows(leaves=[],reviews=[]){
 const key=(company,id)=>JSON.stringify([company,String(id)]);
 const byParent=new Map(),result=[];
 for(const row of leaves){
  if(!row?.id||row.module!=='leave')continue;
  const k=key(row.company,row.id);
  if(byParent.has(k))continue;
  const entry={key:'leave:'+k,kind:'leave',row,leave:row,reviewItems:[]};
  byParent.set(k,entry);result.push(entry);
 }
 const seen=new Set();
 for(const item of reviews){
  if(!item?.leave&&!item?.dues)continue;
  const d=item.dues,leave=item.leave;
  const reviewKey=d?.id?'due:'+key(d.company,d.id):'prepare:'+key(leave.company,leave.id);
  if(seen.has(reviewKey))continue;seen.add(reviewKey);
  const k=leave?.id?key(leave.company,leave.id):null;
  let entry=k?byParent.get(k):null;
  if(!entry){
   entry={key:'review:'+(k||reviewKey),kind:'review',row:null,leave:leave||null,reviewItems:[]};
   if(k)byParent.set(k,entry);result.push(entry);
  }
  entry.reviewItems.push(item);
 }
 return result;
}
export function leaveRegisterApprovalState(leave){
 if(!leave)return 'verify';
 if(leave.status==='historical_consumed')return 'historical';
 if(['approved','paid'].includes(leave.status))return 'approved';
 if(['rejected','cancelled'].includes(leave.status))return 'closed';
 if(leave.data?.return_review?.to===leave.status||leave.status==='returned')return 'returned';
 return 'pending';
}
export function leaveRegisterFinancialStates(leave,reviewItems=[],dues=[]){
 const labels=new Set();
 for(const item of reviewItems)labels.add(item.phase==='returned'?'returned':item.phase==='verify'?'verify':item.phase==='pending_leave'?'waiting_leave':'prepare');
 for(const due of dues){
  if(due?.data?._deleted||due?.data?._archived)continue;
  if(isFinanceReturnedLeaveDues(due)){labels.add('returned');continue;}
  const review=reviewItems.find(item=>item.dues?.id===due.id);
  if(review)continue;
  const stage=leaveDuesFinanceStage(due);
  if(stage==='paid')labels.add('paid');
  else if(stage==='approved')labels.add('finance_approved');
  else if(stage==='finance')labels.add('finance');
  else if(['draft','projects_director'].includes(due.status))labels.add('prepare');
  else if(['rejected','cancelled'].includes(due.status))labels.add('closed');
  else labels.add('verify');
 }
 if(!labels.size)labels.add(leave?.status==='historical_consumed'?'historical':leave&&['rejected','cancelled'].includes(leave.status)?'closed':'none');
 return [...labels];
}
