// Navigation guidance only: no writes, approvals or payment eligibility decisions.
const number=value=>Math.max(0,Number(value)||0);
export function financeFlowNavigation(counts={},mode='review'){
 const review=number(counts.review),approved=number(counts.approved),bank=number(counts.bank),cash=number(counts.cash),paid=number(counts.paid);
 const start=review?'review':approved||bank||cash?'execution':paid?'paid':'review';
 const hasWork=Boolean(review||approved||bank||cash);
 const startLabel=hasWork?(start==='review'?'ابدأ من سلة المراجعة':'ابدأ من سلة المعتمد للصرف'):paid?'اكتمل التوثيق — راجع سجل الصرف':'ابدأ من سلة المراجعة عند وصول الرواتب';
 const current={
  review:{title:'مراجعة الرواتب واعتمادها',description:'راجع تفاصيل الراتب والخصومات، ثم اعتمد الرواتب الجاهزة. الاعتماد لا يسجل دفعًا فعليًا.'},
  execution:{title:'تجهيز الكشوف والسندات قبل الصرف',description:'اطبع كشف التحويل البنكي أو كشف تسليم الكاش لكل شركة، ثم افتح مسار الصرف المناسب.'},
  bank:{title:'التحويل البنكي',description:'اطبع كشف التحويل، ثم بعد تنفيذ الحوالة خارج المنصة أدخل مرجعها وأكد الموظف أو المحدد أو جميع التحويلات الجاهزة.'},
  cash:{title:'تسليم الكاش',description:'اطبع سند الاستلام النقدي، وسلّم المبلغ واستوفِ توقيع الموظف، ثم أكد الاستلام في الكشف.'},
  paid:{title:'نهاية المسار — سجل الصرف والمستندات',description:'راجع الرواتب الموثقة بالكامل واطبع سند الصرف النهائي وسند الاستلام من السجل.'},
  unpaid:{title:'متابعة المبالغ المتبقية',description:'راجع من لم يستلموا رواتبهم أو استلموا جزءًا منها، ثم تابع القناة التي ما زالت معلقة.'}
 }[mode]||{title:'مراجعة الرواتب',description:'اختر المرحلة المطلوبة.'};
 return {start,startLabel,hasWork,current};
}
