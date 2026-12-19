// Keep these version-two descriptors stable for saved reviews and printed copies.
export const departmentNames = {
 design:'المكتب الفني', administration:'الإدارة العامة', finishes:'قسم التشطيبات',
 fire:'قسم الدفاع المدني', hvac:'قسم التكييف', mep:'قسم السباكة والكهرباء',
 accounts:'قسم الحسابات', structure:'القسم الإنشائي', projects:'إدارة المشاريع',
 insulation:'أعمال العزل', surveying:'المساحة', purchasing:'المشتريات', other:'قسم غير مصنّف'
};
export function normalizeReviewText(value){
 return String(value||'').normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,'')
  .replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const aliases={
 design:['الفني','المكتب الهندسي','technical office'],administration:['الاداره','general administration'],
 finishes:['التشطيب','finishing'],fire:['الدفاع المدنى','انظمه الحريق','fire protection'],
 hvac:['التكييف والتبريد','التبريد والتكييف','التكيف','hvac'],mep:['سباكة وكهرباء','الكهرباء والسباكة','السباكة','الكهرباء','mep'],
 accounts:['المحاسبة','الادارة المالية','المالية','accounting'],structure:['الانشاءات','الانشائيه','الانشاء','الهيكل الانشائي','structural'],
 projects:['المشاريع'],insulation:['العزل'],surveying:['المساحه'],purchasing:['ادارة المشتريات']
};
const deptKey=name=>normalizeReviewText(name).replace(/^(?:القسم|قسم)\s+/,'').replace(/^(?:ال)/,'');
const lookup=new Map();
for(const [key,list] of Object.entries(aliases))
 for(const name of [departmentNames[key],...list])lookup.set(deptKey(name),key);
export const reviewDepartment=name=>lookup.get(deptKey(name))||'other';

/** Offer every defined department even if the selected company has no employee in it.
 * Preserve existing labels (including legacy aliases) because permissions may use exact names.
 */
export function departmentChoices(values=[],current=''){
 const existing=[...new Set([...values,current].map(v=>String(v||'').trim()).filter(Boolean))];
 const represented=new Set(existing.map(reviewDepartment));
 const defaults=Object.entries(departmentNames).filter(([key])=>key!=='other'&&!represented.has(key)).map(([,label])=>label);
 return [...new Set([...existing,...defaults])].sort((a,b)=>a.localeCompare(b,'ar'));
}


