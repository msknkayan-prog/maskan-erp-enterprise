// Read-only internal preflight. Never return record identifiers, dates or amounts to
// a transfer requester: historical company scope continues to govern disclosure.
// All normal employee saves run under runEmployeeSave's transaction/advisory lock.
const active = row=>row&&!['true','1'].includes(String(row.data?._deleted))&&!['true','1'].includes(String(row.data?._archived));
const day = value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const pendingLeave = new Set(['draft','returned','project_manager','projects_director','hr','finance']);
const retired = new Set(['rejected','cancelled']);
export function companyCorrectionLeavePreflight(employeeId,records,today){
 const leaves=records.filter(r=>r.module==='leave'&&r.data?.employee_id===employeeId&&active(r));
 const ids=new Set(leaves.map(r=>r.id));
 const children=records.filter(r=>['returns','leave_dues'].includes(r.module)&&(ids.has(r.data?.leave_id)||r.data?.employee_id===employeeId)&&active(r));
 const result={pending:0,openApproved:0,linkedReturns:0,linkedDues:0,unresolvedChildren:0};
 for(const r of children)if(!ids.has(r.data?.leave_id)&&!retired.has(r.status))result.unresolvedChildren++;
 for(const leave of leaves){
  if(pendingLeave.has(leave.status))result.pending++;
  const linked=children.filter(r=>r.data.leave_id===leave.id);
  const returns=linked.filter(r=>r.module==='returns');
  const dues=linked.filter(r=>r.module==='leave_dues');
  result.linkedReturns+=returns.length;
  result.linkedDues+=dues.length;
  // Same identity, actual valid return and original company; a contradictory
  // or duplicate record cannot silently close an open leave.
  const verifiedReturns=returns.filter(r=>r.company===leave.company&&r.status==='completed'&&r.data.employee_id===employeeId&&day(r.data.actual_return)&&day(leave.data.start)&&r.data.actual_return>=leave.data.start&&r.data.actual_return<=today);
  const verified=verifiedReturns.length===1&&returns.filter(r=>!retired.has(r.status)).length===1&&(!leave.data.return_record_id||leave.data.return_record_id===verifiedReturns[0].id)&&(!leave.data.actual_return||leave.data.actual_return===verifiedReturns[0].data.actual_return);
  // Even an approved future leave needs a later return on its original company.
  if(['approved','paid','finance_approved'].includes(leave.status)&&!verified)result.openApproved++;
  for(const r of returns)if(!retired.has(r.status)&&(!verified||r.id!==verifiedReturns[0].id))result.unresolvedChildren++;
  const activeDues=dues.filter(r=>!retired.has(r.status));
  if(activeDues.length>1)result.unresolvedChildren++;
  for(const r of activeDues)if(!(r.status==='paid'&&r.company===leave.company&&r.data.employee_id===employeeId&&(r.data.paid_at||r.data.payment_reference)))result.unresolvedChildren++;
  // Unknown live statuses require review, not inference that they are closed.
  if(!pendingLeave.has(leave.status)&&!retired.has(leave.status)&&!['approved','paid','finance_approved'].includes(leave.status))result.pending++;
 }
 return {...result,requiresReview:result.pending+result.openApproved+result.unresolvedChildren>0};
}
export async function readCompanyCorrectionLeavePreflight(db,employeeId,today){
 const rows=(await db.prepare(`SELECT id,module,company,status,data FROM records
 WHERE (module='leave' AND data::jsonb->>'employee_id'=?)
 OR (module IN ('returns','leave_dues') AND (data::jsonb->>'employee_id'=? OR data::jsonb->>'leave_id' IN
 (SELECT id FROM records WHERE module='leave' AND data::jsonb->>'employee_id'=?)))`).bind(employeeId,employeeId,employeeId).read()).results;
 return companyCorrectionLeavePreflight(employeeId,rows.map(row=>({...row,data:JSON.parse(row.data||'{}')})),today);
}
