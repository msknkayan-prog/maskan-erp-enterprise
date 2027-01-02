// Ordered exactly as the residential estimating menu. A scope belongs to a draft, not to the price catalogue.
const residential=(prefix,types)=>[
 {key:prefix+'-plumbing',label:'سباكة',types,trades:['سباكة']},
 {key:prefix+'-electric',label:'كهرباء',types,trades:['كهرباء']},
 {key:prefix+'-mep',label:'سباكة وكهرباء',types,trades:['سباكة','كهرباء']},
 {key:prefix+'-structure-material',label:'عظم بالمواد',types,trades:['عظم'],manual:true},
 {key:prefix+'-structure-labor',label:'عظم بدون مواد',types,trades:['عظم'],manual:true,laborOnly:true}
];
export const serviceGroups=[
 {key:'villa',label:'الفلل السكنية',services:residential('villa',[3,0])},
 {key:'apartment',label:'الشقق السكنية',services:residential('apartment',[1,2])},
 {key:'hvac',label:'التكييف',services:[
  {key:'hvac-split',label:'عرض تكييف سبليت',types:[3,0,1,2],trades:['تكييف'],manual:true},
  {key:'hvac-concealed',label:'عرض تكييف مخفي',types:[3,0,1,2],trades:['تكييف']},
  {key:'hvac-package',label:'عرض باكيج',types:[3,0,1,2],trades:['تكييف'],manual:true}
 ]}
];
export function findMepService(key){for(const group of serviceGroups){const service=group.services.find(s=>s.key===key);if(service)return {...service,group:group.label,title:group.label+' — '+service.label};}return null;}
export const serviceAllowsTrade=(key,trade)=>!key||Boolean(findMepService(key)?.trades.includes(trade));
export const serviceAllowsBasket=key=>!findMepService(key)?.trades.includes('عظم');
export function serviceCatalog(key,catalog){const service=findMepService(key);return !service?catalog:service.manual?[]:catalog.filter(r=>service.trades.includes(r.trade));}
export function serviceType(key,type){const service=findMepService(key);return service?.types.includes(type)?type:service?.types[0]??type;}
export function serviceDraftRows(key){
 const service=findMepService(key);if(!service?.manual)return [];
 const structure=[
 ['تجهيز الموقع والحفر','م³'],['خرسانة النظافة','م³'],['حديد التسليح','طن'],['الخرسانة المسلحة للقواعد والميدات','م³'],['الأعمدة والجدران الخرسانية','م³'],['الأسقف والجسور','م³'],['الشدات والقوالب','م²'],['أعمال المباني والبلوك','م²'],['الاختبارات والإشراف','عدد']
 ];
 const labor=[['مصنعية الحفر والتجهيز','م³'],['مصنعية القواعد والميدات','م²'],['مصنعية الأعمدة والجدران','م²'],['مصنعية الأسقف والجسور','م²'],['مصنعية المباني والبلوك','م²'],['الإشراف والأعمال الإضافية','عدد']];
 const split=[['توريد مكيف سبليت جداري — الموديل والسعة حسب الحصر','عدد'],['تركيب وتشغيل مكيف سبليت','عدد'],['مواسير النحاس والعزل والتحكم','م.ط'],['تصريف التكثيف والاختبار','عدد']];
 const pack=[['توريد وحدة تكييف باكيج — الموديل والسعة حسب الحصر','عدد'],['تركيب وتشغيل وحدة الباكيج','عدد'],['مجاري الهواء والعزل','م²'],['مخارج الهواء والتحكم','عدد'],['الاختبار والتشغيل','عدد']];
 const rows=service.trades[0]==='عظم'?(service.laborOnly?labor:structure):key==='hvac-split'?split:pack;
 return rows.map(([name,unit],i)=>({code:'CUSTOM-'+key+'-'+(i+1),trade:service.trades[0],stage:i===0?'توريد':'تركيب',name,unit,material:service.laborOnly?0:'',labor:'',qty:['',0,0],basis:'حصر يدوي حسب المخططات؛ دون سعر افتراضي',excluded:false,reviewed:false,note:''}));
}
