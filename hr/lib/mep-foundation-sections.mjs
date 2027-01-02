import {basketConflict} from './price-basket.mjs';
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
   {id:'upvc-storm',label:'صرف الأمطار والأسطح'},
   {id:'upvc-inspection',label:'غرف التفتيش والتوصيل الخارجي'},
   {id:'upvc-common',label:'مواد UPVC مشتركة — لم توزع'}]},
  {id:'ppr',label:'PPR — التغذية بالمياه',sections:[
   {id:'ppr-yard',label:'تمديدات الأحواش والمناور والحدائق'},
   {id:'ppr-grade',label:'التمديدات الأرضية والمدفونة'},
   {id:'ppr-riser',label:'الرايزرات'},
   ...floorSections('ppr-hung','المعلقة'),
   {id:'ppr-fixtures',label:'نقاط التغذية داخل الحمامات والمطابخ'},
   {id:'ppr-roof-tank',label:'سطح الملحق العلوي — الخزان'},
   {id:'ppr-roof-pump',label:'سطح الملحق العلوي — المضخة'},
   {id:'ppr-roof-network',label:'سطح الملحق العلوي — الشبكة'},
   {id:'ppr-roof-return',label:'سطح الملحق العلوي — الراجع'},
   {id:'ppr-roof-horizontal',label:'سطح الملحق العلوي — المواسير الأفقية'},
   {id:'ppr-common',label:'مواد PPR مشتركة — لم توزع'}]},
  {id:'pl-other',label:'تأسيس مكمل',sections:[
   {id:'pl-condensate',label:'صرف تكاثف التكييف'},
   {id:'pl-fixtures',label:'تأسيس نقاط الصحي والسيفون المخفي'},
   {id:'pl-other',label:'أعمال تأسيس مكملة أخرى'},
   {id:'pl-common',label:'مواد سباكة مشتركة — لم توزع'}]}
 ],
 'كهرباء':[
  {id:'el-conduits',label:'المواسير والعلب والتأسيس',sections:[
   {id:'el-grade',label:'الميدة / المسارات الأرضية'},
   {id:'el-riser',label:'الرايزرات ومسارات التغذية الرأسية'},
   ...floorSections('el-slab','الأسقف المدفونة'),
   ...floorSections('el-hung','الأسقف المعلقة'),
   {id:'el-wall-0',label:'الجدران — الأرضي'},{id:'el-wall-1',label:'الجدران — الأول'},{id:'el-wall-2',label:'الجدران — الملحق'},{id:'el-wall-3',label:'الجدران — القبو (إن وجد)'},
   {id:'el-yard',label:'الأحواش والواجهات والسطح'},
   {id:'el-conduit-common',label:'مواسير وعلب مشتركة — لم توزع'}]},
  {id:'el-wiring',label:'الأسلاك والكابلات',sections:[
   {id:'el-light',label:'دوائر الإنارة'},{id:'el-sockets',label:'دوائر الأفياش'},
   {id:'el-power',label:'القوى والأحمال الخاصة'},
   {id:'el-ac',label:'دوائر تغذية التكييف'},
   {id:'el-mechanical',label:'دوائر السخانات والمضخات'},{id:'el-feed',label:'التغذية الرئيسية والفرعية'},
   {id:'el-wire-common',label:'أسلاك وكابلات مشتركة — لم توزع'}]},
  {id:'el-protection',label:'اللوحات والحماية والتأريض',sections:[
   {id:'el-panels',label:'اللوحات والقواطع والحماية'},
   {id:'el-earth',label:'التأريض'},
   {id:'el-low',label:'مسارات التيار الخفيف (حسب النطاق)'},
   {id:'el-other',label:'أعمال تأسيس كهرباء أخرى'},
   {id:'el-common',label:'ملحقات كهرباء مشتركة — لم توزع'}]}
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
  const supply=/ppr|p-p-r|حراري|محبس عزل|خطوط المياه/.test(n),drain=/upvc|u-pvc|صرف|غراء pvc|منظف مواسير pvc/.test(n);
  if(supply&&drain)return 'pl-common';
  if(supply)return /رايزر|رايزرات|تغذية رأسية/.test(n)?'ppr-riser':'ppr-common';
  if(/(?:عمود|تهوية) (?:ال)?صرف|تهوية صرف/.test(n)||drain&&/رايزر/.test(n))return 'upvc-riser';
  if(/أمطار|مطر|صفاية سطح/.test(n))return 'upvc-storm';
  if(/غرف[ةه]? التفتيش|منهول|manhole/.test(n))return 'upvc-inspection';
  if(drain)return 'upvc-common';
  return 'pl-common';
 }
 if(row.trade==='كهرباء'){
  if(/تأريض|تاريض|بار أرضي/.test(n))return 'el-earth';
  if(/لوحة|لوحات|قاطع|قواطع|حماية تسرب|rcbo|spd/.test(n))return 'el-panels';
  if(/سلك.*إنارة/.test(n))return 'el-light';
  if(/سلك.*أفياش/.test(n))return 'el-sockets';
  if(/(?:سلك|كابل).*تكييف/.test(n))return 'el-ac';
  if(/(?:سلك|كابل).*(?:سخان|مضخة|دينمو)/.test(n))return 'el-mechanical';
  if(/كابل تغذية/.test(n))return 'el-feed';
  if(/سلك.*قوى|سلك.*أحمال خاصة/.test(n))return 'el-power';
  if(/اتصالات|داتا|تيار خفيف/.test(n))return 'el-low';
  if(/سلك|أسلاك|كابل|كابلات/.test(n))return 'el-wire-common';
  if(/ماسور|مواسير|علبة|علب|خرطوم|قسام|جلبة|كونكتور/.test(n))return 'el-conduit-common';
  return 'el-common';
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
 const current=foundationShares(row);if(row.foundationShares&&current[target]===1)return row;
 return {...row,foundationShares:{[target]:1},reviewed:false};
}
// Move a quantity without creating a new price line; a change of aggregate quantity scales the shares.
export function moveFoundationQuantity(row,from,to,value){
 const parts=foundationParts(row),total=foundationQuantity(row),q=round(Number(value));
 if(from===to||!foundationSections(row.trade).some(s=>s.id===to)||!(total>0)||!Number.isFinite(q)||q<=0||q>(parts[from]||0)+1e-9)return row;
 parts[from]=Math.max(0,round(parts[from]-q));parts[to]=round((parts[to]||0)+q);
 const entries=Object.entries(parts).filter(([,v])=>v>0),sum=entries.reduce((s,[,v])=>s+v,0);
 if(!(sum>0))return row;
 return {...row,foundationShares:Object.fromEntries(entries.map(([k,v])=>[k,v/sum])),reviewed:false};
}
const shared=new Set(['upvc-common','ppr-common','pl-common','el-conduit-common','el-wire-common','el-common']);
export const FOUNDATION_UNALLOCATED='needs-allocation';
export const isSharedFoundationSection=section=>shared.has(section);
export const activeFoundationCost=c=>c.qty>0||c.status==='غير مكتمل';
export function foundationFilterShare(row,filter){
 const shares=foundationShares(row);
 return filter===FOUNDATION_UNALLOCATED?Object.entries(shares).reduce((n,[k,v])=>n+(shared.has(k)?v:0),0):filter==='all'?1:shares[filter]||0;
}
export function foundationFilterQuantity(row,filter){
 const parts=foundationParts(row);
 return filter===FOUNDATION_UNALLOCATED?round(Object.entries(parts).reduce((n,[k,v])=>n+(shared.has(k)?v:0),0)):filter==='all'?foundationQuantity(row):parts[filter]||0;
}
export function foundationNeedsAllocation(row,cost){return isFoundationRow(row)&&activeFoundationCost(cost)&&foundationFilterShare(row,FOUNDATION_UNALLOCATED)>0;}
const pendingCost=c=>c.status==='غير مكتمل'||c.status==='يحتاج مراجعة';
const zeroSection=()=>({count:0,active:0,pending:0,material:0,labor:0,total:0});
export function foundationBreakdown(rows,cost){
 const map={};for(const r of rows){if(!isFoundationRow(r))continue;const c=cost(r);for(const [key,share] of Object.entries(foundationShares(r))){
  const a=map[key]||zeroSection();a.count++;if(activeFoundationCost(c))a.active++;if(pendingCost(c))a.pending++;
  a.material+=c.material*share;a.labor+=c.labor*share;a.total+=c.total*share;map[key]=a;
 }}
 return map;
}
export function foundationRollup(rows,cost){
 const out={active:0,unallocated:0,pending:0,material:0,labor:0,total:0,unallocatedCost:0,percent:0};
 for(const r of rows){if(!isFoundationRow(r))continue;const c=cost(r);
  out.material+=c.material;out.labor+=c.labor;out.total+=c.total;
  if(activeFoundationCost(c)){out.active++;if(pendingCost(c))out.pending++;if(foundationNeedsAllocation(r,c)){out.unallocated++;out.unallocatedCost+=c.total*foundationFilterShare(r,FOUNDATION_UNALLOCATED);}}
 }
 out.percent=out.active?Math.round((out.active-out.unallocated)/out.active*100):0;
 return out;
}
// Internal estimation report only; official quotations retain their existing layouts.
export function foundationReport(rows,cost,trade){
 const selected=rows.filter(r=>r.trade===trade&&isFoundationRow(r)),bySection=foundationBreakdown(selected,cost),rollup=foundationRollup(selected,cost);
 const summary=[['المجموعة','القسم','بنود منطبقة / تحتاج حصرًا','مواد (ر.س)','أجور (ر.س)','الإجمالي قبل الضريبة','بنود تحتاج مراجعة','توزيع']];
 const details=[['المجموعة','القسم','الكود','الصنف','الوصف / المواصفات','الوحدة','كمية القسم','مواد / وحدة','أجور / وحدة','إجمالي المواد','إجمالي الأجور','إجمالي القسم قبل الضريبة','حالة التسعير','حالة التوزيع','ملاحظات']];
 for(const g of foundationGroups(trade))for(const section of g.sections){
  const a=bySection[section.id]||zeroSection();
  summary.push([g.label,section.label,a.active,a.material,a.labor,a.total,a.pending,isSharedFoundationSection(section.id)?'مشترك / يحتاج توزيع':'محدد']);
  for(const r of selected){const c=cost(r),share=foundationFilterShare(r,section.id);if(!share||!activeFoundationCost(c))continue;
   const q=foundationFilterQuantity(r,section.id);
   details.push([g.label,section.label,r.code,r.name,r.description||'',r.unit,(!q&&c.status==='غير مكتمل')?'':q,r.material??'',r.labor??'',c.material*share,c.labor*share,c.total*share,c.status,isSharedFoundationSection(section.id)?'يحتاج توزيع':'محدد',r.note||'']);
  }
 }
 summary.push(['إجمالي التأسيس','دون تكرار الأصناف',rollup.active,rollup.material,rollup.labor,rollup.total,rollup.pending,rollup.unallocated+' بند يتطلب توزيعًا']);
 return {summary,details,rollup};
}

