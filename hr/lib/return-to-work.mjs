// Return-to-work eligibility is derived from the actual employee and leave lifecycle.
// Legacy "finance" requests have already passed HR approval; finance is no longer a
// fourth approval step. Never treat draft, HR-pending or rejected leaves as approved.
export const isReturnEligibleLeave=leave=>{
 const status=String(leave?.status||'');
 return !leave?.data?._deleted&&['approved','paid','finance'].includes(status)&&Boolean(leave?.data?.employee_id);
};
export const employeeOnLeave=employee=>['on_leave','في إجازة','فى إجازة','قيد الإجازة','قيد الاجازة'].includes(String(employee?.data?.employment_status||employee?.data?.employee_status||'').trim());
export const availableReturnLeaves=(records,company='')=>{
 const all=(Array.isArray(records)?records:[]).filter(r=>r?.module==='leave'&&(!company||r.company===company)&&isReturnEligibleLeave(r));
 return all.filter(leave=>!leave.data?.return_record_id&&!(Array.isArray(records)?records:[]).some(r=>r?.module==='returns'&&r.company===leave.company&&r.data?.leave_id===leave.id&&!r.data?._deleted));
};

export const returnToWorkRegister=(records,company='')=>{
 const leaves=(Array.isArray(records)?records:[]).filter(r=>r?.module==='leave'&&(!company||r.company===company)&&isReturnEligibleLeave(r));
 const returns=(Array.isArray(records)?records:[]).filter(r=>r?.module==='returns'&&(!company||r.company===company)&&!r.data?._deleted);
 return leaves.map(leave=>{
  const returnRecord=returns.find(record=>record.data?.leave_id===leave.id||record.id===leave.data?.return_record_id)||null;
  const actualReturn=String(returnRecord?.data?.actual_return||leave.data?.actual_return||'');
  const completed=Boolean(actualReturn&&(returnRecord||leave.data?.return_record_id||leave.data?.return_status==='completed'));
  return {leave,returnRecord,actualReturn,completed,status:completed?'تمت المباشرة':'بانتظار تسجيل المباشرة'};
 });
};

// A completed, actually recorded return releases the administrative payroll hold.
// An unapproved request never creates a hold and no entitlement is deleted.
const validReturnDay=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const returnToday=()=>new Date(Date.now()+3*3600000).toISOString().slice(0,10);
export const payrollReturnHoldMessage='الراتب محجوب مؤقتًا حتى تسجيل المباشرة بعد الإجازة المعتمدة';
// Salary suspension is independent of employment and leave status.
export const manualSalaryHold=employee=>employee?.data?.salary_hold_active===true&&!employee.data._deleted&&!employee.data._archived
 ?{kind:'salary_stop',held_at:employee.data.salary_hold_at||null}:null;
export const payrollHoldReason=hold=>hold?.kind==='salary_stop'?'الراتب محجوب مؤقتًا بسبب إيقاف الراتب؛ ارفع الإيقاف من سجل الموظف':payrollReturnHoldMessage;
export function payrollReturnHoldIndex(records=[],today=returnToday()){
 const completed=new Map();
 for(const r of records){
  const d=r?.data||{};
  if(r?.module!=='returns'||r.status!=='completed'||d._deleted||d._archived||!d.leave_id||!validReturnDay(d.actual_return)||d.actual_return>today)continue;
  const key=String(d.leave_id);
  if(!completed.has(key))completed.set(key,[]);
  completed.get(key).push(d);
 }
 const holds=new Map();
 for(const leave of records){
  const d=leave?.data||{};
  if(leave?.module!=='leave'||!isReturnEligibleLeave(leave)||d._archived||!validReturnDay(d.start)||!validReturnDay(d.end)||d.end<d.start||d.end>=today)continue;
  if(validReturnDay(d.expected_return)&&d.expected_return>d.end&&d.expected_return>today)continue;
  if((completed.get(String(leave.id))||[]).some(r=>r.employee_id===d.employee_id&&r.actual_return>=d.start))continue;
  // Keep the earliest unresolved leave: it gates this payroll month and later months.
  const previous=holds.get(d.employee_id);
  if(!previous||d.start<previous.start){
   holds.set(d.employee_id,{leave_id:leave.id,start:d.start,end:d.end,expected_return:validReturnDay(d.expected_return)?d.expected_return:null});
  }
 }
 // Manual holds take precedence but never erase an unresolved leave.
 for(const employee of records)if(employee?.module==='employees'){
  const hold=manualSalaryHold(employee);
  if(hold)holds.set(employee.id,hold);
 }
 return holds;
}
export const payrollReturnHoldForMonth=(hold,month)=>hold&&/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month||''))&&(hold.kind==='salary_stop'||hold.start.slice(0,7)<=month)?hold:null;
export const payrollReturnHold=(records,employeeId,month,today)=>payrollReturnHoldForMonth(payrollReturnHoldIndex(records,today).get(employeeId),month);
// Existing paid payroll remains historical, never retroactively held.
export function payrollRowReturnHold(row,batch,holds){
 const d=row?.data||{};
 if(!row||row.status==='paid'||batch?.status==='paid'||d.paid_at||d.excluded||d._deleted||d._archived)return null;
 return payrollReturnHoldForMonth(holds.get(d.employee_id),d.month||batch?.data?.month);
}

