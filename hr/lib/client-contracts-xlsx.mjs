import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';
import {contractUnitTypes,normalizeContractUnitType,inferContractUnitType} from './contract-unit-types.mjs';

// Deliberately constrained SpreadsheetML reader/writer: data only, no macros or formula execution.
// Import template expects "عقود العملاء" as its first worksheet.
const previousColumns=[
 ['company','الشركة'],['contract_no','رقم العقد'],['customer','اسم العميل'],['project_name','اسم المشروع'],
 ['project_manager','مدير المشروع'],['contract_type','تصنيف العقد'],['signed_date','تاريخ توقيع العقد'],
 ['start_date','بداية المشروع'],['end_date','نهاية المشروع'],['base_ex_vat','قيمة العقد قبل الضريبة'],
 ['vat_rate','نسبة ضريبة القيمة المضافة %'],['customer_phone','هاتف العميل'],['customer_email','بريد العميل'],
 ['customer_vat_no','الرقم الضريبي للعميل'],['site_location','موقع المشروع'],
 ['contract_subject','وصف أعمال العقد'],['client_reference','رقم مرجع العميل'],
 ['retention_percent','نسبة حجز الضمان %'],['notes','ملاحظات'],
 ['vat_amount','قيمة ضريبة العقد'],['total_inc_vat','قيمة العقد شامل الضريبة'],
 ['amount_paid','المبالغ المستلمة شامل الضريبة'],['amount_remaining','المتبقي شامل الضريبة'],
 ['contract_status','حالة المشروع'],['project_progress_percent','نسبة الإنجاز %'],['closure_date','تاريخ الإغلاق'],['unit_count','عدد الوحدات'],['unit_type','نوع الوحدة'],['actual_project_cost','التكلفة الفعلية قبل الضريبة'],['maintenance_percent','نسبة خصم الصيانة %'],['earned','مبلغ الإنجاز المستحق شامل الضريبة'],['due','المتبقي حسب الإنجاز'],['unitCost','تكلفة الوحدة'],['maintenance','خصم الصيانة'],['profit','صافي الربح المتوقع'],['profitPercent','نسبة الربح إلى التكلفة %'],['contract_attachment_count','عدد مرفقات العقد'],['opening_received','الرصيد الافتتاحي المحصل شامل الضريبة'],['opening_received_date','تاريخ الرصيد الافتتاحي'],['new_received','الدفعات الجديدة المستلمة']
];
const sourceColumns=[["customer","اسم العميل"],["proposed_project_name","اسم المشروع المقترح للاستبدال"],["project_name","المشروع حسب المنصة"],["contract_no","رقم العقد"],["company","الشركة المنفذة"],["department","القسم"],["contract_status","حالة المشروع"],["site_location","مكان المشروع"],["project_manager","مدير المشروع"],["site_engineer","مهندس الموقع"],["base_ex_vat","قيمة المشروع غير شامل الضريبة"],["total_inc_vat","اجمالي العقد شامل الضريبة 15%"],["amount_paid","المبلغ الواصل"],["amount_remaining","المبلغ الإجمالي المتبقي للمشروع"],["project_progress_percent","نسبة الإنجاز"],["earned","مبلغ نسبة الإنجاز المستحق"],["due","المتبقي علي العميل حسب نسبة الإنجاز"],["closure_date","تاريخ الاغلاق"],["start_date","تاريخ بداية المشروع"],["end_date","تاريخ نهاية المشروع"],["unit_count","عدد الوحدات"],["unit_type","نوع الوحدة /فلا -شقة -أدوار-مكتب-مسطح"],["unitCost","تكلفة الفلا الواحدة =التكلفة الفعلية للمشروع/عدد الوحدات"],["actual_project_cost","تكلفة المشروع الفعلية"],["maintenance","خصم قيمة اعمال الصيانة 0.005% من تكلفة المشروع"],["profit","صافي الأرباح"],["profitPercent","نسبة الأرباح =صافي الربح/اجمالي التكلفة"],["contract_addendum","ملحق العقد"],["contract_attachment_reference","ارفاق العقد"],["proposed_department","القسم المقترح"]];
export const contractColumns=[...sourceColumns,...previousColumns.filter(([key])=>!sourceColumns.some(([k])=>k===key))];
const derivedKeys=new Set(['vat_amount','total_inc_vat','amount_paid','amount_remaining','earned','due','unitCost','maintenance','profit','profitPercent','contract_attachment_count','new_received']);
export const contractImportKeys=contractColumns.map(([key])=>key).filter(key=>!derivedKeys.has(key));
const normalizeHeader=s=>String(s??'').normalize('NFKC').replace(/[\u064B-\u065F\u0670ـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
const headerAliases=new Map([...previousColumns,...sourceColumns,['contract_type','نوع العقد'],['project_name','المشروع حسب النصة'],['project_name','المشروع حسب المنصه'],['contract_addendum','ملحق العقد ة'],['company','الشركة المنفذه']].map(([key,label])=>[normalizeHeader(label),key]));
const required=['company','contract_no','customer','project_name','project_manager','contract_type','signed_date','start_date','end_date','base_ex_vat'];
const types=new Set(['سباكة وكهرباء','تشطيبات عامة','أعمال عظم','أعمال تكييف','أعمال دفاع مدني']);
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const pos=n=>{let x=n+1,s='';while(x){x--;s=String.fromCharCode(65+x%26)+s;x=Math.floor(x/26)}return s};
const sheetXml=(headers,entries,redColumn=-1)=>`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${headers.map((_,i)=>`<col min="${i+1}" max="${i+1}" width="${i===3||i===14?28:21}" customWidth="1"/>`).join('')}</cols><sheetData>${[headers,...entries].map((row,i)=>`<row r="${i+1}">${row.map((v,j)=>{
 const r=pos(j)+(i+1);
 const value=v===null||v===undefined?'':v;
 // Always emit as strings so contract identifiers preserve leading zeros.
 return `<c r="${r}" t="inlineStr" s="${i===0?1:j===redColumn&&value!==''?2:0}"><is><t xml:space="preserve">${esc(value)}</t></is></c>`;
}).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${pos(headers.length-1)}${entries.length+1}"/></worksheet>`;
const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><sz val="11"/><color rgb="FFA61B1B"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF21231F"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`;
// Register exports omit only the two redundant reference columns; import templates retain them for compatibility.
const referenceFields=new Set(['contract_addendum','contract_attachment_reference']);
export function buildContractsXlsx(rows=[],sample=false,unified=false,omitReferences=unified){
 const included=contractColumns.map(([key],i)=>({key,i})).filter(({key})=>!omitReferences||!referenceFields.has(key));
 const headers=included.map(({i})=>contractColumns[i][1]);
 if(unified)headers.push('حالة المراجعة','ملاحظات المراجعة','أسماء المرفقات');
 const sampleValues={company:'مسكن الكيان',contract_no:'CTR-0001',customer:'عميل تجريبي',project_name:'مشروع تجريبي',project_manager:'مدير المشروع',contract_type:'أعمال تكييف',signed_date:'2026-11-11',start_date:'2026-11-15',end_date:'2027-05-30',base_ex_vat:'100000',vat_rate:'15'};
 const entries=sample?[included.map(({key})=>sampleValues[key]??'')]:omitReferences?rows.map(row=>[...included.map(({i})=>row[i]),...row.slice(contractColumns.length)]):rows;
 const docs={
 '[Content_Types].xml':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
 '_rels/.rels':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
 'xl/workbook.xml':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="عقود العملاء" sheetId="1" r:id="rId1"/></sheets></workbook>`,
 'xl/_rels/workbook.xml.rels':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
 'xl/styles.xml':styles,
 'xl/worksheets/sheet1.xml':sheetXml(headers,entries,unified?headers.length-2:-1)
 };
 return zipSync(Object.fromEntries(Object.entries(docs).map(([k,v])=>[k,strToU8(v)])),{level:6});
}
const decodeXml=s=>String(s).replace(/&#(x[0-9a-f]+|\d+);/gi,(m,v)=>{const n=v[0].toLowerCase()==='x'?parseInt(v.slice(1),16):Number(v);return n>=0&&n<=0x10ffff?String.fromCodePoint(n):m;}).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
const attr=(tag,k)=>(tag.match(new RegExp('(?:^|\\s)'+k+'="([^"]*)"'))||[])[1]||'';
const content=xml=>([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m=>decodeXml(m[1])).join(''));
const colIdx=ref=>{const a=ref.match(/^[A-Z]+/i)?.[0]?.toUpperCase()||'';let x=0;for(const c of a)x=x*26+(c.charCodeAt(0)-64);return x-1};
export function parseContractsXlsx(bytes,{maxRows=500,maxBytes=5*1024*1024}={}){
 if(bytes.byteLength>maxBytes)throw Error('ملف Excel يتجاوز الحد المسموح 5 ميجابايت');
 let archive;try{archive=unzipSync(bytes,{filter:file=>file.name==='xl/worksheets/sheet1.xml'||file.name==='xl/sharedStrings.xml'||file.name==='xl/worksheets/_rels/sheet1.xml.rels'});}catch{throw Error('ملف غير صالح؛ اختر ملف XLSX حديث');}
 const sheet=archive['xl/worksheets/sheet1.xml'];if(!sheet)throw Error('الورقة الأولى غير موجودة؛ استخدم قالب عقود العملاء');
 // Excel writers use either unprefixed tags or namespace-prefixed tags (<x:row>).
 const stripXmlNamespaces=value=>value.replace(/(<\/?)[A-Za-z_][\w.-]*:/g,'$1');
 const xml=stripXmlNamespaces(strFromU8(sheet));if(xml.length>6000000)throw Error('ملف Excel كبير جدًا');
 const sharedXml=archive['xl/sharedStrings.xml']?stripXmlNamespaces(strFromU8(archive['xl/sharedStrings.xml'])):'';
 const shared=[...sharedXml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map(m=>content(m[1]));
 const relXml=archive['xl/worksheets/_rels/sheet1.xml.rels']?stripXmlNamespaces(strFromU8(archive['xl/worksheets/_rels/sheet1.xml.rels'])):'';
 const externalLinks=new Map();
 for(const m of relXml.matchAll(/<Relationship\b([^>]*)\/?\s*>/g)){
  const link=decodeXml(attr(m[1],'Target'));if(attr(m[1],'TargetMode')!=='External'||!attr(m[1],'Type').endsWith('/hyperlink'))continue;
  try{const u=new URL(link);if(u.protocol==='https:'&&!u.username&&!u.password)externalLinks.set(attr(m[1],'Id'),u.href);}catch{}
 }
 const cellLinks=new Map();for(const m of xml.matchAll(/<hyperlink\b([^>]*)\/?\s*>/g)){const ref=attr(m[1],'ref'),id=attr(m[1],'r:id');if(/^[A-Z]+\d+$/.test(ref)&&externalLinks.has(id))cellLinks.set(ref,externalLinks.get(id));}
 const rows=[],formulaRows=[],rowNumbers=[];
 for(const m of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)){
  const cells=Array(100).fill(''),formulas=new Set();
  for(const c of m[2].matchAll(/<c\b([^>]*)(?:\/\>|>([\s\S]*?)<\/c>)/g)){
   const index=colIdx(attr(c[1],'r'));if(index<0||index>=cells.length)continue;
   const body=c[2]||'';
   if(/<f(?:\s|>|\/)/.test(body))formulas.add(index);
   const type=attr(c[1],'t'),v=body.match(/<v>([\s\S]*?)<\/v>/)?.[1]||'';
   cells[index]=type==='inlineStr'?content(body):type==='s'?(shared[Number(v)]||''):decodeXml(v);
  }
  rows.push(cells.map(x=>String(x??'').trim()));formulaRows.push(formulas);rowNumbers.push(Number(attr(m[1],'r'))||rows.length);
  if(rows.length>maxRows+1)throw Error('الحد الأقصى لكل عملية استيراد '+maxRows+' عقد');
 }
 if(!rows.length)throw Error('الملف فارغ');
 const header=rows[0],mapped=header.map(h=>headerAliases.get(normalizeHeader(h))||'');
 if(header.some(h=>normalizeHeader(h)===normalizeHeader('حالة المراجعة'))&&header.some(h=>normalizeHeader(h)===normalizeHeader('ملاحظات المراجعة')))throw Error('هذا تقرير السجل الموحد للمراجعة وليس قالب اعتماد العقود. استخدم قالب الاستيراد المخصص أو عدّل العقد داخل السجل.');
 const present=new Set(mapped.filter(Boolean));
 if(!['company','contract_no','customer','project_name','base_ex_vat'].every(k=>present.has(k)))throw Error('الملف لا يحتوي أعمدة الشركة ورقم العقد والعميل والمشروع وقيمة العقد؛ استخدم القالب المحدّث.');
 if(mapped.filter(Boolean).length!==present.size)throw Error('يتضمن الملف عنوان عمود مكررًا.');
 const sourceStyle=header.some(h=>normalizeHeader(h)===normalizeHeader('نسبة الإنجاز'));
 const legacySource=sourceStyle&&!present.has('opening_received');
 const imported=[],parseErrors=[];
 const numeric=s=>String(s??'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[,٬\s]/g,'').replace('٫','.');
 const excelDate=s=>{if(!s)return '';if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;const m=s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');if(/^\d{5}$/.test(s)&&Number(s)<=100000)return new Date(Date.UTC(1899,11,30)+Number(s)*86400000).toISOString().slice(0,10);return s;};
 for(let i=1;i<rows.length;i++){
  const values=rows[i];if(!values.some(Boolean))continue;
  const line=rowNumbers[i],raw=Object.fromEntries(mapped.flatMap((k,j)=>k?[[k,values[j]]]:[]));
  for(const key of ['contract_attachment_reference','contract_addendum']){const j=mapped.indexOf(key),url=j>=0?cellLinks.get(pos(j)+line):null;if(url)raw[key]=url;}
  const row={line,...Object.fromEntries(contractImportKeys.map(k=>[k,raw[k]??'']))};
  for(const j of formulaRows[i])if(mapped[j]&&!derivedKeys.has(mapped[j]))parseErrors.push('السطر '+line+': يجب تحويل صيغة '+header[j]+' إلى قيمة ثابتة قبل الاستيراد.');
  for(const key of ['signed_date','start_date','end_date','closure_date','opening_received_date'])row[key]=excelDate(row[key]);
  for(const key of ['base_ex_vat','vat_rate','retention_percent','opening_received','actual_project_cost','unit_count','maintenance_percent','project_progress_percent'])row[key]=numeric(row[key]);
  for(const key of ['vat_rate','retention_percent','maintenance_percent','project_progress_percent'])if(row[key].endsWith('%'))row[key]=row[key].slice(0,-1);else if(key==='project_progress_percent'&&sourceStyle&&row[key]!==''&&Number(row[key])<=1)row[key]=String(Number(row[key])*100);
  if(!row.contract_type){const deptTypes={'التشطيبات':'تشطيبات عامة','التكييف':'أعمال تكييف','العظم':'أعمال عظم','الدفاع المدني':'أعمال دفاع مدني','السباكة والكهرباء':'سباكة وكهرباء'};row.contract_type=types.has(row.department)?row.department:(deptTypes[row.department]||'');}
  if((legacySource||row.opening_received==='')&&mapped.some((k,j)=>k==='amount_paid'&&formulaRows[i].has(j)&&values[j]===''))parseErrors.push('السطر '+line+': المبلغ الواصل بصيغة دون قيمة مخزنة؛ احفظ قيمة ثابتة.');
  if((legacySource||row.opening_received==='')&&numeric(raw.amount_paid)!==''&&Number(numeric(raw.amount_paid))>0)row.opening_received=numeric(raw.amount_paid);
  if(row.opening_received===''&&numeric(raw.amount_paid)!==''&&(!Number.isFinite(Number(numeric(raw.amount_paid)))||Number(numeric(raw.amount_paid))<0))parseErrors.push('السطر '+line+': المبلغ الواصل غير صالح');
  if(!row.maintenance_percent)row.maintenance_percent='0.005';
  if(!row.retention_percent)row.retention_percent='0';
  if(row.unit_type)row.unit_type=normalizeContractUnitType(row.unit_type)||row.unit_type;else row.unit_type=inferContractUnitType(row.contract_subject,row.project_name,row.proposed_project_name)||'';
  imported.push(row);
 }
 const errors=[...parseErrors],seen=new Set();
 for(const row of imported){
  for(const key of required)if(!row[key])errors.push('السطر '+row.line+': '+contractColumns.find(c=>c[0]===key)[1]+' مطلوب');
  if(row.contract_type&&!types.has(row.contract_type))errors.push('السطر '+row.line+': تصنيف العقد غير معتمد');
  for(const key of ['signed_date','start_date','end_date','closure_date','opening_received_date'])if(row[key]&&(!/^\d{4}-\d{2}-\d{2}$/.test(row[key])||!Number.isFinite(Date.parse(row[key]))||new Date(row[key]).toISOString().slice(0,10)!==row[key]))errors.push('السطر '+row.line+': التاريخ يجب أن يكون YYYY-MM-DD');
  if(row.start_date&&row.end_date&&row.end_date<row.start_date)errors.push('السطر '+row.line+': تاريخ النهاية يسبق البداية');
  for(const key of ['base_ex_vat','vat_rate','retention_percent'])if(row[key]!==''&&(!Number.isFinite(Number(row[key]))||Number(row[key])<0))errors.push('السطر '+row.line+': قيمة '+key+' غير صالحة');
  if(row.vat_rate!==''&&Number(row.vat_rate)>100)errors.push('السطر '+row.line+': نسبة الضريبة أكبر من 100%');
  if(row.closure_date&&row.start_date&&row.closure_date<row.start_date)errors.push('السطر '+row.line+': تاريخ الإغلاق يسبق البداية');
  for(const key of ['project_progress_percent','maintenance_percent','actual_project_cost','unit_count'])if(row[key]!==''&&(!Number.isFinite(Number(row[key]))||Number(row[key])<0||(['project_progress_percent','maintenance_percent'].includes(key)&&Number(row[key])>100)||(key==='unit_count'&&(!Number.isInteger(Number(row[key]))||Number(row[key])<1))))errors.push('السطر '+row.line+': قيمة '+key+' غير صالحة');
  if(row.unit_type&&!contractUnitTypes.includes(row.unit_type))errors.push('السطر '+row.line+': نوع الوحدة غير صالح');
  const statusMap={'ساري':'active','قيد التنفيذ':'active','جاري التنفيذ':'active','جار التنفيذ':'active','مكتمل':'completed','منتهي':'completed','منتهى':'completed','مغلق':'completed','متوقف':'suspended','معلق':'suspended'};if(statusMap[row.contract_status])row.contract_status=statusMap[row.contract_status];if(row.contract_status&&!['active','completed','suspended'].includes(row.contract_status))errors.push('السطر '+row.line+': حالة المشروع غير صالحة');
  if(row.opening_received!==''&&(!Number.isFinite(Number(row.opening_received))||Number(row.opening_received)<0))errors.push('السطر '+row.line+': الرصيد الافتتاحي غير صالح');
  if(Number(row.opening_received)>0&&!row.opening_received_date)errors.push('السطر '+row.line+': تاريخ الرصيد الافتتاحي مطلوب');
  const sig=row.company+'::'+row.contract_no;if(seen.has(sig))errors.push('السطر '+row.line+': رقم العقد مكرر داخل الملف');seen.add(sig);
 }
 return {rows:imported,errors};
}
export function exportContractRows(contracts,summary){
 return contracts.map(c=>{
  const b=summary(c);
  const derived={vat_amount:b.vat,total_inc_vat:b.all,amount_paid:b.paid,amount_remaining:b.remaining,earned:b.earned,due:b.due,unitCost:b.unitCost,maintenance:b.maintenance,profit:b.profit,profitPercent:b.profitPercent,contract_attachment_count:b.contract_attachment_count,new_received:b.newPaid};
  return contractColumns.map(([key])=>key==='vat_rate'?Number(c.vat_rate||0)*100:key==='opening_received'?Number(c.opening_received||0):key==='project_progress_percent'?(c[key]==null?'':String(c[key])+'%'):key==='contract_status'?({active:'ساري',completed:'مكتمل',suspended:'متوقف',archived:'مؤرشف'}[c[key]]||''):Object.hasOwn(derived,key)?derived[key]??'':c[key]??'');
 });
}