export function foundationSectionText(row){
 const sections=new Map(foundationSections(row.trade).map(s=>[s.id,s.label]));
 return Object.entries(foundationParts(row)).map(([k,q])=>sections.get(k)+(Object.keys(foundationShares(row)).length>1?' ('+q+')':'')).join('؛ ');
}

// Suggestions are catalogue references or existing lines, never new chargeable entries.
export function foundationCandidateLists(rows,catalog,allItems,trade,search=''){
 const groups=foundationGroups(trade),out=Object.fromEntries(groups.flatMap(g=>g.sections.map(x=>[x.id,[]]))),query=String(search||'').trim().toLowerCase();
 const matches=r=>isFoundationRow(r)&&r.trade===trade&&(!query||[r.code,r.name,r.description,r.basis,r.unit].join(' ').toLowerCase().includes(query));
 const seen=[];
 const candidates=[...rows.filter(r=>matches(r)&&!r.excluded&&!r.detailMode).map(row=>({row,existing:true})),
 ...catalog.filter(r=>matches(r)&&!basketConflict(allItems,r)).map(row=>({row,existing:false}))];
 for(const c of candidates){
  const r=c.row;
  if(seen.some(v=>v.code===r.code||r.basketId!==undefined&&v.basketId===r.basketId))continue;
  seen.push(r);
  const suggested=defaultFoundationSection(r),group=groups.find(g=>g.sections.some(x=>x.id===suggested));
  if(!group)continue;
  // Generic materials may be needed in sibling installation locations. Specific items stay in their own section.
  const targets=isSharedFoundationSection(suggested)?group.sections:group.sections.filter(x=>x.id===suggested);
  const shares=c.existing?foundationShares(r):{};
  for(const target of targets){if(!Object.hasOwn(shares,target.id))out[target.id].push(c);}
 }
 return out;
}
// Table-only layout: an allocated item keeps one stored price line. Potential rows are read-only until chosen.
export function foundationTableLayout(rows,trade,active='all',view){
 const sections=foundationGroups(trade),result=[];
 for(const [gi,group] of sections.entries()){
  const included=group.sections.filter(s=>active==='all'||(active===FOUNDATION_UNALLOCATED?isSharedFoundationSection(s.id):s.id===active));if(!included.length)continue;
  const groupOpen=view?.groups?.[group.id]??true;
  result.push({kind:'group',group,open:groupOpen,included});
  if(!groupOpen)continue;
  for(const [si,section] of included.entries()){
   const actual=rows.filter(row=>isFoundationRow(row)&&Object.hasOwn(foundationShares(row),section.id)),candidates=view?.candidates?.[section.id]||[];
   const open=view?(view.sections?.[section.id]??(active===section.id||Boolean(view.autoOpen&&(actual.length||candidates.length))||(active==='all'&&gi===0&&si===0))):true;
   result.push({kind:'section',section,group,open,actualCount:actual.length,potentialCount:candidates.length});
   if(!open)continue;
   for(const row of actual)result.push({kind:'item',row,section:section.id});
   if(candidates.length){
    const limit=view?.limits?.[section.id]||6;
    result.push({kind:'potential-heading',section,group,count:candidates.length});
    for(const candidate of candidates.slice(0,limit))result.push({kind:'potential',candidate,section});
    if(candidates.length>limit)result.push({kind:'potential-more',section,remaining:candidates.length-limit});
   }else if(view&&!actual.length)result.push({kind:'section-empty',section});
  }
 }
 for(const row of rows)if(!isFoundationRow(row))result.push({kind:'item',row,section:null});
 return result;
}
