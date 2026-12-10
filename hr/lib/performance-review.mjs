import {departmentNames,jobContext,reviewDepartment} from './department-review.mjs';
// Version 1 is immutable so historical evaluations keep their original criteria and weights.
export const profiles={site:'التنفيذ والإشراف الميداني',technical:'المكتب الفني والهندسة',office:'الوظائف الإدارية والمساندة'};
export const stages={new:'لم يبدأ',draft:'مسودة',projects_review:'بانتظار اعتماد إدارة المشاريع',approved:'معتمد'};
// Pending records from the earlier HR/GM route enter the same projects inbox.
export function reviewState(state){
 return ['hr_review','gm_review'].includes(state)?'projects_review':state;
}
export function reviewWorkflowRights(user,employeeId,assigned,review,can){
 const state=reviewState(review?.status);
 const own=user.employee_id===employeeId;
 const edit=!own&&can.edit&&(!state?can.create:state==='draft');
 const sender=review?.endorsements?.manager;
 const sentByUser=sender?.actor_id
  ?sender.actor_id===user.userId
  :Boolean(sender?.name&&[user.username,user.displayName,user.email].includes(sender.name));
 return {
  edit,
  submit:edit&&assigned&&['project_manager','projects_director'].includes(user.role),
  projects:state==='projects_review'&&!own&&!sentByUser&&user.role==='projects_director'&&can.approve,
  print:can.print
 };
}
const staffSigners=[['employee','اطّلاع الموظف'],['manager','تقييم المدير المسؤول']];
export function reviewSigners(review){
 const signed=review?.endorsements||{};
 if(review?.status==='approved'&&!signed.projects)return [...staffSigners,['hr','مراجعة شؤون الموظفين'],['gm','اعتماد المدير العام']];
 const signers=[...staffSigners];
 if(signed.hr)signers.push(['hr','مراجعة شؤون الموظفين السابقة']);
 return [...signers,['projects','الاعتماد النهائي · إدارة المشاريع']];
}
export const scale=['','يحتاج إلى تحسين جوهري','دون المتوقع','يحقق التوقعات','يتجاوز التوقعات','أداء متميز'];
const technical=[
 ['quality','جودة المخرجات',20,'مطابقة الأعمال للمخططات والمواصفات وتقليل إعادة التنفيذ.','دقة المخططات والحصر والمستندات المعتمدة وتقليل المراجعات التصحيحية.','دقة المعاملات والسجلات واكتمالها من أول مراجعة.'],
 ['delivery','الالتزام بخطة العمل',15,'تحقيق المستهدف الأسبوعي وتوثيق أسباب الانحراف عن البرنامج.','تسليم المخططات والمستخلصات والردود الفنية وفق مواعيدها.','إنجاز المعاملات ضمن المهل المتفق عليها ومتابعة المتأخرات.'],
 ['compliance','السلامة والالتزام بالإجراءات',10,'تطبيق تعليمات السلامة وفحص المخاطر والإبلاغ عنها قبل بدء النشاط.','مراعاة متطلبات السلامة والكود وضبط إصدارات الوثائق الفنية.','اتباع إجراءات الاعتماد وحماية بيانات الشركة والموظفين.'],
 ['resources','ضبط الموارد والتوثيق',10,'تقليل هدر المواد وتوثيق الكميات والعمالة والمعدات المستخدمة.','توثيق التغييرات وربط الكميات بالتكلفة ومراجعة تعارض التخصصات.','تنظيم المستندات وضبط استخدام الوقت والموارد وإمكان تتبع المعاملة.'],
 ['resolution','حل المشكلات',5,'تشخيص العوائق الميدانية واقتراح إجراء قابل للتنفيذ ومتابعة أثره.','تحليل الاستفسارات الفنية وتقديم بدائل موثقة قابلة للتنفيذ.','معالجة أسباب تعطل المعاملة واقتراح تحسين يمنع تكرارها.']
];
const conduct=[
 ['accountability','تحمّل المسؤولية والانضباط',10,'يفي بالتزاماته ويبلّغ عن العوائق مبكرًا ويتابع إغلاق المهام.'],
 ['teamwork','التعاون بين الفرق',10,'ينسّق مع الموقع والمكتب والإدارات الأخرى ويسلّم الأعمال بوضوح.'],
 ['communication','التواصل المهني',10,'يقدّم تقارير دقيقة في وقتها ويصغي للملاحظات ويتعامل باحترام.'],
 ['learning','المبادرة والتطوير',10,'يطبّق التغذية الراجعة ويقترح تحسينًا يمكن التحقق من أثره.']
];
export function criteria(profile,job=''){
 if(Object.hasOwn(departmentNames,profile)){
  const behavior=conduct.map(([key,label,weight,guide])=>({key,label,weight,guide,group:'سلوكي'}));
  return [...jobContext(profile,job).criteria,...behavior];
 }
 const index={site:3,technical:4,office:5}[profile];
 return [...technical.map(row=>({key:row[0],label:row[1],weight:row[2],guide:row[index],group:'فني'})),...conduct.map(([key,label,weight,guide])=>({key,label,weight,guide,group:'سلوكي'}))];
}
export const currentPeriod=day=>day.slice(0,4)+(day.slice(5,7)<='06'?'-H1':'-H2');
export function periodBounds(period){
 if(!/^20\d\d-H[12]$/.test(period))return null;
 const year=period.slice(0,4),first=period.endsWith('1');
 return {start:year+(first?'-01-01':'-07-01'),end:year+(first?'-06-30':'-12-31'),label:(first?'يناير – يونيو ':'يوليو – ديسمبر ')+year};
}
export const reviewRoles=['admin','hr','project_manager','projects_director'];
export const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export const noteFields={evidence:'شواهد الأداء خلال الفترة',strengths:'نقاط القوة',goal:'هدف تطوير للدورة المقبلة',measure:'مؤشر النجاح المستهدف',owner:'مسؤول المتابعة',employee_comment:'تعليق الموظف عند المناقشة'};
export const emptyReview=()=>({profile:'site',scores:{},evidence:'',strengths:'',goal:'',measure:'',owner:'',due:'',employee_comment:''});
export const departmentNotes={duties:'المهام الفعلية خلال الدورة',...noteFields,work_support:'عوائق بيئة العمل والدعم المطلوب'};
export const fieldsFor=form=>form.rubric===2?departmentNotes:noteFields;
export function departmentForm(employee){
 return {...emptyReview(),rubric:2,profile:reviewDepartment(employee.department),job:employee.job||'',duties:'',work_support:''};
}
export function results(form){
 let technical=0,behavioral=0,answered=0;
 for(const c of criteria(form.profile,form.job)){
  const score=form.scores?.[c.key];
  if(!Number.isInteger(score)||score<1||score>5)continue;
  answered++;
  if(c.group==='فني')technical+=score*c.weight/5;else behavioral+=score*c.weight/5;
 }
 return {answered,technical,behavioral,total:answered===9?technical+behavioral:null};
}
export function validateForm(raw,complete=false){
 const current=raw?.rubric===2;
 if(!raw||!Object.hasOwn(current?departmentNames:profiles,raw.profile)||!raw.scores||typeof raw.scores!=='object'||Array.isArray(raw.scores))throw Error('اختر مسار التقييم وراجع الدرجات.');
 const form=emptyReview();form.profile=raw.profile;
 if(current){
  if(typeof raw.job!=='string')throw Error('حدّث بيانات المسمى الوظيفي.');
  Object.assign(form,{rubric:2,job:raw.job});
 }
 for(const c of criteria(raw.profile,raw.job)){
  const value=raw.scores[c.key];
  if(value==null||value==='')continue;
  if(!Number.isInteger(value)||value<1||value>5)throw Error('درجة كل معيار عدد صحيح من ١ إلى ٥.');
  form.scores[c.key]=value;
 }
 for(const [key,label] of Object.entries(fieldsFor(form))){
  if(raw[key]!=null&&typeof raw[key]!=='string')throw Error('راجع حقل '+label);
  form[key]=(raw[key]||'').trim();
  if(form[key].length>600)throw Error('الحد الأقصى لكل ملاحظة ٦٠٠ حرف.');
 }
 form.due=raw.due||'';
 if(form.due&&!validDate(form.due))throw Error('أدخل تاريخ متابعة صحيحًا.');
 if(complete&&current&&!form.duties)throw Error('دوّن المهام الفعلية التي كُلّف بها الموظف خلال هذه الدورة.');
 if(complete&&(results(form).total===null||['evidence','goal','measure','owner','due'].some(key=>!form[key])))throw Error('أكمل الدرجات التسع وشواهد الأداء والهدف ومؤشر النجاح ومسؤول المتابعة وتاريخها قبل الإرسال.');
 return form;
}