// Confirmed historical leaves are eligible for administrative return documentation,
// but deliberately excluded from payroll hold and live attendance calculations.
export const isHistoricalReturnEligibleLeave=leave=>leave?.module==='leave'&&leave.status==='historical_consumed'&&!leave.data?._deleted&&!leave.data?._archived&&Boolean(leave.data?.employee_id);
export function historicalReturnRegister(records=[],company=''){
 records=Array.isArray(records)?records:[];
 const leaves=records.filter(l=>isHistoricalReturnEligibleLeave(l)&&(!company||l.company===company));
 return leaves.map(leave=>{
  const returnRecord=records.find(r=>r.module==='returns'&&r.status==='completed'&&!r.data?._deleted&&!r.data?._archived&&(r.data?.leave_id===leave.id||r.id===leave.data?.return_record_id))||null;
  const actualReturn=String(returnRecord?.data?.actual_return||leave.data?.actual_return||'');
  const completed=Boolean(actualReturn&&(returnRecord||leave.data.return_record_id||leave.data.return_status==='completed'));
  return {leave,returnRecord,actualReturn,completed,historical:true,status:completed?'تمت المباشرة التاريخية':'بانتظار توثيق المباشرة التاريخية'};
 });
}
export function confirmedReturnDate(leave,date,today=returnToday()){
 return Boolean((isReturnEligibleLeave(leave)||isHistoricalReturnEligibleLeave(leave))&&!leave.data?._archived&&validReturnDay(date)&&validReturnDay(leave.data?.start)&&date>=leave.data.start&&date<=today&&!leave.data?.return_record_id&&leave.data?.return_status!=='completed');
}

// Merge only the actual linked return ID; do not collapse unrelated historical
// records or different requests belonging to the same employee.
export function unifiedReturnRows(registered=[],pending=[],returnRecords=[],missingEmployees=[]){
 const linked=new Set(),representedEmployees=new Set(),result=[];
 for(const entry of registered){
  const leave=entry.leave;
  if(!leave?.id)continue;
  if(entry.returnRecord?.id)linked.add(entry.returnRecord.id);
  if(!entry.completed&&!leave.data?._archived&&leave.data?.employee_id)representedEmployees.add(leave.data.employee_id);
  result.push({...entry,key:'leave:'+leave.id,kind:'leave'});
 }
 for(const leave of pending){
  if(!leave?.id)continue;
  if(leave.data?.employee_id)representedEmployees.add(leave.data.employee_id);
  result.push({key:'approval:'+leave.id,kind:'approval',leave,completed:false,actualReturn:'',returnRecord:null});
 }
 for(const returnRecord of returnRecords){
  if(!returnRecord?.id||returnRecord.data?._deleted||linked.has(returnRecord.id))continue;
  linked.add(returnRecord.id);
  result.push({key:'return:'+returnRecord.id,kind:'record',leave:null,returnRecord,completed:returnRecord.status==='completed',actualReturn:String(returnRecord.data?.actual_return||'')});
 }
 for(const employee of missingEmployees){
  if(!employee?.id||representedEmployees.has(employee.id))continue;
  representedEmployees.add(employee.id);
  result.push({key:'employee:'+employee.id,kind:'missing',employee,leave:null,returnRecord:null,completed:false,actualReturn:''});
 }
 return result;
}
