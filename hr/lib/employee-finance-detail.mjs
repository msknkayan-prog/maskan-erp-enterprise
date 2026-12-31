import {requestApprovalOwners,isRequestFinanceActor,canonicalCompany} from './modules.mjs';
import {advanceCostAllocation,advancePayrollEmployeeId,advanceRepaymentCompany} from './payroll-advance-schedule.mjs';
// The financial viewer is read-only and consumes only the server-authorized workspace.
export function employeeFinancialDetailAccess(user,permission,permittedRead){
 if(!user||user.is_active===false||!isRequestFinanceActor(user))return false;
 const email=String(user.email||'').trim().toLowerCase();
 if(email!==requestApprovalOwners.finance.email&&!(user.role==='admin'&&email===requestApprovalOwners.projects_director.email))return false;
 return permission(user,'salary_data','view')&&['employees','payroll','payroll_batches'].every(m=>permittedRead(user,m));
}
export function moneyCents(value){
 if(value===undefined||value===null||value===''||typeof value==='boolean'||(typeof value!=='number'&&typeof value!=='string'))return null;
 const n=Number(value), c=Math.round(n*100);
 return Number.isFinite(n)&&Number.isSafeInteger(c)?c:null;
}
const live=r=>r&&!r.data?._deleted;
const nonnegative=value=>{const c=moneyCents(value);return c!==null&&c>=0?c:null};
const sum=values=>values.every(v=>v!==null)&&Number.isSafeInteger(values.reduce((n,v)=>n+v,0))?values.reduce((n,v)=>n+v,0):null;
export function payrollFinancialBreakdown(row){
 const d=row?.data||{},gross=nonnegative(d.salary);
 const field=k=>nonnegative(d[k]),optional=k=>d[k]==null||d[k]===''?0:field(k);
 const base={basic:field('basic'),housing:field('housing'),transport:field('transport')};
 const additions={bonus:optional('bonus'),extra_allowance:optional('extra_allowance'),overtime:optional('overtime')};
 const deductions={absence_deduction:optional('absence_deduction'),advance_deduction:optional('advance_deduction'),scheduled_deduction:optional('scheduled_deduction'),deductions:optional('deductions')};
 const add=sum(Object.values(additions)),deduct=sum(Object.values(deductions)),baseTotal=sum(Object.values(base));
 const earned=gross!==null&&add!==null?gross+add:null,computed=earned!==null&&deduct!==null?earned-deduct:null;
 const net=field('net'),bank=field('bank_amount'),cash=field('cash_amount'),split=sum([bank,cash]);
 const rounding=d.payout_rounding?moneyCents(d.payout_rounding.adjustment):0,storedBefore=d.payout_rounding?moneyCents(d.payout_rounding.net_before):null;
 const expected=computed!==null&&rounding!==null?computed+rounding:null;
 return {gross,base,baseTotal,additions,deductions,add,deduct,earned,computed,net,bank,cash,split,rounding,storedBefore,
  additional:optional('finance_additional_deduction'),unscheduledAdvance:optional('unscheduled_advance_deduction'),
  netMatches:net!==null&&expected!==null?net===expected:null,splitMatches:net!==null&&split!==null?split===net:null,
  baseMatches:gross!==null&&baseTotal!==null?gross===baseTotal:null};
}
export function financePayrollStatus(row,batch){
 const d=row?.data||{};
 if(d.excluded)return 'مستبعد من المسير';
 if(d.paid_at&&batch?.status==='paid')return 'مصروف وموثق';
 if(d.paid_at||row?.status==='paid'||batch?.status==='paid')return 'صرف يحتاج مطابقة التوثيق';
 if(d.individual_finance_approved_at&&Number(d.individual_finance_approved_revision)===Number(row.revision))return 'معتمد للصرف';
 if(d.individual_finance_sent_at)return 'محال للمالية';
 if(d.projects_basket_approved_at)return 'معتمد إداريًا';
 return 'قيد المراجعة';
}
export function employeeFinancialRecords(rows,employeeId,access={}){
 if(!employeeId)return {employee:null,payroll:[],loans:[],scheduled:[],dues:[],settlements:[]};
 const employee=rows.find(r=>r.module==='employees'&&r.id===employeeId&&live(r))||null;
 const batches=new Map(rows.filter(r=>r.module==='payroll_batches'&&live(r)).map(r=>[r.id,r]));
 const payroll=rows.filter(r=>r.module==='payroll'&&live(r)&&r.data?.employee_id===employeeId).map(row=>({row,batch:batches.get(row.data.batch_id)||null,status:financePayrollStatus(row,batches.get(row.data.batch_id))})).sort((a,b)=>String(b.row.data.month||'').localeCompare(String(a.row.data.month||''))||(b.status==='مصروف وموثق'?1:0)-(a.status==='مصروف وموثق'?1:0)||String(b.row.updated_at||'').localeCompare(String(a.row.updated_at||'')));
 const repayments=new Map();if(access.repayments)for(const r of rows)if(r.module==='repayments'&&live(r)&&r.data?.advance_id){
  const a=repayments.get(r.data.advance_id)||[];a.push(r);repayments.set(r.data.advance_id,a);
 }
 const loans=access.advances?rows.filter(r=>r.module==='advances'&&live(r)&&!r.data?._archived&&(r.data.payroll_deduction_employee_id||r.data.employee_id)===employeeId&&r.status!=='rejected').map(row=>{
  const principal=nonnegative(row.data.amount),receipts=repayments.get(row.id)||[],disbursed=row.status==='paid'&&Boolean(row.data.paid_at);
  const repaid=access.repayments&&disbursed?sum(receipts.map(r=>nonnegative(r.data.amount))):null;
  const balance=principal!==null&&repaid!==null&&repaid<=principal?principal-repaid:null;
  return {row,principal,repaid,balance,disbursed,receipts,cost:advanceCostAllocation(row)};
 }):[];
 const paidByDeduction=new Map();
 for(const {row,batch} of payroll)if(batch?.status==='paid'&&!row.data.excluded&&Array.isArray(row.data.scheduled_deduction_allocations)){
  for(const part of row.data.scheduled_deduction_allocations){const a=paidByDeduction.get(part.deduction_id)||[];a.push(nonnegative(part.amount));paidByDeduction.set(part.deduction_id,a);}
 }
 const scheduled=access.scheduled?rows.filter(r=>r.module==='scheduled_deductions'&&live(r)&&!r.data?._archived&&r.data.employee_id===employeeId&&r.status!=='rejected').map(row=>{
  const principal=nonnegative(row.data.amount),approved=row.status==='approved'&&row.data.projects_approval_decision==='approve',repaid=approved?sum(paidByDeduction.get(row.id)||[]):null;
  return {row,principal,repaid,balance:principal!==null&&repaid!==null&&repaid<=principal?principal-repaid:null};
 }):[];
 const leaveIds=new Set(rows.filter(r=>r.module==='leave'&&live(r)&&r.data.employee_id===employeeId).map(r=>r.id));
 const dues=access.dues?rows.filter(r=>r.module==='leave_dues'&&live(r)&&(r.data.employee_id===employeeId||leaveIds.has(r.data.leave_id))):[];
 const settlements=access.settlements?rows.filter(r=>r.module==='settlements'&&live(r)&&r.data.employee_id===employeeId):[];
 return {employee,payroll,loans,scheduled,dues,settlements};
}

