import {resolvePaperMargins,paperMarginCss,appendCompanyPaperFooter} from './company-paper-layout.mjs';
// Paint the already-loaded brand into the print sheet. A fresh <img> can
// still be waiting to decode when the browser captures its print snapshot.
function copyRecordForPrint(node) {
  const doc = node.ownerDocument;
  if (node.nodeType === 1 && node.matches('img[data-print-brand]')) {
    if (node.style.display === 'none') return doc.createDocumentFragment();
    if (!node.complete || !node.naturalWidth || !node.naturalHeight) {
      throw Error('لم يكتمل تحميل صور النموذج. افتح «معاينة الطباعة» ثم اضغط «طباعة / حفظ PDF» بعد اكتمال التحميل.');
    }
    const bitmap = doc.createElement('canvas');
    const scale = Math.min(1, 2000 / Math.max(node.naturalWidth, node.naturalHeight));
    bitmap.width = Math.max(1, Math.round(node.naturalWidth * scale));
    bitmap.height = Math.max(1, Math.round(node.naturalHeight * scale));
    const context = bitmap.getContext('2d');
    if (!context) throw Error('تعذر تجهيز صور النموذج للطباعة. أعد فتح المعاينة.');
    context.drawImage(node, 0, 0, bitmap.width, bitmap.height);
    bitmap.dataset.printBrand = node.dataset.printBrand;
    bitmap.setAttribute('role', 'img');
    bitmap.setAttribute('aria-label', node.alt);
    bitmap.className = node.className;
    bitmap.style.cssText = node.style.cssText;
    return bitmap;
  }
  const copy = node.cloneNode(false);
  for (const child of node.childNodes) copy.appendChild(copyRecordForPrint(child));
  return copy;
}

// Keep ordinary documents on a single A4 page without forcing long reports
// into tiny type. Width must fit; height is allowed to paginate if needed.
export function adaptivePrintPlan(pageWidth,pageHeight,contentWidth,contentHeight,minScale=.82){
 const pw=Math.max(1,Number(pageWidth)||1),ph=Math.max(1,Number(pageHeight)||1);
 const cw=Math.max(1,Number(contentWidth)||1),ch=Math.max(1,Number(contentHeight)||1);
 const widthScale=Math.min(1,pw/cw),singleScale=Math.min(widthScale,ph/ch);
 const threshold=Math.max(.65,Math.min(1,Number(minScale)||.82));
 if(singleScale>=threshold||ch*widthScale<=ph)return {mode:'single',scale:singleScale,estimatedPages:1};
 const target=Math.max(2,Math.floor(ch*widthScale/ph));
 const compact=Math.min(widthScale,(target*ph-2)/ch);
 const scale=target<=3&&compact>=threshold?compact:widthScale;
 return {mode:'flow',scale,estimatedPages:Math.ceil(ch*scale/ph)};
}

