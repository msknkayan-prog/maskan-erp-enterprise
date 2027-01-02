// Sections represent installation locations, not separate stock items or extra charges.
const floorLabels=['سقف الأرضي','سقف الأول','سقف الملحق','سقف القبو (إن وجد)'];
const floorSections=(prefix,label)=>floorLabels.map((floor,i)=>({id:prefix+'-'+i,label:label+' — '+floor}));
const groups={
 'سباكة':[
  {id:'upvc',label:'UPVC — الصرف',sections:[
   {id:'upvc-grade',label:'الميدة / الصرف تحت الأرض'},
   {id:'upvc-riser',label:'الرايزرات — الصرف والتهوية'},
   ...floorSections('upvc-buried','المدفونة'),...floorSections('upvc-hung','المعلقة'),
   {id:'upvc-yard',label:'الأحواش والصرف الخارجي'},
   {id:'upvc-common',label:'مواد UPVC مشتركة — لم توزع'}]},
  {id:'ppr',label:'PPR — التغذية بالمياه',sections:[
   {id:'ppr-yard',label:'تمديدات الأحواش والمناور والحدائق'},
   {id:'ppr-riser',label:'الرايزرات'},
   ...floorSections('ppr-hung','المعلقة'),
   {id:'ppr-roof-tank',label:'سطح الملحق العلوي — الخزان'},
   {id:'ppr-roof-pump',label:'سطح الملحق العلوي — المضخة'},
   {id:'ppr-roof-network',label:'سطح الملحق العلوي — الشبكة'},
   {id:'ppr-roof-return',label:'سطح الملحق العلوي — الراجع'},
   {id:'ppr-roof-horizontal',label:'سطح الملحق العلوي — المواسير الأفقية'},
   {id:'ppr-common',label:'مواد PPR مشتركة — لم توزع'}]},
  {id:'pl-other',label:'تأسيس مكمل',sections:[
   {id:'pl-condensate',label:'صرف تكاثف التكييف'},
   {id:'pl-fixtures',label:'تأسيس نقاط الصحي والسيفون المخفي'},
   {id:'pl-other',label:'أخرى / مواد مشتركة'}]}
 ],
 'كهرباء':[
  {id:'el-conduits',label:'المواسير والعلب والتأسيس',sections:[
   {id:'el-grade',label:'الميدة / المسارات الأرضية'},
   {id:'el-riser',label:'الرايزرات ومسارات التغذية الرأسية'},
   ...floorSections('el-slab','الأسقف المدفونة'),
   ...floorSections('el-hung','الأسقف المعلقة'),
   {id:'el-wall-0',label:'الجدران — الأرضي'},{id:'el-wall-1',label:'الجدران — الأول'},{id:'el-wall-2',label:'الجدران — الملحق'},
   {id:'el-yard',label:'الأحواش والواجهات والسطح'},
   {id:'el-conduit-common',label:'مواسير وعلب مشتركة — لم توزع'}]},
  {id:'el-wiring',label:'الأسلاك والكابلات',sections:[
   {id:'el-light',label:'دوائر الإنارة'},{id:'el-sockets',label:'دوائر الأفياش'},
   {id:'el-power',label:'القوى والأحمال الخاصة'},{id:'el-feed',label:'التغذية الرئيسية والفرعية'},
   {id:'el-wire-common',label:'أسلاك وكابلات مشتركة — لم توزع'}]},
  {id:'el-protection',label:'اللوحات والحماية والتأريض',sections:[
   {id:'el-panels',label:'اللوحات والقواطع والحماية'},
   {id:'el-earth',label:'التأريض'},
   {id:'el-low',label:'مسارات التيار الخفيف (حسب النطاق)'},
   {id:'el-other',label:'أخرى وملحقات مشتركة'}]}
 ]
};
export const foundationGroups=trade=>groups[trade]||[];
export const foundationSections=trade=>foundationGroups(trade).flatMap(g=>g.sections.map(s=>({...s,group:g.label})));
export const isFoundationRow=row=>row?.stage==='تأسيس'&&foundationGroups(row.trade).length>0;
export function defaultFoundationSection(row){
 const n=String(row.name||'').toLowerCase();
 if(row.trade==='سباكة'){
  if(/تكاثف|تكثيف/.test(n))return 'pl-condensate';
  if(/سيفون مخفي|شاسيه|نقاط الصحي/.test(n))return 'pl-fixtures';
  if(/(?:عمود|تهوية) (?:ال)?صرف|تهوية صرف|رايزر/.test(n))return 'upvc-riser';
  if(/أمطار|مطر|صفاية سطح/.test(n))return 'upvc-yard';
  if(/upvc|u-pvc|صرف|غراء pvc|منظف مواسير pvc/.test(n))return 'upvc-common';
  if(/ppr|p-p-r|حراري|محبس عزل|خطوط المياه/.test(n))return 'ppr-common';
  return 'pl-other';
 }
 if(row.trade==='كهرباء'){
  if(/تأريض|تاريض|بار أرضي/.test(n))return 'el-earth';
  if(/لوحة|لوحات|قاطع|قواطع|حماية تسرب|rcbo|spd/.test(n))return 'el-panels';
  if(/كابل تغذية/.test(n))return 'el-feed';
  if(/سلك.*إنارة/.test(n))return 'el-light';
  if(/سلك.*أفياش/.test(n))return 'el-sockets';
  if(/سلك.*قوى|سلك.*أحمال خاصة/.test(n))return 'el-power';
  if(/سلك|أسلاك|كابل|كابلات/.test(n))return 'el-wire-common';
  if(/ماسور|مواسير|علبة|علب|خرطوم|قسام|جلبة|كونكتور/.test(n))return 'el-conduit-common';
  if(/اتصالات|داتا|تيار خفيف/.test(n))return 'el-low';
  return 'el-other';
 }
 return '';
}
const round=n=>Math.round(n*1e6)/1e6;
export function foundationQuantity(row){return (row.qty||[]).reduce((s,n)=>s+(Number.isFinite(Number(n))?Math.max(0,Number(n)):0),0);}
export function validFoundationShares(row){
 if(row.foundationShares===undefined)return true;
 if(!isFoundationRow(row)||!row.foundationShares||Array.isArray(row.foundationShares)||typeof row.foundationShares!=='object')return false;
 const keys=new Set(foundationSections(row.trade).map(s=>s.id)),pairs=Object.entries(row.foundationShares);
 return pairs.length>0&&pairs.every(([k,v])=>keys.has(k)&&typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1)&&Math.abs(pairs.reduce((s,[,v])=>s+v,0)-1)<1e-8;
}
export function foundationShares(row){
 if(!isFoundationRow(row))return {};
 return row.foundationShares&&validFoundationShares(row)?row.foundationShares:{[defaultFoundationSection(row)]:1};
}
export function foundationParts(row){
 const pairs=Object.entries(foundationShares(row)),total=foundationQuantity(row);let remaining=total;
 return Object.fromEntries(pairs.map(([k,v],i)=>{const q=i===pairs.length-1?remaining:Math.min(remaining,round(total*v));remaining=round(remaining-q);return [k,q];}));
}
export function assignFoundation(row,target){
 if(!isFoundationRow(row)||!foundationSections(row.trade).some(s=>s.id===target))return row;
 return {...row,foundationShares:{[target]:1},reviewed:false};
}
// Move a quantity without creating a new price line; a change of aggregate quantity scales the shares.
export function moveFoundationQuantity(row,from,to,value){
 const parts=foundationParts(row),total=foundationQuantity(row),q=Number(value);
 if(from===to||!foundationSections(row.trade).some(s=>s.id===to)||!(total>0)||!Number.isFinite(q)||q<=0||q>(parts[from]||0)+1e-9)return row;
 parts[from]=Math.max(0,round(parts[from]-q));parts[to]=round((parts[to]||0)+q);
 const entries=Object.entries(parts).filter(([,v])=>v>0),sum=entries.reduce((s,[,v])=>s+v,0);
 return {...row,foundationShares:Object.fromEntries(entries.map(([k,v])=>[k,v/sum])),reviewed:false};
}
export function foundationBreakdown(rows,cost){
 const map={};for(const r of rows){if(!isFoundationRow(r))continue;const c=cost(r);for(const [key,share] of Object.entries(foundationShares(r))){const a=map[key]||{count:0,total:0};a.count++;a.total+=c.total*share;map[key]=a;}}
 return map;
}
export function foundationSectionText(row){
 const sections=new Map(foundationSections(row.trade).map(s=>[s.id,s.label]));
 return Object.entries(foundationParts(row)).map(([k,q])=>sections.get(k)+(Object.keys(foundationShares(row)).length>1?' ('+q+')':'')).join('؛ ');
}