// Additional finance deduction is already included in deductions; display its remainder separately.
export function financeReviewAmounts(row){
 const m=payrollFinancialBreakdown(row),other=m.deductions.deductions;
 return {...m,otherOnly:other!==null&&m.additional!==null&&m.additional<=other?other-m.additional:null};
}

// Existing paid rows use only actual payment receipts; open rows use the accounting
// company that the payroll posting will use (never recalculate the payroll amount).
export function payrollAdvanceAccounting(current,loans){
 const row=current?.row,d=row?.data||{},paid=Boolean(d.paid_at||row?.status==='paid'||current?.batch?.status==='paid');
 if(!row||!Array.isArray(d.advance_allocations))return [];
 return d.advance_allocations.map(part=>{
  const l=loans.find(a=>a.row.id===part.advance_id);
  const receipts=(l?.receipts||[]).filter(r=>r.data?._payroll_row_id===row.id&&!r.data?._deleted);
  const company=paid?(receipts.length&&receipts.every(r=>r.company===receipts[0].company)?receipts[0].company:''):(l?advanceRepaymentCompany(l.row,d.employee_id,d.month):'');
  return {id:part.advance_id,reference:l?.row?.data?.document_no||l?.row?.code||part.advance_id,amount:nonnegative(part.amount),company,project_id:!paid&&l?.cost?.company===company?l.cost.project_id||'':''};
 });
}

// Leave requests expose the same authorized financial data, never a second store.
export function leaveRequestFinancialAccess(user,permission,permittedRead,{print=false}={}){
 return employeeFinancialDetailAccess(user,permission,permittedRead)&&String(user.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email&&permittedRead(user,'leave')&&(!print||permission(user,'leave','print'));
}
export function leaveRequestFinancialContext(rows,request,access={}){
 if(request?.module!=='leave'||!request.id)return null;
 const leave=rows.find(r=>r.module==='leave'&&r.id===request.id&&r.company===request.company&&live(r)&&!r.data?._archived);
 if(!leave?.data?.employee_id)return null;
 const ledger=employeeFinancialRecords(rows,leave.data.employee_id,access);
 const month=String(leave.data.start||leave.data.request_date||'').slice(0,7);
 const requestMonth=/^\d{4}-\d{2}$/.test(month)?month:'';
 const payroll=ledger.payroll.filter(p=>!p.row.data.excluded);
 const latestMonth=payroll[0]?.row.data.month||'';
 return {leave,ledger,requestMonth,latestMonth,payroll:payroll.filter(p=>p.row.data.month===requestMonth||p.row.data.month===latestMonth),
  currentDues:ledger.dues.filter(r=>r.data?.leave_id===leave.id&&r.company===leave.company&&!r.data?._archived),
  otherDues:ledger.dues.filter(r=>r.data?.leave_id!==leave.id&&!r.data?._archived)};
}