// Measure at the final paper width before the browser paginates the document.
export function installSinglePagePrint(target, {record, landscape = false, marginMm = 10, centerHorizontally = false, suppressBrowserHeaders = false, minScale = .82, paperLayout = null} = {}) {
  const doc = target.document;
  let sheet, styles;
  function reset() {
    sheet?.remove();
    styles?.remove();
    doc.documentElement.classList.remove('printing-one-form');
  }
  function prepare() {
    reset();
    const source = record || doc.body;
    if (!source.isConnected) return;
    const margin = Number.isFinite(marginMm) ? Math.max(8, Math.min(20, marginMm)) : 10;
    const edges=resolvePaperMargins(paperLayout,margin);
    const hasCustomMargins=Object.keys(paperLayout?.margins||{}).length>0;
    const width = (landscape ? 297 : 210) - edges.left - edges.right - 2;
    const height = (landscape ? 210 : 297) - edges.top - edges.bottom - 2;
    sheet = doc.createElement('div');
    sheet.className = 'single-print-sheet';
    const content = doc.createElement('div');
    content.className = 'single-print-content';
    try {
      if (record) content.append(copyRecordForPrint(record));
      else for (const child of Array.from(source.children)) {
        if (!child.matches('button, script, style, .print-brand-status')) content.append(copyRecordForPrint(child));
      }
    } catch (error) {
      content.replaceChildren();
      const message = doc.createElement('p');
      message.dir = 'rtl';
      message.textContent = error.message;
      content.append(message);
    }
    appendCompanyPaperFooter(doc,content,paperLayout);
    sheet.append(content);
    styles = doc.createElement('style');
    // Use the same print styles for measurement even in browsers that dispatch
    // beforeprint while the document still matches screen media.
    const printRules = [];
    for (const css of doc.styleSheets) {
      let rules;
      try { rules = css.cssRules; } catch { continue; }
      for (const rule of rules) {
        if (rule.media?.mediaText === 'print') printRules.push(...Array.from(rule.cssRules, r => r.cssText));
      }
    }
    // Chromium omits native URL/title/date headers when the page margins are zero.
    // Preserve the selected document margins inside the printable sheet instead.
    const zeroPageMargins=suppressBrowserHeaders;
    const pageMargin = zeroPageMargins ? '0mm' : paperMarginCss(edges);
    const internalTop = zeroPageMargins ? edges.top + 1 : 0;
    const internalRight=zeroPageMargins&&hasCustomMargins?edges.right:0;
    const internalLeft=zeroPageMargins&&hasCustomMargins?edges.left:0;
    styles.textContent = printRules.join('\n') + `
      @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: ${pageMargin}; }
      html.printing-one-form, html.printing-one-form body {display:block!important; margin:0!important; padding:0!important; min-height:0!important; height:auto!important; max-width:none!important; overflow:visible!important; background:white!important}
      html.printing-one-form body {padding-top:${internalTop}mm!important; padding-right:${internalRight}mm!important; padding-left:${internalLeft}mm!important; box-sizing:border-box!important}
      .printing-one-form body > :not(.single-print-sheet) {display:none!important}
      .single-print-sheet {display:block!important; position:relative; width:${width}mm; height:${height}mm; margin:0 auto; overflow:visible; break-inside:avoid}
      .single-print-content {position:absolute; top:0; right:0; width:100%; display:flow-root; transform-origin:top right; overflow-wrap:anywhere}
      .single-print-content button {display:none!important}
      .single-print-content .record-paper {display:flow-root!important; margin:0!important; padding:0!important; min-height:0!important; height:auto!important}
      .single-print-content .paper-data-table th,.single-print-content .paper-data-table td {padding:3px 6px!important}
      .single-print-content .paper-signatures>div {min-height:0!important}
      .single-print-content .paper-approval-line {min-height:20px!important;padding:3px!important}
      .single-print-content .paper-footer {margin-top:5px!important;padding:4px!important}
      .single-print-content {print-color-adjust:exact;-webkit-print-color-adjust:exact;}
      .single-print-content table {max-width:100%;page-break-inside:auto;}
      .single-print-content thead {display:table-header-group;}
      .single-print-content tfoot {display:table-row-group;}
      .single-print-content tr {break-inside:avoid;page-break-inside:avoid;}
      .single-print-content :is(h1,h2,h3,.heading,.paper-approval-heading,.pc-section-title,.approval-title) {break-after:avoid;page-break-after:avoid;}
      .single-print-content :is(.sign,.approvals,.approval,.paper-signatures,.paper-footer,.pc-note) {break-inside:avoid;}
      .single-print-content :is(.table-wrap,.cf-table,.project-register-table,.members-table-scroll,.loan-register-scroll) {max-height:none!important;height:auto!important;overflow:visible!important;}
      .single-print-content .pc-paper table:not(.pc-approval) {break-inside:auto!important;overflow:visible!important;}
      .single-print-sheet[data-pagination="flow"] {height:auto!important;overflow:visible!important;break-inside:auto!important;page-break-inside:auto!important;}
      .single-print-sheet[data-pagination="flow"] > .single-print-content {position:static!important;right:auto;left:auto;top:auto;display:block!important;margin-inline:auto;transform:none!important;}
      ${record ? '' : '.single-print-content th,.single-print-content td {padding:4px 6px;line-height:1.4;overflow-wrap:anywhere}.single-print-content h1 {margin:7px 0}.single-print-content header {padding-block:7px;margin-block-end:6px}.single-print-content .sign>div {min-height:65px;padding:7px}.single-print-content .sign p {margin-top:12px}.single-print-content footer {margin-top:8px;padding:6px}'}
    `;
    doc.head.append(styles);
    doc.body.append(sheet);
    doc.documentElement.classList.add('printing-one-form');
    // Do not lock large tables into an absolutely positioned/clipped sheet.
    const plan=adaptivePrintPlan(sheet.clientWidth,sheet.clientHeight,content.scrollWidth,content.scrollHeight,minScale);
    const scale=plan.scale;
    sheet.dataset.pagination=plan.mode;
    content.style.width = width + 'mm';
    if(plan.mode==='flow'){
      content.style.zoom=String(scale);
      // Multi-page output needs real margins on every page, not only the first.
      if(zeroPageMargins)styles.textContent += '\n@page { size: A4 '+(landscape?'landscape':'portrait')+'; margin: '+paperMarginCss(edges)+'; } html.printing-one-form body {padding:0!important;}';
    } else if (centerHorizontally) {
      // Absolute positioning with a centered transform keeps equal side margins even when scaled.
      content.style.left = '50%';
      content.style.right = 'auto';
      content.style.transformOrigin = 'top center';
      content.style.transform = 'translateX(-50%) scale(' + scale + ')';
    } else content.style.zoom = String(scale);
  }
  target.addEventListener('beforeprint', prepare);
  target.addEventListener('afterprint', reset);
  return () => {
    target.removeEventListener('beforeprint', prepare);
    target.removeEventListener('afterprint', reset);
    reset();
  };
}

