// Customer-facing quotation template; based on the supplied Modern Standards form.
// Historic project, signature, quantities and unit rates are intentionally not copied.
export const HVAC_QUOTE_KIND='concealed-hvac';
export const hvacGroups=['المكيفات المخفية','أعمال مجاري الهواء (الدكت)','المكيفات الكاسيت (اختياري)','المكيفات السبلت الجدارية (اختياري)','أعمال إضافية'];
export const hvacSectionTitles=['أجهزة التكييف المخفي','أعمال مجاري الهواء','فتحات مخارج الهواء','الثرموستات','مدة التنفيذ والإشعار','الضمان','الأعمال التي لا يشملها العرض','مواصفات التأسيس والتمديد'];
const descriptions=[
'توريد وتركيب وتشغيل نظام التكييف المركزي المنفصل المخفي، من الماركة والسعات والموديلات الموضحة في ملحق الأسعار. يتكون من وحدة داخلية فوق الأسقف المستعارة ووحدة خارجية تضم الضاغط والملف الخارجي والمروحة.',
'تصنيع وتوريد وتركيب مجاري الهواء من الصاج المجلفن المقاوم للصدأ (سابك)، وفق المقاسات والسماكات المعتمدة ومتطلبات ASHRAE وSMACNA للمشروع.\nعزل مجاري الهواء الداخلية بالصوف الزجاجي بسماكة بوصة وكثافة 24 كجم/م³، مغطى برقائق الألمنيوم.\nعزل داخلي للمجاري الرئيسية لمسافة 1.5 م من اتصالها بالوحدة، بسماكة بوصة.\nوصلات مرنة مانعة للاهتزاز؛ تعاليق بأسياخ مسننة 10 مم مقاومة للصدأ، بمسافات لا تتجاوز مترين (1.5 م للمجاري الكبيرة).\nدنابر للتحكم بتدفق الهواء وإحكام الفواصل لمنع التسرب. قواعد مطاطية مناسبة أسفل الوحدة الخارجية.',
'توريد وتركيب مخارج ومآخذ الهواء الراجع من الألمنيوم باللون الأبيض القابلة للضبط اليدوي، بالأبعاد المعتمدة في المخططات.',
'توريد وتركيب أجهزة التحكم في درجة الحرارة للوحدات المشمولة بالعرض.',
'تنفيذ الأعمال خلال شهر من التعاقد واستلام الدفعة الأولى واعتماد المخططات وتسليم الموقع جاهزًا، أو حسب الاتفاق.\nالإشعار قبل الدهان وتمديد النحاس بأسبوع، وقبل أعمال الدكت بأسبوع، وقبل طلب الأجهزة بأسبوعين أو حسب الوكيل، وقبل توريد مخارج الهواء وفق جاهزية أعمال الجبس.',
'ضمان الأجهزة حسب الوكيل المعتمد وشروطه (سنتان على الجهاز وخمس سنوات على الضاغط وفق النموذج المرجعي، بعد تأكيد الموديل). ضمان أعمال التركيب لمدة سنة من التشغيل. لا يشمل الأضرار الناتجة عن الأعمال الإنشائية أو سوء الاستخدام أو الكوارث الطبيعية.',
'مصدر الكهرباء والقواطع المناسبة للأجهزة وفق الأحمال والموديلات؛ مصدر الكهرباء والإنارة لمعدات التنفيذ؛ الأعمال المدنية والقواعد الخرسانية والفتحات والتكسير والتشطيبات واللياسة والدهانات والفريمات الخشبية.',
'مواسير نحاس مولر أمريكي، مع عزل مطاطي وشريط عازل، وتمديد الكهرباء بين الوحدتين والتحكم داخل مجاري بلاستيكية مخفية، وإغلاق نهاياتها لمنع الانسداد أو تسرب المياه. النحاس الإضافي وفق سعر المتر الوارد في جدول الأسعار عند الاتفاق.'
];
function row(group,description,unit='عدد'){return {group,description,unit,quantity:'',unitPrice:''};}
export function newHvacQuote(){return {brand:'GREE',vat:15,sections:[...descriptions],payments:[{label:'عند توقيع العقد لتركيب الدكت',percent:30},{label:'عند طلب توريد الوحدات الداخلية',percent:30},{label:'عند طلب الوحدات الخارجية',percent:30},{label:'بعد التسليم النهائي',percent:10}],rows:[
...[[60000,5],[48000,4],[36000,3],[24000,2]].map(([btu,ton])=>row(0,'توريد وتركيب مكيف مخفي حار / بارد سعة '+btu+' وحدة تبريد ('+ton+' طن)')),
row(1,'توريد وتركيب الدكت من صاج سابك وفق SMACNA شامل الربط والتشغيل لمكيفات 5 و4 طن'),
row(1,'توريد وتركيب الدكت من صاج سابك وفق SMACNA شامل الربط والتشغيل لمكيفات 3 و2 طن'),
...[[24000,2],[18000,1.5]].map(([btu,ton])=>row(2,'توريد وتركيب مكيف كاسيت حار / بارد سعة '+btu+' وحدة تبريد ('+ton+' طن)')),
...[12000,18000,24000,30000,36000].map(btu=>row(3,'توريد وتركيب مكيف سبلت جداري حار / بارد سعة '+btu+' وحدة تبريد')),
row(4,'تمديد نحاس إضافي للمكيف المخفي','متر طولي'),row(4,'تمديد نحاس إضافي للمكيف السبلت','متر طولي')
]};}
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e8;
const string=(v,max)=>typeof v==='string'&&v.length<=max;
export function hvacLineTotal(row){return positive(row.quantity)&&positive(row.unitPrice)?round(row.quantity*row.unitPrice):0;}
export function hvacTotals(q){const rows=Array.isArray(q?.rows)?q.rows:[];const groups=hvacGroups.map((name,group)=>({name,group,pre:round(rows.filter(r=>r.group===group).reduce((v,r)=>v+hvacLineTotal(r),0))}));const pre=round(groups.reduce((n,g)=>n+g.pre,0)),vat=round(pre*(positive(q?.vat)?q.vat:0)/100);return {pre,vat,post:round(pre+vat),groups,active:rows.filter(r=>r.quantity>0).length};}
export function hvacDraftOK(q){return Boolean(q&&string(q.brand,100)&&positive(q.vat)&&q.vat<=100&&Array.isArray(q.sections)&&q.sections.length===8&&q.sections.every(v=>string(v,4000))&&Array.isArray(q.payments)&&q.payments.length===4&&q.payments.every(p=>p&&string(p.label,300)&&positive(p.percent)&&p.percent<=100)&&Array.isArray(q.rows)&&q.rows.length>0&&q.rows.length<=80&&q.rows.every(r=>r&&Number.isInteger(r.group)&&r.group>=0&&r.group<hvacGroups.length&&string(r.description,1000)&&string(r.unit,60)&&(r.quantity===''||positive(r.quantity))&&(r.unitPrice===''||positive(r.unitPrice))));}
export function hvacQuoteError(q){if(!hvacDraftOK(q))return 'راجع بيانات القالب والأسعار والضريبة.';if(!q.brand.trim())return 'أدخل ماركة الأجهزة.';if(q.sections.some(x=>!x.trim()))return 'راجع المواصفات الفنية وشروط العرض.';if(q.payments.some(p=>!p.label.trim())||round(q.payments.reduce((n,p)=>n+p.percent,0))!==100)return 'يجب أن يكون مجموع نسب الدفعات 100%.';if(!q.rows.some(r=>r.quantity>0&&r.group===0))return 'أدخل كمية جهاز مخفي واحد على الأقل.';if(q.rows.some(r=>r.quantity>0&&(!r.description.trim()||!r.unit.trim()||!(r.unitPrice>0))))return 'أكمل وصف ووحدة وسعر جميع البنود ذات الكمية.';return '';}

