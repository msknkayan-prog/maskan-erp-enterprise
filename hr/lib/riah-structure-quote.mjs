// Reusable commercial template from Riah's supplied labor-only quotation.
export const RIAH_QUOTE_KIND='riah-structure-labor';
export const RIAH_QUOTE_TITLE='عرض سعر مصنعية أعمال العظم بدون المواد';
export const isRiahCompany=company=>['رياح الإعمار','رياح الاعمار','شركة رياح الإعمار','شركة رياح الاعمار','شركة رياح الإعمار للمقاولات العامة','شركة رياح الاعمار للمقاولات العامة'].includes(String(company||'').trim());
export const riahMeasurements=[
 {key:'builtArea',label:'مسطحات أعمال العظم (الفاضي مليان، باستثناء البنود المنفصلة)',unit:'م²',factor:1},
 {key:'walls',label:'الأسوار',unit:'م.ط',factor:1},
 {key:'tanks',label:'الخزانات',unit:'م²',factor:1.5},
 {key:'cesspits',label:'البيارات',unit:'م²',factor:1.5},
 {key:'basements',label:'البدرومات',unit:'م²',factor:1.5},
 {key:'invertedBeams',label:'الجسور المقلوبة',unit:'م.ط',factor:1/3}
];
export const riahRules=[
 'تحسب الكميات بالمتر المربع، والأسوار بالمتر الطولي وبنفس السعر.',
 'يتم احتساب الفاضي مليان.',
 'الخزانات والبيارات والبدرومات تمتر مرة ونصف.',
 'الجسر المقلوب: كل ثلاثة أمتار طولية تحسب مترًا واحدًا وبنفس السعر.',
 'في حال المصعد خرسانة، يمتر المحيط في الارتفاع.',
 'أي تعديل أو إضافة عن المخططات يتم الاتفاق عليه وعلى سعره قبل التنفيذ، ويتم دفع قيمة التعديل قبل التنفيذ بعد الاتفاق على مبلغ التعديل.',
 'يتم التسليم وفق المواصفات المتفق عليها.'
];
export function newRiahQuote(){return {rate:'',vat:15,quantities:Object.fromEntries(riahMeasurements.map(x=>[x.key,''])),elevatorPerimeter:'',elevatorHeight:'',notes:''};}
const validNumber=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e8;
const optional=v=>v===''||validNumber(v);
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
export function riahDraftOK(q){return Boolean(q&&optional(q.rate)&&optional(q.vat)&&(q.vat===''||q.vat<=100)&&q.quantities&&riahMeasurements.every(x=>optional(q.quantities[x.key]))&&optional(q.elevatorPerimeter)&&optional(q.elevatorHeight)&&typeof q.notes==='string'&&q.notes.length<=800);}
export function riahQuoteError(q){if(!riahDraftOK(q))return 'راجع بيانات تسعير أعمال العظم.';if(!(q.rate>0))return 'أدخل سعر المصنعية للمتر.';if(q.vat==='')return 'أدخل نسبة ضريبة القيمة المضافة.';if((q.elevatorPerimeter>0)!==(q.elevatorHeight>0))return 'أدخل محيط المصعد وارتفاعه معًا أو اتركهما فارغين.';if(!riahTotals(q).hasQuantity)return 'أدخل كميات الأعمال قبل الاعتماد.';return '';}
export function riahTotals(q){
 const rate=validNumber(q?.rate)?q.rate:0,vatRate=validNumber(q?.vat)&&q.vat<=100?q.vat:0;
 const rows=riahMeasurements.map(x=>{const qty=validNumber(q?.quantities?.[x.key])?q.quantities[x.key]:0;return {...x,qty,billable:round(qty*x.factor),total:round(round(qty*x.factor)*rate)};});
 const perimeter=validNumber(q?.elevatorPerimeter)?q.elevatorPerimeter:0,height=validNumber(q?.elevatorHeight)?q.elevatorHeight:0,area=round(perimeter*height);
 rows.push({key:'elevator',label:'خرسانة المصعد',unit:'م²',factor:1,qty:area,billable:area,total:round(area*rate)});
 const hasQuantity=rows.some(r=>r.qty>0),billable=round(rows.reduce((n,r)=>n+r.billable,0)),pre=round(rows.reduce((n,r)=>n+r.total,0)),vat=round(pre*vatRate/100);
 return {rows,hasQuantity,billable,rate,vatRate,rateWithVat:round(rate*(1+vatRate/100)),pre,vat,post:round(pre+vat)};
}