// Fetching an immutable logo file is read-only. Keep its decoded bytes only
// in the current workspace session; never persist signatures, stamps or
// document-scoped branding in this cache.
async function readBrandImage(source,signal){
 const response=await fetch(source,{cache:'no-store',signal});
 if(signal.aborted||response.status===204)return null;
 if(!response.ok)throw Error('brand unavailable');
 const blob=await response.blob();
 const reader=new FileReader();
 return await new Promise((resolve,reject)=>{
  reader.onload=()=>resolve(reader.result);
  reader.onerror=reject;
  reader.readAsDataURL(blob);
 });
}
export function createPrintLogoCache({origin='',sourceDocument=null,limit=12,ttlMs=300000}={}){
 const entries=new Map();
 let controller=new AbortController();
 const identify=source=>{
  try{
   const url=new URL(source,origin);
   if(url.origin!==origin)return '';
   if(url.pathname==='/maskan-logo.jpg'&&!url.search)return url.href;
   const id=url.searchParams.get('id')||'';
   return url.pathname==='/api/files'&&url.searchParams.get('logo')==='1'&&/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i.test(id)&&[...url.searchParams.keys()].every(k=>k==='id'||k==='logo')?url.href:'';
  }catch{return '';}
 };
 function get(source){
  const key=identify(source);
  if(!key)return undefined;
  const previous=entries.get(key);
  if(previous&&previous.expires>Date.now())return previous.promise;
  entries.delete(key);
  // The company card often already contains a decoded copy. Reuse it without
  // another request if it can be drawn safely in the current origin.
  const existing=Array.from(sourceDocument?.images||[]).find(img=>img.complete&&img.naturalWidth&&identify(img.currentSrc||img.src)===key);
  const signal=controller.signal;
  const promise=(async()=>{
   if(existing){
    try{
     const canvas=sourceDocument.createElement('canvas'),scale=Math.min(1,1600/Math.max(existing.naturalWidth,existing.naturalHeight));
     canvas.width=Math.max(1,Math.round(existing.naturalWidth*scale));canvas.height=Math.max(1,Math.round(existing.naturalHeight*scale));
     const ctx=canvas.getContext('2d');if(!ctx)throw Error();
     ctx.drawImage(existing,0,0,canvas.width,canvas.height);
     return canvas.toDataURL('image/png');
    }catch{/* authorized fetch fallback */}
   }
   return await readBrandImage(key,signal);
  })();
  const entry={promise,expires:Date.now()+ttlMs};
  entries.set(key,entry);
  while(entries.size>limit)entries.delete(entries.keys().next().value);
  // Never retain failed or missing logo responses.
  promise.then(value=>{if(!value&&entries.get(key)===entry)entries.delete(key);},()=>{if(entries.get(key)===entry)entries.delete(key);});
  return promise;
 }
 return {get,clear(){controller.abort();entries.clear();controller=new AbortController();}};
}