// Each row describes quality, delivery, compliance, records/resources and problem resolution.
const topics={
 design:['المخططات وحصر الكميات','المخططات والمستخلصات','المواصفات والإصدارات المعتمدة','سجل التغييرات والكميات','تعارضات المخططات والاستفسارات الفنية'],
 administration:['المعاملات والقرارات الإدارية','المعاملات ذات المهل المحددة','حدود الصلاحية وسرية المراسلات','السجلات ومحاضر القرارات','تعطل الإجراءات بين الإدارات'],
 finishes:['العينات وجودة التشطيب','تسليم البنود وفق تسلسل التشطيب','العينات والمواصفات واعتمادات المواد','استهلاك الخامات وقائمة الملاحظات','عيوب التشطيب والتداخل بين البنود'],
 fire:['أعمال أنظمة الإنذار والإطفاء','مراحل الفحص والتسليم','اشتراطات السلامة والمخططات المعتمدة','تقارير الفحص وسجل الملاحظات','ملاحظات الفحص والتنسيق مع التخصصات'],
 hvac:['أعمال مجاري الهواء والأنابيب والعزل','أعمال التركيب والتشغيل والتسليم','إجراءات السلامة وتعليمات المصنع','قراءات التشغيل وكميات المواد','تعارض المسارات وملاحظات التشغيل'],
 mep:['أعمال التمديدات والتوصيلات','أعمال التأسيس والاختبار','اشتراطات السلامة والمخططات المعتمدة','الكميات ونتائج الاختبارات','تعارض مسارات الشبكات'],
 accounts:['القيود والتسويات المحاسبية','الإقفال الدوري والمستحقات','صلاحيات الصرف ومستندات الإثبات','المطابقات وأرشفة المستندات','الفروق المحاسبية والبنود المعلّقة'],
 structure:['أعمال الشدات والتسليح والخرسانة','الاستلامات السابقة للصب','خطط الفحص والسلامة المعتمدة','الكميات ونتائج فحوص المواد','ملاحظات الاستلام والتعارض الإنشائي'],
 projects:['خطط التنفيذ ومخرجات المشاريع','المعالم الرئيسية للتسليم','مسارات الاعتماد وإدارة التغييرات','البرنامج والتكلفة وتقارير التقدم','معوقات التنفيذ بين المشاريع'],
 insulation:['تجهيز الأسطح واستمرارية العزل','مراحل التطبيق والفحص','النظام المعتمد واشتراطات السلامة','استهلاك المواد وتقارير الاختبار','عيوب العزل وملاحظات التسليم'],
 surveying:['الرفع والتوقيع المساحي','تسليم أعمال الرفع للموقع','المراجع ونقاط الضبط المعتمدة','سجلات الرصد والمعايرة','فروقات المناسيب والإحداثيات'],
 purchasing:['طلبات الشراء ومقارنة العروض','توريد المواد في الموعد','صلاحيات الشراء والاعتمادات','أوامر الشراء ومتابعة الموردين','نواقص التوريد وفروقات المواصفات'],
 other:['مخرجات المهام المسندة','المهام ذات المواعيد المحددة','إجراءات العمل المعتمدة','سجلات العمل والموارد','عوائق إنجاز المهام']
};
const specialty={
 electrical:['أعمال الكابلات واللوحات والتوصيلات','التمديدات والفحوص الكهربائية','إجراءات السلامة الكهربائية','سجلات الفحص وترقيم الدوائر','تعارض المسارات وملاحظات الفحص الكهربائي'],
 plumbing:['شبكات التغذية والصرف','تمديد الشبكات واختبارها','المواصفات وإجراءات السلامة المعتمدة','سجلات اختبارات الضغط والتسرب','تعارض المسارات وملاحظات التسرب']
};
const independent={
 guard:['تغطية نقطة الحراسة وضبط الدخول','استلام الوردية وتسليمها','إجراءات الدخول والإبلاغ المعتمدة','سجل الزوار والدوريات','الحوادث والملاحظات وإبلاغ المسؤول'],
 stores:['مطابقة المواد المستلمة والمصروفة','تجهيز أذونات التسليم','ضوابط الحفظ والصرف','بطاقات الصنف والجرد','الفروقات والتلفيات'],
 safety:['جولات التفتيش وتوثيق المخاطر','متابعة الإجراءات التصحيحية','إجراءات السلامة وتصاريح العمل','سجل التفتيش والتوعية','الحالات غير الآمنة وإغلاق الملاحظات'],
 drawing:['دقة الرسم والأبعاد والرموز','إصدار اللوحات في موعدها','قوالب الرسم والنسخ المعتمدة','ترقيم اللوحات وسجل المراجعات','تعارضات الرسم وملاحظات المهندس'],
 it:['دقة معالجة بلاغات التقنية','استجابة الدعم ضمن المهلة','إجراءات الوصول وحماية البيانات','سجل البلاغات والأصول','تكرار الأعطال والتصعيد'],
 commercial:['دقة العروض والتواصل مع العملاء','متابعة فرص البيع في مواعيدها','اعتمادات العروض والأسعار','سجل العملاء والمتابعات','اعتراضات العملاء وفرص التحسين'],
 people:['دقة معاملات وملفات الموظفين','إنجاز الاستحقاقات في موعدها','سرية البيانات وصلاحيات الاعتماد','أرشفة المعاملات وتتبعها','معوقات الخدمة الداخلية'],
 labor:['سلامة المناولة وجودة الأعمال المساندة','إنجاز مهام الوردية المسندة','تعليمات المشرف ومعدات الحماية','تسليم الأدوات والمواد بعد الاستخدام','التبليغ عن النقص والتلف'],
 accounting:topics.accounts, procurement:topics.purchasing, survey:topics.surveying
};
const roles=[
 ['safety',/سفتي|سيفتي|سلامه|\bhse\b/],['it',/تقنيه المعلومات|اي تي|نظم المعلومات|\bit\b/],['people',/الموارد البشريه|شؤون الموظفين/],
 ['guard',/حارس|حراسه|امن موقع|security guard/],['stores',/مستودع|مخزن|storekeeper/],['drawing',/رسام|drafts?man|drafter/],
 ['accounting',/محاسب|حسابات|استشارات ماليه|accountant/],['procurement',/مشتريات|شراء|buyer/],['commercial',/مبيعات|تسويق|sales/],
 ['survey',/مساح|survey/],['supervisor',/مشرف|مراقب|فورمان|foreman|supervisor/],['management',/مدير|رئيس|اداره المشاريع|manager/],
 ['engineer',/مهندس|مهنديس|engineer/],['technician',/فني|سباك|كهربائي|نجار|حداد|مبلط|دهان|صيان|technician/],
 ['labor',/عامل|عمال|مساعد|تحميل|تنزيل|helper/]
];
const roleTitles={safety:'السلامة المهنية',it:'الدعم التقني',people:'شؤون الموظفين',guard:'الحراسة',stores:'المستودعات',drawing:'الرسم الفني',accounting:'المحاسبة',procurement:'المشتريات',commercial:'المبيعات والتسويق',survey:'الأعمال المساحية',supervisor:'الإشراف',management:'الإدارة',engineer:'الهندسة',technician:'التنفيذ الفني',labor:'الأعمال المساندة',assigned:'المهام المكلّف بها'};
const verbs={
 engineer:['يتحقق من جودة','ينسّق مواعيد','يراجع المطابقة مع','يدقّق','يحلّل ويقترح معالجة لما يخص'],
 supervisor:['يفحص ميدانيًا','يوزّع العمل ويتابع تقدم','يتابع التزام الفريق بما يخص','يراجع مع الفريق','يرصد ويصعّد الملاحظات بشأن'],
 management:['يراجع مؤشرات جودة','يخطط ويتابع إنجاز','يتحقق من تطبيق','يراجع تقارير','يكلّف مسؤولًا بمعالجة ما يتعلق بـ'],
 technician:['ينفّذ وفق متطلبات','ينجز في الموعد ما يخص','يلتزم بما تقرره','يسجّل ما يخص','يعالج ضمن صلاحياته أو يبلّغ عن'],
 assigned:['يُظهر إتقانًا في','ينجز في الموعد ما يخص','يلتزم بالتعليمات المرتبطة بموضوع','يوثّق','يتابع أو يبلّغ المسؤول عن']
};
export const departmentWeights=[['quality','جودة المخرجات',20],['delivery','التنفيذ في الموعد',15],['compliance','السلامة والالتزام',10],['resources','ضبط الموارد والسجلات',10],['resolution','معالجة العوائق',5]];
export function jobContext(department,job){
 const title=normalizeReviewText(job);
 const role=roles.find(([,match])=>match.test(title))?.[0]||'assigned';
 let subjects=independent[role]||topics[department]||topics.other;
 if(department==='mep'&&!independent[role]){
  if(/كهرب|electri/.test(title))subjects=specialty.electrical;
  else if(/سباك|plumb/.test(title))subjects=specialty.plumbing;
 }
 if(role==='drawing'){
  const discipline=/كهرب|electri/.test(title)?'الكهربائية':/ميكاني|mechanic/.test(title)?'الميكانيكية':/معمار/.test(title)?'المعمارية':'الفنية';
  subjects=['رسومات اللوحات '+discipline+' وأبعادها ورموزها',...subjects.slice(1)];
 }
 const actions=verbs[role]||verbs.assigned;
 return {role,label:roleTitles[role],criteria:departmentWeights.map(([key,label,weight],i)=>({key,label,weight,group:'فني',guide:actions[i]+' '+subjects[i]+'.'}))};
}
export function departmentPermissionKey(department){return 'review_department_'+department+':view'}
