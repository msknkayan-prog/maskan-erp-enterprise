import {validWastePercent,wastePercent,materialRateWithWaste} from './mep-waste.mjs';
import {customerOptions,customerMatchesQuery,canonicalCustomerName,customerNameKey} from './customer-names.mjs';
import {validFoundationShares,foundationSectionText,isFoundationRow,foundationSections,assignFoundation,setFoundationSectionQuantity,foundationCandidateRelation} from './mep-foundation-sections.mjs';
import {findMepService,serviceType,serviceCatalog,serviceDraftRows,serviceAllowsTrade,serviceAllowsRow} from './mep-service-navigation.mjs';
import {basketSelectionOK,basketKindAccepts,basketConflict,catalogueQuoteRow,MAX_QUOTE_LINES} from './price-basket.mjs';
import {applyStudyPricingEdits,validStudyReferenceOverride} from './mep-price-basket.mjs';
import {RIAH_MEP_KIND,riahMepTotals,riahMepQuoteError,riahMepDraftOK,newRiahMepQuote} from './riah-mep-quote.mjs';
import {RIAH_QUOTE_KIND,riahTotals,riahQuoteError,riahDraftOK,newRiahQuote,isRiahCompany} from './riah-structure-quote.mjs';
import {HVAC_QUOTE_KIND,hvacTotals,hvacQuoteError,newHvacQuote} from './concealed-hvac-quote.mjs';
// Imported from تسعير_السباكة_والكهرباء_للفيلا_والشقق.xlsx (revision 1, 31-12-2026).
export const templates=[
{title:'فيلا سكنية',area:500,basement:0,baths:9,rooms:'',zones:['الدور الأرضي','الدور الأول','الملحق'],description:'3 حمامات أرضي، 4 أول، 2 ملحق؛ إجمالي 500 م².'},
{title:'شقة دون قبو',area:150,basement:0,baths:3,rooms:3,zones:['الشقة'],description:'150 م² افتراضية؛ 3 غرف وصالة ومطبخ و3 حمامات.'},
{title:'شقة مع قبو',area:150,basement:75,baths:3,rooms:3,zones:['الشقة','القبو'],description:'150 م² للشقة + 75 م² للقبو؛ 3 حمامات بالشقة، دون حمام إضافي بالقبو.'},
{title:'فيلا سكنية (دور)',area:'',basement:0,baths:'',rooms:'',zones:['الدور'],manualQuantities:true,description:'حدد مساحة الدور وعدد الغرف والحمامات، وأدخل الكميات حسب الحصر الفعلي.'}];
export const scopeDefault='توريد المواد المحددة + تكلفة الفنيين والمساعدين + الإشراف الهندسي الداخلي. لا ربح أو احتياطي أو مصاريف عامة. لا تشمل الحفر والتكسير والترميم والعزل المائي والغاز والمصاعد ورسوم العدادات  أو أعمال الدفاع المدني. يشمل التكييف التأسيس والتوريد والتركيب والاختبار؛ راجع التداخل مع السباكة والكهرباء.';
export const notesDefault='الكميات والأسعار تقديرية وتحتاج اعتماد الحصر والفواتير. ضريبة مشتريات المواد فقط (الأجور الداخلية دون ضريبة). تأكيد توافق السيفون المخفي والكرسي، موديل الخزان 3000 لتر، ومقاطع الأسلاك والأحمال حسب المخططات. بيانات التكييف غير المسعرة تحتاج حصرًا وتكلفة فعلية؛ مرجع البنود مواصفات أرجان فاليرا، وليست كميات ذلك المشروع مكررة على نماذجنا.';
export const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
export const number=v=>v===''||v===null||v===undefined||!Number.isFinite(Number(v))?null:Math.max(0,Number(v));
export const money=v=>(Math.round((Number(v)||0)*100+1e-7)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export const trades=['سباكة','كهرباء','تكييف'];
export const estimateTrades=[...trades,'عظم','أخرى'];
export const phases=['مواد التأسيس','مواد التشطيب والتوريد','التركيب والعمالة','الاختبار والإشراف'];
export function phaseOf(r){if(r.stage==='تأسيس')return phases[0];if(['تشطيب','توريد','قبو إضافي'].includes(r.stage))return phases[1];if(['تركيب','عمالة'].includes(r.stage))return phases[2];if(['اختبار','إشراف هندسي'].includes(r.stage))return phases[3];return r.labor>0&&!r.material?phases[2]:phases[1];}
export function sortItems(items){return [...items].sort((a,b)=>estimateTrades.indexOf(a.trade)-estimateTrades.indexOf(b.trade)||phases.indexOf(phaseOf(a))-phases.indexOf(phaseOf(b))||a.code.localeCompare(b.code,'en',{numeric:true}));}
export function catalogRow(r,index){return {code:r.code,trade:r.trade,stage:r.stage,name:r.name,unit:r.unit,material:r.material,labor:r.labor,basis:r.basis,qty:templates[index].manualQuantities?['',0,0]:[...r.qty[index]],...(r.componentOf?{componentOf:r.componentOf}:{}),...(r.sourceParent?{sourceParent:r.sourceParent}:{}),...(r.basketId!==undefined?{basketId:r.basketId,basketUnits:r.basketUnits,basketTaxBasis:r.basketTaxBasis}:{}),excluded:false,reviewed:false,note:''};}
// A takeoff mode is independent of the quote's source and of the selected trade.
export const takeoffMode=s=>s?.takeoffMode==='manual'?'manual':'template';
// Change only the editing mode. Do not regenerate quantities, remove rows or alter the offer reference.
export function switchTakeoffMode(s,mode,catalog=[],company=''){
 if(!s||!['template','manual'].includes(mode)||takeoffMode(s)===mode)return s;
 if(mode==='manual')return {...s,takeoffMode:'manual',manualTakeoffConverted:true};
 const {manualTakeoffConverted,...rest}=s;
 // Only a genuinely empty manual study requires seeding. All existing data stays as entered.
 const items=s.items.length?s.items:(s.serviceKey?makeServiceScenario(s.serviceKey,s.type,catalog,company,'template'):makeScenario(s.type,s.title,catalog,'template')).items.map(r=>({...r,qty:['',0,0],reviewed:false}));
 return items.length?{...rest,takeoffMode:'template',items}:s;
}
export const convertTakeoffToManual=s=>switchTakeoffMode(s,'manual');
export function isFixedTakeoffRow(s,r){
 if(takeoffMode(s)==='manual')return false;
 if(r.templateFixed===true)return true;
 // Existing scoped presets for structure / HVAC were created with CUSTOM codes.
 if(findMepService(s.serviceKey)?.manual&&r.code.startsWith('CUSTOM-'+s.serviceKey+'-'))return true;
 return !r.addedFromBasket&&!r.code.startsWith('CUSTOM-')&&!r.code.startsWith('SRC-');
}
export function makeScenario(index=0,name='',catalog=[],mode){const t=templates[index],manual=mode==='manual',fixed=mode==='template';return {id:id(),title:name||t.title,type:index,area:t.area,basement:t.basement,baths:t.baths,rooms:t.rooms,vat:15,scope:scopeDefault,notes:notesDefault,...(manual||fixed?{takeoffMode:mode}:{}),items:manual?[]:sortItems(catalog.map(r=>({...catalogRow(r,index),...(fixed?{templateFixed:true}:{})})))};}
export function makeServiceScenario(key,index,catalog=[],company='',mode='template'){
 const service=findMepService(key);if(!service)throw Error('نوع عرض غير صالح');
 const type=serviceType(key,index),s=makeScenario(type,service.title+(templates[type].manualQuantities?' — دور واحد':''),serviceCatalog(key,catalog),mode);
 s.serviceKey=key;s.scope='نطاق العرض: '+service.title+'. حسب البنود والكميات المعتمدة.';s.notes='الكميات والأسعار حسب الحصر الفعلي والمراجعة قبل الاعتماد.';
 if(service.manual&&mode!=='manual')s.items=serviceDraftRows(key).map(r=>({...r,templateFixed:true}));
 if(key==='hvac-concealed'||service.baseKey==='hvac-concealed'&&service.workScope==='supply-install'){
  s.quoteKind=HVAC_QUOTE_KIND;s.concealedDraft=newHvacQuote();
  if(service.workScope==='supply-install'){
   const q=s.concealedDraft;
   q.rows=q.rows.filter(r=>r.group!==4);
   q.sections=q.sections.map((text,i)=>i===4?'المدة حسب جاهزية الموقع والأعمال التأسيسية المعتمدة، واستلام الدفعة الأولى واعتماد المخططات.':i===6?text+' أعمال التأسيس والتمديدات السابقة للتوريد خارج هذا العرض.':i===7?'أعمال التأسيس وتمديد النحاس ومسارات التحكم السابقة للتوريد والتركيب تسعر في مقايسة مستقلة ولا تشملها هذه التسعيرة.':text);
  }
 }
 if(service.laborOnly&&isRiahCompany(company)){s.quoteKind=RIAH_QUOTE_KIND;s.riahDraft=newRiahQuote();}
 if(key.endsWith('-mep')&&isRiahCompany(company)){s.quoteKind=RIAH_MEP_KIND;s.riahMepDraft={...newRiahMepQuote(),unit:templates[type].manualQuantities?'فيلا سكنية (دور)':type===0?'فيلا':'شقة'};}
 return s;
}
// Distinguish the study label from the project identity, while keeping older saved records intact.
export const studyProjectName=p=>String(p?.projectName||p?.name||'').trim();
export function studyDistrict(p){
 const explicit=String(p?.district||'').trim();if(explicit)return explicit;
 const legacy=String(p?.location||'').trim();
 return legacy.split(/[/،,|—]/).map(x=>x.trim()).find(x=>/^حي(?:\s|$)/u.test(x))||'';
}
export function studyLocation(p){
 const location=String(p?.location||'').trim(),district=String(p?.district||'').trim();
 return [location,district&&district!==location&&!location.split(/[/،,|—]/).some(x=>x.trim()===district)?district:''].filter(Boolean).join(' / ').slice(0,300);
}
const lookupText=v=>String(v||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').trim().toLowerCase();
export function filterStudies(list,{project='',client='',district='',city=''}={}){
 const name=lookupText(project),c=lookupText(client),d=lookupText(district),town=lookupText(city);
 const matches=(value,query)=>!query||lookupText(value).includes(query);
 return list.filter(p=>{
  // Legacy studies may retain both city and district in one location string.
  const knownDistrict=studyDistrict(p),districtKey=lookupText(knownDistrict);
  const cityText=String(p.location||'').split(/[/،,|—]/).map(x=>x.trim()).filter(x=>x&&!/^حي(?:\s|$)/u.test(x)&&(!districtKey||lookupText(x)!==districtKey)).join(' / ');
  return matches(studyProjectName(p),name)&&matches(p.client,c)&&matches(p.district||knownDistrict||p.location,d)&&matches(cityText,town);
 });
}
// Reuse the Projects & Cost Centers customer registry. The caller passes only its visible project records.
export function pricingCustomerOptions(projects=[]){
 return customerOptions(projects.filter(p=>p&&p.in_manager_register!==false&&!p.data?._deleted&&!p.data?._archived&&(!p.module||p.module==='projects')).map(p=>p.data?.main_customer));
}
// A recipient is a customer name, not the company/permission scope of the quote issuer.
export function pricingRecipientCompanies(customers=[],registered=[],profiles=[]){
 const active=profiles.filter(p=>p?.module==='company_profiles'&&!p.data?._deleted&&!p.data?._archived);
 const official=registered.map(name=>active.find(p=>p.company===name)?.data?.name||name);
 const clientCompanies=customers.filter(name=>/^(?:شركة|شركه|مؤسسة|مؤسسه|مجموعة|مجموعه|مكتب|مصنع|جمعية|جمعيه)(?:\s|$)/u.test(String(name||'').trim()));
 const names=new Map();
 for(const name of [...official,...active.map(p=>p.data?.name||p.company),...clientCompanies]){
  const value=canonicalCustomerName(name),key=customerNameKey(value);
  if(key&&value!=='الكل'&&value.length<=300&&!names.has(key))names.set(key,value);
 }
 return [...names.values()].sort((a,b)=>a.localeCompare(b,'ar'));
}
export function filterPricingCustomers(options=[],query=''){
 return options.filter(name=>customerMatchesQuery(name,query));
}
// Project options use the same visible Projects & Cost Centers register as customer options.
export function pricingProjectOptions(projects=[]){
 const seen=new Set();
 return projects.filter(p=>p&&p.in_manager_register!==false&&!p.data?._deleted&&!p.data?._archived&&(!p.module||p.module==='projects')).flatMap(p=>{
  const id=String(p.id??'').trim(),name=String(p.data?.name||p.data?.project_name||'').trim(),code=String(p.data?.code||p.data?.project_code||'').trim();
  if(!id||!name||seen.has(id))return [];
  seen.add(id);return [{id,name,code}];
 }).sort((a,b)=>a.name.localeCompare(b.name,'ar')||a.code.localeCompare(b.code,'ar'));
}
export function filterPricingProjects(options=[],query=''){
 const words=lookupText(query).split(/\s+/).filter(Boolean);
 return options.filter(p=>words.every(word=>lookupText(p.name+' '+p.code).includes(word)));
}
export function pricingProjectSelection(study,options,value){
 // Explicit selection stores the real project reference and its registered name.
 // Unlinking never erases the manually entered project name.
 if(!value)return {...study,projectId:''};
 const option=options.find(p=>p.id===String(value));
 return option?{...study,projectId:option.id,projectName:option.name}:study;
}
export function pricingProjectManual(study,name){
 return {...study,projectName:name,projectId:name===studyProjectName(study)?study.projectId||'':''};
}
// Group linked studies by their actual project reference. Independent studies retain
// their own identities, even when different clients use identical project names.
export function pricingStudyRegister(projects=[],filters={}){
 const groups=new Map();
 for(const project of filterStudies(projects,filters)){
  const key=project.projectId?'linked:'+project.projectId:'study:'+project.id;
  if(!groups.has(key))groups.set(key,{key,name:studyProjectName(project)||'مشروع دون اسم',studies:[]});
  const group=groups.get(key);
  for(const variant of project.scenarios||[])group.studies.push({project,variant});
 }
 return [...groups.values()].filter(group=>group.studies.length);
}
export function filterIssuedPricingQuotes(quotes=[],query=''){
 const words=lookupText(query).split(/\s+/).filter(Boolean);
 return quotes.filter(q=>words.every(word=>lookupText([referenceNumber(q),q.study_name,q.client_name,q.scenario_name,q.issued_on].join(' ')).includes(word)));
}
export function riyadhQuoteDate(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=type=>parts.find(p=>p.type===type)?.value;
 return part('year')+'-'+part('month')+'-'+part('day');
}
export const validPricingUnitCount=value=>value===undefined||value===''||Number.isSafeInteger(value)&&value>=1&&value<=100000;
export function validPricingQuoteDate(value){
 if(value===undefined||value==='')return true;
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value&&value>='1900-01-01'&&value<='9999-12-31';
}
export function quoteDateOrToday(value,now=new Date()){
 return value===undefined||value===''?riyadhQuoteDate(now):value;
}
export function newPricingMetadata(input={}){
 const unitCount=input.unitCount===undefined?1:input.unitCount,quoteDate=quoteDateOrToday(input.quoteDate);
 return validPricingUnitCount(unitCount)&&unitCount!==''&&validPricingQuoteDate(quoteDate)&&quoteDate!==''?{unitCount,quoteDate}:null;
}
export function newStudyMetadata(input={}){
 const trim=(key,max)=>String(input[key]??'').trim().slice(0,max);
 const projectName=trim('projectName',300),client=trim('client',300),district=trim('district',150),location=trim('location',150),name=trim('name',300);
 if(!projectName||!client)return null;
 return {name:name||projectName,projectName,client,district,location,projectId:trim('projectId',160)};
}
export function makeServiceProject(key,index,catalog=[],company='',mode='template'){const s=makeServiceScenario(key,index,catalog,company,mode);return {id:id(),name:s.title,projectId:'',client:'',location:'',validity:'',scenarios:[s]};}
// Open matching study without duplicates; initialize in memory only for authorized creators.
export function openServiceStudy(doc,serviceKey,preferredType,catalog,company,selected='',scenario='',canCreate=true){
 const service=findMepService(serviceKey);if(!service)throw Error('نوع عرض غير صالح');
 const matching=doc.projects.filter(p=>p.scenarios.some(s=>s.serviceKey===serviceKey));
 const existing=matching.find(p=>p.id===selected)||matching[0];
 if(existing){const s=existing.scenarios.find(v=>v.id===scenario&&v.serviceKey===serviceKey)||existing.scenarios.find(v=>v.serviceKey===serviceKey);return {doc,project:existing,scenario:s,created:false};}
 if(!canCreate)return {doc,error:'لا توجد دراسة محفوظة لهذا القسم، ولا تتوفر صلاحية إنشاء دراسة جديدة.'};
 if(doc.projects.length>=30)return {doc,error:'الحد الحالي 30 دراسة لكل شركة.'};
 const project=makeServiceProject(serviceKey,preferredType,catalog,company),next={...doc,projects:[...doc.projects,project]};
 if(!workspaceOK(next))return {doc,error:'تعذر تجهيز مسودة لهذا القسم؛ تحقق من دليل البنود.'};
 return {doc:next,project,scenario:project.scenarios[0],created:true};
}
export function makeProject(index=0,compare=false,catalog=[],mode){return {id:id(),name:compare?'دراسة مقارنة للنماذج السكنية':templates[index].title,projectId:'',client:'',location:'',validity:'',scenarios:compare?templates.flatMap((t,i)=>t.manualQuantities?[]:[makeScenario(i,'',catalog,mode)]):[makeScenario(index,'',catalog,mode)]};}
// Recover original foundation materials in plumbing/electricity estimates without rewriting existing rows.
export function restoreFoundationCatalog(s,catalog=[],onlyAbsent=false){
 const service=findMepService(s.serviceKey),trades=estimateBaseTrades(s).filter(t=>t==='سباكة'||t==='كهرباء');
 if(!trades.length||service?.workScope==='supply-install'||s.fromPriceBasket)return s;
 const existing=new Set(s.items.map(r=>r.code)),presentTrades=new Set(s.items.filter(r=>r.stage==='تأسيس').map(r=>r.trade)),missing=serviceCatalog(s.serviceKey,catalog).filter(r=>trades.includes(r.trade)&&r.stage==='تأسيس'&&!existing.has(r.code)&&(!onlyAbsent||!presentTrades.has(r.trade)));
 const additions=missing.slice(0,Math.max(0,650-s.items.length)).map(r=>({...catalogRow(r,s.type),qty:['',0,0],reviewed:false,...(takeoffMode(s)==='template'?{templateFixed:true}:{})}));
 if(!additions.length)return s;
 const ids=new Set([...existing,...additions.map(r=>r.code)]);
 const restored=additions.map(r=>{if(!r.componentOf||ids.has(r.componentOf))return r;const {componentOf,...rest}=r;return {...rest,sourceParent:componentOf};});
 return {...s,items:sortItems([...s.items,...restored])};
}
// Legacy unscoped studies retain compatibility; scoped template MEP studies recover only missing foundation rows.
export function reconcileCatalog(doc,catalog){
 let changed=false;const projects=doc.projects.map(p=>({...p,scenarios:p.scenarios.map(s=>{
  if(s.serviceKey||s.takeoffMode!==undefined){
   const restored=takeoffMode(s)==='template'||!s.manualTakeoffConverted&&findMepService(s.serviceKey)?.workScope==='complete'?restoreFoundationCatalog(s,catalog,true):s;
   if(restored!==s)changed=true;
   return restored;
  }
  const existing=new Set(s.items.map(r=>r.code));const additions=serviceCatalog(s.serviceKey,catalog).filter(r=>!existing.has(r.code)).map(r=>catalogRow(r,s.type));
  if(!additions.length)return s;changed=true;return {...s,items:sortItems([...s.items,...additions])};
 })}));return {doc:changed?{...doc,projects}:doc,changed};
}
const emptyCost=status=>({qty:0,material:0,labor:0,total:0,unit:0,status});
export function costMap(items){return new Map(items.map(r=>[r.code,r]));}
export function coveredBy(row,items){if(!row.componentOf)return null;const p=items instanceof Map?items.get(row.componentOf):items?.find(r=>r.code===row.componentOf);return p&&!p.detailMode?p:p?.excluded?p:null;}
// Single-quantity takeoff editor: keep legacy stored floor allocations when quantities are untouched.
const roundTakeoffQty=v=>Math.round((v+Number.EPSILON)*1e6)/1e6;
export function takeoffTotalQuantity(qty){
 if(!Array.isArray(qty)||qty.length!==3||qty.some(v=>number(v)===null))return '';
 return roundTakeoffQty(qty.reduce((sum,v)=>sum+(number(v)||0),0));
}
export function allocateTakeoffQuantity(qty,value){
 if(value===''||value===null||value===undefined||number(value)===null)return ['',0,0];
 const target=roundTakeoffQty(number(value)),old=Array.from({length:3},(_,i)=>number(qty?.[i])||0),sum=old.reduce((a,b)=>a+b,0);
 if(Array.isArray(qty)&&qty.length===3&&qty.every(v=>number(v)!==null)&&takeoffTotalQuantity(qty)===target)return [...qty];
 if(target===0||sum===0)return [target,0,0];
 // Keep the existing allocation proportional; put the rounding residual in the final nonzero part.
 const active=old.map((v,i)=>v>0?i:-1).filter(i=>i>=0),last=active[active.length-1],result=[0,0,0];let remaining=target;
 for(const i of active){const v=i===last?remaining:Math.min(remaining,roundTakeoffQty(target*old[i]/sum));result[i]=v;remaining=roundTakeoffQty(remaining-v);}
 return result;
}
export function takeoffDisplayRows(items){
 const map=costMap(items);
 // Previously priced individual components remain visible; included components and noncharging group headers do not.
 return items.filter(r=>!r.detailMode&&!coveredBy(r,map));
}
// Optional execution lump sums. A priced lump sum replaces only the technician/helper day-rate rows for its own trade.
const executionCodes={'سباكة':'CUSTOM-EXEC-PLUMBING','كهرباء':'CUSTOM-EXEC-ELECTRIC'};
export function isExecutionRow(row){return executionCodes[row?.trade]===row?.code&&Boolean(row?.code);}
// Keep the original BOQ untouched; optional execution is displayed separately.
export function originalPricingRows(items){return takeoffDisplayRows(items).filter(r=>!isExecutionRow(r));}
// Show saved components and aggregate headers as editable lines; rowCost still prevents duplicate charging.
export const editablePricingRows=items=>items.filter(r=>!isExecutionRow(r));
export function executionRows(s){
 const items=[...s.items];if(s.fromPriceBasket)return items;
 for(const trade of estimateBaseTrades(s).filter(t=>executionCodes[t])){
  const code=executionCodes[trade];if(items.some(r=>r.code===code)||items.length>=650)continue;
  items.push({code,trade,stage:'تركيب',name:'تنفيذ أعمال '+(trade==='سباكة'?'السباكة':'الكهرباء')+' — مقطوعية',unit:'مقطوعية',material:0,labor:0,qty:[0,0,0],basis:'بديل لأجور الفني والمساعد اليومية عند تسعير المقطوعية',reviewed:false,note:''});
 }
 return sortItems(items);
}
function dailyExecutionLabor(row){return !isExecutionRow(row)&&Boolean(executionCodes[row.trade])&&phaseOf(row)===phases[2]&&Number(row.material)===0&&(/يوم|فرد/.test(String(row.unit)))&&/فن[يي]|فني|مساعد/.test(String(row.name));}
export function replacedByExecution(row,items){
 if(!dailyExecutionLabor(row))return false;
 const code=executionCodes[row.trade],execution=items instanceof Map?items.get(code):items?.find(r=>r.code===code);
 return !!(execution&&!execution.excluded&&!execution.detailMode&&execution.qty?.some(v=>number(v)>0)&&number(execution.labor)>0);
}
const expenseNames=['كيبل التغذية المؤقتة','إنارة الموقع','الخدمات والتمديدات الصحية المؤقتة','استهلاك المياه والكهرباء','نقل ومناولة','نظافة وتجهيز الموقع','معدات وأدوات تشغيل الموقع'];
export function projectExpenseRows(s){const rows=s.fromPriceBasket?s.quoteProjectExpenses:s.projectExpenses;return Array.isArray(rows)?rows:expenseNames.map((name,i)=>({id:'service-'+(i+1),name,unit:'مقطوعية',qty:1,rate:'',taxable:false}));}
export function projectExpenseCost(r){return (number(r.qty)||0)*(number(r.rate)||0);}
function validExpenseValue(v){return v===''||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100000000;}
export function validProjectExpenses(rows){return rows===undefined||Array.isArray(rows)&&rows.length<=50&&new Set(rows.map(r=>r?.id)).size===rows.length&&rows.every(r=>r&&typeof r.id==='string'&&r.id.length<=100&&typeof r.name==='string'&&r.name.length<=300&&typeof r.unit==='string'&&r.unit.length<=100&&validExpenseValue(r.qty)&&validExpenseValue(r.rate)&&typeof r.taxable==='boolean');}
export function projectExpenseTotals(s){
 const rows=s.fromPriceBasket&&s.quoteProjectExpenses===undefined?[]:projectExpenseRows(s);let amount=0,taxable=0,incomplete=0;
 for(const r of rows){const rate=number(r.rate)||0;if(!rate)continue;if(!String(r.name).trim()||!String(r.unit).trim()||!(number(r.qty)>0)){incomplete++;continue;}const value=projectExpenseCost(r);amount+=value;if(r.taxable)taxable+=value;}
 return {amount,taxable,incomplete};
}
export function projectExpenseExportRows(s){return [['مصروف خدمات المشروع','الوحدة','الكمية','السعر قبل الضريبة','الإجمالي','خاضع للضريبة'],...projectExpenseRows(s).filter(r=>projectExpenseCost(r)>0).map(r=>[r.name,r.unit,r.qty,r.rate,projectExpenseCost(r),r.taxable?'نعم':'لا'])];}
export function rowCost(row,items){if(replacedByExecution(row,items))return emptyCost('مشمول بالتنفيذ المقطوعي');const parent=coveredBy(row,items);if(parent)return emptyCost(parent.excluded?'غير منطبق':'ضمن البند المجمع');if(row.excluded)return emptyCost('غير منطبق');if(row.detailMode)return emptyCost('مفصل إلى قطع');const qty=(row.qty||[]).reduce((s,v)=>s+(number(v)||0),0),qMissing=!row.qty?.length||row.qty.some(v=>number(v)===null),baseMaterial=qty*(number(row.material)||0),waste=baseMaterial*wastePercent(row.wastePercent)/100,effectiveMaterialRate=materialRateWithWaste(number(row.material)||0,row.wastePercent),material=baseMaterial+waste,labor=qty*(number(row.labor)||0),incomplete=!String(row.name||'').trim()||!String(row.unit||'').trim()||qMissing||qty>0&&(number(row.material)===null||number(row.labor)===null||material+labor===0);return {qty,material,labor,...(waste>0?{waste}:{}),total:material+labor,unit:effectiveMaterialRate+(number(row.labor)||0),status:incomplete?'غير مكتمل':qty===0?'غير منطبق':row.reviewed?'تمت المراجعة':'يحتاج مراجعة'};}
export function totals(s){let material=0,waste=0,labor=0,engineer=0,plumbing=0,electric=0,hvac=0,structure=0,other=0,incomplete=0,review=0,covered=0;const map=costMap(s.items);for(const r of s.items){const c=rowCost(r,map);material+=c.material;waste+=c.waste||0;if(r.stage==='إشراف هندسي')engineer+=c.labor;else labor+=c.labor;if(r.trade==='سباكة')plumbing+=c.total;else if(r.trade==='كهرباء')electric+=c.total;else if(r.trade==='تكييف')hvac+=c.total;else if(r.trade==='عظم')structure+=c.total;else if(r.trade==='أخرى')other+=c.total;if(c.status==='غير مكتمل')incomplete++;if(c.status==='يحتاج مراجعة')review++;if(c.status==='ضمن البند المجمع')covered++;}const expenses=projectExpenseTotals(s);incomplete+=expenses.incomplete;const pre=material+labor+engineer+expenses.amount,vat=(material+expenses.taxable)*(number(s.vat)||0)/100,area=(number(s.area)||0)+(number(s.basement)||0);return {material,...(waste>0?{waste}:{}),labor,engineer,plumbing,electric,hvac,...((s.fromPriceBasket?s.quoteProjectExpenses:s.projectExpenses)!==undefined?{projectServices:expenses.amount,taxableServices:expenses.taxable}:{}),...(s.items.some(r=>r.trade==='عظم')||findMepService(s.serviceKey)?.trades.includes('عظم')?{structure}:{}),...(s.items.some(r=>r.trade==='أخرى')?{other}:{}),pre,vat,post:pre+vat,incomplete,review,covered,area,perMeter:area?pre/area:0};}
export function isBasketQuote(s){return s.quoteSource==='basket'&&(!s.quoteKind||s.quoteKind===RIAH_MEP_KIND);}
// The default residential BOQ contains plumbing/electrical only. Other catalogue items stay intact
// and become chargeable only when explicitly added from the basket. Issued snapshots are not rewritten.
export function estimateBaseTrades(s){
 const service=findMepService(s.serviceKey);
 if(service)return service.trades;
 if(s.quoteKind===HVAC_QUOTE_KIND)return ['تكييف'];
 if(s.quoteKind===RIAH_QUOTE_KIND)return trades;
 return ['سباكة','كهرباء'];
}
export function estimateAllowsExtra(s,r){
 if(!estimateTrades.includes(r.trade)||s.quoteKind===HVAC_QUOTE_KIND||s.quoteKind===RIAH_QUOTE_KIND||findMepService(s.serviceKey)?.laborOnly||findMepService(s.serviceKey)?.workScope)return false;
 const base=estimateBaseTrades(s);if(!base.some(t=>t==='سباكة'||t==='كهرباء')&&!(base.includes('عظم')&&r.trade==='أخرى'))return false;
 return r.addedFromBasket===true&&typeof r.sourceCode==='string'&&r.sourceCode.length>0||r.code.startsWith('CUSTOM-')&&r.basketId!==undefined;
}
export function estimatePricingScenario(s){
 if(s.fromPriceBasket)return s;
 const base=estimateBaseTrades(s),scope=findMepService(s.serviceKey)?.workScope,items=s.items.filter(r=>scope?serviceAllowsRow(s.serviceKey,r):base.includes(r.trade)||estimateAllowsExtra(s,r));
 if(items.length===s.items.length)return s;
 const active=new Set(items.map(r=>r.code));
 return {...s,items:items.map(r=>{if(!r.componentOf||active.has(r.componentOf))return r;const {componentOf,...rest}=r;return {...rest,sourceParent:componentOf};})};
}
export function estimateTradeOptions(s){
 const base=estimateBaseTrades(s),active=estimatePricingScenario(s).items;
 return estimateTrades.filter(t=>base.includes(t)||active.some(r=>r.trade===t));
}
export function addEstimateBasketRows(s,candidates){
 let items=[...s.items];const added=[],skipped=[],base=estimateBaseTrades(s);
 for(const r of candidates){
  const current={...s,items},active=estimatePricingScenario(current).items,prior=items.find(v=>v.code===r.code);
  const selected={...catalogueQuoteRow(r),addedFromBasket:true};
  const reason=!basketKindAccepts(undefined,r)||findMepService(s.serviceKey)?.workScope&&!serviceAllowsRow(s.serviceKey,r)||!base.includes(r.trade)&&!estimateAllowsExtra(s,selected)?'unsupported':basketConflict(active,r)||(!prior&&items.length>=MAX_QUOTE_LINES?'limit':'');
  if(reason){skipped.push({code:r.code,reason});continue;}
  // Preserve prior hidden quantities and prices if the same item is restored; all new lines start without quantities.
  if(prior)items=items.map(v=>v.code===r.code?{...v,sourceCode:r.code,addedFromBasket:true,reviewed:false,...(v.detailMode?{detailMode:false}:{})}:v);
  else items.push(selected);
  added.push(r.code);
 }
 return {rows:sortItems(items),added,skipped};
}
// Additional finishing/supply lines are browsing suggestions only until a quantity is accepted.
export function finishingPotentialCandidates(s,catalog,trade,search=''){
 const query=String(search||'').trim().toLowerCase(),base=estimateBaseTrades(s),result=[],seen=[];
 for(const row of catalog||[]){
  if(row.trade!==trade||phaseOf(row)!==phases[1]||!basketKindAccepts(undefined,row)||findMepService(s.serviceKey)?.workScope&&!serviceAllowsRow(s.serviceKey,row))continue;
  if(query&&![row.code,row.name,row.description,row.basis,row.unit].join(' ').toLowerCase().includes(query))continue;
  if(!base.includes(trade)&&!estimateAllowsExtra(s,{...catalogueQuoteRow(row),addedFromBasket:true}))continue;
  // A candidate already represented by the same code, basket ID or lump-sum parent is not additional.
  if(basketConflict(s.items,row)||seen.some(v=>basketConflict([v],row)==='duplicate'))continue;
  seen.push(row);result.push({row,existing:false,blocked:false});
 }
 return result.sort((a,b)=>String(a.row.name).localeCompare(String(b.row.name),'ar',{numeric:true})||String(a.row.code).localeCompare(String(b.row.code),'en',{numeric:true}));
}
export function addFinishingPotential(s,row,quantity){
 const n=Number(quantity);
 if(!row||phaseOf(row)!==phases[1]||quantity===''||!Number.isFinite(n)||n<=0||n>1e8||basketConflict(s.items,row))return {rows:s.items,added:[],skipped:[]};
 const result=addEstimateBasketRows(s,[row]);
 return {...result,rows:result.rows.map(r=>result.added.includes(r.code)?{...r,qty:allocateTakeoffQuantity(r.qty,n),reviewed:false,...(typeof row.description==='string'?{description:row.description.slice(0,500)}:{})}:r)};
}
// Add the suggestion control after actual finishing lines, or create the phase header if it has no visible lines.
// Save one candidate into the study, with price overrides and an optional quantity.
// A new manual line belongs only to the current estimate, never to the master catalogue.
export function createManualStudyRow(s,input){
 const service=findMepService(s.serviceKey),trade=String(input.trade||''),section=String(input.section||''),stage=String(input.stage||''),
  name=String(input.name||'').trim().slice(0,500),unit=String(input.unit||'').trim().slice(0,100),code=String(input.code||'');
 const validRate=v=>v===''||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e8;
 if(!name||!unit||!/^CUSTOM-[A-Za-z0-9-]{1,60}$/.test(code)||s.items.length>=650||s.items.some(r=>r.code===code)||!estimateBaseTrades(s).includes(trade)||!['تأسيس','تشطيب','تركيب','اختبار'].includes(stage)||!validRate(input.qty)||!validRate(input.material)||!validRate(input.labor)||!validStudyReferenceOverride(input.referenceUnitPriceOverride)||!validWastePercent(input.wastePercent))return null;
 if(section&&(stage!=='تأسيس'||!foundationSections(trade).some(v=>v.id===section)))return null;
 const row={code,trade,stage,name,unit,description:String(input.description||'').slice(0,500),material:service?.laborOnly?0:input.material,labor:input.labor,...(input.wastePercent!==undefined?{wastePercent:service?.laborOnly?0:input.wastePercent}:{}),qty:[input.qty,0,0],basis:'إدخال يدوي خاص بالدراسة',basketManual:true,reviewed:false,excluded:false,...(input.referenceUnitPriceOverride!==undefined?{referenceUnitPriceOverride:input.referenceUnitPriceOverride}:{}),note:String(input.note||'').slice(0,500),...(section?{foundationShares:{[section]:1}}:{})};
 return serviceAllowsRow(s.serviceKey,row)?row:null;
}
export function commitPotentialStudyRow(s,candidate,section,quantity,edits={},laborOnly=false){
 const rejected={rows:s.items,changed:false,added:[]};
 if(!candidate||!candidate.row||!validWastePercent(edits.wastePercent)||findMepService(s.serviceKey)?.workScope&&!serviceAllowsRow(s.serviceKey,candidate.row))return rejected;
 const source=candidate.row,foundation=section!=='finishing',q=quantity===''?null:Number(quantity);
 if(q!==null&&(!Number.isFinite(q)||q<0||q>1e8))return rejected;
 if(foundation?(!isFoundationRow(source)||!foundationSections(source.trade).some(x=>x.id===section)):phaseOf(source)!==phases[1])return rejected;
 if(q===null&&!Object.keys(edits).length)return rejected;
 const patch=r=>{
  let next=applyStudyPricingEdits(r,edits,laborOnly);
  if(foundation){
   if(!candidate.existing)next=assignFoundation(next,section);
   if(q!==null)next=setFoundationSectionQuantity(next,section,q,allocateTakeoffQuantity);
  }else if(q!==null)next={...next,qty:allocateTakeoffQuantity(next.qty,q),reviewed:false};
  return next;
 };
 if(candidate.existing){
  if(!s.items.some(r=>r.code===source.code))return rejected;
  return {rows:s.items.map(r=>r.code===source.code?patch(r):r),changed:true,added:[]};
 }
 const conflict=basketConflict(s.items,source);
 if(conflict==='duplicate')return rejected;
 if(conflict==='overlap'||candidate.blocked){
  // Store an actual covered component, or a noncharging group header over already included pieces.
  // Do not promote a covered row to an independent cost or alter the existing group's prices.
  if(!foundation||!basketKindAccepts(undefined,source)||!estimateBaseTrades(s).includes(source.trade)||s.items.length>=MAX_QUOTE_LINES)return rejected;
  const {parent,children}=foundationCandidateRelation(source,s.items);
  if(parent?.componentOf||(!parent&&!children.length))return rejected;
  const line={...catalogueQuoteRow(source),description:source.description||'',addedFromBasket:true,...(parent?{componentOf:parent.code}:{detailMode:true})};
  return {rows:sortItems([...s.items,patch(line)]),changed:true,added:[source.code]};
 }
 const result=addEstimateBasketRows(s,[source]);
 if(!result.added.length)return rejected;
 return {rows:result.rows.map(r=>result.added.includes(r.code)?patch(r):r),changed:true,added:result.added};
}
export function withFinishingPotentialRows(entries,candidates){
 if(!candidates.length)return entries;
 const last=entries.findLastIndex(e=>e.kind==='item'&&!e.section&&phaseOf(e.row)===phases[1]);
 const later=entries.findIndex(e=>e.kind==='item'&&!e.section&&phases.indexOf(phaseOf(e.row))>1);
 const at=last>=0?last+1:later>=0?later:entries.length;
 return [...entries.slice(0,at),{kind:'finishing-candidates',showHeader:last<0},...entries.slice(at)];
}
export function quotePricingScenario(s){
 if(isBasketQuote(s))return {...s,vat:s.quoteVat??s.vat,projectExpenses:s.quoteKind===RIAH_MEP_KIND?undefined:s.quoteProjectExpenses,items:(s.quoteItems||[]).filter(r=>s.quoteKind!==RIAH_MEP_KIND||['سباكة','كهرباء'].includes(r.trade))};
 const estimate=estimatePricingScenario(s);
 // The fixed Riah quotation has only two priced lines; optional non-MEP extras remain in the internal BOQ.
 return s.quoteKind===RIAH_MEP_KIND?{...estimate,items:estimate.items.filter(r=>['سباكة','كهرباء'].includes(r.trade))}:estimate;
}
export function enableBlankBasket(s){return {...s,quoteSource:'basket',quoteItems:[]};}
// Editable customer quotation: copy the actually chargeable rows once, independently from the original BOQ.
// The saved master references and prior issued snapshots are not edited or repriced.
export function editableQuoteCopy(source,target=source){
 if(source.quoteKind!==target.quoteKind||source.serviceKey!==target.serviceKey)throw Error('نموذج العرض السابق مختلف عن الدراسة الحالية.');
 if(source.quoteKind===HVAC_QUOTE_KIND)return {...target,concealedDraft:JSON.parse(JSON.stringify(source.concealedDraft))};
 if(source.quoteKind===RIAH_QUOTE_KIND)return {...target,riahDraft:JSON.parse(JSON.stringify(source.riahDraft))};
 const pricing=quotePricingScenario(source),map=costMap(pricing.items);
 const rows=pricing.items.flatMap(r=>{
  const c=rowCost(r,map);
  if(r.excluded||['ضمن البند المجمع','مفصل إلى قطع','مشمول بالتنفيذ المقطوعي','غير منطبق'].includes(c.status))return [];
  if(!(c.qty>0)&&c.status!=='غير مكتمل')return [];
  return [{code:r.code,sourceCode:r.code,sourceParent:r.componentOf||r.sourceParent||'',trade:r.trade,stage:r.stage,name:r.name||'',unit:r.unit||'',description:r.description||'',basis:r.basis||'',note:r.note||'',qty:[c.qty>0?c.qty:'',0,0],material:number(r.material)??'',labor:number(r.labor)??'',...(r.wastePercent!==undefined?{wastePercent:r.wastePercent}:{}),excluded:false,reviewed:c.status==='تمت المراجعة',basketManual:true,...(r.addedFromBasket?{addedFromBasket:true}:{})}];
 });
 // Do not leave a parent/source overlap in a quote which already priced independently charged scoped pieces.
 const codes=new Set(rows.map(r=>r.code));for(const r of rows)if(r.sourceParent&&codes.has(r.sourceParent))r.sourceParent='';
 if(!basketSelectionOK(rows))throw Error('تعذر نسخ بعض البنود؛ راجع الكميات والأسعار في الحصر.');
 const expenses=source.quoteKind===RIAH_MEP_KIND?undefined:source.fromPriceBasket?source.quoteProjectExpenses:pricing.projectExpenses;
 return {...target,quoteSource:'basket',quoteItems:rows,quoteProjectExpenses:Array.isArray(expenses)?JSON.parse(JSON.stringify(expenses)):undefined,quoteScope:source.fromPriceBasket?source.scope||'':isBasketQuote(source)?source.quoteScope||'':source.scope||'',quoteNotes:source.fromPriceBasket?source.notes||'':isBasketQuote(source)?source.quoteNotes||'':source.notes||'',...(source.quoteKind===RIAH_MEP_KIND&&source.riahMepDraft?{riahMepDraft:JSON.parse(JSON.stringify(source.riahMepDraft))}:{}),quoteVat:pricing.vat};
}
export function groupedItems(items){const groups=[];const map=costMap(items);for(const trade of estimateTrades)for(const phase of phases){const rows=sortItems(items.filter(r=>r.trade===trade&&phaseOf(r)===phase));if(rows.length)groups.push({trade,phase,rows,total:rows.reduce((n,r)=>n+rowCost(r,map).total,0)});}return groups;}
function validServiceScope(s){
 if(s.serviceKey===undefined)return true;
 const service=findMepService(s.serviceKey);if(!service||!service.types.includes(s.type))return false;
 if(service.laborOnly&&(s.quoteSource==='basket'||s.fromPriceBasket||s.quoteItems?.length))return false;
 if(Array.isArray(s.quoteItems)&&s.quoteItems.some(r=>!serviceAllowsRow(s.serviceKey,r)&&!estimateAllowsExtra(s,r)))return false;
 if(service.workScope&&s.items?.some(r=>!serviceAllowsRow(s.serviceKey,r)))return false;
 if(s.serviceKey==='hvac-concealed'||service.baseKey==='hvac-concealed'&&service.workScope==='supply-install')return s.quoteKind===HVAC_QUOTE_KIND;
 if(s.quoteKind===RIAH_QUOTE_KIND)return service.laborOnly===true;
 if(s.quoteKind===RIAH_MEP_KIND)return s.serviceKey.endsWith('-mep');
 return !s.quoteKind;
}
// Profit margin is a percentage of the proposed pre-tax selling price, not a second cost.
export const validProfitMargin=v=>v===undefined||v===''||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=99.99;
export function profitPricing(s,cost=totals(s).pre){
 const margin=validProfitMargin(s.profitMarginPercent)?Number(s.profitMarginPercent||0):0,base=Math.round((Number(cost)||0)*100)/100;
 const selling=Math.round((base/(1-margin/100)+Number.EPSILON)*100)/100;
 return {margin,cost:base,profit:Math.round((selling-base)*100)/100,selling};
}
export function workspaceOK(doc){return doc&&Array.isArray(doc.projects)&&doc.projects.length>0&&doc.projects.length<=30&&doc.projects.every(p=>typeof p.id==='string'&&typeof p.name==='string'&&['projectName','district'].every(k=>p[k]===undefined||typeof p[k]==='string'&&p[k].length<=300)&&Array.isArray(p.scenarios)&&p.scenarios.length>0&&p.scenarios.length<=12&&p.scenarios.every(s=>typeof s.id==='string'&&typeof s.title==='string'&&Number.isInteger(s.type)&&templates[s.type]&&(s.takeoffMode===undefined||['template','manual'].includes(s.takeoffMode))&&(s.manualTakeoffConverted===undefined||s.manualTakeoffConverted===true&&s.takeoffMode==='manual')&&validServiceScope(s)&&validPricingUnitCount(s.unitCount)&&validPricingQuoteDate(s.quoteDate)&&validProfitMargin(s.profitMarginPercent)&&validProjectExpenses(s.projectExpenses)&&validProjectExpenses(s.quoteProjectExpenses)&&(s.quoteVat===undefined||s.quoteVat===''||typeof s.quoteVat==='number'&&Number.isFinite(s.quoteVat)&&s.quoteVat>=0&&s.quoteVat<=100)&&(s.quoteRevisionOf===undefined||typeof s.quoteRevisionOf==='string'&&/^MEP-[0-9]{4}-[0-9]{6,17}$/.test(s.quoteRevisionOf))&&((s.draftQuoteNumber===undefined&&s.draftQuoteYear===undefined)||validReferenceParts(s.draftQuoteNumber,s.draftQuoteYear))&&(s.requestQuoteNumber===undefined||typeof s.requestQuoteNumber==='boolean')&&(s.quoteSource===undefined||s.quoteSource==='estimate'||s.quoteSource==='basket')&&(s.quoteItems===undefined||basketSelectionOK(s.quoteItems))&&(s.quoteScope===undefined||typeof s.quoteScope==='string'&&s.quoteScope.length<=2000)&&(s.quoteNotes===undefined||typeof s.quoteNotes==='string'&&s.quoteNotes.length<=2000)&&(s.quoteSource!=='basket'||Array.isArray(s.quoteItems))&&(s.riahDraft===undefined||riahDraftOK(s.riahDraft))&&(s.riahMepDraft===undefined||riahMepDraftOK(s.riahMepDraft))&&Array.isArray(s.items)&&(s.items.length>0||s.takeoffMode==='manual')&&s.items.length<=650&&new Set(s.items.map(r=>r.code)).size===s.items.length&&s.items.every(r=>typeof r.code==='string'&&(r.description===undefined||typeof r.description==='string'&&r.description.length<=500)&&(r.basketRateOverride===undefined||typeof r.basketRateOverride==='boolean')&&validStudyReferenceOverride(r.referenceUnitPriceOverride)&&validWastePercent(r.wastePercent)&&validFoundationShares(r)&&estimateTrades.includes(r.trade)&&(serviceAllowsTrade(s.serviceKey,r.trade)||estimateAllowsExtra(s,r))&&(!findMepService(s.serviceKey)?.laborOnly||r.material===0&&wastePercent(r.wastePercent)===0)&&Array.isArray(r.qty)&&r.qty.length===3&&(!r.componentOf||typeof r.componentOf==='string'&&r.componentOf!==r.code&&s.items.some(p=>p.code===r.componentOf&&!p.componentOf)))));}
export function rescale(s,catalog=[]){const base=templates[s.type];if(base.manualQuantities||takeoffMode(s)==='manual')return s.items;const ratio=((number(s.area)||0)+(number(s.basement)||0))/(base.area+base.basement),bathRatio=(number(s.baths)||0)/base.baths;const bathItems=new Set(['P-015','P-027','P-028','P-029','P-030','P-031','P-032','P-034','P-042','P-043','P-046','E-080','E-085']);const byCode=new Map(catalog.map(r=>[r.code,r]));return s.items.map(r=>{const b=byCode.get(r.code);if(!b||r.addedFromBasket||r.trade==='تكييف'||r.componentOf||r.code.includes('-D'))return r;const old=b.qty[s.type];const q=old.map((v,i)=>{let f=bathItems.has(r.code)?bathRatio:s.type===2?(i===1?(number(s.basement)||0)/75:(number(s.area)||0)/150):ratio;return r.unit==='م.ط'?Math.round(v*f*10)/10:Math.round(v*f)});return {...r,qty:q,reviewed:false};});}
export function exportRows(s,includeWaste=true){const zones=s.fromPriceBasket||s.quantityScope==='total'?[]:templates[s.type].zones,map=costMap(s.items);return [['الكود','التخصص','المرحلة','البند','الوصف / المواصفات','الوحدة',...zones,'إجمالي الكمية','مواد/وحدة',...(includeWaste?['نسبة الهدر %']:[]),'أجور/وحدة',includeWaste?'سعر الوحدة شامل الهدر':'سعر الوحدة',includeWaste?'إجمالي المواد شامل الهدر':'إجمالي المواد',...(includeWaste?['تكلفة الهدر (ضمن المواد)']:[]),'إجمالي الأجور','الإجمالي','أساس السعر','الحالة','ملاحظات','قسم التأسيس'],...sortItems(s.items).map(r=>{const c=rowCost(r,map);return [r.code,r.trade,phaseOf(r),r.name,r.description||'',r.unit,...r.qty.slice(0,zones.length),c.qty,includeWaste||r.material===''||r.material==null?r.material:materialRateWithWaste(r.material,r.wastePercent),...(includeWaste?[wastePercent(r.wastePercent)]:[]),r.labor,c.unit,c.material,...(includeWaste?[c.waste||0]:[]),c.labor,c.total,(r.basketRateOverride?'سعر مخصص للدراسة — مرجع: ':'')+(r.basis||''),c.status,r.note,foundationSectionText(r)];})];}
export function summaryRows(p,includeProfit=false){return [['البيان',...p.scenarios.map(s=>s.title)],...(p.scenarios.some(s=>s.unitCount!==undefined||s.quoteDate!==undefined)?[['عدد الوحدات',...p.scenarios.map(s=>s.unitCount??'')],['تاريخ العرض',...p.scenarios.map(s=>s.quoteDate||'')]]:[]),['المساحة الإجمالية م²',...p.scenarios.map(s=>totals(s).area)],['عدد الحمامات',...p.scenarios.map(s=>Number(s.baths)||0)],...Object.entries({plumbing:'السباكة',electric:'الكهرباء',hvac:'التكييف',...(p.scenarios.some(s=>s.items.some(r=>r.trade==='عظم')||findMepService(s.serviceKey)?.trades.includes('عظم'))?{structure:'أعمال العظم'}:{}),...(p.scenarios.some(s=>s.items.some(r=>r.trade==='أخرى'))?{other:'مواد وأدوات عامة'}:{}),material:'إجمالي المواد',...(includeProfit?{waste:'تكلفة الهدر (ضمن إجمالي المواد)'}:{}),labor:'أجور الفنيين والمساعدين',engineer:'الإشراف الهندسي',...(p.scenarios.some(s=>s.projectExpenses!==undefined)?{projectServices:'مصروفات خدمات المشروع'}:{}),pre:'قبل الضريبة',vat:'ضريبة المواد',post:'شامل ضريبة المواد',perMeter:'ريال/م² قبل الضريبة',incomplete:'غير مكتمل',review:'يحتاج مراجعة',covered:'مدرج في بنود مجمعة'}).map(([key,label])=>[label,...p.scenarios.map(s=>Math.round((totals(s)[key]||0)*100)/100)]),['نسبة الضريبة %',...p.scenarios.map(s=>Number(s.vat)||0)],...(includeProfit?[['هامش الربح من سعر البيع %',...p.scenarios.map(s=>profitPricing(s).margin)],['قيمة الربح المقترح قبل الضريبة',...p.scenarios.map(s=>profitPricing(s).profit)],['سعر البيع المقترح قبل الضريبة',...p.scenarios.map(s=>profitPricing(s).selling)]]:[]),['نطاق الأعمال',...p.scenarios.map(s=>s.scope)],['الملاحظات',...p.scenarios.map(s=>s.notes)]];}
const validReferenceParts=(number,year)=>/^[1-9][0-9]{0,16}$/.test(String(number??''))&&/^[0-9]{4}$/.test(String(year??''));
export function draftReference(s){return validReferenceParts(s?.draftQuoteNumber,s?.draftQuoteYear)?'MEP-'+s.draftQuoteYear+'-'+String(s.draftQuoteNumber).padStart(6,'0'):'';}
export function referenceNumber(row,snapshot=row?.snapshot){
 const s=snapshot?.scenario,number=s?.draftQuoteNumber??row?.draft_quote_number,year=s?.draftQuoteYear??row?.draft_quote_year;
 if(row?.quote_number&&row?.issued_on){
  const referenceYear=validReferenceParts(number,year)&&String(row.quote_number)===String(number)?String(year):String(row.issued_on).slice(0,4);
  return 'MEP-'+referenceYear+'-'+String(row.quote_number).padStart(6,'0');
 }
 return snapshot?.template?'مسودة غير مرقمة':draftReference(s)||'مسودة غير مرقمة';
}
// Commercial summary is derived from the reviewed bill of quantities for ONE unit.
export function reviewedTradePricing(s,trade){
 const pricing=quotePricingScenario(s),map=costMap(pricing.items),rows=pricing.items.filter(r=>r.trade===trade).map(r=>rowCost(r,map));
 const pending=rows.filter(c=>c.status==='غير مكتمل'||c.status==='يحتاج مراجعة').length;
 const amount=Math.round((rows.reduce((n,r)=>n+r.total,0)+Number.EPSILON)*100)/100;
 return {pending,amount,ready:pending===0&&amount>0};
}
export function deriveRiahMepDraft(s){
 const q=riahMepDraftOK(s.riahMepDraft)?s.riahMepDraft:newRiahMepQuote();
 const p=reviewedTradePricing(s,'سباكة'),e=reviewedTradePricing(s,'كهرباء');
 return {...q,plumbingPrice:p.ready?p.amount:'',electricPrice:e.ready?e.amount:''};
}
export function quoteIssueError(snapshot){
 if(!validQuoteSnapshot(snapshot))return 'راجع بيانات العميل والمشروع والكميات والأسعار.';
 const {project:p,scenario:s}=snapshot;
 if(s.fromPriceBasket&&(!basketSelectionOK(s.items)||s.items.some(r=>!r.excluded&&!(rowCost(r).qty>0))))return 'أدخل كمية فعلية أو استبعد كل بند مضاف من سلة الأسعار.';
 if(!p.client.trim())return 'أدخل اسم العميل قبل المراجعة.';
 if(s.fromPriceBasket&&!s.quoteKind&&(s.vat===''||!Number.isFinite(Number(s.vat))||Number(s.vat)<0||Number(s.vat)>100))return 'أدخل نسبة ضريبة المواد قبل الاعتماد.';
 if(s.quoteKind===RIAH_MEP_KIND){
  const q=deriveRiahMepDraft(s);
  if(riahMepQuoteError(q)||q.plumbingPrice!==s.riahMepDraft.plumbingPrice||q.electricPrice!==s.riahMepDraft.electricPrice)return 'أكمل مراجعة بنود السباكة والكهرباء وعدد الوحدات قبل الاعتماد.';
 }else if(!s.quoteKind){
  const t=totals(s);
  if(t.incomplete||t.review||!(t.pre>0))return 'أكمل تسعير ومراجعة جميع البنود المنطبقة قبل الاعتماد.';
 }
 return '';
}
export function quoteSnapshot(p,s){
 const selected=quotePricingScenario(s);
 const {concealedDraft,riahDraft,riahMepDraft,quoteKind,quoteItems,quoteSource,quoteScope,quoteNotes,quoteProjectExpenses,quoteVat,requestQuoteNumber,...base}=selected;
 const concealed=quoteKind===HVAC_QUOTE_KIND,riah=quoteKind===RIAH_QUOTE_KIND,riahMep=quoteKind===RIAH_MEP_KIND;
 if(draftReference(s)&&!base.quoteDate)base.quoteDate=quoteDateOrToday(base.quoteDate);
 // Keep the approved price snapshot independent of the live catalogue and the rest of the detailed estimate.
 if(isBasketQuote(s)){
  base.fromPriceBasket=true;
  if(!riahMep&&Array.isArray(quoteProjectExpenses)){base.quoteProjectExpenses=quoteProjectExpenses;base.projectExpenses=undefined;}
  base.scope=typeof quoteScope==='string'&&quoteScope.trim()?quoteScope:'يقتصر العرض على البنود والكميات المحددة في جدول الأسعار.';
  base.notes=typeof quoteNotes==='string'?quoteNotes:'';
 }
 return {project:{id:p.id,name:studyProjectName(p),projectId:p.projectId||'',client:p.client||'',location:studyLocation(p),validity:p.validity||'',...(p.district?{district:p.district}: {})},
 scenario:concealed?{...base,quoteKind,concealedDraft}:riah?{...base,quoteKind,riahDraft}:riahMep?{...base,quoteKind,riahMepDraft:deriveRiahMepDraft(s)}:base,
 amounts:concealed?hvacTotals(concealedDraft):riah?riahTotals(riahDraft):riahMep?riahMepTotals(deriveRiahMepDraft(s)):totals(selected)};
}
export function validQuoteSnapshot(snapshot){const p=snapshot?.project,s=snapshot?.scenario;return !!(p&&s&&typeof p.id==='string'&&p.id.length<=160&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=300&&typeof s.title==='string'&&s.title.trim()&&s.title.length<=300&&typeof s.id==='string'&&s.id.length<=160&&['client','location','validity','projectId','district'].every(k=>p[k]==null||typeof p[k]==='string'&&p[k].length<=300)&&workspaceOK({projects:[{id:p.id,name:p.name,scenarios:[s]}]})&&(!s.quoteKind||typeof p.client==='string'&&p.client.trim()&&(s.quoteKind===HVAC_QUOTE_KIND&&!hvacQuoteError(s.concealedDraft)||s.quoteKind===RIAH_QUOTE_KIND&&!riahQuoteError(s.riahDraft)||s.quoteKind===RIAH_MEP_KIND&&!riahMepQuoteError(s.riahMepDraft))));}


// Static template preview has no client, project, historical quantities, amounts or reference.
export function blankQuoteSnapshot(p,s){
 const template={...s,unitCount:undefined,quoteDate:undefined,draftQuoteNumber:undefined,draftQuoteYear:undefined,requestQuoteNumber:undefined,projectExpenses:undefined,quoteProjectExpenses:undefined,quoteVat:undefined,quoteRevisionOf:undefined,title:'',area:'',basement:'',baths:'',rooms:'',items:s.items.map(r=>({...r,qty:r.qty.map(()=>''),material:findMepService(s.serviceKey)?.laborOnly?0:'',labor:'',wastePercent:undefined,reviewed:false,excluded:false,note:'',description:''})),...(Array.isArray(s.quoteItems)?{quoteItems:s.quoteItems.map(r=>({...r,description:''}))}:{}),riahDraft:newRiahQuote(),riahMepDraft:newRiahMepQuote(),concealedDraft:newHvacQuote()};
 const blank=quoteSnapshot({...p,name:'',projectName:'',client:'',location:'',district:'',validity:'',projectId:''},template);
 return {...blank,template:true};
}



