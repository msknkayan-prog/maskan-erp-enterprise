import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate';
const xmlEscape=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const col=n=>{let s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)}return s};
// Preserve the existing single-sheet export contract; cost reports use named sheets.
export function workbookBytes(rows){return multiSheetWorkbookBytes([{name:'الموظفون',rows}]);}
export function multiSheetWorkbookBytes(sheets){
 if(!Array.isArray(sheets)||!sheets.length)throw Error('لا توجد أوراق للتصدير');
 const files={
  '_rels/.rels':strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
 };
 const overrides=[],relations=[],names=[];
 for(const [i,{name,rows}] of sheets.entries()){
  if(!Array.isArray(rows)||!rows.length||!Array.isArray(rows[0]))throw Error('لا توجد بيانات ورقة التصدير');
  const n=i+1,path='xl/worksheets/sheet'+n+'.xml';
  const cols=rows[0].map((_,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="24" customWidth="1"/>').join('');
  const cells=rows.map((r,k)=>'<row r="'+(k+1)+'">'+r.map((v,j)=>typeof v==='number'&&Number.isFinite(v)?'<c r="'+col(j+1)+(k+1)+'"><v>'+v+'</v></c>':'<c r="'+col(j+1)+(k+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xmlEscape(v)+'</t></is></c>').join('')+'</row>').join('');
  files[path]=strToU8('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"/></sheetViews><cols>'+cols+'</cols><sheetData>'+cells+'</sheetData></worksheet>');
  overrides.push('<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>');
  relations.push('<Relationship Id="rId'+n+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+n+'.xml"/>');
  names.push('<sheet name="'+xmlEscape(name)+'" sheetId="'+n+'" r:id="rId'+n+'"/>');
 }
 files['[Content_Types].xml']=strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+overrides.join('')+'</Types>');
 files['xl/workbook.xml']=strToU8('<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+names.join('')+'</sheets></workbook>');
 files['xl/_rels/workbook.xml.rels']=strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+relations.join('')+'</Relationships>');
 return zipSync(files);
}
export function readXlsx(bytes){const files=unzipSync(bytes,{filter:file=>file.originalSize<15*1024*1024});let total=Object.values(files).reduce((n,v)=>n+v.length,0);if(total>30*1024*1024)throw Error('ملف Excel كبير بعد فك الضغط');const parse=x=>{const doc=new DOMParser().parseFromString(strFromU8(x),'application/xml');if(doc.querySelector('parsererror'))throw Error('ملف Excel غير صالح');return doc};const strings=files['xl/sharedStrings.xml']?[...parse(files['xl/sharedStrings.xml']).getElementsByTagName('si')].map(n=>n.textContent):[];const book=parse(files['xl/workbook.xml']),first=book.getElementsByTagName('sheet')[0];const relId=first.getAttribute('r:id');const rels=parse(files['xl/_rels/workbook.xml.rels']);const rel=[...rels.getElementsByTagName('Relationship')].find(r=>r.getAttribute('Id')===relId);if(!rel||rel.getAttribute('TargetMode')==='External')throw Error('ورقة غير مدعومة');let path=rel.getAttribute('Target');path=path.startsWith('/')?path.slice(1):'xl/'+path;path=path.replace('xl/xl/','xl/');const sheet=parse(files[path]);const rows=[...sheet.getElementsByTagName('row')].map(row=>{const out=[];for(const c of row.getElementsByTagName('c')){if(c.getElementsByTagName('f').length)throw Error('استورد ملف قيم فقط دون معادلات');const ref=(c.getAttribute('r')||'').match(/^[A-Z]+/);if(!ref)continue;let index=0;for(const char of ref[0])index=index*26+char.charCodeAt(0)-64;let value=c.getElementsByTagName('v')[0]?.textContent||'';if(c.getAttribute('t')==='s')value=strings[Number(value)]||'';if(c.getAttribute('t')==='inlineStr')value=c.getElementsByTagName('is')[0]?.textContent||'';out[index-1]=value;}return Array.from({length:out.length},(_,i)=>out[i]||'')}).filter(r=>r.some(Boolean));if(rows.length>501)throw Error('الحد الأقصى 500 موظف لكل دفعة');return rows;}