// Keep the actual brand artwork intact while removing only excessive blank
// transparent or uniformly white outer margins from the print copy.
export function logoContentBounds(data,width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||data.length!==width*height*4)return null;
 const blankWhite=i=>data[i+3]>=245&&data[i]>=246&&data[i+1]>=246&&data[i+2]>=246;
 const transparent=i=>data[i+3]<=12;
 // White is considered blank only if every outer corner is white. For a
 // transparent logo, preserve even white artwork by trimming alpha alone.
 const corners=[0,(width-1)*4,(height-1)*width*4,(width*height-1)*4];
 const whiteBackground=corners.every(blankWhite);
 let left=width,right=-1,top=height,bottom=-1;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;
  if(transparent(i)||(whiteBackground&&blankWhite(i)))continue;
  if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y;
 }
 if(right<left||bottom<top)return null;
 const padding=Math.max(2,Math.ceil(Math.max(right-left+1,bottom-top+1)*.06));
 left=Math.max(0,left-padding);top=Math.max(0,top-padding);
 right=Math.min(width-1,right+padding);bottom=Math.min(height-1,bottom+padding);
 const w=right-left+1,h=bottom-top+1;
 if(w<3||h<3||w*h>=width*height*.88)return null;
 return {x:left,y:top,width:w,height:h};
}

function compactPrintLogo(img){
 try{
  const doc=img.ownerDocument;if(!doc||!img.naturalWidth||!img.naturalHeight)return null;
  const source=doc.createElement('canvas'),scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
  source.width=Math.max(1,Math.round(img.naturalWidth*scale));source.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=source.getContext('2d');if(!ctx)return null;
  ctx.drawImage(img,0,0,source.width,source.height);
  const bounds=logoContentBounds(ctx.getImageData(0,0,source.width,source.height).data,source.width,source.height);
  if(!bounds)return null;
  const cropped=doc.createElement('canvas');cropped.width=bounds.width;cropped.height=bounds.height;
  const croppedCtx=cropped.getContext('2d');if(!croppedCtx)return null;
  // Copy the complete content rectangle; no recolouring, stretching or
  // rewriting of the company logo file.
  croppedCtx.drawImage(source,bounds.x,bounds.y,bounds.width,bounds.height,0,0,bounds.width,bounds.height);
  return cropped.toDataURL('image/png');
 }catch{return null;}
}

export async function prepareRecordPrintImages(paper, signal,{logoCache}={}) {
  if (!paper) throw Error('تعذر فتح نموذج الطباعة');
  const labels = {logo:'شعار الشركة', stamp:'ختم الشركة', signature:'توقيع الاعتماد',letterhead:'الترويسة الرسمية',letterfoot:'التذييل الرسمي'};
  const sources = new Map();
  const load = async (source, fallback,kind) => {
    const one=path=>(kind==='logo'?logoCache?.get(path):undefined)||readBrandImage(path,signal);
    try{
      const url=await one(source);
      if(url||signal.aborted||!fallback||fallback===source)return url;
    }catch(error){if(signal.aborted||!fallback||fallback===source)throw error;}
    return await one(fallback);
  };
  await Promise.all(Array.from(paper.querySelectorAll('img[data-print-brand]'), async img => {
    if (img.src.startsWith('data:') && ['letterhead','letterfoot'].includes(img.dataset.printBrand)) { await img.decode(); return; }
    if (img.src.startsWith('data:') && img.complete && img.naturalWidth) return;
    const source = img.dataset.brandSource || img.getAttribute('src');
    if (!source) return;
    img.dataset.brandSource = source;
    try {
      const key=JSON.stringify([source,img.dataset.fallback||'',img.dataset.printBrand]);
      if (!sources.has(key)) sources.set(key,load(source,img.dataset.fallback,img.dataset.printBrand));
      const url=await sources.get(key);
      if (signal.aborted) return;
      if (!url) { img.style.display = 'none'; return; }
      img.src = url;
      await img.decode();
      if(img.dataset.printBrand==='logo'){
        const compact=compactPrintLogo(img);
        if(compact&&!signal.aborted){img.src=compact;await img.decode();}
      }
      img.style.removeProperty('display');
    } catch {
      throw Error('تعذر تحميل '+labels[img.dataset.printBrand]+' للطباعة');
    }
  }));
}

