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
export function installSinglePagePrint(target, {record, landscape = false, marginMm = 10, centerHorizontally = false, suppressBrowserHeaders = false, minScale = .82} = {}) {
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
    const width = (landscape ? 297 : 210) - 2 * margin - 2;
    const height = (landscape ? 210 : 297) - 2 * margin - 2;
    sheet = doc.createElement('div');
    sheet.className = 'single-print-sheet';
    const content = doc.createElement('div');
    content.className = 'single-print-content';
    if (record) {
      try {
        content.append(copyRecordForPrint(record));
      } catch (error) {
        const message = doc.createElement('p');
        message.dir = 'rtl';
        message.textContent = error.message;
        content.append(message);
      }
    } else for (const child of Array.from(source.children)) {
      if (!child.matches('button, script, style')) content.append(child.cloneNode(true));
    }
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
    const pageMargin = suppressBrowserHeaders ? 0 : margin;
    const internalTop = suppressBrowserHeaders ? margin + 1 : 0;
    styles.textContent = printRules.join('\n') + `
      @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: ${pageMargin}mm; }
      html.printing-one-form, html.printing-one-form body {display:block!important; margin:0!important; padding:0!important; min-height:0!important; height:auto!important; max-width:none!important; overflow:visible!important; background:white!important}
      html.printing-one-form body {padding-top:${internalTop}mm!important; box-sizing:border-box!important}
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
      if(suppressBrowserHeaders)styles.textContent += '\n@page { size: A4 '+(landscape?'landscape':'portrait')+'; margin: '+margin+'mm; } html.printing-one-form body {padding-top:0!important;}';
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

export async function prepareRecordPrintImages(paper, signal) {
  if (!paper) throw Error('تعذر فتح نموذج الطباعة');
  const labels = {logo:'شعار الشركة', stamp:'ختم الشركة', signature:'توقيع الاعتماد'};
  // A company may occupy many pages in a batch of vouchers. Fetch and decode
  // the same authorized brand once per source/fallback, not once per employee.
  const sources = new Map();
  const load = async (source, fallback) => {
    let response = await fetch(source, {cache:'no-store', signal});
    if ((!response.ok || response.status === 204) && fallback && fallback !== source) {
      response = await fetch(fallback, {cache:'no-store', signal});
    }
    if (signal.aborted || response.status === 204) return null;
    if (!response.ok) throw Error();
    const blob = await response.blob();
    const reader = new FileReader();
    return await new Promise((resolve,reject) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };
  await Promise.all(Array.from(paper.querySelectorAll('img[data-print-brand]'), async img => {
    if (img.src.startsWith('data:') && img.complete && img.naturalWidth) return;
    const source = img.dataset.brandSource || img.getAttribute('src');
    if (!source) return;
    img.dataset.brandSource = source;
    try {
      const key=JSON.stringify([source,img.dataset.fallback||'']);
      if (!sources.has(key)) sources.set(key,load(source,img.dataset.fallback));
      const url=await sources.get(key);
      if (signal.aborted) return;
      if (!url) { img.style.display = 'none'; return; }
      img.src = url;
      await img.decode();
      img.style.removeProperty('display');
    } catch {
      throw Error('تعذر تحميل '+labels[img.dataset.printBrand]+' للطباعة');
    }
  }));
}

/** Print only the currently displayed report, and remove the temporary clone afterwards. */
export function printScopedRecord(target,record,options={}){
 if(!record){target.print();return;}
 const dispose=installSinglePagePrint(target,{...options,record});
 const cleanup=()=>{target.removeEventListener('afterprint',cleanup);dispose();};
 target.addEventListener('afterprint',cleanup,{once:true});
 try{target.print();}catch(error){cleanup();throw error;}
}
