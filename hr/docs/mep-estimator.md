# Residential technical estimator
Integrated in the HR navigation under التكاليف والأسعار. Authorized active project managers, projects directors, finance and administrators with project visibility can access it. Catalog is seeded through the private Supabase migration/management connection, never committed to public Git. Drafts belong to the authenticated user and company, with RLS and optimistic revision conflict detection. Original plumbing/electricity cost rows and three quantity templates are retained except dedicated smoke detection (civil defense is out of scope); HVAC rows have blank unverified quantities and prices. VAT applies only to materials. No HR, financial claims, contracts or payments are changed. Export uses the existing RTL workbook helper; PDF uses a print-ready view. The setup SQL below was applied to the target database before rollout.

## دورة عروض الأسعار
- نموذج ثابت مستقل لكل شركة؛ معاينة النموذج الفارغ لا تنقل اسم العميل أو أسعار عرض سابق. تبقى بيانات دليل التكلفة الداخلية مرجعًا للتسعير وليست أسعارًا معتمدة.
- عرض رياح للسباكة والكهرباء: الحصر لوحدة واحدة، وتُحسب أسعار التخصصات من البنود المكتملة والمراجعة فقط. لا يدخل التكييف في العرض. يضرب سعر الوحدة في عدد الوحدات.
- عرض العظم والمخفي: السعر والكمية يبدأان فارغين في النماذج الجديدة، ولا إصدار قبل اكتمال الكميات والأسعار المطلوبة.
- حفظ الدراسة، ثم مراجعة العرض والأسعار، ثم اعتماد وإصدار. يعيد الخادم حساب الإجماليات من النسخة المحفوظة في نطاق الحساب والشركة، ويتحقق من رقم مراجعتها ومطابقتها قبل إصدار الرقم. يحتفظ سجل الإصدار ببيانات الاعتماد والنسخة الثابتة.
- الطباعة أو الحفظ PDF من السجل بعد الإصدار فقط؛ بعد حفظ PDF يمكن مشاركته باختيار الملف نفسه من زر إرسال PDF للعميل على الأجهزة التي تدعم مشاركة الملفات، وإلا يُرفق يدويًا.
- النماذج السابقة الصادرة والمسودات المحفوظة محفوظة بلا تعديل رجعي.

## سلة الأسعار المرجعية المنفصلة
- نافذة مستقلة تعرض الدليل المحمي الموجود في المنصة، مع البحث والتصفية حسب التخصص والمرحلة وحالة السعر. السعر الناقص لا يتحول إلى صفر.
- حدد بندًا أو عدة بنود وأضفها إلى السيناريو الحالي. تُنسخ أسعار المواد والأجور عند الاختيار؛ الكمية والمراجعة فارغتان، وأي تعديل على العرض لا يغير الدليل المركزي.
- تبدأ الدراسات الجديدة بعرض فارغ من سلة الأسعار، ويظل الحصر التفصيلي الأصلي محفوظًا ومتاحًا من خيار مصدر البنود. الدراسات السابقة لا تتغير تلقائيًا.
- يعرض سجل البنود المختارة الكمية، وسعر الوحدة، والإجمالي، والمراجعة، والاستبعاد والإزالة. يتم منع الازدواج بين البند المجمع وقطعه.
- العرض العام يتيح جميع تخصصات الدليل، وعرض رياح للسباكة والكهرباء يأخذ تخصصيه فقط؛ نموذج التكييف المخفي يأخذ بنود التكييف إلى ملحقه. نموذج العظم يحتفظ بطريقة التمتير وسعر المصنعية المستقل، لأن دليل السلة الحالي للأعمال الصحية والكهربائية والتكييف ولا يحتوي سعرًا موحدًا معتمدًا للعظم.
- الاعتماد يتطلب حفظ ومراجعة البنود المختارة، ويُعاد حساب المبلغ على الخادم من النسخة المحفوظة. لا تظهر في عرض العميل البنود غير المختارة أو المستبعدة.

## Imported supplier item prices
All imported source records are stored in a separate RLS protected Supabase table, not in public Git. The owner confirmed 6 meter pipes and VAT-exclusive source prices. Matched pieces and pipes feed all three residential estimates; pipes are converted to price per meter. Untouched previous catalogue values are refreshed, while manual changes and issued snapshots are preserved. The quote basket includes original source purchasing units plus engineering rows; linked source rates are checked before saving and issuance; quantity, labor, review workflow and quote scope remain independent. Ambiguous roll units, different brands and duplicate prices need manual confirmation. A separate reference linkage control supports conversion and updates of identical matching BOQ rows across studies.

## Navigation
In the authenticated HR sidebar, the التكاليف والأسعار group has two direct entries: حصر وتكاليف الفلل والشقق وعروض الأسعار and سلة أسعار الأصناف. Both use one mounted estimator workspace and its original access guard. Switching between the sidebar items or internal tabs preserves the selected company, study and in-memory draft; changing the company still loads the corresponding protected workspace.
