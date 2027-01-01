export const HVAC_COMPANY='المعايير العصرية';
const fmt=n=>new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);
const numeric=(v,max,integer=false)=>{const s=String(v??'').trim();if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error('أدخل القيم الرقمية بدون فواصل، وبحد أقصى منزلتين عشريتين.');const n=Number(s);if(!Number.isFinite(n)||n<0||n>max||(integer&&!Number.isInteger(n)))throw Error('قيمة رقمية خارج النطاق المسموح.');return n;};
export const textFields=[
 ['PROJECT','اسم المشروع'],['CITY','مدينة المشروع'],['DISTRICT','حي المشروع'],['NUMBER','رقم العقد'],['HIJRI','التاريخ الهجري (يوم/شهر/سنة)'],['DATE','التاريخ الميلادي (يوم/شهر/سنة)'],['QUOTE_DATE','تاريخ عرض السعر'],['SYSTEM','نوع نظام التكييف'],
 ['CLIENT','اسم الطرف الأول'],['CLIENT_TYPE','النوع القانوني للطرف الأول'],['CLIENT_CR','رقم المنشأة الموحد للطرف الأول'],['CLIENT_CITY','مدينة إصدار السجل'],['CLIENT_ADDRESS','عنوان الطرف الأول'],['CLIENT_EMAIL','بريد الطرف الأول'],['CLIENT_REP','ممثل الطرف الأول'],['CLIENT_ID','هوية ممثل الطرف الأول'],['CLIENT_ROLE','صفة ممثل الطرف الأول'],
 ['ISSUER_CR','رقم المنشأة الموحد للمعايير العصرية'],['ISSUER_ADDRESS','عنوان الطرف الثاني'],['ISSUER_EMAIL','بريد الطرف الثاني'],['ISSUER_REP','ممثل الطرف الثاني'],['ISSUER_ID','هوية ممثل الطرف الثاني'],['ISSUER_ROLE','صفة ممثل الطرف الثاني'],['IBAN','آيبان حساب المعايير العصرية'],
 ['WORDS','إجمالي العقد شامل الضريبة كتابةً'],['COURTS','المحاكم المختصة']
];
export const numericFields=[['net','قيمة العقد قبل الضريبة (ر.س)'],['vatRate','نسبة ضريبة القيمة المضافة (%)'],['duration','مدة التنفيذ (يومًا)'],['recovery','استرداد الدفعة المقدمة (%)'],['retention','حجز ضمان حسن التنفيذ (%)'],['paymentWindow','مهلة صرف المستخلص (أيام عمل)'],['warranty','ضمان التركيب (سنوات)'],['penalty','غرامة التأخير اليومية (%)'],['penaltyMax','الحد الأقصى للغرامة (%)']];
export function initialContract(project={},issuer={}){
 const today=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Riyadh',day:'numeric',month:'numeric',year:'numeric'}).format(new Date());
 return {PROJECT:project.name||'',CLIENT:project.client||'',CITY:'',DISTRICT:'',NUMBER:'',DATE:today,HIJRI:'',QUOTE_DATE:'',SYSTEM:'',CLIENT_TYPE:'',CLIENT_CITY:'',CLIENT_ADDRESS:'',CLIENT_CR:'',CLIENT_EMAIL:'',CLIENT_REP:'',CLIENT_ID:'',CLIENT_ROLE:'',ISSUER_CR:issuer.commercialRegistration||'',ISSUER_ADDRESS:'',ISSUER_EMAIL:'',ISSUER_REP:'',ISSUER_ID:'',ISSUER_ROLE:'',IBAN:'',WORDS:'',COURTS:'محاكم مدينة الرياض',net:'',vatRate:'15',duration:'60',recovery:'10',retention:'10',paymentWindow:'45',warranty:'5',penalty:'1',penaltyMax:'10',payments:[
 {description:'عند توقيع العقد لتركيب الدكت',days:'10',percent:'30'},
 {description:'عند طلب توريد الوحدات الداخلية',days:'20',percent:'30'},
 {description:'عند طلب الوحدات الخارجية',days:'20',percent:'30'},
 {description:'بعد التسليم النهائي',days:'10',percent:'10'}]};
}
export function contractTotals(form){
 const net=Math.round(numeric(form.net,1000000000)*100),rate=Math.round(numeric(form.vatRate,100)*100);
 if(net<=0)throw Error('قيمة العقد يجب أن تكون أكبر من صفر.');
 const vat=Math.round(net*rate/10000),total=net+vat;
 if(!Array.isArray(form.payments)||form.payments.length!==4)throw Error('يلزم جدول من أربع دفعات حسب القالب.');
 const portions=form.payments.map(p=>Math.round(numeric(p.percent,100)*100));
 if(portions.reduce((a,b)=>a+b,0)!==10000)throw Error('مجموع نسب الدفعات يجب أن يساوي 100%.');
 // Allocate halalas using largest remainder, so amounts add up exactly and none is negative.
 const amounts=portions.map(p=>Math.floor(total*p/10000)),residual=total-amounts.reduce((a,b)=>a+b,0);
 const order=portions.map((p,i)=>({i,remainder:total*p%10000})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
 for(let i=0;i<residual;i++)amounts[order[i].i]++;
 return {net,vat,total,amounts,display:{net:fmt(net),vat:fmt(vat),total:fmt(total),amounts:amounts.map(fmt)}};
}
const clean=(v,label)=>{const s=String(v??'').trim();if(!s||s.length>500||/[\u0000-\u001F\u007F]/.test(s)||/\{\{|\}\}/.test(s))throw Error('راجع حقل '+label+'.');return s;};
const days=(v,max=3650)=>numeric(v,max,true);
const pct=v=>numeric(v,100).toString();
export function contractValues(form){
 const t=contractTotals(form),out={};for(const [key,label] of textFields)out[key]=clean(form[key],label);
 const duration=days(form.duration);if(!duration)throw Error('مدة التنفيذ يجب أن تكون أكبر من صفر.');
 const paymentDays=form.payments.map(p=>days(p.days));
 if(paymentDays.reduce((a,b)=>a+b,0)!==duration)throw Error('مجموع أيام جدول الدفعات يجب أن يطابق مدة التنفيذ.');
 const pMax=numeric(form.penaltyMax,100),penalty=numeric(form.penalty,100);if(penalty>pMax)throw Error('غرامة اليوم تتجاوز الحد الأقصى.');
 const payWindow=days(form.paymentWindow),warranty=days(form.warranty,100);if(!payWindow||!warranty)throw Error('حدد مهلة صرف المستخلص ومدة الضمان.');
 Object.assign(out,{NET:t.display.net,VAT:t.display.vat,TOTAL:t.display.total,VAT_RATE:pct(form.vatRate)+'%',DURATION:'إجمالي عدد أيام العقد: '+duration+' يومًا',DURATION_NUM_WORD:duration+')',ADVANCE_NUM_WORD:pct(form.payments[0].percent)+'%)',RECOVERY:'('+pct(form.recovery)+'%)',RETENTION_CLAUSE:'('+pct(form.retention)+'%) من قيمة الأعمال',PAYMENT_WINDOW:'('+payWindow+')',WARRANTY_CLAUSE:'('+warranty+') سنة',PENALTY:'('+penalty+'%)',PENALTY_MAX:'('+pMax+'%)'});
 for(let i=0;i<4;i++){out['DESC'+(i+1)]=clean(form.payments[i].description,'وصف الدفعة '+(i+1));out['DAY'+(i+1)]=paymentDays[i]+' يومًا';out['PCT'+(i+1)]=pct(form.payments[i].percent)+'%';out['AMT'+(i+1)]=t.display.amounts[i]+' ر.س';}
 return out;
}
const escapeXml=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
export function fillContractXml(xml,values){
 const used=new Set();
 const result=xml.replace(/\{\{([A-Z0-9_]+)\}\}/g,(_,key)=>{if(!Object.hasOwn(values,key))throw Error('حقل غير معروف في نموذج العقد: '+key);used.add(key);return escapeXml(values[key]);});
 if(used.size!==Object.keys(values).length||/\{\{[A-Z0-9_]+\}\}/.test(result))throw Error('حقول القالب غير متوافقة؛ لم يتم إنشاء العقد.');
 return result;
}
