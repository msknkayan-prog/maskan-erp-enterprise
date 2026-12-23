// Financial ownership after an explicit, audited inter-company balance transfer.
// The original company/employee and receipt remain immutable.
export function advanceBalanceOwner(loan){
 const d=loan?.data||{}, t=d.advance_balance_transfer;
 if(loan?.status==='paid'&&t?.reference&&t.from_company===loan.company&&t.from_employee_id===d.employee_id&&t.to_company===d.payroll_deduction_company&&t.to_employee_id===d.payroll_deduction_employee_id&&t.to_company&&t.to_employee_id)return {company:t.to_company,employee_id:t.to_employee_id};
 return {company:loan?.company,employee_id:d.employee_id};
}
export function advanceBelongsTo(loan,employee){
 const owner=advanceBalanceOwner(loan);
 return !!employee && owner.company===employee.company&&owner.employee_id===employee.id;
}
export function advanceRepaymentCompany(loan,employeeId,month){
 const owner=advanceBalanceOwner(loan),t=loan?.data?.advance_balance_transfer;
 return t?.effective_month&&month>=t.effective_month&&owner.employee_id===employeeId?owner.company:loan.company;
}
export function advancePayrollEmployeeId(loan,month){
 const d=loan?.data||{}, t=d.advance_balance_transfer, owner=advanceBalanceOwner(loan);
 if(t?.reference&&owner.employee_id===t.to_employee_id&&t.effective_month&&month<t.effective_month)return t.from_employee_id;
 return d.payroll_deduction_employee_id||d.employee_id;
}
// Shared deterministic installment calculation for payroll generation and refresh.
// Only disbursed advances belong in context.loans; recording a payroll draft never settles a loan.
export const advanceCents=value=>Math.round(Number(value||0)*100);
const validMonth=month=>/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month||''));
const monthNumber=month=>{const [year,n]=month.split('-').map(Number);return year*12+n;};
export const loanFirstMonth=loan=>{const requested=String(loan?.data?.first_month||'');const paid=String(loan?.data?.paid_at||'').slice(0,7);if(!validMonth(paid))return '';if(validMonth(requested)&&loan.data.retro_payroll_month===requested&&requested<paid)return requested;return validMonth(requested)&&requested>paid?requested:paid;};
export const advanceOutstanding=(loan,context)=>Math.max(0,advanceCents(loan.data.amount)-(context.sums.get(loan.id)||0));
export function calculateScheduledAdvances(context,employeeId,month,capCents=Infinity){
 if(!validMonth(month))return [];
 let available=capCents;
 const allocations=[];
 // Approved consolidated repayment plan: three existing advances, 500 SAR total per payroll month.
 const consolidatedIds=employeeId==='emp-40150'&&month>='2026-11'?new Set(['d315c2e3-c389-49d6-bfa2-9d3abf6e0fd8','654cd363-d2e2-4450-b90c-9ca886a72508','1b30d230-a2be-4cec-9bdf-889ce0bd99ff']):new Set();
 let consolidatedAvailable=50000;
 const loans=context.loans.filter(loan=>loan?.status==='paid'&&loan.data?.paid_at&&advancePayrollEmployeeId(loan,month)===employeeId&&loan.data.schedule_mode!=='manual'&&validMonth(loanFirstMonth(loan))&&loanFirstMonth(loan)<=month)
  .sort((a,b)=>loanFirstMonth(a).localeCompare(loanFirstMonth(b))||String(a.data.date||'').localeCompare(String(b.data.date||''))||String(a.data.paid_at||'').localeCompare(String(b.data.paid_at||''))||String(a.id).localeCompare(String(b.id)));
 for(const loan of loans){
  if(available<=0)break;
  const skipped=Array.isArray(loan.data.deferred_months)?loan.data.deferred_months:[];
  if(skipped.includes(month))continue;
  const balance=advanceOutstanding(loan,context);
  if(balance<=0)continue;
  const count=Math.max(1,Number(loan.data.installments||1));
  const configured=advanceCents(loan.data.monthly_deduction);
  const base=Math.max(1,configured>0?configured:Math.floor(advanceCents(loan.data.amount)/count));
  const elapsed=monthNumber(month)-monthNumber(loanFirstMonth(loan))-skipped.filter(m=>validMonth(m)&&m>=loanFirstMonth(loan)&&m<month).length;
  if(elapsed<0)continue;
  const plannedFinal=Math.max(0,advanceCents(loan.data.amount)-base*(count-1));
  const scheduled=loan.data.installment_amount_revised_at?base:elapsed>=count-1?Math.max(base,plannedFinal):base;
  const consolidated=consolidatedIds.has(loan.id);
  const amount=Math.min(balance,scheduled,available,consolidated?consolidatedAvailable:Infinity);
  if(amount>0){allocations.push({advance_id:loan.id,amount:amount/100});available-=amount;if(consolidated)consolidatedAvailable-=amount;}
 }
 return allocations;
}


// Recover eligible deductions (calculated absence, advances, and approved scheduled
// deductions) from cash first, then the bank portion only when needed.
// The supplied amount limits the fallback; unrelated shortfalls still need review.
export function bankAfterAdvance(configuredBank, netAfterAdvance, eligibleDeduction){
 const bank=Math.max(0,advanceCents(configuredBank));
 const installment=Math.max(0,advanceCents(eligibleDeduction));
 return Math.max(0,bank-Math.min(installment,Math.max(0,bank-advanceCents(netAfterAdvance))))/100;
}

// One-off deductions can only repay a disbursed, unscheduled advance. Scheduled
// installments keep priority; allocations share the same paid-payroll ledger.
export function calculatePayrollAdvances(context,employeeId,month,capCents=Infinity,manualRequest=0){
 const request=Number(manualRequest??0),requested=advanceCents(request);
 if(!Number.isFinite(request)||request<0||request>10000000||Math.abs(request*100-requested)>0.000001)throw Error('مبلغ السلف غير المجدولة غير صالح');
 const scheduled=calculateScheduledAdvances(context,employeeId,month,capCents);
 if(!requested)return scheduled;
 if(!validMonth(month))throw Error('شهر المسير غير صالح');
 const manual=context.loans.filter(loan=>loan?.status==='paid'&&!loan.data?._deleted&&loan.data?.schedule_mode==='manual'&&advancePayrollEmployeeId(loan,month)===employeeId&&validMonth(String(loan.data.paid_at||'').slice(0,7))&&String(loan.data.paid_at).slice(0,7)<=month)
  .sort((a,b)=>String(a.data.paid_at).localeCompare(String(b.data.paid_at))||String(a.id).localeCompare(String(b.id)));
 const outstanding=manual.reduce((sum,loan)=>sum+advanceOutstanding(loan,context),0);
 if(requested>outstanding)throw Error('خصم السلف غير المجدولة يتجاوز الرصيد المتبقي للسلف المصروفة وغير المجدولة لهذا الموظف');
 if(requested>capCents-scheduled.reduce((sum,p)=>sum+advanceCents(p.amount),0))throw Error('خصم السلف غير المجدولة يتجاوز مستحق الراتب بعد الأقساط المجدولة');
 let remaining=requested;
 const allocations=[...scheduled];
 for(const loan of manual){
  const amount=Math.min(remaining,advanceOutstanding(loan,context));
  if(amount>0){allocations.push({advance_id:loan.id,amount:amount/100});remaining-=amount;}
  if(!remaining)break;
 }
 return allocations;
}
