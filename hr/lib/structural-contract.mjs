export const STRUCTURAL_COMPANY='مسكن الكيان';
export const projectFields=[['NUMBER','رقم العقد'],['DATE','تاريخ العقد (ميلادي)'],['SIGN_CITY','مدينة التوقيع'],['PROJECT','اسم المشروع'],['TYPE','نوع المبنى'],['CITY','مدينة المشروع'],['DISTRICT','الحي'],['LICENSE','رقم الرخصة'],['PLAN','رقم المخطط'],['PLOT','رقم القطعة / القطع'],['SCOPE','المباني ونطاق التنفيذ']];
export const partyFields=[['FIRST','اسم الطرف الأول (المكلّف بالمواد)'],['FIRST_CR','سجل الطرف الأول'],['FIRST_ADDRESS','عنوان الطرف الأول'],['FIRST_REP','ممثل الطرف الأول'],['SECOND','اسم الطرف الثاني (مقاول المصنعية)'],['SECOND_CR','سجل الطرف الثاني'],['SECOND_ADDRESS','عنوان الطرف الثاني'],['SECOND_REP','ممثل الطرف الثاني']];
export const numericFields=[['rate','سعر المصنعية للمتر (ر.س)',0.01,'0.01'],['area','المساحة التقديرية وفق قواعد التمتير (م²)',0.01,'0.01'],['duration','مدة التنفيذ (أشهر)',1,'1'],['penalty','غرامة التأخير (ر.س/يوم)',0,'0.01'],['maxPenalty','حد الغرامة (%)',0,'0.01'],['payDays','مهلة صرف الدفعة (أيام)',1,'1'],['startDays','مهلة بدء العمل (أيام)',1,'1'],['stopDays','الانقطاع المسموح قبل سحب العمل (أيام)',1,'1']];
const desc=[
'عند الانتهاء من صب اللبشة','بعد صب جدران وأعمدة القبو وجدران الخزان الأرضي والرقاب','بعد صب الميدة وبناء بلوك حماية العزل','عند الانتهاء من صب الأرضيات داخل الميدة وسقف الخزان الأرضي والبيارة','بعد صب أعمدة الدور الأرضي','بعد صب سقف الدور الأرضي','بعد صب أعمدة الدور الأول','بعد صب سقف الدور الأول','بعد صب سقف الملحق','الانتهاء من المباني للدور الأرضي','الانتهاء من المباني للدور الأول','الانتهاء من المباني للملحق العلوي','عند الانتهاء من كافة الأعمال والتمتير النهائي على الطبيعة'];
export function initialStructuralContract(project={},issuer={}){
 const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Riyadh',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date());
 return {NUMBER:'',DATE:date,SIGN_CITY:'',PROJECT:project.name||'',TYPE:'',CITY:'',DISTRICT:'',LICENSE:'',PLAN:'',PLOT:'',SCOPE:'',FIRST:issuer.officialName||'شركة مسكن الكيان للمقاولات العامة',FIRST_CR:issuer.commercialRegistration||'',FIRST_ADDRESS:'',FIRST_REP:'',SECOND:'',SECOND_CR:'',SECOND_ADDRESS:'',SECOND_REP:'',TAX_TERMS:'',rate:'110',area:'',duration:'3',penalty:'1500',maxPenalty:'10',payDays:'15',startDays:'3',stopDays:'',payments:desc.map((description,i)=>({description,percent:i<4?'7':'8'}))};
}
function number(v,label,max,integer=false,min=0){
 const s=String(v??'').trim();
 if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error('أدخل '+label+' برقم صحيح دون فواصل.');
 const n=Number(s);
 if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))throw Error('راجع '+label+'.');
 return n;
}
const fmt=n=>new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);
export function structuralTotals(f){
 const rate=number(f.rate,'سعر المتر',1000000,false,.01),area=number(f.area,'المساحة التقديرية',1000000,false,.01);
 const estimate=Math.round(rate*area*100);
 if(!Number.isSafeInteger(estimate)||estimate>100000000000)throw Error('القيمة التقديرية تتجاوز الحد المسموح.');
 if(!Array.isArray(f.payments)||f.payments.length!==13)throw Error('يلزم 13 مرحلة في هذا القالب.');
 const points=f.payments.map(p=>Math.round(number(p.percent,'نسبة المرحلة',100)*100));
 const pctSum=points.reduce((a,b)=>a+b,0);
 if(pctSum!==10000)throw Error('يجب أن يكون مجموع نسب الدفعات 100%.');
 // Allocate exactly in halalas and give residual to the largest fractional remainders.
 const amounts=points.map(p=>Math.floor(estimate*p/10000));
 const order=points.map((p,i)=>({i,remainder:estimate*p%10000})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
 const residual=estimate-amounts.reduce((a,b)=>a+b,0);
 for(let i=0;i<residual;i++) amounts[order[i].i]++;
 return {estimate,amounts,display:{estimate:fmt(estimate),amounts:amounts.map(fmt),rate:fmt(Math.round(rate*100)),area:fmt(Math.round(area*100))}};
}
function clean(v,label){
 const s=String(v??'').trim();
 if(!s||s.length>500||/[\u0000-\u001F\u007F]/.test(s)||/\{\{|\}\}/.test(s))throw Error('راجع حقل '+label+'.');
 return s;
}
export function structuralValues(f){
 const t=structuralTotals(f),v={};
 for(const [k,label] of [...projectFields,...partyFields,['TAX_TERMS','اتفاق الضريبة']])v[k]=clean(f[k],label);
 v.RATE=t.display.rate;v.AREA=t.display.area;v.ESTIMATE=t.display.estimate;
 v.DURATION=String(number(f.duration,'مدة التنفيذ',120,true,1));
 v.PENALTY=fmt(Math.round(number(f.penalty,'غرامة التأخير',1000000)*100));
 v.MAX_PENALTY=String(number(f.maxPenalty,'الحد الأقصى للغرامة',100));
 v.PAY_DAYS=String(number(f.payDays,'مهلة صرف المستخلص',365,true,1));
 v.START_DAYS=String(number(f.startDays,'مهلة بدء العمل',365,true,1));
 v.STOP_DAYS=String(number(f.stopDays,'مدة الانقطاع',365,true,1));
 for(let i=0;i<13;i++){v['DESC'+(i+1)]=clean(f.payments[i].description,'مرحلة '+(i+1));v['PCT'+(i+1)]=number(f.payments[i].percent,'نسبة المرحلة',100)+'%';v['AMT'+(i+1)]=t.display.amounts[i];}
 return v;
}
