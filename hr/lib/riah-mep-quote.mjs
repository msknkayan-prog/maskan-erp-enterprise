// Fixed commercial plumbing and electrical quotation, with materials.
// Customer-specific quote values are entered by an authorized user, not embedded in source.
export const RIAH_MEP_KIND='riah-mep-materials';
export const RIAH_MEP_TITLE='عرض سعر سباكة وكهرباء - شامل المواد';
export const RIAH_MEP_VALIDITY=15;
export const riahMepTerms=['العرض صالح لمدة 15 يومًا من تاريخ الإصدار.','يتم التسليم وفق المواصفات المتفق عليها.','العرض غير شامل ضريبة القيمة المضافة.'];
export function newRiahMepQuote(){return {plumbingPrice:'',electricPrice:'',count:'',attention:'إدارة قسم المشتريات',unit:'شقة'};}
const optionalAmount=v=>v===''||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e8&&Math.abs(v*100-Math.round(v*100))<.0001;
const str=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\r\n]/.test(v);
export function riahMepDraftOK(q){return Boolean(q&&optionalAmount(q.plumbingPrice)&&optionalAmount(q.electricPrice)&&(q.count===''||Number.isSafeInteger(q.count)&&q.count>0&&q.count<=100000)&&str(q.attention,100)&&['شقة','فيلا','فيلا سكنية (دور)','وحدة'].includes(q.unit));}
export function riahMepQuoteError(q){if(!riahMepDraftOK(q))return 'راجع بيانات التسعير وعدد الوحدات.';if(q.plumbingPrice===''||q.electricPrice===''||q.plumbingPrice<=0||q.electricPrice<=0)return 'أدخل سعري السباكة والكهرباء شامل المواد.';if(!q.count)return 'أدخل عدد الوحدات.';if(!q.attention.trim())return 'أدخل الجهة الموجه إليها العرض.';return '';}
const cents=v=>optionalAmount(v)&&v!==''?Math.round(v*100):0;
export function riahMepTotals(q){const pl=cents(q?.plumbingPrice),el=cents(q?.electricPrice),count=Number.isSafeInteger(q?.count)&&q.count>0&&q.count<=100000?q.count:0;return {plumbing:pl/100,electric:el/100,unitTotal:(pl+el)/100,count,pre:(pl+el)*count/100};}

