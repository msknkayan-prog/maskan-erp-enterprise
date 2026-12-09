// Measure at the final paper width before the browser paginates the document.
export function installSinglePagePrint(target, {record, landscape = false} = {}) {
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
    const width = landscape ? 275 : 188;
    const height = landscape ? 188 : 275;
    sheet = doc.createElement('div');
    sheet.className = 'single-print-sheet';
    const content = doc.createElement('div');
    content.className = 'single-print-content';
    if (record) content.append(record.cloneNode(true));
    else for (const child of Array.from(source.children)) {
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
    styles.textContent = printRules.join('\n') + `
      @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 10mm; }
      html.printing-one-form, html.printing-one-form body {display:block!important; margin:0!important; padding:0!important; min-height:0!important; height:auto!important; max-width:none!important; overflow:visible!important; background:white!important}
      .printing-one-form body > :not(.single-print-sheet) {display:none!important}
      .single-print-sheet {display:block!important; position:relative; width:${width}mm; height:${height}mm; margin:0 auto; overflow:hidden; break-inside:avoid}
      .single-print-content {position:absolute; top:0; right:0; width:100%; display:flow-root; transform-origin:top right; overflow-wrap:anywhere}
      .single-print-content button {display:none!important}
      .single-print-content .record-paper {display:flow-root!important; margin:0!important; padding:0!important; min-height:0!important; height:auto!important}
      .single-print-content .paper-data-table th,.single-print-content .paper-data-table td {padding:3px 6px!important}
      .single-print-content .paper-signatures>div {min-height:0!important}
      .single-print-content .paper-approval-line {min-height:20px!important;padding:3px!important}
      .single-print-content .paper-footer {margin-top:5px!important;padding:4px!important}
    `;
    doc.head.append(styles);
    doc.body.append(sheet);
    doc.documentElement.classList.add('printing-one-form');
    const scale = Math.min(1, sheet.clientHeight / Math.max(content.scrollHeight,1), sheet.clientWidth / Math.max(content.scrollWidth,1));
    content.style.width = width + 'mm';
    content.style.zoom = String(scale);
  }
  target.addEventListener('beforeprint', prepare);
  target.addEventListener('afterprint', reset);
  return () => {
    target.removeEventListener('beforeprint', prepare);
    target.removeEventListener('afterprint', reset);
    reset();
  };
}

export async function printRecordWithBrand() {
  const paper = document.querySelector('.modal .record-paper');
  if (!paper) return;
  const printedImages = Array.from(paper.querySelectorAll('img[data-print-brand]'));
  await Promise.all(printedImages.map(async img => {
    const source = img.dataset.brandSource || img.getAttribute('src');
    if (!source || source.startsWith('data:')) return;
    img.dataset.brandSource = source;
    let response = await fetch(source, {cache:'no-store'});
    if (response.status === 204 && img.dataset.fallback) response = await fetch(img.dataset.fallback);
    if (response.status === 204) { img.style.display = 'none'; return; }
    if (!response.ok) throw Error('تعذر تحميل '+(img.dataset.printBrand==='stamp'?'ختم الشركة':'شعار الشركة')+' للطباعة');
    const blob = await response.blob();
    const reader = new FileReader();
    img.src = await new Promise((resolve,reject)=>{
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(Error('تعذرت قراءة صورة الشركة'));
      reader.readAsDataURL(blob);
    });
    await img.decode();
    img.style.removeProperty('display');
  }));
  if (paper.isConnected) window.print();
}
