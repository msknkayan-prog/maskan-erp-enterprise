import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=(name)=>readFileSync(new URL('../app/'+name,import.meta.url),'utf8');
const review=app('client-contract-import-review.tsx'),ledger=app('client-finance.tsx'),files=app('contract-appendix-cell.tsx'),fileActions=app('contract-attachment-actions.tsx'),css=app('globals.css');
test('one unified contract register uses a horizontal table, pinned columns and only native scrolling',()=>{
 assert.match(review,/cf-table cf-contract-dense cf-contract-horizontal/);
 assert.match(review,/cf-contract-inline cf-contract-row-actions/);
 assert.match(review,/cf-contract-summary-row/);
 assert.match(review,/cf-import-pinned/);
 assert.doesNotMatch(review,/cf-register-scrubber|cf-scrubber-top|cf-scrubber-bottom|type="range"|syncScroll|scrollMax|scrollPosition/);
 assert.doesNotMatch(css,/cf-register-scrubber|cf-scrubber-top|cf-scrubber-bottom/);
 assert.match(review,/ref=\{tableRef\} dir="rtl" tabIndex=\{0\} role="region"/);
 assert.match(css,/\.cf-contract-horizontal \{[\s\S]{0,180}overflow:auto!important/);
 assert.match(css,/\.cf-contract-horizontal::-webkit-scrollbar \{height:13px/);
 assert.match(review,/ResizeObserver\(syncLayout\)/);
 assert.doesNotMatch(ledger,/cf-table cf-contract-dense cf-contract-horizontal/);
 assert.equal((ledger.match(/<ContractImportReview\b/g)||[]).length,1);
 assert.match(css,/\.cf-contract-horizontal > table \{[\s\S]{0,180}width:max-content!important/);
 assert.match(css,/\.cf-contract-horizontal > table > :is\(thead,tbody\) > tr > :is\(th,td\) \{[\s\S]{0,180}white-space:nowrap!important/);
 assert.match(css,/\.cf-contract-inline \{[\s\S]{0,180}flex-flow:row nowrap!important/);
});
test('status and all 46 original source columns stay horizontal; attachments open in compact dialogs',()=>{
 assert.match(review,/cf-contract-inline cf-contract-row-status/);
 assert.match(review,/contractImportColumns\.map\(name=><th key=\{name\}>\{name\}<\/th>\)/);
 assert.match(review,/contractImportColumns\.map\(\(name,i\)=><td key=\{name\}>\{fmt\(row\.source_values\?\.\[name\],i\)\}<\/td>\)/);
 assert.match(files,/cf-contract-inline cf-contract-attachments/);
 assert.match(files,/cf-contract-inline cf-contract-file-links/);
 assert.match(files,/aria-expanded=\{filesOpen\}/);
 assert.match(files,/filesOpen&&createPortal/);
 assert.match(files,/aria-modal="true"/);
 assert.match(files,/buttonLabel=primary\?'العقود':'ملحق العقد'/);
 assert.match(fileActions,/معاينة/);
 assert.match(files,/uploadContractAttachment\(file,params\)/);
 assert.match(files,/<ContractAttachmentActions/);
 assert.match(fileActions,/new URLSearchParams\(\{\[review\?'import_download':'download'\]:document.id\}\)/);
 assert.match(fileActions,/downloadContractAttachment\(params\(\)\)/);
});

test('four contract date columns are hidden by default, but the synchronized header, body and original export retain the data',()=>{
 const dates=['signed_date','start_date','end_date','closure_date'];
 const base=Function('return '+review.match(/const baseHeaders=(\[[\s\S]*?\]);/)[1])();
 const extras=Function('return '+review.match(/const extraColumns=(\[[\s\S]*?\]);/)[1])();
 assert.equal(base.length,15);
 assert.ok(!base.some(([label])=>label==='الإجراءات'));
 for(const k of dates)assert.ok(extras.some(x=>x[0]===k));
 assert.match(review,/hiddenDateColumns=new Set\(\['signed_date','start_date','end_date','closure_date'\]\)/);
 assert.match(review,/\[datesVisible,setDatesVisible\]=useState\(false\)/);
 assert.match(review,/visibleExtraColumns=extraColumns.filter\(\(\[key\]\)=>datesVisible\|\|!hiddenDateColumns.has\(key\)\)/);
 assert.match(review,/\.\.\.baseHeaders,\.\.\.visibleExtraColumns.map/);
 assert.match(review,/visibleExtraColumns.map\(\(\[key,,format\]\)/);
 assert.match(review,/totalColumns=1\+baseHeaders.length\+visibleExtraColumns.length/);
 assert.match(review,/visibleExtraColumns=\{visibleExtraColumns\} totalColumns=\{totalColumns\}/);
 assert.match(review,/colSpan=\{totalColumns\}/);
 assert.match(review,/contractColumns.map\(\(\[key\]\)=>values\[key\]/);
 assert.match(ledger,/\['signed_date','تاريخ توقيع العقد','date'\]/);
 assert.match(ledger,/\['start_date','بداية المشروع','date'\]/);
 assert.match(ledger,/\['end_date','نهاية المشروع','date'\]/);
});
test('dense register uses compact one-line headings, checkbox-only selection, gold column groups and nowrap actions',()=>{
 assert.match(review,/<table className="cf-register-table"/);
 assert.match(review,/<th scope="col" className="cf-pin-select"[^>]*[\s\S]{0,500}aria-label="تحديد جميع العقود المطابقة"/);
 assert.match(review,/title=\{full\} aria-label=\{full\}/);
 assert.match(review,/className="cf-contract-inline cf-register-project"/);
 assert.match(review,/className="cf-register-note-summary"/);
 assert.match(fileActions,/className="cf-attachment-file-name" title=\{document.name\}/);
 const dense=css.slice(css.indexOf('/* Dense contract register:'));
 assert.match(dense,/height:32px!important;min-height:0!important/);
 assert.match(dense,/white-space:nowrap!important/);
 assert.match(dense,/data-heading-group=money/);
 assert.match(dense,/flex-flow:row nowrap!important/);
 assert.match(dense,/text-overflow:ellipsis/);
 assert.match(dense,/details\[open\]/);
});


test('profit-to-cost percentage is rounded to two display decimals while exact maintenance and exported source numbers remain intact',()=>{
 const formatter=Function('return '+review.match(/const percentText=(.*);/)[1])();
 assert.equal(formatter(563.1535974520348,true),'563.15%');
 assert.equal(formatter(-2.4145916504621168,true),'-2.41%');
 assert.equal(formatter(3.9,true),'3.90%');
 assert.equal(formatter(0,true),'0.00%');
 assert.equal(formatter(null,true),'—');
 assert.equal(formatter('',true),'—');
 assert.equal(formatter(87.12345),'87.12%');
 assert.match(review,/key==='profitPercent'\?percentText\(v\[key\],true\)/);
 assert.match(review,/v\[key\]\+'%'/);
 assert.match(review,/contractColumns.map\(\(\[key\]\)=>values\[key\]/);
});

test('register removes both reference columns while preserving attachments, original source, and edit access',()=>{
 const extras=Function('return '+review.match(/const extraColumns=(\[[\s\S]*?\]);/)[1])();
 const excluded=['contract_addendum','contract_attachment_reference'];
 for(const key of excluded)assert.ok(!extras.some(c=>c[0]===key));
 assert.equal(extras.length,23);
 assert.doesNotMatch(review,/<Reference value=/);
 assert.match(review,/draft\.contract_attachment_reference/);
 assert.match(review,/documentType="contract"/);
 assert.match(review,/ContractAppendixCell/);
 assert.match(ledger,/\["contract_addendum","ملحق العقد \(وصف أو مرجع\)"\]/);
});
test('export drops reference headers and cells in the proper order without touching import template, review notes or attachment names',async()=>{
 const {buildContractsXlsx,contractColumns}=await import('../lib/client-contracts-xlsx.mjs');
 const {unzipSync,strFromU8}=await import('fflate');
 const row=contractColumns.map(([key])=>key==='contract_addendum'?'SENSITIVE-APPENDIX-REF':key==='contract_attachment_reference'?'SENSITIVE-CONTRACT-REF':'value-'+key);
 const sheet=b=>strFromU8(unzipSync(b)['xl/worksheets/sheet1.xml']);
 const readRows=xml=>[...xml.matchAll(/<row\b[^>]*>[\s\S]*?<\/row>/g)].map(m=>[...m[0].matchAll(/<t xml:space="preserve">([\s\S]*?)<\/t>/g)].map(t=>t[1]));
 const [head,data]=readRows(sheet(buildContractsXlsx([[...row,'REVIEW','NOTE','file.pdf']],false,true)));
 const keep=contractColumns.map(([key],i)=>({key,i})).filter(x=>!['contract_addendum','contract_attachment_reference'].includes(x.key));
 assert.deepEqual(head,[...keep.map(({i})=>contractColumns[i][1]),'حالة المراجعة','ملاحظات المراجعة','أسماء المرفقات']);
 assert.deepEqual(data,[...keep.map(({i})=>row[i]),'REVIEW','NOTE','file.pdf']);
 assert.doesNotMatch(sheet(buildContractsXlsx([row],false,false,true)),/SENSITIVE-(APPENDIX|CONTRACT)-REF/);
 const [template]=readRows(sheet(buildContractsXlsx([])));
 assert.ok(template.includes('ملحق العقد'));assert.ok(template.includes('ارفاق العقد'));
 assert.match(ledger,/exportContractRows\(contracts,summary\),true\)/);
});


test('finance entry keeps both independent desks without a duplicate title box',()=>{
 assert.doesNotMatch(ledger,/className="cf-compact-title"/);
 assert.match(ledger,/onClick=\{openContractDesk\}><strong>إدارة العقود والاستحقاقات<\/strong>/);
 assert.match(ledger,/onClick=\{openClaimDesk\}><strong>المطالبات المالية واستحقاقات العملاء<\/strong>/);
 assert.match(ledger,/className="cf-compact-close"/);
});
test('full project labels are horizontal, intrinsically sized and never ellipsized',()=>{
 const label=css.match(/\.cf-pin-project > \.cf-register-project > strong\{([^}]+)\}/)[1];
 const line=css.match(/\.cf-pin-project > \.cf-register-project\{([^}]+)\}/)[1];
 assert.match(label,/white-space:nowrap!important/);
 assert.match(label,/width:max-content/);
 assert.match(label,/text-overflow:clip/);
 assert.match(label,/overflow:visible/);
 assert.doesNotMatch(label,/text-overflow:ellipsis/);
 assert.match(line,/flex-flow:row nowrap!important/);
 assert.match(line,/width:max-content!important/);
 assert.match(review,/<strong title=\{group.name\}>\{group.name\}<\/strong>/);
 assert.match(review,/el.toggleAttribute\('data-project-columns-unpinned',a\+b\+c\+reserve>width\)/);
 assert.match(css,/\[data-project-columns-unpinned\][\s\S]{0,200}position:static!important/);
 assert.match(css,/\.cf-register-note-summary\{[^}]*white-space:nowrap/);
});


test('contract button is red for a missing primary attachment, green when attached, and neutral for an optional empty appendix',()=>{
 const theme=Function('return '+files.match(/const attachmentTheme=(.*);/)[1])();
 assert.equal(theme(true,0).state,'missing');assert.equal(theme(true,0).color,'#a51c26');
 assert.equal(theme(true,1).state,'attached');assert.equal(theme(true,1).color,'#17613b');
 assert.equal(theme(false,2).state,'attached');assert.equal(theme(false,0).state,'optional');
 assert.match(files,/documents.filter\(d=>d.document_type===documentType&&!d.deleted_at&&!removed.includes\(d.id\)\)/);
 assert.match(files,/attachmentTheme\(primary,files.length\)/);
 assert.match(files,/data-attachment-state=\{theme.state\}/);
});


test('project printing is scoped to the complete authorized project and follows print permission',()=>{
 assert.match(review,/const full=groups.find\(g=>g.entries.some\(r=>r.id===shown.entries\[0\]\?\.id\)\)/);
 assert.match(review,/if\(!canPrint\|\|loading\|\|ledgerLoading\|\|error\|\|ledgerError\)return/);
 assert.match(review,/onPrintProject=\{printProject\}/);
 assert.match(review,/aria-label=\{'طباعة المشروع '\+group.name\}/);
 assert.match(ledger,/canPrint=\{canPrint\} onPrintProject=\{printProjectRegister\}/);
 assert.match(ledger,/if\(!canPrint\|\|!group\?\.entries\?\.length\)return/);
 assert.match(ledger,/buildProjectPrintHtml\(group,/);
});
test('A4 project report uses company identity, preserves each contract and excludes drafts and archive from financial totals',async()=>{
 const {projectPrintData,buildProjectPrintHtml}=await import('../lib/project-contract-print.mjs');
 const financial=(id,amount,status='approved')=>({id,company:'A',project_name:'Project <Test>',review_status:status,review_data:{contract_no:id,customer:'عميل',project_manager:'مدير',contract_type:'أعمال عظم',contract_status:'active',vat_rate:15,base_ex_vat:amount},_financial:{id,company:'A'},_summary:{ex:amount,all:amount*1.15,paid:100,remaining:amount*1.15-100,earned:0,due:0},import_documents:[{id:'doc'+id,document_type:'contract'}]});
 const draft={id:'draft',company:'A',project_name:'Project <Test>',review_status:'pending',review_revision:1,project_record_ids:['p1'],review_data:{contract_no:'D-01',base_ex_vat:1000000,vat_rate:15,opening_received:0,customer:'عميل'},import_documents:[]};
 const g={name:'Project <Test>',company:'A',codes:['1001'],entries:[financial('C-01',1000),financial('C-02',2000),financial('archived',999999,'archived'),draft]};
 const data=projectPrintData(g);assert.equal(data.entries.length,4);assert.equal(data.approvedCount,2);assert.equal(data.totals.base_ex_vat,3000);assert.equal(data.totals.amount_paid,200);assert.equal(data.entries[3].approved,false);
 const html=buildProjectPrintHtml(g,{brand:'شركة A',logo:'/logo.png',corporate:{commercial_registration:'123'},printedAt:'2026-12-28'});
 assert.match(html,/@page\{size:A4 portrait/);assert.match(html,/شركة A/);assert.match(html,/Project &lt;Test&gt;/);assert.doesNotMatch(html,/Project <Test>/);assert.match(html,/C-01/);assert.match(html,/C-02/);assert.match(html,/D-01/);assert.match(html,/غير معتمد — للمراجعة/);assert.match(html,/مؤرشف — خارج الإجماليات/);assert.match(html,/الاعتماد والتوقيع/);assert.match(html,/طباعة \/ حفظ PDF/);
});


test('claims desk uses compact full-width screen-only layout and combines status filter with search without dropping controls',()=>{
 const css=ledger.slice(ledger.indexOf('/* Claims desk:'),ledger.indexOf('export default function ClientFinance'));
 assert.match(css,/@media screen/);
 assert.match(css,/main#workspace-content:has\(> \.client-finance #cf-claim-workspace\) > \.page-heading/);
 assert.match(css,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(css,/\.cf-claims-projects table\{width:100%;min-width:850px;table-layout:auto\}/);
 assert.match(css,/padding:4px 7px!important;line-height:1.4!important/);
 assert.match(css,/@media\(max-width:560px\)/);
 assert.match(ledger,/className="cf-brief cf-claims-summary"/);
 const toolbar=ledger.slice(ledger.indexOf('className="cf-controls cf-contract-toolbar cf-claims-toolbar"'),ledger.indexOf('{loading&&<p>جارٍ تحميل بيانات المطالبات'));
 for(const term of ['value={search}','value={claimFilter}','setClaimFilter','مسح البحث','تحديث المستحقات','projectClaimRows.length'])assert.ok(toolbar.includes(term),term);
 assert.equal((ledger.match(/value=\{claimFilter\}/g)||[]).length,1);
 assert.match(ledger,/<small>\{c.company\} · \{c.customer\} · \{c.contract_no\}<\/small>/);
 assert.match(ledger,/onPrintProject=\{printProjectRegister\}/);
});


test('payment claim print keeps company header and bank footer visible despite global print hiding, with centered dark green A4 stationery',()=>{
 const claim=app('payment-claim.tsx');
 const print=readFileSync(new URL('../lib/single-page-print.mjs',import.meta.url),'utf8');
 assert.match(css,/@media print\{aside,header,[^}]*footer,[^}]*display:none!important/);
 assert.match(claim,/\.single-print-content \.pc-paper \.pc-letterhead\{display:grid!important\}/);
 assert.match(claim,/\.single-print-content \.pc-paper \.pc-note\{display:block!important\}/);
 assert.match(claim,/\.pc-logo :is\(img,canvas\)\{width:46mm;height:34mm;object-fit:contain/);
 assert.match(claim,/installSinglePagePrint\(window,\{record:paper.current,marginMm:12,centerHorizontally:true,suppressBrowserHeaders:true\}\)/);
 assert.match(print,/marginMm = 10/);
 assert.match(print,/@page \{ size: A4 [^\n]*margin: \$\{pageMargin\}mm;/);
 assert.match(claim,/\.pc-paper \.pc-title\{[^}]*background:var\(--pc-green\)/);
 assert.match(claim,/\.pc-paper \.pc-total th,\.pc-paper \.pc-total td\{background:#dce9db/);
 assert.match(claim,/<header className="pc-letterhead">[\s\S]*?<div className="pc-title">مطالبة مالية/);
 assert.match(claim,/\.pc-paper \.pc-title\{[^}]*border-radius:6mm/);
 assert.match(claim,/className="pc-section-title">الاعتماد والتوقيع/);
 assert.match(print,/centerHorizontally = false/);
 assert.match(print,/translateX\(-50%\) scale\(/);
 assert.match(claim,/data-print-brand="logo"/);
 assert.match(claim,/data-print-brand="stamp"/);
 assert.match(claim,/مسودة تعاقدية — لا تثبت الاستحقاق ولا تصلح للإرسال/);
 assert.match(claim,/بيانات الشركة والحساب للمراجعة فقط/);
 assert.match(claim,/claim.status==='issued'/);
 assert.match(claim,/companyLogoPath\(company,profiles\)/);
 assert.match(claim,/money\(ex\)/);assert.match(claim,/money\(vat\)/);assert.match(claim,/money\(gross\)/);
});


test('claim schedule puts approval checkboxes first and keeps paid, approval and collection distinct',()=>{
 const block=ledger.slice(ledger.indexOf('aria-label="دفعات العقد والاستحقاق"'),ledger.indexOf("  {tab==='receipts'&&"));
 assert.match(block,/<thead><tr><th scope="col" className="cf-approval-check">اعتماد الموقع<\/th>/);
 assert.match(block,/<td className="cf-approval-check">\{siteApprovalControl\(i\)\}/);
 assert.match(ledger,/checked=\{!!i.site_due_confirmed_at\} disabled=\{!canToggleSite\(i\)\}/);
 assert.match(ledger,/canCheckInstallment=i=>eligible&&canCertify/);
 assert.match(ledger,/row\?\.fullyCoveredConfirmed[^\n]*state:'paid'/);
 assert.match(ledger,/row\?\.fullyCovered[^\n]*state:'allocation_pending'/);
 assert.match(block,/onClick=\{saveAllocation\}/);
 assert.match(block,/historicalCollections.map\(i=>/);
 assert.match(block,/تحصيل سابق مثبت/);
 assert.match(block,/دون مطالبة جديدة/);
 assert.match(block,/إجمالي المطالبات الصادرة/);
 assert.match(block,/openClaimReceipt\(cl\)/);
 assert.match(ledger,/action:'add_receipt',\.\.\.draft/);
 assert.match(ledger,/request_key:crypto.randomUUID\(\)/);
 assert.match(ledger,/window.confirm\('تأكيد استلام '/);
 assert.match(ledger,/claimBalance\(cl,items\('receipts'\)\)/);
 assert.match(ledger,/td\.cf-collection-cell\[data-collection-state=paid\]\{background:#dff1e4!important/);
 assert.doesNotMatch(ledger,/data-payment-state=paid\]>td\{background/);
 assert.match(ledger,/tr\[data-selected=true\] td\{background:#f8f1df/);
 assert.doesNotMatch(block,/مستخدم إصدار المطالبات/);
 assert.match(ledger,/body\.claim-register-print h1\{background:#a78336/);
 const backend=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 assert.match(backend,/action==='update_contract'\|\|action==='add_receipt'\)/);
 assert.match(backend,/تاريخ استلام الدفعة لا يمكن أن يكون في المستقبل/);
 assert.match(backend,/request_key=\?/);
 assert.match(backend,/مبلغ التحصيل يتجاوز المتبقي من قيمة المطالبة المرتبطة/);
});


test('claim desk columns separate contract data, received cash, remaining balance and conditional due; print preserves the same facts',()=>{
 assert.match(ledger,/className="cf-claim-overview" aria-label="بيانات العقد والتحصيل والاستحقاق"/);
 assert.match(ledger,/\.cf-claim-overview\{display:grid;grid-template-columns:minmax\(0,1\.1fr\) minmax\(0,1fr\) minmax\(0,1fr\)/);
 assert.match(ledger,/className="cf-claim-info-column"/);
 assert.match(ledger,/className="cf-claim-review-note" open=\{mandatoryHold\|\|undefined\}/);
 assert.match(ledger,/<th>المحصل حتى الآن<\/th><th>متبقي الدفعة<\/th><th>المستحق الآن<\/th>/);
 assert.match(ledger,/cash=collectionDisplay\(row,site.confirmed\?site.due:e.due\)/);
 assert.match(ledger,/data-collection-state=\{cash.state\}/);
 assert.match(ledger,/\(r\?\.confirmedOpening\?\?0\)>0\|\|\(r\?\.directReceipt\?\?0\)>0/);
 assert.match(ledger,/paid=row.confirmedOpening/);
 assert.match(ledger,/تحصيل جزئي مثبت/);
 assert.match(ledger,/المحصل السابق المثبت/);
 assert.match(ledger,/claimPrintContent/);
 assert.match(ledger,/claimPrintSchedule/);
 assert.match(ledger,/claimPrintIssued/);
 assert.match(ledger,/المطالبات المسجلة \(الصافي بعد المحصل السابق\)/);
 for(const state of ['paid','partial','proposed','unpaid','waiting'])assert.ok(ledger.includes('data-collection-state='+state),state);
 assert.match(ledger,/متبقي الدفعة/);
});

test('claim workspace displays gross contract value, remaining distribution, project sequence and delivery dates',()=>{
 const modal=app('payment-claim.tsx');
 const service=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
 const migration=readFileSync(new URL('../migrations/20261228_claim_project_sequence_and_delivery_audit.sql',import.meta.url),'utf8');
 for(const label of ['قيمة العقد شامل الضريبة','نسبة المتبقي بعد التوزيع %','رقم المطالبة','تاريخ الطباعة / الإرسال','البريد الإلكتروني'])assert.ok(ledger.includes(label),label);
 assert.match(ledger,/collectionRemainingPercent\(row\)/);
 assert.match(ledger,/project_claim_sequence/);
 assert.match(ledger,/last_printed_at/);assert.match(ledger,/last_email_sent_at/);
 assert.match(modal,/onConfirmPrint/);assert.match(modal,/onConfirmEmail/);
 assert.match(modal,/تأكيد تم الإرسال/);assert.match(modal,/فتح البريد وإرفاق PDF/);
 assert.match(service,/action==='record_claim_delivery'/);
 assert.match(service,/b.confirmed!==true/);
 assert.match(service,/client_claim_email_confirmed/);
 assert.match(service,/client_claim_print_confirmed/);
 assert.match(migration,/CREATE UNIQUE INDEX IF NOT EXISTS client_claims_project_sequence_once/);
 assert.match(migration,/pg_advisory_xact_lock/);
 assert.match(migration,/project_record_id/);
});

test('claim form has enlarged corporate identity, spaced signatures and a clearly nonofficial automatic preview reference',()=>{const modal=app('payment-claim.tsx');assert.match(modal,/font-size:15pt!important;color:var\(--pc-green\)/);assert.match(modal,/\.pc-section-title\{[^}]*margin:5mm/);assert.match(modal,/مرجع مسودة غير رسمي/);assert.match(ledger,/preview_reference:'PV-'/);assert.match(modal,/projectClaims\.filter/);});

test('payment claim suppresses native browser title, date and URL headers without losing internal paper margins',()=>{const print=readFileSync(new URL('../lib/single-page-print.mjs',import.meta.url),'utf8');assert.match(app('payment-claim.tsx'),/suppressBrowserHeaders:true/);assert.match(print,/const zeroPageMargins=suppressBrowserHeaders/);assert.match(print,/const pageMargin = zeroPageMargins \? '0mm' : paperMarginCss\(edges\)/);assert.match(print,/const internalTop = zeroPageMargins \? edges.top \+ 1 : 0/);assert.match(print,/padding-top:\$\{internalTop\}mm!important/);});

test('site approval is an independently persisted checkbox and exposes actual and overdue balances',()=>{assert.match(ledger,/canRevokeSite=user\?\.role==='projects_director'/);assert.match(ledger,/siteDue,siteOverdue/);assert.match(ledger,/value="overdue">متأخرة السداد/);assert.match(ledger,/site_due_confirmed_at\?canRevokeSite:canConfirmSite/);assert.match(ledger,/action:'set_installment_site_due'/);assert.match(ledger,/siteApprovalDraft&&<div className="cf-site-dialog-backdrop"/);assert.match(ledger,/onClick=\{saveSiteApproval\}/);});

test('payment grid centers all values, stacks cash percentage, removes only the payment status column and provides in-app site confirmation',()=>{const schedule=ledger.slice(ledger.indexOf('role="region" aria-label="جدول الدفعات"'),ledger.indexOf('aria-label="المطالبات والمستخلصات المسجلة"'));assert.doesNotMatch(schedule,/<th>الحالة<\/th>/);assert.match(schedule,/className="cf-collection-stack"/);assert.match(schedule,/formatCollectionRatio\(cash.amount,row\?\.gross\)/);assert.match(ledger,/cf-claim-payment-table table :is\(th,td\)\{text-align:center!important;vertical-align:middle!important/);assert.match(ledger,/إنجاز المشروع الفعلي/);assert.match(ledger,/نسبة التحصيل الكلي/);assert.match(ledger,/تأكيد وحفظ الاعتماد/);assert.match(ledger,/saved.installment/);});

test('project claims grid places new collection immediately after project and distributed collection beside it',()=>{const start=ledger.indexOf('<th>المشروع / العقد</th><th>التحصيل الجديد (ر.س)</th>');assert.ok(start>0);const block=ledger.slice(start,ledger.indexOf('</tbody></table>',start));assert.match(block,/<th>المشروع \/ العقد<\/th><th>التحصيل الجديد \(ر.س\)<\/th><th>المحصل الموزع \(ر.س\)<\/th><th>نافذة المطالبات<\/th>/);const a=block.indexOf('{c.project_name}'),b=block.indexOf('openContractReceipt(c)'),d=block.indexOf('formatCollectionRatio(cash.amount,b.all)'),e=block.indexOf('فتح المطالبات');assert.ok(a<b&&b<d&&d<e);assert.match(block,/colSpan=\{8\}/);});


test('unified register omits the actions column but keeps all authorized contract operations in the pinned project menu',()=>{
 const headers=Function('return '+review.match(/const baseHeaders=(\[[\s\S]*?\]);/)[1])();
 assert.ok(!headers.some(h=>h[0]==='الإجراءات'));
 assert.match(review,/const contractOptions=r=>/);
 assert.match(review,/ledgerActions\(financial\)/);
 assert.match(review,/onArchive\(r,false\)/);
 assert.match(review,/onArchive\(r,true\)/);
 assert.match(review,/عرض جميع الحقول/);
 assert.match(review,/cf-pin-project[\s\S]*?cf-project-contract-options[\s\S]*?contractOptions\(entry\)/);
 assert.doesNotMatch(review,/<td><div className="cf-contract-inline cf-contract-row-actions">/);
});


test('project print shows cost, maintenance, expected profit and weighted profit to cost on each contract, including provisional draft detail',async()=>{
 const {projectPrintData,buildProjectPrintHtml}=await import('../lib/project-contract-print.mjs');
 const {unifiedContractValues}=await import('../lib/unified-contract-register.mjs');
 const {contractImportColumns}=await import('../lib/client-contract-import-review.mjs');
 const {projectMetrics}=await import('../lib/contract-project-metrics.mjs');
 const financial=(id,base,cost,status='approved')=>{
  const c={id,company:'A',actual_project_cost:cost,maintenance_percent:.005,unit_count:2,contract_no:id};
  const b={ex:base,all:base*1.15,paid:0,remaining:base*1.15};
  return {id,company:'A',project_name:'مشروع',review_status:status,review_data:c,_financial:c,_summary:{...b,...projectMetrics(c,b)}};
 };
 const draft={id:'draft',company:'A',project_name:'مشروع',review_status:'pending',review_revision:1,review_data:{contract_no:'D-1',base_ex_vat:15000000,vat_rate:15,opening_received:0,actual_project_cost:14403734,unit_count:11,maintenance_percent:.005},source_values:{[contractImportColumns[25]]:999,[contractImportColumns[26]]:.9}};
 const draftValues=unifiedContractValues(draft);
 assert.equal(draftValues.maintenance,720.19);assert.equal(draftValues.profit,595545.81);assert.equal(draftValues.profitPercent,4.13);
 const group={entries:[financial('A',200000,100000),financial('B',299975,400000),draft,financial('archived',900000,1,'archived')]};
 const data=projectPrintData(group);
 assert.equal(data.approvedCount,2);assert.equal(data.totals.actual_project_cost,500000);
 assert.equal(data.totals.maintenance,25);assert.equal(data.totals.profit,-50);assert.equal(data.totals.profitPercent,-.01);
 assert.equal(data.entries[2].values.profit,595545.81);assert.equal(data.entries[2].approved,false);
 const html=buildProjectPrintHtml(group);assert.match(html,/الربح المتوقع قبل الضريبة/);assert.match(html,/نسبة الربح إلى التكلفة/);assert.match(html,/قيمة خصم الصيانة/);assert.match(html,/تكلفة الوحدة/);assert.match(html,/4\.13%/);assert.match(html,/-0\.01%/);
 const unknown=projectPrintData({entries:[financial('A',1000,null)]});assert.equal(unknown.totals.profit,null);assert.equal(unknown.totals.profitPercent,null);
 const zero=projectPrintData({entries:[financial('A',1000,0)]});assert.equal(zero.totals.profit,1000);assert.equal(zero.totals.profitPercent,null);
 const missingBase=unifiedContractValues({...draft,review_data:{...draft.review_data,base_ex_vat:''}});assert.equal(missingBase.profit??null,null);
});

test('contracts and claims use a single compact charcoal and gold screen theme without changing column structure',()=>{
 const theme=css.slice(css.indexOf('/* Contracts and claims: one compact screen-only register theme'));
 assert.ok(theme.startsWith('/* Contracts and claims'));
 assert.match(theme,/@media screen/);
 assert.match(theme,/--cf-register-head:#303034/);
 assert.match(theme,/\.cf-workspace-panel \.cf-table > table > thead > tr > th,[\s\S]*?background:var\(--cf-register-head\)!important;color:#fff!important/);
 assert.match(theme,/\.cf-register-title h3\{[^}]*color:white!important/);
 assert.match(theme,/\.cf-register-table > tbody > tr.cf-contract-summary-row > td\{[\s\S]*?height:31px!important/);
 assert.match(theme,/\.cf-project-contract-options:not\(\[open\]\)\{[\s\S]*?width:auto!important/);
 assert.match(theme,/\.cf-project-contract-options\[open\]\{[\s\S]*?width:215px!important/);
 assert.match(theme,/not\(\[data-collection-state\]\):not\(\.cf-payment-covered\):not\(\.cf-payment-due\)/);
 assert.match(review,/const bg=index%2\?'#f5f6f7':'#fff'/);
 assert.match(review,/cf-contract-inline cf-register-project/);
});
