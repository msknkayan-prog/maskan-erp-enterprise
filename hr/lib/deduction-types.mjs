export const deductionTypes=[['scheduled_absence','خصم غياب مجدول'],['lateness','خصم تأخر أو انصراف مبكر'],['disciplinary','جزاء إداري موثق'],['financial_adjustment','تسوية مالية'],['other','خصم آخر'],['unclassified','غير مصنف (سجل سابق)']];
export const deductionTypeLabel=value=>deductionTypes.find(([key])=>key===value)?.[1]||'غير مصنف (سجل سابق)';
