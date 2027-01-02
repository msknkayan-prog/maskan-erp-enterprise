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
const scopeDefinitions=[{suffix:'foundation',label:'تأسيس فقط',workScope:'foundation'},{suffix:'supply-install',label:'توريد وتركيب',workScope:'supply-install'}];
const hasScopedWork=service=>service.trades.includes('سباكة')||service.trades.includes('كهرباء')||service.trades.includes('تكييف');
const scopedServices=(group,service)=>hasScopedWork(service)?scopeDefinitions.map(scope=>{
 const complete=scope.workScope==='supply-install'&&service.trades.some(t=>t==='سباكة'||t==='كهرباء');
 const label=complete?'تأسيس وتوريد وتركيب':scope.label;
 return {...service,key:service.key+'-'+scope.suffix,baseKey:service.key,workScope:complete?'complete':scope.workScope,label,group:group.label,title:group.label+' — '+service.label+' — '+label};
}):[];

// Keep original service IDs and full-scope studies intact. The choices below create separate studies.
export function serviceScopeOptions(key){for(const group of serviceGroups){const parent=group.services.find(s=>s.key===key);if(parent)return scopedServices(group,parent);}return [];}
export function findMepService(key){
 for(const group of serviceGroups){
  const service=group.services.find(s=>s.key===key);
  if(service)return {...service,group:group.label,title:group.label+' — '+service.label};
  for(const parent of group.services){const child=scopedServices(group,parent).find(s=>s.key===key);if(child)return child;}
 }
 return null;
}
export const serviceAllowsTrade=(key,trade)=>!key||Boolean(findMepService(key)?.trades.includes(trade));
export const serviceAllowsBasket=key=>!findMepService(key)?.laborOnly;
export function serviceAllowsRow(key,row){
 const service=findMepService(key);
 if(!service)return !key;
 if(!service.trades.includes(row.trade))return false;
 if(service.workScope==='foundation')return row.stage==='تأسيس'||row.stage==='تركيب'&&(row.trade==='سباكة'&&row.code==='CUSTOM-EXEC-PLUMBING'||row.trade==='كهرباء'&&row.code==='CUSTOM-EXEC-ELECTRIC');
 if(service.workScope==='supply-install')return row.stage!=='تأسيس';
 return true;
}
export function serviceCatalog(key,catalog){
 const service=findMepService(key);if(!service)return catalog;if(service.manual)return [];
 const selected=catalog.filter(r=>serviceAllowsRow(key,r));if(!service.workScope)return selected;
 const codes=new Set(selected.map(r=>r.code)),splitParents=new Set(catalog.filter(r=>r.componentOf&&codes.has(r.componentOf)&&!codes.has(r.code)).map(r=>r.componentOf));
 return selected.map(r=>{
  if(r.componentOf&&!codes.has(r.componentOf)){
   const {componentOf,...item}=r;
   return {...item,sourceParent:componentOf,basis:[r.basis,'قطعة من مرحلة مستقلة؛ راجع عدم تضمين قيمتها في سعر البند المجمع '+componentOf].filter(Boolean).join(' | ')};
  }
  return splitParents.has(r.code)?{...r,basis:[r.basis,'راجع استبعاد قيمة القطع المسعرة في نطاق التوريد والتركيب من السعر المجمع'].filter(Boolean).join(' | ')}:r;
 });
}
export function serviceType(key,type){const service=findMepService(key);return service?.types.includes(type)?type:service?.types[0]??type;}
export function serviceDraftRows(key){
 const service=findMepService(key);if(!service?.manual)return [];
 const structure=[
 ['تجهيز الموقع والحفر','م³'],['خرسانة النظافة','م³'],['حديد التسليح','طن'],['الخرسانة المسلحة للقواعد والميدات','م³'],['الأعمدة والجدران الخرسانية','م³'],['الأسقف والجسور','م³'],['الشدات والقوالب','م²'],['أعمال المباني والبلوك','م²'],['الاختبارات والإشراف','عدد']
 ];
 const labor=[['مصنعية الحفر والتجهيز','م³'],['مصنعية القواعد والميدات','م²'],['مصنعية الأعمدة والجدران','م²'],['مصنعية الأسقف والجسور','م²'],['مصنعية المباني والبلوك','م²'],['الإشراف والأعمال الإضافية','عدد']];
 const split=[['توريد مكيف سبليت جداري — الموديل والسعة حسب الحصر','عدد'],['تركيب وتشغيل مكيف سبليت','عدد'],['مواسير النحاس والعزل والتحكم','م.ط'],['تصريف التكثيف والاختبار','عدد']];
 const pack=[['توريد وحدة تكييف باكيج — الموديل والسعة حسب الحصر','عدد'],['تركيب وتشغيل وحدة الباكيج','عدد'],['مجاري الهواء والعزل','م²'],['مخارج الهواء والتحكم','عدد'],['الاختبار والتشغيل','عدد']];
 const base=service.baseKey||key;
 const splitFoundation=[['تمديد مواسير حماية ومسارات النحاس','م.ط'],['تمديد النحاس حسب قطر المخطط','م.ط'],['عزل مواسير النحاس والملحقات','م.ط'],['سليفات وفتحات عبور مسارات التكييف','عدد'],['تمديدات الإشارة والتحكم','م.ط'],['تأسيس الحوامل والقواعد حسب المخطط','عدد']];
 const packageFoundation=[['تجهيز المسارات وفتحات عبور مجاري الهواء','عدد'],['حوامل وتعليقات الدكت ومساراته','عدد'],['تأسيس قواعد وحوامل وحدة الباكيج','عدد'],['تمديدات الإشارة والتحكم حسب المخطط','م.ط']];
 const rows=service.trades[0]==='عظم'?(service.laborOnly?labor:structure):service.workScope==='foundation'?(base==='hvac-split'?splitFoundation:packageFoundation):base==='hvac-split'?(service.workScope==='supply-install'?[split[0],split[1],['اختبار وتشغيل مكيف سبليت','عدد']]:split):pack;
 return rows.map(([name,unit],i)=>({code:'CUSTOM-'+key+'-'+(i+1),trade:service.trades[0],stage:service.workScope==='foundation'?'تأسيس':i===0?'توريد':'تركيب',name,unit,material:service.laborOnly?0:'',labor:'',qty:['',0,0],basis:'حصر يدوي حسب المخططات؛ دون سعر افتراضي',excluded:false,reviewed:false,note:''}));
}

