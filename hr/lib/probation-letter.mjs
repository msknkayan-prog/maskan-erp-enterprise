export const financialReview='يرجى مراجعة شؤون الموظفين والإدارة المالية لحصر المستحقات وفق السجلات المعتمدة.';
export function probationLetter(employee, decision, closing, financial) {
 const job=[employee.job,employee.department].filter(Boolean).join(' – ');
 return [
  'نفيدكم، السيد / '+employee.name+(employee.code?'، الرقم الوظيفي '+employee.code:'')+(job?' ('+job+')':'')+'، بأن تاريخ انتهاء فترة التجربة المسجل في ملفكم هو '+employee.probation_end+(employee.probation_start?'، وقد بدأت بتاريخ '+employee.probation_start:'')+'.',
  [decision.decisionDate&&'تاريخ قرار الإيقاف: '+decision.decisionDate,decision.startDate&&'تاريخ سريان الإيقاف: '+decision.startDate].filter(Boolean).join('، '),
  financial, closing
 ].filter(Boolean).join('\n\n');
}
