import {bankAfterAdvance} from './payroll-advance-schedule.mjs';
import {salaryAbsenceDeduction} from './payroll-attendance.mjs';
import {financeChannelProof,hasFinanceChannelEvidence} from './finance-payment-channels.mjs';
const cents=v=>Math.round(Number(v||0)*100);
export function currentPayrollAmendmentRequest(body,user,month,canEdit){
 if(body?.confirm_current_payroll_amendment!==true)return null;
 if(user?.role!=='admin'||!canEdit)throw Error('تصحيح المسير الجاري من صلاحيات المدير العام فقط');
 const reason=String(body.salary_amendment_reason||'').trim();
 if(body.current_payroll_month!==month||!reason||reason.length>1000)throw Error('حدد سبب تصحيح المسير الجاري (الشهر الحالي فقط)');
 return {month,reason};
}
export function protectedPayrollAmendment(row,batch,employee,request,actor,at){
 const d=row.data,fullyPaid=row.status==='paid'||Boolean(d.paid_at)||batch.status==='paid';
 if(!fullyPaid&&!hasFinanceChannelEvidence(row))throw Error('هذا التصحيح مخصص للسجلات ذات الصرف الموثق');
 if(d.month!==request.month||d.excluded||d._deleted||d._archived)throw Error('السجل غير مؤهل لتصحيح الشهر الجاري');
 // Recompute entitlement only, preserving historical loan and scheduled deductions.
 const salary=Number(employee.salary),basic=Number(employee.basic),housing=Number(employee.housing),transport=Number(employee.transport);
 const overtime=Math.round(Number(d.overtime_hours||0)*(salary*0.65/30/8*1.5)*100)/100;
 const absence=salaryAbsenceDeduction(salary,Number(d.absence_days||0),d.month);
 const before=cents(salary)+cents(d.bonus)+cents(d.extra_allowance)+cents(overtime)-cents(absence)-cents(d.deductions);
 const beforeScheduled=before-cents(d.advance_deduction),net=beforeScheduled-cents(d.scheduled_deduction);
 const configuredBank=Number(employee.bank_amount);
 if(![salary,basic,housing,transport,configuredBank,net,Number(d.net),Number(d.bank_amount),Number(d.cash_amount)].every(Number.isFinite)||net<0)throw Error('تعذر حساب تصحيح المسير؛ راجع قيم الأجر والخصومات');
 let bank=bankAfterAdvance(configuredBank,beforeScheduled/100,absence+Number(d.advance_deduction||0));
 bank=bankAfterAdvance(bank,net/100,Number(d.scheduled_deduction||0));
 if(cents(bank)>net)bank=net/100;
 const roundedNet=d.month>='2026-12'?Math.round(net/100):net/100;
 const roundedBank=d.month>='2026-12'?Math.min(roundedNet,Math.round(bank)):bank;
 const paidBank=financeChannelProof(row,'bank'),paidCash=financeChannelProof(row,'cash');
 return {row_id:row.id,month:d.month,company:row.company,source_revision:row.revision,at,by:actor,reason:request.reason,state:'pending_finance_reconciliation',fully_paid:fullyPaid,
  recorded:{salary:Number(d.salary),net:Number(d.net),bank:Number(d.bank_amount),cash:Number(d.cash_amount)},
  revised:{basic,housing,transport,salary,net:roundedNet,bank:roundedBank,cash:Math.round((roundedNet-roundedBank)*100)/100},
  confirmed_bank:paidBank?paidBank.amount_cents/100:null,confirmed_cash:paidCash?paidCash.amount_cents/100:null,
  entitlement_difference:(cents(roundedNet)-cents(d.net))/100};
}