// After the synchronously opened preview receives its HTML, never expose a
// printable copy until company branding has been decoded. This also handles
// the browser's native print shortcut while the network is still pending.
export function prepareBrandedPrintWindow(target,{logoCache,fit=null,recordSelector='',paperLayout=null}={}){
 const doc=target.document,controller=new AbortController();
 let disposeFit=null;
 target.addEventListener('pagehide',()=>{controller.abort();disposeFit?.();},{once:true});
 // Only the selected company's custom settings apply. Original template footer stays intact.
 if(paperLayout){
  appendCompanyPaperFooter(doc,(fit&&recordSelector?doc.querySelector(recordSelector):null)||doc.querySelector('body > .paper')||doc.body,paperLayout);
  if(!fit&&(Object.keys(paperLayout.margins||{}).length||paperLayout.footer)){
   const edges=resolvePaperMargins(paperLayout);
   const marginStyle=doc.createElement('style');
   const declarations=Object.keys(paperLayout.margins).filter(k=>['top','right','bottom','left'].includes(k)).map(k=>'margin-'+k+':'+edges[k]+'mm;').join('');
   marginStyle.textContent='@media print{'+(declarations?'@page{'+declarations+'}':'')+'html,body{max-width:100%!important;}body>.paper{max-width:100%!important;min-height:0!important;break-inside:auto!important;}}';
   doc.head.append(marginStyle);
  }
 }
 const buttons=Array.from(doc.querySelectorAll('button'));
 const buttonLabels=buttons.map(b=>b.textContent);
 let statuses=Array.from(doc.querySelectorAll('.print-brand-status'));
 if(!statuses.some(s=>s.parentElement===doc.body)){
  const status=doc.createElement('p');status.className='print-brand-status';status.setAttribute('role','status');
  doc.body.prepend(status);statuses=[status,...statuses];
 }
 const guard=doc.createElement('style');
 guard.textContent='.print-brand-status{font:12px Tahoma,Arial,sans-serif;margin:8px 0;padding:8px;background:#f7f3e8;color:#5d4722}.print-brand-error{color:#a02020}@media print{.print-brand-status{display:none!important}html[data-brand-print-ready="false"] body>*{display:none!important}html[data-brand-print-ready="false"] body>.print-brand-status:first-child{display:block!important}}';
 doc.head.append(guard);
 const setReady=ready=>{doc.documentElement.dataset.brandPrintReady=String(ready);};
 const prepare=async()=>{
  setReady(false);
  buttons.forEach((b,i)=>{b.disabled=true;b.textContent=buttonLabels[i];});
  statuses.forEach(s=>{s.hidden=false;s.classList.remove('print-brand-error');s.textContent='جاري تجهيز هوية الشركة للطباعة…';});
  try{
   await prepareRecordPrintImages(doc.body,controller.signal,{logoCache});
   if(controller.signal.aborted||target.closed)return;
   if(fit){
    disposeFit?.();
    disposeFit=installSinglePagePrint(target,{...fit,paperLayout,...(recordSelector?{record:doc.querySelector(recordSelector)}:{})});
   }
   setReady(true);
   statuses.forEach(s=>{s.hidden=true;});
   buttons.forEach(b=>{b.onclick=()=>target.print();b.disabled=false;});
  }catch(error){
   if(controller.signal.aborted||target.closed)return;
   statuses.forEach(s=>{s.classList.add('print-brand-error');s.textContent='تعذر تجهيز شعار الشركة. أعد المحاولة قبل الطباعة.';});
   buttons.forEach(b=>{b.textContent='إعادة تحميل هوية الشركة';b.onclick=()=>{void prepare();};b.disabled=false;});
  }
 };
 return prepare();
}

/** Print only the currently displayed report, and remove the temporary clone afterwards. */
export function printScopedRecord(target,record,options={}){
 if(!record){target.print();return;}
 const dispose=installSinglePagePrint(target,{...options,record});
 const cleanup=()=>{target.removeEventListener('afterprint',cleanup);dispose();};
 target.addEventListener('afterprint',cleanup,{once:true});
 try{target.print();}catch(error){cleanup();throw error;}
}

