# Residential technical estimator
Integrated in the HR navigation under المشاريع والتسعير الفني. Authorized active project managers, projects directors, finance and administrators with project visibility can access it. Catalog is seeded through the private Supabase migration/management connection, never committed to public Git. Drafts belong to the authenticated user and company, with RLS and optimistic revision conflict detection. Original plumbing/electricity cost rows and three quantity templates are retained except dedicated smoke detection (civil defense is out of scope); HVAC rows have blank unverified quantities and prices. VAT applies only to materials. No HR, financial claims, contracts or payments are changed. Export uses the existing RTL workbook helper; PDF uses a print-ready view. The setup SQL below was applied to the target database before rollout.

## دورة عروض الأسعار
- نموذج ثابت مستقل لكل شركة؛ معاينة النموذج الفارغ لا تنقل اسم العميل أو أسعار عرض سابق. تبقى بيانات دليل التكلفة الداخلية مرجعًا للتسعير وليست أسعارًا معتمدة.
- عرض رياح للسباكة والكهرباء: الحصر لوحدة واحدة، وتُحسب أسعار التخصصات من البنود المكتملة والمراجعة فقط. لا يدخل التكييف في العرض. يضرب سعر الوحدة في عدد الوحدات.
- عرض العظم والمخفي: السعر والكمية يبدأان فارغين في النماذج الجديدة، ولا إصدار قبل اكتمال الكميات والأسعار المطلوبة.
- حفظ الدراسة، ثم مراجعة العرض والأسعار، ثم اعتماد وإصدار. يعيد الخادم حساب الإجماليات من النسخة المحفوظة في نطاق الحساب والشركة، ويتحقق من رقم مراجعتها ومطابقتها قبل إصدار الرقم. يحتفظ سجل الإصدار ببيانات الاعتماد والنسخة الثابتة.
- الطباعة أو الحفظ PDF من السجل بعد الإصدار فقط؛ بعد حفظ PDF يمكن مشاركته باختيار الملف نفسه من زر إرسال PDF للعميل على الأجهزة التي تدعم مشاركة الملفات، وإلا يُرفق يدويًا.
- النماذج السابقة الصادرة والمسودات المحفوظة محفوظة بلا تعديل رجعي.
