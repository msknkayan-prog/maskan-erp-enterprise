// @ts-nocheck
'use client';
import {pricingPermission,pricingPermissionChoice,pricingPermissionKey,pricingPermissionLabel} from '../lib/mep-pricing-permissions.mjs';
import {terminationReviewIssue} from '../lib/termination-file.mjs';
import AnnualWageClaim from './annual-wage-claim';
import {headerNotificationState} from '../lib/notification-status.mjs';
import AnnualBalanceSettlement from './annual-balance-settlement';
import UnifiedLeaveDues from './unified-leave-dues';
import FinanceLeaveDuesEdit from './finance-leave-dues-edit';
import ReturnedLeaveSettlementReview from './returned-leave-settlement-review';
import {isReturnedBalanceSettlement} from '../lib/returned-leave-settlement-review.mjs';
import {canFinanceEditLeaveDues} from '../lib/finance-leave-dues-edit.mjs';
import {annualReviewAction,annualReviewWageEstimate} from '../lib/unified-leave-dues.mjs';
import {leaveRequestSalaryReview,salaryReviewPreview,salaryReviewKey} from '../lib/leave-request-salary-review.mjs';
import {annualSettlementSponsored,annualClaimReviewRows} from '../lib/annual-wage-claim.mjs';
import {hrProfileFields,groupedEmployeeEditorFields,hrEmployeeFinanceFields,hrEmployeeFinanceDisplay} from '../lib/hr-profile-fields.mjs';
import {installSinglePagePrint,printScopedRecord,prepareBrandedPrintWindow,createPrintLogoCache} from '../lib/single-page-print.mjs';
import {isEmployeeAllocationEligible,employeeManagerAssignment,employeeAssignmentLocked,managerRegisterIncludes,canDelegateEmployee,scopeIncludes,managerStaffOverview} from '../lib/employee-manager-scope.mjs';
import {employeeProjectCompanyMatches} from '../lib/employee-project-company.mjs';
import {employeeSponsorshipCompany} from '../lib/leave-company-scope.mjs';
import {isEmployeeRequestModule,requestEmployeeRecord,requestDisplayCompany,requestMatchesCompany,requestEmployeeMatchesCompany,leaveRequestEmployees} from '../lib/request-company-scope.mjs';
import {payrollUnassignedReviewRows} from '../lib/manager-payroll-scope.mjs';
import {managerPayrollHandoffState,managerPayrollHandoffAccess,managerPayrollHandoffLocked,individualFinanceReserved,individualPayrollOpen,payrollReviewClosed,projectsFinanceReady,payrollReviewLabel,projectsBasketStamped,projectsBasketApproved,projectsManagerRequest,projectsBasketState,projectsPreviewReviewed} from '../lib/manager-payroll-handoff.mjs';
import {managerPayrollMonthlyEditKeys,managerPayrollMonthlyViewAccess} from '../lib/manager-payroll-inputs.mjs';
import {ManagerEmployeeProfileEditor,ManagerBulkSelectionPanel,UnifiedPayrollBasket,ManagerGroupReviewPanel} from './manager-actions';
import {PayrollSubmissionNotices} from './payroll-submission-notices';
import FinanceDisbursementWorkspace,{UnpaidPayrollRegister} from './finance-disbursement';
import ResignationSettlements, {SettlementRegisterActions, settlementStageLabel} from './resignation-settlements';
import HealthInsurancePolicies from './health-insurance-policies';
import HealthInsuranceNotices,{useHealthInsuranceNotices} from './health-insurance-notices';
import {healthInsuranceEmployeeProjection,healthInsuranceDashboardSummary} from '../lib/health-insurance.mjs';
import {leaveDuesFinanceNotice,leaveDuesFinanceStage,splitLeaveDuesFinanceRows,leaveDuesPreparationQueue,leaveDuesRegisterReviewQueue,unifyLeaveRegisterRows,leaveRegisterApprovalState,leaveRegisterFinancialStates,isUnapprovedLeaveDuesRegisterRecord,leaveDuesAdministrativeApproval,leaveDuesFinanceActionState,leaveDuesPayrollReview,gmLeaveSettlementHiddenIds,annualWageReviewNeedsGm,forwardedLeaveSettlementYears,availableLeaveSettlementYears,canFinanceReturnLeaveDues,leaveDuesRegisterReceiptKind,leaveDuesRegisterIdentity,isFinanceReturnedLeaveDues,isEditableLeaveDues,returnedLeaveDuesForParent} from '../lib/leave-dues-payment.mjs';
import {pendingInboxOpen} from '../lib/resignation-settlement.mjs';
import {annualDuesFinanceGroups,annualDuesYear,annualYearClaimPlan,leaveBalanceValuation,selectedAnnualDues} from '../lib/annual-leave-finance.mjs';
import EmployeeFinancialDetails,{LeaveRequestFinancialDetails} from './employee-financial-details';
import {employeeFinancialDetailAccess,leaveRequestFinancialAccess} from '../lib/employee-finance-detail.mjs';
import {financeNoticePath,validPayrollNoticeMonth,appendFinanceNoticeLink} from '../lib/finance-notice-link.mjs';
import {financeApprovalMessage,financeNoticeConfirmed,financeNoticePending,financeScheduleSaveVerified,mergeFinanceScheduleRecords} from '../lib/finance-review.mjs';
import {financeChannelProof,hasFinanceChannelEvidence,channelAmount} from '../lib/finance-payment-channels.mjs';
import {canGenerateMonthlyPayroll,payrollGenerationCompanies,payrollGenerationTargetAvailable} from '../lib/payroll-generation-access.mjs';
import {financeWorkspaceAccess,financeDeductionAccess,financeDisbursementPrintHtml,financeVoucherEligible,financePaymentVoucherHtml,financePayrollCompany,financeSponsoringCompany,financeNoticeSponsorRows,financeNoticeSponsorCompany,financeCompanyMatches,financePayerGroups,combineFinancePrintHtml} from '../lib/finance-disbursement.mjs';
import {payrollSubmissionNotices} from '../lib/payroll-submission-notices.mjs';
import {isEmployeeSave,postEmployeeSave} from '../lib/employee-save-transport.mjs';
import {payrollManagerOverview,payrollWaitingOwner,managerWaitingPayrollIds,partitionProjectsReviewQueues} from '../lib/manager-approval-groups.mjs';
import {payrollWorkspaceTabs,payrollActiveTab,filterPayrollRegister,ownManagerPayrollWorkspace,ownManagerPayrollRows} from '../lib/payroll-workspace.mjs';
import './payroll-workspace.css';
import {PayrollPreviewDialog,PayrollGroupPreviewDialog,PayrollSelectionBar} from './payroll-preview-review';
import {groupReviewCandidates,loadPayrollPreviewPool,fetchPayrollPreviewWithRetry,reviewItemPayload,confirmedBasketSelection,reconcileBasketSubmission} from '../lib/payroll-group-preview.mjs';
import {selectedReviewedPayroll,payrollSelectionKey,managerProfileFieldEnabled,togglePayrollSelection,selectAllReviewedPayroll} from '../lib/manager-actions.mjs';
import {assetWorkspaceTitle,assetWorkspaceTabs,isAssetWorkspaceModule} from '../lib/asset-workspace.mjs';
import {DraftField,useCommentPrompt} from './draft-field';
import {draftFacts,draftKindFor,isDraftField} from '../lib/hr-draft.mjs';
import SuspensionReasonPicker from './suspension-reason-picker';
import {Component,useEffect,useState,useRef,useMemo,Fragment} from 'react';
import {leaveDuesTicketCount} from '../lib/leave-travel-tickets.mjs';
import {DEFAULT_TRAVEL_TICKET_FARE,defaultTravelTicketAmount,travelTicketAmountOrDefault,travelTicketSelectionFields,requestedTravelTicketCount,selectedTravelTicketYears} from '../lib/travel-ticket-fare.mjs';
import {employeeRegisterFields,employeeRegisterValue,employeeHasProject,employeeLinkedProjects,isInternalManagerAccount,managerDisplayLabel} from '../lib/employee-register.mjs';
import {projectRegisterFields as projectRegisterBaseFields,projectRegisterValue} from '../lib/project-register.mjs';
import {projectDetailsFields,projectDetailsDraft,projectDetailsChanges,projectDetailsSavePayload} from '../lib/project-details-edit.mjs';
import {canonicalCustomerName,canonicalCustomerRecordSave,customerOptions,customerMatchesQuery,sameCustomer} from '../lib/customer-names.mjs';
import {requestInboxGroups,requestInboxMatchesStage,financeInboxHandoff} from '../lib/request-inbox-navigation.mjs';
import {singleFlight} from '../lib/mutation-single-flight.mjs';
import {requestApprovalStages,advanceFinanceStage,advanceDisbursementStage,requestStageView,requestStageTimestamp,leaveAdministrativeActions,directManagerReturnReview,canReviewReturnedRequest,returnedReviewReady,canReopenRejectedLeave,canReviewLeaveAsDirector} from '../lib/request-approval.mjs';
import {approvedPaidLeaves,eligibleForPayroll,isFullyPaidLeave,financeHandoffActive} from '../lib/paid-leave.mjs';
import {availableReturnLeaves,employeeOnLeave,isReturnEligibleLeave,isHistoricalReturnEligibleLeave,historicalReturnRegister,confirmedReturnDate,unifiedReturnRows,returnToWorkRegister,payrollReturnHoldForMonth} from '../lib/return-to-work.mjs';
import {sentSuspensionView} from '../lib/payroll-month-bridges.mjs';
import {deductionTypes,deductionTypeLabel} from '../lib/deduction-types.mjs';
import {canAmendApprovedDeduction} from '../lib/scheduled-deduction-amendment.mjs';
import {bankAfterAdvance,advanceBalanceOwner,advanceBelongsTo,advanceRepaymentCompany,advanceCostAllocation,advanceCostRegister} from '../lib/payroll-advance-schedule.mjs';
import {calendarBatches} from '../lib/payroll-calendar.mjs';
import {returnPeriodAttendance,salaryAbsenceDeduction,payrollMonthDays} from '../lib/payroll-attendance.mjs';
import {Bell,LayoutDashboard,Users,Building2,FileText,Wallet,ShoppingCart,CalendarDays,TriangleAlert,ChartNoAxesCombined,Search,Plus,ArrowUpLeft,Cloud,ChevronLeft,Download,Upload,X,Check,ShieldCheck,LogOut,RefreshCw,ArrowRight,MapPin} from 'lucide-react';
import {companies,canonicalCompany,companyDisplayName,modules,states,annualLeave,leaveAccrualAsOf,leaveEntitlement,leaveBalanceCharge,employeeLeaveBalanceSummary,leaveRequestBalanceSummary,firstYearLeaveStatus,nextContractExpiry,canRead,canWrite,workflow,enumOptions,relationModules,operationalModules,saudiDate,fixedLeaveDays,leaveEndDate,leaveNextDate,leaveCalendarDays,leaveChargedDays,permission,permissionChoice,permittedRead,permittedWrite,isRequestStageActor,isRequestFinanceActor,requestApprovalOwners,restrictedDirectorPayroll,assignedEmployeeScopeRequired} from '../lib/modules.mjs';
import {Migration,Attachments,CompanyStampUpload,ApprovalSignatureUpload,AccountSignatureControl,RecordPrintControls,RecordPaper,RecordHistory} from './operations';
import LeaveAttachments from './leave-attachments';
import {requestAttachmentAccess} from '../lib/request-attachment-policy.mjs';
import LeaveAmendmentAttachments from './leave-amendment-attachments';
import {leaveAmendmentEndDate,leaveAmendmentBalance} from '../lib/leave-amendment.mjs';
import {leaveDurationBreakdown,leaveDraftDurationFields,leaveReturnDelay,linkedLeaveReturn} from '../lib/leave-duration-display.mjs';
import dynamic from 'next/dynamic';
const sectionLoading=()=> <p role="status" aria-live="polite">جارٍ تحميل النافذة…</p>;
const ClientFinance=dynamic(()=>import('./client-finance'),{loading:sectionLoading});
const MepEstimator=dynamic(()=>import('./mep-estimator'),{loading:sectionLoading});
const GeneralDelegation=dynamic(()=>import('./general-delegation'),{loading:sectionLoading});
const AttendancePilot=dynamic(()=>import('./attendance-pilot'),{loading:sectionLoading});
import {pilotVisible,pilotBuildEnabled} from '../lib/attendance-pilot.mjs';
const attendancePilotEnabled=pilotBuildEnabled(process.env.NEXT_PUBLIC_MASKAN_ATTENDANCE_ENVIRONMENT,process.env.NEXT_PUBLIC_MASKAN_ATTENDANCE_BRANCH,process.env.NEXT_PUBLIC_MASKAN_ATTENDANCE_PILOT);
import PerformanceReviews,{ReviewPermissions} from './performance-reviews';
import {reviewRoles} from '../lib/performance-review.mjs';
import {departmentChoices,normalizeReviewText} from '../lib/department-review.mjs';
import DashboardFollowUp from './dashboard-follow-up';
import {notificationRequestRows} from '../lib/notification-request-rows.mjs';
import {payrollBatchNeedsAction,unpaidPayrollRows,financeApprovedUnpaidRows} from '../lib/dashboard-follow-up.mjs';
import {fieldTerms,workspaceTerms} from '../lib/dashboard-follow-up.mjs';
import {dashboardActiveEmployeeIds,dashboardActivePayrollRows} from '../lib/dashboard-payroll.mjs';
import {payrollRegisterAmounts,payrollRegisterTotals,payrollRegisterIdentity,individualPaymentsFromSource} from '../lib/payroll-register.mjs';
import {entitlementRounding} from '../lib/financial-entitlement-rounding.mjs';
import {projectedPayrollPayout,projectedPayrollRow,formatPayrollPayout} from '../lib/payroll-payout-rounding.mjs';
import {iqamaAlert,matchesIqamaFilter} from '../lib/iqama-expiry.mjs';
import EmployeeReportsDashboard from './employee-dashboard';
import {companyLogoPath,companyOfficialName,companyPrintIdentity} from '../lib/company-brand.mjs';
import {companyPaperMarginFields,companyPaperFieldKeys} from '../lib/company-paper-layout.mjs';
import {readXlsx,workbookBytes,multiSheetWorkbookBytes} from '../lib/sheets.mjs';
import {preferredProjectManagers,preferredManagerForName,suggestedProjectsForManager,employeeDirectManagerOptions,managerOptionMatchesName,normalizeManagerName,magdiGeneralManagerEmail,magdiProjectManagerName,isMagdiGeneralManagerAccount,isAuthorizedProjectManagerAccount,managerAccountDisplayName} from '../lib/project-manager-roster.mjs';
import {canSelectManagerProject,managerReassignmentConflicts,savedManagerAllocation,pendingManagerAllocation,setProjectTransferMode,reconcileIndependentTransfer,prioritizeManagerProjects,projectAssignmentSummary,projectTransferCheckboxState,includeSavedManagerAllocation} from '../lib/manager-assignment.mjs';
const icons={users:Users,building:Building2,file:FileText,wallet:Wallet,cart:ShoppingCart,calendar:CalendarDays,alert:TriangleAlert,chart:ChartNoAxesCombined};
import {normalizedJobTitle,jobTitleChoices} from '../lib/job-titles.mjs';
import {organizationDirectory,matchingManager,organizationGroups,approvedPayrollNotice} from '../lib/manager-organization.mjs';
const money=n=>Number(n||0).toLocaleString('ar-SA',{maximumFractionDigits:2});
const payrollWholeMoney=n=>(Math.round(Number(n||0)*100)/100).toLocaleString('ar-SA',{minimumFractionDigits:0,maximumFractionDigits:0});
// Build metadata reflects the actually deployed commit; no manually maintained V counter.
import {projectSelectionGroups as groupApprovedProjects,projectChoiceDetail,employeeProjectChoices,unifiedProjectCode,summarizeUnifiedCosts,projectWorkScopeLabel,projectWorkScope} from '../lib/project-groups.mjs';
import {projectAllocationParts,validProjectAllocation,apportionCost,projectCostRegister,visibleProjectCostTotals,projectCostExportSheets} from '../lib/project-cost-register.mjs';
import {releaseVersion} from '../lib/release-version.mjs';
import {retainUnchangedProjection,firstById,createInFlightRequestGroup,applyPayrollWorkflowPatches,createSnapshotValueReader,createRegisterSearchMatcher} from '../lib/workspace-performance.mjs';
const buildVersion=releaseVersion;
const buildCommit=(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA||'').slice(0,8);
const payrollSearchNormalize=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('ar').replace(/[\u064b-\u065f\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-1776)).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const payrollEmployeeMatches=(row,term)=>{const needle=payrollSearchNormalize(term);if(!needle)return true;const d=row?.data||{};const haystack=payrollSearchNormalize([d.name,d.employee_name,d.code,d.employee_number,row?.code,d.identity,d.project_name].filter(Boolean).join(' '));return needle.split(/\s+/).every(part=>haystack.includes(part));};
const projectManagerContactEmail='mskn.kayan@gmail.com';
// Customer lists use the shared approved registry and aliases in customer-names.mjs.

function DepartmentPicker({id,values=[],value='',onChange}){
 const [open,setOpen]=useState(false),[search,setSearch]=useState('');
 const choices=departmentChoices(values,value);
 const needle=normalizeReviewText(search);
 const filtered=choices.filter(label=>!needle||normalizeReviewText(label).includes(needle));
 const custom=search.trim();
 const choose=label=>{onChange(label);setOpen(false);setSearch('')};
 return <div className="department-picker" dir="rtl" onKeyDown={e=>{if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();setOpen(false);setSearch('')}}} style={{display:'grid',gap:6,minWidth:0}}>
  <button type="button" aria-label="اختيار القسم من جميع الأقسام" aria-expanded={open} aria-controls={id} onClick={()=>{setSearch('');setOpen(v=>!v)}} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,width:'100%',textAlign:'right',minHeight:40,border:'1px solid #c9c5bb',borderRadius:8,padding:'8px 12px'}}>
   <span>{value||'اختر القسم من القائمة الكاملة'}</span><span aria-hidden="true">{open?'▴':'▾'}</span>
  </button>
  {open&&<div id={id} style={{border:'1px solid #c9c5bb',borderRadius:8,padding:8,display:'grid',gap:6,background:'var(--surface,#fff)'}}>
   <input type="search" aria-label="البحث في جميع الأقسام" placeholder="ابحث عن قسم…" autoComplete="off" autoFocus value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}/>
   <small role="status">{needle?filtered.length+' من '+choices.length:choices.length} قسم — اختر من القائمة</small>
   <div aria-label="قائمة الأقسام" style={{display:'grid',gap:4,maxHeight:360,overflowY:'auto',overscrollBehavior:'contain'}}>
    {filtered.map(label=><button type="button" key={label} aria-pressed={label===value} onClick={()=>choose(label)} style={{textAlign:'right',display:'flex',justifyContent:'space-between',minHeight:34,padding:'6px 9px',border:'1px solid #e4e1d9',borderRadius:5,background:label===value?'#e5eee6':'transparent',color:label===value?'#24583d':'inherit'}}><span>{label}</span>{label===value&&<Check size={15} aria-hidden="true"/>}</button>)}
   </div>
   {!filtered.length&&<small>لا توجد أقسام مطابقة للبحث.</small>}
   {custom&&!choices.some(label=>normalizeReviewText(label)===normalizeReviewText(custom))&&<button type="button" onClick={()=>choose(custom)}>إضافة قسم: {custom}</button>}
   {value&&<button type="button" onClick={()=>choose('')}>مسح اختيار القسم</button>}
  </div>}
  {!open&&<small>{choices.length} قسم متاح</small>}
 </div>;
}

function ProjectCustomerPicker({rows,value,onChange,company,financeAllowed}){
 const [search,setSearch]=useState('');
 const [contracts,setContracts]=useState([]);
 useEffect(()=>{let active=true;if(financeAllowed)fetch('/api/client-finance',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(active&&Array.isArray(d?.contracts))setContracts(d.contracts.map(c=>String(c.customer||'').trim()).filter(Boolean))}).catch(()=>{});return ()=>{active=false};},[financeAllowed]);
 const options=customerOptions([...rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived).map(r=>r.data?.main_customer),...contracts,value]);
 const selectedName=options.find(n=>sameCustomer(n,value))||'';
 const filtered=options.filter(n=>n===selectedName||customerMatchesQuery(n,search));
 return <div style={{display:'grid',gap:8}}><input type="search" aria-label="البحث في قائمة العملاء" placeholder="ابحث باسم العميل" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="اختيار العميل الرئيسي" value={selectedName} onChange={e=>onChange(canonicalCustomerName(e.target.value))}><option value="">اختر العميل الرئيسي…</option>{filtered.map(n=><option key={n} value={n}>{n}</option>)}</select><details><summary>إضافة اسم عميل جديد</summary><input type="text" aria-label="اسم عميل جديد" value={value||''} onChange={e=>onChange(e.target.value)} onBlur={e=>onChange(canonicalCustomerName(e.target.value))} placeholder="اكتب اسم العميل الجديد"/></details><small>تظهر أسماء العملاء من القائمة المرجعية والمشاريع والعقود المتاحة وفق صلاحياتك. يحفظ الاختيار مع المشروع.</small></div>;
}

function SavedAllocationMark({label}){
 return <span aria-label={'تخصيص محفوظ: '+label} title={'تخصيص محفوظ: '+label} style={{display:'inline-flex',alignItems:'center',gap:5,verticalAlign:'middle',color:'#276348',fontSize:12,fontWeight:600}}><span aria-hidden="true" style={{width:16,height:16,display:'inline-grid',placeItems:'center',border:'1px solid #478165',borderRadius:3,background:'#e0f0e5',color:'#276348',flexShrink:0}}><Check size={13} strokeWidth={3}/></span><span>{label}</span></span>;
}
function managerProjectStaff(rows,project){
 return rows.filter(e=>isEmployeeAllocationEligible(e,rows)&&String(e.data?.project_id||'')===project.id&&employeeProjectCompanyMatches(project.company,project.data?._shared_companies,e.company,e.data?.working_company)).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'));
}
const executiveJobCategories=['مهندسون','مشرفون','رسامون','فنيون','الصيانة','عمال','حراس','إدارة المشاريع','إداريون','المالية والحسابات','المشتريات والمستودعات','أخرى'];
function defaultExecutiveJobCategory(title){
 const t=normalizedJobTitle(title);
 if(/مدير مشروع|إدارة المشاريع|ادارة المشاريع/.test(t))return 'إدارة المشاريع';
 if(/صيانة|صيانه/.test(t))return 'الصيانة';
 if(/مساعد\s+مساح|مساعد\s+المساح/.test(t))return 'فنيون';
 if(/مهندس|مساح/.test(t))return 'مهندسون';
 if(/مشرف|مراقب/.test(t))return 'مشرفون';
 if(/رسام/.test(t))return 'رسامون';
 if(/فني|كهربائي|سباك|نجار|حداد/.test(t))return 'فنيون';
 if(/عامل/.test(t))return 'عمال';
 if(/حارس/.test(t))return 'حراس';
 if(/محاسب|مالية|مالي/.test(t))return 'المالية والحسابات';
 if(/مشتريات|مستودع/.test(t))return 'المشتريات والمستودعات';
 if(/إداري|اداري|سكرتير|موارد بشرية|مدير|تسويق|مندوب/.test(t))return 'إداريون';
 return 'أخرى';
}
function executiveJobCategory(title,rules=[]){
 const normalized=normalizedJobTitle(title);
 return rules.find(r=>r.title===normalized)?.category||defaultExecutiveJobCategory(normalized);
}
function JobClassificationCenter({rows,settings,today,onSave,onClose}){
 const [rules,setRules]=useState(settings.rules||[]),[query,setQuery]=useState(''),[selected,setSelected]=useState([]),[target,setTarget]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const counts=new Map();
 const activeIds=dashboardActiveEmployeeIds(rows,today);
 for(const r of rows.filter(r=>r.module==='employees'&&r.in_manager_register!==false&&activeIds.has(r.id))){const t=normalizedJobTitle(r.data?.job||r.data?.job_title)||'غير محدد';counts.set(t,(counts.get(t)||0)+1);}
 const titles=[...new Set([...counts.keys(),...rules.map(r=>r.title)])].sort((a,b)=>a.localeCompare(b,'ar'));
 const categories=[...new Set([...executiveJobCategories,...rules.map(r=>r.category)])];
 const filtered=titles.filter(t=>(t+' '+executiveJobCategory(t,rules)).includes(query.trim()));
 const apply=()=>{const category=target.trim();if(!category||!selected.length)return;setRules(old=>[...old.filter(r=>!selected.includes(r.title)),...selected.map(title=>({title,category}))]);setSelected([]);setTarget('')};
 const renameCategory=(from,to)=>{if(!to||from===to)return;const affected=titles.filter(t=>executiveJobCategory(t,rules)===from);setRules(old=>[...old.filter(r=>!affected.includes(r.title)),...affected.map(title=>({title,category:to}))])};
 async function save(){setBusy(true);setError('');try{await onSave({action:'save_job_classification',rules,revision:settings.revision||0});onClose()}catch(e){setError(e.message||'تعذر الحفظ')}finally{setBusy(false)}}
 return <div className="modal-backdrop"><section className="modal" dir="rtl" role="dialog" aria-modal="true" aria-label="مركز التصنيفات الوظيفية" style={{width:'min(96vw,880px)',maxHeight:'90vh',overflowY:'auto',padding:20}}><div className="modal-head"><div><h2>مركز التصنيفات الوظيفية</h2><small>الأعداد للموظفين النشطين فقط؛ التصنيف لا يغير المسمى الأصلي أو الراتب أو الصلاحيات.</small></div><button type="button" onClick={onClose} disabled={busy} aria-label="إغلاق"><X/></button></div>
 <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'10px 0'}}>{categories.map(c=><button key={c} type="button" disabled={busy} onClick={()=>{setQuery(c);setSelected(titles.filter(t=>executiveJobCategory(t,rules)===c))}}>{c} · {titles.filter(t=>executiveJobCategory(t,rules)===c).reduce((n,t)=>n+(counts.get(t)||0),0)}</button>)}</div>
 <label>بحث بالمسميات أو التصنيف<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <div className="table-wrap" style={{maxHeight:350,overflow:'auto'}}><table><thead><tr><th>اختيار</th><th>المسمى الوظيفي</th><th>عدد الموظفين</th><th>التصنيف التنفيذي</th></tr></thead><tbody>{filtered.map(t=><tr key={t}><td><input type="checkbox" checked={selected.includes(t)} onChange={e=>setSelected(old=>e.target.checked?[...new Set([...old,t])]:old.filter(v=>v!==t))}/></td><td>{t}</td><td>{counts.get(t)||0}</td><td>{executiveJobCategory(t,rules)}</td></tr>)}</tbody></table></div>
 <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}}><button type="button" onClick={()=>setSelected(old=>[...new Set([...old,...filtered])])}>تحديد النتائج</button><button type="button" onClick={()=>setSelected([])}>إلغاء التحديد</button><label>التصنيف الموحد<input list="executive-job-categories" value={target} onChange={e=>setTarget(e.target.value)} maxLength={80} placeholder="اختر تصنيفًا أو اكتب تصنيفًا جديدًا"/></label><datalist id="executive-job-categories">{categories.map(c=><option key={c} value={c}/>)}</datalist><button type="button" disabled={!selected.length||!target.trim()||busy} onClick={apply}>دمج / تصنيف المسميات المحددة</button></div>
 <small>{selected.length} مسمى مختار · {selected.reduce((n,t)=>n+(counts.get(t)||0),0)} موظف</small><div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'12px 0'}}><label>تعديل أو دمج تصنيف كامل<select value="" onChange={e=>{const from=e.target.value;if(!from)return;const to=window.prompt('اسم التصنيف الجديد أو التصنيف المراد الدمج معه',from);if(to?.trim())renameCategory(from,to.trim())}}><option value="">اختر تصنيفًا…</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label><button type="button" onClick={()=>{if(window.confirm('استعادة التصنيف الافتراضي؟'))setRules([])}}>استعادة الافتراضي</button></div>
 {error&&<p role="alert">{error}</p>}<button type="button" className="primary" disabled={busy} onClick={save}>{busy?'جارٍ الحفظ…':'حفظ التصنيفات وتحديث التقرير التنفيذي'}</button></section></div>;
}
function JobTitleManagement({rows,company,onSave,onClose}){
 const [selected,setSelected]=useState([]),[target,setTarget]=useState(''),[query,setQuery]=useState(''),[scope,setScope]=useState(company||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const employees=rows.filter(r=>r.module==='employees'&&!r.data?._deleted&&!r.data?._archived);
 const groups=new Map();
 for(const r of employees){const raw=String(r.data?.job||r.data?.job_title||'');if(!raw.trim())continue;const title=normalizedJobTitle(raw);const group=groups.get(title)||{title,raw:new Set(),employees:[]};group.raw.add(raw);group.employees.push(r);groups.set(title,group)}
 const entries=[...groups.values()].sort((a,b)=>a.title.localeCompare(b.title,'ar'));
 const shown=entries.filter(g=>(!scope||g.employees.some(r=>canonicalCompany(r.data?.working_company||r.company)===canonicalCompany(scope)))&&String([g.title,...g.raw].join(' ')).includes(query.trim()));
 const chosen=entries.filter(g=>selected.includes(g.title));
 const sources=[...new Set(chosen.flatMap(g=>[...g.raw]))];
 const affected=employees.filter(r=>sources.includes(String(r.data?.job||r.data?.job_title||'')));
 const finalTitle=normalizedJobTitle(target);
 const editInput=useRef(null);
 const toggle=(title,checked)=>{const next=checked?[...new Set([...selected,title])]:selected.filter(t=>t!==title);setSelected(next);if(next.length===1)setTarget(next[0]);else if(!next.length)setTarget('');};
 const openTitleEdit=title=>{setSelected([title]);setTarget(title);requestAnimationFrame(()=>{editInput.current?.focus();editInput.current?.select()});};
 async function save(){
  if(!affected.length||!finalTitle)return;
  if(!window.confirm('تأكيد تعديل '+affected.length+' سجل موظف في جميع الشركات إلى المسمى «'+finalTitle+'»؟ لن تتغير الرواتب أو الصلاحيات.'))return;
  setBusy(true);setError('');
  try{await onSave({action:'merge_job_titles',sources,target:finalTitle,expected_count:affected.length,revisions:Object.fromEntries(affected.map(r=>[r.id,r.revision]))});setSelected([]);setTarget('');}
  catch(e){setError(e.message||'تعذر حفظ المسميات')}finally{setBusy(false)}
 }
 return <div className="modal-backdrop" role="presentation"><section className="modal" dir="rtl" role="dialog" aria-modal="true" aria-label="إدارة المسميات الوظيفية" style={{width:'min(95vw,760px)',maxHeight:'88vh',overflowY:'auto',padding:20}}>
 <div className="modal-head"><div><h2>إدارة المسميات الوظيفية</h2><small>اضغط تعديل بجوار المسمى أو اختر عدة مسميات للدمج، ثم غيّر المسمى النهائي واحفظ. تُحدّث بيانات الموظفين في جميع الشركات.</small></div><button type="button" disabled={busy} onClick={onClose} aria-label="إغلاق"><X/></button></div>
 <div style={{display:'flex',gap:10,flexWrap:'wrap',marginBottom:12}}><label>شركة العمل (فلتر عرض)<select value={scope} onChange={e=>setScope(e.target.value)}><option value="">جميع الشركات</option>{[...new Set(employees.map(r=>canonicalCompany(r.data?.working_company||r.company)))].sort().map(c=><option key={c} value={c}>{companyDisplayName(c)}</option>)}</select></label><label>بحث<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث عن المسمى الوظيفي"/></label></div>
 <div className="table-wrap" style={{maxHeight:310,overflow:'auto'}}><table><thead><tr><th>اختيار</th><th>المسمى الموحد</th><th>عدد الموظفين (جميع الشركات)</th><th>المسميات الأصلية</th><th>الإجراء</th></tr></thead><tbody>{shown.map(g=><tr key={g.title}><td><input type="checkbox" checked={selected.includes(g.title)} disabled={busy} onChange={e=>toggle(g.title,e.target.checked)} aria-label={'اختيار '+g.title}/></td><td>{g.title}</td><td>{g.employees.length}</td><td>{[...g.raw].join('، ')}</td><td><button type="button" disabled={busy} onClick={()=>openTitleEdit(g.title)}>تعديل</button></td></tr>)}</tbody></table></div>
 <div style={{display:'grid',gap:8,marginTop:12}}><label>المسمى النهائي<input ref={editInput} list="job-merge-targets" value={target} onChange={e=>setTarget(e.target.value)} placeholder="اختر مسمى موجودًا أو اكتب المسمى الجديد" maxLength={160}/></label><datalist id="job-merge-targets">{jobTitleChoices(rows).map(v=><option key={v} value={v}/>)}</datalist><small>{selected.length} مسمى مختار · {affected.length} موظف سيتأثر بالتغيير {finalTitle?'· المسمى النهائي: '+finalTitle:''}</small>{error&&<p role="alert">{error}</p>}<div style={{display:'flex',gap:8}}><button type="button" className="primary" disabled={busy||!affected.length||!finalTitle} onClick={save}>{busy?'جارٍ الحفظ…':'حفظ التعديل / الدمج'}</button><button type="button" disabled={busy} onClick={()=>{setSelected([]);setTarget('');setError('')}}>إلغاء التحديد</button></div></div></section></div>;
}
// Cost exports never ask the server for additional records or bypass view permissions.
function canExportProjectCosts(user){return Boolean(user&&permittedRead(user,'projects')&&permittedRead(user,'payroll')&&permittedRead(user,'payroll_batches')&&permission(user,'salary_data','view'));}
function downloadProjectCostExport({rows,members,user,projects,month,register,company}){
 if(!canExportProjectCosts(user)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!projects.length)return false;
 const staffCount=new Map();for(const e of rows){if(e.module==='employees'&&!e.data?._deleted&&!e.data?._archived&&e.data?.project_id){const id=e.data.project_id;staffCount.set(id,(staffCount.get(id)||0)+1);}}
 const sheets=projectCostExportSheets(projects,register,month,{linkedCount:p=>staffCount.get(p.id)||0,projectCode:p=>unifiedProjectCode(p)||p.data?.code||p.code||'',projectManager:p=>projectRegisterValue(p,'manager_name',rows,members),workScope:projectWorkScopeLabel});
 const bytes=multiSheetWorkbookBytes(sheets),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const a=document.createElement('a');a.href=url;a.download='مراكز-التكلفة-'+month+'-'+(company||'جميع-الشركات')+'.xlsx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
}
function ProjectLinkedStaffDetails({project,staff,rows,members}){
 const [expanded,setExpanded]=useState(false);
 return <details onToggle={e=>setExpanded(e.currentTarget.open)}><summary>{staff.length} موظف</summary>{expanded&&managerProjectStaff(staff,project).map(e=><div key={e.id}>{e.data?.name} · {e.data?.code||e.code} — {employeeRegisterValue(e,'manager',rows,members)||'غير محدد'}</div>)}</details>;
}
function UnifiedProjectList({rows,members=[],company,user,onSave,onSaveDetails,onDelete,onOpen,onAdd,onOpenEmployee}){
 const [query,setQuery]=useState(''),[selected,setSelected]=useState([]),[newName,setNewName]=useState(''),[customer,setCustomer]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const canEdit=permittedWrite(user||{},'projects');
 const projectActionRef=useRef({onOpen,onDelete});
 useEffect(()=>{projectActionRef.current={onOpen,onDelete};},[onOpen,onDelete]);
 const canRename=canEdit&&user?.role==='admin'&&permission(user,'projects','edit');
 const [renameOpen,setRenameOpen]=useState(false),[renameTarget,setRenameTarget]=useState(null),[renameDraft,setRenameDraft]=useState({}),[renameError,setRenameError]=useState(''),[renameQuery,setRenameQuery]=useState('');
 const canViewCosts=canExportProjectCosts(user);
 const [costMonth,setCostMonth]=useState(()=>new Date(Date.now()+3*3600000).toISOString().slice(0,7)),[costSort,setCostSort]=useState('name'),[costDetail,setCostDetail]=useState(null);
 const costRegister=useMemo(()=>canViewCosts?projectCostRegister(rows,costMonth,{assignedOnly:user.role==='project_manager'||restrictedDirectorPayroll(user)}):null,[rows,costMonth,canViewCosts,user]);
 const costMap=costRegister?.byProject;const hasCostData=Boolean(costRegister?.byProject.size);
 const costAmount=(p,key)=>hasCostData?costMap.get(p.id)?.[key]??0:null;
 const showAmount=(amount)=>amount==null?'—':money(amount);
 const monthLabel=new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{month:'long',year:'numeric',timeZone:'Asia/Riyadh'}).format(new Date((costMonth||'2026-12')+'-01T12:00:00+03:00'));
 const projects=useMemo(()=>{const projects=rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived&&(!company||r.company===company));return projects;},[rows,company]);
 const shown=useMemo(()=>{const shown=projects.filter(p=>payrollSearchNormalize([p.data?.name,p.data?.code,p.code,unifiedProjectCode(p),projectWorkScopeLabel(p),projectRegisterValue(p,'contract_no'),p.data?.main_customer,p.data?.project_manager_name,p.data?.manager_name,p.data?.executing_company,p.data?.department,p.data?.project_status,p.data?.site_engineer,p.data?.city,p.data?.address,p.company].join(' ')).includes(payrollSearchNormalize(query))).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'));
 if(canViewCosts&&costSort==='net')shown.sort((a,b)=>(costAmount(b,'net')??0)-(costAmount(a,'net')??0));
 if(canViewCosts&&costSort==='gross')shown.sort((a,b)=>(costAmount(b,'gross')??0)-(costAmount(a,'gross')??0));
 return shown;},[projects,query,canViewCosts,costSort,costMap,hasCostData]);
 const totals=useMemo(()=>costRegister?visibleProjectCostTotals(shown,costMap):null,[costRegister,shown,costMap]);
 const staff=useMemo(()=>rows.filter(r=>r.module==='employees'&&!r.data?._deleted&&!r.data?._archived),[rows]);
 const staffByProject=useMemo(()=>{const byProject=new Map();for(const e of staff){const id=e.data?.project_id;if(id){if(!byProject.has(id))byProject.set(id,[]);byProject.get(id).push(e);}}return byProject;},[staff]);
 const activeProjectIds=useMemo(()=>new Set(rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived).map(r=>r.id)),[rows]);
 const needsLink=useMemo(()=>staff.filter(r=>(!company||canonicalCompany(r.data?.working_company||r.company)===canonicalCompany(company))&&!activeProjectIds.has(r.data?.project_id)&&Boolean(r.data?.project_id||r.data?.project_name||r.data?.['اسم المشروع'])),[staff,company,activeProjectIds]);
 const chosen=useMemo(()=>projects.filter(p=>selected.includes(p.id)&&p.status==='draft'),[projects,selected]);
 const review=useMemo(()=>staff.filter(r=>r.data?._project_name_review&&(!company||canonicalCompany(r.data?.working_company||r.company)===canonicalCompany(company))),[staff,company]);
 const names=useMemo(()=>[...new Set(projects.map(p=>String(p.data?.name||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar')),[projects]);
 const clients=useMemo(()=>{const clients=customerOptions(projects.map(p=>p.data?.main_customer));return clients;},[projects]);
 const toggle=(id,on)=>setSelected(old=>on?[...new Set([...old,id])]:old.filter(x=>x!==id));
 const renameChoices=useMemo(()=>{const renameChoices=projects.filter(p=>p.status==='draft').sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'));return renameChoices;},[projects]);
 const renameMatches=(p,term)=>{const needle=payrollSearchNormalize(term);if(!needle)return true;const haystack=payrollSearchNormalize([p.data?.name,unifiedProjectCode(p),p.data?.code,p.code,p.company,p.data?.main_customer,p.data?.contract_no,p.data?.city,p.data?.address].filter(Boolean).join(' '));return needle.split(/\s+/).every(word=>haystack.includes(word));};
 const filteredRenameChoices=useMemo(()=>renameChoices.filter(p=>renameMatches(p,renameQuery)),[renameChoices,renameQuery]);
 function changeRenameQuery(term){
  setRenameQuery(term);if(renameTarget&&!renameMatches(renameTarget,term)){setRenameTarget(null);setRenameDraft({});setRenameError('');}
 }
 function openRename(p=null){
  if(!canRename||busy)return;
  const visibleChoices=shown.filter(p=>p.status==='draft');
  const target=p?.status==='draft'?p:visibleChoices.length===1?visibleChoices[0]:null;
  setRenameQuery('');setRenameTarget(target);setRenameDraft(projectDetailsDraft(target));setRenameError('');setRenameOpen(true);
 }
 function selectRenameProject(id){
  const target=filteredRenameChoices.find(p=>p.id===id)||null;
  setRenameTarget(target);setRenameDraft(projectDetailsDraft(target));setRenameError('');
 }
 async function saveProjectName(event){
  event.preventDefault();
  if(!canRename||busy||!renameTarget||renameTarget.status!=='draft'||!String(renameDraft.name||'').trim()||!Object.keys(projectDetailsChanges(renameTarget,renameDraft)).length)return;
  setBusy(true);setRenameError('');setNotice('');
  try{await onSaveDetails(projectDetailsSavePayload(renameTarget,renameDraft));setRenameOpen(false);setRenameTarget(null);setRenameDraft({});setQuery(renameDraft.name.trim());setNotice('تم حفظ بيانات المشروع «'+renameDraft.name.trim()+'» مع الإبقاء على مركز التكلفة والارتباطات.');}
  catch(e){setRenameError(e.message||'تعذر حفظ بيانات المشروع');}
  finally{setBusy(false)}
 }
 async function unify(){
  if(!canEdit||busy||!newName.trim()||!chosen.length)return;
  const existing=chosen.map(p=>canonicalCustomerName(p.data?.main_customer)).filter((name,i,all)=>name&&all.findIndex(other=>sameCustomer(name,other))===i);
  if(!customer&&existing.length>1){setNotice('المشاريع المحددة مرتبطة بعملاء مختلفين. اختر العميل الموحد صراحةً قبل الحفظ.');return;}
  if(!window.confirm('توحيد اسم '+chosen.length+' مشروع إلى «'+newName.trim()+'»؟ لن تتغير الرموز أو الارتباطات.'))return;
  setBusy(true);setNotice('');let done=0;const errors=[];
  try{for(const p of chosen){try{await onSave(p,newName.trim(),canonicalCustomerName(customer||existing[0]||''));done++}catch(e){errors.push((p.data?.name||p.code)+': '+e.message)}}setNotice('تم حفظ '+done+' من '+chosen.length+' مشروع.'+(errors.length?' تعذر: '+errors.join('؛ '):''));setSelected([])}finally{setBusy(false)}
 }
 function exportList(){if(canViewCosts){try{if(!downloadProjectCostExport({rows,members,user,projects:shown,month:costMonth,register:costRegister,company}))setNotice('لا توجد مشاريع ظاهرة للتصدير');else setNotice('تم تجهيز كشف مراكز التكلفة وتفاصيل التحميل للتنزيل.');}catch(error){setNotice(error.message||'تعذر تجهيز ملف Excel');}return;}const data=[['اسم المشروع','نوع الأعمال','رقم مركز التكلفة','رقم العقد المستقل','شركة مركز التكلفة','الشركة المنفذة','العميل','قسم المشروع','حالة المشروع','مدير المشروع','مهندس الموقع','المدينة','موقع المشروع','الموظفون المرتبطون',...(canViewCosts?['شهر المسير','موظفون محمّلون','إجمالي الأجر المحمّل (ر.س)','صافي الرواتب المحمّل (ر.س)']:[])],...shown.map(p=>[p.data?.name,projectWorkScopeLabel(p),p.data?.code||p.code,projectRegisterValue(p,'contract_no'),p.company,projectRegisterValue(p,'executing_company'),p.data?.main_customer||'',p.data?.department||'',p.data?.project_status||'',projectRegisterValue(p,'manager_name',rows,members),p.data?.site_engineer||'',p.data?.city||'',p.data?.address||'',(staffByProject.get(p.id)||[]).length,...(canViewCosts?[costMonth,costAmount(p,'count')??'',costAmount(p,'gross')??'',costAmount(p,'net')??'']:[])])];const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([workbookBytes(data)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download='projects-register'+(canViewCosts?'-'+costMonth:'')+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 // Opening, closing and typing in the rename dialog must not recreate the register rows.
 const projectRowsTable=useMemo(()=>(<div className="cf-table project-register-table"><table><thead><tr>{canEdit&&<th>اختيار</th>}<th>اسم المشروع</th><th>نوع الأعمال</th><th>مركز التكلفة</th><th>رقم العقد</th><th>شركة مركز التكلفة</th><th>الشركة المنفذة</th><th>العميل الرئيسي</th><th>قسم المشروع</th><th>حالة المشروع</th><th>مدير المشروع</th><th>مهندس الموقع</th><th>المدينة</th><th>موقع المشروع</th><th>الموظفون المرتبطون</th>{canViewCosts&&<><th>إجمالي الأجر المحمّل (ر.س)</th><th>صافي المحمّل (ر.س)</th><th>تفاصيل التحميل</th></>}<th>إدارة</th></tr></thead><tbody>{shown.map(p=><tr key={p.id}>{canEdit&&<td><input type="checkbox" aria-label={'اختيار '+p.data?.name} checked={selected.includes(p.id)} disabled={busy||p.status!=='draft'} onChange={e=>toggle(p.id,e.target.checked)}/></td>}<td><strong>{p.data?.name||'مشروع بدون اسم'}</strong></td><td>{projectWorkScopeLabel(p)}</td><td>{unifiedProjectCode(p)||p.data?.code||p.code||'—'}</td><td>{projectRegisterValue(p,'contract_no')||'—'}{p.data?._contract_reference_review&&<small style={{display:'block',color:'#8b5e19'}}>مراجع عقد للمراجعة</small>}</td><td>{p.company}</td><td>{projectRegisterValue(p,'executing_company')||'—'}</td><td>{p.data?.main_customer||'—'}</td><td>{p.data?.department||'—'}</td><td>{p.data?.project_status||'—'}</td><td>{projectRegisterValue(p,'manager_name',rows,members)||'—'}{p.data?._project_manager_account_review&&<small style={{display:'block',color:'#8b5e19'}}>حساب الاعتماد يحتاج مراجعة</small>}</td><td>{p.data?.site_engineer||'—'}</td><td>{p.data?.city||'—'}</td><td>{p.data?.address||'—'}</td><td><ProjectLinkedStaffDetails project={p} staff={staffByProject.get(p.id)||[]} rows={rows} members={members}/></td>{canViewCosts&&<><td style={{textAlign:'center',whiteSpace:'nowrap',fontVariantNumeric:'tabular-nums'}}>{showAmount(costAmount(p,'gross'))}</td><td style={{textAlign:'center',whiteSpace:'nowrap',fontWeight:700,color:'#214438',background:'#f0f6f0',fontVariantNumeric:'tabular-nums'}}>{showAmount(costAmount(p,'net'))}</td><td style={{whiteSpace:'nowrap'}}>{costMap?.get(p.id)?.count?<button type="button" aria-label={'تفاصيل تحميل '+(p.data?.name||p.id)+' '+(p.data?.code||p.code||'')} onClick={()=>setCostDetail(p.id)}>{costMap.get(p.id).count} موظف · التفاصيل</button>:'—'}</td></>}<td><div className="project-row-actions"><button type="button" disabled={busy} onClick={()=>projectActionRef.current.onOpen(p)}>{canEdit?'فتح / تعديل':'عرض'}</button>{canRename&&p.status==='draft'&&<button type="button" disabled={busy} aria-label={'تعديل بيانات المشروع '+(p.data?.name||p.code)} onClick={()=>openRename(p)}>تعديل البيانات</button>}{user?.role==='admin'&&<button type="button" className="danger-action" disabled={busy} onClick={()=>projectActionRef.current.onDelete(p)}>حذف</button>}</div></td></tr>)}</tbody>{canViewCosts&&hasCostData&&<tfoot><tr><th colSpan={canEdit?15:14}>إجمالي نتائج البحث</th><th style={{textAlign:'center'}}>{money(totals.gross)}</th><th style={{textAlign:'center'}}>{money(totals.net)}</th><th colSpan={2}/></tr></tfoot>}</table></div>),[shown,rows,members,staffByProject,selected,busy,canEdit,canRename,canViewCosts,hasCostData,costMap,totals,user?.role]);
 return <section className="panel records project-cost-register" dir="rtl">
 <style>{`@media print {.project-cost-register .cf-table{max-height:none!important;overflow:visible!important}.project-cost-register .cf-table thead{display:table-header-group}.project-cost-register .cf-table tr{break-inside:avoid}.project-cost-register button{display:none!important}}`}</style>
 <div className="toolbar project-register-toolbar"><div className="project-register-caption"><strong>المشاريع ومراكز التكلفة المستقلة · {projects.length} مركز تكلفة</strong><span>({projects.reduce((n,p)=>n+(staffByProject.get(p.id)||[]).length,0)} موظف مرتبط)</span></div><div className="project-register-controls"><input type="search" aria-label="بحث في سجل المشاريع ومراكز التكلفة" placeholder="بحث باسم المشروع أو مركز التكلفة أو العقد أو العميل أو المدينة أو المدير" value={query} onChange={e=>setQuery(e.target.value)}/><div className="project-register-buttons">{canRename&&<button type="button" className="primary" disabled={busy||!renameChoices.length} onClick={()=>openRename()}>تعديل بيانات المشروع</button>}<button type="button" className={canViewCosts?"primary":undefined} disabled={!shown.length} onClick={exportList}><Download size={16}/>{canViewCosts?"تصدير كشف مراكز التكلفة Excel":"تصدير Excel"}</button><button type="button" onClick={e=>printScopedRecord(window,e.currentTarget.closest('.project-cost-register'),{landscape:true})}>طباعة</button></div></div></div>
 {canViewCosts&&<div className="project-cost-overview">
 <div className="toolbar project-cost-filterbar"><label><span>شهر تحميل الرواتب</span><input aria-label="شهر تحميل تكاليف المشاريع" type="month" value={costMonth} onChange={e=>{if(e.target.value){setCostMonth(e.target.value);setCostDetail(null)}}}/></label><label><span>ترتيب المشاريع</span><select aria-label="ترتيب المشاريع حسب التكلفة" value={costSort} onChange={e=>setCostSort(e.target.value)}><option value="name">اسم المشروع</option><option value="net">الأعلى صافيًا</option><option value="gross">الأعلى إجماليًا</option></select></label><strong>{monthLabel} · {shown.length} مركز تكلفة في النتائج</strong></div>
 <div className="project-cost-metrics">{[['المراكز المحمّل عليها',hasCostData?totals.loaded:'—'],['الموظفون المحمّلون (دون تكرار)',hasCostData?totals.employees:'—'],['إجمالي الأجور المحمّلة (ر.س)',showAmount(hasCostData?totals.gross:null)],['صافي الرواتب المحمّلة (ر.س)',showAmount(hasCostData?totals.net:null)]].map(([label,value],i)=><div key={label} className={i===3?"project-cost-metric project-cost-metric-total":"project-cost-metric"}><small>{label}</small><div className="project-cost-metric-value">{value}</div></div>)}</div>
 <small className="project-cost-note">التحميل من مسير الشهر حسب نسب توزيع الموظفين المسجلة في المسير، ضمن صلاحيات حسابك؛ يشمل المبالغ قيد المراجعة والمعتمدة والمصروفة، ولا يعني الصرف الفعلي أو إثبات قيد مالي. الإجماليات للمشاريع الظاهرة في البحث.</small>
 {!hasCostData&&<p role="status">لا تتوفر مبالغ مرتبطة بمراكز تكلفة في المسير المتاح لهذا الشهر. الرمز «—» يعني عدم توفر بيانات، وليس تكلفة صفرية.</p>}
 {Boolean(costRegister.incomplete||costRegister.unallocated)&&<p role="status" style={{color:'#8b5e19'}}>تنبيه: توجد {costRegister.incomplete} رواتب ناقصة القيم و{costRegister.unallocated} بلا مركز تكلفة؛ لم تدخل في الإجماليات.</p>}
 </div>}
 {canEdit&&<div className="toolbar project-merge-toolbar"><div className="project-register-buttons"><button type="button" disabled={busy} onClick={()=>setSelected(old=>[...new Set([...old,...shown.filter(p=>p.status==='draft').map(p=>p.id)])])}>تحديد النتائج</button><button type="button" disabled={busy} onClick={()=>setSelected([])}>إلغاء التحديد</button><span className="project-selected-count">المحدد: {chosen.length}</span></div><label><span>الاسم الموحد</span><input list="unified-project-names" value={newName} onChange={e=>setNewName(e.target.value)} placeholder="اختر أو اكتب الاسم الموحد"/></label><datalist id="unified-project-names">{names.map(n=><option key={n} value={n}/>)}</datalist><label><span>العميل الموحد</span><select value={customer} onChange={e=>setCustomer(e.target.value)}><option value="">الإبقاء على العميل / استخدام العميل المشترك</option>{clients.map(n=><option key={n}>{n}</option>)}</select></label><button type="button" className="primary" disabled={busy||!chosen.length||!newName.trim()} onClick={unify}>{busy?'جارٍ الحفظ…':'توحيد المسميات'}</button></div>}
 {notice&&<p role="status">{notice}</p>}
 {needsLink.length>0&&<details open style={{margin:'12px 0',padding:10,border:'1px solid #d5b978'}}><summary><b>أسماء مشاريع تحتاج ربطًا بالسجل المركزي ({needsLink.length})</b></summary><table><thead><tr><th>الموظف</th><th>شركة العمل</th><th>الاسم السابق</th><th>الإجراء</th></tr></thead><tbody>{needsLink.map(e=><tr key={e.id}><td>{e.data?.name} · {e.data?.code||e.code}</td><td>{companyDisplayName(e.data?.working_company||e.company)}</td><td>{e.data?.project_name||e.data?.['اسم المشروع']||'مرجع غير متاح'}</td><td>{onOpenEmployee&&<button type="button" onClick={()=>onOpenEmployee(e)}>اختيار مشروع من القائمة</button>}</td></tr>)}</tbody></table><small>الأسماء السابقة للرجوع فقط؛ لا تُعتبر مشاريع مستقلة ولا تُربط تلقائيًا عند تشابه أكثر من سجل.</small></details>}
 {review.length>0&&<details style={{margin:'12px 0',padding:10,border:'1px solid #d5b978'}}><summary><b>تخصيصات تحتاج مراجعة ({review.length})</b></summary><table><thead><tr><th>الموظف</th><th>الاسم السابق</th><th>المشروع المرتبط</th><th>الإجراء</th></tr></thead><tbody>{review.map(e=><tr key={e.id}><td>{e.data?.name} · {e.data?.code||e.code}</td><td>{e.data._project_name_review}</td><td>{e.data.project_name}</td><td>{onOpenEmployee&&<button type="button" onClick={()=>onOpenEmployee(e)}>مراجعة المشروع</button>}</td></tr>)}</tbody></table></details>}
 {projectRowsTable}
 {renameOpen&&canRename&&<div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-label="تعديل بيانات المشروع" dir="rtl" style={{width:'min(95vw,840px)',maxHeight:'90vh',overflow:'auto',padding:18}}>
 <div className="modal-head"><h2>تعديل بيانات المشروع</h2><button type="button" disabled={busy} onClick={()=>setRenameOpen(false)}>إغلاق</button></div>
 <form onSubmit={saveProjectName} style={{display:'grid',gap:14}}>
 <label>البحث عن المشروع<input type="search" aria-label="البحث عن مشروع لتعديل بياناته" placeholder="اسم المشروع، رقم المركز، العميل، العقد أو المدينة…" value={renameQuery} autoFocus={!renameTarget} disabled={busy} onChange={e=>changeRenameQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}} autoComplete="off"/></label>
 <label>المشروع<select aria-label="المشروع المراد تعديل بياناته" value={renameTarget?.id||''} disabled={busy||!filteredRenameChoices.length} required onChange={e=>selectRenameProject(e.target.value)}><option value="">{filteredRenameChoices.length?'اختر المشروع من نتائج البحث':'لا توجد مشاريع مطابقة'}</option>{filteredRenameChoices.map(p=><option key={p.id} value={p.id}>{p.data?.name||'مشروع بدون اسم'} — {unifiedProjectCode(p)||p.data?.code||p.code} — {p.company}</option>)}</select><small role="status" aria-live="polite">{filteredRenameChoices.length?filteredRenameChoices.length+' مشروع مطابق':'لا توجد نتائج — جرّب اسمًا أو رقمًا آخر'}</small></label>
 {renameTarget&&<fieldset disabled={busy} style={{border:0,padding:0,margin:0,display:'grid',gap:12,minWidth:0}}>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,235px),1fr))',gap:10,padding:12,border:'1px solid #ddd',borderRadius:8}}>
 <label>رمز مركز التكلفة<input readOnly value={unifiedProjectCode(renameTarget)||renameTarget.data?.code||renameTarget.code||''}/></label>
 <label>شركة مركز التكلفة<input readOnly value={companyDisplayName(renameTarget.company)}/></label>
 </div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,235px),1fr))',gap:12}}>
 {projectDetailsFields.map(f=><label key={f.key} style={['name','main_customer','address'].includes(f.key)?{gridColumn:'1 / -1'}:undefined}>{f.label}{f.required&&<span className="required"> *</span>}{f.key==='work_scope'?<select aria-label={f.label} value={renameDraft[f.key]||''} onChange={e=>setRenameDraft(old=>({...old,[f.key]:e.target.value}))}>{(enumOptions.project_work_scope||[]).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>:f.key==='address'?<textarea aria-label={f.label} rows={2} value={renameDraft[f.key]||''} maxLength={4000} onChange={e=>setRenameDraft(old=>({...old,[f.key]:e.target.value}))}/>:<input aria-label={f.label} required={f.required} value={renameDraft[f.key]||''} maxLength={4000} list={['main_customer','executing_company','city','project_status','department','project_manager_name','site_engineer'].includes(f.key)?'project-detail-'+f.key:undefined} onChange={e=>setRenameDraft(old=>({...old,[f.key]:e.target.value}))}/>}</label>)}
 {['main_customer','executing_company','city','project_status','department','project_manager_name','site_engineer'].map(key=><datalist id={'project-detail-'+key} key={key}>{[...new Set([...(key==='main_customer'?clients:key==='executing_company'?companies:[]),...projects.map(p=>p.data?.[key])].map(v=>String(v||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar')).map(v=><option key={v} value={v}/>)}</datalist>)}
 </div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,235px),1fr))',gap:10,borderTop:'1px solid #ddd',paddingTop:12}}>
 <label>حساب اعتماد مدير المشروع (عرض فقط)<input readOnly value={renameTarget.data?.manager_email?managerDisplayLabel(renameTarget.data.manager_email,rows,renameTarget.data.manager_name,renameTarget.company,members):'غير محدد'}/></label>
 <label>حساب مدير المشاريع (عرض فقط)<input readOnly value={renameTarget.data?.director_email?managerDisplayLabel(renameTarget.data.director_email,rows,renameTarget.data.director_name,renameTarget.company,members):'غير محدد'}/></label>
 </div>
 <small>رمز المركز والشركة المالكة وتخصيصات الموظفين والرواتب والعقود تبقى مرتبطة بالسجل نفسه. يُعدَّل حساب الاعتماد من المستخدمين والصلاحيات؛ رقم العقد هنا مرجع المشروع وليس تعديلًا للعقد المالي.</small>
 </fieldset>}
 {renameError&&<p role="alert" style={{color:'#a12724'}}>{renameError}</p>}
 <div className="toolbar" style={{justifyContent:'space-between'}}><button type="submit" className="primary" disabled={busy||!renameTarget||!String(renameDraft.name||'').trim()||!Object.keys(projectDetailsChanges(renameTarget,renameDraft)).length}>{busy?'جارٍ الحفظ…':'حفظ جميع بيانات المشروع'}</button><button type="button" disabled={busy} onClick={()=>setRenameOpen(false)}>إلغاء</button></div>
 </form></section></div>}
 {canViewCosts&&costDetail&&costMap?.has(costDetail)&&(()=>{const p=projects.find(p=>p.id===costDetail),cost=costMap.get(costDetail);if(!p)return null;return <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-label="تفاصيل تحميل الرواتب على المشروع" dir="rtl" style={{width:'min(95vw,1000px)',maxHeight:'88vh',overflow:'auto',padding:18}}><div className="modal-head"><div><h2>{p.data?.name||'المشروع'} · {p.data?.code||p.code||'—'}</h2><small>{monthLabel} · {cost.count} موظف · صافي محمّل {money(cost.net)} ر.س</small></div><button type="button" onClick={()=>setCostDetail(null)}>إغلاق</button></div><div className="table-wrap"><table><thead><tr><th>الموظف / رقمه</th><th>شركة التحميل</th><th>نسبة التحميل</th><th>إجمالي الأجر (ر.س)</th><th>الصافي (ر.س)</th><th>حالة التحميل</th></tr></thead><tbody>{cost.details.map(d=><tr key={d.id}><td>{d.name} · {d.code}</td><td>{companyDisplayName(d.company)}</td><td>{money(d.percent)}%</td><td>{money(d.gross)}</td><td>{money(d.net)}</td><td>{d.paid?'مصروف':'غير مصروف'}{d.allocationReview?' · توزيع يحتاج مراجعة':''}</td></tr>)}</tbody><tfoot><tr><th colSpan={3}>الإجمالي</th><th>{money(cost.gross)}</th><th>{money(cost.net)}</th><th/></tr></tfoot></table></div></section></div>})()}
 </section>
}
function CustomerProjectRegister({rows,company,user,onSave}){
 const [customer,setCustomer]=useState(''),[search,setSearch]=useState(''),[selected,setSelected]=useState([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const canEdit=permittedWrite(user||{},'projects');
 const projects=rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived&&(!company||r.company===company));
 const names=customerOptions(projects.map(r=>r.data?.main_customer));
 const eligible=projects.filter(r=>r.status==='draft'&&(!canonicalCustomerName(r.data?.main_customer)||sameCustomer(r.data?.main_customer,customer)));
 const visible=eligible.filter(r=>payrollSearchNormalize([r.data?.name,r.data?.code,r.code,r.company].join(' ')).includes(payrollSearchNormalize(search)));
 const pending=eligible.filter(r=>selected.includes(r.id)&&!sameCustomer(r.data?.main_customer,customer));
 async function saveLinks(){
  if(!canEdit||!customer||busy||!pending.length)return;
  setBusy(true);setMessage('');let done=0;const errors=[];
  try{for(const p of pending){try{await onSave(p,canonicalCustomerName(customer));done++}catch(e){errors.push((p.data?.name||p.code)+': '+e.message)}}setMessage('تم حفظ '+done+' من '+pending.length+' مشروع.'+(errors.length?' تعذر: '+errors.join('؛ '):''));setSelected([])}finally{setBusy(false)}
 }
 return <section className="panel" dir="rtl" style={{padding:12,marginBottom:12}}>
 <strong>اختيار العميل وتحديد مشاريعه</strong>
 <div className="toolbar" style={{flexWrap:'wrap',gap:8}}>
 <label>اسم العميل<select value={customer} disabled={busy} onChange={e=>{setCustomer(e.target.value);setSelected([]);setMessage('')}}><option value="">اختر العميل أولاً</option>{names.map(n=><option key={n}>{n}</option>)}</select></label>
 {customer&&<><label>بحث المشاريع<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="اسم المشروع أو رقمه"/></label><span>المرتبط: {projects.filter(r=>sameCustomer(r.data?.main_customer,customer)).length}</span><span>المحدد للربط: {pending.length}</span></>}
 </div>
 {customer&&<><p>اختر المشاريع غير المرتبطة. المشاريع المرتبطة بعميل آخر لا تظهر هنا منعاً للازدواجية.</p><div className="cf-table" style={{maxHeight:360,overflow:'auto'}}><table><thead><tr><th style={{width:90}}>اختيار</th><th>المشروع</th></tr></thead><tbody>{visible.map(p=><tr key={p.id}><td><input type="checkbox" aria-label={'اختيار '+p.data?.name} disabled={busy||!canEdit||sameCustomer(p.data?.main_customer,customer)} checked={sameCustomer(p.data?.main_customer,customer)||selected.includes(p.id)} onChange={e=>setSelected(old=>e.target.checked?[...new Set([...old,p.id])]:old.filter(id=>id!==p.id))}/></td><td>{p.data?.name} · {p.data?.code||p.code}</td></tr>)}</tbody></table>{!visible.length&&<p>لا توجد مشاريع مطابقة متاحة للربط.</p>}</div>{canEdit&&<button className="primary" type="button" disabled={busy||!pending.length} onClick={saveLinks}>{busy?'جارٍ الحفظ…':'حفظ ربط المشاريع المحددة'}</button>}</>}
 {message&&<p role="status">{message}</p>}
 </section>
}
function ApprovalStageCell({row,stage,managerName}){
 const state=requestStageView(row,stage.id);
 const name=stage.id==='project_manager'?(row.data?.direct_manager?.name||row.data?.project_manager?.name||managerName||'المدير المباشر'):stage.name;
 const at=requestStageTimestamp(row,stage.id);
 const time=at&&!Number.isNaN(Date.parse(at))?new Date(at).toLocaleString('ar-SA',{timeZone:'Asia/Riyadh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'';
 return <div className="approval-track-cell" aria-label={stage.title+': '+state.label}>
  <span className={'approval-track-pill '+state.kind}>{state.label}</span>
  <small className="approval-track-person">{name}</small>
  {state.kind==='done'&&time&&<small className="approval-track-time">{time}</small>}
 </div>;
}
function ApprovalCompactStrip({row,managerName,approvable=false,saving=false,onApprove,onReturn,onReject,onReview,canFinance=false,onFinanceApprove,onDisburse,showDates=false}){
 const title=stage=>row.data?.return_review?.to===row.status&&stage.id===row.status&&row.data.return_review.previous_approver?.name?row.data.return_review.previous_approver.name:stage.id==='project_manager'?(row.data?.direct_manager?.name||row.data?.project_manager?.name||managerName||stage.name):stage.name;
 return <div dir="rtl" role="group" aria-label="مراحل اعتماد الطلب" style={{display:'flex',alignItems:'center',gap:6,whiteSpace:'nowrap',minWidth:'max-content',padding:'4px 2px'}}>
  {requestApprovalStages.map(stage=>{
   const current=requestStageView(row,stage.id);
   const bg=current.kind==='done'?'#e7f4e8':['waiting','returned'].includes(current.kind)?'#fff0d1':current.kind==='stopped'?'#fde4e4':'#f0f1ee';
   const color=current.kind==='done'?'#216c37':['waiting','returned'].includes(current.kind)?'#925f08':current.kind==='stopped'?'#a52323':'#68746f';
   const stamp=requestStageTimestamp(row,stage.id);
   const thisStageActive=(row.status===stage.id)||(row.status==='draft'&&stage.id==='project_manager');
   const financeCanApprove=canFinance&&stage.id==='advance_finance'&&row.status==='approved';
   const financeCanDisburse=canFinance&&stage.id==='advance_disbursement'&&row.status==='finance_approved';
   return <div key={stage.id} title={stage.title+' — '+title(stage)+(stamp?' — '+new Date(stamp).toLocaleDateString('ar-SA'):'')} style={{minWidth:112,maxWidth:158,padding:'5px 7px',borderRadius:8,background:bg,color,border:'1px solid '+(current.kind==='waiting'?'#e3bd68':'#e4e6e0'),display:'flex',flexDirection:'column',alignItems:'center',gap:2}}>
    <strong style={{fontSize:11,overflow:'hidden',textOverflow:'ellipsis',maxWidth:'100%'}}>{stage.title.replace(/^اعتماد /,'').replace(/^مراجعة /,'')}</strong>
    <span style={{fontSize:10,fontWeight:700}}>{current.kind==='done'?'✓ ':current.kind==='waiting'?'◉ ':'○ '}{current.label}</span>
    <small style={{fontSize:9,maxWidth:'100%',overflow:'hidden',textOverflow:'ellipsis'}}>{title(stage)}</small>
    {showDates&&current.kind==='done'&&stamp&&!Number.isNaN(Date.parse(stamp))&&<small className="leave-approval-stage-date" dir="ltr">{new Date(stamp).toLocaleString('ar-SA',{timeZone:'Asia/Riyadh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}</small>}
    {current.kind==='returned'&&row.data?.return_review?.reason&&<small title={row.data.return_review.reason} style={{whiteSpace:'normal',overflowWrap:'anywhere',fontSize:10}}>سبب الإعادة: {row.data.return_review.reason}</small>}
    {financeCanApprove&&<button type="button" className="primary" disabled={saving} style={{fontSize:10,padding:'4px 6px'}} onClick={onFinanceApprove}>اعتماد المالية</button>}
    {financeCanDisburse&&<button type="button" className="primary" disabled={saving} style={{fontSize:10,padding:'4px 6px'}} onClick={onDisburse}>توثيق الصرف</button>}
    {onReview&&thisStageActive&&stage.id==='project_manager'&&directManagerReturnReview(row)&&<button type="button" className="primary" disabled={saving} style={{fontSize:10,padding:'4px 6px'}} onClick={onReview}>مراجعة الطلب</button>}
    {approvable&&thisStageActive&&<div style={{display:'flex',flexWrap:'wrap',justifyContent:'center',gap:3,marginTop:3}}>
     <button type="button" className="primary" disabled={saving} style={{fontSize:10,padding:'4px 6px'}} onClick={onApprove}>{directManagerReturnReview(row)?'إعادة إرسال':row.status==='draft'?'إرسال':stage.id==='projects_director'?'اعتماد إدارة المشاريع':'اعتماد'}</button>
     {row.status!=='draft'&&<><button type="button" disabled={saving} style={{fontSize:10,padding:'4px 6px'}} onClick={onReturn}>إعادة</button>{row.module!=='leave'&&<button type="button" className="danger-action" disabled={saving} style={{fontSize:10,padding:'4px 6px'}} onClick={onReject}>رفض</button>}</>}
    </div>}
   </div>;
  })}
 </div>;
}

// Reuse the original visual approval chain without duplicating approval actions or changing the workflow.
function LeaveApprovalSequence({row,managerName}){
 if(!row)return <small className="leave-approval-no-record">—</small>;
 if(row.status==='historical_consumed')return <span className="badge approved">قيد تاريخي مؤكد — لا يحتاج اعتمادًا جديدًا</span>;
 return <div className="leave-approval-sequence"><ApprovalCompactStrip row={row} managerName={managerName} showDates={true} approvable={false} canFinance={false} onApprove={undefined} onReturn={undefined} onReject={undefined} onReview={undefined} onFinanceApprove={undefined} onDisburse={undefined}/></div>;
}

function download(name,content,type='text/csv;charset=utf-8'){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const csvEscape=v=>'"'+String(v??'').replaceAll('"','""')+'"';
function csvParse(s){s=s.replace(/^\ufeff/,'');let rows=[],row=[],v='',quoted=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){v+='"';i++}else quoted=!quoted}else if(c===','&&!quoted){row.push(v);v=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&s[i+1]==='\n')i++;row.push(v);if(row.some(Boolean))rows.push(row);row=[];v=''}else v+=c}if(quoted)throw Error('علامات اقتباس غير مكتملة');row.push(v);if(row.some(Boolean))rows.push(row);return rows}
function projectEmployeeIndex(rows,members){
 const names=new Map(members.map(m=>[String(m.email||'').trim().toLowerCase(),managerAccountDisplayName(m,rows)||'اسم المدير يحتاج مراجعة']));
 const grouped=new Map();
 for(const row of rows){
  const d=row.data;
  if(!d?.project_id||!isEmployeeAllocationEligible(row,rows))continue;
  const assignment=employeeManagerAssignment(row,rows);
  for(const project of employeeLinkedProjects(row,rows)){
  const list=grouped.get(project.id)||[];
  list.push({id:row.id,name:d.name||'موظف بلا اسم',code:d.code||row.code,
   company:assignment.company,owner:assignment.email,reviewer:employeeRegisterValue(row,'manager',rows,members)||names.get(assignment.email)||assignment.directName||''});
  grouped.set(project.id,list);
  }
 }
 for(const list of grouped.values())list.sort((a,b)=>a.name.localeCompare(b.name,'ar'));
 return grouped;
}
function ProjectScopeLabel({project,employeeIndex,manager,companies,showStaff=true,showName=true}){
 const employees=(employeeIndex.get(project.id)||[]).filter(e=>!manager||(e.owner===manager&&scopeIncludes(companies,e.company,canonicalCompany))),d=project.data;
 return <span className="scope-project-details">{showName&&<strong>{d.name||'مشروع بدون اسم'}</strong>}
 <small>{project.company} · {d.code||d.project_number||project.code||project.id}</small>
 <small>مدير المشروع (المدير المباشر): {d.manager_name||d.manager_email||'غير محدد'}</small>
 {showStaff&&(employees.length?<span>الموظفون: {employees.map((e,i)=><span key={e.id}>{i?'، ':''}{e.name}{e.code?' ('+e.code+')':''}{e.reviewer&&e.reviewer!==d.manager_name&&e.reviewer!==d.manager_email?' — المسؤول: '+e.reviewer:''}</span>)}</span>:<small>لا يوجد موظف مرتبط بالمشروع</small>)}
 </span>;
}
function PermissionManagerTransfer({employee,rows,managerOptions,disabled,onTransfer,preferredEmail,wholeProjectPending=false}){
 const [editing,setEditing]=useState(false),[choice,setChoice]=useState('');
 const current=employeeManagerAssignment(employee,rows);
 const options=(managerOptions?.[canonicalCompany(employee.data?.working_company||employee.company)]||[]).filter(m=>m.hasLogin&&m.email&&String(m.email).trim().toLowerCase()!==current.email);
 if(!onTransfer)return null;
 return <div className="permission-manager-transfer">
  {!editing?<button type="button" disabled={disabled||!options.length} title={!options.length?'لا يوجد مدير آخر بحساب نشط ومخول لشركة عمل الموظف':disabled?'انتظر اكتمال الحفظ':wholeProjectPending?'تغيير هذا الموظف يلغي نقل إدارة المشروع المعلّق فقط':undefined} onClick={()=>{setChoice(options.find(m=>String(m.email).trim().toLowerCase()===String(preferredEmail||'').trim().toLowerCase())?.key||'');setEditing(true)}} aria-label={'تغيير المدير المباشر للموظف '+(employee.data?.name||employee.id)}>تغيير المدير المباشر</button>:
  <><label>المدير الجديد<select value={choice} disabled={disabled} onChange={e=>setChoice(e.target.value)} aria-label={'اختيار المدير الجديد للموظف '+(employee.data?.name||employee.id)}><option value="">اختر مديرًا آخر</option>{options.map(m=><option key={m.key} value={m.key}>{m.name}</option>)}</select></label>
   <div className="permission-transfer-actions"><button type="button" className="primary" disabled={disabled||!options.some(m=>m.key===choice)} onClick={async()=>{const target=options.find(m=>m.key===choice);if(!target)return;if(!window.confirm('نقل الموظف «'+(employee.data?.name||employee.code)+'» من '+(employeeRegisterValue(employee,'manager',rows)||'بدون مدير')+' إلى «'+target.name+'»؟ سيُحدّث سجل الموظف والصلاحيات وطلبات الاعتماد المعلقة دون تغيير إدارة المشروع.'+(wholeProjectPending?' سيتم إلغاء خيار نقل إدارة المشروع المعلّق لهذا المشروع.':'')))return;if(await onTransfer(employee,choice))setEditing(false)}}>حفظ التغيير</button><button type="button" disabled={disabled} onClick={()=>setEditing(false)}>إلغاء</button></div></>}
 </div>;
}
function ProjectStaffAssignment({project,rows,member,disabled,onAssign,managerOptions,onTransfer}){
 const email=String(member.original_email||member.email||'').trim().toLowerCase();
 const scope=member.companyMode==='all'?'*':member.selectedCompanies||[];
 const staff=managerProjectStaff(rows,project).filter(e=>scopeIncludes(scope,canonicalCompany(e.data?.working_company||e.company),canonicalCompany));
 return <div style={{display:'grid',gap:4,padding:'6px 16px',borderInlineStart:'2px solid #d4c29a'}}><small>تخصيص الموظفين لهذا المدير (دون تغيير إدارة المشروع)</small>{staff.map(e=>{const a=employeeManagerAssignment(e,rows);const assigned=a.email===email;const locked=employeeAssignmentLocked(a,email);const owner=employeeRegisterValue(e,'manager',rows)||'غير محدد';return <div key={e.id} className="permission-staff-row"><label style={{display:'flex',gap:8,alignItems:'center'}}><input type="checkbox" aria-label={'تخصيص '+(e.data?.name||e.id)} disabled={disabled||locked} checked={assigned} onChange={event=>{if(locked)return;const checked=event.target.checked;if(window.confirm((checked?'تخصيص ':'إلغاء تخصيص ')+(e.data?.name||e.code)+' لهذا المدير؟ لن يتغير مدير المشروع.'))onAssign([{id:e.id,revision:e.revision,assigned:checked}])}}/><span><strong>{e.data?.name||e.code}</strong> · {e.data?.code||e.code||'—'}<small style={{display:'block',color:locked?'#875b26':undefined}}>المدير الفعلي: {owner} · {locked?'مقفل':assigned?'مخصص لهذا المدير':'متاح للتخصيص'}</small></span></label><PermissionManagerTransfer key={e.id+':'+e.revision} employee={e} rows={rows} managerOptions={managerOptions} disabled={disabled} onTransfer={onTransfer}/></div>})}{!staff.length&&<small>لا يوجد موظفون ضمن شركة العمل</small>}</div>;
}
function groupedProjectOptions(projects){return groupApprovedProjects(projects);}
function ProjectSelectOptions({projects}){return groupedProjectOptions(projects).map(group=>group.projects.length===1?<option key={group.key} value={group.projects[0].id}>{group.name} · {projectChoiceDetail(group.projects[0])}</option>:<optgroup key={group.key} label={group.name}>{group.projects.map(p=><option key={p.id} value={p.id}>{projectChoiceDetail(p)}</option>)}</optgroup>);}
function ManagerProjectPicker({projects,employeeIndex,companies,managerEmail,mode,selected,onModeChange,onSelectedChange,disabled=false,member,onStaffAssign,managerOptions,onTransfer}){
 const [query,setQuery]=useState('');
 const normalize=v=>String(v??'').normalize('NFKC').toLowerCase().trim();
 const manager=normalize(managerEmail);
 const eligible=projects.filter(p=>{
  if(p.module!=='projects'||p.data?._deleted||p.data?._archived||!manager||normalize(p.data?.manager_email)!==manager)return false;
  return [p.company,...(Array.isArray(p.data?._shared_companies)?p.data._shared_companies:[])].some(c=>scopeIncludes(companies,c,canonicalCompany));
 });
 const linkedOnly=projects.filter(p=>p.module==='projects'&&!p.data?._deleted&&!p.data?._archived&&!eligible.some(owned=>owned.id===p.id)&&(employeeIndex.get(p.id)||[]).some(e=>e.owner===manager&&scopeIncludes(companies,e.company,canonicalCompany)));
 const matched=eligible.filter(p=>normalize([p.data.name,p.data.code,p.data.project_number,p.code,p.company].join(' ')).includes(normalize(query)));
 const toggle=(id,checked)=>onSelectedChange(checked?[...new Set([...selected,id])]:selected.filter(x=>x!==id));
 return <fieldset className="member-project-access" disabled={disabled} dir="rtl">
 <legend>المشاريع المخوّل مدير المشروع بإدارة طلبات موظفيها</legend>
 <label>نطاق المشاريع<select value={mode} onChange={e=>onModeChange(e.target.value)}>
 <option value="selected">مشاريع محددة</option><option value="all">جميع المشاريع التي عُيّن مديرًا لها</option>
 </select></label>
 <label>البحث باسم المشروع أو رقمه<input type="search" aria-label="بحث مشاريع المدير" value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث بالاسم أو رقم المشروع"/></label>
 <div className="member-scope-actions"><span>المحددة {mode==='all'?eligible.length:eligible.filter(p=>selected.includes(p.id)).length} من {eligible.length} · نتائج البحث {matched.length}</span>
 <button type="button" disabled={mode==='all'||!matched.length} onClick={()=>onSelectedChange([...new Set([...selected,...matched.map(p=>p.id)])])}>تحديد النتائج</button>
 <button type="button" disabled={mode==='all'||!matched.length} onClick={()=>onSelectedChange(selected.filter(id=>!matched.some(p=>p.id===id)))}>إلغاء تحديد النتائج</button></div>
 <div className="member-project-list" role="group" aria-label="قائمة مشاريع مدير المشروع">
 {groupedProjectOptions(matched).map(group=><section className="manager-project-group" key={group.key}><h4>{group.name} · {group.scope} · {group.code||'—'}</h4>{group.projects.map(p=><div key={p.id}><label className="member-project-option"><input type="checkbox" disabled={mode==='all'} checked={mode==='all'||selected.includes(p.id)} onChange={e=>toggle(p.id,e.target.checked)}/><ProjectScopeLabel project={p} employeeIndex={employeeIndex} companies={companies} showName={false} showStaff={!member||!onStaffAssign}/></label>{member&&onStaffAssign&&<ProjectStaffAssignment project={p} rows={projects} member={member} disabled={disabled} onAssign={onStaffAssign} managerOptions={managerOptions} onTransfer={onTransfer}/>}</div>)}</section>)}
 {!matched.length&&<p>لا توجد مشاريع مطابقة. راجع الشركة المختارة أو البحث.</p>}
 </div>
 {linkedOnly.length>0&&<div className="member-project-list"><h4>المشاريع المرتبطة بموظفي هذا المدير</h4><small>ارتباط الموظف فقط؛ لا يمنح صلاحية إدارة المشروع أو موظفي مدير آخر.</small>{groupedProjectOptions(linkedOnly).map(group=><section key={group.key} className="manager-project-group"><h4>{group.name} · {group.scope} · {group.code||'—'}</h4>{group.projects.map(p=><ProjectScopeLabel key={p.id} project={p} employeeIndex={employeeIndex} manager={manager} companies={companies} showName={false}/>)}</section>)}</div>}
 <small>لتعيين مدير لمشروع جديد استخدم زر تخصيص المشاريع والموظفين في دليل المستخدمين.</small>
 </fieldset>;
}
function ManagerEmployeePicker({records,member,members=[],disabled=false,onAssign,onLinkDirect,supervisionOnly=false,managerOptions,onTransfer}){
 const [query,setQuery]=useState(''),[projectFilter,setProjectFilter]=useState(''),[departmentFilter,setDepartmentFilter]=useState('');
 const [view,setView]=useState('all'),[edits,setEdits]=useState({});
 const email=String(member.original_email||'').trim().toLowerCase();
 const companies=member.companyMode==='all'?'*':member.selectedCompanies||[];
 const projects=member.projectMode==='all'?'*':member.selectedProjects||[];
 const account={email,companies,projects};
 const scopeChanged=(raw,next)=>{
  if(raw==='*'||next==='*')return raw!==next;
  try{const saved=JSON.parse(raw||'[]');return !Array.isArray(saved)||saved.length!==next.length||next.some(id=>!saved.includes(id))}catch{return true}
 };
 const pendingScope=scopeChanged(member.companies,companies)||scopeChanged(member.projects,projects)||member.original_role!==member.role;
 const identities=new Map(members.map(m=>[String(m.email||'').trim().toLowerCase(),managerAccountDisplayName(m,records)||'اسم المدير يحتاج مراجعة']));
 const sourceLabel={delegated:'تخصيص الموظف',direct:'مدير المشروع (المدير المباشر)',project:'مدير المشروع الأساسي',unresolved:'يلزم ربط المدير بحساب',unassigned:'لم يُحدد مدير'};
 const roster=useMemo(()=>records.filter(r=>isEmployeeAllocationEligible(r,records)).map(row=>({row,assignment:employeeManagerAssignment(row,records)})),[records]);
 const candidates=roster.filter(({row,assignment:a})=>{
  if(!scopeIncludes(companies,a.company,canonicalCompany))return false;
  if(supervisionOnly)return managerRegisterIncludes(account,row,a)||a.validProject&&scopeIncludes(projects,row.data.project_id);
  if(view==='all')return a.validProject||a.email===email;
  if(view==='team')return managerRegisterIncludes(account,row,a);
  if(view==='available')return canDelegateEmployee(account,row,a)&&a.source!=='delegated';
  return a.source==='unresolved'||a.source==='unassigned'||!a.validProject;
 });
 const projectKey=r=>{const p=records.find(x=>x.module==='projects'&&x.id===r.data.project_id);return p?normalizeSearch(p.data?.name||p.id).replace(/[\s–—-]+/g,' ').trim(): '__none__';};
 const projectLabel=a=>a.project?a.project.data?.name||'مشروع بلا اسم':'مشروع غير محدد أو غير متاح';
 const choices=new Map(candidates.map(({row,assignment})=>[projectKey(row),projectLabel(assignment)]));
 const department=r=>r.data.department||'غير محدد';
 const departments=[...new Set(candidates.map(({row})=>department(row)))].sort((a,b)=>a.localeCompare(b,'ar'));
 const matching=candidates.filter(({row,assignment:a})=>(!projectFilter||projectKey(row)===projectFilter)&&(!departmentFilter||department(row)===departmentFilter)&&
  payrollSearchNormalize([row.data.name,row.data.employee_name,row.data.code,row.code,projectLabel(a),a.directName,identities.get(a.email),a.company].join(' ')).includes(payrollSearchNormalize(query)));
 const grouped=new Map();
 for(const item of matching){
  const key=projectKey(item.row);
  if(!grouped.has(key))grouped.set(key,[]);
  grouped.get(key).push(item);
 }
 const draft=Object.values(edits);
 const toggle=(row,original,assigned)=>setEdits(old=>{
  const next={...old};
  if(original===assigned)delete next[row.id];
  else next[row.id]={id:row.id,revision:row.revision,assigned};
  return next;
 });
 async function save(){
  if(!draft.length)return;
  if(await onAssign(draft))setEdits({});
 }
 return <fieldset className="member-project-access manager-employee-scope" dir="rtl" disabled={disabled}>
  <legend>{supervisionOnly?'موظفو المشاريع ضمن نطاق الإشراف':'تخصيص موظفي المدير'}</legend>
  <p>{supervisionOnly?'معاينة موظفي المشاريع المختارة حسب شركة العمل.':'يعرض سجل المدير الموظف بحسب التكليف بالاسم، ثم المدير المباشر، ثم مدير المشروع الأساسي عند خلو بيانات المدير. مشاريع توزيع الراتب لا تضيف الموظف إلى سجل آخر.'}</p>
  <div className="scope-filter-grid">
   {!supervisionOnly&&<label>عرض الموظفين<select value={view} onChange={e=>{setView(e.target.value);setProjectFilter('');setDepartmentFilter('')}}>
    <option value="all">جميع موظفي المشاريع حسب شركة العمل</option><option value="team">موظفو سجل هذا المدير</option><option value="available">المتاحون للتكليف بالاسم</option><option value="missing">بيانات تحتاج استكمالًا</option>
   </select></label>}
   <label>المشروع<select aria-label="فلترة تخصيص الموظفين حسب المشروع" value={projectFilter} onChange={e=>setProjectFilter(e.target.value)}><option value="">جميع المشاريع</option>
    {[...choices].sort((a,b)=>a[1].localeCompare(b[1],'ar')).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label>القسم<select aria-label="فلترة تخصيص الموظفين حسب القسم" value={departmentFilter} onChange={e=>setDepartmentFilter(e.target.value)}><option value="">جميع الأقسام</option>{departments.map(d=><option key={d}>{d}</option>)}</select></label>
   <label>بحث<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="اسم الموظف أو رقمه أو المشروع"/></label>
  </div>
  <p aria-live="polite">{matching.length} موظف · {grouped.size} مجموعة مشاريع</p>
  <div className="member-project-list" aria-label="موظفو المدير حسب المشروع">
   {[...grouped].sort((a,b)=>choices.get(a[0]).localeCompare(choices.get(b[0]),'ar')).map(([id,items])=><section key={id} className="manager-project-group">
    <h4>{choices.get(id)} <small>({items.length})</small></h4>
    <small>المدير الفعلي موضح بجوار كل موظف</small>
    {items.sort((a,b)=>String(a.row.data.name||'').localeCompare(String(b.row.data.name||''),'ar')).map(({row,assignment:a})=>{
     const delegated=a.email===email;
     const locked=employeeAssignmentLocked(a,email);
     const editable=!pendingScope&&!!onAssign&&a.validProject&&!locked;
     return <div className="manager-employee-item" key={row.id}>
      <strong>{row.data.name||row.data.employee_name||'موظف بلا اسم'} · {row.data.code||row.code||'بلا رقم'}</strong>
      <small>{companyDisplayName(a.company)} · {department(row)} · مدير المشروع (المدير المباشر): {employeeRegisterValue(row,'manager',records,members)||'غير محدد'}</small>
      <small>مصدر التبعية: {sourceLabel[a.source]}{a.email?' · '+(identities.get(a.email)||a.email):''}{!a.validProject?' · راجع المشروع الأساسي':''}</small>
      {!supervisionOnly&&view==='missing'&&!pendingScope&&!draft.length&&!a.email&&onLinkDirect&&<button type="button" onClick={()=>onLinkDirect(row)}>تعيين {managerAccountDisplayName(member,records)||'المدير المحدد'} مديرًا مباشرًا</button>}
      <PermissionManagerTransfer key={row.id+':'+row.revision} employee={row} rows={records} managerOptions={managerOptions} disabled={disabled||draft.length>0||pendingScope} onTransfer={onTransfer}/>
      {!!onAssign&&<label><input type="checkbox" disabled={!editable} checked={locked?false:(edits[row.id]?.assigned??delegated)} onChange={e=>{if(editable)toggle(row,delegated,e.target.checked)}}/>{locked?'مقفل — مخصص لمدير آخر':delegated?'مخصص لهذا المدير':'تخصيص لهذا المدير'}</label>}
     </div>;
    })}
   </section>)}
   {!matching.length&&<p>لا يوجد موظفون مطابقون لهذا العرض ضمن النطاق المحدد.</p>}
  </div>
  {!!onAssign&&<>{pendingScope&&<small>احفظ تعديلات صلاحيات الحساب لتطبيق نطاق الشركات والمشاريع، ثم افتح التخصيص مجددًا.</small>}
   <button type="button" className="primary" disabled={pendingScope||!draft.length} onClick={save}>حفظ تكليف الموظفين ({draft.length})</button>
  </>}
 </fieldset>;
}
function EmployeeDirectManagerCell({employee,rows,managers,disabled,onSave}){
 const [editing,setEditing]=useState(false);
 const [selected,setSelected]=useState('__project__');
 const assignment=useMemo(()=>employeeManagerAssignment(employee,rows),[employee,rows]);
 const currentKey=managers.find(m=>assignment.email&&m.email===assignment.email)?.key||managers.find(m=>managerOptionMatchesName(m,assignment.directName))?.key;
 const currentChoice=employee.data?._manager_assignment_excluded&&!assignment.email?'__unassigned__':(!employee.data?._direct_manager_manual&&assignment.source!=='delegated')?'__project__':currentKey||(employee.data?._direct_manager_manual?'__unavailable__':'__project__');
 const display=useMemo(()=>employeeRegisterValue(employee,'manager',rows)||'غير محدد',[employee,rows]);
 return <div className={"employee-direct-manager"+(editing?' employee-direct-manager-editing':'')} style={{display:'flex',flexDirection:'row',alignItems:'center',flexWrap:'nowrap',gap:7,minWidth:'max-content',whiteSpace:'nowrap'}}>
  {!editing?<><strong>{display}</strong>{employee.data?._direct_manager_manual&&<small>تعيين مستقل</small>}{!disabled&&<button type="button" aria-label={'تغيير المدير المباشر للموظف '+(employee.data?.name||'')} onClick={()=>{setSelected(currentChoice);setEditing(true)}}>تغيير المدير</button>}</>:
  <><select aria-label={'اختيار المدير المباشر للموظف '+(employee.data?.name||'')} value={selected} onChange={e=>setSelected(e.target.value)} disabled={disabled}>
   <option value="__project__">تلقائيًا حسب مدير المشروع</option><option value="__unassigned__">بدون تخصيص مدير</option>
   {managers.map(m=><option value={m.key} key={m.key}>{m.name}{m.hasLogin?' ✓':''}</option>)}
   {!['__project__','__unassigned__'].includes(selected)&&!managers.some(m=>m.key===selected)&&<option value={selected} disabled>المدير السابق غير متاح</option>}
  </select>
  <div className="row-actions"><button type="button" className="primary" disabled={disabled||!['__project__','__unassigned__'].includes(selected)&&!managers.some(m=>m.key===selected)} onClick={async()=>{const ok=await onSave(employee,selected);if(ok)setEditing(false)}}>حفظ</button><button type="button" disabled={disabled} onClick={()=>setEditing(false)}>إلغاء</button></div>
  <small>تظهر الأسماء المعتمدة حتى دون حساب دخول؛ علامة ✓ تعني وجود حساب مدير نشط. صلاحية اعتماد الطلبات مستقلة عن هذا الاختيار.</small></>}
 </div>;
}
// Account links identify managers; the linked employee supplies their full name.
const isAhmedDirectorAccount=m=>m?.is_active!==false&&m?.role==='projects_director'&&m?.email==='hr-6bb5416a-aa25-43e8-8249-ce9cd5ade042@accounts.maskan.invalid';
const isRegisteredDirectorAccount=m=>isAhmedDirectorAccount(m)||m?.is_active!==false&&m?.role==='projects_director'&&Boolean(m.employee_id);
const isAllocationManagerAccount=(m,name=magdiProjectManagerName)=>isAuthorizedProjectManagerAccount(m,name)&&(m.role!=='hr'||Boolean(m.employee_id));
function resolveExistingManagerAccount(members,profileId,name,email,company=''){
 const key=v=>String(v||'').trim().toLowerCase();
 const eligible=members.filter(m=>isAllocationManagerAccount(m,name));
 const exact=eligible.filter(m=>key(m.email)===key(email)&&key(email));
 const sameProfile=m=>profileId&&!profileId.startsWith('registered:')&&[m.employee_name,m.username,m.display_name].some(n=>preferredManagerForName(n)?.id===profileId);
 const byName=eligible.filter(m=>sameProfile(m)||(name&&[m.employee_name,m.username,m.display_name].some(n=>normalizeManagerName(n)===normalizeManagerName(name))));
 const special=profileId==='mohamed_ahmed'?eligible.filter(isAhmedDirectorAccount):profileId==='magdi'?eligible.filter(m=>isMagdiGeneralManagerAccount(m,name)):[];
 const matches=special.length?special:exact.length?exact:byName;
 if(matches.length===1)return {account:matches[0],ambiguous:false};
 if(matches.length>1&&company){const scoped=matches.filter(m=>scopeIncludes(m.companies,company,canonicalCompany));if(scoped.length===1)return {account:scoped[0],ambiguous:false};}
 return {account:null,ambiguous:matches.length>1};
}
function directManagerChoices(rows,members,company){
 const directory=rows.filter(r=>r.module==='project_managers'&&r.company===company&&!r.data?._deleted&&!r.data?._archived);
 const staff=rows.filter(r=>r.module==='employees'&&r.company===company&&!r.data?._archived);
 const roster=preferredProjectManagers.map(profile=>{
  const adminMagdi=profile.id==='magdi'&&members.find(m=>isMagdiGeneralManagerAccount(m,profile.name)&&(!m.companies||m.companies==='*'||(()=>{try{return JSON.parse(m.companies||'[]').includes(company)}catch{return false}})()));
  if(adminMagdi)return {id:profile.id,name:managerAccountDisplayName(adminMagdi,rows,magdiProjectManagerName),email:magdiGeneralManagerEmail,eligible:true,ambiguous:false};
  const records=directory.filter(r=>preferredManagerForName(r.data?.name)?.id===profile.id);
  const managed=staff.filter(r=>preferredManagerForName(r.data?.manager)?.id===profile.id||records.some(d=>d.id===r.data?.direct_manager_id));
  const emails=[...new Set([...records.map(r=>r.data?.email),...managed.map(r=>r.data?.manager_email),...members.filter(m=>preferredManagerForName(managerAccountDisplayName(m,rows))?.id===profile.id).map(m=>m.email)].map(v=>String(v||'').trim().toLowerCase()).filter(Boolean))];
  const eligibleEmails=emails.filter(email=>{
   const member=members.find(m=>String(m.email||'').trim().toLowerCase()===email);
   if(!isAllocationManagerAccount(member))return false;
   if(member.companies==='*')return true;
   try{return JSON.parse(member.companies||'[]').includes(company)}catch{return false}
  }).filter(email=>records.some(r=>String(r.data?.email||'').trim().toLowerCase()===email));
  const eligible=eligibleEmails.length===1;
  const member=members.find(m=>String(m.email||'').trim().toLowerCase()===eligibleEmails[0]);
  return {id:profile.id,name:managerAccountDisplayName(member,rows,records.find(r=>String(r.data?.email||'').trim().toLowerCase()===eligibleEmails[0])?.data?.name||profile.name),email:eligibleEmails[0]||emails[0]||'',eligible,ambiguous:eligibleEmails.length>1};
 });
 const known=new Set(roster.filter(m=>m.eligible).map(m=>m.email));
 for(const d of directory){const email=String(d.data?.email||'').trim().toLowerCase();const member=members.find(m=>String(m.email||'').trim().toLowerCase()===email);if(!email||known.has(email)||d.data?._deleted||d.data?._archived||!isAllocationManagerAccount(member))continue;let authorized=member.companies==='*';try{authorized=authorized||JSON.parse(member.companies||'[]').includes(company)}catch{}if(authorized){roster.push({id:d.id,name:managerAccountDisplayName(member,rows,d.data.name),email,eligible:true,ambiguous:false});known.add(email);}}
 return roster;
}
function costProjectForReviewer(project,employee,primary){
 const email=value=>String(value||'').trim().toLowerCase();
 const manager=email(employee?.delegated_manager_email)||email(primary?.data?.manager_email);
 return manager?email(project.data?.manager_email)===manager:project.id===employee?.project_id;
}
function salaryCompanyAllocation(source,work,net,bank){const total=Math.max(0,Math.round(Number(net||0)*100));const transfer=Math.min(total,Math.max(0,Math.round(Number(bank||0)*100)));return {bankCompany:canonicalCompany(source),workCompany:canonicalCompany(work||source),bank:transfer/100,remaining:(total-transfer)/100};}

function MonthlyInputsPanel({post,notify,cyclePost,company,payrollMonth,setPayrollMonth,syncVersion,onSaved,embedded=false}){
 const [result,setResult]=useState(null),[busy,setBusy]=useState(false),[draft,setDraft]=useState({}),[opened,setOpened]=useState(null);
 const requestNumber=useRef(0);
 async function load(){
  const request=++requestNumber.current;
  setBusy(true);
  try{
   const fresh=await post({action:'monthly_inputs_list',month:payrollMonth});
   if(request!==requestNumber.current)return;
   const editable=new Set(fresh.rows.filter(row=>row.editable).map(row=>row.id));
   setDraft(old=>Object.fromEntries(Object.entries(old).filter(([id])=>editable.has(id))));
   setResult(fresh);
  }
  catch(e){if(request===requestNumber.current)notify(e.message||'تعذر تحميل الاستحقاقات')}
  finally{if(request===requestNumber.current)setBusy(false)}
 }
 useEffect(()=>{setOpened(null);setResult(null);setDraft({});return ()=>{requestNumber.current++}},[payrollMonth]);
 useEffect(()=>{load()},[payrollMonth,syncVersion]);
 async function submit(batch){if(!window.confirm('إرسال المسير إلى إدارة المشاريع؟'))return;setBusy(true);try{await cyclePost({action:'submit',batch_id:batch.id,batch_revision:batch.revision,confirm_submit:true});await onSaved();await load();notify('تم إرسال المسير')}catch(e){notify(e.message||'تعذر الإرسال')}finally{setBusy(false)}}
 async function save(row){
  const {_revision,...data}=draft[row.id]||{};
  setBusy(true);
  try{
   await post({action:'monthly_inputs_save',month:row.month,id:row.id,revision:_revision,data});
   setDraft(old=>{const next={...old};delete next[row.id];return next});
   await onSaved();await load();notify('تم حفظ المدخلات للمراجعة المالية');
  }catch(e){await load();notify(e.message||'تعذر الحفظ')}finally{setBusy(false)}
 }
 return <section className="panel" dir="rtl" style={{padding:20,marginBottom:18}}><div className="panel-head"><div><h2>{embedded?'مدخلات الاستحقاقات الشهرية':'مركز مراجعة واعتماد مسيرات الرواتب'}</h2><small>عرض حسب الصلاحيات والتخصيص الحالي</small>{!embedded&&<label style={{display:'flex',alignItems:'center',gap:8,marginTop:8}}>شهر المسير <input type="month" value={payrollMonth} disabled={busy||Object.keys(draft).length>0} onChange={e=>setPayrollMonth(e.target.value)}/></label>}</div><button type="button" disabled={busy} onClick={load}>تحميل الاستحقاقات</button></div>{result&&<div style={{overflowX:'auto'}}><div className="payroll-stage-actions">{(result.batches||[]).filter(b=>!company||b.company===company).map(b=><div key={b.id} className="payroll-stage-row"><div className="payroll-batch-summary"><div><strong>{b.company}</strong><span className="payroll-month-mini">{b.month}</span><span className="payroll-status-chip">{({draft:"قيد التجهيز",manager_review:"تحت المراجعة",projects_review:"تحت اعتماد إدارة المشاريع",finance_review:"بانتظار الصرف",paid:"تم الاعتماد والصرف"})[b.status]||b.status}</span></div><small>إعداد الرواتب: {b.reviewed} من {b.total}</small></div><div className="row-actions"><button type="button" disabled={busy||Object.keys(draft).length>0} onClick={()=>setOpened(opened===b.id?null:b.id)}>{opened===b.id?"إغلاق المسير":"فتح إدارة المسير"}</button><button type="button" disabled={busy||!b.can_submit||Object.keys(draft).length>0} onClick={()=>submit(b)}>إرسال إلى إدارة المشاريع</button></div></div>)}</div>{opened&&<div className="table-wrap"><table><thead><tr><th>الموظف</th><th>الشركة</th><th>الشهر</th>{result.fields.map(f=><th key={f.key}>{f.label}</th>)}<th>إعداد الراتب</th><th>حفظ</th></tr></thead><tbody>{result.rows.filter(row=>row.batch_id===opened&&(!company||row.company===company)).map(row=><tr key={row.id}><td>{row.name}</td><td>{row.company}</td><td>{row.month}</td>{result.fields.map(f=><td key={f.key}><input type="number" disabled={!row.editable||busy} min="0" max={f.max} step="0.01" style={{width:100}} value={draft[row.id]?.[f.key]??row.data[f.key]} onChange={e=>setDraft(p=>({...p,[row.id]:{...p[row.id],_revision:p[row.id]?._revision??row.revision,[f.key]:e.target.value}}))}/></td>)}<td>{row.reviewed?'تمت المراجعة':'بانتظار المراجعة'}</td><td><button type="button" disabled={!row.editable||busy||!draft[row.id]||draft[row.id]._revision!==row.revision} onClick={()=>save(row)}>حفظ للمراجعة</button>{draft[row.id]&&draft[row.id]._revision!==row.revision&&<button type="button" onClick={()=>setDraft(old=>{const next={...old};delete next[row.id];return next})}>تغير السجل · عرض آخر تعديل</button>}</td></tr>)}</tbody></table></div>}{!result.rows.length&&<p>لا توجد مسيرات مفتوحة ضمن نطاقك.</p>}</div>}</section>
}


// Keep the shared payroll workspace first. Fetch the additional monthly editor only on demand.
function MonthlyInputsDisclosure(props){
 const [loaded,setLoaded]=useState(Boolean(props.initialOpen));
 return <details open={props.initialOpen||undefined} className="panel" style={{margin:'12px 0',padding:12}} onToggle={e=>{if(e.currentTarget.open)setLoaded(true)}}><summary style={{cursor:'pointer',fontWeight:700}}>مدخلات الاستحقاقات الشهرية (الإضافي والغياب والبدلات والخصومات)</summary>{loaded&&<MonthlyInputsPanel {...props} embedded/>}</details>;
}
function PlatformNavigation({module,groups,buildVersion}){
 const [query,setQuery]=useState(''),[collapsed,setCollapsed]=useState({}),[mobileOpen,setMobileOpen]=useState(false);
 const q=query.trim().toLocaleLowerCase('ar');
 const visibleGroups=groups.map(g=>({...g,items:g.items.filter(i=>!q||g.label.toLocaleLowerCase('ar').includes(q)||i.label.toLocaleLowerCase('ar').includes(q)||(workspaceTerms[i.key]||'').toLowerCase().includes(q))})).filter(g=>g.items.length);
 return <aside className={'platform-sidebar '+(mobileOpen?'mobile-open':'')} aria-label="القائمة الرئيسية">
  <div className="platform-brand-row"><a className="brand" href="/"><div className="brand-mark"><img src="/maskan-logo.jpg" alt="شعار مسكن الكيان"/></div><div><b>المنصة الموحدة لإدارة شؤون الموظفين</b><small>MASKAN HR · {buildVersion} · CLOUD</small></div></a><button type="button" className="platform-mobile-toggle" aria-expanded={mobileOpen} aria-controls="platform-navigation" onClick={()=>setMobileOpen(v=>!v)}>{mobileOpen?'إغلاق القائمة':'القائمة'}<ChevronLeft size={15}/></button></div>
  <div id="platform-navigation" className="platform-navigation"><div className="platform-nav-search"><Search size={16}/><input aria-label="البحث في التبويبات المتاحة" placeholder="بحث بالعربية أو الإنجليزية" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label="مسح البحث" onClick={()=>setQuery('')}><X size={15}/></button>}</div>
  <nav aria-label="التبويبات المتاحة">{visibleGroups.map(g=>{const open=!!q||!collapsed[g.key]||g.items.some(i=>i.active);return <section className="platform-nav-group" data-nav-group={g.key} key={g.key}><button type="button" className={"platform-group-toggle "+(g.key==="client_finance"?"platform-finance-heading":"")} aria-expanded={open} onClick={()=>setCollapsed(p=>({...p,[g.key]:open}))}><span>{g.label}</span><small>{g.items.length}</small><ChevronLeft size={14} className={open?'expanded':''}/></button>{open&&<div className="platform-nav-items">{g.items.map(i=>{const Icon=i.icon;return <button type="button" key={i.key} data-nav-key={i.key} title={workspaceTerms[i.key]} className={'nav '+(i.active?'active':'')} aria-current={i.active?'page':undefined} onClick={()=>{i.onClick();setMobileOpen(false)}}><span className="platform-nav-icon" aria-hidden="true"><Icon size={18}/></span><span className="platform-nav-text">{i.label}</span>{i.count!==undefined&&<span className="platform-nav-count">{i.count}</span>}<ChevronLeft size={12} className="platform-nav-chevron" aria-hidden="true"/></button>})}</div>}</section>})}{!visibleGroups.length&&<p className="platform-nav-empty">لا توجد تبويبات مطابقة</p>}</nav>
  <form action="/api/auth/logout" method="post"><button className="nav platform-logout" type="submit"><LogOut size={18}/><span>تسجيل الخروج</span></button></form></div>
  <div className="sidebar-bottom"><Cloud size={18}/><span>قاعدة بيانات سحابية مشتركة<br/><small>مساحة عمل موحدة</small></span></div>
 </aside>
}

const normalizeSearch=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('ar').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ـ/g,'').replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/\s+/g,' ').trim();
// Keep keystrokes local to the input; publish one query after a short pause.
function RegisterSearchInput({value,onCommit,onKeyDown,...props}){
 const [draft,setDraft]=useState(value);
 const draftRef=useRef(value),published=useRef(value),timer=useRef(null),commitRef=useRef(onCommit);
 commitRef.current=onCommit;
 useEffect(()=>{
  if(value===published.current)return;
  clearTimeout(timer.current);published.current=value;draftRef.current=value;setDraft(value);
 },[value]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const publish=next=>{clearTimeout(timer.current);if(next!==published.current){published.current=next;commitRef.current(next)}};
 return <input {...props} value={draft} onChange={e=>{
  const next=e.target.value;draftRef.current=next;setDraft(next);clearTimeout(timer.current);
  if(!next)publish(next);else timer.current=setTimeout(()=>publish(next),120);
 }} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();publish(draftRef.current)}onKeyDown?.(e)}}/>;
}
function approvedResignationsFor(rows,company,employeeId){
 if(!employeeId)return [];
 return rows.filter(r=>r.module==='resignations'&&r.company===company&&r.status==='approved'&&r.data?.employee_id===employeeId&&!r.data._deleted)
  .sort((a,b)=>String(b.data.date||'').localeCompare(String(a.data.date||''))||String(b.created_at||'').localeCompare(String(a.created_at||''))||String(b.id).localeCompare(String(a.id)));
}
function DashboardFold({title,caption,children,defaultOpen=false,className='',id}) {
 const [open,setOpen]=useState(defaultOpen);
 return <details id={id} className={'panel dashboard-fold '+className} open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary className="dashboard-fold-summary"><span className="dashboard-fold-heading"><strong>{title}</strong>{caption&&<small>{caption}</small>}</span><span className="dashboard-fold-mark" aria-hidden="true"/></summary>
  <div className="dashboard-fold-body">{children}</div>
 </details>;
}
function SearchableEmployeePicker({items,value,onChange,required=false,emptyLabel='اختر الموظف…',showCompany=false}) {
 const [query,setQuery]=useState('');
 const q=normalizeSearch(query).trim();
 const label=r=>[r.data.name||r.data.employee_name||'',r.data.code||r.code||'',...(showCompany?[companyDisplayName(r.data.working_company||r.company)]:[])].filter(Boolean).join(' · ');
 const matches=items.filter(r=>!q||normalizeSearch(label(r)).includes(q));
 const selected=items.find(r=>r.id===value);
 return <div style={{display:'grid',gap:6}}>
 <input type="search" aria-label={showCompany?'بحث الموظف بالاسم أو الرقم الوظيفي أو الشركة':'بحث الموظف بالاسم أو الرقم الوظيفي'} placeholder={showCompany?'ابحث بالاسم أو الرقم أو الشركة':'ابحث بالاسم أو الرقم الوظيفي'} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(matches.length===1){onChange(matches[0].id);setQuery('')}}}} autoComplete="off"/>
 <select aria-label="اختيار الموظف" required={required} value={value||''} onChange={e=>{onChange(e.target.value);setQuery('')}}><option value="">{emptyLabel}</option>{selected&&!matches.some(r=>r.id===selected.id)&&<option value={selected.id}>{label(selected)}</option>}{matches.map(r=><option key={r.id} value={r.id}>{label(r)}</option>)}</select>
 {query.trim()&&<div style={{maxHeight:220,overflowY:'auto',display:'grid',gap:3}}>{matches.length?matches.map(r=><button key={r.id} type="button" style={{textAlign:'right'}} onClick={()=>{onChange(r.id);setQuery('')}} >{label(r)}</button>):<small>لا توجد نتائج مطابقة</small>}</div>}
 </div>;
}

function ManagerRegistration({rows,members,initialCompany,busy,onClose,onRegister,onOpenAccount}){
 const [employeeId,setEmployeeId]=useState(''),[initialKey,setInitialKey]=useState(''),[query,setQuery]=useState(''),[companyFilter,setCompanyFilter]=useState(initialCompany||''),[username,setUsername]=useState(''),[contact,setContact]=useState('');
 const key=v=>String(v||'').trim().toLowerCase();
 const staff=rows.filter(r=>r.module==='employees'&&!r.data?._archived&&!r.data?._deleted&&['active','نشط','على رأس العمل','علي راس العمل'].includes(String(r.data?.employment_status||r.data?.employee_status||'').trim())).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'));
 const dirs=rows.filter(r=>r.module==='project_managers'&&!r.data?._deleted&&!r.data?._archived);
 const initial=new Map();
 // One entry per verified account, with named legacy profiles as a starting list.
 for(const d of dirs){
  const email=key(d.data?.email),profile=preferredManagerForName(d.data?.name);
  const id=email?'account:'+email:'name:'+(profile?.id||normalizeManagerName(d.data?.name));
  if(d.data?.name&&!initial.has(id))initial.set(id,{id,name:profile?.name||d.data.name,email,employeeId:d.data.employee_id||''});
 }
 for(const m of members){
  const email=key(m.email),id='account:'+email;
  if(!email)continue;
  const existing=initial.get(id);
  const label=managerAccountDisplayName(m,rows,existing?.name)||'اسم المدير يحتاج مراجعة';
  initial.set(id,{id,name:label,email,employeeId:m.employee_id||existing?.employeeId||'',role:m.role,active:m.is_active!==false});
 }
 for(const p of preferredProjectManagers){
  if(![...initial.values()].some(m=>preferredManagerForName(m.name)?.id===p.id))initial.set('name:'+p.id,{id:'name:'+p.id,name:p.name,email:'',employeeId:''});
 }
 const choices=[...initial.values()].filter(entry=>entry.email||![...initial.values()].some(other=>other.email&&(entry.employeeId&&entry.employeeId===other.employeeId||normalizeManagerName(entry.name)===normalizeManagerName(other.name)||preferredManagerForName(entry.name)&&preferredManagerForName(entry.name)?.id===preferredManagerForName(other.name)?.id))).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
 const selectedInitial=initial.get(initialKey);
 const employee=staff.find(r=>r.id===employeeId);
 const workCompany=canonicalCompany(employee?.data?.working_company||employee?.company);
 const employeeEmails=new Set([employee?.data?.email,employee?.data?.project_manager_account,...dirs.filter(d=>d.data?.employee_id===employeeId&&employeeId).map(d=>d.data?.email)].map(key).filter(Boolean));
 const automatic=employee?members.filter(m=>m.employee_id===employee.id||employeeEmails.has(key(m.email))):[];
 const selectedAccount=selectedInitial?.email?members.find(m=>key(m.email)===selectedInitial.email):null;
 const candidate=automatic.length===1?automatic[0]:automatic.length===0?selectedAccount:null;
 const conflict=automatic.length>1||Boolean(employee&&candidate?.employee_id&&candidate.employee_id!==employee.id)||Boolean(employee&&automatic.length===1&&selectedAccount&&key(automatic[0].email)!==key(selectedAccount.email));
 const account=candidate||null;
 const supported=account&&['employee','project_manager','projects_director'].includes(account.role)&&account.is_active!==false;
 const roleLabel={employee:'موظف',project_manager:'مدير المشروع (المدير المباشر)',projects_director:'إدارة المشاريع',admin:'المدير العام',hr:'شؤون الموظفين',finance:'الإدارة المالية',administrative_assistant:'مساعد الإدارة',procurement:'المشتريات',administrative_manager:'المدير الإداري'};
 const filtered=staff.filter(r=>(!companyFilter||canonicalCompany(r.data?.working_company||r.company)===canonicalCompany(companyFilter)||r.id===employeeId)&&(!query||payrollSearchNormalize([r.data?.name,r.data?.code,r.code,r.data?.department,r.company,r.data?.working_company].join(' ')).includes(payrollSearchNormalize(query))||r.id===employeeId));
 const selectEmployee=id=>{setEmployeeId(id);const e=staff.find(r=>r.id===id);setUsername(String(e?.data?.name||'').trim());setContact(String(e?.data?.email||''));};
 const chooseInitial=id=>{setInitialKey(id);const entry=initial.get(id);const match=entry&&staff.find(r=>r.id===entry.employeeId||entry.email&&key(r.data?.project_manager_account)===entry.email);setCompanyFilter('');setQuery('');selectEmployee(match?.id||'');};
 async function submit(e){
  e.preventDefault();
  if(!employee||conflict||account&&!supported)return;
  if(account&&account.role==='employee'&&!window.confirm('تأكيد تحويل حساب الموظف الحالي إلى مدير مشروع لشركة '+companyDisplayName(workCompany)+' دون إنشاء حساب جديد؟'))return;
  if(account&&account.role!=='employee'&&!window.confirm('ربط الموظف بالحساب الحالي دون تغيير صلاحياته أو تخصيصاته؟'))return;
  const form=new FormData(e.currentTarget);
  await onRegister({employee,account,username,contact,password:String(form.get('manager_password')||''),confirmation:String(form.get('manager_confirmation')||'')});
 }
 return <div className="modal-backdrop" role="presentation"><section className="modal" dir="rtl" role="dialog" aria-modal="true" aria-label="إضافة مدير مشروع من سجل الموظفين" style={{width:'min(96vw,850px)',maxHeight:'90vh',overflowY:'auto',padding:20}}>
 <div className="modal-head"><div><h2>إضافة مدير مشروع</h2><small>تسجيل المدير وربطه بحساب، ثم تخصيص المشاريع والموظفين من المستخدمون والصلاحيات.</small></div><button type="button" disabled={busy} onClick={onClose} aria-label="إغلاق"><X/></button></div>
 <form onSubmit={submit} style={{display:'grid',gap:12}}>
 <label>القائمة المبدئية للأسماء الحالية<select value={initialKey} onChange={e=>chooseInitial(e.target.value)} disabled={busy}><option value="">اختر مديرًا حاليًا أو موظفًا جديدًا</option>{choices.map(m=><option key={m.id} value={m.id}>{m.name}{m.role?' — '+(roleLabel[m.role]||m.role):m.email?' — مدير مسجل':' — اسم مبدئي'}</option>)}</select></label>
 {selectedInitial&&!employee&&selectedAccount&&<div style={{padding:10,background:'#f8f3e7'}}><b>{selectedInitial.name}</b> · {roleLabel[selectedAccount.role]||selectedAccount.role}<button type="button" disabled={busy} onClick={()=>onOpenAccount(selectedAccount)}>فتح الحساب الحالي في الصلاحيات</button><small style={{display:'block'}}>يمكن اختيار الموظف من السجل لربطه بهذا الحساب إذا كان الدور ملائمًا.</small></div>}
 <fieldset disabled={busy} style={{display:'grid',gap:8}}><legend>اختيار الموظف المراد تسجيله مديرًا</legend>
 <div className="form-grid"><label>شركة العمل<select value={companyFilter} onChange={e=>setCompanyFilter(e.target.value)}><option value="">جميع الشركات</option>{[...new Set(staff.map(r=>canonicalCompany(r.data?.working_company||r.company)))].map(co=><option key={co} value={co}>{companyDisplayName(co)}</option>)}</select></label><label>البحث<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="الاسم، الرقم الوظيفي، القسم"/></label></div>
 <label>الموظف<select required value={employeeId} onChange={e=>selectEmployee(e.target.value)}><option value="">اختر من الموظفين النشطين ({filtered.length})</option>{filtered.map(r=><option key={r.id} value={r.id}>{r.data?.name} · {r.data?.code||r.code||'—'} · {companyDisplayName(r.data?.working_company||r.company)}</option>)}</select></label>
 </fieldset>
 {employee&&<div style={{background:'#f8f3e7',padding:10}}><b>{employee.data?.name}</b> · {companyDisplayName(workCompany)} · {employee.data?.job||'—'}</div>}
 {employee&&conflict&&<p role="alert">يوجد تعارض في ربط الحساب؛ راجع الحساب الحالي قبل التسجيل. لن يُنشأ حساب مكرر.</p>}
 {employee&&!conflict&&account&&<section style={{padding:10,border:'1px solid #e3d7bc'}}><b>الحساب الموجود: {account.username||account.email}</b><p>{roleLabel[account.role]||account.role} · {account.is_active===false?'غير نشط':'نشط'}</p>{supported?<small>{account.role==='employee'?'سيتم تحويل هذا الحساب إلى مدير مشروع بعد تأكيدك.':'سيُستخدم الحساب نفسه دون تغيير صلاحياته الحالية.'}</small>:<><small>لا يمكن تحويل هذا الدور تلقائيًا. راجع الحساب في الصلاحيات.</small><button type="button" disabled={busy} onClick={()=>onOpenAccount(account)}>فتح الصلاحيات</button></>}</section>}
 {employee&&!conflict&&!account&&<fieldset disabled={busy} className="form-grid"><legend>إنشاء حساب الدخول الجديد</legend><label>اسم المستخدم<input required minLength={3} maxLength={64} value={username} onChange={e=>setUsername(e.target.value)}/></label><label>بريد التواصل (اختياري)<input type="email" dir="ltr" value={contact} onChange={e=>setContact(e.target.value)}/></label><label>كلمة المرور<input name="manager_password" type="password" autoComplete="new-password" minLength={8} required/></label><label>تأكيد كلمة المرور<input name="manager_confirmation" type="password" autoComplete="new-password" minLength={8} required/></label></fieldset>}
 <small>لن يُنقل أي موظف أو مشروع عند تسجيل المدير؛ يتم التخصيص من نافذة الصلاحيات، حسب شركة العمل.</small>
 <div className="row-actions"><button type="submit" className="primary" disabled={busy||!employee||conflict||Boolean(account&&!supported)}>{busy?'جارٍ الحفظ…':account?'ربط الحساب وفتح الصلاحيات':'إنشاء الحساب وفتح الصلاحيات'}</button><button type="button" onClick={onClose} disabled={busy}>إلغاء</button></div>
 </form></section></div>;
}

function LeaveDurationSummary({data,legacyPaid=false,actualReturn='',approvedPeriods=[],onOpenReturn,hasReturn=false,actualAccount=null}){
 const b=leaveDurationBreakdown(data,{legacyPaid}),delay=leaveReturnDelay(data,actualReturn,approvedPeriods);
 return <section className="full leave-duration-summary" dir="rtl" role="status" aria-label="مدة الإجازة والأيام المدفوعة وغير المدفوعة" style={{gridColumn:'1 / -1',margin:'0',padding:'7px 9px',border:'1px solid #d3d9cb',borderRadius:6,background:'#f6f8f3'}}>
 <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:6}}>
 {[[ 'أيام الإجازة المحتسبة',b.total,'#40543b','#fff'],['الأيام المدفوعة',b.paid,'#24613e','#e6f1e8'],['الأيام غير المدفوعة — التأخر',delay.unpaidLateDays,'#a02e34','#fcebed']].map(([label,value,color,background])=><div key={label} style={{padding:'6px 7px',borderRadius:5,background,display:'grid',gap:3,textAlign:'center',border:'1px solid #dce1d7'}}><small style={{color}}>{label}</small><strong style={{color,fontSize:16,fontVariantNumeric:'tabular-nums'}}>{value===null?'—':value+' يوم'}</strong></div>)}
 </div>
 <small style={{display:'block',marginTop:5,color:'#596452'}}>{b.calendar!==null?'الفترة التقويمية: '+b.calendar+' يوم'+(b.excluded>0?' · العطلات المستبعدة: '+b.excluded+' يوم':'')+' · تشمل تاريخ البداية والنهاية.':'تُحتسب المدة تلقائيًا من تاريخ البداية والنهاية.'}{b.reason?' '+b.reason:''}</small>
 {b.unpaid!==null&&<small style={{display:'block',color:'#a02e34',marginTop:4}}>غير مدفوعة ضمن مدة الإجازة المعتمدة: <b>{b.unpaid} يوم</b> (منفصلة عن تأخر المباشرة).</small>}
 <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:6,marginTop:7}}>
 <label>المباشرة المتوقعة<input readOnly value={delay.expected||'—'}/></label>
 <label>المباشرة الفعلية لهذه الإجازة<input readOnly value={delay.actual||'لم تُسجل بعد'}/></label>
 </div>
 <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:6,flexWrap:'wrap',marginTop:5}}><small style={{color:delay.unpaidLateDays>0?'#a02e34':'#596452'}}>{delay.delayDays===null?'يحتسب التأخر بعد تسجيل المباشرة الفعلية، وليس من تاريخ آخر مباشرة سابقة.':delay.delayDays===0?'لا توجد أيام تأخر غير مدفوعة.':'فرق تاريخ المباشرة: '+delay.delayDays+' يوم'+(delay.coveredDays?' · مستثنى لتداخل إجازة معتمدة: '+delay.coveredDays+' يوم':'')+' · من يوم المباشرة المتوقعة حتى اليوم السابق للمباشرة الفعلية.'}</small>{onOpenReturn&&<button type="button" onClick={onOpenReturn}>{hasReturn?'مراجعة محضر المباشرة':'تسجيل المباشرة الفعلية'}</button>}</div>
 {actualAccount&&<LeaveActualAccountSummary account={actualAccount}/>}
 </section>;
}

function LeaveActualAccountSummary({account}){
 if(!account)return null;
 const a=account;
 return <div dir="rtl" style={{marginTop:6,border:'1px solid #d9dfd3',borderRadius:6,padding:7,background:'#fff'}}>
 <div style={{display:'flex',flexWrap:'wrap',gap:9,fontSize:12}}><span>الإجازة الفعلية: <b>{a.actual_calendar_days} يوم</b></span><span>المخصوم من الرصيد السنوي: <b style={{color:'#24613e'}}>{a.annual_balance_days} يوم</b></span><span>غير مدفوعة: <b style={{color:'#a02e34'}}>{a.unpaid_days} يوم</b></span></div>
 <div style={{display:'flex',flexWrap:'wrap',gap:9,fontSize:12,marginTop:5}}><span>موثقة بمسير مصروف: <b style={{color:'#24613e'}}>{a.paid_payroll_days}</b> يوم</span><span>محتسبة بمسير غير مصروف: <b>{a.open_payroll_days}</b> يوم</span><span>غير مسواة / تحتاج مراجعة: <b style={{color:'#a02e34'}}>{a.pending_days}</b> يوم</span></div>
 {a.months?.length>0&&<details style={{marginTop:5}}><summary>تفاصيل الأيام غير المدفوعة حسب الشهر</summary><div className="table-wrap"><table><thead><tr><th>الشهر</th><th>أيام غير مدفوعة</th><th>التسوية</th></tr></thead><tbody>{a.months.map(m=><tr key={m.month}><td>{m.month}</td><td>{m.days}</td><td>{{settled:'موثقة بمسير مصروف',open:'محتسبة بمسير غير مصروف',pending:'بانتظار مستحقات مالية',review:'تحتاج مراجعة المالية'}[m.status]||'—'}</td></tr>)}</tbody></table></div></details>}
 <small style={{display:'block',marginTop:4,color:'#596452'}}>لا تخصم أيام التأخر من رصيد الإجازات السنوية؛ تسوى في المسير بحسب الاستحقاق المتاح دون تكرار الخصم.</small>
 </div>;
}
function TravelTicketSummary({summary}){
 if(!summary)return null;
 return <section className="employee-payout-summary" role="status"><strong>رصيد تذاكر السفر السنوية — ذهاب وعودة</strong><div className="employee-payout-grid"><span>المستحقة <b>{summary.earned??'غير متاح'}</b></span><span>المستخدمة (موثقة) <b>{summary.used}</b></span><span>المتبقية <b>{summary.remaining??'غير متاح'}</b></span>{summary.reserved>0&&<span>محجوزة بطلبات معتمدة <b>{summary.reserved}</b></span>}<span>المتاح للصرف <b>{summary.available_for_request??summary.available??'غير متاح'}</b></span></div><small>تذكرة ذهاب وعودة واحدة عن كل سنة خدمة مكتملة، سواء كان الاستحقاق السنوي 21 أو 30 يومًا. تُخصم التذاكر الموثقة فقط؛ قيمة التذكرة تحدد يدويًا.</small><details style={{marginTop:6}} open><summary style={{cursor:'pointer',fontWeight:700}}>تواريخ استحقاق التذاكر حسب سنوات الخدمة</summary><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(144px,1fr))',gap:5,marginTop:5}}>{(summary.year_schedule||[]).map(y=><div key={y.date} style={{border:'1px solid #dedede',background:'#fff',padding:6,borderRadius:4}}><small>السنة {y.year} · {y.status==='used'?'مستخدمة':y.status==='reserved'?'محجوزة':'متاحة'}</small><b style={{display:'block'}}>{y.date}</b></div>)}{summary.next_entitlement_date&&<div><small>الاستحقاق القادم</small><b style={{display:'block'}}>{summary.next_entitlement_date}</b></div>}</div>{summary.unmatched>0&&<small style={{color:'#9c4218'}}>توجد تذاكر تاريخية بلا تاريخ مؤكد أو متعارضة؛ راجع قبل التسوية.</small>}</details>{summary.earned==null&&<small>استكمل تاريخ المباشرة الفعلي لاحتساب التذاكر.</small>}{summary.overbooked>0&&<small style={{color:'#9c4218'}}>توجد حجوزات أو تذاكر مسجلة تتجاوز الاستحقاق؛ راجع السجل قبل الصرف.</small>}</section>;
}
function EmployeeActualLeaveAccounts({summary}){
 if(!summary||!summary.count)return null;
 return <section className="employee-payout-summary" dir="rtl" aria-label="حساب الإجازات الفعلية والأيام غير المدفوعة">
 <strong>حساب الإجازات الفعلية والأيام غير المدفوعة</strong>
 <div style={{display:'flex',flexWrap:'wrap',gap:10,margin:'5px 0'}}><span>إجمالي غير المدفوع: <b>{summary.unpaid_days} يوم</b></span><span>مسير مصروف: <b style={{color:'#24613e'}}>{summary.paid_payroll_days} يوم</b></span><span>مسير غير مصروف: <b>{summary.open_payroll_days} يوم</b></span><span>غير مسواة: <b style={{color:'#a02e34'}}>{summary.pending_days} يوم</b></span></div>
 <details><summary>عرض الإجازات المسجلة ({summary.count})</summary>{summary.accounts.map(a=><div key={a.leave_id} style={{marginTop:6}}><small>{a.start} — {a.actual_return} (المباشرة الفعلية)</small><LeaveActualAccountSummary account={a}/></div>)}</details>
 </section>;
}

function ERPContent(){
const [askComment,commentDialog]=useCommentPrompt();
const [jobManagementOpen,setJobManagementOpen]=useState(false);
 const [employeeReportsOpened,setEmployeeReportsOpened]=useState(false);
const [classificationOpen,setClassificationOpen]=useState(false),[jobClassification,setJobClassification]=useState({rules:[],revision:0});
const [payrollReviewSelections,setPayrollReviewSelections]=useState({}),[payrollPreviewQueue,setPayrollPreviewQueue]=useState(null),[payrollPreviewData,setPayrollPreviewData]=useState(null),[payrollPreviewLoading,setPayrollPreviewLoading]=useState(false),[payrollPreviewError,setPayrollPreviewError]=useState('');
const payrollPreviewGeneration=useRef(0),payrollPreviewChanged=useRef(false);
const [payrollWorkspacePane,setPayrollWorkspacePane]=useState(''),[payrollOwnManagerSearch,setPayrollOwnManagerSearch]=useState(''),[payrollRegisterSearch,setPayrollRegisterSearch]=useState(''),[payrollRegisterDetailed,setPayrollRegisterDetailed]=useState(false),[payrollManagerSearch,setPayrollManagerSearch]=useState('');
const [payrollShare,setPayrollShare]=useState(null),[payrollSharePhone,setPayrollSharePhone]=useState('');
const [financeBulkProgress,setFinanceBulkProgress]=useState(null);
const [financeFinalNotice,setFinanceFinalNotice]=useState(null);
const [financeEmployeeDetails,setFinanceEmployeeDetails]=useState(null);
const payrollDeepLinkHandled=useRef(false),payrollManageCloseGeneration=useRef(0);
const [returnSelected,setReturnSelected]=useState([]),[returnActualDates,setReturnActualDates]=useState({}),[returnRegisterStatus,setReturnRegisterStatus]=useState('all');
const [requestNoticeOpen,setRequestNoticeOpen]=useState(false),[integrityReport,setIntegrityReport]=useState(null),[integrityBusy,setIntegrityBusy]=useState(false),[managerSetup,setManagerSetup]=useState(null),[managerSetupBusy,setManagerSetupBusy]=useState(false),[leaveHolidayCandidate,setLeaveHolidayCandidate]=useState(''),[module,setModule]=useState('overview'),[mepWorkspacePane,setMepWorkspacePane]=useState('estimate'),[pendingType,setPendingType]=useState(''),[pendingStage,setPendingStage]=useState(''),[pendingApprovalView,setPendingApprovalView]=useState('all'),[pendingSearch,setPendingSearch]=useState(''),[payrollStage,setPayrollStage]=useState('__all__'),[company,setCompany]=useState(''),[payrollCompany,setPayrollCompany]=useState('__all__'),[payrollGenerationCompany,setPayrollGenerationCompany]=useState('__all__'),[payrollEdit,setPayrollEdit]=useState(null),[cycleEdit,setCycleEdit]=useState(null),[payrollManageBatchId,setPayrollManageBatchId]=useState(null),[payrollAllOpen,setPayrollAllOpen]=useState(false),[payrollBulkSelected,setPayrollBulkSelected]=useState([]),[advanceBulkSelected,setAdvanceBulkSelected]=useState([]),[advancePaymentSelected,setAdvancePaymentSelected]=useState([]),[advancePaymentProgress,setAdvancePaymentProgress]=useState(null),[payrollAddEmployeeId,setPayrollAddEmployeeId]=useState(''),[payrollEmployeeSearch,setPayrollEmployeeSearch]=useState(''),[payrollListedSearch,setPayrollListedSearch]=useState(''),[payrollMonth,setPayrollMonth]=useState(new Date(Date.now()+3*3600000).toISOString().slice(0,7)),[rows,setRows]=useState([]),[user,setUser]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[search,setSearch]=useState(''),[employeeProjectSearch,setEmployeeProjectSearch]=useState(''),[employeeManagerSearch,setEmployeeManagerSearch]=useState(''),[projectCompanySearch,setProjectCompanySearch]=useState(''),[projectCustomerFilter,setProjectCustomerFilter]=useState(''),[projectManagerSearch,setProjectManagerSearch]=useState(''),[managerRecordSearch,setManagerRecordSearch]=useState(''),[employeeFilterOpen,setEmployeeFilterOpen]=useState(false),[employeeFieldFilters,setEmployeeFieldFilters]=useState({}),[iqamaFilter,setIqamaFilter]=useState(''),[iqamaDay,setIqamaDay]=useState(saudiDate()),[edit,setEdit]=useState(null),[employeeReadOnly,setEmployeeReadOnly]=useState(false),[contractEmployee,setContractEmployee]=useState(null),[showArchivedEmployees,setShowArchivedEmployees]=useState(false),[saving,setSaving]=useState(false),[formError,setFormError]=useState(''),[toast,setToast]=useState(''),[importRows,setImportRows]=useState(null),[members,setMembers]=useState([]),[audit,setAudit]=useState([]),[memberEmail,setMemberEmail]=useState(''),[memberContactEmail,setMemberContactEmail]=useState(''),[memberRole,setMemberRole]=useState('hr'),[memberEmployee,setMemberEmployee]=useState(''),[memberCompany,setMemberCompany]=useState('*'),[memberProject,setMemberProject]=useState('*'),[memberSelectedProjects,setMemberSelectedProjects]=useState([]),[memberPermissions,setMemberPermissions]=useState({}),[memberUsername,setMemberUsername]=useState(''),[memberEdit,setMemberEdit]=useState(null),[memberEditPermissions,setMemberEditPermissions]=useState({}),[memberBusy,setMemberBusy]=useState(false),[linkedEmployee,setLinkedEmployee]=useState(null),[memberSearch,setMemberSearch]=useState(''),[memberRoleFilter,setMemberRoleFilter]=useState(''),[memberUserFilter,setMemberUserFilter]=useState(''),[memberStatusFilter,setMemberStatusFilter]=useState(''),[memberFormOpen,setMemberFormOpen]=useState(false),[expandedPermissions,setExpandedPermissions]=useState(null),[passwordResetDialog,setPasswordResetDialog]=useState(null),[generatedPassword,setGeneratedPassword]=useState(null),[credentialPhone,setCredentialPhone]=useState(''),[newMemberCredential,setNewMemberCredential]=useState(null),[today,setToday]=useState(()=>saudiDate());
// Only logos whose profiles are visible in the current authenticated workspace
// are prewarmed, and the cache is replaced if identity, rights or logo IDs change.
const visiblePrintLogos=useMemo(()=>[...new Set(rows.filter(r=>r.module==='company_profiles'&&!r.data?._deleted&&!r.data?._archived).map(r=>companyLogoPath(r.company,rows)).filter(Boolean))].sort(),[rows]);
const printLogoScope=JSON.stringify([user?.email,user?.role,user?.permissions,visiblePrintLogos]);
const printLogoCache=useMemo(()=>createPrintLogoCache({origin:typeof window==='undefined'?'':window.location.origin,sourceDocument:typeof document==='undefined'?null:document}),[printLogoScope]);
useEffect(()=>()=>printLogoCache.clear(),[printLogoCache]);
useEffect(()=>{
 if(module!=='payroll'||!user||!canPrintPayroll())return;
 let cancelled=false;
 const paths=payrollCompany==='__all__'?visiblePrintLogos:visiblePrintLogos.filter(path=>path===companyLogoPath(payrollCompany,rows));
 // Low-priority, sequential work: no logo requests on unrelated pages or during
 // the initial payroll render. Direct printing still works before warming ends.
 const timer=setTimeout(async()=>{
  for(const path of paths.slice(0,8)){
   if(cancelled||document.hidden)break;
   try{await printLogoCache.get(window.location.origin+path);}catch{/* Retry at print time. */}
  }
 },450);
 return ()=>{cancelled=true;clearTimeout(timer);};
},[module,payrollCompany,printLogoScope,printLogoCache]);
const [unassignedPayrollOpen,setUnassignedPayrollOpen]=useState(false),[unassignedPayrollSearch,setUnassignedPayrollSearch]=useState('');
const [missingPayrollOpen,setMissingPayrollOpen]=useState(false),[missingPayrollScope,setMissingPayrollScope]=useState(null),[missingPayrollRows,setMissingPayrollRows]=useState([]),[missingPayrollSelected,setMissingPayrollSelected]=useState([]),[missingPayrollSearch,setMissingPayrollSearch]=useState(''),[missingPayrollBusy,setMissingPayrollBusy]=useState(false),[missingPayrollError,setMissingPayrollError]=useState('');
const [managerRegistrationOpen,setManagerRegistrationOpen]=useState(false),[managerRegistrationBusy,setManagerRegistrationBusy]=useState(false);
const [newHire,setNewHire]=useState(null);
const [newHireManagerOpen,setNewHireManagerOpen]=useState(false);
const [advanceProjectFilter,setAdvanceProjectFilter]=useState(''),[advanceStatusFilter,setAdvanceStatusFilter]=useState('all'),[advancePaymentFilter,setAdvancePaymentFilter]=useState('all');
const [advanceBalanceFilter,setAdvanceBalanceFilter]=useState('all');
const [loanRegisterStatus,setLoanRegisterStatus]=useState('all'),[loanRegisterMethod,setLoanRegisterMethod]=useState('all'),[loanRegisterMonth,setLoanRegisterMonth]=useState(''),[loanRegisterSearch,setLoanRegisterSearch]=useState('');
const [cycleProjectSearch,setCycleProjectSearch]=useState('');
const [linkedFinance,setLinkedFinance]=useState(null);
const [leaveSalaryReviews,setLeaveSalaryReviews]=useState({});
const [financeDuesEdit,setFinanceDuesEdit]=useState(null);
const [returnedBalanceReview,setReturnedBalanceReview]=useState(null);
const [leaveFinanceSelection,setLeaveFinanceSelection]=useState(null),[leaveRegisterApprovalFilter,setLeaveRegisterApprovalFilter]=useState('all'),[leaveRegisterFinanceFilter,setLeaveRegisterFinanceFilter]=useState('all');
const [annualSettlementOpen,setAnnualSettlementOpen]=useState(false);
useEffect(()=>{if(!['leave','leave_dues'].includes(module))setLeaveFinanceSelection(null)},[module]);
const [leaveAttachmentRow,setLeaveAttachmentRow]=useState(null);
const [duesPayment,setDuesPayment]=useState({reference:'',method:'bank'});
 const [annualDuesSelected,setAnnualDuesSelected]=useState([]);
const [repairRequest,setRepairRequest]=useState(null);
const advanceTableScrollRef=useRef(null);
const [advanceManager,setAdvanceManager]=useState(null),[openingForm,setOpeningForm]=useState(null);
const [schedulePanel,setSchedulePanel]=useState(null);
const workflowRowsRef=useRef(rows),workflowActorRef=useRef(user);
workflowRowsRef.current=rows;workflowActorRef.current=user;
const employeeById=useMemo(()=>firstById(rows,'employees'),[rows]);
 const scopeEmployees=useMemo(()=>projectEmployeeIndex(module==='members'?rows:[],members),[module,rows,members]);
const employeeManagerOptions=useMemo(()=>Object.fromEntries(companies.map(c=>[c,employeeDirectManagerOptions(rows,members,c)])),[rows,members]);
const notify=t=>{setToast(t);setTimeout(()=>setToast(''),4500)};
const refreshGeneration=useRef(0),lastBackgroundRefresh=useRef(0);
const workspaceSyncToken=useRef(null),calendarSyncPending=useRef(false);
const pendingEmployeeSave=useRef(null);
const inFlightMutations=useRef(new Map());
const syncBusy=useRef(false),syncPaused=useRef(false),foregroundBusy=useRef(false),assignmentModalOpen=useRef(false);
const lastCalendarSync=useRef(0),lastMemberSync=useRef(0);
const memberDirectoryRequest=useMemo(()=>createInFlightRequestGroup(),[]);
const readDirectory=(actor,resource)=>memberDirectoryRequest(JSON.stringify([actor?.email,actor?.role,actor?.companies,actor?.projects,actor?.permissions,resource]),async()=>{
 const response=await fetch('/api/erp?module='+resource,{cache:'no-store'});const data=await response.json();
 if(!response.ok)throw Error(data.error||'تعذر قراءة صلاحيات المستخدمين');
 if(!Array.isArray(data.rows))throw Error('تعذر قراءة قائمة المستخدمين');
 return data.rows;
});
assignmentModalOpen.current=Boolean(memberEdit);
const assignmentModule=useRef(module);assignmentModule.current=module;
const [lastSync,setLastSync]=useState(null),[syncWarning,setSyncWarning]=useState(false);
const [insuranceNoticeVersion,setInsuranceNoticeVersion]=useState(0),[insurancePolicyOpenRequested,setInsurancePolicyOpenRequested]=useState(false);
const insuranceNotices=useHealthInsuranceNotices(user,iqamaDay,insuranceNoticeVersion);
const viewingEmployee=Boolean(module==='employees'&&employeeReadOnly&&edit?.id&&!edit.profileOnly&&!edit.assignmentOnly);
syncPaused.current=Boolean((edit&&!viewingEmployee)||saving||memberBusy||memberFormOpen||managerSetup||managerSetupBusy||managerRegistrationOpen||managerRegistrationBusy||payrollEdit||cycleEdit||payrollPreviewQueue||payrollPreviewLoading||openingForm||schedulePanel||linkedFinance||importRows||newHire||repairRequest||passwordResetDialog);
// A record opened for reading follows the latest server projection for this account.
useEffect(()=>{
 if(!viewingEmployee)return;
 const current=rows.find(r=>r.module==='employees'&&r.id===edit.id);
 if(current===edit)return;
 setEdit(previous=>previous===edit?(current||null):previous);
},[rows,edit,viewingEmployee]);
useEffect(()=>{const timer=setInterval(()=>setIqamaDay(saudiDate()),60000);return ()=>clearInterval(timer)},[]);
async function refresh(background=false,approvalOnly=false,verification=null){
 if(background&&(syncPaused.current||syncBusy.current||foregroundBusy.current))return;
 const generation=++refreshGeneration.current;
 if(background)syncBusy.current=true;else{foregroundBusy.current=true;setLoading(true);setError('');}
 try{
  const token=background&&!calendarSyncPending.current&&!(assignmentModule.current==='members'&&Date.now()-lastMemberSync.current>=60000)?workspaceSyncToken.current:null;
  const url=token?'/api/erp?since='+encodeURIComponent(token):'/api/erp';
  const res=await fetch(url,{cache:'no-store',...(verification?.signal?{signal:verification.signal}:{})});
  const d=await res.json();
  if(generation!==refreshGeneration.current)return;
  if(res.status===401){const query=new URLSearchParams(location.search);location.href='/login'+financeNoticePath(query.get('payroll_batch'),query.get('payroll_month')).slice(1);return}
  if(!res.ok)throw Error(d.error||'تعذر تحديث البيانات');
  if(background&&(syncPaused.current||document.visibilityState!=='visible'))return;
  if(token&&d.unchanged===true&&d.syncVersion===token){setSyncWarning(false);return;}
  if(!Array.isArray(d.rows)||!d.user)throw Error('تعذر التحقق من البيانات');
  // Synchronize only calendar-derived values for editable rows, across visible companies and months.
  let payrollSyncFailed=false;
  const canSyncCalendar=!assignedEmployeeScopeRequired(d.user)&&['admin','administrative_assistant','projects_director'].includes(d.user.role)
    &&['salary_data:view','payroll:view','payroll_batches:view','payroll:edit','cost_changes:edit'].every(key=>{const [m,p]=key.split(':');return permission(d.user,m,p);});
  if(background&&!approvalOnly&&canSyncCalendar&&!syncPaused.current&&!assignmentModalOpen.current&&(!background||Date.now()-lastCalendarSync.current>=60000)){
    lastCalendarSync.current=Date.now();
    let reload=false;
    for(const batch of calendarBatches(d.rows)){
      if(generation!==refreshGeneration.current||syncPaused.current)break;
      try{
        await cyclePost({action:'sync_calendar',batch_id:batch.id,batch_revision:batch.revision});
        // Reload even on a no-op when another user just corrected the same row.
        reload=true;
      }catch{payrollSyncFailed=true;}
    }
    if(reload&&generation===refreshGeneration.current&&!syncPaused.current){
      const fresh=await fetch('/api/erp',{cache:'no-store'});const latest=await fresh.json();
      if(fresh.status===401){location.href='/login';return}
      if(!fresh.ok||!Array.isArray(latest.rows)||!latest.user)throw Error('تعذر قراءة المسيرات بعد المزامنة');
      d.rows=latest.rows;d.user=latest.user;d.jobClassification=latest.jobClassification;d.syncVersion=latest.syncVersion;
    }
  }
  if(background&&(syncPaused.current||document.visibilityState!=='visible'))return;
  if(generation!==refreshGeneration.current)return;
  // Refresh login choices alongside the canonical employee record; never overwrite unsaved account fields.
  if(!approvalOnly&&(['employees','members'].includes(assignmentModule.current)||assignmentModule.current==='payroll'&&d.user.role==='admin')&&['admin','hr','projects_director'].includes(d.user.role)&&(!background||Date.now()-lastMemberSync.current>=60000)){
   // Directory loading is independent of the already authorized workspace projection.
   readDirectory(d.user,d.user.role==='admin'?'members':'project_manager_choices').then(latest=>{if(generation===refreshGeneration.current){lastMemberSync.current=Date.now();setMembers(previous=>retainUnchangedProjection(previous,latest));}}).catch(()=>{if(generation===refreshGeneration.current)setSyncWarning(true);});
  }
  if(generation!==refreshGeneration.current||(background&&syncPaused.current))return;
  if(verification?.acceptRows&&!verification.acceptRows(d.rows))return d.rows;
  if(!payrollDeepLinkHandled.current){payrollDeepLinkHandled.current=true;const batchId=new URLSearchParams(window.location.search).get('payroll_batch');if(batchId){const batch=d.rows.find(r=>r.module==='payroll_batches'&&r.id===batchId&&['draft','manager_review','projects_review','finance_review','finance_approved','paid'].includes(r.status)&&!r.data?._deleted&&!r.data?._archived);if(batch&&permittedRead(d.user,'payroll')&&permittedRead(d.user,'payroll_batches')&&permission(d.user,'salary_data','view')){setPayrollMonth(batch.data.month);setPayrollCompany(batch.company);setCompany(batch.company);setPayrollStage('__all__');setPayrollManageBatchId(batch.id);setModule('payroll');}else notify('المسير غير متاح ضمن صلاحيات حسابك');}else{const month=new URLSearchParams(window.location.search).get('payroll_month');if(validPayrollNoticeMonth(month)){if(permittedRead(d.user,'payroll')&&permittedRead(d.user,'payroll_batches')&&permission(d.user,'salary_data','view')){setPayrollMonth(month);setPayrollCompany('__all__');setCompany('');setPayrollStage('__all__');setModule('payroll');}else notify('المسير غير متاح ضمن صلاحيات حسابك');}}}
  calendarSyncPending.current=Boolean(canSyncCalendar&&calendarBatches(d.rows).length);
  workspaceSyncToken.current=typeof d.syncVersion==='string'?d.syncVersion:null;
  setRows(previous=>retainUnchangedProjection(previous,d.rows));setUser(previous=>retainUnchangedProjection(previous,d.user));setJobClassification(previous=>retainUnchangedProjection(previous,d.jobClassification||{rules:[],revision:0}));setLastSync(new Date().toISOString());setSyncWarning(payrollSyncFailed);return d.rows;
 }catch(e){if(generation===refreshGeneration.current){if(background)setSyncWarning(true);else setError(e.message)}}
 finally{if(background)syncBusy.current=false;else{foregroundBusy.current=false;if(generation===refreshGeneration.current)setLoading(false)}}
}
useEffect(()=>{
 refresh();
 const recheck=()=>{if(document.visibilityState!=='visible'||syncPaused.current||syncBusy.current||foregroundBusy.current)return;const now=Date.now();if(now-lastBackgroundRefresh.current<5000)return;lastBackgroundRefresh.current=now;refresh(true)};
 const syncTimer=setInterval(recheck,20000);
 const onManagerSync=e=>{if(e.key==='maskan:employee-manager-changed'||e.key==='maskan:payroll-changed'){lastBackgroundRefresh.current=0;lastCalendarSync.current=0;lastMemberSync.current=0;workspaceSyncToken.current=null;recheck()}};
 window.addEventListener('storage',onManagerSync);
 window.addEventListener('focus',recheck);
 document.addEventListener('visibilitychange',recheck);
 return()=>{clearInterval(syncTimer);window.removeEventListener('storage',onManagerSync);window.removeEventListener('focus',recheck);document.removeEventListener('visibilitychange',recheck);refreshGeneration.current++}
},[]);
useEffect(()=>{const tick=()=>{const date=saudiDate();setToday(previous=>previous===date?previous:date)};const timer=setInterval(tick,60000);window.addEventListener('focus',tick);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);window.removeEventListener('focus',tick);document.removeEventListener('visibilitychange',tick)}},[]);
useEffect(()=>{setSearch('');setImportRows(null);if(!['leave','advances','warnings','resignations','returns','terminations','leave_dues','settlements','payroll'].includes(module))setLinkedEmployee(null)},[module]);
useEffect(()=>{
 const admin=user?.role==='admin';
 const accountModule=['members','audit','payroll'].includes(module)&&admin;
 const choiceModule=['projects','project_managers','employees','appointments'].includes(module)&&['admin','hr','projects_director'].includes(user?.role);
 if(!accountModule&&!choiceModule)return;
 let cancelled=false;
 const resource=module==='audit'?'audit':user?.role==='admin'?'members':'project_manager_choices';
 readDirectory(user,resource).then(latest=>{
  if(cancelled)return;
  if(resource==='audit')setAudit(previous=>retainUnchangedProjection(previous,latest));
  else{setMembers(previous=>retainUnchangedProjection(previous,latest));lastMemberSync.current=Date.now();}
 }).catch(err=>{if(!cancelled&&module!=='payroll'){setError(err.message);notify(err.message)}});
 return()=>{cancelled=true};
},[module,user?.role,user?.email,user?.companies,user?.projects,user?.permissions]);
const permissionMap=raw=>{try{return typeof raw==='string'?JSON.parse(raw||'{}'):raw||{}}catch{return {}}};
const startMemberEdit=m=>{let selectedCompanies=[];let selectedProjects=[];try{if(m.companies!=='*')selectedCompanies=JSON.parse(m.companies||'[]')}catch{}try{if(m.projects!=='*')selectedProjects=JSON.parse(m.projects||'[]')}catch{}setMemberEdit({...m,original_email:m.email,original_role:m.role,contact_email:m.contact_email||m.email,username:m.username||'',companyMode:m.companies==='*'?'all':'selected',selectedCompanies,projectMode:m.projects==='*'?'all':'selected',selectedProjects});setMemberEditPermissions(permissionMap(m.permissions));};

async function renameProjectManager(record){
 if(user?.role!=='admin'||!record)return;
 const linked=members.find(m=>String(m.email||'').toLowerCase()===String(record.data?.email||'').toLowerCase());
 const employee=linked?.employee_id&&rows.find(r=>r.module==='employees'&&r.id===linked.employee_id&&!r.data?._archived&&!r.data?._deleted);
 if(employee){setModule('employees');openEmployee(employee,false);notify('اسم المدير مرتبط بسجل الموظف؛ عدّل الاسم من سجله');return;}
 const input=window.prompt('تعديل اسم المدير لجميع مشاريعه وموظفيه المرتبطين بالحساب نفسه:',record.data?.name||'');
 if(input===null||!input.trim()||input.trim()===record.data?.name)return;
 if(!window.confirm('تأكيد تصحيح اسم المدير إلى «'+input.trim()+'» دون تغيير حسابه أو الصلاحيات أو الاعتمادات السابقة؟'))return;
 try{const result=await post({action:'rename_project_manager',id:record.id,revision:record.revision,name:input.trim()});await refresh();notify('تم تحديث اسم المدير في '+result.projects+' مشروع و'+result.employees+' موظف والمعاملات المفتوحة');}catch(err){notify(err.message||'تعذر تحديث اسم المدير')}
}

async function saveIndependentStaff(edits){
 if(!memberEdit||memberBusy)return false;
 setMemberBusy(true);
 try{const result=await post({module:'employees',action:'assign_manager_employees',assignment_mode:'direct_selection',email:memberEdit.original_email,edits});await refresh();notify('تم تحديث تخصيص '+result.changed+' موظف دون تغيير مدير المشروع');return true}
 catch(error){notify(error.message||'تعذر حفظ التخصيص');return false}finally{setMemberBusy(false)}
}
async function saveManagerSetup(e){
 e.preventDefault();if(!managerSetup||managerSetupBusy||saving)return;
 const profileId=preferredManagerForName(managerSetup.name)?.id||'';
 const resolved=resolveExistingManagerAccount(members,profileId,managerSetup.name,managerSetup.email,managerSetup.selectedCompany||managerSetup.rosterCompany||'');
 if(resolved.ambiguous)return notify('يوجد أكثر من حساب مطابق؛ اختر الحساب الصحيح من الصلاحيات');
 const existingAccount=resolved.account;
 const email=String(existingAccount?.email||managerSetup.email||'').trim().toLowerCase();
 if(existingAccount&&isAhmedDirectorAccount(existingAccount)){setManagerSetup(null);startMemberEdit(existingAccount);setModule('members');notify('تم ربط حساب المدير الحالي؛ أكمل تخصيص الموظفين من الصلاحيات دون تغيير دوره');return;}
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
  setManagerSetup(p=>({...p,showDetails:true}));return notify('حدد المشاريع ثم أدخل البريد الإلكتروني الصحيح للمدير');
 }
 if(String(managerSetup.name||'').trim().length<3)return notify('أدخل اسم المدير كاملًا');
 if(!existingAccount&&!String(managerSetup.username||'').trim()){
  setManagerSetup(p=>({...p,showDetails:true}));return notify('أدخل اسم المستخدم لإنشاء حساب المدير');
 }
 const allocation=includeSavedManagerAllocation(managerSetup,savedManagerAllocation(rows,email));
 if(!allocation.ids.length)return notify('اختر مشروعًا واحدًا على الأقل');
 const selectedProjects=rows.filter(r=>r.module==='projects'&&allocation.ids.includes(r.id));
 if(selectedProjects.length!==allocation.ids.length||selectedProjects.some(r=>!canSelectManagerProject(r)||r.data?._archived||r.data?._deleted))return notify('أحد المشاريع لم يعد متاحًا؛ أعد الاختيار');
 const desiredSelections=selectedProjects.map(project=>{const staff=managerProjectStaff(rows,project);const checked=new Set(allocation.employeeSelections?.[project.id]||[]);const employees=staff.filter(e=>checked.has(e.id)).map(e=>({id:e.id,revision:e.revision}));return {project_id:project.id,mode:projectTransferCheckboxState(project,email,managerSetup.transferProjects||[]).pending?'all':'staff',employees};});
 const employeeSelections=existingAccount?pendingManagerAllocation(desiredSelections,savedManagerAllocation(rows,email)):desiredSelections;
 if(!employeeSelections.length)return notify('التخصيص الحالي محفوظ بالفعل؛ لا توجد إضافات جديدة.');
 const changedProjectIds=employeeSelections.map(x=>x.project_id);
 const employeeConflicts=employeeSelections.flatMap(selection=>selection.employees.flatMap(e=>{
  const row=rows.find(r=>r.id===e.id);if(!row)return [];
  const assignment=employeeManagerAssignment(row,rows);
  return employeeAssignmentLocked(assignment,email)?[{id:e.id,from_email:assignment.email,name:row.data?.name||row.code||e.id,fromName:employeeRegisterValue(row,'manager',rows)||assignment.email}]:[];
 }));
 if(employeeSelections.some(x=>x.mode==='staff'&&!x.employees.length))return notify('اختر الموظفين المطلوب تخصيصهم، أو اختر نقل إدارة المشروع صراحةً');
 if(employeeSelections.some(x=>x.mode==='all'&&x.employees.length!==managerProjectStaff(rows,selectedProjects.find(p=>p.id===x.project_id)).length))return notify('لنقل إدارة المشروع حدد جميع موظفيه أو ألغ خيار نقل الإدارة');
 const fullCount=employeeSelections.filter(x=>x.mode==='all').length,staffCount=employeeSelections.reduce((n,x)=>n+x.employees.length,0);
 const conflicts=managerReassignmentConflicts(selectedProjects,changedProjectIds,email);
 if(!window.confirm('تأكيد تعيين '+managerSetup.name+' على '+changedProjectIds.length+' مشروع.\n'+(conflicts.length?'المشاريع المرتبطة بمدراء آخرين:\n'+conflicts.map(p=>'• '+(p.data?.name||p.code||p.id)).join('\n')+'\n':'')+(employeeConflicts.length?'نقل '+employeeConflicts.length+' موظف من مدرائهم الحاليين:\n'+employeeConflicts.map(e=>'• '+e.name+' — '+e.fromName).join('\n')+'\n':'')+'سيُربط '+staffCount+' موظف محدد فقط، وتُنقل إدارة '+fullCount+' مشروع فقط عند اختيار نقل الإدارة صراحةً. في بقية المشاريع يبقى مدير المشروع الحالي كما هو. يُلغى تخصيص الموظف السابق، دون تغيير الرواتب أو توزيع التكلفة. هل تؤكد؟'))return;
 setManagerSetupBusy(true);
 try{
  const result=await post({action:'onboard_project_manager',name:managerSetup.name,email,phone:managerSetup.phone,username:existingAccount?.username||managerSetup.username,project_ids:changedProjectIds,employee_selections:employeeSelections,employee_id:managerSetup.employeeId||null,confirm_reassign:conflicts.length>0,confirmed_employee_reassignments:employeeConflicts.map(({id,from_email})=>({id,from_email}))});
  let msg='تم ربط المدير بـ '+result.projects+' مشروع وربط '+(result.employees_linked||0)+' موظف وتحديث صلاحياته';
  const currentAccount=members.find(m=>String(m.email||'').toLowerCase()===String(result.email||'').toLowerCase());
  if(result.created||currentAccount?.auth_ready===false){
   try{
    const invitation=await post({action:'send_password_link',email:result.email});
    msg+=invitation.method==='invitation'?'، وأُرسلت دعوة إعداد كلمة المرور':'، وأُرسل رابط تعيين كلمة المرور';
   }catch(err){msg+='؛ تعذر إرسال رابط كلمة المرور: '+(err.message||'أعد المحاولة من إدارة الحساب')}
  }
  setManagerSetup(null);
  await refresh();
  const list=await(await fetch('/api/erp?module=members',{cache:'no-store'})).json();
  if(Array.isArray(list.rows))setMembers(list.rows);
  notify(msg);
 }catch(err){notify(err.message||'تعذر إنشاء حساب المدير وربط المشاريع')}finally{setManagerSetupBusy(false)}
}
async function saveMemberEdit(e){e.preventDefault();if(!memberEdit)return;if(memberEdit.role!=='admin'&&memberEdit.companyMode==='selected'&&!memberEdit.selectedCompanies.length){notify('حدد شركة واحدة على الأقل أو اختر جميع الشركات');return;}if(memberEdit.role!=='admin'&&memberEdit.projectMode==='selected'&&!memberEdit.selectedProjects.length){notify('حدد مشروعًا واحدًا على الأقل أو اختر جميع المشاريع');return;}setMemberBusy(true);try{
 await post({action:'update_member',original_email:memberEdit.original_email,email:memberEdit.original_email,username:memberEdit.username,contact_email:memberEdit.contact_email,role:memberEdit.role,employee_id:memberEdit.employee_id||null,companies:memberEdit.companyMode==='all'?'*':memberEdit.selectedCompanies,projects:memberEdit.projectMode==='all'?'*':memberEdit.selectedProjects,permissions:memberEditPermissions});
 let linkMessage='';if(memberEdit.username?.trim()&&!members.find(m=>m.email===memberEdit.original_email)?.username){try{const sent=await post({action:'send_password_link',email:memberEdit.email});linkMessage=sent.method==='invitation'?' وتم إرسال دعوة كلمة المرور':' وتم إرسال رابط كلمة المرور'}catch(err){linkMessage='؛ تعذر إرسال رابط كلمة المرور: '+err.message}}const result=await (await fetch('/api/erp?module=members',{cache:'no-store'})).json();if(!Array.isArray(result.rows))throw Error(result.error||'تعذر تحديث القائمة');
 setMembers(result.rows);setMemberEdit(null);setPasswordResetDialog(null);await refresh();notify('تم حفظ بيانات المستخدم والصلاحيات'+linkMessage);
 }catch(err){notify(err.message||'تعذر حفظ الصلاحيات')}finally{setMemberBusy(false)}}
function openManagerRegistrationAccount(m){
 setManagerRegistrationOpen(false);setModule('members');setMemberFormOpen(false);startMemberEdit(m);
}
async function openManagerRegistration(){
 if(user?.role!=='admin')return;
 try{const result=await fetch('/api/erp?module=members',{cache:'no-store'});const d=await result.json();if(!result.ok||!Array.isArray(d.rows))throw Error(d.error||'تعذر تحميل الحسابات');setMembers(d.rows);setManagerRegistrationOpen(true)}catch(err){notify(err.message)}
}
async function registerEmployeeManager({employee,account,username,contact,password,confirmation}){
 if(user?.role!=='admin'||managerRegistrationBusy)return;
 setManagerRegistrationBusy(true);
 try{
  let result;
  if(account)result=await post({action:'register_project_manager',employee_id:employee.id,email:account.email,confirm_promote:account.role==='employee'});
  else{
   if(password.length<8||password!==confirmation)throw Error('كلمة المرور وتأكيدها يجب أن يتطابقا (8 أحرف على الأقل)');
   result=await post({action:'member',register_project_manager:true,employee_id:employee.id,email:'',role:'project_manager',username,contact_email:contact,password,password_confirmation:confirmation,companies:[canonicalCompany(employee.data?.working_company||employee.company)],projects:'*',permissions:{}});
  }
  setManagerRegistrationOpen(false);setModule('members');setMemberFormOpen(false);
  await refresh();
  const response=await fetch('/api/erp?module=members',{cache:'no-store'});const d=await response.json();
  if(!response.ok||!Array.isArray(d.rows)){notify('تم تسجيل المدير؛ حدّث قائمة المستخدمين لفتح الحساب');return;}
  setMembers(d.rows);const saved=d.rows.find(m=>String(m.email||'').toLowerCase()===String(result.email||'').toLowerCase());
  if(saved)startMemberEdit(saved);
  notify('تم تسجيل المدير وربط الحساب؛ أكمل تخصيص المشاريع والموظفين من الصلاحيات');
 }catch(err){notify(err.message||'تعذر تسجيل مدير المشروع')}finally{setManagerRegistrationBusy(false)}
}
function openManagerAllocation(m=null){
 if(user?.role!=='admin')return;
 const email=String(m?.email||'').trim().toLowerCase();
 const directory=email?rows.find(r=>r.module==='project_managers'&&!r.data?._deleted&&!r.data?._archived&&String(r.data?.email||'').trim().toLowerCase()===email):null;
 setMemberEdit(null);setManagerSetup({employeeId:'',name:m?managerAccountDisplayName(m,rows,isMagdiGeneralManagerAccount(m)?magdiProjectManagerName:directory?.data?.name||''):'',email,username:m?.username||'',phone:directory?.data?.phone||'',...savedManagerAllocation(rows,email),allocationEmail:email,savedOnly:false,showDetails:!m,rosterCompany:company||'',projectCompanyFilter:''});
}
function openCredentialManager(m){
 const employee=rows.find(r=>r.id===m.employee_id&&r.module==='employees');
 const d=employee?.data||{};
 const suggested=String(d.phone||d.mobile||d.mobile_number||d.phone_number||d.jawal||'');
 setCredentialPhone(suggested);setGeneratedPassword(null);
 setPasswordResetDialog({email:m.email,username:m.username,role:m.role});
}
function shareMemberOnWhatsApp(account){
 const raw=credentialPhone.replace(/[^0-9+]/g,'').trim();
 let phone=raw.startsWith('+')?raw.slice(1):raw;
 if(/^05[0-9]{8}$/.test(phone))phone='966'+phone.slice(1);
 else if(/^5[0-9]{8}$/.test(phone))phone='966'+phone;
 else if(/^00[0-9]{8,13}$/.test(phone))phone=phone.slice(2);
 if(!/^[1-9][0-9]{7,14}$/.test(phone)){notify('أدخل رقم واتساب صحيحًا مع رمز الدولة، مثل 9665xxxxxxxx');return;}
 if(!account?.username){notify('احفظ اسم المستخدم أولًا');return;}
 const pass=account.password;
 if(!pass&&!window.confirm('لم تُنشأ كلمة مرور مؤقتة. سيتم إرسال اسم المستخدم ورابط المنصة فقط، دون تغيير كلمة المرور. هل تريد المتابعة؟'))return;
 if(pass&&!window.confirm('سيتم فتح واتساب برسالة تتضمن كلمة المرور المؤقتة بنص واضح. قد تظهر في سجل المحادثة والروابط. هل تريد المتابعة؟'))return;
 const message=['بيانات الدخول إلى منصة مسكن الكيان','اسم المستخدم: '+account.username,...(pass?['كلمة المرور المؤقتة: '+pass]:[]),'رابط المنصة: https://maskan-hr-cloud.vercel.app',pass?'يرجى تغيير كلمة المرور بعد أول دخول وعدم مشاركة الرسالة.':'استخدم كلمة المرور الحالية، أو تواصل مع مسؤول الحساب لتعيين كلمة مرور مؤقتة.'].join('\\n');
 window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message),'_blank','noopener,noreferrer');
}
async function generateMemberPassword(){
 if(!passwordResetDialog||memberBusy)return;
 if(!window.confirm('سيتم إنشاء كلمة مرور مؤقتة جديدة للحساب. ستتوقف كلمة المرور السابقة عن العمل. هل تريد المتابعة؟'))return;
 setMemberBusy(true);setGeneratedPassword(null);
 try{
  const result=await post({action:'generate_temporary_password',email:passwordResetDialog.email});
  if(!result.password)throw Error('تعذر عرض كلمة المرور المُولَّدة');
  setGeneratedPassword({username:result.username,password:result.password});
  notify('تم إنشاء كلمة مرور مؤقتة. انسخها الآن، فلن تُعرض مرة أخرى بعد الإغلاق.');
 }catch(error){notify(error.message||'تعذر توليد كلمة المرور')}finally{setMemberBusy(false)}
}
async function sendMemberPasswordLink(email,username){if(!username){notify('أدخل اسم مستخدم واحفظه أولًا لتفعيل رابط كلمة المرور');return;}if(!window.confirm('إرسال رابط آمن لتعيين كلمة المرور إلى '+email+'؟'))return;setMemberBusy(true);try{const result=await post({action:'send_password_link',email});notify(result.method==='invitation'?'تم طلب إرسال دعوة إنشاء الحساب وكلمة المرور':'تم طلب إرسال رابط تغيير كلمة المرور')}catch(e){notify(e.message||'تعذر إرسال الرابط')}finally{setMemberBusy(false)}}
async function uploadCompanyLogo(file){
 if(!file||!edit?.id||module!=='company_profiles')return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>1024*1024){notify('ارفع شعار PNG أو JPG أو WebP بحجم لا يتجاوز 1 ميجابايت');return}
 if(user?.role!=='admin'){notify('رفع الشعار متاح للمدير العام فقط');return}
 setSaving(true);
 try{
  const form=new FormData();form.append('record',edit.id);form.append('file',file);
  const response=await fetch('/api/files',{method:'POST',body:form});
  const uploaded=await response.json();
  if(!response.ok||!uploaded.id)throw Error(uploaded.error||'تعذر رفع الشعار');
  await post({action:'set_company_logo',record_id:edit.id,file_id:uploaded.id,revision:edit.revision});
  await refresh();setEdit(null);notify('تم تحديث شعار الشركة في جميع نماذجها القابلة للطباعة');
 }catch(e){notify(e.message||'تعذر حفظ الشعار')}
 finally{setSaving(false)}
}
async function scanIntegrity(){
 if(user?.role!=='admin'||integrityBusy)return;
 setIntegrityBusy(true);
 try{
  const response=await fetch('/api/erp?module=integrity_report',{cache:'no-store'});
  const data=await response.json();
  if(!response.ok||!data.ok)throw Error(data.error||'تعذر فحص الروابط');
  setIntegrityReport(data);
  notify(data.issue_count?'تم الفحص وتوجد '+data.issue_count+' ملاحظة تحتاج مراجعة':'نجح فحص الروابط دون ملاحظات');
 }catch(error){notify(error.message||'تعذر إجراء الفحص')}finally{setIntegrityBusy(false)}
}
async function post(body){body=canonicalCustomerRecordSave(body);return singleFlight(inFlightMutations.current,'erp',body,async()=>{let d;if(isEmployeeSave(body))d=await postEmployeeSave(body,pendingEmployeeSave);else{const r=await fetch('/api/erp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});d=await r.json();if(!r.ok)throw Error(d.error);}if(['set_employee_direct_manager','assign_manager_employees','onboard_project_manager','assign_project_manager','rename_project_manager','update_member','register_project_manager','merge_job_titles'].includes(body.action)||body.register_project_manager===true||(body.action==='save'&&['employees','projects'].includes(body.module))){try{localStorage.setItem('maskan:employee-manager-changed',String(Date.now())+Math.random())}catch{}}return d})}
async function deleteLeaveRequest(row){
 const ref=row.data?.document_no||row.code||row.id.slice(0,8);
 const approved=row.status==='approved';
 const note=approved?await askComment('سبب حذف الإجازة المعتمدة (إلزامي)'):'';
 if(approved&&!note?.trim())return;
 if(!window.confirm(approved?'حذف الإجازة المعتمدة رقم '+ref+'؟ ستلغى آثارها على الرصيد، وتحفظ المباشرة المرتبطة في سجل التدقيق فقط إن وجدت، وتراجع الرواتب غير المصروفة. لن يتغير أي صرف سابق.':'حذف طلب الإجازة رقم '+ref+' من السجل؟'))return;
 setSaving(true);
 try{
  await post({action:'delete_leave_request',module:'leave',id:row.id,revision:row.revision,note:note?.trim(),confirm_cancel_linked:approved});
  setEdit(current=>current?.id===row.id?null:current);
  await refresh();
  notify('تم حذف طلب الإجازة');
 }catch(error){notify(error.message||'تعذر حذف طلب الإجازة')}finally{setSaving(false)}
}
async function returnRejectedLeaveToManager(row){
 const note=await askComment('سبب إرجاع طلب الإجازة للمدير المباشر للمراجعة');
 if(!note?.trim())return;
 setSaving(true);
 try{await post({action:'return_rejected_leave_to_manager',module:'leave',id:row.id,revision:row.revision,note:note.trim()});setEdit(current=>current?.id===row.id?null:current);await refresh();notify('تم إرجاع الطلب للمدير المباشر للمراجعة وإعادة الإرسال');}catch(error){notify(error.message||'تعذر إرجاع الطلب')}finally{setSaving(false);}
}
async function openApprovedDeductionAmendment(row){
 if(saving||!canAmendApprovedDeduction(user,row,permission)||!permittedRead(user,'scheduled_deductions'))return;
 setSaving(true);
 try{
  const result=await post({action:'scheduled_deduction_amendment_details',module:'scheduled_deductions',id:row.id,revision:row.revision});
  if(!result?.ok||!result.details||result.revision!==row.revision)throw Error('تغير سجل الخصم؛ حدّث الصفحة');
  setEdit({...row,amendingApprovedDeduction:true,amendmentDetails:result.details,amendmentChanges:{amount:String(row.data.amount),remaining_installments:String(result.details.remaining_installments),first_month:row.data.first_month||'',deduction_type:row.data.deduction_type||'unclassified',notes:row.data.notes||''},amendReason:'',amendError:''});
 }catch(e){notify(e.message||'تعذر فتح تعديل الخصم المعتمد')}finally{setSaving(false)}
}
async function saveApprovedDeductionAmendment(event){
 event.preventDefault();if(saving||!edit?.amendingApprovedDeduction||!canAmendApprovedDeduction(user,edit,permission))return;
 if(!edit.amendReason?.trim()){setEdit(prev=>({...prev,amendError:'أدخل سبب تعديل الخصم'}));return;}
 setSaving(true);
 try{
  const result=await post({action:'amend_approved_scheduled_deduction',module:'scheduled_deductions',id:edit.id,revision:edit.revision,changes:edit.amendmentChanges,expected_paid_cents:edit.amendmentDetails.paid_cents,reason:edit.amendReason.trim()});
  if(!result?.ok)throw Error('تعذر حفظ التعديل');
  setEdit(null);await refresh(false,true);
  notify(result.unchanged?'لم تتغير بيانات الخصم':'تم تعديل الخصم المعتمد وتوثيقه'+(result.payroll_synced?' · تمت مزامنة '+result.payroll_synced+' راتبًا مفتوحًا للمراجعة':'')+(result.finance_payroll_review_count?' · أُعيد '+result.finance_payroll_review_count+' راتب إلى سلة المراجعة المالية للاعتماد الجديد':'')+(result.finance_review_required?' · بانتظار توثيق المالية للخصم':'')+(result.refund_due_cents>0?' · فرق لصالح الموظف '+money(result.refund_due_cents/100)+' ر.س بانتظار التسوية المالية':''));
 }catch(e){setEdit(prev=>prev?.amendingApprovedDeduction?{...prev,amendError:e.message||'تعذر حفظ تعديل الخصم'}:prev)}finally{setSaving(false)}
}
function openDirectorLeaveReview(row){
 if(!canReviewLeaveAsDirector(user,row))return notify('مراجعة وتعديل الطلب متاحة للمدير العام فقط');
 setRequestNoticeOpen(false);setModule('leave');
 setEdit({...row,data:{...row.data,...leaveDraftDurationFields(row.data,{legacyPaid:true})},amendingApprovedLeave:true,amendReason:''});
}
function openLeaveReturnFromReview(){
 if(saving||user?.role!=='admin'||!permittedWrite(user||{},'returns'))return;
 const leave=rows.find(r=>r.id===edit.id&&r.module==='leave');
 if(!leave||!isReturnEligibleLeave(leave)||leave.data.start>today)return notify('يجب اعتماد الإجازة وحلول تاريخ بدايتها قبل تسجيل المباشرة');
 const linked=linkedLeaveReturn(leave,rows);
 if(leave.data.return_record_id&&!linked.record)return notify('محضر المباشرة المرتبط غير متاح؛ افتح سجل المباشرات وراجع الارتباط');
 const initial={...leave.data,...leaveDraftDurationFields(leave.data,{legacyPaid:true})};
 const changed=['leave_type','leave_payment','start','end','unpaid_days','holiday_policy','holiday_dates','ticket','ticket_due_date','last_work_day','request_date','last_return','contact_phone','replacement','conduct','other_reason','notes'].some(k=>String(edit.data[k]??'')!==String(initial[k]??''))||Boolean(edit.amendReason);
 if(changed){notify('احفظ تعديل الإجازة أولًا قبل فتح محضر المباشرة حتى لا تضيع التغييرات.');return;}
 const expected=leaveNextDate(leave.data.end)||'';
 setFormError('');setModule('returns');
 setEdit(linked.record?{...linked.record,data:{...linked.record.data}}:{company:leave.company,data:{leave_id:leave.id,employee_id:leave.data.employee_id,leave_start:leave.data.start||'',leave_end:leave.data.end||'',expected_return:expected,actual_return:'',notes:''}});
}
async function deleteSuspensionRequest(row){
 const reference=row.data?.document_no||row.code||row.id.slice(0,8);
 if(!window.confirm('حذف طلب الإيقاف رقم '+reference+' من السجل؟'))return;
 setSaving(true);
 try{
  await post({action:'delete_suspension_request',module:'work_suspensions',id:row.id,revision:row.revision});
  await refresh();
  notify('تم حذف طلب الإيقاف');
 }catch(error){notify(error.message||'تعذر حذف طلب الإيقاف')}finally{setSaving(false)}
}
async function saveApprovedLeaveAmendment(event){
 event.preventDefault();if(saving||edit.medicalUploadBusy)return;
 if(edit.amendDaysInput!==undefined){setEdit(p=>({...p,amendError:'أدخل عدد أيام صحيحًا وتاريخ بداية صالحًا قبل الحفظ.'}));return;}
 const reason=String(edit.amendReason||'').trim();
 if(!reason){setEdit(p=>({...p,amendError:'اكتب سبب التعديل أولًا ثم اضغط حفظ.'}));document.getElementById('approved-leave-amend-reason')?.focus();return;}
 setEdit(p=>({...p,amendError:''}));setSaving(true);try{
 const original=rows.find(r=>r.id===edit.id&&r.module==='leave');
 if(!original)throw Error('حدّث سجل الإجازة قبل التعديل');
 const fields=['leave_type','leave_payment','unpaid_days','start','end','holiday_policy','holiday_dates','ticket','ticket_due_date','last_work_day','contact_phone','replacement','request_date','last_return','conduct','other_reason','notes'];
 const changes=Object.fromEntries(fields.filter(k=>String(edit.data[k]??'')!==String(original.data[k]??'')).map(k=>[k,String(edit.data[k]??'')]));
 const pending=edit.status!=='approved';
 const unpaid=d=>d.leave_type==='unpaid'||d.leave_payment==='unpaid'?Number(d.days||0):d.leave_payment==='mixed'?Number(d.unpaid_days||0):0;
 if(!pending&&unpaid(edit.data)>unpaid(original.data)&&!window.confirm('سيصبح '+unpaid(edit.data)+' يوم من الإجازة غير مدفوع. هل تؤكد هذا التصحيح؟ سيعاد فحص أثره على المستحقات غير المصروفة دون تغيير المدفوعات السابقة.'))return;
 const result=await post({action:pending?'amend_pending_leave':'amend_approved_leave',module:'leave',id:edit.id,revision:edit.revision,changes,reason,medical_verified:edit.medicalVerified===true});
 setEdit(null);await refresh();notify((pending?'تم حفظ مراجعة وتعديل الطلب دون اعتماد تلقائي':'تم حفظ تعديل الإجازة المعتمدة')+(result.dues_reset?' وإعادة إعداد المستحقات غير المصروفة':'')+(result.payroll_review?'؛ راجع المسير المتأثر قبل إرساله':''));
 }catch(error){setEdit(p=>p?{...p,amendError:error.message||'تعذر حفظ التعديل'}:p);notify(error.message||'تعذر حفظ التعديل')}finally{setSaving(false)}
}
async function saveSuspensionAmendment(event){
 event.preventDefault();if(saving)return;setSaving(true);
 try{
  const {date,last_work_day,start_date,notes,salary_instruction='',salary_treatment=''}=edit.data;
  if(salary_treatment==='through_last_work_day'&&rows.find(r=>r.id===edit.id)?.data?.salary_treatment!=='through_last_work_day'&&!window.confirm('سيُحتسب الأجر حتى تاريخ '+last_work_day+' شاملًا. ستتم مراجعة المسيرات المفتوحة لهذا الموظف فقط، وتُحتسب مدة الإيقاف المطابقة للغياب المسجل مرة واحدة. متابعة؟'))return;
  await post({action:'amend_suspension',module:'work_suspensions',id:edit.id,revision:edit.revision,date,last_work_day,start_date,notes,salary_instruction,salary_treatment});
  setEdit(null);await refresh();notify('تم تعديل القرار المعتمد');
 }catch(error){notify(error.message)}finally{setSaving(false)}
}
function printEmployeeDocument(){
 setEdit(current=>current&&({...current,printPreview:true}));
}
function printSelectedRequest(row){
 setEdit({...row,data:{...row.data},printPreview:true,printFromRegister:true});
}
async function deleteDraftRequest(row){
  if(!row||!['leave','advances','resignations','warnings'].includes(row.module)||(row.status!=='draft'&&!(user?.role==='admin'&&row.module==='advances'&&row.status!=='paid')))return;
  if(!['admin','hr'].includes(user?.role)||!permittedWrite(user||{},row.module)||!permission(user||{},row.module,'edit')){notify('ليس لديك صلاحية حذف الطلبات');return;}
  if(!window.confirm('هل تؤكد حذف الطلب؟ سيختفي من السجل مع الاحتفاظ بسجل العملية للمراجعة.'))return;
   const reason=row.status==='draft'?'':await askComment('سبب إلغاء السلفة المعتمدة');if(row.status!=='draft'&&!reason?.trim())return;
  setSaving(true);
  try{
   await post({action:'delete_draft_request',module:row.module,id:row.id,revision:row.revision,reason});
   if(edit?.id===row.id)setEdit(null);
   notify('تم حذف الطلب من السجل بنجاح');
   await refresh();
  }catch(err){notify(err.message||'تعذر حذف الطلب');}
  finally{setSaving(false);}
 }
async function deleteProject(row){
 if(!row||row.module!=='projects'||user?.role!=='admin')return notify('حذف المشروع متاح للمدير العام فقط');
 const projectName=String(row.data?.name||row.code||'المشروع');
 const linked=rows.filter(r=>r.id!==row.id&&!r.data?._deleted&&(
  String(r.data?.project_id||'')===row.id||
  (Array.isArray(r.data?.project_ids)&&r.data.project_ids.includes(row.id))));
 if(linked.length)return notify('لا يمكن حذف '+projectName+'؛ توجد '+linked.length+' سجلات مرتبطة به. انقل الموظفين والمعاملات أولًا.');
 if(!window.confirm('هل تؤكد حذف المشروع «'+projectName+'» من سجل المشاريع؟ لن تتأثر المشاريع الأخرى، وسيُحفظ سجل تدقيق للحذف.'))return;
 const reason=await askComment('أدخل سبب حذف المشروع «'+projectName+'» للتوثيق:');
 if(reason===null)return;
 if(!reason.trim())return notify('سبب حذف المشروع مطلوب');
 setSaving(true);
 try{
  await post({action:'delete_project',module:'projects',id:row.id,revision:row.revision,reason:reason.trim()});
  if(edit?.id===row.id)setEdit(null);
  await refresh();notify('تم حذف المشروع من السجل وتوثيق العملية');
 }catch(err){notify(err.message||'تعذر حذف المشروع');}
 finally{setSaving(false)}
}
async function deleteProjectManager(row){
 if(!row||row.module!=='project_managers'||user?.role!=='admin')return notify('حذف سجل مدير المشروع متاح للمدير العام فقط');
 const email=String(row.data?.email||'').trim().toLowerCase();
 const name=String(row.data?.name||email||'مدير المشروع');
 const linkedProject=rows.some(r=>r.module==='projects'&&r.company===row.company&&String(r.data?.manager_email||'').trim().toLowerCase()===email);
 const linkedEmployee=rows.some(r=>r.module==='employees'&&r.company===row.company&&(String(r.data?.direct_manager_id||'')===row.id||(email&&String(r.data?.manager_email||'').trim().toLowerCase()===email)));
 if(linkedProject||linkedEmployee)return notify('لا يمكن حذف «'+name+'» قبل نقل المشاريع والموظفين المرتبطين به إلى مدير آخر');
 if(!window.confirm('هل تؤكد حذف «'+name+'» من دليل مدراء المشاريع؟ سيُحفظ سجل تدقيق، ولن يُحذف حساب الدخول.'))return;
 const reason=await askComment('أدخل سبب حذف سجل المدير «'+name+'» للتوثيق:');
 if(reason===null)return;
 if(!reason.trim())return notify('سبب حذف سجل المدير مطلوب');
 setSaving(true);
 try{
  await post({action:'delete_project_manager',module:'project_managers',id:row.id,revision:row.revision,reason:reason.trim()});
  if(edit?.id===row.id)setEdit(null);
  await refresh();notify('تم حذف المدير من الدليل وتوثيق العملية؛ حساب الدخول لم يتغير');
 }catch(err){notify(err.message||'تعذر حذف سجل مدير المشروع')}
 finally{setSaving(false)}
}
 async function save(e){e.preventDefault();if(isYearClaimComposer())return notify('استخدم زر إرسال المطالبة داخل نموذج السنة');if(module==='leave'&&edit?.status==='historical_consumed')return notify('إجازة تاريخية مستهلكة — للعرض فقط');if(module==='employees'&&edit?.profileOnly){if(employeeReadOnly||!edit.can_edit_employee_profile)return notify('التعديل غير متاح ضمن صلاحياتك');return saveManagerProfile(e);}if(module==='employees'&&employeeReadOnly){notify('انتقل إلى وضع التعديل أولًا');return;}
 if(module==='employees'&&edit.dual_source_id){
 if(!companies.includes(edit.company)||edit.company===edit.dual_source_company){notify('اختر شركة ثانية مختلفة عن الشركة الأصلية');return;}
 if(rows.some(r=>r.module==='employees'&&r.company===edit.company&&!r.data?._archived&&String(r.data?.identity||'').trim()&&String(r.data.identity).trim()===String(edit.data.identity||'').trim())){notify('يوجد سجل موظف بنفس الهوية في الشركة المختارة؛ افتحه بدل تكراره');return;}
 if(!window.confirm('تأكيد إضافة الموظف إلى '+edit.company+' بسجل وظيفي وراتب مستقلين دون نقل أو حذف سجله من '+edit.dual_source_company+'؟'))return;
 }
 if(module==='employees'){
 if(!edit.data.project_id&&edit.data.project_name)return notify('اختر رمز المشروع من قائمة مشاريع شركة العمل قبل الحفظ');
 if(edit.data.cost_allocations?.length&&(!edit.data.project_id||!validProjectAllocation(edit.data.cost_allocations))){notify('حدد المشروع الأساسي ومشاريع مختلفة بنسب موجبة مجموعها 100%');return;}
 if(edit.data.probation_start&&edit.data.probation_end&&employeeProbationDays(edit.data.probation_start,edit.data.probation_end)===null){notify('راجع تاريخ بداية ونهاية فترة التجربة');return;}
 const salary=Number(edit.data.salary||0),bank=Number(edit.data.bank_amount||0);
 if(!Number.isFinite(salary)||salary<0||!Number.isFinite(bank)||bank<0||Math.round(bank*100)>Math.round(salary*100)){notify('مبلغ التحويل البنكي يجب ألا يتجاوز الراتب ولا يكون سالبًا');return;}
 }
 let currentPayrollCorrection=null;
 if(module==='employees'&&edit.id&&user?.role==='admin'&&permission(user,'salary_data','edit')){
  const original=rows.find(r=>r.module==='employees'&&r.id===edit.id);
  const currentMonth=new Date(Date.now()+3*3600000).toISOString().slice(0,7);
  const changed=original&&(['basic','housing','transport','salary','bank_amount','cash_amount'].some(k=>Math.round(Number(original.data[k]||0)*100)!==Math.round(Number(edit.data[k]||0)*100))||String(original.data.payment_method||'')!==String(edit.data.payment_method||''));
  if(changed){
   const reason=await askComment('سبب تطبيق تعديل الراتب على مسير '+currentMonth+' (حتى بعد الصرف). إذا سبق الصرف، سيظهر التصحيح والفرق للتسوية دون تغيير سند الصرف. غير المصروف يحتاج مراجعة جديدة.');
   if(!reason?.trim())return;
   currentPayrollCorrection={confirm_current_payroll_amendment:true,current_payroll_month:currentMonth,salary_amendment_reason:reason.trim()};
  }
 }
 const originalProject=module==='projects'&&edit.id?rows.find(r=>r.id===edit.id&&r.module==='projects'):null;
 const managerEmail=String(edit?.data?.manager_email||'').trim().toLowerCase();
 const previousManagerEmail=String(originalProject?.data?.manager_email||'').trim().toLowerCase();
 const managerChanged=Boolean(originalProject&&managerEmail!==previousManagerEmail);
 if(managerChanged&&!managerEmail)return notify('لا يمكن إلغاء تكليف المدير من هذه النافذة؛ اختر مديرًا بديلًا أو تواصل مع الإدارة');
 if(managerChanged&&user?.role!=='admin')return notify('تغيير مدير المشروع يتطلب صلاحية المدير العام');
 if(managerChanged&&!window.confirm('تأكيد تعيين المدير الجديد لمشروع «'+(edit.data.name||edit.data.code)+'»؟ ستُحدّث صلاحيات المشروع والمدير المباشر للموظفين المرتبطين به.'))return;
 setFormError('');
 setSaving(true);
 let assignmentSaved=false;
 try{
  const payload=edit.id?{...edit}:{company:edit.company,data:{...edit.data},salary_edit_source:edit.salary_edit_source};
  if(edit.id&&currentPayrollCorrection)Object.assign(payload,currentPayrollCorrection);
  if(module==='repayments'&&!edit.id){const advance=rows.find(r=>r.id===edit.data.advance_id&&r.module==='advances');if(!advance)throw Error('اختر السلفة المعتمدة');payload.company=advanceRepaymentCompany(advance,advance.data.payroll_deduction_employee_id||advance.data.employee_id,String(edit.data.date||'').slice(0,7));}
   if(module==='employees'){const days=employeeProbationDays(edit.data.probation_start,edit.data.probation_end);if(days!==null)payload.data={...payload.data,probation:String(days)+' يومًا'};}
   if(module==='leave'&&edit.data?.leave_type==='annual'){
    const split=automaticLeaveSplit(edit.data,edit.data.employee_id,edit.company);
    if(!split)throw Error('اختر إجازة مدفوعة الأجر أو مخصومة من الراتب');
    const balance=leaveBalanceFor(edit.data.employee_id,edit.company);
    if(split.leave_payment==='paid'&&balance.firstYear&&balance.policy!=='allow_early'&&String(edit.data.start||today)<balance.anniversary)throw Error('الرصيد مكتسب، لكن استخدامه قبل '+balance.anniversary+' يتطلب سماح مدير المشروع من خانة إجازة السنة الأولى.');
    if(split.leave_payment!=='unpaid'&&balance.remaining!==null&&split.paid_days>Math.max(0,Math.floor(balance.remaining+1e-8))&&!window.confirm('الرصيد غير كافٍ لتغطية جميع الأيام. سيحدد النظام الجزء المدفوع حسب الرصيد المكتسب، ويسجل المتبقي غير مدفوع. متابعة؟'))return;
    if(split.leave_payment==='paid'&&balance.remaining===null&&!departmentRequestEmployee(rows.find(e=>e.id===edit.data.employee_id)))throw Error('يتعذر احتساب رصيد الإجازات؛ أكمل بيانات الموظف قبل الحفظ');
    payload.data={...payload.data,...split};
   }
  if(managerChanged){
   await post({action:'assign_project_manager',project_id:edit.id,manager_email:managerEmail,revision:edit.revision});
   payload.revision=edit.revision+1;assignmentSaved=true;
  }
  const result=module==='appointments'&&newHire&&!edit.id
   ?await post({action:'hire_from_appointment',module,company:edit.company,data:payload.data,new_employee:newHire})
   :await post({action:'save',module,...payload});
 setEdit(null);
 if(module==='appointments'&&newHire){setNewHire(null);notify('تم إنشاء نموذج التعيين '+result.appointment_no+' وإضافة الموظف رقم '+result.employee_code+' إلى سجل الموظفين؛ نهاية التجربة: '+(result.probation_end||'لا توجد فترة تجربة'));await refresh();return;}
 if(module==='employees'&&!edit.id&&result.employee_code){notify('تم تسجيل الموظف بنجاح، الرقم الوظيفي: '+result.employee_code);await refresh();return;}
 notify(canReviewReturned({...edit,module})?'تم حفظ مراجعة الطلب؛ يمكنك إعادة إرساله للاعتماد':module==='returns'?'تم حفظ المباشرة بتاريخ '+edit.data.actual_return+' وتحديث حالة الإجازة إلى تمت المباشرة'+(result.return_payroll_sync?.status==='insufficient_entitlement_review'?'؛ المستحق المالي غير كافٍ، سُجلت الأيام بانتظار المراجعة':''):result.company_transferred?(result.linked_account_review_required?'تم نقل تبعية الموظف وحفظ التاريخ؛ راجع نطاق صلاحيات حساب دخوله':'تم نقل تبعية الموظف مع الاحتفاظ بالسجلات السابقة'):(result.payroll_reconciliation_count?'حُفظ التعديل في مسير الشهر الجاري؛ '+result.payroll_reconciliation_count+' تصحيح بانتظار مراجعة المالية مع حفظ إثبات الصرف الأصلي':result.payroll_synced?'حُفظ الراتب وتم تحديث '+result.payroll_synced+' سجل في المسيرات المفتوحة؛ يلزم إعادة المراجعة':'تم حفظ جميع بيانات السجل'));

 await refresh();
 if(repairRequest&&((module==='projects'&&edit.id===repairRequest.projectId)||(module==='employees'&&edit.id===rows.find(r=>r.id===repairRequest.id&&r.module===repairRequest.module)?.data?.employee_id))){
  const pending=rows.find(r=>r.id===repairRequest.id&&r.module===repairRequest.module);
  setRepairRequest(null);
  if(pending){setModule(pending.module);setEdit({...pending,data:{...pending.data}});notify('تم حفظ التصحيح. راجع الطلب ثم أعد إرساله للاعتماد.');}
 }
 }catch(err){if(assignmentSaved){setEdit(null);await refresh();notify('تم حفظ تعيين المدير وتحديث الموظفين، لكن تعذر حفظ باقي تعديلات المشروع: '+err.message)}else{setFormError(err.message||'تعذر حفظ السجل');notify(err.message||'تعذر حفظ السجل')}}finally{setSaving(false)}}
function draftManagerProblem(request){
  if(!['leave','advances','resignations'].includes(request.module)||request.status!=='draft')return null;
  const employee=rows.find(r=>r.module==='employees'&&r.id===request.data?.employee_id&&r.company===request.company);
  if(!employee)return {kind:'employee',message:'لا يوجد موظف مرتبط بهذا الطلب'};
  const project=rows.find(r=>r.module==='projects'&&r.id===employee.data?.project_id&&employeeProjectCompanyMatches(r.company,r.data?._shared_companies,employee.company,employee.data?.working_company));
  if(!project)return {kind:'project',employee,message:'يجب ربط الموظف بمشروع محدد قبل إرسال الطلب'};
  const email=String(employee.data?.manager_email||'').trim().toLowerCase();
  const authorized=members.find(m=>String(m.email||'').trim().toLowerCase()===email&&m.is_active!==false&&(['project_manager','hr','admin','projects_director'].includes(m.role)||m.role==='finance'&&isAuthorizedProjectManagerAccount(m)));
  if(!email||!authorized)return {kind:'direct_manager',employee,message:'يجب تحديد المدير المباشر للموظف وربطه بحساب اعتماد نشط'};
  return null;
 }
function repairDraftManager(request){
 const issue=draftManagerProblem(request);
 if(!issue)return;
 if(!['admin','hr'].includes(user?.role))return notify('تعيين المدير المباشر متاح لمسؤول النظام وشؤون الموظفين');
 if(issue.employee){setRepairRequest({id:request.id,module:request.module});setEmployeeReadOnly(false);setModule('employees');setEdit({...issue.employee,data:{...issue.employee.data}});return;}
 notify('اربط الطلب بموظف مسجل أولاً، ثم حدد المدير المباشر المخوّل للاعتماد');
}
const canTransferFromPermissions=['admin','hr'].includes(user?.role)&&permittedWrite(user||{},'employees')&&permission(user||{},'employees','edit')&&permission(user||{},'cost_changes','edit');
async function saveEmployeeDirectManager(row,choice){
 if(!isEmployeeAllocationEligible(row,rows))return false;
 if(!['admin','hr'].includes(user?.role)||!permittedWrite(user||{},'employees'))return false;
 setSaving(true);
 try{
  const result=await post({action:'set_employee_direct_manager',module:'employees',id:row.id,revision:row.revision,direct_manager_mode:choice==='__project__'?'project':choice==='__unassigned__'?'unassigned':'selected',manager_key:choice.startsWith('__')?'':choice,manager_email:(employeeManagerOptions[canonicalCompany(row.data?.working_company||row.company)]||[]).find(m=>m.key===choice)?.email||''});
  await refresh();notify('تم تحديث المدير المباشر للموظف إلى: '+(result.manager_name||'غير محدد'));
  return true;
 }catch(error){notify(error.message||'تعذر حفظ المدير المباشر');return false}
 finally{setSaving(false)}
}
async function saveManagerSetupTransfer(employee,choice){
 if(!isEmployeeAllocationEligible(employee,rows))return false;
 if(!canTransferFromPermissions||managerSetupBusy||saving)return false;
 const options=employeeManagerOptions[canonicalCompany(employee.data?.working_company||employee.company)]||[];
 const target=options.find(m=>m.hasLogin&&m.key===choice);
 if(!target&&!['__project__','__unassigned__'].includes(choice))return false;
 const ok=await saveEmployeeDirectManager(employee,choice);
 if(ok)setManagerSetup(p=>{
  if(!p)return p;
  const projectId=employee.data?.project_id;
  if(!projectId)return p;
  const selections=(p.employeeSelections?.[projectId]||[]).filter(id=>id!==employee.id);
  const targetIsCurrent=String(p.email||'').trim().toLowerCase()===String(target?.email||'').trim().toLowerCase()&&Boolean(target);
  if(p.transferProjects?.includes(projectId))return reconcileIndependentTransfer(p,projectId,employee.id,target?.email||'',rows);
  if(targetIsCurrent)selections.push(employee.id);
  const owned=rows.some(r=>r.module==='projects'&&r.id===projectId&&String(r.data?.manager_email||'').trim().toLowerCase()===String(p.email||'').trim().toLowerCase());
  return {...p,ids:targetIsCurrent?[...new Set([...p.ids,projectId])]:!selections.length&&!owned?p.ids.filter(id=>id!==projectId):p.ids,employeeSelections:{...(p.employeeSelections||{}),[projectId]:selections}};
 });
 return ok;
}
function openProjectAssignment(row,employeeDraft=null){
 setEmployeeProjectSearch('');
 setEdit({...row,assignmentOnly:true,employeeDraft,data:{...row.data}});

}
function renderProjectAssignment(){return (<div style={{display:'grid',gap:8}}>
 <RegisterSearchInput  type="search" placeholder="ابحث باسم المشروع أو رقمه أو الشركة" aria-label="فلتر المشاريع حسب الاسم" value={employeeProjectSearch} onCommit={setEmployeeProjectSearch} autoComplete="off"/>
 {(()=>{const projects=rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived).sort((a,b)=>String(a.company).localeCompare(String(b.company),'ar')||String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'));
 const {available,found}=employeeProjectChoices(projects,edit,employeeProjectSearch,user);
 const workCompany=canonicalCompany(edit.data.working_company||edit.company);
 const chosen=available.find(r=>r.id===edit.data.project_id);
 return <>
 <small>مشاريع شركة العمل: {companyDisplayName(workCompany)}. اختر رمز المشروع الصحيح؛ تعديل الاسم من نافذة المشاريع والتكاليف.</small>
 {chosen?<div style={{fontSize:12,padding:8,background:'#f9f4e8',borderRadius:6}}>تم اختيار المشروع: <b>{chosen.data.name||chosen.data.reference||chosen.id.slice(0,8)} · {chosen.data.code||chosen.code} · {companyDisplayName(chosen.company)}</b><small style={{display:'block'}}>المدير: {projectManagerName(chosen)}</small></div>:<small role="status">{edit.data.project_name?'الاسم السابق: '+edit.data.project_name+' — اختر سجل المشروع الصحيح من القائمة.':'اختر المشروع من القائمة.'}</small>}
 <div role="listbox" aria-label="نتائج البحث عن المشاريع" style={{maxHeight:310,overflowY:'auto',border:'1px solid #d5b978',borderRadius:8,padding:4}}>
 {groupedProjectOptions(found).map(group=><section key={group.key} style={{padding:'4px 0'}}><strong>{group.name} · {group.scope} · {group.code||'—'}</strong>{group.projects.map(r=>{return <button type="button" role="option" aria-selected={edit.data.project_id===r.id} key={r.id} onClick={()=>{const email=String(r.data.manager_email||'').trim().toLowerCase();const manager=rows.find(x=>x.module==='project_managers'&&canonicalCompany(x.company)===canonicalCompany(r.company)&&String(x.data.email||'').trim().toLowerCase()===email);setEdit({...edit,data:{...edit.data,delegated_manager_email:edit.assignmentOnly||edit.data.project_id===r.id?edit.data.delegated_manager_email:'',project_id:r.id,project_name:r.data.name||'',_direct_manager_manual:false,direct_manager_id:manager?.id||'',manager:projectManagerName(r,false),manager_email:email,manager_phone:manager?.data.phone||r.data.manager_phone||'',supervisor_account:email}});}} style={{display:'block',width:'100%',textAlign:'right',padding:'9px 12px',borderRadius:6,border:edit.data.project_id===r.id?'1px solid #b38e3d':'1px solid transparent',background:edit.data.project_id===r.id?'#f5edda':'transparent',cursor:'pointer'}}><strong>{edit.data.project_id===r.id?'✓ تم الاختيار':'اختيار المشروع'} · الرمز {unifiedProjectCode(r)||'—'}</strong><small style={{display:'block'}}>{companyDisplayName(r.company)} · مركز التكلفة: {r.data.code||r.code||'—'} · مدير المشروع: {projectManagerName(r)}</small></button>})}</section>)}
 {found.length===0&&<p style={{padding:'10px',margin:0,fontSize:12}}>{projects.length===0?'لا توجد مشاريع متاحة ضمن صلاحياتك؛ راجع سجل المشاريع.':'لا توجد نتائج مطابقة ضمن شركة العمل؛ امسح البحث أو راجع شركة العمل.'}</p>}
 </div>
 <small role="status">{'المشاريع المطابقة: '+found.length+' من '+available.length}</small>
 {(edit.assignmentOnly||permission(user||{},'salary_data','view'))&&(()=>{
  const parts=edit.data.cost_allocations||[];
  const options=projects.filter(r=>costProjectForReviewer(r,edit.data,chosen)&&(canonicalCompany(r.company)===workCompany||(r.data._shared_companies||[]).some(c=>canonicalCompany(c)===workCompany)));
  const update=next=>setEdit(prev=>({...prev,data:{...prev.data,cost_allocations:next}}));
  const locked=!edit.assignmentOnly&&(employeeReadOnly||!permission(user||{},'cost_changes','edit')||!permission(user||{},'project_changes','edit'));
  return <fieldset disabled={locked}><legend>توزيع تكلفة الموظف على المشاريع</legend>
   {parts.length===0&&<small>تُحمّل التكلفة كاملة على المشروع الأساسي عند اختياره.</small>}
   {parts.map((part,i)=><div key={i} style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:6}}>
    <select aria-label={'مشروع التكلفة '+(i+1)} value={part.project_id} onChange={e=>update(parts.map((v,j)=>j===i?{...v,project_id:e.target.value}:v))}><option value="">اختر المشروع</option><ProjectSelectOptions projects={options.filter(r=>r.id===part.project_id||!parts.some(v=>v.project_id===r.id))}/></select>
    <input aria-label={'نسبة التكلفة للمشروع '+(i+1)} type="number" min="0.01" max="100" step="0.01" value={part.percent} onChange={e=>update(parts.map((v,j)=>j===i?{...v,percent:e.target.value}:v))}/> % <button type="button" onClick={()=>update(parts.filter((_,j)=>j!==i))}>إزالة</button>
   </div>)}
   {parts.length>0&&<p role="status">مجموع النسب {money(parts.reduce((n,p)=>n+Number(p.percent||0),0))}% من 100%</p>}
   {edit.assignmentOnly&&!options.length&&<small role="status">{chosen?'لا يوجد مشروع تكلفة متاح لشركة العمل ضمن نطاق المدير المسؤول.':'اختر المشروع الأساسي أولًا.'}</small>}
   <button type="button" disabled={!chosen||parts.length>=Math.min(100,options.length)} onClick={()=>update([...parts,{project_id:parts.length?'':options.find(r=>r.id===edit.data.project_id)?.id||'',percent:parts.length?'':100}])}>{parts.length?'إضافة مشروع':'تخصيص مشاريع التكلفة'}</button>
  </fieldset>;
 })()}
 {employeeProjectSearch&&<button type="button" onClick={()=>setEmployeeProjectSearch('')}>مسح بحث المشاريع</button>}
 {!edit.assignmentOnly&&!edit.profileOnly&&!employeeReadOnly&&chosen&&<button type="submit" className="primary" disabled={saving}>حفظ سجل الموظف وتخصيص المشروع</button>}
 </>;
 })()}</div>);}
 async function saveManagerProjects(){
  if(!edit.data.project_id)return notify('حدد المشروع الأساسي');
  const parts=edit.data.cost_allocations||[];
  if(parts.length&&!validProjectAllocation(parts))return notify('راجع نسب المشاريع؛ يجب أن يكون مجموعها 100%');
  setSaving(true);
  try{await post({action:'save_manager_assignment',id:edit.id,revision:edit.revision,project_id:edit.data.project_id,cost_allocations:parts});
   const refreshed=await refresh();
   const draft=edit.employeeDraft;
   if(draft){
    const current=refreshed?.find(r=>r.id===draft.id&&r.module==='employees');
    // Carry only unsaved administrative edits back to the employee form.
    const original=rows.find(r=>r.id===draft.id&&r.module==='employees');
    const changes=Object.fromEntries(Object.entries(draft.data).filter(([key,value])=>original&&JSON.stringify(original.data[key])!==JSON.stringify(value)));
    setEdit(current&&current.revision<=draft.revision+1?{...current,data:{...current.data,...changes}}:draft);
   }else setEdit(null);
   notify('تم حفظ تخصيص المشاريع');}
  catch(error){notify(error.message||'تعذر حفظ التخصيص');}finally{setSaving(false);}
 }
const managerProfileFields=[['name','اسم الموظف'],['job','المسمى الوظيفي'],['department','القسم'],['nationality','الجنسية'],['phone','رقم الجوال'],['gender','الجنس'],['home_phone','هاتف البلد'],['email','البريد الإلكتروني'],['identity','الهوية أو الإقامة'],['iqama_expiry','انتهاء الإقامة'],['health_insurance_expiry','انتهاء التأمين الصحي'],['employment_status','حالة الموظف'],['notes','ملاحظات إدارية']];
const wideScopedManagerEmployeeForm=['project_manager','projects_director'].includes(user?.role)&&user?.scoped_manager_employee_profile_all===true;
// Reuse the full administrative editor: the server still scopes every manager save.
const wideHrEmployeeForm=user?.role==='hr'&&user?.hr_employee_profile_all===true||wideScopedManagerEmployeeForm;
const editableProfileFields=wideHrEmployeeForm?[...managerProfileFields,...hrProfileFields]:managerProfileFields;
 const managerEmployeeRole=['project_manager','projects_director'].includes(user?.role)||user?.employee_profile_restricted===true&&!wideHrEmployeeForm;
const employeeFinanceKeys=['salary','basic','housing','transport','bank_amount','cash_amount','payment_method'];
const employeeFinanceVisible=permission(user||{},'salary_data','view')||!(user?.role==='hr'&&wideHrEmployeeForm)&&rows.some(r=>r.module==='employees'&&r.employee_finance_summary);
const managerEmployeeFieldVisible=key=>!['bank','iban'].includes(key)&&(!employeeFinanceKeys.includes(key)||(employeeFinanceVisible&&employeeFinanceKeys.includes(key)));
const restrictedEmployeeForm=module==='employees'&&Boolean(edit?.id)&&(wideHrEmployeeForm||managerEmployeeRole||Boolean(edit?.profileOnly||edit?.can_edit_employee_profile));
const employeeEditorModalRef=useRef(null);
useEffect(()=>{if(module==='employees'&&edit?.id&&employeeEditorModalRef.current)employeeEditorModalRef.current.scrollTop=0;},[module,edit?.id,edit?.profileOnly,employeeReadOnly]);
const restrictedEmployeeEditable=key=>Boolean(edit?.profileOnly)&&managerProfileFieldEnabled(edit,key,(m,a)=>permission(user||{},m,a),editableProfileFields);

function restrictedEmployeeValue(field){
 const key=field.key,d=edit?.data||{};if(key==='employment_status'&&['inactive','غير نشط'].includes(String(d.employment_status||d.employee_status||'').trim()))return 'غير نشط';if(key==='employment_status'&&hasSalaryHold(edit))return 'إيقاف الراتب';
 if(key==='working_company')return companyDisplayName(d.working_company||edit.company);
 if(['project_id','manager','supervisor_account'].includes(key))return employeeRegisterValue(edit,key,rows,members)||'—';
 const value=edit.employee_finance_summary?.[key]??d[key];
 if(key==='hire_date')return d.hire_date||'غير مسجل — يحتاج استكمال';
 if(key==='probation'&&employeeProbationDays(d.probation_start,d.probation_end)!==null)return employeeProbationDays(d.probation_start,d.probation_end)+' يومًا';
 if(value===undefined||value===null||value==='')return '—';
 if(enumOptions[field.type])return enumOptions[field.type].find(([v])=>String(v)===String(value))?.[1]||String(value);
 return typeof value==='object'?'—':String(value);
}
const managerCreateFields=managerProfileFields.filter(([key])=>key!=='employment_status').concat([['hire_date','تاريخ التعيين']]);
const managerCreateCompanies=companies.filter(c=>scopeIncludes(user?.companies,c,canonicalCompany)&&rows.some(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived&&employeeProjectCompanyMatches(r.company,r.data?._shared_companies,c,c)));
const managerCreateProjects=c=>rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived&&employeeProjectCompanyMatches(r.company,r.data?._shared_companies,c,c));
function openManagerNewEmployee(){
 if(!user?.can_create_manager_employee_profile){notify('إضافة الموظف غير متاحة ضمن صلاحياتك');return;}
 setFormError('');setEmployeeReadOnly(false);
 const selected=managerCreateCompanies.includes(company)?company:managerCreateCompanies.length===1?managerCreateCompanies[0]:'';
 setEdit({managerCreateOnly:true,company:selected,data:{project_id:'',...Object.fromEntries(managerCreateFields.map(([key])=>[key,'']))}});
}
async function saveManagerNewEmployee(event){
 event.preventDefault();if(saving)return;
 setSaving(true);setFormError('');
 try{
  const profile=Object.fromEntries(managerCreateFields.map(([key])=>[key,String(edit.data[key]||'').trim()]));
  await post({action:'create_manager_employee_profile',company:edit.company,project_id:edit.data.project_id,profile});
  setEdit(null);await refresh();notify('تم إضافة الموظف وحفظه — بانتظار استكمال البيانات المالية');
 }catch(error){setFormError(error.message||'تعذر حفظ الموظف الجديد');}
 finally{setSaving(false);}
}
function openManagerProfile(row){
 // Always use the current server-authorized row rather than a stale modal snapshot.
 row=rows.find(r=>r.module==='employees'&&r.id===row.id)||row;
 if(row.can_edit_employee_profile!==true){notify('تعديل بيانات هذا الموظف غير متاح ضمن تخصيصك أو صلاحياتك');return;}
 setFormError('');
 setEmployeeProjectSearch('');setEmployeeReadOnly(false);
 setEdit({...row,profileOnly:true,profileOriginal:row.data,data:{...row.data}});
}
async function saveManagerProfile(event){
 event.preventDefault();
 const changes={};
 for(const [key] of editableProfileFields){
  if(!restrictedEmployeeEditable(key))continue;
  const current=String(edit.data[key]??'').trim();
  if(current!==String(edit.profileOriginal[key]??'').trim())changes[key]=current;
 }
 if(Object.prototype.hasOwnProperty.call(changes,'leave_restart_date')&&!window.confirm('تأكيد تعديل تاريخ بداية الاستحقاق بعد التسوية؟ سيعاد احتساب رصيد الإجازة من التاريخ المحدد، دون تعديل الرواتب المعتمدة أو المصروفة.'))return;
 if(changes.employment_status&&!window.confirm('تأكيد تغيير حالة '+edit.data.name+'؟ إذا تم اختيار غير نشط بعد يوم 28 يبدأ السريان من أول الشهر التالي، دون تغيير مسير الشهر الحالي.'))return;
 setSaving(true);setFormError('');
 try{await post({action:'save_manager_employee_profile',id:edit.id,revision:edit.revision,changes});setEdit(null);await refresh();notify('تم حفظ بيانات الموظف');}
 catch(error){setFormError(error.message||'تعذر حفظ بيانات الموظف');}
 finally{setSaving(false);}
}
const canSetSalaryHold=Boolean(!wideHrEmployeeForm&&edit?.id&&!edit.data?._archived&&!edit.data?._deleted&&!employeeReadOnly&&['admin','hr'].includes(user?.role)&&permittedWrite(user||{},'employees')&&permission(user||{},'employee_status','edit'));
const hasSalaryHold=row=>row?.payroll_return_hold?.kind==='salary_stop'||row?.data?.salary_hold_active===true;
async function changeEmployeeSalaryHold(held){
 if(!canSetSalaryHold||saving)return;
 const label=held?'إيقاف الراتب':'رفع إيقاف الراتب';
 if(!window.confirm(label+' للموظف '+edit.data.name+'؟ '+(held?'سيُحجب الراتب غير المصروف من المسير حتى رفع الإيقاف.':'سيعود الراتب غير المصروف للمراجعة إذا لم يوجد سبب حجب آخر.')+' لن تتغير مبالغ المستحقات أو حالة العمل.'))return;
 const employeeId=edit.id;
 setSaving(true);setFormError('');
 try{
  const result=await post({action:'set_employee_salary_hold',id:employeeId,revision:edit.revision,held});
  setEdit(prev=>prev?.id===employeeId?{...prev,revision:result.revision,payroll_return_hold:held?{kind:'salary_stop',held_at:result.held_at}:null,data:{...prev.data,salary_hold_active:held}}:prev);
  await refresh(false,true);notify('تم '+label+'؛ لا تتغير المستحقات المحفوظة');
 }catch(error){setFormError(error.message||'تعذر تغيير إيقاف الراتب');notify(error.message);}
 finally{setSaving(false);}
}
function openEmployee(row,readOnly=true){if((managerEmployeeRole||wideHrEmployeeForm||row.can_edit_employee_profile)&&!readOnly){openManagerProfile(row);return;}setEmployeeProjectSearch(!row.data?.project_id?row.data?.project_name||'':'');setEmployeeReadOnly(readOnly);setEdit({...row,data:{...row.data}})}
function cloneEmployeeToSecondCompany(row){
 if(!permittedWrite(user||{},'employees')||!['admin','hr'].includes(user?.role)){notify('إضافة موظف إلى شركة ثانية تتطلب صلاحية المدير أو شؤون الموظفين');return;}
 const current=rows.find(r=>r.module==='employees'&&r.id===row.id)||row;
 row=current;
 const employeeCode=String(row.data.code||row.code||'').trim();
 const available=companies.filter(c=>c!==row.company);
 if(!available.length){notify('لا توجد شركات أخرى متاحة');return;}
 const previousNotes=String(row.data.notes||'').trim();
 const note='توظيف إضافي مستقل - المرجع: '+employeeCode+' / '+row.company+' / '+row.id+'؛ تحفظ جميع معاملات الشركة الأصلية دون تعديل.';
 setEmployeeProjectSearch('');setEmployeeReadOnly(false);
 setEdit({company:available[0],dual_source_id:row.id,dual_source_company:row.company,dual_source_code:employeeCode,data:{...row.data,code:'',project_id:'',notes:[previousNotes,note].filter(Boolean).join('\\n')}});
 notify('اختر الشركة الثانية، وسيُولّد رقم وظيفي مستقل تلقائيًا عند الحفظ؛ راجع الراتب والبدلات والتحويل البنكي');
}
async function archiveEmployee(row,restore=false){
 if(!permittedWrite(user||{},'employees')||!['admin','hr'].includes(user?.role))return notify('ليس لديك صلاحية حذف أو استعادة الموظفين');
 const reason=restore?'':await askComment('سبب حذف الموظف من القائمة (سيُحفظ السجل للأرشفة ولن تُحذف مستحقاته أو طلباته):');
 if(!restore&&!reason?.trim())return;
 if(!window.confirm(restore?'استعادة الموظف إلى سجل الموظفين؟':'أرشفة الموظف وإخفاؤه من القائمة النشطة مع الحفاظ على سجلاته المرتبطة؟'))return;
 setSaving(true);
 try{await post({action:restore?'restore_employee':'archive_employee',module:'employees',id:row.id,revision:row.revision,reason});
  notify(restore?'تمت استعادة الموظف':'تم حذف الموظف من القائمة النشطة ونقله للأرشيف');await refresh();
 }catch(err){notify(err.message)}finally{setSaving(false)}
}
const annualReviewLabels={required:'تحتاج تسوية أجور السنة',finance:'بانتظار تسوية المالية',returned:'معادة للتصحيح',reconciled:'تمت التسوية — بانتظار اعتماد الإقفال',closed:'تم اعتماد إقفال السنة'};
async function annualWageAction(leave,decision){
 const req=leave.annual_wage_reconciliation;if(!req||saving)return;
 const payload={action:'annual_wage_review',module:'leave',id:leave.id,revision:leave.revision,decision};
 if(decision==='finance_approve'){
  const reference=window.prompt('مرجع إثبات تسوية أجور الإجازات المأخوذة (مسير، سند أو مستند مالي). لا ينشئ هذا الإجراء أي صرف جديد.');
  if(reference===null||!reference.trim())return;
  const verified=window.prompt('إجمالي أجور الإجازات المأخوذة التي تمت تسويتها فعليًا بالريال (دون قيمة الأيام غير المستخدمة).',req.paid_days===0?'0':'');
  if(verified===null||!verified.trim())return;
  Object.assign(payload,{reference,verified_wages:verified});
 }else if(decision==='finance_return'){
  const reason=window.prompt('سبب إعادة تسوية أجور السنة للمراجعة');if(!reason?.trim())return;Object.assign(payload,{reason});
 }else if(!window.confirm(decision==='submit'?'إحالة أجور الإجازات المأخوذة للسنة المنتهية '+req.year+' للمالية، مع حفظ '+req.remaining+' يومًا دون صرف أو ترحيل؟':'اعتماد إقفال السنة بعد تسوية المالية وتأكيد المباشرة الفعلية؟'))return;
 setSaving(true);
 try{await post(payload);await refresh();notify(decision==='submit'?'تمت إحالة مراجعة أجور السنة للمالية':decision==='finance_approve'?'تم توثيق تسوية الأجور دون صرف جديد، والرصيد محفوظ':decision==='finance_return'?'أعيدت التسوية للمراجعة':'تم اعتماد إقفال السنة وحفظ الرصيد المتبقي بسنة استحقاقه');}catch(err){notify(err.message)}finally{setSaving(false)}
}
async function saveConfirmedReturn(leave,employee,actual,expected){
 if(isHistoricalReturnEligibleLeave(leave))return post({action:'record_historical_return',module:'leave',id:leave.id,revision:leave.revision,actual_return:actual});
 return post({action:'save',module:'returns',company:leave.company,data:{leave_id:leave.id,employee_id:employee.id,leave_start:leave.data.start||'',leave_end:leave.data.end||'',expected_return:expected||'',actual_return:actual,notes:leave.annual_wage_reconciliation?.state!=='closed'&&leave.annual_wage_reconciliation?'تسجيل الحضور الفعلي — إقفال سنة الاستحقاق مستقل بعد المالية':'اعتماد مباشرة الموظف بواسطة المدير العام'}});
}
async function gmConfirmReturnsBulk(entries){
 if(saving||user?.role!=='admin'||!permittedWrite(user||{},'returns')||!permission(user||{},'returns','create'))return;
 const selected=entries.filter(x=>returnSelected.includes(x.leave.id)).map(entry=>{
  const leave=entry.leave,employee=rows.find(r=>r.module==='employees'&&r.id===leave.data.employee_id&&r.company===leave.company);
  const expected=leave.data.expected_return||leaveNextDate(leave.data.end)||'',actual=returnActualDates[leave.id]??(expected&&expected<=today?expected:'');
  return {leave,employee,expected,actual};
 });
 if(!selected.length)return notify('حدد الموظفين المطلوب اعتماد مباشرتهم');
 if(selected.some(x=>!x.employee||!confirmedReturnDate(x.leave,x.actual,today)))return notify('حدد تاريخ المباشرة الفعلي الصحيح لكل موظف محدد');
 if(!window.confirm('تأكيد أن جميع الموظفين المحددين عادوا فعليًا في التواريخ التالية؟\n'+selected.map(x=>(x.employee.data.name||x.employee.data.code)+' — '+x.actual).join('\n')+'\nسيُحفظ محضر مستقل لكل إجازة.'))return;
 setSaving(true);let success=0;const failures=[],done=[];
 try{for(const item of selected){try{await saveConfirmedReturn(item.leave,item.employee,item.actual,item.expected);success++;done.push(item.leave.id);}catch(error){failures.push((item.employee.data.name||item.employee.data.code)+': '+error.message);}}await refresh();setReturnSelected(prev=>prev.filter(id=>!done.includes(id)));notify('تم تسجيل '+success+' من '+selected.length+' مباشرة فعلية؛ إقفال السنوات غير المسوّاة يظل معلقًا'+(failures.length?'؛ لم يعتمد التالي: '+failures.join(' | '):''));
 }finally{setSaving(false)}
}
async function gmConfirmReturn(leave,employee,expected,proposed=expected){
 if(user?.role!=='admin'||!permittedWrite(user||{},'returns'))return notify('تحديث حالة المباشرة من المدير العام يتطلب صلاحية مدير النظام');
 if(!employee)return notify('يجب إصلاح ارتباط الإجازة بسجل الموظف قبل اعتماد المباشرة');
 const input=window.prompt('المدير العام: يرجى تأكيد أو تصحيح تاريخ المباشرة الفعلية. التاريخ المقترح محسوب تلقائيًا من نهاية الإجازة، ولا يعتمد الحضور دون تأكيد.',proposed&&proposed<=today?proposed:today);
 if(input===null)return;
 const actual=String(input||'').trim();
 if(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(actual)||actual<leave.data.start||actual>today)return notify('تاريخ المباشرة يجب أن يكون صحيحاً وبين بداية الإجازة واليوم');
 if(!window.confirm('تأكيد تسجيل مباشرة '+(employee.data?.name||'الموظف')+' بتاريخ '+actual+' بصلاحية المدير العام؟'))return;
 setSaving(true);
 try{
  const result=await saveConfirmedReturn(leave,employee,actual,expected);
  await refresh();
  notify('تمت المباشرة بتاريخ '+actual+'، وتحديث ربط الإجازة وسجل الموظف والمسير: '+(result.return_payroll_sync?.status||'محفوظ'));
 }catch(err){notify(err.message||'تعذر اعتماد مباشرة الموظف')}
 finally{setSaving(false)}
}
async function finalizeAdvanceBulk(){
 if(saving||!isRequestFinanceActor(user)||module!=='advances')return;
 const selected=advancePaymentChecked;
 if(!selected.length)return notify('حدد السلف المعتمدة التي تم صرفها فعلياً');
 const total=selected.reduce((n,r)=>n+Number(r.data.amount),0);
 const details=selected.map(r=>String(rows.find(e=>e.module==='employees'&&e.id===r.data.employee_id)?.data?.name||r.code||r.id)+' — '+money(r.data.amount)+' ر.س').join('\n');
 if(!window.confirm('توثيق صرف '+selected.length+' سلفة بإجمالي '+money(total)+' ر.س:\n'+details+'\n\nأؤكد أن المبالغ المحددة سُلّمت فعلياً وأن القيد سيؤثر على رصيد السلف وجدولة الخصم. لا ينفذ النظام حوالة بنكية. هل تتابع؟'))return;
 setSaving(true);setAdvancePaymentProgress({done:0,total:selected.length,success:0,failed:0});let success=0;const failed=[];
 try{
  for(let i=0;i<selected.length;i++){
   const row=selected[i];
   try{await post({action:'gm_approve_advance',module:'advances',id:row.id,revision:row.revision});success++;}
   catch(e){failed.push({id:row.id,label:row.data?.document_no||row.code||row.id,error:e.message||'تعذر القيد'});}
   setAdvancePaymentProgress({done:i+1,total:selected.length,success,failed:failed.length});
  }
  setAdvancePaymentSelected(failed.map(x=>x.id));
  notify('تم قيد '+success+' من '+selected.length+' سلفة. '+(failed.length?'تعذر '+failed.length+': '+failed.map(x=>x.label+' '+x.error).join(' | '):'تم إصدار السندات.'));
 }finally{try{await refresh()}finally{setSaving(false);setAdvancePaymentProgress(null)}}
}
async function gmFinalizeAdvance(row){
 if(!isRequestFinanceActor(user))return notify('اعتماد صرف السلفة متاح للمدير العام أو مصعب عبد القيوم (المالية) فقط');
 if(!['approved','finance_approved'].includes(row.status))return notify('أكمل الاعتمادات الإدارية أولاً');
 if(!window.confirm('اعتماد السلفة بمبلغ '+money(row.data.amount)+' ر.س وقيدها في سجل الموظف وإصدار سند صرف؟ هذا لا ينفذ حوالة بنكية، ويستلزم توقيع المستلم لإثبات التسليم.'))return;
 setSaving(true);
 try{const result=await post({action:'gm_approve_advance',module:'advances',id:row.id,revision:row.revision});await refresh();notify('تم قيد السلفة للموظف بسند '+result.receipt_no+'؛ '+result.note+' · بداية الخصم: '+(result.first_deduction_month||'حسب الجدولة')+'.');}
 catch(e){notify(e.message||'تعذر اعتماد السلفة')}finally{setSaving(false)}
}

function advanceReceipt(row){
 if(row.module!=='advances'||row.status!=='paid'||!row.data?.payment_reference||!row.data?.paid_at){notify('سند تسليم السلفة متاح بعد توثيق الصرف الفعلي فقط');return;}
 const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const employee=rows.find(e=>e.module==='employees'&&e.id===row.data.employee_id);
 const project=rows.find(p=>p.module==='projects'&&p.id===(employee?.data?.project_id||row.data.project_id));
 const companyName=companyOfficialName(row.company,rows);
 const logoPath=companyLogoPath(row.company,rows);
 const logo=logoPath?'<img style="order:2;margin-inline-start:auto;width:34mm;height:25mm;flex:0 0 34mm;object-fit:contain" data-print-brand="logo" data-brand-source="'+safe(window.location.origin+logoPath)+'" alt="شعار الشركة"/>':'';
 const col=(name,value)=>'<tr><th>'+safe(name)+'</th><td>'+safe(value)+'</td></tr>';
 const amount=Number(row.data.advance_receipt_amount??row.data.advance_original_principal??row.data.amount??0);
 const reference=row.data.advance_receipt_no||'ADV-'+(row.code||row.id);
 const html='<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>سند تسليم عهدة / سلفة - '+safe(reference)+'</title><style>@page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}body{font:13px/1.8 Tahoma,Arial,sans-serif;color:#202c28;margin:0;padding:10px;direction:rtl}.top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #ae8b3f;padding-bottom:12px}h1{font-size:21px;text-align:center;margin:20px 0 8px;color:#755b25}.ref{text-align:center;color:#666;margin-bottom:18px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #e0d5bd;padding:8px 10px;text-align:right}th{width:38%;background:#faf5e9}.statement{border:1px solid #d4bd8c;border-radius:8px;padding:13px;margin-top:18px}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:30px}.signature{border-top:1px solid #b8a781;padding-top:10px;min-height:95px}.note{font-size:11px;color:#555;margin-top:15px}.print{display:block;margin:20px auto;padding:9px 30px;background:#ae8b3f;color:#fff;border:0;border-radius:6px}@media print{.print{display:none}}</style></head><body><div class="top"><div><strong>'+safe(companyName)+'</strong><div>شؤون الموظفين · الإدارة المالية</div></div>'+logo+'</div><h1>سند تسليم عهدة / سلفة موظف</h1><div class="ref">رقم السند: '+safe(reference)+'</div><table>'+
  col('الشركة',companyName)+col('اسم الموظف',employee?.data?.name||row.data.employee_name||'—')+col('الرقم الوظيفي',employee?.data?.code||row.data.employee_number||'—')+
  col('المشروع',project?.data?.name||'غير محدد')+col('قيمة السلفة',money(amount)+' ريال سعودي')+col('تاريخ اعتماد مبلغ الصرف',String(row.data.final_approved_at||row.data.gm_approved_at||row.data.paid_at||'').slice(0,10))+
  col('المعتمد النهائي',row.data.final_approved_by||row.data.gm_approved_by||row.data.finance_approved_by||'—')+col('تاريخ قيد السلفة في حساب الموظف',String(row.data.paid_at||'').slice(0,10))+
  col('مرجع قيد السلفة',row.data.payment_reference)+col('عدد الأقساط',row.data.installments||'—')+
   col('مبلغ الاستقطاع الشهري / Monthly Deduction',money(row.data.monthly_deduction||row.data.installment_amount||0)+' ريال سعودي')+
  col('شهر أول قسط',row.data.first_month||String(row.data.paid_at||'').slice(0,7))+
  '</table><div class="statement">أقر أنا الموظف الموضح أعلاه باستلام مبلغ السلفة/العهدة المبين بهذا السند، وأوافق على جدول الاستقطاع المعتمد وفق سياسة الشركة. يثبت هذا السند واقعة الصرف المسجلة ولا يُعد إثباتاً لتسلم الموظف ما لم يوقع أدناه.</div><div class="signatures"><div class="signature"><b>الموظف المستلم</b><div>الاسم: '+safe(employee?.data?.name||'')+'</div><div>التوقيع: __________________</div></div><div class="signature"><b>المالية / المسلم</b><div>الاسم: __________________</div><div>التوقيع: __________________</div></div></div><div class="note">تم إصدار السند بناء على اعتماد المدير العام وقيد السلفة في حساب الموظف، ويلزم توقيع المستلم لإثبات التسليم الفعلي. لا يتم تعديل الرصيد أو الصرف بمجرد طباعة السند.</div><button disabled class="print" onclick="window.print()">طباعة / حفظ PDF</button></body></html>';
 const w=window.open('','_blank');if(!w){notify('اسمح بالنوافذ المنبثقة لطباعة سند التسليم');return;}w.opener=null;w.document.open();w.document.write(html);w.document.close();void prepareBrandedPrintWindow(w,{logoCache:printLogoCache,fit:{},paperLayout:companyPrintIdentity(row.company,rows).paperLayout});
}
function printLeaveDuesReceipt(row){
 const receiptKind=leaveDuesRegisterReceiptKind(row,requestApprovalOwners.finance.email),pending=receiptKind==='approved',paid=receiptKind==='paid';
 if(row?.module!=='leave_dues'||row.data?._deleted||row.data?._archived||(!pending&&!paid)||!permission(user||{},'salary_data','view')||!permittedRead(user||{},'leave_dues')||!permission(user||{},'leave_dues','print'))return notify('الطباعة متاحة بعد تعميد المالية وفق الصلاحيات');
 const data=row.data,emp=rows.find(e=>e.module==='employees'&&e.id===data.employee_id),leave=rows.find(e=>e.module==='leave'&&e.id===data.leave_id),identity=leaveDuesRegisterIdentity(row,emp,leave);
 const r=data.payment_receipt||{receipt_no:pending?'بيان '+String(data.document_no||row.id):data.payment_receipt_no||'LDR-'+String(data.document_no||row.id).replace(/^LDU-/,''),employee_name:identity.name,employee_number:identity.number,document_no:data.document_no||row.id,leave_start:leave?.data?.start,leave_end:leave?.data?.end,days:data.days,salary_basis:data.salary_basis,ticket_count:data.ticket_count,ticket_years:data.ticket_years,source:data.source,settlement_as_of:data.settlement_as_of,travel_amount:data.travel_amount,other_amount:data.other_amount,deductions:data.deductions,amount:data.net,reference:data.payment_reference,reference_kind:data.payment_reference_kind,method:pending?'':data.payment_method,paid_at:data.paid_at,paid_by:data.paid_by};
 const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
 const col=(label,value)=>'<tr><th>'+safe(label)+'</th><td>'+safe(value)+'</td></tr>';
 const logoPath=companyLogoPath(row.company,rows);
 const logo=logoPath?'<img data-print-brand="logo" data-brand-source="'+safe(window.location.origin+logoPath)+'" alt="شعار الشركة" style="width:42mm;height:28mm;object-fit:contain"/>':'';
 const companyName=companyOfficialName(row.company,rows);
 const method=r.method==='cash'?'نقدًا':r.method==='bank'?'تحويل بنكي':'غير محدد';
 const title=data.source==='balance_settlement'?(pending?'بيان تسوية سنة الخدمة — بانتظار الصرف':'سند صرف تسوية سنة الخدمة'):(pending?'بيان مستحقات إجازة — معتمد بانتظار الصرف':'سند صرف مستحقات إجازة');
 const financeSignature='<img data-print-brand="signature" data-brand-source="'+safe(window.location.origin+'/api/files?brand=approval_signature&document='+encodeURIComponent(row.id)+'&stage='+(pending?'finance':'payment'))+'" alt="توقيع المالية" style="width:38mm;height:15mm;object-fit:contain;display:block"/>';
 const gmSignature='<img data-print-brand="signature" data-brand-source="'+safe(window.location.origin+'/api/files?brand=approval_signature&document='+encodeURIComponent(row.id)+'&stage=preparer')+'" alt="توقيع المدير العام" style="width:38mm;height:15mm;object-fit:contain;display:block"/>';
 const html='<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>'+safe(title)+' - '+safe(r.receipt_no)+'</title><style>@page{size:A4 portrait;margin:15mm}*{box-sizing:border-box}body{font:13px/1.7 Tahoma,Arial,sans-serif;color:#222;margin:0;direction:rtl}header{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #b89a5d;padding:8px 0 14px}h1{font-size:22px;margin:4px 0}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #ddd;padding:7px 10px;text-align:right}th{width:37%;background:#f6f6f5}.total{margin-top:16px;border:1px solid #b89a5d;border-radius:6px;padding:12px;font-size:18px;font-weight:bold}.statement{margin-top:18px;border:1px solid #ddd;padding:12px;border-radius:6px}.signatures{display:flex;gap:24px;margin-top:32px}.signature{flex:1;min-height:75px;border-top:1px solid #888;padding-top:8px}.print{display:block;margin:20px auto;padding:10px 26px;background:#222;color:white;border:0;border-radius:5px}@media print{.print{display:none}}</style></head><body><header><div><strong>'+safe(companyName)+'</strong><h1>'+safe(title)+'</h1><span>'+safe(r.receipt_no)+'</span></div>'+logo+'</header><table>'+col('اسم الموظف',r.employee_name)+col('الرقم الوظيفي',r.employee_number)+col('مرجع بيان المستحقات',r.document_no)+col(data.independent_year_settlement?'نوع المطالبة':'فترة الإجازة',data.independent_year_settlement?'تسوية سنوية مستقلة':(r.leave_start||'—')+' إلى '+(r.leave_end||'—'))+col(data.source==='balance_settlement'?'أيام الرصيد المسواة ماليًا':'أيام الاستحقاق',data.financial_balance_settlement?data.balance_financial_days:r.days)+(data.source==='balance_settlement'?col('سنة الخدمة',(data.service_year_start||'—')+' إلى '+data.settlement_year)+col('تاريخ التسوية',data.settlement_as_of):'')+col('الراتب المرجعي',money(data.independent_year_settlement?data.balance_reference_salary:r.salary_basis)+' ر.س')+(data.independent_year_settlement?col('رصيد السنة المحفوظ',String(data.balance_snapshot?.remaining??'—')+' يوم (متاح للإجازة لاحقًا)')+col(data.financial_balance_settlement?'مستحقات الرصيد المسواة ماليًا':'قيمة الرصيد التقديرية غير المصروفة',money(data.financial_balance_settlement?data.balance_financial_amount:data.balance_estimated_value)+' ر.س'):'')+col('عدد تذاكر الذهاب والعودة',leaveDuesTicketCount(r))+col('تواريخ استحقاق التذاكر',(r.ticket_years||[]).join('، ')||'—')+col('تذكرة السفر',money(r.travel_amount)+' ر.س')+col('الإضافات',money(r.other_amount)+' ر.س')+col('الخصومات',money(r.deductions)+' ر.س')+col('طريقة الصرف',method)+col(r.reference_kind==='internal'?'مرجع توثيق داخلي (ليس رقم حوالة)':'مرجع الصرف',r.reference||'—')+col('تاريخ الصرف',String(r.paid_at||'').slice(0,10)||'—')+(r.batch_no?col('رقم الدفعة الموحدة',r.batch_no)+col('إجمالي الدفعة الموحدة',money(r.batch_total)+' ر.س'):'')+col('موثق الصرف',r.paid_by||'—')+'</table><div class="total">'+(pending?'صافي المبلغ المستحق: ':'صافي المبلغ المصروف: ')+safe(money(r.amount))+' ريال سعودي</div><div class="statement">'+(pending?'معتمد من المالية — بانتظار الصرف. هذا البيان ليس إثبات دفع أو استلام.':r.method==='cash'?'أقر أنا الموظف الموضح أعلاه باستلام صافي مبلغ المستحقات نقدًا، ويثبت الاستلام بتوقيعي أدناه.':r.reference_kind==='internal'?'تم تأكيد الصرف يدويًا من المالية؛ المرجع داخلي وليس رقم حوالة بنكية. يرفق إثبات الحوالة عند الحاجة.':'تم توثيق الصرف بالمرجع البنكي أعلاه، ويُرفق إثبات الحوالة عند الحاجة.')+'</div><div class="signatures"><div class="signature">إعداد المدير العام'+gmSignature+'<br>التوقيع: ______________</div><div class="signature">المدير المالي'+financeSignature+'<br>التوقيع: ______________</div><div class="signature">'+(pending?'الموظف / مراجعة البيان (ليس إقرار استلام)':'الموظف المستلم / إقرار الاستلام')+'<br>التوقيع: ______________</div></div><button class="print" disabled onclick="window.print()">طباعة / حفظ PDF</button></body></html>';
 const w=window.open('','_blank');if(!w)return notify('اسمح بالنوافذ المنبثقة لطباعة سند الصرف');
 w.opener=null;w.document.open();w.document.write(html);w.document.close();void prepareBrandedPrintWindow(w,{logoCache:printLogoCache,fit:{suppressBrowserHeaders:true},paperLayout:companyPrintIdentity(row.company,rows).paperLayout});
}
async function decideAnnualDuesBatch(group,decision,selection){
 if(saving)return;
 const all=group.years.flatMap(y=>y.dueRows),chosen=selectedAnnualDues(all,selection||all.map(d=>d.id)),selected=decision==='finance_approve'?chosen.waiting:chosen.ready;
 if(!selected.length)return notify('لا توجد بيانات مؤهلة لهذا الإجراء');
 if(decision==='pay'&&chosen.waiting.length)return notify('اعتمد البيانات المحددة أولاً أو أزل تحديد ما لم يعتمد');
 const total=selected.reduce((s,d)=>s+Math.round(Number(d.data.net||0)*100),0)/100;
 const payload={action:'annual_leave_finance_batch',module:'leave_dues',decision,items:selected.map(d=>({id:d.id,revision:d.revision}))};
 if(decision==='pay'){
  const method=window.prompt('طريقة صرف الدفعة: اكتب تحويل أو كاش','تحويل');if(method===null)return;
  const kind=method.trim()==='تحويل'?'bank':method.trim()==='كاش'?'cash':'';if(!kind)return notify('حدد تحويل أو كاش');
  const reference=window.prompt('مرجع إثبات الدفعة الواحدة (حوالة أو سند نقدي فعلي)');if(!reference?.trim())return;
  Object.assign(payload,{method:kind,reference:reference.trim()});
  if(!window.confirm('تأكيد صرف مبلغ '+money(total)+' ر.س فعليًا للموظف '+group.employee.data.name+' عن '+selected.length+' بيان؟ سيحفظ سند مستقل لكل بيان بمرجع دفعة موحد. لا ينفذ النظام تحويلًا آليًا.'))return;
 }else if(!window.confirm('تعميد '+selected.length+' بيان مستحقات بمجموع '+money(total)+' ر.س للموظف '+group.employee.data.name+'؟ لا يتم الدفع الآن.'))return;
 setSaving(true);try{const result=await post(payload);await refresh();notify(decision==='pay'?'تم توثيق الدفعة '+result.batch_no+' بقيمة '+money(result.total)+' ر.س وحفظ '+result.count+' سند':'تم تعميد '+result.count+' بيان بمبلغ '+money(result.total)+' ر.س — بانتظار الصرف');}catch(err){notify(err.message||'تعذر اعتماد الدفعة')}finally{setSaving(false)}
}
async function decideLeaveDues(row,decision){
  if(saving)return;
  if(decision==='finance_return'&&!canFinanceReturnLeaveDues(row,assignedDuesFinance))return notify('لا يمكن إعادة بيان مصروف أو غير مؤهل للمراجعة');
 let note='',reference='',method='bank';
 if(['return','reject','finance_return'].includes(decision)){note=await askComment(decision==='finance_return'?'سبب رفض البيان وإعادته للمدير العام للتصحيح (إلزامي)':decision==='return'?'سبب إعادة المستحقات للمراجعة':'سبب الرفض')||'';if(!note.trim())return;}
 if(decision==='finance_approve'&&!window.confirm('تعميد بيان المستحقات بمبلغ '+money(row.data?.net)+' ر.س وإحالته لقائمة الصرف؟ لا يتم تنفيذ الدفع الآن.'))return;
 if(decision==='pay'){reference=String(duesPayment.reference||'').trim();method=duesPayment.method;if(reference.length>200)return notify('مرجع الصرف يتجاوز 200 حرف');if(!window.confirm('تأكيد أن مبلغ '+money(row.data?.net)+' ر.س صُرف فعليًا، وحفظ سند الصرف في سجل الموظف؟ هذا الإجراء لا ينفذ حوالة آلية.'+(!reference?' سيولّد النظام مرجع توثيق داخليًا بدل المرجع اليدوي.':'')))return;}
 setSaving(true);try{const result=await post({action:'leave_dues_workflow',module:'leave_dues',id:row.id,revision:row.revision,decision,note,reference,method});await refresh();if(decision==='finance_return'){setLinkedFinance(null);setDuesPayment({method:'bank',reference:''})}notify(result.status==='finance'?'تم اعتماد المستحقات وإحالتها إلى إشعارات المالية للصرف':result.status==='finance_approved'?'تم اعتماد المالية — بانتظار توثيق الصرف وحفظ السند':result.status==='paid'?'تم اعتماد الصرف وحفظ السند '+(result.receipt_no||reference):decision==='finance_return'?'تمت إعادة المستحقات إلى سجل الإجازات المعتمدة لدى المدير العام للتصحيح دون صرف':'تم تحديث حالة مستحقات الإجازة');}catch(e){notify(e.message||'تعذر اعتماد المستحقات')}finally{setSaving(false)}
}
async function transition(row,decision='approve',note='',resume_date){if(row.module==='resignations'&&decision==='approve'&&['hr','finance'].includes(row.status)&&!window.confirm('اعتماد الاستقالة نهائيًا؟ سيحتسب راتب شهر الاعتماد حتى تاريخ اليوم شاملًا، ويحفظ للمراجعة المالية، وتنشأ مخالصة لنهاية الخدمة ورصيد الإجازة للمالية، وتصبح حالة الموظف غير نشط. لا يتم صرف أي مبلغ تلقائيًا.'))return;setSaving(true);try{await post({action:'transition',module:row.module,id:row.id,revision:row.revision,decision,note,...(resume_date?{resume_date}:{}),medical_verified:decision==='approve'&&row.module==='leave'&&row.data.leave_type==='sick'?window.confirm('هل راجعت المرفق الطبي وتحققت من صحته؟'):false});notify(decision!=='approve'&&['leave','advances','resignations'].includes(row.module)?'تمت إعادة الطلب للمراجعة وحفظ السبب':'تم تحديث مرحلة الاعتماد');setEdit(current=>current?.id===row.id?null:current);await refresh()}catch(e){notify(e.message)}finally{setSaving(false)}}
async function gmApproveAllStages(row){
 if(user?.role!=='admin'||!['leave','advances'].includes(row.module))return notify('اعتماد جميع المراحل متاح للمدير العام فقط');
 if(!['draft','project_manager','projects_director','hr','finance'].includes(row.status))return notify('هذا الطلب ليس في مرحلة تسمح بالاعتماد الموحد');
 const employee=rows.find(r=>r.module==='employees'&&r.id===row.data?.employee_id&&(row.module==='advances'||r.company===row.company));
 if(!employee)return notify('لا يوجد سجل موظف مطابق لهذا الطلب؛ يجب إصلاح الربط قبل الاعتماد');
 if(employee.data?._archived||employee.data?._deleted)return notify('الموظف مؤرشف أو محذوف؛ يلزم مراجعة طلب السلفة قبل أي اعتماد أو قيد مالي');
 const stages=row.status==='draft'?['draft','projects_director','hr']:row.status==='project_manager'?['project_manager','projects_director','hr']:row.status==='projects_director'?['projects_director','hr']:row.status==='hr'?['hr']:['finance'];
 const sick=row.module==='leave'&&row.data?.leave_type==='sick'&&stages.includes('hr');
 if(sick&&!window.confirm('الإجازة المرضية: هل راجعت المرفق الطبي وتحققت من صحته؟'))return;
 if(!window.confirm('اعتماد المراحل المتبقية لطلب '+(employee.data?.name||row.code||'الموظف')+' بصلاحية المدير العام؟ ستُسجّل كل مرحلة واعتمادها بالتاريخ والحساب نفسه. '+(row.module==='advances'?'سيُقيد مبلغ السلفة ويصدر سند قابل للتوقيع، دون تنفيذ حوالة بنكية تلقائياً.':'سيُحدّث سجل الإجازات والرصيد بحسب نوع الإجازة.')))return;
 let completed=0;
 setSaving(true);
 try{
  let revision=row.revision;
  for(const stage of stages){
   await post({action:'transition',module:row.module,id:row.id,revision,decision:'approve',note:'اعتماد موحد من المدير العام مع حفظ تتبع كل مرحلة',medical_verified:sick&&stage==='hr'});
   revision++;completed++;
  }
  if(row.module==='advances'){
   const result=await post({action:'gm_approve_advance',module:'advances',id:row.id,revision});
   completed++;
   notify('تم اعتماد السلفة وقيدها للموظف بسند '+result.receipt_no+'؛ '+result.note+'.');
  }else {setEdit(current=>current?.id===row.id?null:current);notify('تم اعتماد طلب الإجازة بعد '+completed+' مراحل.');}
 }catch(error){
  notify('لم تكتمل كل الاعتمادات: '+(error?.message||'خطأ غير معروف')+'. تم حفظ '+completed+' مرحلة صحيحة فقط، وقد لا يكون القيد المالي اكتمل؛ تحقق من حالة الطلب بعد تحديث البيانات.');
 }finally{await refresh();setSaving(false)}
}

function employeeProbationDays(start,end){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(start||''))||!/^\d{4}-\d{2}-\d{2}$/.test(String(end||'')))return null;
 const a=Date.parse(start+'T00:00:00Z'),b=Date.parse(end+'T00:00:00Z');
 if(!Number.isFinite(a)||!Number.isFinite(b)||new Date(a).toISOString().slice(0,10)!==start||new Date(b).toISOString().slice(0,10)!==end||b<a)return null;
 return Math.round((b-a)/86400000)+1;
}
const requestRecordIndex=useMemo(()=>new Map(rows.map(r=>[r.id,r])),[rows]);
 const managerEmployeeCompany=r=>r.module==='employees'&&(module==='employees'||isEmployeeRequestModule(module))?employeeSponsorshipCompany(r,companies):isEmployeeRequestModule(r.module)?requestDisplayCompany(r,requestRecordIndex,companies):r.module==='employees'&&['project_manager','projects_director'].includes(user?.role)?canonicalCompany(r.data?.working_company||r.company):canonicalCompany(r.company);
let scoped=useMemo(()=>rows.filter(r=>r.in_manager_register!==false&&(!company||managerEmployeeCompany(r)===canonicalCompany(company))),[rows,company,user,module]),spec=modules[module];
const searchWords=useMemo(()=>normalizeSearch(search).split(' ').filter(Boolean),[search]);
const employeeRegisterRead=useMemo(()=>createSnapshotValueReader((row,key)=>employeeRegisterValue(row,key,rows,members)),[rows,members,iqamaDay,user]);
const recordsById=useMemo(()=>{const byId=new Map();for(const row of rows)if(!byId.has(row.id))byId.set(row.id,row);return byId},[rows]);
const [employeeVisibleLimit,setEmployeeVisibleLimit]=useState(60);
useEffect(()=>setEmployeeVisibleLimit(60),[module,company,search,showArchivedEmployees,employeeFieldFilters,iqamaFilter]);
const employeeFilterFields=[{key:'company',label:'الشركة'},...employeeRegisterFields.filter(f=>f.key!=='project_manager_name'),...(modules.employees.fields||[]).filter(f=>['iqama_expiry','health_insurance_expiry','contract_expiry','notes'].includes(f.key))];
const availableEmployeeFields=employeeFilterFields.filter(f=>(!employeeFinanceKeys.includes(f.key)||employeeFinanceVisible)&&(f.key==='company'||!managerEmployeeRole||managerEmployeeFieldVisible(f.key)));
const employeeProjectIds=useMemo(()=>new Set(scoped.filter(r=>r.module==='employees').flatMap(r=>[r.data.project_id,...(Array.isArray(r.data.cost_allocations)?r.data.cost_allocations.map(p=>p?.project_id):[])])),[scoped]);
const registerProjects=useMemo(()=>rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&(!company||r.company===company||employeeProjectIds.has(r.id))),[rows,company,employeeProjectIds]);
const managerProjectDirectory=useMemo(()=>organizationDirectory(rows,scoped.filter(r=>r.module==='employees'),registerProjects,members),[rows,scoped,registerProjects,members]);
const projectFilterChoices=registerProjects.filter(r=>(!employeeFieldFilters.project_manager_filter||managerProjectDirectory.some(m=>m.key===employeeFieldFilters.project_manager_filter&&m.projects.some(p=>p.id===r.id)))).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'));
const projectFilterGroups=groupedProjectOptions(projectFilterChoices);
const activeEmployeeFilters=Object.entries(employeeFieldFilters).filter(([key,value])=>value&&(['project_manager_filter','project_filter'].includes(key)||availableEmployeeFields.some(f=>f.key===key)));
const employeeStatusLabel=r=>{const raw=String(employeeRegisterRead(r,'employment_status')||'').trim();if(['inactive','غير نشط'].includes(raw))return 'غير نشط';if(hasSalaryHold(r))return 'إيقاف الراتب';return enumOptions.employment.find(([value])=>value===raw)?.[1]||raw||'غير محددة';};
const employeeStatusChoices=useMemo(()=>[...new Set(['إيقاف الراتب',...enumOptions.employment.map(([,label])=>label),...scoped.filter(r=>r.module==='employees'&&Boolean(r.data?._archived)===showArchivedEmployees).map(employeeStatusLabel)])],[scoped,showArchivedEmployees,employeeRegisterRead]);
const employeeFilterMatch=(r)=>activeEmployeeFilters.every(([key,expected])=>{
 if(key==='employment_status')return employeeStatusLabel(r)===expected||expected==='إيقاف الراتب'&&hasSalaryHold(r);
 if(key==='project_manager_filter')return matchingManager(r,rows,expected);
 if(key==='project_filter'){const group=projectFilterGroups.find(g=>g.key===expected||g.projects.some(p=>p.id===expected));return group?group.projects.some(p=>employeeHasProject(r.data,p.id)):employeeHasProject(r.data,expected);}
 if(key==='job')return normalizedJobTitle(r.data?.job||r.data?.job_title)===expected;
 if(key==='gender')return String(r.data?.gender||'')===expected;
 if(key==='sponsorship')return (employeeRegisterRead(r,key)||'غير محددة')===expected;
 const raw=key==='company'?managerEmployeeCompany(r):employeeRegisterRead(r,key);
 const field=modules.employees.fields.find(f=>f.key===key);
 const shown=field&&enumOptions[field.type]?(enumOptions[field.type].find(o=>o[0]===raw)?.[1]||raw):raw;
 return normalizeSearch(shown).includes(normalizeSearch(expected));
});

const [deductionTypeFilter,setDeductionTypeFilter]=useState('');
// Keep every original record available for balances, audit and Finance; only the GM working register is filtered.
const gmSettlementWorkView=Boolean(isRequestStageActor(user,'projects_director')&&permittedWrite(user||{},'leave_dues'));
const gmSettlementHidden=useMemo(()=>gmSettlementWorkView?gmLeaveSettlementHiddenIds(rows):new Set(),[rows,gmSettlementWorkView]);
const baseList=useMemo(()=>scoped.filter(r=>{
 if(r.module!==module||gmSettlementHidden.has(r.id)&&!(module==='leave_dues'&&['finance_approved','paid'].includes(r.status)))return false;
 if(module==='leave_dues'&&isFinanceReturnedLeaveDues(r))return false; // Returned statements are reviewed from their approved leave, not the draft register.
 if(module==='scheduled_deductions'&&deductionTypeFilter&&(r.data?.deduction_type||'unclassified')!==deductionTypeFilter)return false;
 if(module==='advances'){
  if(loanRegisterStatus==='pending'&&!['draft','project_manager','projects_director','hr','finance','returned'].includes(r.status))return false;
  if(loanRegisterStatus==='payout'&&(!['approved','finance_approved'].includes(r.status)||r.data?.paid_at))return false;
  if(loanRegisterStatus==='paid'&&r.status!=='paid')return false;
  if(loanRegisterStatus==='rejected'&&r.status!=='rejected')return false;
  if(loanRegisterMethod!=='all'&&String(r.data?.schedule_mode||'auto')!==loanRegisterMethod)return false;
  if(loanRegisterMonth&&String(r.data?.date||'').slice(0,7)!==loanRegisterMonth)return false;
  const employee=employeeById.get(r.data?.employee_id);
  if(!normalizeSearch(loanRegisterSearch).split(' ').filter(Boolean).every(word=>normalizeSearch([employee?.data?.name,employee?.data?.code,employee?.code,r.data?.document_no,r.code].join(' ')).includes(word)))return false;
 }
 if(module==='projects'&&projectCustomerFilter&&!sameCustomer(r.data?.main_customer,projectCustomerFilter))return false;
 if(module==='employees'&&Boolean(r.data?._archived)!==showArchivedEmployees)return false;
 if(module==='employees'&&!employeeFilterMatch(r))return false;
 if(module==='employees'&&iqamaFilter&&!matchesIqamaFilter(r,iqamaFilter,iqamaDay))return false;
 if(linkedEmployee&&r.data?.employee_id!==linkedEmployee.id)return false;
 return true;
}),[scoped,module,deductionTypeFilter,loanRegisterStatus,loanRegisterMethod,loanRegisterMonth,loanRegisterSearch,employeeById,projectCustomerFilter,showArchivedEmployees,employeeFieldFilters,employeeRegisterRead,employeeFinanceVisible,managerEmployeeRole,iqamaFilter,iqamaDay,linkedEmployee,rows,gmSettlementHidden]);
// Build the index lazily from the same scoped rows. Do not cache across
// account, permission, source-record, linked-record or date changes.
const registerSearchMatch=useMemo(()=>{
 const employeeKeys=[...new Set([...employeeRegisterFields,...modules.employees.fields].map(f=>f.key))].filter(key=>(!employeeFinanceKeys.includes(key)||employeeFinanceVisible)&&(!managerEmployeeRole||managerEmployeeFieldVisible(key)));
 return createRegisterSearchMatcher(normalizeSearch,r=>{
  const employee=employeeById.get(r.data?.employee_id);
  return [r.company,companyDisplayName(r.company),managerEmployeeCompany(r),r.code,r.data?.name,r.data?.code,JSON.stringify(r.data),employee?.data?.name,employee?.data?.code,employee?.data?.identity];
 },r=>module==='employees'?employeeKeys.map(key=>employeeRegisterRead(r,key==='project_manager_name'?'manager':key)):(spec?.fields||[]).map(f=>{
  const value=r.data?.[f.key];
  if(relationModules[f.type]){
   const linked=recordsById.get(value);
   return [linked?.data?.name,linked?.data?.code,linked?.data?.identity,linked?.data?.phone,linked?.data?.project_name].filter(Boolean).join(' ');
  }
  if(f.key==='deduction_type')return deductionTypeLabel(value);
  if(enumOptions[f.type])return [value,enumOptions[f.type].find(o=>o[0]===value)?.[1]].filter(Boolean).join(' ');
  return value;
 }));
},[module,spec,rows,members,user,employeeById,recordsById,employeeRegisterRead,employeeFinanceVisible,managerEmployeeRole]);
const list=useMemo(()=>{
 const matched=searchWords.length?baseList.filter(r=>registerSearchMatch(r,searchWords)):baseList;
 if(module==='leave'&&isRequestStageActor(user||{},'projects_director')){const returnedIds=new Set(rows.filter(isFinanceReturnedLeaveDues).map(d=>JSON.stringify([d.company,d.data.leave_id])));return [...matched].sort((a,b)=>Number(returnedIds.has(JSON.stringify([b.company,b.id])))-Number(returnedIds.has(JSON.stringify([a.company,a.id]))));}
 return module==='employees'&&iqamaFilter?[...matched].sort((a,b)=>iqamaAlert(a.data?.iqama_expiry,iqamaDay).days-iqamaAlert(b.data?.iqama_expiry,iqamaDay).days):matched;
},[baseList,registerSearchMatch,searchWords,module,iqamaFilter,iqamaDay,rows,user]);
const displayList=module==='employees'?list.slice(0,employeeVisibleLimit):list;
// This register reads only the authorized projection already delivered by the API.
// Keep the general HR register available and never count a request in two financial stages.
const leaveFinanceAccess=Boolean(user&&user.is_active!==false&&['leave','leave_dues'].includes(module)&&permittedRead(user,'leave_dues')&&permission(user,'salary_data','view'));
const leaveFinanceStage=leaveFinanceAccess?(leaveFinanceSelection||(module==='leave_dues'&&user?.role==='finance'?'finance':'all')):'all';
const leaveFinancePane=leaveFinanceAccess&&leaveFinanceStage!=='all';
const canPrepareLeaveDues=gmSettlementWorkView;
const leaveFinanceLabels={finance:canPrepareLeaveDues&&module!=='leave'?'إعداد المستحقات ومتابعة الإحالات':'بانتظار مراجعة وتعميد المالية',approved:'معتمدة للتحويل والصرف',paid:'تم الصرف — السندات'};
const leaveFinanceDetails=r=>{
 const employee=requestEmployeeRecord(r,requestRecordIndex);
 const parent=recordsById.get(r.data?.leave_id);
 const leave=parent?.module==='leave'&&parent.company===r.company?parent:null;
 const identity=leaveDuesRegisterIdentity(r,employee,leave);
 return {employeeName:identity.name,employeeNumber:identity.number,employeeJob:identity.job,leave,
  leaveNo:identity.leaveNo,duesNo:r.data?.document_no||r.code||'—',
  start:r.data?.payment_receipt?.leave_start||leave?.data?.start||'',end:r.data?.payment_receipt?.leave_end||leave?.data?.end||''};
};
const leaveFinanceStages=leaveFinanceAccess?splitLeaveDuesFinanceRows(scoped.filter(r=>{
 if(r.module!=='leave_dues'||gmSettlementHidden.has(r.id)&&!['finance_approved','paid'].includes(r.status)||linkedEmployee&&r.data?.employee_id!==linkedEmployee.id)return false;
 const d=leaveFinanceDetails(r);
 if(leaveDuesPayrollReview(r,d.leave))return false;
 return searchWords.every(word=>normalizeSearch([d.employeeName,d.employeeNumber,d.leaveNo,d.duesNo,companyDisplayName(r.company),managerEmployeeCompany(r),r.data?.payment_reference,r.data?.payment_receipt_no].join(' ')).includes(word));
}).sort((a,b)=>String(b.updated_at||b.created_at||'').localeCompare(String(a.updated_at||a.created_at||'')))):{finance:[],approved:[],paid:[]};
const leaveFinanceRows=leaveFinancePane?leaveFinanceStages[leaveFinanceStage]||[]:[];
// An approved leave does not itself authorize a payment. Expose the outstanding
// preparation work separately even when no financial statement has been routed.
const leavePreparationAccess=Boolean(canPrepareLeaveDues&&user&&user.is_active!==false&&permittedRead(user,'leave')&&permittedRead(user,'leave_dues')&&permission(user,'salary_data','view'));
const leavePreparationAll=useMemo(()=>leavePreparationAccess?leaveDuesPreparationQueue(rows):[],[rows,leavePreparationAccess]);
const leaveRegisterReviewAll=useMemo(()=>leavePreparationAccess?leaveDuesRegisterReviewQueue(rows,leavePreparationAll):[],[rows,leavePreparationAccess,leavePreparationAll]);
const leavePreparationLabels={prepare:'لم يُعد بيان المستحقات',draft:'مسودة — لدى المدير العام',returned:'معاد من المالية — إجازة معتمدة',director:'بانتظار مراجعة وإحالة المدير العام'};
const leavePreparationStatus=item=>isFinanceReturnedLeaveDues(item.dues)?'معاد من المالية — إجازة معتمدة تحتاج تصحيح المستحقات':leavePreparationLabels[item.phase];
const inheritedDuesIds=new Set(leavePreparationAll.filter(item=>item.dues&&item.leave.leave_dues_admin_approval).map(item=>item.dues.id));
const leavePreparationDetails=item=>{
 const employee=requestEmployeeRecord(item.leave,requestRecordIndex),d=item.leave.data||{};
 return {name:employee?.data?.name||d.employee_snapshot?.name||'—',number:employee?.data?.code||employee?.code||d.employee_snapshot?.code||'—',requestNo:d.document_no||item.leave.code||'—',
  days:item.leave.leave_dues_eligibility?.payable_wage_days??item.leave.leave_dues_eligibility?.paid??(item.dues?.data?.days??null),start:d.start||'',end:d.end||''};
};
const leavePreparationRows=leaveFinanceAccess?leavePreparationAll.filter(item=>{
 if(company&&managerEmployeeCompany(item.leave)!==canonicalCompany(company)||linkedEmployee&&item.leave.data?.employee_id!==linkedEmployee.id)return false;
 const d=leavePreparationDetails(item);
 return searchWords.every(word=>normalizeSearch([d.name,d.number,d.requestNo,managerEmployeeCompany(item.leave),companyDisplayName(item.leave.company),item.dues?.data?.document_no].join(' ')).includes(word));
}).sort((a,b)=>String(b.dues?.updated_at||b.leave.updated_at||'').localeCompare(String(a.dues?.updated_at||a.leave.updated_at||''))):[];
const leaveRegisterReviewRows=module==='leave'&&leavePreparationAccess?leaveRegisterReviewAll.filter(item=>{
 const subject=item.leave||item.dues;
 if(!subject||!requestMatchesCompany(subject,company,requestRecordIndex,companies)||linkedEmployee&&subject.data?.employee_id!==linkedEmployee.id)return false;
 const d=item.leave?leavePreparationDetails(item):leaveFinanceDetails(item.dues);
 return searchWords.every(word=>normalizeSearch([d.name||d.employeeName,d.number||d.employeeNumber,d.requestNo||d.leaveNo,item.dues?.data?.document_no,item.dues?.code,companyDisplayName(subject.company)].join(' ')).includes(word));
}).sort((a,b)=>String(b.dues?.updated_at||b.leave?.updated_at||'').localeCompare(String(a.dues?.updated_at||a.leave?.updated_at||''))):[];
// One register: the financial review queue is joined to its own leave, with
// the existing scope and search filters applied before any action is displayed.
const leaveApprovalFilterLabels={all:'جميع حالات الإجازة',pending:'قيد الاعتماد',approved:'معتمدة',returned:'معادة للمراجعة',historical:'تاريخية',closed:'مرفوضة / ملغاة',verify:'تحتاج ربط'};
const leaveFinancialFilterLabels={all:'جميع حالات المستحقات',prepare:'تحتاج إعداد / استكمال',waiting_leave:'بانتظار اعتماد الإجازة',returned:'معادة من المالية',finance:'محالة للمالية',finance_approved:'معتمدة للصرف',paid:'تم الصرف',verify:'تحتاج مراجعة',historical:'قيد تاريخي',none:'لا يوجد بيان',closed:'مرفوضة / ملغاة'};
const leaveCompactAll=module==='leave'&&!leaveFinancePane?unifyLeaveRegisterRows(displayList,leaveRegisterReviewRows).map(entry=>{
 const parent=entry.leave;
 const related=parent?rows.filter(r=>r.module==='leave_dues'&&r.company===parent.company&&r.data?.leave_id===parent.id&&!r.data?._deleted&&!r.data?._archived):entry.reviewItems.map(item=>item.dues).filter(Boolean);
 return {...entry,approval:leaveRegisterApprovalState(parent),financial:leaveRegisterFinancialStates(parent,entry.reviewItems,related)};
}):[];
const leaveCompactEntries=leaveCompactAll.filter(entry=>(leaveRegisterApprovalFilter==='all'||entry.approval===leaveRegisterApprovalFilter)&&(leaveRegisterFinanceFilter==='all'||entry.financial.includes(leaveRegisterFinanceFilter)));
const leaveCompactReviewState=item=>item.phase==='pending_leave'?'بانتظار اعتماد طلب الإجازة':item.phase==='verify'?'تحتاج مراجعة البيانات أو الربط':leavePreparationStatus(item);
const leaveCompactReviewAction=item=>!['pending_leave','verify'].includes(item.phase)?<button type="button" className="primary" disabled={saving} onClick={()=>openLeavePreparation(item)}>{item.phase==='returned'?'مراجعة المستحقات المعادة':item.dues?'استكمال البيان وإحالته':'إعداد المستحقات'}</button>:item.leave?<button type="button" disabled={saving} onClick={()=>{setLinkedFinance(null);setFormError('');setEdit({...item.leave,data:{...item.leave.data}})}}>فتح طلب الإجازة</button>:<small>راجع مرجع البيان</small>;
const leaveCompactFinancialState=entry=><div className="leave-finance-status-stack">{entry.financial.filter(key=>!entry.reviewItems.some(item=>(item.phase==='returned'?'returned':item.phase==='verify'?'verify':item.phase==='pending_leave'?'waiting_leave':'prepare')===key)).map(key=><span key={key} className={'badge '+(['paid','finance_approved'].includes(key)?'approved':['returned','closed'].includes(key)?'rejected':['prepare','waiting_leave','verify','finance'].includes(key)?'returned':'draft')}>{leaveFinancialFilterLabels[key]}</span>)}{entry.reviewItems.map(item=><div key={item.dues?.id||item.leave?.id} className="leave-review-status"><span className={'badge '+(item.phase==='returned'?'returned':'draft')}>{leaveCompactReviewState(item)}</span>{item.dues?.data?.document_no&&<small dir="ltr">{item.dues.data.document_no}</small>}{item.dues?.data?.dues_approval?.finance_return_reason&&<small className="leave-return-reason">سبب الإعادة: {item.dues.data.dues_approval.finance_return_reason}</small>}</div>)}</div>;
const leaveCompactApprovalText=leave=>!leave?'تحتاج ربط الإجازة':leave.status==='historical_consumed'?'إجازة تاريخية مؤكدة':leave.status==='approved'||leave.status==='paid'?'إجازة معتمدة':leave.data?.return_review?.to===leave.status?'معاد للمراجعة — '+(states[leave.status]||leave.status):['project_manager','projects_director','hr','finance'].includes(leave.status)?'بانتظار '+states[leave.status]:states[leave.status]||leave.status;
const leaveCompactApprovalBadge=leave=><span className={'badge '+(!leave?'returned':['approved','paid','historical_consumed'].includes(leave.status)?'approved':['rejected','cancelled'].includes(leave.status)?'rejected':leave.data?.return_review?.to===leave.status?'returned':'draft')}>{leaveCompactApprovalText(leave)}</span>;
const leaveFinancePendingCount=leaveFinanceStages.finance.length+(module==='leave'?0:leavePreparationRows.length);
function openLeavePreparation(item,salaryBasisOverride=undefined){
 if(!canPrepareLeaveDues)return notify('إعداد المستحقات من اختصاص المدير العام فقط');
 if(isReturnedBalanceSettlement(item.dues))return openLeaveFinanceRecord(item.dues,item.leave);
 if(isFinanceReturnedLeaveDues(item.dues)&&item.dues.data?.annual_claim_no){
  setLinkedFinance(null);setModule('leave_dues');setEdit({company:item.dues.company,requestCompanyFilter:item.dues.company,annualClaimMode:'year',data:{employee_id:item.dues.data.employee_id},annualClaimReview:item.dues});return;
 }
 if(item.dues)return openLeaveFinanceRecord(item.dues,item.leave,salaryBasisOverride);
 setDuesPayment({method:'bank',reference:''});
 setLinkedFinance({kind:'leave_dues',parentId:item.leave.id,salary_basis:salaryBasisOverride,travel_amount:'0',other_amount:'0',deductions:'0',ticket_description:'',other_description:'',deduction_reason:'',payment_note:'',notes:''});
}
function exportLeavePreparation(){
 if(!canPrepareLeaveDues||!leaveFinanceAccess||!permission(user||{},'leave_dues','export'))return;
 const values=[['الشركة الكفيلة','شركة القيد','الموظف','الرقم الوظيفي','رقم طلب الإجازة','بداية الإجازة','نهاية الإجازة','الأيام المؤهلة للمراجعة','صافي بيان المستحقات (ر.س)','الحالة'],...leavePreparationRows.map(item=>{const d=leavePreparationDetails(item);return [companyDisplayName(managerEmployeeCompany(item.leave)),companyDisplayName(item.leave.company),d.name,d.number,d.requestNo,d.start,d.end,d.days??'',item.dues?.data?.net??'',leavePreparationStatus(item)]})];
 const url=URL.createObjectURL(new Blob([workbookBytes(values)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download='مستحقات_إجازات_تحتاج_التجهيز_'+saudiDate()+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function openLeaveFinanceRecord(r,parentOverride=null,salaryBasisOverride=undefined){
 const d=leaveFinanceDetails(r),parent=d.leave||(parentOverride?.module==='leave'&&parentOverride.id===r.data?.leave_id&&parentOverride.company===r.company?parentOverride:null);
 if(!parent)return notify('تعذر فتح طلب الإجازة المرتبط؛ راجع صلاحية الوصول أو بيانات الربط');
 if(canPrepareLeaveDues&&isReturnedBalanceSettlement(r)){
  setLinkedFinance(null);setFinanceDuesEdit(null);setEdit(null);setReturnedBalanceReview({row:r,parent,employeeName:d.employeeName});return;
 }
 setDuesPayment({method:'bank',reference:''});
 setLinkedFinance({kind:'leave_dues',parentId:parent.id,salary_basis:salaryBasisOverride,balanceSettlement:r.data?.source==='balance_settlement',duesId:r.id,settlementYear:r.data?.settlement_year,travel_amount:String(r.data?.travel_amount??0),other_amount:String(r.data?.other_amount??0),deductions:String(r.data?.deductions??0),ticket_description:r.data?.ticket_description||'',other_description:r.data?.other_description||'',deduction_reason:r.data?.deduction_reason||'',payment_note:r.data?.payment_note||'',notes:r.data?.notes||''});
}
function exportLeaveFinanceStage(){
 if(!leaveFinancePane||!permission(user||{},'leave_dues','export'))return;
 const paid=leaveFinanceStage==='paid';
 const values=[['الشركة الكفيلة','شركة القيد','الموظف','الرقم الوظيفي','رقم بيان المستحقات','رقم طلب الإجازة','بداية الإجازة','نهاية الإجازة','الأيام المستحقة','الصافي (ر.س)','الحالة',...(paid?['طريقة الصرف','مرجع الصرف','رقم السند','تاريخ الصرف']:['تاريخ الإحالة / الاعتماد'])],...leaveFinanceRows.map(r=>{const d=leaveFinanceDetails(r);return [companyDisplayName(managerEmployeeCompany(r)),companyDisplayName(r.company),d.employeeName,d.employeeNumber,d.duesNo,d.leaveNo,d.start,d.end,r.data?.days??'',Number(r.data?.net||0),leaveFinanceLabels[leaveFinanceStage],...(paid?[r.data?.payment_method==='bank'?'تحويل بنكي':r.data?.payment_method==='cash'?'نقدًا':'—',r.data?.payment_reference||'',r.data?.payment_receipt_no||'',String(r.data?.paid_at||'').slice(0,10)]:[String((leaveFinanceStage==='approved'?r.data?.dues_approval?.finance_at:r.data?.dues_approval?.finance_notified_at||r.data?.dues_approval?.director_at)||r.updated_at||'').slice(0,10)])]})];
 const url=URL.createObjectURL(new Blob([workbookBytes(values)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const a=document.createElement('a');a.href=url;a.download='مستحقات_الإجازات_'+leaveFinanceStage+'_'+saudiDate()+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const advancePaymentEligible=module==='advances'&&isRequestFinanceActor(user)?list.filter(r=>['approved','finance_approved'].includes(r.status)&&!r.data?._deleted&&Number(r.data?.amount)>0&&rows.some(e=>e.module==='employees'&&e.id===r.data?.employee_id&&!e.data?._archived&&!e.data?._deleted)):[];
const advancePaymentIds=new Set(advancePaymentEligible.map(r=>r.id));
const advancePaymentChecked=advancePaymentEligible.filter(r=>advancePaymentSelected.includes(r.id));
const advanceBulkCandidates=module==='advances'&&user?.role==='admin'?list.filter(r=>!r.data?._deleted&&['draft','project_manager','projects_director','hr','finance'].includes(r.status)):[];
const advanceBulkEligible=advanceBulkCandidates.filter(r=>rows.some(e=>e.module==='employees'&&e.id===r.data?.employee_id&&!e.data?._archived&&!e.data?._deleted));
const advanceBulkBlocked=advanceBulkCandidates.filter(r=>!advanceBulkEligible.some(e=>e.id===r.id));
const advanceBulkIds=new Set(advanceBulkEligible.map(r=>r.id));
const advanceSelected=advanceBulkEligible.filter(r=>advanceBulkSelected.includes(r.id));
async function approveAdvanceBulk(all){
 if(user?.role!=='admin'||saving||module!=='advances')return;
 const selected=all?advanceBulkEligible:advanceSelected;
 if(!selected.length)return notify('لا توجد طلبات مؤهلة للاعتماد');
 const total=selected.reduce((n,r)=>n+Number(r.data.amount||0),0);
 if(!window.confirm('اعتماد '+selected.length+' طلب سلفة بإجمالي '+money(total)+' ر.س؟ الاعتماد الإداري فقط، دون قيد الصرف أو الخصم.'))return;
 setSaving(true);let success=0;const failed=[];
 try{
  for(let offset=0;offset<selected.length;offset+=4){
   await Promise.all(selected.slice(offset,offset+4).map(async row=>{
   try{
    const stages=row.status==='draft'?['draft','projects_director','hr']:row.status==='project_manager'?['project_manager','projects_director','hr']:row.status==='projects_director'?['projects_director','hr']:row.status==='hr'?['hr']:['finance'];
    let revision=row.revision;
    for(const stage of stages){await post({action:'transition',module:'advances',id:row.id,revision,decision:'approve',note:'اعتماد جماعي إداري من المدير العام دون صرف'});revision++;}
    success++;
   }catch(e){failed.push((row.data?.document_no||row.code||row.id)+': '+(e.message||'تعذر الاعتماد'));}
   }));
   notify('اكتمل '+Math.min(offset+4,selected.length)+' من '+selected.length+' طلب · نجح '+success+' · تعذر '+failed.length);
  }
  setAdvanceBulkSelected(selected.filter(r=>failed.some(f=>f.startsWith((r.data?.document_no||r.code||r.id)+':'))).map(r=>r.id));
  notify('تم اعتماد '+success+' من '+selected.length+' طلب. '+(failed.length?'تعذر استكمال '+failed.length+' طلب: '+failed.join(' | '):'لم يُسجل أي صرف.'));
 }finally{try{await refresh()}finally{setSaving(false)}}
}
const name=id=>rows.find(r=>r.id===id)?.data.name||'غير متاح';
const requestEmployeeName=row=>{
 const d=row?.data||{},id=d.employee_id;
 const current=rows.find(r=>r.module==='employees'&&r.id===id)?.data?.name;
 const snapshot=d.employee_snapshot;
 const historical=snapshot&&(!snapshot.employee_id||snapshot.employee_id===id)?snapshot.name:null;
 return [current,historical,d.employee_name].find(v=>typeof v==='string'&&v.trim())||'غير متاح';
};
const registerDisplay=(row,f)=>{if(f.key==='employment_status'&&['inactive','غير نشط'].includes(String(employeeRegisterRead(row,'employment_status')||'').trim()))return 'غير نشط';if(f.key==='employment_status'&&hasSalaryHold(row))return 'إيقاف الراتب';if(f.key==='employment_status'&&row.data?.deferred_inactive?.effective_date>today)return 'نشط — غير نشط ابتداءً من '+row.data.deferred_inactive.effective_date;if(f.key==='hire_date')return row.data?.hire_date||'غير مسجل';if(f.key==='job')return normalizedJobTitle(row.data?.job||row.data?.job_title)||'—';if(['iqama_expiry','health_insurance_expiry'].includes(f.key))return row.data?.[f.key]||'غير مسجل';if(f.key==='contract_expiry'&&row.data?.contract_expiry_mode!=='manual')return nextContractExpiry(row.data?.contract_start||row.data?.hire_date,today)||'—';const value=employeeRegisterRead(row,f.key);if(f.key==='working_company')return value||'—';if(f.key==='current_leave')return typeof value==='number'&&Number.isFinite(value)?value.toFixed(2):value||'أكمل تاريخ التعيين';if(f.key==='sponsorship')return ['على الكفالة','خارج الكفالة'].includes(value)?value:'غير محددة';const original=modules.employees.fields.find(x=>x.key===f.key);return original&&enumOptions[original.type]?(enumOptions[original.type].find(o=>o[0]===value)?.[1]||'—'):value===0?'0':value||'—';};
// Imported historical forms may contain nested employee/manager objects; React cannot render objects as text.
const safeRecordText=value=>{
 if(value===null||value===undefined||value==='')return '—';
 if(typeof value==='string'||typeof value==='number')return String(value);
 if(typeof value==='boolean')return value?'نعم':'لا';
 if(Array.isArray(value))return value.map(safeRecordText).filter(x=>x!=='—').join('، ')||'—';
 if(typeof value==='object')return safeRecordText(value.name??value.display_name??value.label??value.code??value.email??value.id??'—');
 return '—';
};
const display=(row,f)=>{
 const data=row?.data||{};
 if(row.module==='projects'){
  const value=projectRegisterValue(row,f.key,rows,members);
  return f.key==='monthly_salary_total'?money(value)+' ر.س':safeRecordText(value);
 }
 if(row.module==='leave'&&f.key==='leave_payment'&&data.annual_balance_pending)return 'بانتظار استكمال رصيد الإجازة';
 if(row.module==='leave'&&f.key==='leave_payment'&&isFullyPaidLeave(data.leave_type))return 'مدفوعة بالكامل';
 if(row.module==='leave'&&f.key==='leave_payment'&&data.leave_type==='annual'&&data.leave_payment==='mixed')return 'مدفوعة جزئيًا';
 if(f.key==='deduction_type')return deductionTypeLabel(data[f.key]);
 if(f.type==='employee'&&f.key==='employee_id')return requestEmployeeName(row);
 if(relationModules[f.type])return name(data[f.key]);
 if(f.type==='number')return money(data[f.key]);
 if(enumOptions[f.type])return enumOptions[f.type].find(o=>o[0]===data[f.key])?.[1]||'—';
 return safeRecordText(data[f.key]);
};
const title=row=>row.data.name||(row.data.employee_id?requestEmployeeName(row):row.data.reference||row.code||modules[row.module]?.singular||'سجل');
const leaveVisibleDateKeys=new Set(['request_date','start','end']);
const leaveHiddenKeys=new Set(['last_work_day','last_return','ticket_due_date','expected_return','holiday_dates']);
const fieldsFor=spec?spec.fields.filter(f=>f.type!=='internal'&&(module!=='projects'||!['latitude','longitude','radius'].includes(f.key))&&!(module==='employees'&&(f.key==='document_no'||!permission(user||{},'salary_data','view')&&[...employeeFinanceKeys,'bank','iban'].includes(f.key)))&&(module!=='leave'||(!leaveHiddenKeys.has(f.key)&&(f.type!=='date'||leaveVisibleDateKeys.has(f.key))))&&(module!=='employees'||!restrictedEmployeeForm||managerEmployeeFieldVisible(f.key))):[];
const hrFinanceRegisterView=module==='employees'&&wideHrEmployeeForm&&user?.hr_employee_finance_view===true&&Boolean(edit?.id)&&edit?.hr_employee_finance_summary!=null;
const employeeEditorFields=module==='employees'?groupedEmployeeEditorFields(hrFinanceRegisterView?[...fieldsFor.filter(f=>!hrEmployeeFinanceFields.some(x=>x.key===f.key)),...hrEmployeeFinanceFields]:fieldsFor):fieldsFor.filter(f=>module!=='company_profiles'||!companyPaperFieldKeys.includes(f.key));
async function saveFirstYearLeavePolicy(employee,policy){
 if(saving||!employee?.can_set_first_year_leave_policy||!['allow_early','after_year'].includes(policy))return;
 const status=employee.employee_leave_summary||firstYearLeaveStatus(employee.data||{},today);
 if(!status.firstYear||status.policy===policy)return;
 const message=policy==='allow_early'?'السماح للموظف '+(employee.data?.name||'')+' باستخدام رصيده المكتسب قبل إكمال السنة؟ لا يصدر اعتماد إجازة تلقائيًا.':'تأجيل استخدام الرصيد المكتسب للموظف '+(employee.data?.name||'')+' حتى '+status.anniversary+'؟ لن تُلغى إجازة سبق اعتمادها.';
 if(!window.confirm(message))return;
 setSaving(true);try{const result=await post({action:'set_first_year_leave_policy',module:'employees',id:employee.id,revision:employee.revision,policy});setEdit(current=>current?.id===employee.id&&current.revision===employee.revision?{...current,revision:result.revision??current.revision,employee_leave_summary:{...status,policy},data:{...current.data,first_year_leave_policy:policy}}:current);await refresh();notify('تم حفظ قرار استخدام إجازة السنة الأولى دون تعديل الرصيد.');}catch(error){notify(error.message||'تعذر حفظ القرار')}finally{setSaving(false)}
}
const firstYearPolicyControl=employee=>{
 if(!employee)return '—';
 const s=employee.employee_leave_summary||firstYearLeaveStatus(employee.data||{},today);
 if(!s.anniversary)return 'تاريخ التعيين غير مسجل';
 if(!s.firstYear)return 'أكمل السنة الأولى';
 if(!employee.can_set_first_year_leave_policy)return <span title={'تاريخ إكمال السنة: '+s.anniversary}>{s.policy==='allow_early'?'مسموح قبل السنة':'بعد إكمال السنة'}</span>;
 return <label style={{display:'inline-flex',alignItems:'center',gap:4,whiteSpace:'nowrap'}}><select aria-label={'استخدام إجازة السنة الأولى — '+(employee.data?.name||'')} disabled={saving} value={s.policy} onChange={e=>saveFirstYearLeavePolicy(employee,e.target.value)}><option value="after_year">بعد إكمال السنة</option><option value="allow_early">السماح الآن</option></select><small title="تاريخ إكمال السنة الأولى">{s.anniversary}</small></label>;
};
const leaveBalanceFor=(employeeId,companyName,request=null)=>{
 // The immutable employee id follows the employee after a company transfer.
 const employee=rows.find(x=>x.module==='employees'&&x.id===employeeId);
 const stored=request?.id?rows.find(x=>x.module==='leave'&&x.id===request.id):null;
 const history=rows.filter(x=>x.module==='leave'&&['approved','historical_consumed'].includes(x.status)&&!x.data?._deleted&&x.data?.employee_id===employeeId);
 const current=employee?.employee_leave_summary||stored?.employee_leave_summary||(employee?employeeLeaveBalanceSummary(employee.data,history,today):null);
 if(!current)return {entitled:null,used:null,remaining:null,before:null,after:null,request_entitled:null,request_used:null,reason:'بيانات الموظف غير متاحة'};
 const incomplete=current.complete===false&&!current.entitled;
 const base={...current,...(incomplete?{entitled:null,remaining:null}:{}),before:incomplete?null:current.remaining,after:incomplete?null:current.remaining,request_entitled:incomplete?null:current.entitled,request_used:current.used,request_asOf:current.asOf,reason:current.complete===false?'تاريخ المباشرة الفعلي غير مسجل — الرصيد الافتتاحي المؤكد فقط إن وجد':''};
 if(!request)return base;
 const unchanged=stored&&['start','end','days','leave_type','leave_payment','paid_days','unpaid_days','balance_deducted','employee_id'].every(k=>String(stored.data?.[k]??'')===String(request[k]??''));
 const historical=unchanged&&stored?.leave_request_balance?stored.leave_request_balance:employee?leaveRequestBalanceSummary(employee.data,{id:request.id,status:stored?.status,data:request},history,today):null;
 if(!historical)return {...base,before:null,after:null,request_entitled:null,request_used:null,request_asOf:null,reason:'تاريخ الإجازة أو بيانات المباشرة غير متاحة'};
 return {...base,before:historical.before,after:historical.after,request_entitled:historical.entitled,request_used:historical.used,request_asOf:historical.asOf,request_charge:historical.charge,reason:historical.reason};
};
const leaveDaysText=value=>value==null||!Number.isFinite(Number(value))?'غير متاح':Number(value).toFixed(2)+' يوم';
const automaticLeaveSplit=(data,employeeId,companyName)=>{
 const total=Math.max(0,Math.trunc(Number(data?.days||0)));
 if(data?.leave_type!=='annual')return null;
 if(data.leave_payment==='unpaid')return {leave_payment:'unpaid',unpaid_days:String(total),paid_days:0,balance_deducted:false};
 if(data.leave_payment==='mixed'){const unpaid=Math.max(0,Math.min(total,Number(data.unpaid_days||0)));return {leave_payment:'mixed',unpaid_days:String(unpaid),paid_days:total-unpaid,balance_deducted:total>unpaid};}
 if(data.leave_payment!=='paid')return null;
 return {leave_payment:'paid',unpaid_days:'0',paid_days:total,balance_deducted:true};
};
// Keep the email stored for approval routing, but display the assigned manager's name.
const projectManagerName=(row,displayFallback=true)=>{
 const email=String(row.data?.manager_email||'').trim().toLowerCase();
 const member=members.find(m=>String(m.email||'').trim().toLowerCase()===email);
 const manager=rows.find(r=>r.module==='project_managers'&&r.company===row.company&&!r.data?._deleted&&!r.data?._archived&&String(r.data?.email||'').trim().toLowerCase()===email);
 return managerAccountDisplayName(member,rows,row.data?.manager_name||manager?.data?.name)||(displayFallback?(email?'بحاجة لمراجعة':'غير معيّن'):'');
};
const projectRegisterFields=module==='projects'?projectRegisterBaseFields.filter(f=>!['latitude','longitude','radius'].includes(f.key)&&(f.key!=='monthly_salary_total'||['admin','hr','finance'].includes(user?.role))):module==='office_rents'?[...fieldsFor,{key:'remaining_amount',label:'المبلغ المتبقي (ريال)',type:'number'}]:fieldsFor;
const tableFields=module==='employees'?[...employeeRegisterFields.filter(f=>f.key!=='project_manager_name').sort((a,b)=>{const order=['working_company','code','name','hire_date','entitled_leave','used_leave','current_leave','first_year_leave_policy'];order.push('ticket_entitled','ticket_used','ticket_remaining');const rank=k=>order.includes(k)?order.indexOf(k):order.length;return rank(a.key)-rank(b.key)}),...spec.fields.filter(f=>['iqama_expiry','health_insurance_expiry','contract_expiry','notes'].includes(f.key))].filter(f=>(!employeeFinanceKeys.includes(f.key)||employeeFinanceVisible)&&(!managerEmployeeRole||managerEmployeeFieldVisible(f.key))):module==='office_rents'?projectRegisterFields.filter(f=>['name','contract_no','lessor','start','end','due_date','annual_amount','paid_amount','remaining_amount','payment_date'].includes(f.key)):module==='leave_dues'?[{key:'salary_basis',label:'راتب الاحتساب',type:'number'},{key:'days',label:'أيام الاستحقاق',type:'number'},{key:'travel_amount',label:'قيمة التذكرة',type:'number'},{key:'net',label:'صافي المستحق',type:'number'}].filter(f=>f.key==='days'||permission(user||{},'salary_data','view')):projectRegisterFields.slice(0,module==='projects'?11:7);
// Payroll previews use the imported employee source of truth. A preview is not a paid or approved payroll.
const financeSponsorDisplay=financeWorkspaceAccess(user,permission);
const ksaMonth=new Date(Date.now()+3*3600000).toISOString().slice(0,7);
const canGeneratePayroll=canGenerateMonthlyPayroll(user,permission);
const generationCompanies=canGeneratePayroll?payrollGenerationCompanies(user):[];
const generationCompany=financeSponsorDisplay?payrollGenerationCompany:payrollCompany;
const generationAvailable=canGeneratePayroll&&payrollGenerationTargetAvailable({company:generationCompany,month:payrollMonth,currentMonth:ksaMonth,batches:rows,authorizedCompanies:generationCompanies});
const financeDisplayCompany=row=>financeSponsorDisplay?financeSponsoringCompany(row,permittedRead(user||{},'employees')?employeeById.get(row.data?.employee_id):null):financePayrollCompany(row);
const financeSelectedCompany=row=>!financeSponsorDisplay||financeCompanyMatches(row,payrollCompany,financeDisplayCompany);
const payrollCompanies=[...new Set((financeSponsorDisplay?rows.filter(r=>r.module==='payroll'&&r.data?.month===payrollMonth&&!r.data?._deleted&&!r.data?._archived&&!r.data?.excluded).map(financeDisplayCompany).concat(rows.filter(r=>r.module==='settlements'&&!r.data?._deleted&&!r.data?._archived).map(r=>canonicalCompany(r.company))):rows.filter(r=>r.module==='payroll_batches'||r.module==='employees'&&r.in_manager_register!==false&&r.assigned_payroll_visible!==false).map(r=>canonicalCompany(r.module==='employees'?r.data.working_company:'')||canonicalCompany(r.company))).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
const paidEmployeeIds=useMemo(()=>new Set(approvedPaidLeaves(rows,payrollMonth).map(r=>r.data.employee_id)),[rows,payrollMonth]);
const payrollEmployees=rows.filter(r=>r.module==='employees'&&r.in_manager_register!==false&&r.assigned_payroll_visible!==false&&(payrollCompany==='__all__'||(financeSponsorDisplay?employeeSponsorshipCompany(r,companies):canonicalCompany(r.data?.working_company||r.company))===payrollCompany)&&eligibleForPayroll(r,paidEmployeeIds,rows,payrollMonth));
const canReviewUnassignedPayroll=Boolean(user&&!assignedEmployeeScopeRequired(user)&&!['project_manager','employee'].includes(user.role)&&permittedRead(user,'employees')&&permittedRead(user,'payroll')&&permittedRead(user,'payroll_batches')&&permission(user,'salary_data','view'));
const unassignedPayrollRows=canReviewUnassignedPayroll?payrollUnassignedReviewRows(payrollEmployees,rows,payrollMonth):[];
const unassignedPayrollFiltered=unassignedPayrollRows.filter(({employee,company})=>payrollEmployeeMatches({...employee,data:{...employee.data,project_name:[employee.data?.project_name,company].filter(Boolean).join(' ')}},unassignedPayrollSearch));
const payrollNumber=(...values)=>{const item=values.find(v=>v!==undefined&&v!==null&&String(v).trim()!=='');const n=Number(item??0);return Number.isFinite(n)?n:0};
const payrollEntries=payrollEmployees.map(emp=>{
 const d=emp.data||{};
 const matched=rows.filter(r=>r.module==='payroll'&&r.data?.employee_id===emp.id&&r.data?.month===payrollMonth&&!r.data.excluded&&!r.data._deleted&&canonicalCompany(r.company)===(canonicalCompany(d.working_company)||canonicalCompany(emp.company))).sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||'')))[0];
 const p=matched?.data||{};
 const base=payrollNumber(d.basic,d.basic_salary);
 const housing=payrollNumber(d.housing,d.housing_allowance);
 const transport=payrollNumber(d.transport,d.transport_allowance);
 const gross=payrollNumber(d.salary,d.total_monthly_salary,base+housing+transport);
 const bonus=payrollNumber(p.bonus)+payrollNumber(p.extra_allowance);
 const deductions=payrollNumber(p.absence_deduction)+payrollNumber(p.advance_deduction)+payrollNumber(p.deductions)+payrollNumber(p.scheduled_deduction);
 const net=matched&&p.net!==undefined?Number(p.net):Math.round((gross+bonus+payrollNumber(p.overtime)-deductions)*100)/100;
 const status=String(d.employment_status||d.employee_status||'');
 return {id:emp.id,company:canonicalCompany(d.working_company)||canonicalCompany(emp.company),code:String(d.code||d.employee_number||emp.code||''),name:String(d.name||d.employee_name||''),status:status==='active'||status==='علي راس العمل'?'على رأس العمل':status==='inactive'||status==='موقوف'?'غير نشط':status||'غير محدد',base,housing,transport,gross,bonus,deductions,net,record:matched,payment:p.method||d.payment_method||'',cash:matched?payrollNumber(p.cash_amount):null,bank:matched?payrollNumber(p.bank_amount):null};
});
const payrollSums=payrollEntries.reduce((x,e)=>({count:x.count+1,base:x.base+e.base,housing:x.housing+e.housing,transport:x.transport+e.transport,gross:x.gross+e.gross,bonus:x.bonus+e.bonus,deductions:x.deductions+e.deductions,net:x.net+e.net,existing:x.existing+(e.record?1:0),cash:x.cash+(e.cash||0),bank:x.bank+(e.bank||0),approved:x.approved+(e.record?.status==='approved'?1:0)}),{count:0,base:0,housing:0,transport:0,gross:0,bonus:0,deductions:0,net:0,existing:0,cash:0,bank:0,approved:0});

function payrollNetDraft(d,gross,basic){
 const overtime=Math.round(Number(d.overtime_hours||0)*(gross*0.65/30/8*1.5)*100)/100;
 return Math.round((gross+Number(d.bonus||0)+Number(d.extra_allowance||0)+overtime-Number(d.absence_deduction||0)-Number(d.advance_deduction||0)-Number(d.deductions||0)-Number(d.scheduled_deduction||0))*100)/100;
}
function startPayrollReview(e){
 if(!canWrite(user?.role,'payroll')||!permission(user||{},'payroll','edit')){notify('ليس لديك صلاحية التعديل');return;}
 if(e.record&&e.record.status!=='draft'){notify('أعد المسير إلى المسودة أولاً');return;}
 const p=e.record?.data||{};
 setPayrollEdit({id:e.record?.id,revision:e.record?.revision,company:e.company,name:e.name,code:e.code,gross:e.gross,basic:e.base,
 data:{employee_id:e.id,month:payrollMonth,bonus:p.bonus??0,extra_allowance:p.extra_allowance??0,overtime_hours:p.overtime_hours??0,absence_days:p.absence_days??0,absence_deduction:p.absence_deduction??0,advance_deduction:p.advance_deduction??0,deductions:p.deductions??0,cash_amount:p.cash_amount??0,bank_amount:p.bank_amount??e.net,method:p.method??'bank',notes:p.notes??''}});
}
async function savePayrollReview(ev){
 ev.preventDefault();const e=payrollEdit;if(!e)return;
 const d=e.data,net=payrollNetDraft(d,e.gross,e.basic),cash=Number(d.cash_amount),bank=Number(d.bank_amount),cents=n=>Math.round(n*100);
 if(!Number.isFinite(net)||net<0||!Number.isFinite(cash)||!Number.isFinite(bank)||cash<0||bank<0||cents(cash)+cents(bank)!==cents(net)){notify('مجموع الكاش والتحويل يجب أن يساوي صافي الراتب');return;}
 setSaving(true);try{
 await post({action:'save',module:'payroll',company:e.company,...(e.id?{id:e.id,revision:e.revision}:{}),data:{...d,method:cash>0&&bank>0?'mixed':cash>0?'cash':'bank'}});
 setPayrollEdit(null);notify('تم حفظ المسير للمراجعة');await refresh();
 }catch(err){notify(err.message)}finally{setSaving(false)}
}
async function changePayrollApproval(e,decision='approve'){
 if(!e.record||!permission(user||{},'payroll','approve'))return;
 const s=e.record.status;
 if(!['draft','hr','finance'].includes(s)||user.role!=='admin'&&((s==='draft'&&!permittedWrite(user||{},'payroll'))||(s!=='draft'&&s!==user.role))){notify('هذه المرحلة ليست ضمن صلاحياتك');return;}
 let note='';
 if(decision==='return'){note=await askComment('سبب إعادة المسير للتعديل:')||'';if(!note.trim())return;}
 if(decision==='approve'&&s==='finance'&&!window.confirm('اعتماد مستحق راتب الموظف للصرف؟ لا تُنفذ حوالة بنكية تلقائيًا.'))return;
 setSaving(true);try{await post({action:'transition',module:'payroll',id:e.record.id,revision:e.record.revision,decision,note});notify(decision==='return'?'تمت إعادة المسير للمراجعة':s==='finance'?'تم اعتماد مستحق الراتب':'تم إرسال المسير للمرحلة التالية');await refresh();}catch(err){notify(err.message)}finally{setSaving(false)}
}

function exportPayrollPreview(){
 const headers=['الشركة','الرقم الوظيفي','اسم الموظف','حالة الموظف','الراتب الأساسي','بدل السكن','بدل النقل','إجمالي الأجر','مكافآت وبدلات إضافية مسجلة','الخصومات المسجلة','صافي الاستحقاق','صرف كاش','تحويل بنكي','طريقة الصرف','شهر المسير','حالة مسير الموظف'];
 const data=payrollEntries.map(e=>[e.company,e.code,e.name,e.status,e.base,e.housing,e.transport,e.gross,e.bonus,e.deductions,e.net,e.cash??'',e.bank??'',e.payment,payrollMonth,e.record?(states[e.record.status]||e.record.status):'مبدئي غير معتمد']);
 const bytes=workbookBytes([headers,...data]);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download='مسير-الرواتب-'+(payrollCompany==='__all__'?'جميع-الشركات':payrollCompany)+'-'+payrollMonth+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
const payrollSyncVersion=useMemo(()=>rows.filter(r=>['employees','payroll','payroll_batches'].includes(r.module)).map(r=>r.id+'@'+(r.revision??r.updated_at)).join('|'),[rows]);
const cycleBatches=useMemo(()=>rows.filter(r=>r.module==='payroll_batches'&&r.data?.month===payrollMonth&&(financeSponsorDisplay||payrollCompany==='__all__'||r.company===payrollCompany)).sort((a,b)=>a.company.localeCompare(b.company,'ar')),[rows,payrollMonth,payrollCompany,financeSponsorDisplay]);
const visibleCycleBatches=cycleBatches.filter(b=>financeWorkspaceAccess(user,permission)||payrollStage==='__all__'||b.status===payrollStage);
const visibleCycleIds=new Set(visibleCycleBatches.map(b=>b.id));
const cycleBatchIds=useMemo(()=>new Set(cycleBatches.map(r=>r.id)),[cycleBatches]);
const cycleBatchById=useMemo(()=>new Map(cycleBatches.map(b=>[b.id,b])),[cycleBatches]);
const scopedManagerPayroll=Boolean(user&&(user.role==='project_manager'||restrictedDirectorPayroll(user)));
const cyclePayroll=useMemo(()=>rows.filter(r=>r.module==='payroll'&&!r.payroll_return_hold&&(user?.role!=='project_manager'&&!restrictedDirectorPayroll(user)||r.assigned_for_review===true)&&cycleBatchIds.has(r.data?.batch_id)).sort((a,b)=>a.company.localeCompare(b.company,'ar')||String(a.data?.employee_name||'').localeCompare(String(b.data?.employee_name||''),'ar')),[rows,user,cycleBatchIds]);
const heldPayrollEmployees=rows.filter(r=>r.module==='employees'&&!r.data?._deleted&&!r.data?._archived&&r.in_manager_register!==false&&r.assigned_payroll_visible!==false&&(payrollCompany==='__all__'||canonicalCompany(r.data?.working_company||r.company)===payrollCompany)&&payrollReturnHoldForMonth(r.payroll_return_hold,payrollMonth)&&!cyclePayroll.some(p=>p.data?.employee_id===r.id&&(p.status==='paid'||p.data?.paid_at||cycleBatches.some(b=>b.id===p.data?.batch_id&&b.status==='paid'))));
const payrollEligibilityByEmployee=new Map(cyclePayroll.filter(r=>typeof r.payroll_employee_eligible==='boolean').map(r=>[r.data.employee_id,r.payroll_employee_eligible]));
const payrollEmployeeIsActive=id=>payrollEligibilityByEmployee.has(id)?payrollEligibilityByEmployee.get(id):eligibleForPayroll(employeeById.get(id),paidEmployeeIds,rows,payrollMonth);
const cycleRowShouldShow=row=>{const batch=cycleBatchById.get(row.data?.batch_id);return !row.data?._deleted&&(batch?.status==='draft'||!row.data?.excluded)&&(batch?.status==='paid'||payrollEmployeeIsActive(row.data?.employee_id))};
const cycleRowIncluded=row=>!row.data?.excluded&&!row.data?._deleted&&cycleRowShouldShow(row);
const visibleCyclePayroll=cyclePayroll.filter(r=>visibleCycleIds.has(r.data?.batch_id)&&cycleRowIncluded(r));

const manualStatusReviewPayroll=cyclePayroll.filter(r=>!individualFinanceReserved(r)&&r.payroll_status_review_pending===true&&r.payroll_employee_eligible!==true&&!r.data._deleted&&!r.data._archived&&!r.data.excluded&&!r.data.paid_at&&cycleBatches.some(b=>b.id===r.data.batch_id&&b.status!=='paid'));
const cycleBatchFor=row=>cycleBatchById.get(row.data?.batch_id);
const cycleMonthlyEditKeys=managerPayrollMonthlyEditKeys(user,permission);
const cycleFullPrepEdit=Boolean(user&&!restrictedDirectorPayroll(user)&&['admin','administrative_assistant','projects_director'].includes(user.role)&&permission(user,'payroll','edit')&&permission(user,'cost_changes','edit'));
const cycleEditCurrentRow=cycleEdit&&rows.find(r=>r.module==='payroll'&&r.id===cycleEdit.row_id);
const cycleEditHandoffLocked=Boolean(cycleEdit&&(cycleEditCurrentRow?.data?.individual_finance_approved_at||(cycleEdit.monthlyOnly?!cycleManagerInputsOpen(cycleEditCurrentRow):managerPayrollHandoffLocked(cycleEditCurrentRow||{data:cycleEdit.data},user,permission))));
const registerAmounts=row=>payrollRegisterAmounts(projectedPayrollRow(row,cycleBatchFor(row)),cycleBatchFor(row));
const registerIdentity=row=>payrollRegisterIdentity(row,cycleBatchFor(row),employeeById.get(row.data?.employee_id));
const registerPaymentState=row=>{const a=registerAmounts(row);return a.excluded?'مستبعد':a.paid?(row.data.individual_payment?'تم الصرف فرديًا':'تم الصرف'):a.paidAmount>0?'صرف جزئي':'لم يصرف';};
const cycleIndividualSent=row=>Boolean(row.data?.individual_finance_sent_at)&&Number(row.data.individual_finance_revision)===Number(row.revision);
const cycleIndividualFinanceApproved=row=>Boolean(row.data?.individual_finance_approved_at)&&Number(row.data.individual_finance_approved_revision)===Number(row.revision);
const cycleBatchFinanceApproved=b=>b.status==='finance_approved'&&Boolean(b.data?.finance_approved_at)&&Number(b.data.finance_approved_revision)===Number(b.revision);
const cycleIndividualOpen=row=>individualPayrollOpen(cycleBatchFor(row));
const individualFinanceQueue=cyclePayroll.filter(row=>!row.data.excluded&&!row.data._deleted&&!row.data._archived&&!row.data.paid_at&&row.status!=='paid'&&cycleIndividualOpen(row)&&individualFinanceReserved(row));
const fullPayrollPreparation=Boolean(user&&!scopedManagerPayroll&&['admin','administrative_assistant','projects_director'].includes(user.role)&&permission(user,'payroll','edit')&&permission(user,'payroll_batches','view')&&permission(user,'cost_changes','edit'));
const canAddMissingPayroll=fullPayrollPreparation&&permission(user,'payroll','create')&&permission(user,'payroll_batches','edit')&&permission(user,'employees','view')&&permission(user,'salary_data','view')&&permission(user,'payroll','view');
const missingPayrollFiltered=missingPayrollRows.filter(row=>normalizeSearch([row.employee_name,row.employee_number,row.company,row.job,row.project,row.manager].join(' ')).includes(normalizeSearch(missingPayrollSearch)));
const missingPayrollReady=missingPayrollRows.filter(row=>row.can_add);
const missingPayrollSelectedIds=new Set(missingPayrollSelected);
const missingPayrollPicked=missingPayrollReady.filter(row=>missingPayrollSelectedIds.has(row.employee_id));
const generalProjectsPayrollApproval=Boolean(user&&['admin','projects_director'].includes(user.role)&&!restrictedDirectorPayroll(user)&&permission(user,'payroll','approve')&&permission(user,'payroll_batches','approve'));
const individualProjectsQueue=cyclePayroll.filter(row=>!row.data.excluded&&!row.data._deleted&&!row.data._archived&&!row.data.paid_at&&cycleIndividualOpen(row)&&row.data.manager_projects_sent_at&&!row.data.individual_finance_sent_at&&!row.data.individual_finance_approved_at&&(generalProjectsPayrollApproval||row.assigned_for_review===true));
const financeAttendanceByEmployee=useMemo(()=>{const index=new Map();for(const r of rows)if(['employees','leave','returns','work_suspensions'].includes(r.module)){const id=r.module==='employees'?r.id:r.data?.employee_id;if(!id)continue;if(!index.has(id))index.set(id,[]);index.get(id).push(r);}return index;},[rows]);
const financeRowAllowed=row=>financeHandoffActive(row,employeeById.get(row.data.employee_id),paidEmployeeIds,financeAttendanceByEmployee.get(row.data.employee_id)||[],payrollMonth,true)&&payrollEmployeeIsActive(row.data.employee_id);
const administrativeStagedPayroll=cyclePayroll.filter(row=>projectsBasketApproved(row,cycleBatchFor(row))&&(generalProjectsPayrollApproval||row.assigned_for_review===true));
const projectQueuePartition=partitionProjectsReviewQueues({submitted:individualProjectsQueue,staged:administrativeStagedPayroll,isFinanceEligible:financeRowAllowed});
const approvedPayrollBasket=projectQueuePartition.basket;
const basketStateFor=row=>{const state=projectsBasketState(row,cycleBatchFor(row));return state&&financeRowAllowed(row)?state:'blocked';};
const approvedBasketIds=new Set(approvedPayrollBasket.map(r=>r.id));
const basketIncludes=row=>approvedBasketIds.has(row.id);
const unifiedPayrollBasket=cyclePayroll.filter(basketIncludes);
const basketIds=new Set(unifiedPayrollBasket.map(row=>row.id));
const pendingManagerApprovals=projectQueuePartition.pending;
const heldProjectsPayroll=projectQueuePartition.held.filter(row=>visibleCycleIds.has(row.data.batch_id));
const basketVisible=unifiedPayrollBasket.filter(row=>visibleCycleIds.has(row.data.batch_id));
const payrollOwnerFor=row=>String(row.current_employee_manager_email||employeeById.get(row.data.employee_id)?.current_employee_manager_email||row.current_project_manager_email||'').trim().toLowerCase();
const payrollSenderFor=row=>String(row.data.manager_projects_sent_by||payrollOwnerFor(row)||'').trim().toLowerCase();
const basketManagerLabelCache=useMemo(()=>new Map(),[rows,members]);
const basketManagerName=row=>{const sender=payrollSenderFor(row);if(!sender)return 'مراجعة مباشرة · غير مخصص';const key=JSON.stringify([sender,row.current_employee_manager_name||'',row.company]);if(!basketManagerLabelCache.has(key))basketManagerLabelCache.set(key,managerDisplayLabel(sender,rows,row.current_employee_manager_name||'',row.company,members));return basketManagerLabelCache.get(key);};
const payrollRoster=generalProjectsPayrollApproval?members.filter(m=>isAuthorizedProjectManagerAccount(m,magdiProjectManagerName)&&m.email).map(m=>({id:m.email,email:m.email,name:managerAccountDisplayName(m,rows,isMagdiGeneralManagerAccount(m)?magdiProjectManagerName:'')||'مدير مشروع'})):[];
if(generalProjectsPayrollApproval)for(const p of preferredProjectManagers)if(!payrollRoster.some(m=>preferredManagerForName(m.name)?.id===p.id))payrollRoster.push({id:p.id,email:'',name:p.name+' (دون طلبات)'});
const payrollRosterEmails=new Set(payrollRoster.map(m=>String(m.email||'').trim().toLowerCase()).filter(Boolean));
const managerOverview=payrollManagerOverview({roster:payrollRoster,pending:pendingManagerApprovals.filter(row=>visibleCycleIds.has(row.data.batch_id)),basket:basketVisible,held:heldProjectsPayroll,waiting:generalProjectsPayrollApproval?visibleCyclePayroll.filter(row=>!projectQueuePartition.stagedIds.has(row.id)&&!row.data.manager_projects_sent_at&&!payrollReviewClosed(row,cycleBatchFor(row))):[],ownerFor:payrollOwnerFor,waitingOwnerFor:row=>payrollWaitingOwner(row,employeeById.get(row.data.employee_id),payrollRosterEmails)});
const managerWaitingIds=managerWaitingPayrollIds(managerOverview);
const financeBasketVisible=individualFinanceQueue.filter(row=>visibleCycleIds.has(row.data.batch_id)&&financeRowAllowed(row)).filter(financeSelectedCompany);
// Held and inactive handoffs remain in historical records, never the payment queue.
const financeUnifiedRows=financeBasketVisible;
const financeNoticeBatchMap=new Map(rows.filter(r=>r.module==='payroll_batches'&&r.data?.month===payrollMonth).map(r=>[r.id,r]));
const financeNoticeRows=rows.filter(r=>r.module==='payroll'&&r.data?.month===payrollMonth&&individualPayrollOpen(financeNoticeBatchMap.get(r.data.batch_id))&&(financeNoticePending(r)||financeNoticeConfirmed(r)));
const financeNoticePendingRows=financeNoticeRows.filter(financeNoticePending);
const financePaidVisible=cyclePayroll.filter(row=>visibleCycleIds.has(row.data?.batch_id)&&row.data?.paid_at&&cycleBatchFor(row)?.status==='paid'&&!row.data.excluded&&!row.data._archived&&!row.data._deleted&&financeSelectedCompany(row));
// Payment evidence is historical and must not be restricted by the current execution queue or batch stage.
const financeHistoryRows=financeWorkspaceAccess(user,permission)?rows.filter(row=>row.module==='payroll'&&row.data?.month===payrollMonth&&!row.data.excluded&&!row.data._archived&&!row.data._deleted&&financeSelectedCompany(row)&&(financeChannelProof(row,'bank')||financeChannelProof(row,'cash'))):[];
const showOwnManagerPayroll=ownManagerPayrollWorkspace(user,permission);
const ownManagerPayroll=showOwnManagerPayroll?ownManagerPayrollRows(visibleCyclePayroll,cycleBatchFor,user):{review:[],history:[]};
const ownManagerReviewIds=new Set(ownManagerPayroll.review.map(row=>row.id));
const ownManagerReviewFiltered=filterPayrollRegister(ownManagerPayroll.review,payrollOwnManagerSearch,registerIdentity,normalizeSearch);
const ownManagerHistoryFiltered=filterPayrollRegister(ownManagerPayroll.history,payrollOwnManagerSearch,registerIdentity,normalizeSearch);
const returnedManagerPayroll=visibleCyclePayroll.filter(row=>!ownManagerReviewIds.has(row.id)&&!managerWaitingIds.has(row.id)&&row.data.manager_projects_returned_at&&!row.data.manager_projects_sent_at&&!payrollReviewClosed(row,cycleBatchFor(row)));
// Assigned waiting salaries are shown directly under their manager; keep unlinked and historical rows in the register.
const queuedPayrollIds=new Set([...individualProjectsQueue,...administrativeStagedPayroll,...individualFinanceQueue].map(row=>row.id));
const reviewRegisterRows=visibleCyclePayroll.filter(row=>!queuedPayrollIds.has(row.id)&&!ownManagerReviewIds.has(row.id)&&!managerWaitingIds.has(row.id));
const filteredPayrollRegister=filterPayrollRegister(reviewRegisterRows,payrollRegisterSearch,registerIdentity,normalizeSearch);
const regularCyclePayroll=filteredPayrollRegister.filter(r=>!r.payroll_suspension_due);
const suspensionDuesPayroll=filteredPayrollRegister.filter(r=>r.payroll_suspension_due);
const filteredPayrollManagerOverview=managerOverview.filter(group=>!payrollManagerSearch.trim()||normalizeSearch(group.name||(group.sender?managerDisplayLabel(group.sender,rows,'',payrollCompany,members):'غير مخصص لمدير')).includes(normalizeSearch(payrollManagerSearch).trim()));
const showPayrollManagers=generalProjectsPayrollApproval||managerOverview.length>0;
const showPayrollBasket=generalProjectsPayrollApproval||basketVisible.length>0||financeBasketVisible.length>0||['admin','finance'].includes(user?.role)||isRequestFinanceActor(user);
const showPayrollFinance=generalProjectsPayrollApproval||financeBasketVisible.length>0||['admin','finance'].includes(user?.role)||isRequestFinanceActor(user);
const showPayrollInputs=Boolean(user&&(user.role==='admin'||["monthly_overtime:edit","monthly_absence:edit","monthly_bonus:edit","monthly_allowance:edit","monthly_deductions:edit","monthly_submit:approve"].some(k=>permissionMap(user.permissions)[k]===true)));
const financeOnlyWorkspace=financeWorkspaceAccess(user,permission);
const projectUnpaidPayroll=generalProjectsPayrollApproval?unpaidPayrollRows(visibleCyclePayroll,financeRowAllowed):[];
const projectFinanceApprovedPayroll=generalProjectsPayrollApproval?financeApprovedUnpaidRows(projectUnpaidPayroll,cycleBatchFor):[];
const payrollTabs=financeOnlyWorkspace?[{id:'finance',label:'سلة المراجعة المالية والصرف',count:financeBasketVisible.length}]:payrollWorkspaceTabs({showOwnManager:showOwnManagerPayroll,ownManagerCount:ownManagerPayroll.review.length,registerCount:reviewRegisterRows.length,managerCount:managerOverview.reduce((n,g)=>n+g.pending.length+(g.sender?g.waiting.length:0),0),basketCount:basketVisible.length,financeCount:financeBasketVisible.length,showManagers:showPayrollManagers,showBasket:showPayrollBasket,showFinance:showPayrollFinance,showInputs:showPayrollInputs,reviewCount:manualStatusReviewPayroll.length}).flatMap(tab=>tab.id==='finance'&&generalProjectsPayrollApproval?[tab,{id:'finance-approved',label:'المعتمد من المالية قبل الصرف',count:projectFinanceApprovedPayroll.length}]:[tab]).concat(generalProjectsPayrollApproval?[{id:'unpaid',label:'لم يستلموا رواتبهم',count:projectUnpaidPayroll.length}]:[]);
const activePayrollPane=payrollActiveTab(payrollTabs,payrollWorkspacePane||(financeWorkspaceAccess(user,permission)?'finance':''));
const payrollManagedBatch=cycleBatches.find(b=>b.id===payrollManageBatchId);
const payrollManagedRows=payrollManagedBatch?cyclePayroll.filter(row=>row.data.batch_id===payrollManagedBatch.id&&(cycleRowShouldShow(row)||cycleIndividualOpen(row)&&individualFinanceReserved(row)&&!row.data._deleted&&!row.data._archived&&!row.data.excluded)&&(user?.role!=='project_manager'||row.assigned_for_review===true)):[];
const payrollManagedIncluded=payrollManagedRows.filter(cycleRowIncluded);
const payrollManagedPaidIndividually=payrollManagedBatch?individualPaymentsFromSource(cyclePayroll,cycleBatchFor,payrollManagedBatch.id):[];
 const payrollManagedFilteredRows=payrollManagedRows.filter(row=>{const identity=registerIdentity(row);return payrollEmployeeMatches({...row,data:{...row.data,employee_name:identity.name,employee_number:identity.number}},payrollListedSearch)});
const payrollManagedBasketRows=payrollManagedFilteredRows.filter(row=>basketIds.has(row.id));
const payrollManagedFinanceRows=payrollManagedFilteredRows.filter(row=>cycleIndividualOpen(row)&&individualFinanceReserved(row)&&financeRowAllowed(row));
const payrollManagedReviewRows=payrollManagedFilteredRows.filter(row=>!cycleIndividualOpen(row)||!individualFinanceReserved(row)&&!projectQueuePartition.stagedIds.has(row.id)&&!projectQueuePartition.heldIds.has(row.id));
const payrollManagedReviewIncluded=payrollManagedIncluded.filter(row=>!payrollReviewClosed(row,payrollManagedBatch));
const payrollManagedReviewed=payrollManagedIncluded.filter(payrollReviewedForRole).length;
const payrollStages=['projects_review','finance_review','paid'];
const payrollStageIndex=status=>status==='paid'?2:['finance_review','finance_approved','finance'].includes(status)?1:0;
const payrollStageLabels=['اعتماد إدارة المشاريع','المالية أو المدير العام · صرف'];
const payrollBatchReady=b=>{if(scopedManagerPayroll)return false;const items=cyclePayroll.filter(r=>r.data.batch_id===b.id),inCount=items.filter(r=>!r.data.excluded);return !items.some(individualFinanceReserved)&&!inCount.some(r=>projectsManagerRequest(r)||projectsBasketStamped(r))&&!!inCount.length&&items.length===Number(b.data.employee_count)&&inCount.every(r=>(b.status==='paid'||payrollEmployeeIsActive(r.data.employee_id))&&r.data.split_confirmed&&Number.isFinite(Number(r.data.net))&&Math.round((Number(r.data.cash_amount||0)+Number(r.data.bank_amount||0))*100)===Math.round(Number(r.data.net)*100)&&(!r.data.needs_review||r.data.exception_note));};
const payrollAvailableEmployees=payrollManagedBatch?rows.filter(row=>row.module==='employees'&&canonicalCompany(row.data?.working_company||row.company)===payrollManagedBatch.company
 &&payrollEmployeeIsActive(row.id)
 &&!cyclePayroll.some(item=>item.data.employee_id===row.id&&(item.data.batch_id===payrollManagedBatch.id||!item.data.excluded))):[];
 const payrollFilteredAvailableEmployees=payrollAvailableEmployees.filter(emp=>payrollEmployeeMatches(emp,payrollEmployeeSearch));

const cycleNumeric=n=>Number.isFinite(Number(n))?Number(n):0;
const cycleTotals=cyclePayroll.filter(cycleRowIncluded).reduce((a,r)=>({count:a.count+1,gross:a.gross+cycleNumeric(r.data.salary),net:a.net+cycleNumeric(projectedPayrollPayout(r,cycleBatchFor(r)).net),cash:a.cash+cycleNumeric(projectedPayrollPayout(r,cycleBatchFor(r)).cash_amount),bank:a.bank+cycleNumeric(projectedPayrollPayout(r,cycleBatchFor(r)).bank_amount),reviewed:a.reviewed+(payrollReviewedForRole(r)?1:0)}),{count:0,gross:0,net:0,cash:0,bank:0,reviewed:0});
const registerTotals=payrollRegisterTotals(cyclePayroll.filter(cycleRowIncluded).map(r=>projectedPayrollRow(r,cycleBatchFor(r))),cycleBatchFor);
const payrollCurrentSite=row=>row.current_employee_project_name?<small className="payroll-manager-caption" style={{display:'block',color:row.payroll_project_stale?'#9a5a12':undefined}}>الموقع الحالي: {row.current_employee_project_name}{row.payroll_project_stale?' · موقع المسير محفوظ لهذا الشهر':''}</small>:null;
const cycleCostProjectName=(id,fallback='')=>{const project=rows.find(r=>r.module==='projects'&&r.id===id);return fallback|| (project?(project.data?.name||project.code||'مشروع دون اسم'): (id?'مشروع غير مرتبط بالدليل — '+id:'غير محدد في سجل الموظف'));};
const cycleWorker=cycleEdit&&rows.find(r=>r.module==='employees'&&r.id===cycleEdit.data.employee_id)?.data;
const cyclePrimary=cycleWorker&&rows.find(r=>r.module==='projects'&&r.id===cycleWorker.project_id);
const cycleCostProjectOptions=rows.filter(r=>{if(r.module!=='projects'||r.data?._deleted||r.data?._archived||!cycleEdit||!costProjectForReviewer(r,cycleWorker,cyclePrimary))return false;const co=canonicalCompany(cycleEdit.data.working_company||cycleEdit.company);return canonicalCompany(r.company)===co||Array.isArray(r.data?._shared_companies)&&r.data._shared_companies.some(c=>canonicalCompany(c)===co);});
const cycleCostBreakdown=Object.values(cyclePayroll.filter(cycleRowIncluded).reduce((acc,row)=>{const d=projectedPayrollPayout(row,cycleBatchFor(row)),paid=cycleBatchFor(row)?.status==='paid',co=canonicalCompany(paid?d.cost_company||row.company:d.working_company||row.company);let parts=projectAllocationParts(d);if(!validProjectAllocation(parts))parts=[{project_id:d.cost_project_id||d.project_id||'',percent:100}];const net=apportionCost(d.net,parts),gross=apportionCost(d.salary,parts),bank=apportionCost(d.bank_amount,parts),remaining=apportionCost(d.cash_amount,parts);parts.forEach((p,i)=>{const pid=p.project_id,key=co+'|'+pid;if(!acc[key])acc[key]={key,company:co,project_id:pid,count:0,employee_ids:[],net:0,bank:0,remaining:0,gross:0};acc[key].count++;acc[key].employee_ids.push(d.employee_id||row.id);acc[key].net+=net[i];acc[key].gross+=gross[i];acc[key].bank+=bank[i];acc[key].remaining+=remaining[i];});return acc;},{}));
const cycleUnifiedProjectCosts=summarizeUnifiedCosts(cycleCostBreakdown,rows);
const cyclePaymentSources=Object.values(cyclePayroll.filter(r=>cycleRowIncluded(r)&&r.data.split_confirmed).reduce((acc,row)=>{const d=row.data,a=salaryCompanyAllocation(d.source_company||row.company,d.working_company||row.company,d.net,d.bank_amount);for(const [co,kind,value] of [[a.bankCompany,'bank',a.bank],[a.workCompany,'remaining',a.remaining]]){if(!acc[co])acc[co]={company:co,bank:0,remaining:0};acc[co][kind]+=value;}return acc;},{}));
const cycleStatus={draft:'إدارة المشاريع · قيد التجهيز',manager_review:'إدارة المشاريع · تحت المراجعة',projects_review:'إدارة المشاريع · تحت الاعتماد',finance_review:'بانتظار اعتماد الصرف من المالية أو المدير العام',finance_approved:'معتمد للصرف · بانتظار الدفع الفعلي',paid:'تم الاعتماد والصرف',admin_review:'مرحلة سابقة · تتطلب إعادة للمراجعة',finance:'مرحلة سابقة · تتطلب التحقق من اعتماد إدارة المشاريع'};
function closePayrollManagement(){
 // Closing is a navigation operation, not a financial mutation; it must remain available while saving.
 payrollManageCloseGeneration.current++;
 payrollDeepLinkHandled.current=true;
 setPayrollManageBatchId(null);
 setPayrollListedSearch('');
 setPayrollAddEmployeeId('');
 setPayrollEmployeeSearch('');
 // Consume the WhatsApp/deep-link parameter without navigating or reloading the application.
 try{
  const url=new URL(window.location.href);
  if(url.searchParams.has('payroll_batch')){
   url.searchParams.delete('payroll_batch');
   window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
  }
 }catch{/* The dialog remains closed even if history cannot be updated. */}
}
async function cyclePost(payload,signal){const execute=async()=>{const response=await fetch('/api/payroll-cycle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,workflow_version:3}),...(signal?{signal}:{})});const result=await response.json().catch(()=>{throw Object.assign(Error('تعذر قراءة استجابة خدمة المسير'),{status:response.status||503,temporary:true});});if(!response.ok){const error=Error(result.error||'تعذر تنفيذ طلب المسير');error.blocked=result.blocked;error.status=response.status;throw error;}if(['pay_employee_finance','finance_pay','finance_pay_channels'].includes(payload.action)||['finance_schedule_adjusted','finance_split_adjusted','finance_approved','finance_selected_approved','finance_notice_confirmed'].includes(result.status)){try{localStorage.setItem('maskan:payroll-changed',String(Date.now())+Math.random())}catch{}}return result;};return signal?execute():singleFlight(inFlightMutations.current,'payroll-cycle',payload,execute);}
async function loadMissingPayroll(scope){
 setMissingPayrollBusy(true);setMissingPayrollError('');setMissingPayrollRows([]);setMissingPayrollSelected([]);
 try{
  const result=await cyclePost({action:'missing_employees_list',...scope});
  setMissingPayrollRows(result.employees||[]);
 }catch(error){setMissingPayrollError(error.message||'تعذر تحميل الموظفين غير المدرجين');}
 finally{setMissingPayrollBusy(false);}
}
function openMissingPayroll(){
 if(!canAddMissingPayroll)return;
 const scope={month:payrollMonth,company:payrollCompany};
 setMissingPayrollScope(scope);setMissingPayrollSearch('');setMissingPayrollOpen(true);
 void loadMissingPayroll(scope);
}
async function addMissingPayroll(){
 if(!canAddMissingPayroll||!missingPayrollScope||missingPayrollBusy||!missingPayrollPicked.length)return;
 const selected=missingPayrollPicked.map(({employee_id,employee_revision,batch_id,batch_revision})=>({employee_id,employee_revision,batch_id,batch_revision}));
 if(!window.confirm('إضافة '+selected.length+' موظف إلى مسير '+missingPayrollScope.month+'؟ ستضاف رواتبهم للمراجعة فقط ولن يعتمد أي راتب أو يصرف تلقائيًا.'))return;
 setMissingPayrollBusy(true);setMissingPayrollError('');
 try{
  const result=await cyclePost({action:'add_missing_employees',...missingPayrollScope,items:selected,confirm:true});
  notify('تم إضافة '+result.added+' موظف إلى مسيرات الشركات للمراجعة');
  await refresh();
  await loadMissingPayroll(missingPayrollScope);
 }catch(error){setMissingPayrollError(error.message||'تعذر إضافة الموظفين؛ حدّث القائمة');}
 finally{setMissingPayrollBusy(false);}
}
async function cycleGenerate(){
 if(!canGeneratePayroll){notify('توليد مسير الرواتب من اختصاص المدير العام والإدارة المالية فقط');return;}
 if(payrollMonth!==ksaMonth){notify('يسمح بتوليد مسير الشهر الحالي فقط. الأشهر السابقة للعرض دون إنشاء.');return;}
 if(!generationAvailable){notify('سبق توليد مسير لإحدى الشركات المحددة أو الشركة خارج صلاحياتك. اختر شركة لم يتم توليد مسيرها.');return;}
 if(!window.confirm('توليد مسير '+payrollMonth+' لمرة واحدة '+(generationCompany==='__all__'?'لجميع شركات العمل ضمن صلاحياتك':'لشركة العمل '+generationCompany)+'؟'))return;
 setSaving(true);try{const result=await cyclePost({action:'generate',company:generationCompany,month:payrollMonth});notify('تم توليد '+result.generated.length+' مسير شهري للمراجعة');await refresh();}catch(e){notify(e.message);}finally{setSaving(false);}
}
function cycleManagerWindowOpen(row){
 return Boolean(row&&!row.data?.excluded&&!row.data?.individual_finance_approved_at&&row.assigned_for_review===true&&managerPayrollMonthlyViewAccess(user,permission)&&['pending','reviewed'].includes(managerPayrollHandoffState(row,cycleBatchFor(row),user?.email)));
}
function cycleManagerInputsOpen(row){return cycleManagerWindowOpen(row)&&cycleMonthlyEditKeys.length>0;}
function cycleEmployeeEditMode(row){
 const b=row&&cycleBatchFor(row),d=row?.data||{};
 if(!b||payrollReviewClosed(row,b))return '';
 if(cycleFullPrepEdit&&['draft','manager_review','projects_review'].includes(b.status)&&!managerPayrollHandoffLocked(row,user,permission))return 'full';
 return cycleManagerInputsOpen(row)?'monthly':cycleManagerWindowOpen(row)?'view':'';
}
function cycleEmployeeEditLabel(row){const mode=cycleEmployeeEditMode(row);return mode==='view'?'عرض بيانات الراتب':mode==='monthly'?'المدخلات الشهرية':'تعديل ومراجعة';}
function cycleEditEmployee(row){
 if(row.data.individual_finance_approved_at){notify('أعد الراتب المعتمد من المالية للمراجعة قبل التعديل');return;}
 const mode=cycleEmployeeEditMode(row),monthlyOnly=mode!=='full',readOnly=mode==='view';
 if(!mode){notify('التعديل غير متاح لهذا الراتب ضمن صلاحياتك أو مرحلة المسير الحالية');return;}
 if(!monthlyOnly&&row.data.individual_finance_sent_at)row=sentSuspensionView(row,rows);
 const b=cycleBatchFor(row);
 setCycleProjectSearch('');
 const linked=rows.find(e=>e.module==='employees'&&e.id===row.data.employee_id);
 const cost_company=canonicalCompany(row.data.working_company||row.company);
 setCycleEdit({row_id:row.id,batch_id:b.id,revision:row.revision,company:row.company,name:row.data.employee_name,employee_number:row.data.employee_number,
   status:row.data.employment_status,monthlyOnly,readOnly,data:monthlyOnly?{...row.data,scheduled_advance_deduction_display:Math.max(0,Number(row.data.advance_deduction||0)-Number(row.data.unscheduled_advance_deduction||0)),bank_amount:Number(row.data.suspension_unpaid_days||0)>0?row.data.bank_amount:(linked?.data?.bank_amount??row.data.bank_amount)}:{...row.data,scheduled_advance_deduction_display:Math.max(0,Number(row.data.advance_deduction||0)-Number(row.data.unscheduled_advance_deduction||0)),bank_amount:Number(row.data.suspension_unpaid_days||0)>0?row.data.bank_amount:(linked?.data?.bank_amount??row.data.bank_amount),cost_company:companies.includes(cost_company)?cost_company:row.company,cost_project_id:!permission(user,'cost_changes','edit')?(row.data.cost_project_id||linked?.data?.project_id||''):row.data.cost_project_override?row.data.cost_project_id:(linked?.data?.project_id||row.data.project_id||row.data.cost_project_id||'')}});
}
function cycleSalarySummary(d){
 const n=k=>Number(d[k]??0);
 const round=v=>Math.round((v+Number.EPSILON)*100)/100;
 const basic=n('basic'),housing=n('housing'),transport=n('transport');
 const gross=round(basic+housing+transport);
 const overtime=round(n('overtime_hours')*(gross*0.65/30/8*1.5));
 const additions=round(n('bonus')+n('extra_allowance')+overtime);
 const advance=d.scheduled_advance_deduction_display==null?n('advance_deduction'):round(n('scheduled_advance_deduction_display')+n('unscheduled_advance_deduction'));
 const absence=salaryAbsenceDeduction(gross,n('absence_days'),d.month);
 const deductions=round(absence+advance+n('deductions')+n('scheduled_deduction'));
 const net=round(gross+additions-deductions);
 const requestedBank=n('bank_amount'),bank=bankAfterAdvance(requestedBank,net,absence+advance+n('scheduled_deduction')),cash=round(Math.max(0,net-bank)),allocated=round(cash+bank);
 const values=[gross,overtime,additions,deductions,net,cash,bank];
 const valid=Number.isFinite(requestedBank)&&requestedBank>=0&&values.every(Number.isFinite)&&values.every(v=>v>=0)&&round(net-allocated)===0;
 return {gross,overtime,additions,deductions,net,cash,bank,requestedBank,bankAdjusted:requestedBank>net&&net>=0,allocated,difference:round(net-allocated),valid};
}
function cyclePreviewNet(d){return cycleSalarySummary(d).net;}
async function cycleSave(ev){
 ev.preventDefault();if(!cycleEdit||cycleEdit.readOnly)return;
 if(cycleEditHandoffLocked){notify('تعديل هذا الراتب مغلق الآن؛ حدّث السجل لمراجعة حالة الإرسال والصلاحيات');return;}
 if(!cycleEdit.monthlyOnly&&(!validProjectAllocation(projectAllocationParts(cycleEdit.data))||!projectAllocationParts(cycleEdit.data).every(p=>cycleCostProjectOptions.some(r=>r.id===p.project_id)))){notify('اختر مشاريع شركة العمل وتأكد من أن مجموع النسب 100%');return;}
 const summary=cycleSalarySummary(cycleEdit.data);
 if(!cycleEdit.monthlyOnly&&!summary.valid){notify('تحقق من المبالغ: يجب أن يساوي مجموع الكاش والتحويل صافي الراتب وألا توجد مبالغ سالبة');return;}
 const data=cycleEdit.monthlyOnly?Object.fromEntries(cycleMonthlyEditKeys.map(key=>[key,cycleEdit.data[key]??0])):{...cycleEdit.data,absence_deduction:salaryAbsenceDeduction(summary.gross,Number(cycleEdit.data.absence_days||0),cycleEdit.data.month),cash_amount:summary.cash,bank_amount:summary.bank};
 setSaving(true);try{await cyclePost({action:cycleEdit.monthlyOnly?'manager_update_employee':'update',batch_id:cycleEdit.batch_id,row_id:cycleEdit.row_id,revision:cycleEdit.revision,data});setCycleEdit(null);notify(cycleEdit.monthlyOnly?'تم حفظ المدخلات الشهرية؛ راجع الراتب ثم أرسله لإدارة المشاريع':'تم حفظ تعديل الموظف في مسير الشهر فقط');await refresh();}catch(e){notify(e.message)}finally{setSaving(false)}
}
function projectReviewReady(row){
 return projectsPreviewReviewed(row,cycleBatchFor(row),employeeById.get(row.data.employee_id));
}
function reviewKindFor(row){
 const batch=cycleBatchFor(row);
 if(!batch||payrollReviewClosed(row,batch)||projectsBasketStamped(row))return '';
 if(generalProjectsPayrollApproval&&(!projectsManagerRequest(row)||row.data.manager_projects_sent_at))return 'projects';
 if(managerPayrollHandoffAccess(user,permission)&&row.assigned_for_review===true&&['pending','reviewed'].includes(managerPayrollHandoffState(row,batch,user?.email)))return 'manager';
 if(fullPayrollPreparation&&!row.data.manager_projects_sent_at)return 'prep';
 return '';
}
function reviewReady(row){
 const kind=reviewKindFor(row);
 return kind==='projects'?projectReviewReady(row):kind==='manager'?managerPayrollHandoffState(row,cycleBatchFor(row),user?.email)==='reviewed':kind==='prep'?row.data.prep_preview_reviewed_revision===row.revision&&row.data.split_confirmed===true:false;
}
const reviewScopeKey=(scope)=>[user?.email,payrollMonth,payrollCompany,payrollStage,scope].join('|');
const reviewKeys=scope=>payrollReviewSelections[reviewScopeKey(scope)]||[];
function setReviewKeys(scope,keys){setPayrollReviewSelections(old=>({...old,[reviewScopeKey(scope)]:typeof keys==='function'?keys(old[reviewScopeKey(scope)]||[]):keys}));}
function reviewCandidates(items){return items.filter(row=>Boolean(reviewKindFor(row)));}
async function closePayrollPreview(forceRefresh=false){
 const changed=payrollPreviewChanged.current;
 payrollPreviewGeneration.current++;payrollPreviewChanged.current=false;
 setPayrollPreviewQueue(null);setPayrollPreviewData(null);setPayrollPreviewError('');setPayrollPreviewLoading(false);
 if(changed||forceRefresh===true){
  setSaving(true);
  try{const latest=await refresh(false,true);if(!latest){notify('تعذر تحديث المسير؛ حدّث الصفحة قبل الاعتماد');return false;}}finally{setSaving(false);}
 }
 return true;
}
async function loadPayrollPreview(queue){
 const item=queue.items[queue.index],generation=++payrollPreviewGeneration.current;
 setPayrollPreviewQueue(queue);setPayrollPreviewData(null);setPayrollPreviewError('');setPayrollPreviewLoading(true);
 try{
  const result=await cyclePost({action:'review_preview_open',kind:queue.kind,batch_id:item.batch_id,batch_revision:item.batch_revision,row_id:item.row_id,revision:item.revision});
  if(payrollPreviewGeneration.current===generation)setPayrollPreviewData(result);
 }catch(e){if(payrollPreviewGeneration.current===generation)setPayrollPreviewError(e.message);}
 finally{if(payrollPreviewGeneration.current===generation)setPayrollPreviewLoading(false);}
}
async function loadGroupPayrollPreview(queue,retryItems=null){
 const generation=++payrollPreviewGeneration.current,isCurrent=()=>payrollPreviewGeneration.current===generation;
 setPayrollPreviewQueue(queue);
 if(!retryItems)setPayrollPreviewData({});
 else setPayrollPreviewData(old=>{const next={...old};for(const item of retryItems)delete next[item.row_id];return next;});
 setPayrollPreviewError('');setPayrollPreviewLoading(true);
 try{
  await loadPayrollPreviewPool(retryItems||queue.items,item=>fetchPayrollPreviewWithRetry(signal=>cyclePost({action:'review_preview_open',kind:queue.kind,...reviewItemPayload(item)},signal),{isCurrent}),(item,result)=>setPayrollPreviewData(old=>({...old,[item.row_id]:result})),isCurrent,3);
 }finally{if(isCurrent())setPayrollPreviewLoading(false);}
}
function retryGroupPayrollPreview(){
 const q=payrollPreviewQueue;
 if(!q?.group||saving||payrollPreviewLoading||q.reconcileRequired)return;
 const retryItems=q.items.filter(item=>payrollPreviewData?.[item.row_id]?.error||!payrollPreviewData?.[item.row_id]?.receipt);
 if(retryItems.length)loadGroupPayrollPreview(q,retryItems);
}
function openPayrollReview(items,stageContext=null){
 if(saving||payrollPreviewLoading)return;
 const valid=reviewCandidates(items);
 if(valid.length!==items.length)return notify('تغيّرت صلاحية أو حالة بعض الرواتب المحددة؛ حدّث المسير وأعد التحديد');
 const pending=valid.filter(row=>!reviewReady(row));
 const kind=valid[0]&&reviewKindFor(valid[0]);
 if(!kind)return notify('لا توجد رواتب متاحة للمراجعة ضمن التخصيص والصلاحية');
 if(valid.some(row=>reviewKindFor(row)!==kind))return notify('اختر رواتب ضمن نفس صلاحية المراجعة');
 if(stageContext&&kind!=='projects')return notify('لا تملك صلاحية الاعتماد للسلة');
 if(kind==='manager'&&!pending.length&&valid.length===1)return notify('تمت مراجعة الراتب المحدد بالفعل؛ يمكنك إرساله لإدارة المشاريع');
 payrollPreviewChanged.current=false;
 const queue={id:crypto.randomUUID(),kind,index:0,group:Boolean(stageContext)||valid.length>1,stage:Boolean(stageContext),month:payrollMonth,managerKey:stageContext?.managerKey,items:valid.map(row=>{const identity=registerIdentity(row);return {row_id:row.id,batch_id:row.data.batch_id,revision:row.revision,batch_revision:cycleBatchFor(row).revision,employee_name:identity.name,employee_number:identity.number,company:companyDisplayName(row.data.working_company||row.company),already_reviewed:reviewReady(row)};})};
 if(queue.group)loadGroupPayrollPreview(queue);else loadPayrollPreview(queue);
}
function updateReviewedSelection(item,revision){
 const oldKey=payrollSelectionKey({id:item.row_id,data:{batch_id:item.batch_id},revision:item.revision}),newKey=payrollSelectionKey({id:item.row_id,data:{batch_id:item.batch_id},revision});
 setPayrollReviewSelections(old=>Object.fromEntries(Object.entries(old).map(([scope,keys])=>[scope,keys.map(key=>key===oldKey?newKey:key)])));
}
async function confirmGroupPayrollPreview(ids){
 const q=payrollPreviewQueue,entries=payrollPreviewData,selected=groupReviewCandidates(q,entries,ids);
 if(saving||payrollPreviewLoading||!selected||q.reconcileRequired)return;
 setSaving(true);
 if(q.stage){
  const requestController=new AbortController(),requestTimer=setTimeout(()=>requestController.abort(),90000);
  setPayrollPreviewError('');
  try{
   const result=await reconcileBasketSubmission(selected,
    ()=>cyclePost({action:'projects_review_stage_selected',month:q.month,manager_key:q.managerKey,confirm:true,confirm_review:true,items:selected.map(item=>({...reviewItemPayload(item),preview_receipt:entries[item.row_id].receipt}))},requestController.signal),
    async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);try{return await refresh(false,true,{signal:controller.signal,acceptRows:latest=>confirmedBasketSelection(selected,latest)});}finally{clearTimeout(timer);}}, {pollAfter:9000,attempts:9});
   // Refresh has installed the authoritative rows; remove only the completed selection keys.
   const completed=new Set(selected.map(item=>payrollSelectionKey({id:item.row_id,data:{batch_id:item.batch_id},revision:item.revision})));
   setPayrollReviewSelections(old=>Object.fromEntries(Object.entries(old).map(([scope,keys])=>[scope,keys.filter(key=>!completed.has(key))])));
   payrollPreviewChanged.current=false;
   await closePayrollPreview();
   setPayrollAllOpen(false);closePayrollManagement();setPayrollWorkspacePane('basket');
   try{localStorage.setItem('maskan:payroll-changed',String(Date.now())+Math.random())}catch{}
   notify('تمت مراجعة واعتماد '+result.submitted+' راتب وإضافتها للسلة دفعة واحدة');
  }catch(e){
   const blocked=Array.isArray(e.blocked)?e.blocked:[];
   if(blocked.length)setPayrollPreviewData(old=>{const next={...old};for(const item of blocked)next[item.id]={...next[item.id],error:item.reasons?.join('؛ ')||e.message};return next;});
   else if(e.reconcileRequired)setPayrollPreviewQueue(old=>old?{...old,reconcileRequired:true}:old);
   setPayrollPreviewError(e.reconcileRequired?'لم تصل نتيجة مؤكدة من الخادم. لا تعِد الاعتماد؛ استخدم إغلاق وتحديث المسير للتحقق من السلة.':e.message||'تعذر الاعتماد الجماعي؛ لم تعتمد المجموعة');
   notify(e.reconcileRequired?'تحقق من السلة قبل إعادة الاعتماد':e.message||'تعذر الاعتماد الجماعي؛ لم تعتمد المجموعة');
  }finally{clearTimeout(requestTimer);setSaving(false);}
  return;
 }
 try{
  for(const item of selected){
   try{
    const confirmed=await cyclePost({action:q.kind==='manager'?'manager_review_employee':'review_preview_confirm',kind:q.kind,...reviewItemPayload(item),preview_receipt:entries[item.row_id].receipt,confirm_review:true,confirm:true});
    payrollPreviewChanged.current=true;
    updateReviewedSelection(item,confirmed.revision||item.revision+1);
    setPayrollPreviewData(old=>({...old,[item.row_id]:{...old[item.row_id],confirmed:true}}));
   }catch(e){setPayrollPreviewData(old=>({...old,[item.row_id]:{...old[item.row_id],error:e.message||'تعذر حفظ المراجعة'}}));}
  }
 }finally{setSaving(false);}
}
function groupPreviewEditRow(item){const row=cyclePayroll.find(r=>r.id===item?.row_id&&r.revision===item.revision);return row&&['full','monthly'].includes(cycleEmployeeEditMode(row))?row:null;}
async function editGroupPreviewRow(item){const row=groupPreviewEditRow(item);if(row&&await closePayrollPreview())cycleEditEmployee(row);}
async function confirmPayrollPreview(){
 const q=payrollPreviewQueue,result=payrollPreviewData;
 if(!q||!result?.receipt||saving||payrollPreviewLoading)return;
 const item=q.items[q.index];setSaving(true);setPayrollPreviewError('');
 try{
  const confirmed=await cyclePost({action:q.kind==='manager'?'manager_review_employee':'review_preview_confirm',kind:q.kind,...reviewItemPayload(item),preview_receipt:result.receipt,confirm_review:true,confirm:true});
  payrollPreviewChanged.current=true;
  updateReviewedSelection(item,confirmed.revision||item.revision+1);
  if(q.index+1<q.items.length)await loadPayrollPreview({...q,index:q.index+1});
  else if(await closePayrollPreview()){notify('تمت مراجعة النسخة المعروضة؛ اضغط اعتماد المحدد لإضافته للسلة أو إرساله لإدارة المشاريع');}
 }catch(e){setPayrollPreviewError(e.message);}finally{setSaving(false);}
}
function skipPayrollPreview(){const q=payrollPreviewQueue;if(!q||saving)return;if(q.index+1<q.items.length)loadPayrollPreview({...q,index:q.index+1});else closePayrollPreview();}
function reviewSelectionBar(items,scope){
 const candidates=reviewCandidates(items),selection=reviewKeys(scope),selected=selectedReviewedPayroll(candidates,selection);
 return <PayrollSelectionBar items={candidates} selection={selection} selected={selected} ready={reviewReady} canStage={generalProjectsPayrollApproval} canSend={!generalProjectsPayrollApproval&&candidates.some(r=>reviewKindFor(r)==='manager')} saving={saving}
 onSelectAll={()=>setReviewKeys(scope,selectAllReviewedPayroll(candidates))}
 onSelectReviewed={()=>setReviewKeys(scope,selectAllReviewedPayroll(candidates.filter(reviewReady)))}
 onClear={()=>setReviewKeys(scope,[])} onReview={()=>openPayrollReview(selected)}
 onStage={()=>openPayrollReview(selected,{})}
 onSend={()=>managerBulkSubmit(candidates,selection)}/>;
}
function reviewCheckAll(items,scope){
 const candidates=reviewCandidates(items),keys=reviewKeys(scope);
 return <input type="checkbox" aria-label="تحديد جميع الموظفين الظاهرين" disabled={saving||!candidates.length} checked={candidates.length>0&&selectedReviewedPayroll(candidates,keys).length===candidates.length} onChange={e=>setReviewKeys(scope,e.target.checked?selectAllReviewedPayroll(candidates):[])}/>;
}
function reviewCheckRow(row,scope){
 const eligible=Boolean(reviewKindFor(row));
 return <input type="checkbox" aria-label={'اختيار '+registerIdentity(row).name} disabled={saving||!eligible} checked={eligible&&reviewKeys(scope).includes(payrollSelectionKey(row))} onChange={e=>setReviewKeys(scope,old=>togglePayrollSelection(old,row,e.target.checked))}/>;
}
function payrollReviewedForRole(row){
 return payrollReviewClosed(row,cycleBatchFor(row))||projectsBasketStamped(row)||reviewReady(row)||(!generalProjectsPayrollApproval&&Boolean(row.data.manager_projects_sent_at));
}
function payrollReviewActionLabel(row){
 return reviewReady(row)?'تمت المراجعة':!reviewKindFor(row)?payrollReviewLabel(row,cycleBatchFor(row)):'بانتظار معاينة بيانات الموظف';
}
function cycleReviewMatching(batch=payrollManagedBatch){
 if(!batch||saving)return;
 openPayrollReview(cyclePayroll.filter(row=>row.data.batch_id===batch.id&&reviewKindFor(row)&&!reviewReady(row)));
}
async function cycleSyncDeductions(){
 const batch=payrollManagedBatch;
 if(!batch||!['draft','manager_review'].includes(batch.status)||!fullPayrollPreparation)return notify('مزامنة الخصومات متاحة في المسيرات المفتوحة بصلاحية إعداد المسير');
 if(!window.confirm('إعادة احتساب الخصومات المعتمدة وأقساط السلف والغياب لجميع موظفي المسير؟ ستُلزم مراجعة الموظفين الذين تتغير بياناتهم.'))return;
 setSaving(true);
 try{const response=await cyclePost({action:'sync_deductions',batch_id:batch.id,batch_revision:batch.revision});
 notify('تمت مزامنة الخصومات المعتمدة والسلف والغياب لعدد '+response.updated+' موظف، وفتح مراجعة المتأثرين');await refresh();
 }catch(err){notify(err.message||'تعذر مزامنة الخصومات');}finally{setSaving(false)}
}
async function cycleAddEmployee(){
 const batch=payrollManagedBatch;
 if(!batch||batch.status!=='draft'||!['admin','administrative_assistant'].includes(user?.role))return notify('الإضافة متاحة لمساعد الإدارة قبل الإرسال فقط');
 if(!payrollAddEmployeeId||!payrollEmployeeIsActive(payrollAddEmployeeId))return notify('اختر موظفًا نشطًا من سجل الموظفين');
 if(!window.confirm('إضافة الموظف إلى مسير '+batch.company+' لشهر '+batch.data.month+'؟ يجب مراجعة توزيعه المالي قبل الإرسال.'))return;
 setSaving(true);
 try{await cyclePost({action:'add_employee',batch_id:batch.id,batch_revision:batch.revision,employee_id:payrollAddEmployeeId});
  setPayrollAddEmployeeId('');setPayrollEmployeeSearch('');notify('تم إضافة الموظف إلى مسير الشركة؛ راجع الراتب والكاش والتحويل');await refresh();
 }catch(err){notify(err.message)}finally{setSaving(false)}
}
async function cycleExcludeEmployee(row){
 if(managerPayrollHandoffLocked(row,user,permission)){notify('تم إرسال راتب الموظف لإدارة المشاريع؛ لا يمكن استبعاده من حساب المدير');return;}
 const batch=cycleBatchFor(row);
 if(!batch||batch.status!=='draft'||!['admin','administrative_assistant'].includes(user?.role))return;
 const reason=await askComment('سبب استبعاد الموظف من مسير '+batch.data.month+' (لن تُحذف بياناته الأساسية من شؤون الموظفين):');
 if(!reason?.trim())return;
 if(!window.confirm('تأكيد استبعاد '+row.data.employee_name+' من مسير '+batch.company+' للشهر الحالي؟ ستظل بيانات الموظف الأصلية محفوظة، ويمكن إعادته قبل الاعتماد.'))return;
 setSaving(true);
 try{await cyclePost({action:'exclude',batch_id:batch.id,row_id:row.id,revision:row.revision,reason});notify('تم استبعاد الموظف من مسير الشهر دون حذف ملفه الوظيفي');await refresh();}
 catch(e){notify(e.message)}finally{setSaving(false)}
}
async function cycleRestoreEmployee(row){
 if(managerPayrollHandoffLocked(row,user,permission)){notify('تم إرسال راتب الموظف لإدارة المشاريع؛ تعديل هذا الراتب مغلق لحساب المدير');return;}
 const batch=cycleBatchFor(row);
 if(!batch||batch.status!=='draft'||!['admin','administrative_assistant'].includes(user?.role))return;
 setSaving(true);
 try{await cyclePost({action:'restore',batch_id:batch.id,row_id:row.id,revision:row.revision});notify('أعيد الموظف إلى مسير الشهر؛ راجع مبالغ الصرف قبل الإرسال');await refresh();}
 catch(e){notify(e.message)}finally{setSaving(false)}
}
async function cycleIndividualFinance(row,returning=false){
 const b=cycleBatchFor(row);
 if(!b||saving||!cycleIndividualOpen(row))return;
 if(returning&&hasFinanceChannelEvidence(row))return notify('تم توثيق جزء من الراتب؛ لا يمكن إعادته للمراجعة قبل تسوية الصرف');
 let note='';
 if(returning){note=await askComment('سبب إعادة راتب الموظف للمراجعة');if(!note?.trim())return;}
 else{
  const manual=Math.max(0,Number(row.data.absence_days||0)-Number(row.data.return_absence_days||0));
  const paidSuspension=Array.isArray(row.data.suspension_parts)&&row.data.suspension_parts.some(p=>p.salary_treatment==='paid');
  const warning=paidSuspension&&manual>0?'تنبيه: يوجد إيقاف بأجر وغياب مسجل بشكل منفصل ('+manual+' يوم). تأكد من عدم خصم أيام الإيقاف المدفوعة ضمن الغياب قبل الإرسال. إجمالي خصم الغياب '+money(row.data.absence_deduction)+' ريال.\n\n':'';
  if(!window.confirm(warning+'اعتماد راتب '+row.data.employee_name+' وإرساله منفردًا للمالية بقيمة '+money(row.data.net)+' ريال؟ لا يتم صرف الراتب تلقائيًا.'))return;
 }
 setSaving(true);
 try{await cyclePost({action:returning?'return_employee_finance':'send_employee_finance',batch_id:b.id,row_id:row.id,revision:row.revision,note});await (returning?refresh():refresh(false,true));notify(returning?'تمت إعادة راتب الموظف للمراجعة':'تم اعتماد راتب الموظف وإرساله منفردًا للمالية');}
 catch(e){notify(e.message)}finally{setSaving(false)}
}
function managerPayrollAction(row){
 const b=cycleBatchFor(row),d=row.data||{};
 if(payrollReviewClosed(row,b))return null;
 if(d.manager_projects_sent_at)return <span className="payroll-status-chip" title="تم إغلاق مراجعة المدير لهذا الراتب">{projectsBasketApproved(row,b)?'✓ معتمد · بانتظار الإرسال للمالية':'✓ مراجعة المدير: أرسل لإدارة المشاريع'}</span>;
 if(!managerPayrollHandoffAccess(user,permission)||row.assigned_for_review!==true)return null;
 const state=managerPayrollHandoffState(row,b,user.email);
 if(state==='closed')return <small>مراجعة المدير مغلقة لهذه المرحلة</small>;
 if(d.monthly_inputs_pending)return <small>مراجعة المدير: بانتظار مزامنة الاستحقاقات</small>;
 return <>{d.manager_projects_returned_at&&!d.manager_projects_sent_at&&<small style={{display:'block',color:'#a62e2a'}}>أعيد للمراجعة: {d.manager_projects_return_note}</small>}{state==='reviewed'?<span className="payroll-status-chip">✓ تمت مراجعة المدير</span>:<button type="button" disabled={saving} onClick={()=>managerPayrollConfirm(row,false)}>مراجعة المدير للراتب</button>}<button type="button" className="primary" disabled={saving||state!=='reviewed'} onClick={()=>managerPayrollConfirm(row,true)}>إرسال لإدارة المشاريع</button></>;
}
async function managerPayrollConfirm(row,sending){
 const b=cycleBatchFor(row),d=row.data||{},state=managerPayrollHandoffState(row,b,user?.email);
 if(saving||!managerPayrollHandoffAccess(user,permission)||row.assigned_for_review!==true||state!==(sending?'reviewed':'pending')||d.monthly_inputs_pending)return;
 const message=sending?'إرسال راتب '+registerIdentity(row).name+' إلى إدارة المشاريع؟ بعد الإرسال تُقفل مراجعة المدير لهذا الراتب.':'راجع راتب '+registerIdentity(row).name+' لشهر '+d.month+'\nالأساسي: '+money(d.basic)+'\nالإضافي: '+money(d.overtime)+'\nخصم الغياب: '+money(d.absence_deduction)+'\nصافي الراتب: '+money(d.net)+'\nالكاش: '+money(d.cash_amount)+' · التحويل: '+money(d.bank_amount)+'\nهل تؤكد مراجعة النسخة الحالية؟ لا يعد ذلك اعتماداً مالياً.';
 if(!sending){openPayrollReview([row]);return;}
 if(!window.confirm(message))return;
 setSaving(true);
 try{await cyclePost({action:sending?'manager_submit_employee':'manager_review_employee',batch_id:b.id,row_id:row.id,revision:row.revision,confirm:true});await refresh();notify(sending?'تم إرسال راتب الموظف لإدارة المشاريع وإغلاق المراجعة':'تمت مراجعة راتب الموظف؛ يمكنك إرساله الآن');}
 catch(e){notify(e.message)}finally{setSaving(false)}
}
function managerBulkCandidates(items){
 return items.filter(row=>row.assigned_for_review===true&&managerPayrollHandoffState(row,cycleBatchFor(row),user?.email)==='reviewed'&&!row.data?.monthly_inputs_pending&&payrollEmployeeIsActive(row.data?.employee_id));
}
async function managerBulkSubmit(items,selection){
 if(saving||!managerPayrollHandoffAccess(user,permission))return;
 const selected=selectedReviewedPayroll(managerBulkCandidates(items),selection);
 if(!selected.length)return notify('حدد الموظفين المراجعين المراد إرسال رواتبهم أولًا');
 const count=selected.length,companiesCount=new Set(selected.map(r=>r.company)).size;
 if(!window.confirm('إرسال '+count+' راتبًا مراجعًا من '+companiesCount+' شركة إلى إدارة المشاريع لشهر '+payrollMonth+'؟ ستُقفل مراجعتها بعد الإرسال، وتظل جميع الرواتب غير المحددة دون تغيير.'))return;
 setSaving(true);
 try{const result=await cyclePost({action:'manager_bulk_submit',month:payrollMonth,items:selected.map(r=>({batch_id:r.data.batch_id,row_id:r.id,revision:r.revision})),confirm:true});await refresh();notify('تم إرسال '+result.submitted+' راتبًا مراجعًا إلى إدارة المشاريع من '+result.companies+' شركة');}
 catch(e){notify(e.message);await refresh()}finally{setSaving(false)}
}
function projectsBulkCandidates(items){
 return generalProjectsPayrollApproval?items.filter(row=>!projectsBasketStamped(row)&&projectReviewReady(row)&&payrollEmployeeIsActive(row.data.employee_id)):[];
}
async function projectsBasketDecision(action,items,selection,managerKey=''){
 if(saving||!generalProjectsPayrollApproval)return;
 const dispatch=action==='projects_basket_send_finance'||action==='projects_basket_approve_send';
 const selected=selectedReviewedPayroll(dispatch?items.filter(row=>financeRowAllowed(row)&&basketStateFor(row)==='approved'):items,selection);
 if(!selected.length)return notify('لا توجد رواتب جاهزة للإجراء المحدد');
 if(['projects_stage_approve','projects_stage_selected'].includes(action))return openPayrollReview(selected,managerKey?{managerKey}:{});
 const stage=['projects_stage_approve','projects_stage_selected'].includes(action),reject=action==='projects_return_manager',unstage=action==='projects_unstage',net=selected.reduce((sum,row)=>sum+Number(row.data.net||0),0);
 let note='';
 if(reject||unstage){note=await askComment(reject?'سبب رفض الطلب وإعادته للمدير للمراجعة':'سبب إعادة الطلب من سلة المعتمد إلى مراجعة إدارة المشاريع');if(!note?.trim())return;}
 else if(!window.confirm((stage?'اعتماد وإضافة ':'اعتماد وإرسال ')+selected.length+' راتب إلى '+(stage?'سلة المعتمد':'الإدارة المالية')+' لشهر '+payrollMonth+' بإجمالي '+money(net)+' ريال؟ لا يتم تسجيل صرف فعلي.'))return;
 setSaving(true);try{
  const result=await cyclePost({action,month:payrollMonth,manager_key:managerKey||undefined,note,items:selected.map(row=>({batch_id:row.data.batch_id,batch_revision:cycleBatchFor(row).revision,row_id:row.id,revision:row.revision})),confirm:true});
  // The committed server response contains exact revisions. Render it immediately, then verify
  // the rest of the workspace silently; never wait for a second complete register download.
  const acknowledged=!foregroundBusy.current&&result.submitted===selected.length?applyPayrollWorkflowPatches(workflowRowsRef.current,result.row_patches,selected.map(r=>r.id),workflowActorRef.current===user):null;
  let refreshed;
  if(acknowledged){
   refreshGeneration.current++;workspaceSyncToken.current=null;setRows(acknowledged);workflowRowsRef.current=acknowledged;
   refreshed=acknowledged;setTimeout(()=>refresh(true,true),150);
   try{localStorage.setItem('maskan:payroll-changed',String(Date.now())+Math.random())}catch{}
  }else refreshed=await refresh(false,true);
  notify(stage?'تم اعتماد '+result.submitted+' راتب وإضافته إلى السلة':reject?'تم رفض الطلب وإعادته للمدير للمراجعة':unstage?'أعيد الطلب لمراجعة إدارة المشاريع':'تم إرسال '+result.submitted+' راتب معتمد للمالية');
 }catch(e){notify(e.message);await refresh(false,true)}finally{setSaving(false)}
}
async function managerGroupDecision(group,items,selection,reject=false){
 if(saving||!generalProjectsPayrollApproval||!group.sender)return null;
 const selected=selectedReviewedPayroll(items,selection);
 if(!selected.length){notify('حدد طلبات المدير أولاً');return null;}
 let note='';
 if(reject){note=await askComment('سبب رفض الطلبات وإعادتها للمراجعة');if(!note?.trim())return null;}
 else {openPayrollReview(selected,{managerKey:group.sender});return null;}
 setSaving(true);
 try{
  const result=await cyclePost({action:reject?'projects_manager_group_reject':'projects_manager_group_approve',month:payrollMonth,manager_key:group.sender,note,items:selected.map(row=>({batch_id:row.data.batch_id,batch_revision:cycleBatchFor(row).revision,row_id:row.id,revision:row.revision})),confirm:true});
  const acknowledged=!foregroundBusy.current&&result.submitted===selected.length?applyPayrollWorkflowPatches(workflowRowsRef.current,result.row_patches,selected.map(r=>r.id),workflowActorRef.current===user):null;
  if(acknowledged){refreshGeneration.current++;workspaceSyncToken.current=null;setRows(acknowledged);workflowRowsRef.current=acknowledged;setTimeout(()=>refresh(true,true),150);}
  else await refresh(false,true);
  notify(reject?'تم رفض '+result.submitted+' طلب وإعادته للمراجعة':'أضيف '+result.submitted+' راتب إلى السلة · '+(result.blocked?.length||0)+' يحتاج مراجعة فردية');
  return result;
 }catch(e){notify(e.message);await refresh(false,true);return null;}finally{setSaving(false);}
}
const managerRequestAction=(action,row)=>projectsBasketDecision(action,[row],[payrollSelectionKey(row)]);
function managerBulkToolbar(items){
 const directAccess=managerPayrollHandoffAccess(user,permission)&&user?.role!=='admin';
 const own=items.filter(r=>r.assigned_for_review===true&&!projectsBasketStamped(r)&&!payrollReviewClosed(r,cycleBatchFor(r))&&payrollEmployeeIsActive(r.data.employee_id)),ready=managerBulkCandidates(own),pending=own.filter(r=>managerPayrollHandoffState(r,cycleBatchFor(r),user?.email)==='pending'||r.data?.monthly_inputs_pending&&managerPayrollHandoffState(r,cycleBatchFor(r),user?.email)==='reviewed');
 const scope=[user?.email,payrollMonth,payrollCompany,payrollStage].join('|');
 return <>{directAccess&&<ManagerBulkSelectionPanel key={'projects|'+scope} ready={ready} pending={pending.length} saving={saving} identity={registerIdentity} onSubmit={selection=>managerBulkSubmit(items,selection)}/>}</>;
}
function renderUnifiedBasket(items,scopeKey){
 return <UnifiedPayrollBasket key={scopeKey} items={items} stateOf={basketStateFor} identity={registerIdentity} managerName={basketManagerName} saving={saving} canApprove={generalProjectsPayrollApproval}
 onSend={selection=>projectsBasketDecision('projects_basket_send_finance',items,selection)}
 onReturn={row=>managerRequestAction('projects_unstage',row)}/>;
}
function canRecordSalaryPayment(row){
 return !!user&&(['admin','finance'].includes(user.role)||isRequestFinanceActor(user))&&
  permission(user,'salary_data','view')&&permission(user,'payroll','pay')&&permission(user,'payroll_batches','pay')&&
  cycleIndividualOpen(row)&&cycleIndividualSent(row)&&financeRowAllowed(row)&&
  !row.data.excluded&&!row.data._deleted&&!row.data._archived&&!row.data.paid_at&&row.data.split_confirmed&&Number(row.data.net)>0;
}
function financeWorkspaceAllowed(){return financeWorkspaceAccess(user,permission);}
function resignationSettlementAllowed(){return Boolean(user&&isRequestFinanceActor(user)&&String(user.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email&&permittedRead(user,'settlements')&&permission(user,'salary_data','view')&&permission(user,'settlements','approve')&&permission(user,'settlements','pay'));}
async function resignationSettlementAction(row,decision,extras={}){if(saving||!resignationSettlementAllowed())return false;setSaving(true);try{const result=await post({action:'resignation_settlement_workflow',module:'settlements',id:row.id,revision:row.revision,decision,...extras});await refresh(false,true);notify(decision==='approve'?'تم اعتماد المخالصة للصرف':decision==='pay'?'تم توثيق المخالصة وتحديث سجل الموظف':'أعيدت المخالصة للمراجعة');return result?.ok===true;}catch(e){notify(e.message||'تعذر حفظ المخالصة');return false;}finally{setSaving(false);}}
function financialDetailsAllowed(){return employeeFinancialDetailAccess(user,permission,permittedRead);}
function leaveFinancialDetailsAllowed(print=false){return leaveRequestFinancialAccess(user,permission,permittedRead,{print});}
function leaveFinanceDetailGrants(){return {advances:permittedRead(user,'advances'),repayments:permittedRead(user,'repayments'),scheduled:permittedRead(user,'scheduled_deductions'),dues:permittedRead(user,'leave_dues')&&permittedRead(user,'leave'),settlements:permittedRead(user,'settlements')};}
function openFinancialDetails(row=null){if(!financialDetailsAllowed())return;setFinanceEmployeeDetails({key:String(Date.now()),employeeId:row?.module==='employees'?row.id:row?.data?.employee_id||'',payrollId:row?.module==='payroll'?row.id:'',month:row?.data?.month||payrollMonth});}
function financeDeductionAllowed(){return financeDeductionAccess(user,permission);}
function financePaymentEmployee(row){return financeWorkspaceAllowed()&&permittedRead(user,'employees')?employeeById.get(row.data.employee_id):null;}
function printFinanceDisbursement(group,mode,execution,{confirmed=false,receipt=false}={}){
 if(!financeWorkspaceAllowed()||!canPrintPayroll()||saving)return;
 if(Array.isArray(group))group={company:'',items:group.flatMap(g=>g.items)};
 if(!group?.items?.length||new Set(group.items.map(i=>i.row.id)).size!==group.items.length)return notify('لا توجد رواتب صالحة أو توجد سجلات مكررة في الكشف');
 if(receipt&&(!confirmed||group.items.length!==1))return notify('سند الصرف يخص موظفًا وطريقة صرف واحدة');
 if(confirmed){const scoped=financeHistoryRows;if(group.items.some(i=>!scoped.some(r=>r.id===i.row.id&&r.revision===i.row.revision&&financeChannelProof(r,mode))))return notify('تغير مستند الصرف؛ حدّث الكشف الموثق');}
 else if(execution&&group.items.some(i=>!canRecordSalaryPayment(i.row)||!cycleIndividualFinanceApproved(i.row)||financeChannelProof(i.row,mode)))return notify('تغير الراتب أو الاعتماد؛ حدّث كشف الصرف');
 const payerGroups=financePayerGroups(group);
 const html=combineFinancePrintHtml(payerGroups.map(payer=>{const path=companyLogoPath(payer.company,rows),brandPath='/api/files?brand=logo&document='+encodeURIComponent(payer.items[0].row.id);return financeDisbursementPrintHtml(payer,mode,payrollMonth,{execution,confirmed,receipt,date:saudiDate(),officialName:companyOfficialName(payer.company,rows),logoUrl:window.location.origin+(path||brandPath),fallbackLogoUrl:path?window.location.origin+brandPath:''})}));
 if(!html)return notify('لا توجد رواتب جاهزة لهذا الكشف');
 const w=window.open('','_blank');if(!w)return notify('اسمح بفتح نافذة الطباعة في المتصفح');
 w.opener=null;w.document.write(html);w.document.close();void prepareBrandedPrintWindow(w,{logoCache:printLogoCache,paperLayout:payerGroups.length===1?companyPrintIdentity(payerGroups[0].company,rows).paperLayout:undefined}); // Long cash and bank lists remain paginated.
}
function printFinancePaymentVoucher(requested,{paid=false}={}){
 if(!financeWorkspaceAllowed()||!canPrintPayroll()||saving||!Array.isArray(requested)||!requested.length)return;
 const authorized=paid?financePaidVisible:financeUnifiedRows;
 const current=requested.map(r=>authorized.find(x=>x.id===r.id&&x.revision===r.revision));
 if(current.some(r=>!r||!printablePayrollRow(r)||!financeVoucherEligible(r,{paid})||(!paid&&(!canRecordSalaryPayment(r)||!cycleIndividualFinanceApproved(r)))))return notify('تغير الراتب أو حالة الصرف؛ حدّث المسير قبل الطباعة');
 const month=current[0].data.month,payers=new Map();
 for(const row of current){if(!payers.has(row.company))payers.set(row.company,[]);payers.get(row.company).push({row,...registerIdentity(row)});}
 const html=combineFinancePrintHtml([...payers].map(([company,items])=>{
  const identity=companyPrintIdentity(company,rows);
  // Resolve branding from the authorized payroll document, even if the company
  // profile or its logo ID wasn't included in this role's workspace projection.
  const brandPath='/api/files?brand=logo&document='+encodeURIComponent(items[0].row.id);
  return financePaymentVoucherHtml(items,month,{paid,date:saudiDate(),...identity,logoUrl:window.location.origin+(identity.logoPath||brandPath),fallbackLogoUrl:identity.logoPath?window.location.origin+brandPath:''});
 }));
 if(!html)return notify('لا توجد سندات صالحة ضمن الشركة والشهر المحددين');
 const w=window.open('','_blank');if(!w)return notify('اسمح بفتح نافذة الطباعة في المتصفح');
 w.opener=null;w.document.write(html);w.document.close();
 // The shared preview gate reuses the current session's company logo and
 // installs the A4 fitter only after the mark has decoded.
 void prepareBrandedPrintWindow(w,{logoCache:printLogoCache,fit:current.length===1?{suppressBrowserHeaders:true}:null,recordSelector:'.voucher',paperLayout:payers.size===1?companyPrintIdentity(current[0].company,rows).paperLayout:undefined});
}
async function adjustFinanceSplit(row,bankCents,note){
 if(!financeWorkspaceAllowed()||saving||!canRecordSalaryPayment(row)||!cycleIndividualFinanceApproved(row)||hasFinanceChannelEvidence(row))return false;
 const b=cycleBatchFor(row);
 if(!b||!financeBasketVisible.some(r=>r.id===row.id&&r.revision===row.revision))return notify('تغير الراتب؛ حدّث الصفحة');
 setSaving(true);
 try{
  const result=await cyclePost({action:'finance_adjust_split',batch_id:b.id,batch_revision:b.revision,row_id:row.id,revision:row.revision,confirmed_net_cents:Math.round(Number(row.data.net)*100),bank_cents:bankCents,note,execution_only:true});
  if(result.status!=='finance_execution_split_adjusted')throw Error('لم يتم تأكيد حفظ التوزيع');
  const latest=await refresh(false,true),current=latest?.find(r=>r.module==='payroll'&&r.id===row.id);const verified=current&&Number(current.revision)===Number(row.revision)+1&&channelAmount(current,'bank')===bankCents&&channelAmount(current,'cash')+bankCents===Math.round(Number(row.data.net)*100)&&current.data.bank_amount===row.data.bank_amount&&current.data.cash_amount===row.data.cash_amount&&Math.round(Number(current.data.net)*100)===Math.round(Number(row.data.net)*100);notify(verified?'تم حفظ توزيع التنفيذ وتحديث كشف التحويل والكاش دون تعديل مسير الرواتب':'أكد الخادم الحفظ؛ حدّث الصفحة للتحقق من التوزيع قبل أي تعديل آخر');return true;
 }catch(e){notify(e.message);return false;}finally{setSaving(false);}
}
async function financeScheduleAction(row,request){
 if(!financeDeductionAllowed()||saving||!canRecordSalaryPayment(row)||row.data.individual_finance_approved_at&&!(request?.action==='finance_schedule_options'&&request.review_only===true)||!['finance_schedule_options','finance_schedule_preview','finance_schedule_save'].includes(request?.action))return {error:'الراتب غير متاح للتعديل بهذه الحالة أو الصلاحية'};
 const b=cycleBatchFor(row);
 if(!b||!financeBasketVisible.some(r=>r.id===row.id&&r.revision===row.revision)){notify('تغير الراتب؛ حدّث الصفحة');return null;}
 const isWrite=request.action==='finance_schedule_save';
 if(isWrite)setSaving(true);
 try{
  const result=await cyclePost({...request,batch_id:b.id,batch_revision:b.revision,row_id:row.id,revision:row.revision,confirmed_net_cents:Math.round(Number(row.data.net)*100)});
  if(request.action==='finance_schedule_save'){
   if(result.status!=='finance_schedule_adjusted')throw Error('لم يتم تأكيد تعديل الجدولة');
   let verified=financeScheduleSaveVerified(result.records,row,request,result);
   if(verified){
    // Server readback is from the committed transaction; invalidate older in-flight
    // snapshots and patch only the touched records. Normal background sync reconciles the rest.
    ++refreshGeneration.current;workspaceSyncToken.current=null;
    setRows(previous=>mergeFinanceScheduleRecords(previous,result.records));
    setLastSync(new Date().toISOString());
   }else{const latest=await refresh(false,true);verified=financeScheduleSaveVerified(latest,row,request,result);}
   notify(verified?'تم حفظ التعديل والتحقق من تحديث سجل الرواتب والسلف أو الخصومات':'أكد الخادم الحفظ؛ تعذر التحقق من السجلين. حدّث الصفحة قبل أي تعديل آخر');return {...result,verified};
  }else if(result.status!==request.action)throw Error('لم تكتمل معاينة الجدولة');
  return result;
 }catch(e){notify(e.message);return {error:e.message};}finally{if(isWrite)setSaving(false);}
}
function buildFinanceFinalNotice(items,employeeFor){
 const displayRows=financeNoticeSponsorRows(items,employeeFor);
 const summary=financeApprovalMessage(displayRows,payrollMonth,companyDisplayName);
 return summary?{month:payrollMonth,text:appendFinanceNoticeLink(summary,payrollMonth),count:items.length,approvalKeys:items.map(r=>r.id+'@'+r.revision),sponsorCompanies:Object.fromEntries(displayRows.map(r=>[r.id,r.company]))}:null;
}
function regenerateFinanceFinalNotice(items){
 if(!financeWorkspaceAllowed()||saving)return;
 try{
  const notice=buildFinanceFinalNotice(financeNoticePendingRows,row=>employeeById.get(row.data.employee_id));
  if(notice)setFinanceFinalNotice(notice);else notify('لا توجد رواتب معتمدة غير مرسلة للشهر');
 }catch(e){setFinanceFinalNotice(null);notify(e.message);}
}
async function downloadFinanceNotice(notice){
 if(!financeWorkspaceAllowed()||saving||!notice?.approvalKeys?.length||notice.month!==payrollMonth)return false;
 const keys=new Set(notice.approvalKeys),items=financeNoticePendingRows.filter(row=>keys.has(row.id+'@'+row.revision));
 if(items.length!==keys.size||items.length!==financeNoticePendingRows.length||items.some(row=>notice.sponsorCompanies?.[row.id]!==financeNoticeSponsorCompany(row,employeeById.get(row.data.employee_id)))){notify('تغيرت السلة أو الشركة الكفيلة؛ أعد تجهيز الإشعار');return false;}
 setSaving(true);
 try{
  const payload=items.map(row=>({row_id:row.id,revision:row.revision,notice_company:notice.sponsorCompanies[row.id],batch_id:financeNoticeBatchMap.get(row.data.batch_id).id,batch_revision:financeNoticeBatchMap.get(row.data.batch_id).revision}));
  const result=await cyclePost({action:'finance_notice_pdf',month:notice.month,items:payload,confirm_pdf:true});
  if(result.status!=='finance_notice_pdf'||result.count!==items.length||typeof result.pdf_base64!=='string')throw Error('تعذر تجهيز الكشف الكامل');
  const bytes=Uint8Array.from(atob(result.pdf_base64),ch=>ch.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),link=document.createElement('a');link.href=url;link.download=result.filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
  notify('تم تجهيز الكشف التفصيلي؛ أرفقه في واتساب مع الرسالة لكل مستلم');return true;
 }catch(e){notify(e.message||'تعذر تنزيل الكشف');return false;}finally{setSaving(false);}
}
async function confirmFinanceNotice(notice){
 if(!financeWorkspaceAllowed()||saving||!notice?.approvalKeys?.length||notice.month!==payrollMonth)return false;
 const keys=new Set(notice.approvalKeys),items=financeNoticePendingRows.filter(row=>keys.has(row.id+'@'+row.revision));
 if(items.length!==keys.size||items.length!==financeNoticePendingRows.length||items.some(row=>!notice.sponsorCompanies?.[row.id]||notice.sponsorCompanies[row.id]!==financeNoticeSponsorCompany(row,employeeById.get(row.data.employee_id)))){notify('تغيرت السلة المعتمدة أو الشركة الكفيلة؛ أعد تجهيز الإشعار لجميع الشركات');return false;}
 setSaving(true);try{const payload=items.map(row=>({row_id:row.id,revision:row.revision,notice_company:notice.sponsorCompanies[row.id],batch_id:financeNoticeBatchMap.get(row.data.batch_id).id,batch_revision:financeNoticeBatchMap.get(row.data.batch_id).revision}));const result=await cyclePost({action:'finance_confirm_notice',method:'manual_whatsapp_confirmation',month:payrollMonth,items:payload,confirm_notice:true,recipient_roles:notice.recipientRoles,recipient_version:notice.recipientVersion});if(result.status!=='finance_notice_confirmed')throw Error('لم يتم تأكيد حفظ الإشعار');const latest=await refresh(false,true);if(!latest||!items.every(row=>latest.some(r=>r.id===row.id&&financeNoticeConfirmed(r))))throw Error('تمت محاولة الحفظ؛ حدّث المسير للتحقق من حالة الإشعار');notify('تم توثيق إرسال الإشعار اليدوي');return true;}catch(e){notify(e.message);return false;}finally{setSaving(false);}
}
async function approveFinanceCompanyGroup(items,options={}){
 if(!financeWorkspaceAllowed()||saving||!items.length)return;
 const selected=items.filter(row=>financeBasketVisible.some(r=>r.id===row.id&&r.revision===row.revision)&&canRecordSalaryPayment(row)&&!cycleIndividualFinanceApproved(row));
 if(selected.length!==items.length)return notify('تغيرت حالة بعض الرواتب؛ حدّث المسير قبل الاعتماد');
 if(!options.reviewConfirmed&&!window.confirm('اعتماد الصرف الكامل لعدد '+selected.length+' راتبًا محددًا؟ يشمل الاعتماد جزأي التحويل والكاش لكل موظف، دون تسجيل أي دفع فعلي.'))return;
 setSaving(true);setFinanceBulkProgress({done:0,total:selected.length,failed:0});
 let done=0,failed=0,problem='';
 try{
  for(let offset=0;offset<selected.length;offset+=12){
   const packet=selected.slice(offset,offset+12),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000);
   try{const items=packet.map(row=>{const b=cycleBatchFor(row);if(!b)throw Error('تغير المسير');return {batch_id:b.id,batch_revision:b.revision,row_id:row.id,revision:row.revision,confirmed_net_cents:Math.round(Number(row.data.net)*100)};});const result=await cyclePost({action:'finance_approve_selected',month:payrollMonth,items,confirm_approval:true},controller.signal);if(result.status!=='finance_selected_approved'||result.approved!==packet.length)throw Error('لم يتأكد اعتماد المجموعة');done+=packet.length;}
   catch(e){failed+=packet.length;problem=e.message||'تعذر اعتماد المجموعة';setFinanceBulkProgress({done,total:selected.length,failed});break;}
   finally{clearTimeout(timer);}
   setFinanceBulkProgress({done,total:selected.length,failed});
  }
  const latest=await refresh(false,true);
  if(!latest)return notify('تعذر التحقق؛ حدّث المسير قبل إعادة الاعتماد.');
  const confirmed=selected.filter(row=>latest.some(r=>r.id===row.id&&Number(r.revision)===Number(row.revision)+1&&r.data?.individual_finance_approved_at&&Number(r.data.individual_finance_approved_revision)===Number(r.revision))).length;
  notify('تم التحقق من اعتماد '+confirmed+' من '+selected.length+' راتبًا. لم يسجل أي صرف فعلي.'+(problem?' سبب تعذر الباقي: '+problem:''));
 }finally{setFinanceBulkProgress(null);setSaving(false);}
}
async function approveSalaryPayment(row,options={}){
 if(saving||!canRecordSalaryPayment(row)||cycleIndividualFinanceApproved(row))return;
 const b=cycleBatchFor(row),d=row.data;
 if(!options.reviewConfirmed&&!window.confirm('اعتماد صرف راتب '+d.employee_name+' بقيمة '+money(d.net)+' ريال؟ هذا اعتماد فقط ولا يسجل دفعاً فعلياً.'))return;
 setSaving(true);try{const result=await cyclePost({action:'approve_employee_finance',batch_id:b.id,batch_revision:b.revision,row_id:row.id,revision:row.revision,confirmed_net_cents:Math.round(Number(d.net)*100),confirm_approval:true});if(result.status!=='finance_approved')throw Error('لم يتأكد الاعتماد');const latest=await refresh(false,true);const current=latest?.find(r=>r.id===row.id&&Number(r.revision)===Number(row.revision)+1&&r.data?.individual_finance_approved_at&&Number(r.data.individual_finance_approved_revision)===Number(r.revision));if(!current)return notify('أكد الخادم الاعتماد؛ حدّث المسير للتحقق قبل إعادة الطلب');notify('تم التحقق من اعتماد الصرف؛ بانتظار الدفع الفعلي');}catch(e){notify(e.message)}finally{setSaving(false)}
}
async function recordFinanceChannelPayments(requested,channel){
 if(!financeWorkspaceAllowed()||saving||!['bank','cash'].includes(channel)||!requested.length||channel==='cash'&&requested.length!==1)return false;
 const selected=requested.map(row=>financeUnifiedRows.find(r=>r.id===row.id&&r.revision===row.revision));
 if(selected.some(r=>!r||!canRecordSalaryPayment(r)||!cycleIndividualFinanceApproved(r)||!(channelAmount(r,channel)>0)||financeChannelProof(r,channel))||new Set(selected.map(r=>r.id)).size!==selected.length)return notify('تغير كشف الصرف؛ حدّث الصفحة قبل التوثيق');
 const label=channel==='bank'?'التحويل البنكي':'التسليم النقدي',total=selected.reduce((n,r)=>n+channelAmount(r,channel),0);
 // Bank documentation needs no bank reference or account number. This is a unique internal audit reference, not a bank transaction ID.
 const reference=channel==='bank'?'توثيق داخلي BANK-DOC-'+crypto.randomUUID():window.prompt('أدخل مرجع سند الاستلام النقدي الموقع:');
 if(!reference?.trim())return false;
 if(reference.trim().length>200)return notify('الحد الأقصى لمرجع الصرف 200 حرف');
 if(!window.confirm('هل تؤكد '+label+' الفعلي لعدد '+selected.length+' موظفًا بمبلغ '+(total/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' ريال؟\n'+(channel==='bank'?'سيُحفظ مرجع توثيق داخلي تلقائيًا، وليس رقم حوالة بنكية.':'المرجع: '+reference.trim())+'\nيُوثّق هذا الجزء فقط؛ ولا ينفذ النظام أي تحويل أو دفع.'))return false;
 setSaving(true);setFinanceBulkProgress({kind:'channel',done:0,total:selected.length,failed:0});
 let done=0,failed=0,problem='',latest=rows;
 try{
  for(let offset=0;offset<selected.length;offset+=12){
   const packet=selected.slice(offset,offset+12),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000);
   try{
    const items=packet.map(original=>{const row=latest.find(r=>r.id===original.id&&r.module==='payroll'&&r.revision===original.revision),batch=row&&latest.find(r=>r.id===row.data.batch_id&&r.module==='payroll_batches');if(!row||!batch||financeChannelProof(row,channel))throw Error('تغير المسير؛ حدّث الكشف');return {batch_id:batch.id,batch_revision:batch.revision,row_id:row.id,revision:row.revision,confirmed_net_cents:Math.round(Number(row.data.net)*100),confirmed_channel_cents:channelAmount(row,channel)};});
    const result=await cyclePost({action:'finance_pay_channels',month:payrollMonth,items,payment_channel:channel,reference:reference.trim(),confirm_payment:true},controller.signal);
    if(result.status!=='finance_channels_confirmed'||!Array.isArray(result.confirmed)||result.confirmed.length!==packet.length||!packet.every(r=>result.confirmed.some(x=>x.row_id===r.id)))throw Error('لم يتأكد توثيق المجموعة');
    done+=packet.length;latest=await refresh(false,true);
    if(!latest||!packet.every(r=>latest.some(x=>x.id===r.id&&financeChannelProof(x,channel)?.reference===reference.trim())))throw Error('تعذر التحقق من السجل؛ حدّث الصفحة قبل إعادة المحاولة');
   }catch(e){failed=selected.length-done;problem=e.message||'تعذر توثيق الصرف';break;}
   finally{clearTimeout(timer);setFinanceBulkProgress({kind:'channel',done,total:selected.length,failed});}
  }
  // Every successful packet already completed a fresh, verified readback.
  if(problem||!latest)latest=await refresh(false,true)||latest;
  const verified=Array.isArray(latest)?selected.filter(row=>latest.some(r=>r.id===row.id&&financeChannelProof(r,channel)?.reference===reference.trim())).length:0;
  notify('تم التحقق من '+label+' لعدد '+verified+' من '+selected.length+' موظفًا.'+(problem?' توقف الباقي: '+problem+'؛ راجع الكشف المحدث قبل إعادة التأكيد.':''));
  return verified===selected.length;
 }finally{setFinanceBulkProgress(null);setSaving(false);}
}
async function recordSalaryPayment(row,options={}){
 if(saving||!canRecordSalaryPayment(row)||!cycleIndividualFinanceApproved(row))return;
 const b=cycleBatchFor(row),d=row.data;
 if(hasFinanceChannelEvidence(row)||d.finance_execution_split||Number(d.bank_amount)>0&&Number(d.cash_amount)>0)return notify('يجب تأكيد كل جزء من كشف التحويل البنكي أو كشف تسليم الكاش لدى المدير المالي');
 const value=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const reference=window.prompt('مرجع الحوالة أو سند الصرف لراتب '+d.employee_name+' عن شهر '+d.month);
 if(!reference?.trim())return;
 if(reference.trim().length>200){notify('الحد الأقصى لمرجع الصرف 200 حرف');return;}
 if(!window.confirm('هل تم صرف راتب '+d.employee_name+' فعليًا لشهر '+d.month+'؟\nصافي الراتب '+value(d.net)+' ريال · نقدًا '+value(d.cash_amount)+' · تحويل '+value(d.bank_amount)+'\nالمرجع '+reference.trim()+'\nيُسجَّل الصرف لهذا الموظف وحده ويُتاح سند الاستلام. هذا الإجراء لا ينفّذ تحويلًا بنكيًا.'))return;
 const closeGeneration=payrollManageCloseGeneration.current;
 setSaving(true);
 try{
  const result=await cyclePost({action:'pay_employee_finance',batch_id:b.id,batch_revision:b.revision,row_id:row.id,revision:row.revision,confirmed_net_cents:Math.round(Number(d.net)*100),confirm_payment:true,reference:reference.trim()});
  if(result.status!=='paid'||result.paid_row_id!==row.id||!result.paid_batch_id)throw Error('لم يتأكد توثيق الصرف؛ حدّث المسير قبل إعادة الطلب');
  const latest=await refresh(false,true);const paid=latest?.find(r=>r.id===row.id&&r.status==='paid'&&r.data?.paid_at&&r.data?.batch_id===result.paid_batch_id);
  if(!paid)return notify('أكد الخادم تسجيل الصرف؛ حدّث المسير للتحقق قبل إعادة الطلب');
  if(!options.stayInFinance&&payrollManageCloseGeneration.current===closeGeneration&&result.paid_batch_id&&result.paid_row_id===row.id)setPayrollManageBatchId(result.paid_batch_id);
  notify('تم توثيق صرف راتب '+d.employee_name+' وأصبح سند الاستلام متاحًا');
 }catch(e){notify(e.message)}finally{setSaving(false)}
}
function reviewOneSubmittedPayroll(row){openPayrollReview([row]);}
function individualFinanceAction(row){
 if(row.data.individual_payment&&row.data.paid_at&&cycleBatchFor(row)?.status==='paid')return <strong style={{color:'#236240'}}>✓ تم الصرف</strong>;
 if(!cycleIndividualOpen(row)||row.data.excluded)return null;
 if(individualFinanceReserved(row))return <><small style={{color:'#376a4e'}}>{cycleIndividualFinanceApproved(row)?'معتمد للصرف · بانتظار الدفع الفعلي':!cycleIndividualSent(row)||row.data.individual_finance_approved_at?'تغيرت النسخة · أعد للمراجعة':'معتمد فرديًا · أرسل للمالية'}</small>{canRecordSalaryPayment(row)&&<button type="button" className="primary" disabled={saving} onClick={()=>cycleIndividualFinanceApproved(row)?recordSalaryPayment(row):approveSalaryPayment(row)}>{cycleIndividualFinanceApproved(row)?'تم الصرف':'اعتماد الصرف'}</button>}{(['admin','finance'].includes(user?.role)||isRequestFinanceActor(user))&&<button type="button" disabled={saving||hasFinanceChannelEvidence(row)} onClick={()=>cycleIndividualFinance(row,true)}>إعادة الراتب للمراجعة</button>}</>;
 if(!generalProjectsPayrollApproval)return null;
 if(projectsBasketApproved(row,cycleBatchFor(row)))return <small>معتمد · في سلة الإرسال للمالية</small>;
 if(projectsManagerRequest(row)&&!row.data.manager_projects_sent_at)return <small>أعيد للمدير · بانتظار إعادة الإرسال</small>;
 return <button type="button" className="primary" disabled={saving} onClick={()=>openPayrollReview([row],{})}>مراجعة واعتماد للسلة</button>;
}
async function cycleTransition(b,action){
 if(action==='projects_approve'){cycleReviewMatching(b);return false;}
 let extras={batch_revision:b.revision};
 if(action==='finance_approve'){if(!window.confirm('اعتماد صرف مسير '+b.company+' لشهر '+b.data.month+'؟ لا يسجل هذا الإجراء دفعاً فعلياً.'))return;extras.confirm_approval=true;}
 if(action==='return'){const note=await askComment('سبب إعادة المسير إلى التجهيز:');if(!note?.trim())return;extras.note=note;}
 
 if(action==='finance_pay'){const reference=window.prompt('مرجع إثبات صرف الرواتب (الحوالة/سند الصرف):');if(!reference?.trim())return;if(!window.confirm('هل تؤكد صرف جميع مستحقات مسير '+b.company+' لشهر '+b.data.month+' بالفعل؟ سيُفتح إصدار سندات الاستلام بعد التأكيد.'))return;extras.reference=reference;extras.confirm_payment=true;}
 
 
 if(action==='projects_approve'&&!window.confirm('اعتماد إدارة المشاريع وإرسال المسير للمالية أو المدير العام للصرف؟'))return;
 setSaving(true);try{await cyclePost({action,batch_id:b.id,...extras});notify(action==='finance_pay'?'تم توثيق الصرف وإتاحة سندات الاستلام':'تم تحديث مرحلة اعتماد المسير');const refreshed=await refresh(false,['projects_approve','finance_approve','finance_pay'].includes(action));if(action==='finance_pay'&&financeWorkspaceAllowed()){const latest=refreshed?.find(r=>r.id===b.id&&r.module==='payroll_batches');if(latest&&canPrintPayroll()&&approvedPayrollNotice(latest,window.location.origin)){setPayrollSharePhone('');setPayrollShare(latest);}}return true;}catch(e){notify(e.message);return false;}finally{setSaving(false);}
}
async function cycleBulkSubmit(){
 const selected=cycleBatches.filter(b=>payrollBulkSelected.includes(b.id));
 if(!selected.length)return notify('حدد مسير شركة واحدة على الأقل');
 if(selected.some(b=>b.status!=='draft'||!payrollBatchReady(b)))return notify('بعض المسيرات المختارة لم تكتمل مراجعة بياناتها');
 if(!window.confirm('إرسال '+selected.length+' مسير شركات دفعة واحدة إلى إدارة المشاريع؟'))return;
 setSaving(true);
 try{const result=await cyclePost({action:'bulk_submit',month:payrollMonth,batch_ids:selected.map(b=>b.id),revisions:Object.fromEntries(selected.map(b=>[b.id,b.revision]))});
  notify('تم إرسال '+result.submitted+' مسير بنجاح لإدارة المشاريع');setPayrollBulkSelected([]);await refresh();
 }catch(e){notify(e.message)}finally{setSaving(false)}
}
function exportFinanceProjectCosts(){
 if(!financeWorkspaceAllowed()||!canExportProjectCosts(user))return;
 try{
  const co=payrollCompany==='__all__'?'':payrollCompany;
  const projects=rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived&&(!co||canonicalCompany(r.company)===canonicalCompany(co))).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'));
  const register=projectCostRegister(rows,payrollMonth,{assignedOnly:user.role==='project_manager'||restrictedDirectorPayroll(user)});
  if(!downloadProjectCostExport({rows,members,user,projects,month:payrollMonth,register,company:co}))return notify('لا توجد مراكز تكلفة ضمن الشركة المحددة والصلاحيات الحالية');
  notify('تم تجهيز كشف مراكز التكلفة وتفاصيل التحميل للتنزيل.');
 }catch(error){notify(error.message||'تعذر تجهيز ملف Excel');}
}
function cycleExport(){
 const head=['الشركة التابعة لها الموظف','الشركة المحمّل عليها الراتب','رقم مركز تكلفة المشروع','اسم مركز تكلفة المشروع','الشهر','الرقم الوظيفي','اسم الموظف','الراتب الأساسي','بدل السكن','بدل النقل','المكافآت','بدلات أخرى','ساعات إضافية','قيمة الإضافي','خصم الغياب','خصم السلف','خصومات أخرى','خصم إدارة المشاريع المجدول','الصافي بعد الخصومات المجدولة','المصروف','المتبقي للصرف','حالة الصرف','التحويل البنكي (المبلغ المدخل)','المتبقي كاش (محسوب)','حالة المراجعة','حالة إدراج الموظف','حالة المسير','رمز المشروع الموحد'];
 const data=cyclePayroll.map(r=>{const d=r.data,b=cycleBatchFor(r),pid=d.cost_project_id||d.project_id||'',project=rows.find(p=>p.module==='projects'&&p.id===pid);return [r.company,d.cost_company||r.company,project?.data?.code||project?.code||pid,project?.data?.name||'',d.month,registerIdentity(r).number,registerIdentity(r).name,d.basic,d.housing,d.transport,d.bonus,d.extra_allowance,d.overtime_hours,d.overtime,d.absence_deduction,d.advance_deduction,Number(d.deductions||0),registerAmounts(r).scheduled,registerAmounts(r).net,registerAmounts(r).paidAmount,registerAmounts(r).remaining,registerPaymentState(r),d.excluded?0:Number(projectedPayrollPayout(r,b).bank_amount||0),d.excluded?0:Number(projectedPayrollPayout(r,b).cash_amount||0),d.split_confirmed?'مراجع':'غير مراجع',d.excluded?'مستبعد من المسير':'مدرج',cycleStatus[b?.status]||b?.status||'',unifiedProjectCode(project)];});
 const bytes=workbookBytes([head,...data]);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download='مسيرات-'+payrollMonth+'-'+(payrollCompany==='__all__'?'جميع-الشركات':payrollCompany)+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function canPrintPayroll(){
 return Boolean(user&&permittedRead(user,'payroll')&&permission(user,'salary_data','view')&&permission(user,'payroll','print')&&permission(user,'payroll_batches','print'));
}
function printablePayrollRow(row){
 const b=cycleBatchFor(row);
 return Boolean(b&&cyclePayroll.includes(row)&&cycleRowIncluded(row)&&!row.data._archived&&
  row.company===b.company&&row.data.month===b.data.month&&row.data.net!=null&&Number.isFinite(Number(row.data.net)));
}
function printSalaryStatement(row){
 if(!canPrintPayroll()||!printablePayrollRow(row)){notify('لا يمكن طباعة هذا الراتب ضمن الصلاحيات والسجلات الحالية');return;}
 const b=cycleBatchFor(row),d=sentSuspensionView(row,rows).data;
 const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const logo=companyLogoPath(b.company,rows),brandPath='/api/files?brand=logo&document='+encodeURIComponent(row.id);
 const val=(label,value)=>'<tr><th>'+safe(label)+'</th><td>'+safe(value)+'</td></tr>';
 const amount=value=>Number(value||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' ريال';
 const state=cycleIndividualSent(row)&&cycleIndividualOpen(row)?'معتمد فرديًا ومحال للمالية':cycleStatus[b.status]||b.status;
 const cutoff=(d.suspension_parts||[]).find(p=>p.salary_treatment==='through_last_work_day');
 const credit=[['الأساسي',d.basic],['بدل السكن',d.housing],['بدل النقل',d.transport],['مكافآت',d.bonus],['بدلات أخرى',d.extra_allowance],['الإضافي ('+money(d.overtime_hours)+' ساعة)',d.overtime]];
 const debit=[['الغياب والإيقاف غير المدفوع',d.absence_deduction],['السلف',d.advance_deduction],['الخصومات المجدولة',d.scheduled_deduction],['خصومات أخرى',d.deductions]];
 const table=items=>items.map(([label,value])=>val(label,amount(value))).join('');
 const received=(method,label)=>{const proof=financeChannelProof(row,method);return Number(d[method+'_amount'])>0?'<div class="receipt-block"><h2>إقرار '+label+'</h2><p>أقر أنا / '+safe(d.employee_name)+' باستلام مبلغ '+safe(amount(d[method+'_amount']))+' '+(method==='cash'?'نقدًا':'عن طريق التحويل البنكي')+' عن راتب شهر '+safe(d.month)+'، وذلك بعد الاستلام الفعلي لهذه الطريقة فقط.</p><div class="signatures"><span>توقيع الموظف: __________________</span><span>تاريخ الاستلام: __________________</span></div>'+(method==='bank'?'<p>مرجع التحويل: '+safe(proof?.reference||'__________________')+'</p>':'')+'</div>':''};
 const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كشف راتب ${safe(d.employee_number)} · ${safe(b.data.month)}</title>
 <style>@page{size:A4 portrait;margin:13mm}*{box-sizing:border-box}body{margin:auto;max-width:182mm;font:13px/1.5 Tahoma,Arial,sans-serif;color:#173d34}header,section{display:flex;justify-content:space-between;align-items:center;gap:5mm}header{border-bottom:2px solid #ac8741;padding-bottom:3mm}header>div{flex:1 1 auto;min-width:0;text-align:right}header :is(img,canvas)[data-print-brand="logo"]{order:2;margin-inline-start:auto;flex:0 0 34mm;width:34mm;height:25mm;object-fit:contain}h1{font-size:22px;margin:1mm 0}h2{font-size:15px;margin:3mm 0 1mm}p{margin:2mm 0}table{border-collapse:collapse;width:100%;table-layout:fixed;margin:2mm 0}td,th{border:1px solid #d9d5c9;padding:2mm;text-align:right;overflow-wrap:anywhere}th{background:#f6f2e9;width:49%}section{align-items:flex-start}section div{flex:1;min-width:0}.total{background:#eaf1ed;border-block:1px solid #9db5ae;padding:3mm;font-size:17px}footer{margin-top:4mm;border-top:1px solid #ac8741;padding-top:2mm;font-size:11px}.receipt-block{margin-top:3mm;padding:2mm 3mm;border:1px solid #d9d5c9;border-radius:2mm;break-inside:avoid}.receipt-block h2{margin:0 0 1mm;font-size:13px}.receipt-block p{margin:1mm 0;font-size:12px}.signatures{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2mm;margin-top:3mm;font-size:11px}.approval-signatures{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3mm;margin-top:3mm;text-align:center;break-inside:avoid}.approval-signatures span{border-top:1px solid #aaa;padding-top:2mm;font-size:11px}button{padding:9px 16px;background:#19483c;color:white;border:0;border-radius:5px;cursor:pointer}@media print{button{display:none}body{print-color-adjust:exact}tr,section,footer{break-inside:avoid}}</style>
 </head><body><header><div><b>${safe(companyOfficialName(b.company,rows))}</b><h1>كشف راتب شهري</h1><span>${safe(b.data.month)} · ${safe(state)}</span></div><img data-print-brand="logo" data-brand-source="${safe(window.location.origin+(logo||brandPath))}" data-fallback="${logo?safe(window.location.origin+brandPath):''}" alt="شعار الشركة"></header>
 <table>${val('الموظف',d.employee_name)}${val('الرقم الوظيفي',d.employee_number)}${val('أيام الاستحقاق',payrollMonthDays(d.month)-Number(d.absence_days||0))}${val('أيام الغياب بما فيها الإيقاف غير المدفوع',Number(d.absence_days||0))}${cutoff?val('آخر يوم عمل',cutoff.last_work_day):''}</table>
 <section><div><h2>الاستحقاقات</h2><table>${table(credit)}</table></div><div><h2>الخصومات</h2><table>${table(debit)}</table></div></section>
 ${d.payout_rounding?'<table>'+val('الاستحقاق قبل التقريب',amount(d.payout_rounding.net_before))+val('فرق تقريب الصرف',amount(d.payout_rounding.adjustment))+'</table>':''}
 <p class="total"><strong>صافي الراتب المستحق &nbsp; ${safe(amount(d.net))}</strong></p>
 <table>${val('نقدًا',amount(d.cash_amount))}${val('تحويل بنكي',amount(d.bank_amount))}</table>
 ${received('cash','استلام المبلغ نقدًا')}${received('bank','استلام المبلغ بالتحويل البنكي')}
 <div class="approval-signatures"><span>إعداد المالية</span><span>مراجعة مسؤول الصرف</span><span>اعتماد المدير المالي</span></div>
 <footer>الإقرار يوقع بعد الاستلام الفعلي لكل مبلغ. لا يثبت الصرف بمجرد طباعة الكشف.</footer><p><button disabled onclick="window.print()">طباعة / حفظ PDF</button></p></body></html>`;
 const w=window.open('','_blank');
 if(!w){notify('يرجى السماح بالنوافذ المنبثقة للطباعة');return;}
 w.opener=null;w.document.open();w.document.write(html);w.document.close();void prepareBrandedPrintWindow(w,{logoCache:printLogoCache,fit:{suppressBrowserHeaders:true},paperLayout:companyPrintIdentity(b.company,rows).paperLayout});
}
function salaryPrintAction(row){
 return <>{financialDetailsAllowed()&&<button type="button" onClick={()=>openFinancialDetails(row)}>التفاصيل المالية</button>}{canPrintPayroll()&&printablePayrollRow(row)&&<button type="button" onClick={()=>printSalaryStatement(row)}><FileText size={15}/>طباعة كشف الراتب</button>}</>;
}
function printManagedPayroll(){
 if(!canPrintPayroll()||!payrollManagedBatch)return;
 const selected=payrollManagedFilteredRows.filter(printablePayrollRow);
 if(selected.length===1){printSalaryStatement(selected[0]);return;}
 printPayrollRows(selected,payrollManagedBatch.company,[payrollManagedBatch]);
}
function cyclePrint(){
 printPayrollRows(cyclePayroll.filter(printablePayrollRow),payrollCompany==='__all__'?'جميع الشركات':payrollCompany,cycleBatches);
}
function printPayrollRows(lines,title,batches){
 if(!canPrintPayroll()||!lines.length||!lines.every(printablePayrollRow)){notify('لا توجد رواتب متاحة للطباعة ضمن النطاق المحدد');return;}
 const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const groups=new Map();
 for(const row of lines){const company=cycleBatchFor(row)?.company||row.company;if(!groups.has(company))groups.set(company,[]);groups.get(company).push(row);}
 const renderCompany=(company,lines)=>{
 const total=k=>lines.reduce((n,r)=>n+Math.round(Number(projectedPayrollPayout(r,cycleBatchFor(r))[k]||0)*100),0)/100;
 const header=['م','الشركة التابعة لها الموظف','شركة تحميل الراتب','مركز تكلفة المشروع','الرقم الوظيفي','اسم الموظف','الحالة','الأساسي','بدل السكن','بدل النقل','إجمالي الأجر','مكافآت وبدلات','الساعات الإضافية','قيمة الساعات الإضافية','الخصومات','صافي الاستحقاق','كاش','تحويل بنكي','المراجعة'];
 const tr=(cells,cls='')=>'<tr class="'+cls+'">'+cells.map(v=>'<td>'+safe(v)+'</td>').join('')+'</tr>';
 const detail=lines.map((r,i)=>{const d=projectedPayrollPayout(r,cycleBatchFor(r));return tr([i+1,r.company,d.cost_company||r.company,cycleCostProjectName(d.cost_project_id||d.project_id,d.cost_project_name),d.employee_number,d.employee_name,(['inactive','موقوف','غير نشط'].includes(String(d.employment_status)))?'غير نشط':'نشط',money(d.basic),money(d.housing),money(d.transport),payrollWholeMoney(d.salary),money(Number(d.bonus||0)+Number(d.extra_allowance||0)),money(d.overtime_hours),money(d.overtime),money(Number(d.absence_deduction||0)+Number(d.advance_deduction||0)+Number(d.deductions||0)+Number(d.scheduled_deduction||0)),payrollWholeMoney(d.net),formatPayrollPayout(d.cash_amount),formatPayrollPayout(d.bank_amount),d.split_confirmed?'مراجع':'غير مراجع'])}).join('');
 const totalRow=tr(['الإجمالي','','','', '',lines.length+' موظف','',money(total('basic')),money(total('housing')),money(total('transport')),payrollWholeMoney(total('salary')),money(total('bonus')+total('extra_allowance')),money(total('overtime_hours')),money(total('overtime')),money(total('absence_deduction')+total('advance_deduction')+total('deductions')+total('scheduled_deduction')),payrollWholeMoney(total('net')),payrollWholeMoney(total('cash_amount')),payrollWholeMoney(total('bank_amount')),''],'total');

 const companyProfile=rows.find(r=>r.module==='company_profiles'&&r.company===company&&!r.data?._archived&&!r.data?._deleted);
 const printableLogo=companyLogoPath(company,rows),brandPath='/api/files?brand=logo&document='+encodeURIComponent(lines[0].id),logosrc=safe(window.location.origin+(printableLogo||brandPath));
 const printableCompanyName=companyOfficialName(company,rows);
 return `<section class="payroll-company-print"><header><div class="reg">سجل تجاري: ${safe(companyProfile?.data?.commercial_registration||'—')}</div><img data-print-brand="logo" data-brand-source="${logosrc}" data-fallback="${printableLogo?safe(window.location.origin+brandPath):''}" alt="شعار الشركة"/><div class="brand"><strong style="font-size:18px">${safe(printableCompanyName)}</strong><p style="font-size:11px;font-weight:bold">${safe(company)}</p></div></header><h1 style="text-align:center">مسير الرواتب الشهري</h1><div style="display:flex;justify-content:space-between;border:1px solid #777;padding:10px;margin:10px 0"><span>الشركة: ${safe(company)}</span><span>الشهر: ${safe(payrollMonth)}</span><span>عدد الموظفين: ${lines.length}</span></div><p>حالة الاعتماد: ${safe(batches.filter(b=>b.company===company).map(b=>b.company+': '+(cycleStatus[b.status]||b.status)).join(' | '))}</p>
 <table><thead><tr>${header.map(h=>'<th>'+safe(h)+'</th>').join('')}</tr></thead><tbody>${detail}${totalRow}</tbody></table>
 <div class="sign"><div>اعتماد إدارة المشاريع</div><div>صرف المالية أو المدير العام</div></div>
 <footer>إجمالي الأجر والصافي معروضان لأقرب ريال. للاعتمادات الجديدة يُقرب الصرف الفعلي عند الاعتماد ويُحفظ فرق التقريب؛ تبقى المبالغ المعتمدة سابقًا دون تغيير. هذه طباعة من سجل المنصة في تاريخ ${safe(new Date().toLocaleString('ar-SA'))}. لا تُعد دليلًا على صرف المبالغ ما لم تكن حالة المسير «تم الصرف».</footer>
</section>`;
 };
 const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>مسير رواتب ${safe(title)} - ${safe(payrollMonth)}</title><style>
 @page{size:A4 landscape;margin:10mm}body{font:11px Tajawal,Tahoma,Arial,sans-serif;color:#23332e;padding:8px;direction:rtl}header{display:grid;grid-template-columns:minmax(0,1fr) auto 36mm;gap:16px;align-items:center;border-bottom:2px solid #b3a06a;margin-bottom:12px;padding:4px 0 8px}header :is(img,canvas)[data-print-brand="logo"]{grid-column:3;grid-row:1;justify-self:end;width:36mm;height:25mm;object-fit:contain}header .brand{grid-column:1;grid-row:1;text-align:right;min-width:0}header .reg{grid-column:2;grid-row:1;text-align:right;padding:6px 0}h1{font-size:19px;margin:4px 0}p{margin:6px 0}table{border-collapse:collapse;width:100%;font-size:9px;table-layout:auto}th,td{border:1px solid #b9aa88;padding:6px 4px;text-align:center;white-space:normal}th{background:#eee7d6}tr:nth-child(even){background:#fbfaf6}.total{background:#e8dec3;font-weight:bold}.sign{display:flex;justify-content:space-around;gap:20px;margin-top:34px}.sign>div{border-top:1px solid #8a8a8a;padding-top:9px;flex:1;text-align:center;min-height:35px}footer{font-size:10px;margin-top:12px}button{padding:9px 16px;background:#b39247;border:0}@media print{button{display:none}}
 
 .payroll-company-print+.payroll-company-print{break-before:page;page-break-before:always}thead{display:table-header-group}tr,.sign{break-inside:avoid}
 </style></head><body>${[...groups].map(([company,items])=>renderCompany(company,items)).join('')}<button disabled onclick="window.print()">طباعة / حفظ PDF</button></body></html>`;
 const w=window.open('','_blank');if(!w){notify('يرجى السماح بالنوافذ المنبثقة للطباعة');return;}w.opener=null;w.document.open();w.document.write(html);w.document.close();void prepareBrandedPrintWindow(w,{logoCache:printLogoCache,fit:groups.size===1&&lines.length<=12?{landscape:true}:null,paperLayout:groups.size===1?companyPrintIdentity(groups.keys().next().value,rows).paperLayout:undefined}); // long and multi-company registers remain paginated.
}
function cycleReceipt(row){
 if(!canPrintPayroll()||!printablePayrollRow(row))return;
 const b=cycleBatchFor(row);
 if(!b||b.status!=='paid'||row.data.excluded){notify('لا يمكن توليد سند استلام لموظف مستبعد أو قبل توثيق الصرف');return;}
 const d=row.data||{};
 const safe=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const val=(name,value)=>'<tr><th>'+safe(name)+'</th><td>'+safe(value)+'</td></tr>';
 const receiptLogo=companyLogoPath(b.company,rows),brandPath='/api/files?brand=logo&document='+encodeURIComponent(row.id);
 const logoUrl=safe(window.location.origin+(receiptLogo||brandPath));
 const receipt='SAL-'+b.data.month.replace('-','')+'-'+String(d.employee_number||row.id).replace(/[^a-zA-Z0-9-]/g,'');
 const html=`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>سند استلام راتب ${safe(receipt)}</title><style>
 @page{size:A4 portrait;margin:10mm 12mm}*{box-sizing:border-box}html,body{margin:0;padding:0}body{font:12px/1.35 Tajawal,Tahoma,Arial,sans-serif;color:#183b33;direction:rtl;max-width:186mm;margin:auto}header{display:flex;align-items:center;justify-content:space-between;gap:5mm;text-align:right;border-bottom:2px solid #b89756;padding:0 0 3mm;margin:0 0 3mm}header :is(img,canvas)[data-print-brand="logo"]{order:2;margin-inline-start:auto;flex:0 0 34mm;width:34mm;height:25mm;object-fit:contain}.receipt-brand{flex:1 1 auto;min-width:0;text-align:right}h1{font-size:20px;margin:1mm 0}h2{font-size:15px;margin:1mm 0}p{margin:1mm 0}table{border-collapse:collapse;width:100%;margin:3mm 0;table-layout:fixed}th,td{border:1px solid #d3ccb8;padding:1.5mm 2.5mm;text-align:right;overflow-wrap:anywhere}th{width:40%;background:#f4efe2}tr{break-inside:avoid}.foot{border-top:1px solid #d2c6a9;margin-top:4mm;padding-top:3mm;display:grid;grid-template-columns:1fr 1fr;gap:3mm 6mm;break-inside:avoid;page-break-inside:avoid}.foot>div{break-inside:avoid;page-break-inside:avoid}.sign{border-bottom:1px dotted #888;height:9mm;margin-top:1mm}.note{background:#faf5e9;padding:2mm;margin:2mm 0}button{padding:8px 14px;background:#ad8a42;border:0;cursor:pointer}@media print{button{display:none}html,body{width:100%;max-width:none}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}header,table,.note,.foot{break-inside:avoid;page-break-inside:avoid}}
 </style></head><body><header><img data-print-brand="logo" data-brand-source="${logoUrl}" data-fallback="${receiptLogo?safe(window.location.origin+brandPath):''}" alt="شعار الشركة"><div class="receipt-brand"><h2>${safe(companyOfficialName(b.company,rows))}</h2><h1>سند استلام راتب شهري</h1><p>سند رقم: ${safe(receipt)} | شهر: ${safe(b.data.month)}</p></div></header>
 <table>${val('اسم الموظف',d.employee_name)}${val('الرقم الوظيفي',d.employee_number)}${val('الشركة',b.company)}${val('الراتب الأساسي',money(d.basic)+' ريال')}${val('بدل السكن',money(d.housing)+' ريال')}${val('بدل النقل',money(d.transport)+' ريال')}${val('عدد الساعات الإضافية',money(d.overtime_hours)+' ساعة')}${val('قيمة الساعات الإضافية',money(d.overtime)+' ريال')}${val('إجمالي الاستحقاق الصافي',money(d.net)+' ريال')}${val('المبلغ المستلم نقدًا',money(channelAmount(row,'cash')/100)+' ريال')}${val('المبلغ المحول بنكيًا',money(channelAmount(row,'bank')/100)+' ريال')}${val('مرجع إثبات الصرف',b.data.payment_reference)}${val('تاريخ الصرف',new Date(b.data.paid_at).toLocaleDateString('ar-SA'))}</table>
 ${d.payout_rounding?'<table>'+val('الاستحقاق قبل التقريب',money(d.payout_rounding.net_before)+' ريال')+val('فرق تقريب الصرف',money(d.payout_rounding.adjustment)+' ريال')+'</table>':''}
 <p class="note">أقر أنا الموظف الموضحة بياناته أعلاه باستلام مبالغ راتب الشهر حسب طريقتَي الصرف الموضحتين، مع مراعاة مطابقة التحويل البنكي لكشف البنك الفعلي.</p>
 <div class="foot">${['الموظف المستلم','المسؤول المباشر / مدير المشروع','شؤون الموظفين','المدير المخوّل'].map(n=>'<div><strong>'+n+'</strong><div class="sign"></div>الاسم: ...........................<p>التاريخ: ........................</p></div>').join('')}</div>
 <p style="font-size:10px;margin-top:3mm">صُدر هذا السند من منصة شؤون الموظفين بعد توثيق الصرف؛ ولا يغني عن إثبات التحويل البنكي أو توقيع استلام النقد.</p><button disabled onclick="window.print()">طباعة السند / حفظ PDF</button></body></html>`;
 const w=window.open('','_blank');if(!w){notify('فعّل السماح بالنوافذ المنبثقة لطباعة السند');return;}w.opener=null;w.document.open();w.document.write(html);w.document.close();void prepareBrandedPrintWindow(w,{logoCache:printLogoCache,fit:{suppressBrowserHeaders:true},paperLayout:companyPrintIdentity(b.company,rows).paperLayout});
}
const approved=scoped.filter(r=>r.status==='approved'),employeeCount=scoped.filter(r=>r.module==='employees').length,projectCount=scoped.filter(r=>r.module==='leave'&&r.status==='approved').length,contractTotal=scoped.filter(r=>r.module==='payroll').reduce((n,r)=>n+Number(r.data.net||0),0),pending=scoped.filter(r=>!['draft','approved','cancelled'].includes(r.status)).length;
function linkedEmployeeFor(form){
 if(!form)return null;
 const leave=form.data?.leave_id?rows.find(r=>r.id===form.data.leave_id&&r.module==='leave'&&r.company===form.company):null;
 const employeeId=form.data?.employee_id||leave?.data.employee_id;
 return rows.find(r=>r.module==='employees'&&r.id===employeeId&&r.company===form.company)||null;
}
const managedDepartment=user?.role==='project_manager'?permissionMap(user.permissions).department_request_submission:'';
function departmentRequestEmployee(employee){
 return !!managedDepartment&&employee?.module==='employees'&&employee.in_manager_register===true&&employee.id!==user.employee_id&&
  employee.data?.department===managedDepartment&&!employee.data?._archived&&!employee.data?._deleted;
}
function canSubmitOfficeDraft(row){
 return row.status==='draft'&&row.assigned_for_review===true&&['leave','advances','resignations'].includes(row.module)&&permittedWrite(user||{},row.module)&&
  departmentRequestEmployee(rows.find(e=>e.id===row.data?.employee_id));
}
function applyEmployeeToForm(employeeId){
 const employee=rows.find(r=>r.module==='employees'&&r.id===employeeId&&(isEmployeeRequestModule(module)&&!edit.id?requestEmployeeMatchesCompany(r,edit.requestCompanyFilter||edit.company,companies,edit.data.employee_id):r.company===edit.company||
  (['leave','advances','resignations','warnings'].includes(module)&&departmentRequestEmployee(r))));
 const recordCompany=employee?.company||edit.company;
 const d=employee?.data||{};
 const changes={employee_id:employeeId};
 if(module==='work_suspensions'&&employeeId!==edit.data.employee_id&&String(edit.data.notes||'').startsWith('نفيدكم، السيد / ')&&edit.data.notes.includes('تاريخ انتهاء فترة التجربة المسجل')){
  changes.notes='';
 }

 if(module==='terminations'&&employeeId!==edit.data.employee_id)changes.resignation_id=approvedResignationsFor(rows,recordCompany,employeeId)[0]?.id||'';
 if(module==='settlements'&&employee){
  const salary=Number(d.salary||0), balance=employeeRegisterValue(employee,'current_leave',rows);
  const leaveDays=typeof balance==='number'&&Number.isFinite(balance)?Math.max(0,balance):null;
  const leaveAmount=leaveDays===null||!Number.isFinite(salary)?null:Math.round(leaveDays*salary/30*100)/100;
  const termination=rows.filter(r=>r.module==='terminations'&&r.data?.employee_id===employeeId&&['approved','completed','paid'].includes(r.status)&&!r.data?._deleted).sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||'')))[0]?.data;
  const last=termination?.last_work_date||termination?.last_day||'';
  const hire=d.hire_date||'';
  const elapsed=hire&&last?Math.floor((Date.parse(last)-Date.parse(hire))/86400000):NaN;
  Object.assign(changes,{monthly_salary:String(d.salary??''),beneficiary_name:d.name||'',beneficiary_identity:d.identity||'',bank_name:d.bank||'',bank_code:d.bank_code||'',account_no:d.account_no||d.account_number||'',iban:d.iban||'',rejoining_date:hire,last_work_date:last,wages_from:'',wages_to:last,service_days:Number.isFinite(elapsed)&&elapsed>=0?String(elapsed):'',termination_reason:termination?.reason||termination?.termination_reason||'',leave_days:leaveDays===null?'':String(leaveDays),leave_amount:leaveAmount===null?'':String(leaveAmount),amount:leaveAmount===null?'':String(leaveAmount),wages_amount:'',ticket_amount:'',service_amount:'',other_amount:'',deductions:'',amount_words:'',ticket_note:'',other_note:'',deduction_note:''});
 }
 if(module==='leave'&&employee)changes.contact_phone=d.phone||'';
 if(module==='appointments'&&employee){
  const project=rows.find(r=>r.module==='projects'&&r.id===d.project_id&&r.company===edit.company);
  changes.direct_manager=employeeRegisterValue(employee,'manager',rows,members)||(project?projectManagerName(project,false):'')||d.manager||'';
  changes.work_location=project?.data.name||d.department||'';
 }
 const next={...edit.data,...changes,project_id:d.project_id||''};
 if(module==='leave'&&employee){if(edit.data.employee_id!==employeeId)delete next.leave_salary_basis;Object.assign(next,automaticLeaveSplit(next,employeeId,recordCompany)||{});}
 setEdit({...edit,company:recordCompany,data:next,...(isEmployeeRequestModule(module)&&!edit.id?{requestCompanyFilter:edit.requestCompanyFilter||edit.company}:{})});
}
function applyLeaveToForm(leaveId){
 const leave=rows.find(r=>r.module==='leave'&&r.id===leaveId&&(!edit.id&&isEmployeeRequestModule(module)?requestMatchesCompany(r,edit.requestCompanyFilter||edit.company,requestRecordIndex,companies):r.company===edit.company));
 const employee=leave?rows.find(r=>r.module==='employees'&&r.id===leave.data.employee_id&&r.company===leave.company):null;
 const next={...edit.data,leave_id:leaveId};
 if(module==='leave_dues'){
  next.employee_id=employee?.id||'';
  next.salary_basis=String(leave?.data?.leave_salary_basis??leave?.data?.employee_snapshot?.salary??employee?.data?.salary??0);
  next.days=leave?String(leave.data.days||0):'0';
  if(!edit.id&&leaveId!==edit.data.leave_id)Object.assign(next,travelTicketSelectionFields(requestedTravelTicketCount(leave,leave?.leave_ticket_balance||employee?.employee_ticket_summary)));
 }
 if(module==='returns'){next.employee_id=employee?.id||'';next.leave_start=leave?.data.start||'';next.leave_end=leave?.data.end||'';next.expected_return=leave?.data.expected_return||leaveNextDate(leave?.data.end)||'';next.actual_return=edit.data.leave_id===leaveId?edit.data.actual_return||'':'';}
 setEdit({...edit,company:leave?.company||edit.company,data:next,...(!edit.id&&isEmployeeRequestModule(module)?{requestCompanyFilter:edit.requestCompanyFilter||edit.company}:{})});
 }
 function isYearClaimComposer(){return module==='leave_dues'&&Boolean(edit)&&!edit.id&&edit.annualClaimMode!=='request';}
 function applyDuesEmployeeToForm(employeeId){
  const employee=rows.find(r=>r.id===employeeId&&r.module==='employees'&&(!edit.id?requestEmployeeMatchesCompany(r,edit.requestCompanyFilter||edit.company,companies,edit.data.employee_id):r.company===edit.company));
  setEdit({...edit,company:employee?.company||edit.company,...(!edit.id?{requestCompanyFilter:edit.requestCompanyFilter||edit.company}:{}),data:{...edit.data,employee_id:employeeId,leave_id:'',salary_basis:employee?String(employee.data.salary||0):'0',days:'0',...(!edit.id&&employeeId!==edit.data.employee_id?travelTicketSelectionFields(0):{})}});
 }
 function applyAdvanceToForm(advanceId){
  const advance=rows.find(r=>r.id===advanceId&&r.module==='advances'&&(!edit.id?requestMatchesCompany(r,edit.requestCompanyFilter||edit.company,requestRecordIndex,companies):r.company===edit.company||r.id===edit.data.advance_id));
  const owner=advance?.data?.payroll_deduction_employee_id||advance?.data?.employee_id;
  const recordCompany=advance&&!edit.id?advanceRepaymentCompany(advance,owner,String(edit.data.date||'').slice(0,7)):edit.company;
  setEdit({...edit,company:recordCompany||edit.company,...(!edit.id?{requestCompanyFilter:edit.requestCompanyFilter||edit.company}:{}),data:{...edit.data,advance_id:advanceId}});
 }
 function applyAmendedLeaveDays(value){
 const n=Number(value),end=leaveAmendmentEndDate(edit.data.start,n,edit.data.holiday_dates,edit.data.holiday_policy||'include',edit.data.leave_type||'annual');
 if(!String(value).trim()||!end){setEdit(p=>({...p,amendDaysInput:value,amendError:''}));return;}
 applyLeaveField('end',end);
 }
 function applyLeaveField(key,value){
 const next={...edit.data,[key]:value};
 if(key==='leave_type'&&value==='annual'&&edit.data.leave_type!=='annual'){next.leave_payment='';next.unpaid_days='0'}
 if(key==='leave_type'&&value==='unpaid'){next.leave_payment='unpaid';next.unpaid_days=String(next.days||0)}
 if(key==='leave_type'&&value!=='annual'&&value!=='unpaid'){next.leave_payment='paid';next.unpaid_days='0'}
 if(key==='leave_payment'){next.unpaid_days=value==='unpaid'?String(next.days||0):value==='paid'?'0':String(next.unpaid_days==='0'?'1':next.unpaid_days||1);if(edit.amendingApprovedLeave&&value==='mixed')next.unpaid_days=String(Math.max(1,Math.min(Number(next.days||0)-1,Number(next.unpaid_days)||1)))}
 const fixed=fixedLeaveDays(next.leave_type);
 if(fixed!==null&&(key==='leave_type'||key==='start')){
  const days=fixedLeaveDays(next.leave_type);
  next.days=String(days);next.end=leaveEndDate(next.start,days);
 }else if(key==='start'&&next.start&&next.end&&next.end<next.start)next.end=next.start;
 const raw=String(next.holiday_dates||'').split(',').filter(Boolean);
 if(next.start&&next.end){
  next.expected_return=leaveNextDate(next.end);
  next.holiday_dates=[...new Set(raw.filter(date=>date>=next.start&&date<=next.end))].sort().join(',');
  if(fixed!==null)next.holiday_policy='include';
  try{const days=leaveChargedDays(next.start,next.end,next.holiday_dates,next.holiday_policy||'include');next.days=days===null?'':String(days);}catch{next.days='';}
 }else {next.days='';next.expected_return='';}
 if(next.leave_payment==='unpaid')next.unpaid_days=String(next.days||0);
 if(next.leave_payment==='paid')next.unpaid_days='0';
  if(next.leave_type==='annual'&&next.employee_id)Object.assign(next,automaticLeaveSplit(next,next.employee_id,edit.company)||{});
 if(key==='ticket'&&value==='no')next.ticket_due_date='';
 if(edit.amendingApprovedLeave&&next.leave_type==='annual'&&next.leave_payment==='mixed')next.paid_days=Math.max(0,Number(next.days||0)-Number(next.unpaid_days||0));
 setEdit({...edit,data:next,...(edit.amendingApprovedLeave?{amendDaysInput:undefined,amendError:''}:{})});
}
function addLeaveHolidayDate(){
 if(!leaveHolidayCandidate||!edit?.data)return;
 const {start,end}=edit.data;
 if(!start||!end||leaveHolidayCandidate<start||leaveHolidayCandidate>end){notify('يجب أن يكون يوم العطلة داخل فترة الإجازة');return}
 const dates=String(edit.data.holiday_dates||'').split(',').filter(Boolean);
 if(dates.includes(leaveHolidayCandidate)){notify('هذا اليوم مضاف مسبقًا');return}
 applyLeaveField('holiday_dates',[...dates,leaveHolidayCandidate].sort().join(','));
 setLeaveHolidayCandidate('');
}
const managerDirectoryForRequest=(record,companyName)=>{
 const employee=rows.find(r=>r.id===record?.data?.employee_id&&r.module==='employees');
 const employeeData=employee?.data||{};
 const directRef=employeeData.direct_manager_id||record?.data?.employee_snapshot?.direct_manager_id;
 const directRow=rows.find(r=>r.id===directRef&&r.company===companyName&&r.module==='project_managers');
 const projectId=record?.data?.project_id||employeeData.project_id;
 const project=rows.find(r=>r.id===projectId&&r.module==='projects'&&(r.company===companyName||Array.isArray(r.data?._shared_companies)&&r.data._shared_companies.includes(companyName)));
 const directEmail=String((employee?employeeManagerAssignment(employee,rows).email:'')||directRow?.data.email||employeeData.manager_email||record?.data?.direct_manager?.email||'').trim().toLowerCase();
 const directFallback=employeeData.manager||directRow?.data.name||record?.data?.direct_manager?.name||'';
 const directName=directEmail?managerDisplayLabel(directEmail,rows,directFallback,companyName,members):directFallback;
 if(!project)return {project:'غير محدد',name:directName,email:directEmail,phone:directRow?.data.phone||'',direct_name:directName,direct_email:directEmail};
 const effectiveEmail=String(project.data.manager_email||'').trim().toLowerCase();
 const projectManager=rows.find(r=>r.module==='project_managers'&&r.company===companyName&&String(r.data.email||'').toLowerCase()===effectiveEmail);
 return {project:project.data.name||'',name:effectiveEmail?managerDisplayLabel(effectiveEmail,rows,project.data.manager_name||projectManager?.data.name,companyName,members):project.data.manager_name||'',email:effectiveEmail,phone:projectManager?.data.phone||'',direct_name:directName,direct_email:directEmail};
};
function startEdit(row){return startEditWithEmployee(row);}
function startEditWithEmployee(row,leaveEmployee=null){
 if(leaveEmployee&&(module!=='leave'||!permittedWrite(user||{},'leave')||!leaveRequestEmployees(rows,company,companies).some(e=>e.id===leaveEmployee.id)))return;
 if(module==='employees'&&(managerEmployeeRole||wideHrEmployeeForm||row?.can_edit_employee_profile)&&row){openManagerProfile(row);return;}
 if(module==='employees'&&!row&&['project_manager','projects_director'].includes(user?.role)){openManagerNewEmployee();return;}
 setFormError('');
 if(module==='projects'){setProjectCompanySearch('');setProjectManagerSearch('')}
 if(module==='project_managers')setManagerRecordSearch('');
 if(module==='employees'){setEmployeeReadOnly(false);setEmployeeProjectSearch('');setEmployeeManagerSearch('')}
 if(!company&&!row&&!leaveEmployee){notify('اختر الشركة أولاً، ثم أضف السجل');return}
 if(row){setLeaveHolidayCandidate('');setEdit({...row,data:{...row.data,...(module==='scheduled_deductions'?{deduction_type:row.data.deduction_type||'unclassified'}:{}),...(module==='leave'?leaveDraftDurationFields(row.data):{}),holiday_policy:row.data.holiday_policy||'include',ticket:row.data.ticket==='نعم'?'yes':row.data.ticket==='لا'?'no':row.data.ticket||'no',expected_return:module==='leave'?leaveNextDate(row.data.end):row.data.expected_return}});return}
 // A genuinely new employee must never inherit an existing record id, revision, or transfer details.
 const defaultData=Object.fromEntries(spec.fields.map(f=>[f.key,f.type==='number'?'0':f.type==='date'?saudiDate():f.type==='month'?saudiDate().slice(0,7):f.key==='opening_leave_confirmed'?'no':f.type==='sponsorship'?'yes':f.type==='method'?'bank':f.type==='employment'?'active':f.type==='leave_type'?'annual':f.type==='warning_type'?'first':f.type==='case_status'?'draft':'']));
 if(['vehicles','office_rents'].includes(module))for(const f of spec.fields){if(f.type==='date')defaultData[f.key]='';if(f.required&&f.type==='number')defaultData[f.key]='';}
 if(module==='work_suspensions')defaultData.last_work_day='';
 if(module==='scheduled_deductions')defaultData.installments='1';
 if(module==='employees'){defaultData.leave_restart_date='';defaultData.working_company=company;defaultData.leave_balance_mode='auto';defaultData.contract_expiry_mode='auto';defaultData.manual_leave_entitlement='';defaultData.opening_leave='0';defaultData.opening_leave_confirmed='no';}
 if(module==='leave'){defaultData.holiday_policy='include';defaultData.holiday_dates='';defaultData.leave_payment='';defaultData.unpaid_days='0';defaultData.days='1';defaultData.ticket='no';defaultData.ticket_due_date='';defaultData.expected_return=leaveNextDate(defaultData.end);}if(module==='advances'){defaultData.installments='1';defaultData.first_month=saudiDate().slice(0,7);defaultData.schedule_mode='auto';}setLeaveHolidayCandidate('');if(leaveEmployee){const recordCompany=leaveEmployee.company;Object.assign(defaultData,{employee_id:leaveEmployee.id,project_id:leaveEmployee.data?.project_id||'',contact_phone:leaveEmployee.data?.phone||''});Object.assign(defaultData,automaticLeaveSplit(defaultData,leaveEmployee.id,recordCompany)||{});setLinkedEmployee(null);setEdit({company:recordCompany,requestCompanyFilter:employeeSponsorshipCompany(leaveEmployee,companies),data:defaultData});}else setEdit({company,data:defaultData});
}
function exportRows(){const fields=module==='employees'?tableFields:projectRegisterFields,extras=[...new Set(list.flatMap(r=>Object.keys(r.data.extra_fields||{})))];const financial=false;const headers=['الشركة',...fields.map(f=>f.label),...(financial?['الراتب الأساسي (65%)','بدل السكن (25%)','بدل الترحيل (10%)','الاستحقاق السنوي الحالي','الرصيد المتبقي الحالي']:[]),...extras,'مرحلة الاعتماد'];const data=list.map(r=>{const used=rows.filter(x=>x.module==='leave'&&x.status==='approved'&&!isFullyPaidLeave(x.data.leave_type)&&(x.data.balance_deducted??(!x.data.leave_type||x.data.leave_type==='annual'))&&x.data.employee_id===r.id).reduce((n,x)=>n+Number(x.data.days),0);const service=annualLeave(r.data.hire_date);const balance=service||r.data.opening_leave_confirmed==='yes'?(service?.accrued||0)+(r.data.opening_leave_confirmed==='yes'?Number(r.data.opening_leave||0):0)-used:'أكمل تاريخ التعيين';return [r.company,...fields.map(f=>module==='employees'&&f.key==='contract_expiry'&&r.data?.contract_expiry_mode!=='manual'?nextContractExpiry(r.data?.hire_date,today):module==='employees'?employeeRegisterValue(r,f.key,rows,members):module==='projects'?projectRegisterValue(r,f.key,rows,members):module==='scheduled_deductions'&&f.key==='deduction_type'?deductionTypeLabel(r.data?.deduction_type):r.data[f.key]??''),...(financial?[Number(r.data.basic||0),Number(r.data.housing||0),Number(r.data.transport||0),r.data.sponsorship==='yes'?(service?.annual??''):r.data.annual_days||'',balance]:[]),...extras.map(k=>r.data.extra_fields?.[k]??''),states[r.status]||r.status]});const bytes=workbookBytes([headers,...data]);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=module+'-export.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

function printManagerOrganization(){
 const key=employeeFieldFilters.project_manager_filter;
 if(!key||!permittedRead(user||{},'employees')||!permission(user,'employees','print'))return;
 const manager=managerProjectDirectory.find(m=>m.key===key);
 if(!manager)return;
 const groups=organizationGroups(rows,scoped,key);
 if(!groups.length){notify('لا يوجد موظفون مخصصون لهذا المدير');return;}
 const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const table=groups.map(g=>'<section><h2>'+safe(g.name)+' · '+g.staff.length+' موظف</h2><table><thead><tr><th>الرقم الوظيفي</th><th>اسم الموظف</th><th>المسمى الوظيفي</th><th>القسم</th><th>الحالة</th></tr></thead><tbody>'+g.staff.map(e=>'<tr>'+[e.code,e.name,e.job,e.department,e.status].map(v=>'<td>'+safe(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></section>').join('');
 const w=window.open('','_blank');if(!w){notify('يرجى السماح بالنوافذ المنبثقة للطباعة');return;}
 w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>الهيكل التنظيمي — ${safe(manager.name)}</title><style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font:12px/1.6 Tahoma,Arial,sans-serif;color:#20382e;margin:0}section{border-inline-start:3px solid #a58b54;padding-inline-start:8px;margin-top:12px}header{text-align:center;border-bottom:2px solid #ad9259;padding:12px}h1{font-size:22px;margin:4px}h2{font-size:14px;background:#e8f1ed;padding:8px;margin-bottom:0;break-after:avoid}table{width:100%;border-collapse:collapse}thead{display:table-header-group}th,td{border:1px solid #d8e1dc;text-align:right;padding:6px}th{background:#f4f6f5}tr{break-inside:avoid}button{padding:9px;margin:10px 0}@media print{button{display:none}}</style></head><body><header><strong>${safe(companyOfficialName(manager.company,rows))}</strong><h1>الهيكل التنظيمي للموظفين</h1><div>مدير المشروع: <b>${safe(manager.name)}</b></div><div>${groups.length} مجموعة · ${groups.reduce((n,g)=>n+g.staff.length,0)} موظف · ${safe(saudiDate())}</div></header>${table}<button onclick="window.print()">طباعة / حفظ PDF</button></body></html>`);
 w.document.close();installSinglePagePrint(w);
}
function shareApprovedPayroll(batch){
 if(!financeWorkspaceAllowed()||!canPrintPayroll()||!permittedRead(user||{},'payroll_batches'))return;
 const message=approvedPayrollNotice(batch,window.location.origin);
 if(!message){notify('المشاركة متاحة بعد اعتماد إدارة المشاريع فقط');return;}
 setPayrollSharePhone('');setPayrollShare(batch);
}
function sendPayrollWhatsApp(){
 if(!financeWorkspaceAllowed()||!payrollShare||!canPrintPayroll()||!permittedRead(user||{},'payroll_batches'))return;
 const latest=rows.find(r=>r.id===payrollShare.id&&r.module==='payroll_batches'&&!r.data?._deleted&&!r.data?._archived);
 const message=approvedPayrollNotice(latest,window.location.origin);if(!message){notify('المسير غير معتمد أو لم يعد متاحًا');return;}
 let phone=payrollSharePhone.trim().replace(/[+\\s()-]/g,'').replace(/^00/,'');if(/^05[0-9]{8}$/.test(phone))phone='966'+phone.slice(1);
 if(phone&&!/^[1-9][0-9]{7,14}$/.test(phone)){notify('أدخل رقم واتساب صحيحًا مع رمز الدولة');return;}
 window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message),'_blank','noopener,noreferrer');notify('تم فتح طلب المشاركة؛ أكّد الإرسال داخل واتساب');
}
function printModuleRegister(){
 if(!spec)return;
 const safe=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const chosenCompany=company||'جميع الشركات';
 const profile=rows.find(r=>r.module==='company_profiles'&&r.company===company);
 const companyName=company?companyOfficialName(company,rows):chosenCompany;
 const fields=module==='employees'?tableFields:projectRegisterFields;
 const limited=module==='office_rents'?tableFields:fields.slice(0,8);
 const tableHeaders=['م','الشركة',...limited.map(f=>f.label),'الحالة'];
 const cells=entry=>[entry.index+1,entry.row.company,...limited.map(f=>module==='employees'?registerDisplay(entry.row,f):display(entry.row,f)),states[entry.row.status]||entry.row.status||'—'];
 const td=(value,tag='td')=>'<'+tag+'>'+safe(value)+'</'+tag+'>';
 const tableRows=list.map((row,index)=>'<tr>'+cells({row,index}).map(value=>td(value)).join('')+'</tr>').join('');
 const emptyBody='<tr><td colspan="'+tableHeaders.length+'" class="empty-state">لا توجد سجلات مسجلة ضمن الشركة أو الفلاتر المحددة. هذا نموذج استعراض فارغ وليس مستندًا معتمدًا.</td></tr>';
 const contact=[profile?.data.phone,profile?.data.mobile,profile?.data.email,profile?.data.website,profile?.data.address].filter(Boolean).map(safe).join(' | ');
 const registerLogoPath=company?companyLogoPath(company,rows):'';
 const logo=registerLogoPath?safe(window.location.origin+registerLogoPath):'';
 const registrationLogo=logo?'<img data-print-brand="logo" data-brand-source="'+logo+'" alt="شعار '+safe(companyName)+'">':'';
 const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${safe(spec.label)} - ${safe(chosenCompany)}</title><style>
 @page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font:13px/1.6 Tahoma,Arial,sans-serif;color:#272821;direction:rtl;margin:0;padding:12px}header{display:grid;grid-template-columns:170px minmax(0,1fr);gap:16px;align-items:center;min-height:100px;padding:9px 0 13px;border-bottom:2px solid #b3a06a;direction:rtl}header .brand-block{display:flex;align-items:center;gap:16px;min-width:0}header>div{min-width:0}header :is(img,canvas)[data-print-brand="logo"]{order:2;margin-inline-start:auto;width:36mm;height:25mm;flex:0 0 36mm;object-fit:contain}header .brand{text-align:right;padding:0 8px 7px;min-width:0;flex:1;overflow-wrap:normal;word-break:normal}header .brand strong{display:block;font-size:20px;line-height:1.55;font-weight:800;white-space:normal;word-break:normal}header .brand small{display:block;font:700 12px Tahoma,Arial,sans-serif;margin-top:3px;line-height:1.5}header .registration{text-align:right;font-size:12px;color:#5c523c}h1{text-align:center;font-size:21px;margin:12px 0 4px;font-weight:800}h2{text-align:center;font-size:13px;color:#957839;margin:0 0 12px}.info{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #555;background:#fff;margin-bottom:15px;gap:0}.info span{padding:11px;text-align:center;border-left:1px solid #555;font-weight:700}.info span:last-child{border-left:0}table{width:100%;border-collapse:collapse;table-layout:auto}th,td{border:1px solid #8e8c80;padding:10px 8px;text-align:right;overflow-wrap:anywhere;font-size:12px;line-height:1.65}th{background:#eae3d0;color:#282820;font-weight:bold}tr{break-inside:avoid}tbody tr:nth-child(even){background:#fcfaf5}.empty-state{text-align:center;height:65px;color:#796d56;font-size:13px}.approval-title{margin-top:19px;border:1px solid #777;background:#fff;padding:10px;text-align:center;font-weight:700}.approval{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #777;border-top:0}.approval>div{min-height:108px;padding:12px;border-left:1px solid #777}.approval>div:last-child{border-left:0}.approval p{margin-top:18px;border-bottom:1px dotted #888;width:90%}footer{border-top:2px solid #ad985f;margin-top:16px;padding:10px;text-align:center;font-size:11px;overflow-wrap:anywhere}.notice{font-size:11px;color:#797265;margin-top:10px;text-align:center}button{background:#b9964b;color:#1e1b13;border:0;padding:10px 15px;margin:20px 0;cursor:pointer}@media print{button{display:none}body{padding:0}th{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
 </style></head><body><header><div class="registration">سجل تجاري: ${safe(profile?.data.commercial_registration||(company==='مسكن الكيان'?'7028881634':'—'))}</div><div class="brand-block">${registrationLogo}<div class="brand"><strong>${safe(companyName)}</strong><small>${company==='مسكن الكيان'?'MASKAN ALKAYAN CONTRACTING CO.':safe(companyName)}</small></div></div></header><div class="party" style="display:flex;justify-content:space-between;margin:13px 0;font-weight:bold"><span>السادة: ${safe(companyName)}</span><span>المحترمون</span></div><h1>${safe(spec.label)}</h1><h2>${safe(spec.singular)} | سجل النماذج</h2><div class="info"><span>الشركة: ${safe(chosenCompany)}</span><span>عدد السجلات: ${list.length}</span><span>تاريخ الإصدار: ${safe(new Date().toLocaleDateString('ar-SA'))}</span></div><table><thead><tr>${tableHeaders.map(h=>td(h,'th')).join('')}</tr></thead><tbody>${tableRows||emptyBody}</tbody></table><div class="approval-title">الاعتماد والتوقيع / APPROVAL & SIGNATURE</div><div class="approval">${['إعداد شؤون الموظفين','مدير المشروع','الجهة المختصة','الاعتماد'].map(t=>'<div><b>'+safe(t)+'</b><p>الاسم:</p><p>التوقيع:</p></div>').join('')}</div><div class="notice">الاعتمادات الورقية لا تغيّر حالة اعتماد السجلات الإلكترونية. لا يُعد هذا التقرير دليلًا على الصرف.</div><footer>${contact||safe(companyName)+' | إدارة شؤون الموظفين'}</footer><button disabled onclick="window.print()">طباعة / حفظ PDF</button></body></html>`;
 const win=window.open('','_blank');if(!win){notify('اسمح بالنوافذ المنبثقة لفتح قالب الطباعة الرسمي');return;}
 win.opener=null;win.document.open();win.document.write(html);win.document.close();void prepareBrandedPrintWindow(win,{logoCache:printLogoCache,fit:{landscape:true},paperLayout:company?companyPrintIdentity(company,rows).paperLayout:undefined});
}
function template(){const bytes=workbookBytes([['الشركة',...(module==='employees'?[...new Set([...employeeRegisterFields.map(f=>f.label),...spec.fields.map(f=>f.label)])]:spec.fields.map(f=>f.label))]]);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=module+'-template.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function readImport(file){try{if(!file)return;if(file.size>2e6)throw Error('الحد الأقصى 2 ميجابايت');const data=file.name.toLowerCase().endsWith('.xlsx')?readXlsx(new Uint8Array(await file.arrayBuffer())):csvParse(await file.text()),headers=data.shift();if(!headers.includes('الشركة'))throw Error('استخدم القالب الذي يتضمن عمود الشركة');if(data.length>500)throw Error('الحد الأقصى 500 سجل لكل دفعة');const aliases={code:['الرقم الوظيفي'],name:['اسم الموظف','الاسم الكامل'],identity:['الهوية أو الإقامة','رقم الهوية/الإقامة'],home_phone:['هاتف الموظف في البلد الأم'],payment_method:['طريقة الصرف'],hire_date:['تاريخ التعيين'],opening_leave:['رصيد افتتاحي للإجازات'],annual_days:['الاستحقاق السنوي'],sponsorship:['حالة الكفالة'],salary:['الأجر الشهري الإجمالي'],job:['المسمى الوظيفي'],project_id:['رقم المشروع','اسم المشروع'],bank:['البنك'],method:['طريقة الصرف']};const prepared=data.map((r,i)=>({line:i+2,company:canonicalCompany(r[headers.indexOf('الشركة')]),data:Object.fromEntries(spec.fields.map(f=>{let j=headers.indexOf(f.label);if(j<0)j=headers.findIndex(h=>(aliases[f.key]||[]).includes(h));let v=r[j]??'';if(relationModules[f.type]&&v){const target=rows.filter(row=>row.module===relationModules[f.type]&&(row.company===canonicalCompany(r[headers.indexOf('الشركة')])||(row.data._shared_companies||[]).includes(canonicalCompany(r[headers.indexOf('الشركة')])))&&(row.id===v||String(row.data._legacy?.id)===String(v)||row.data.code===v||row.data.name===v));if(target.length===1)v=target[0].id;}if(f.type==='date'&&/^\d+(\.\d+)?$/.test(v)&&Number(v)>20000)v=new Date(Date.UTC(1899,11,30)+Number(v)*86400000).toISOString().slice(0,10);if(enumOptions[f.type])v=enumOptions[f.type].find(o=>o[0]===v||o[1]===v)?.[0]||v||({sponsorship:'unknown',employment:'needs_review',method:'bank'}[f.type]||'');return [f.key,v]}))}));setImportRows(prepared)}catch(e){notify(e.message)}}
async function confirmImport(){setSaving(true);let ok=0,failed=[];for(const r of importRows){try{await post({action:'save',module,...r});ok++}catch(e){failed.push({...r,error:e.message})}}setImportRows(failed.length?failed:null);notify(`تم حفظ ${ok} سجل. تعذر حفظ ${failed.length} سجل.`);setSaving(false);await refresh()}
const memberRoleLabel={admin:'المدير العام',administrative_assistant:'مساعد الإدارة',hr:'شؤون الموظفين',finance:'الإدارة المالية',procurement:'قسم المشتريات',project_manager:'مدير مشروع',projects_director:'إدارة المشاريع',administrative_manager:'المدير الإداري',employee:'موظف'};
const memberSearchText=x=>[x.email,x.username||'',memberRoleLabel[x.role]||x.role,x.role,x.companies||'',x.projects||'',...Object.entries(permissionMap(x.permissions)).map(([key,value])=>key+':'+value)].join(' ').toLocaleLowerCase('ar');
const financePermissions=(role,raw,action)=>{const p=permissionMap(raw);if(role==='admin')return true;if(role==='project_manager'&&!['view','progress','certify','print','export'].includes(action))return false;const v=p[action==='certify'?'client_installments:approve':action==='progress'?'client_finance_progress:edit':'client_finance:'+action];if(typeof v==='boolean')return v;return action==='view'?['finance','hr','projects_director'].includes(role):action==='edit'?role==='finance':false};
const financeModules=[...Object.keys(modules).flatMap(k=>k==='projects'?[k,pricingPermissionKey]:[k]),'client_finance'];
 const accountPermissionLabel=k=>k===pricingPermissionKey?pricingPermissionLabel:modules[k]?.label||'المطالبات المالية واستحقاقات العملاء';
const memberPermissionRows=m=>financeModules.map(k=>{const stored=permissionMap(m.permissions);const permitted=(action)=>k===pricingPermissionKey?pricingPermission(m,action):k==='client_finance'?financePermissions(m.role,stored,action):m.role==='admin'||(action==='view'?permittedRead(m,k):action==='edit'?permittedWrite(m,k):permittedRead(m,k)&&permissionChoice(m.role,stored,k,'approve'));return {key:k,label:accountPermissionLabel(k),source:['view','edit','approve'].some(a=>typeof stored[k+':'+a]==='boolean')?'مخصص':'افتراضي للدور',view:permitted('view'),edit:permitted('edit'),approve:permitted('approve'),saved:stored}});
const visibleMembers=members.filter(m=>(!memberSearch||memberSearchText(m).includes(memberSearch.trim().toLocaleLowerCase('ar')))&&(!memberRoleFilter||m.role===memberRoleFilter)&&(!memberUserFilter||(memberUserFilter==='named'?!!m.username:!m.username))&&(!memberStatusFilter||(memberStatusFilter==='active'?m.is_active!==false:memberStatusFilter==='inactive'?m.is_active===false:false)));
function memberExport(){const data=[['البريد الإلكتروني','اسم المستخدم','الدور','الشركات','المشاريع'],...visibleMembers.map(m=>[m.email,m.username||'',memberRoleLabel[m.role]||m.role,m.companies,m.projects])];const csv=data.map(row=>row.map(csvEscape).join(',')).join('\\r\\n');download('maskan_hr_users.csv',csv);}
function memberPrint(){printScopedRecord(window,document.querySelector('.members-directory .members-table-scroll')||document.querySelector('.members-directory'),{landscape:true});}
const allowed=Object.keys(modules).filter(k=>user&&permittedRead(user,k)&&(k!=='payroll_batches'||!permittedRead(user,'payroll')));
const assetTabs=assetWorkspaceTabs(allowed);
const assetWorkspaceActive=isAssetWorkspaceModule(module);
const openAssetTab=key=>{if(!assetTabs.some(tab=>tab.key===key))return;setEdit(null);setSearch('');setModule(key);};
const clientFinanceAuthorized=user&&financePermissions(user.role,user.permissions,'view');
 const mepEstimatorAuthorized=pricingPermission(user,'view');
const pendingRequestTypes=['scheduled_deductions','leave','advances','payroll_batches','resignations','returns','terminations','leave_dues','settlements','warnings','appointments','work_suspensions'];
const accessiblePendingTypes=pendingRequestTypes.filter(k=>user&&permittedRead(user,k));
const approvalStages=[{id:'project_manager',label:'المدير المباشر\nإعداد واعتماد الطلب'},{id:'projects_director',label:'إدارة المشاريع\nمجدي محجوب'},{id:'hr',label:'شؤون الموظفين\nم. محمد يوسف'}];
 const approvalStateIndex=stage=>stage==='approved'||stage==='paid'?approvalStages.length:stage==='draft'?0:Math.max(0,approvalStages.findIndex(x=>x.id===stage));
 const assignedDuesFinance=isRequestFinanceActor(user)&&String(user?.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email&&permission(user||{},'leave_dues','approve');
 const canEditFinanceDues=r=>canFinanceEditLeaveDues(r,assignedDuesFinance&&permission(user||{},'salary_data','view')&&permittedRead(user||{},'leave_dues'));
 const openFinanceDuesEdit=r=>{if(saving||!canEditFinanceDues(r))return;setLinkedFinance(null);setFinanceDuesEdit(r);};
 const duesAwaitFinance=r=>r.module==='leave_dues'&&['finance','approved'].includes(r.status);
 const returnedManagerEmail=row=>{const employee=rows.find(e=>e.module==='employees'&&e.id===row.data?.employee_id);return employee?.current_employee_manager_email||managerDirectoryForRequest(row,row.company)?.direct_email||'';};
 const canReviewReturned=row=>row.can_review_returned_request===true&&canReviewReturnedRequest(user,row,user?.email);
 const requestFilesAccess=row=>requestAttachmentAccess(user,row,{permittedRead,permission,scopeAllowed:true});
 const returnedReviewIsReady=row=>row.returned_review_ready===true;
 const requestCanApprove=(row)=>Boolean(row.status!=='historical_consumed'&&user&&user.is_active!==false&&permittedRead(user,row.module)&&permission(user,row.module,'approve')&&!row.data?._deleted&&!row.data?._archived)&&(!directManagerReturnReview(row)||returnedReviewIsReady(row))&& (row.module==='warnings'?['admin','hr','project_manager','projects_director','administrative_manager'].includes(user?.role)&&['draft','returned','project_manager','projects_director','hr','finance'].includes(row.status):['appointments','terminations'].includes(row.module)?['admin','hr'].includes(user?.role)&&['draft','returned','project_manager','projects_director','hr','finance'].includes(row.status):duesAwaitFinance(row)?assignedDuesFinance:row.module==='leave_dues'&&row.status==='finance_approved'?assignedDuesFinance&&permission(user||{},'leave_dues','pay'):row.module==='leave_dues'?canPrepareLeaveDues&&(isEditableLeaveDues(row)||row.status==='projects_director'):row.module==='scheduled_deductions'?permission(user||{},row.module,'approve')&&(row.status==='draft'?['admin','projects_director'].includes(user?.role):(row.status==='finance'||row.status==='approved'&&!row.data?.finance_approval_at)&&isRequestFinanceActor(user)):['leave','advances','resignations'].includes(row.module)?row.status==='draft'?(row.assigned_for_review!==false&&permittedWrite(user||{},row.module)):row.status==='project_manager'?(user?.role==='admin'||canReviewReturned(row)||(user?.role==='project_manager'?row.assigned_for_review===true:user?.role==='finance'?row.assigned_for_review===true&&isRequestStageActor(user,'project_manager'):String(user?.email||'').toLowerCase()===String(rows.find(e=>e.module==='employees'&&e.id===row.data?.employee_id)?.data?.manager_email||row.data?.direct_manager?.email||'').toLowerCase())):row.status==='finance'?['admin','hr'].includes(user?.role):user?.role==='admin'||row.status==='projects_director'&&user?.role==='projects_director'||isRequestStageActor(user,row.status):row.module==='payroll_batches'?(row.status==='manager_review'&&user?.role==='project_manager'||['manager_review','projects_review'].includes(row.status)&&['admin','projects_director'].includes(user?.role)||['finance_review','finance_approved'].includes(row.status)&&['admin','finance'].includes(user?.role)):user?.role==='admin'||row.status==='draft'&&permittedWrite(user||{},row.module)||row.status===user?.role);
 const requestVisibleInInbox=(r)=>canReviewReturned(r)||r.module==='warnings'||user?.role!=='project_manager'||(r.assigned_for_review!==false&&(r.module==='payroll_batches'&&r.status==='manager_review'||['draft','project_manager'].includes(r.status)))||isRequestFinanceActor(user)&&financeInboxHandoff(r);
 const pendingStages=['draft','returned','project_manager','projects_director','hr','finance','manager_review','projects_review','finance_review','finance_approved'];
 const isAdvancePendingPayout=r=>r.module==='advances'&&['approved','finance_approved'].includes(r.status)&&!r.data?.paid_at&&!r.data?._deleted;
const pendingRecordIndex=new Map(rows.map(r=>[r.id,r]));
const noticePayrollByBatch=new Map();for(const item of rows){if(item.module!=='payroll')continue;const id=item.data?.batch_id;if(!noticePayrollByBatch.has(id))noticePayrollByBatch.set(id,[]);noticePayrollByBatch.get(id).push(item);}
const noticePaidLeaveByMonth=new Map();
const noticePayrollEligible=(item,batch)=>{const month=batch.data?.month||item.data?.month;if(!noticePaidLeaveByMonth.has(month))noticePaidLeaveByMonth.set(month,new Set(approvedPaidLeaves(rows,month).map(r=>r.data.employee_id)));return financeHandoffActive(item,employeeById.get(item.data?.employee_id),noticePaidLeaveByMonth.get(month),financeAttendanceByEmployee.get(item.data?.employee_id)||[],month,true);};
const allPendingRequestRows=rows.filter(requestVisibleInInbox).filter(r=>accessiblePendingTypes.includes(r.module)&&!gmSettlementHidden.has(r.id)&&!r.data?._deleted&&!r.data?._archived&&(pendingStages.includes(r.status)||isAdvancePendingPayout(r)||duesAwaitFinance(r)||r.module==='scheduled_deductions'&&r.status==='approved'&&!r.data?.finance_approval_at)).filter(r=>r.module!=='payroll_batches'||payrollBatchNeedsAction(r,noticePayrollByBatch.get(r.id)||[],noticePayrollEligible));
const canOpenProjectsApprovals=user?.is_active!==false&&['admin','projects_director'].includes(user?.role);
const projectsApprovalStage=r=>r.status==='projects_director'||r.module==='payroll_batches'&&r.status==='projects_review'||r.module==='scheduled_deductions'&&r.status==='draft';
const projectsApprovalRows=canOpenProjectsApprovals?allPendingRequestRows.filter(r=>pendingInboxOpen(r)&&requestMatchesCompany(r,company,requestRecordIndex,companies)&&projectsApprovalStage(r)&&requestCanApprove(r)):[];
const projectsApprovalView=canOpenProjectsApprovals&&pendingApprovalView==='projects';
const pendingRequestRows=allPendingRequestRows.filter(r=>pendingInboxOpen(r)&&(!projectsApprovalView||projectsApprovalStage(r)&&requestCanApprove(r))&&requestMatchesCompany(r,company,requestRecordIndex,companies)&&(!pendingType||r.module===pendingType)&&requestInboxMatchesStage(r,pendingStage)).filter(r=>{
 if(!pendingSearch.trim())return true;
 const emp=requestEmployeeRecord(r,requestRecordIndex);
 return normalizeSearch([managerEmployeeCompany(r),r.company,modules[r.module]?.label,r.code,isAdvancePendingPayout(r)?'قيد العمل':states[r.status]||cycleStatus[r.status],r.data?.month,emp?.data?.name,emp?.data?.code,r.data?.name,r.data?.notes].join(' ')).includes(normalizeSearch(pendingSearch));
}).sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||'')));
const adminApprovalRows=allPendingRequestRows.filter(r=>pendingInboxOpen(r)&&requestMatchesCompany(r,company,requestRecordIndex,companies)).sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||'')));
const adminStageGroups=requestInboxGroups(adminApprovalRows.filter(r=>!pendingType||r.module===pendingType));
const pendingEmployeeName=r=>{
 const employee=requestEmployeeRecord(r,requestRecordIndex);
 return r.module==='payroll_batches'?'مسير '+(r.data?.month||'شهري'):employee?.data?.name||r.data?.employee_name||r.data?.employee_snapshot?.name||r.data?.name||'—';
};


const financeLeaveDuesNotices=assignedDuesFinance&&permission(user||{},'salary_data','view')&&permittedRead(user||{},'leave_dues')?rows.filter(r=>leaveDuesFinanceNotice(r)).sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||''))):[];
const financeLeaveDuesNoticeIds=new Set(financeLeaveDuesNotices.map(r=>r.id));
const requestNotices=allPendingRequestRows.filter(r=>!financeLeaveDuesNoticeIds.has(r.id)).filter(r=>requestMatchesCompany(r,company,requestRecordIndex,companies)).filter(r=>!(r.module==='settlements'&&r.data?.source==='resignation')).filter(r=>canReviewReturned(r)||user?.role==='admin'&&user?.is_active!==false||canReviewLeaveAsDirector(user,r)||(isAdvancePendingPayout(r)?permission(user||{},r.module,'approve')&&isRequestFinanceActor(user):(r.status!=='draft'||['scheduled_deductions','appointments','warnings','terminations'].includes(r.module)||r.assigned_for_review===true)&&requestCanApprove(r))).sort((a,b)=>String(b.updated_at||b.created_at||'').localeCompare(String(a.updated_at||a.created_at||'')));
const returnedManagerActions=(r)=>{
 if(!canReviewReturned(r)||edit?.id===r.id)return null;
 const ready=returnedReviewIsReady(r);
 return <div dir="rtl" className="leave-request-actions" style={{display:'flex',flexDirection:'column',gap:5,marginTop:6}}>
 <strong style={{color:'#80652a'}}> {ready?'تم حفظ المراجعة — بانتظار الإرسال':'معاد إليك للمراجعة'}</strong>
 {r.data?.return_review?.reason&&<small>سبب الإرجاع: {r.data.return_review.reason}</small>}
 <button type="button" className="primary" disabled={saving} onClick={()=>{setRequestNoticeOpen(false);setCompany(managerEmployeeCompany(r));setModule(r.module);setEdit({...r,data:{...r.data}})}}>تعديل الطلب ومراجعته</button>
 <button type="button" className={ready?'primary':''} disabled={saving||!ready||!requestCanApprove(r)} title={ready?'إعادة إرسال الطلب إلى المرحلة التالية':'احفظ مراجعة الطلب أولًا'} onClick={()=>transition(r)}>إعادة إرسال الطلب</button>
 {!ready&&<small>احفظ المراجعة أولًا لتفعيل إعادة الإرسال.</small>}
 </div>;
};
const leaveRequestActions=(r)=>{
 if(r.status==='historical_consumed')return <span className="badge approved">إجازة تاريخية مدفوعة الأجر — محتسبة من الرصيد فقط</span>;
 if(canReviewReturned(r)&&!canReviewLeaveAsDirector(user,r))return returnedManagerActions(r);
 if(r.module!=='leave'||!['admin','hr'].includes(user?.role))return null;
 const access=leaveAdministrativeActions(user,r);
 const stageApproval=user?.role==='hr'&&['draft','project_manager','hr','finance'].includes(r.status)&&requestCanApprove(r);
 const draft=r.status==='draft';
 const description=directManagerReturnReview(r)?'إعادة إرسال طلب الإجازة':draft?'إرسال طلب الإجازة للاعتماد':'اعتماد طلب الإجازة';
 const reopen=canReopenRejectedLeave(user,r);
 const review=canReviewLeaveAsDirector(user,r);
 if(!access.approveAll&&!stageApproval&&!access.remove&&!review&&!reopen)return null;
 return <div className="leave-request-actions" dir="rtl" style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:6}}>
  {canReviewReturned(r)&&returnedManagerActions(r)}
  {reopen&&<button type="button" disabled={saving} onClick={()=>returnRejectedLeaveToManager(r)}>إرجاع للمدير المباشر للمراجعة</button>}
  {access.approveAll&&<button type="button" className="primary" disabled={saving} onClick={()=>gmApproveAllStages(r)}>اعتماد الإجازة بالكامل</button>}
  {stageApproval&&<button type="button" className="primary" disabled={saving} onClick={()=>{if(window.confirm(draft?'إرسال البيانات المحفوظة إلى مسار الاعتماد؟':'تأكيد اعتماد البيانات المحفوظة للطلب في المرحلة الحالية؟'))transition(r)}}>{description}</button>}
  {review&&<button type="button" disabled={saving} onClick={()=>openDirectorLeaveReview(rows.find(item=>item.id===r.id&&item.module==='leave')||r)}>مراجعة وتعديل الطلب</button>}
  {access.remove&&<button type="button" className="danger-action" disabled={saving} onClick={()=>deleteLeaveRequest(r)}>{r.status==='approved'?'حذف الإجازة المعتمدة':'حذف الطلب'}</button>}
 </div>;
};
const terminationAction=r=>{
 if(r.module!=='terminations'||!requestCanApprove(r))return null;
 const saved=rows.find(item=>item.module==='terminations'&&item.id===r.id);
 const issue=terminationReviewIssue(r,saved);
 return <div style={{display:'flex',flexWrap:'wrap',gap:6,alignItems:'center'}}><button type="button" className="primary" disabled={saving||Boolean(issue)} title={issue||'اعتماد البيانات المحفوظة'} onClick={()=>{if(window.confirm('تأكيد اعتماد ملف إنهاء الخدمة نهائيًا للموظف «'+pendingEmployeeName(r)+'» اعتبارًا من '+r.data.date+'؟ سيؤثر القرار على احتساب الموظف النشط عند حلول هذا التاريخ.'))transition(r)}}>اعتماد إنهاء الخدمة</button>{issue&&<small role="status">{issue}</small>}</div>;
};
const warningActions=r=>r.module==='warnings'?<div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:5}}>{requestCanApprove(r)&&<button type="button" className="primary" disabled={saving} onClick={()=>{if(window.confirm('تأكيد اعتماد الإنذار نهائيًا؟'))transition(r)}}>اعتماد الإنذار</button>}{user?.role==='admin'&&<><button type="button" disabled={saving||r.status!=='draft'} onClick={()=>{setRequestNoticeOpen(false);setCompany(managerEmployeeCompany(r));setModule('warnings');setEdit({...r,data:{...r.data}})}}>تعديل الطلب</button><button type="button" className="danger-action" disabled={saving} onClick={async()=>{const note=await askComment('سبب إلغاء الإنذار');if(note?.trim())transition(r,'cancel',note)}}>إلغاء الطلب</button></>}</div>:null;
const openNoticeInbox=(r)=>{setRequestNoticeOpen(false);if(r?.module==='leave_dues'&&['approved','finance','finance_approved'].includes(r.status)){setLeaveFinanceSelection(leaveDuesFinanceStage(r)||'all');setCompany(managerEmployeeCompany(r));setModule('leave');setDuesPayment({method:'bank',reference:''});setLinkedFinance({kind:'leave_dues',parentId:r.data.leave_id});return;}setCompany(r?managerEmployeeCompany(r):'');setPendingType(r?.module||'');setPendingStage(r?.status||'');setPendingApprovalView('all');setPendingSearch(r?.code||'');setModule('pending_requests');};
const canMonitorAllPayrollNotices=Boolean(generalProjectsPayrollApproval&&permission(user,'salary_data','view')&&permission(user,'payroll','view')&&permission(user,'payroll_batches','view'));
const canMonitorOwnPayrollNotices=Boolean(managerPayrollHandoffAccess(user,permission)&&user?.role!=='admin');
const payrollSubmissionNoticeAccess=canMonitorAllPayrollNotices||canMonitorOwnPayrollNotices;
const payrollUnsentNotices=payrollSubmissionNoticeAccess?payrollSubmissionNotices({rows,month:ksaMonth,user,canMonitorAll:canMonitorAllPayrollNotices,canMonitorOwn:canMonitorOwnPayrollNotices,companyKey:canonicalCompany}):[];
// Only actionable request records belong in the notification register. Operational reminders remain on the overview.
const notificationRows=notificationRequestRows({
 // Admin access to the original register is not a finance notification assignment.
 financeOwner:Boolean(isRequestFinanceActor(user)&&String(user?.email||'').trim().toLowerCase()===requestApprovalOwners.finance.email),
 requests:requestNotices,
 finance:financeLeaveDuesNotices.filter(r=>requestMatchesCompany(r,company,requestRecordIndex,companies))
});
const notificationCount=notificationRows.length;
function openNotificationRequest(item){
 if(saving)return;
 setRequestNoticeOpen(false);setEdit(null);setLinkedFinance(null);setLinkedEmployee(null);setFormError('');
 const r=item.record;
 if(item.kind==='finance'||r.module==='leave_dues'&&['approved','finance','finance_approved'].includes(r.status)){
  setCompany(managerEmployeeCompany(r));setSearch('');setLeaveFinanceSelection(leaveDuesFinanceStage(r)||'all');setAnnualSettlementOpen(false);setModule('leave_dues');
  openLeaveFinanceRecord(r);return;
 }
 setCompany(managerEmployeeCompany(r));
 if(r.module==='payroll_batches'){
  setPayrollMonth(r.data?.month||payrollMonth);setPayrollCompany(r.company);setPayrollManageBatchId(r.id);setModule('payroll');return;
 }
 if(r.module==='scheduled_deductions'||isAdvancePendingPayout(r)){
  setSearch(r.code||'');setModule(r.module);return;
 }
 setSearch('');
 setModule(r.module);setEdit({...r,data:{...r.data}});
}
const notificationHeaderStatus=headerNotificationState(notificationCount,{synced:Boolean(lastSync),loading,error:Boolean(error),syncWarning});
const notificationHeaderLabel=notificationHeaderStatus==='checking'?'بانتظار التحقق من الإشعارات':notificationHeaderStatus==='clear'?'لا توجد إشعارات معلقة':notificationCount+' إشعارات معلقة';
function openInsuranceNotice(item){setRequestNoticeOpen(false);setCompany(item.company);setSearch('');setIqamaFilter('');setInsurancePolicyOpenRequested(true);setModule('iqama_register');}
function openUnsentPayrollNotice(item){
 setRequestNoticeOpen(false);setPayrollMonth(item.month);setPayrollCompany(item.company);setPayrollStage('__all__');setPayrollWorkspacePane(showOwnManagerPayroll?'own-manager':'register');if(showOwnManagerPayroll)setPayrollOwnManagerSearch(item.employeeNumber||item.employeeName);else setPayrollRegisterSearch(item.employeeNumber||item.employeeName);setModule('payroll');
}
const notificationAccess=Boolean(user&&(insuranceNotices.allowed||payrollSubmissionNoticeAccess||accessiblePendingTypes.length>0||allowed.includes('employees')||allowed.includes('leave')&&allowed.includes('returns')));
const reviewAccess=user&&reviewRoles.includes(user.role)&&permittedRead(user,'employees')&&permission(user,'performance_reviews','view');
const attendancePilotAllowed=pilotVisible(user,attendancePilotEnabled);
 // A single HR workspace, with the original module permission gates and existing record handlers.
 const leaveWorkspaceTitle='التعيين والمباشرة والإجازات';
 const leaveWorkspaceTabs=(allowedModules)=>[['appointments','التعيين والمباشرة'],['leave','طلبات الإجازات'],['returns','المباشرة بعد الإجازة'],['leave_dues','مستحقات الإجازة']].filter(([key])=>allowedModules.includes(key));
 const hrLeaveTabs=leaveWorkspaceTabs(allowed);
 const financeLeaveNavigation=Boolean((canPrepareLeaveDues||assignedDuesFinance)&&permittedRead(user||{},'leave_dues')&&permission(user||{},'salary_data','view'));
 const unifiedLeaveDues=financeLeaveNavigation&&module==='leave_dues';
 const financeDedicatedLeaveWindow=unifiedLeaveDues;
 const leaveWorkspaceActive=hrLeaveTabs.some(([key])=>key===module);
 const financeLeaveGlobalStages=financeLeaveNavigation?splitLeaveDuesFinanceRows(rows.filter(r=>!gmSettlementHidden.has(r.id))):{finance:[],approved:[],paid:[]};
 const openFinanceLeaveStage=stage=>{setAnnualSettlementOpen(false);setCompany('');setSearch('');setEdit(null);setLinkedFinance(null);setLinkedEmployee(null);setLeaveFinanceSelection(stage);setModule('leave_dues');};
 const financeLeaveEntries=financeLeaveNavigation?[{key:'leave_finance_unified',label:'سجل مستحقات الإجازات',stage:'all',icon:FileText,count:financeLeaveGlobalStages.finance.length,active:financeDedicatedLeaveWindow,onClick:()=>openFinanceLeaveStage('all')}]:[];
 const openLeaveWorkspaceTab=key=>{setAnnualSettlementOpen(false);if(!hrLeaveTabs.some(([allowedKey])=>allowedKey===key))return;setLeaveFinanceSelection(null);setEdit(null);setLinkedFinance(null);setLinkedEmployee(null);setNewHire(null);setModule(key);};
 const openLeaveSettlementTab=annual=>{if(!financeLeaveNavigation)return;if(module!=='leave_dues'){setLeaveFinanceSelection(null);setLinkedEmployee(null);setNewHire(null);setModule('leave_dues')}setAnnualSettlementOpen(annual);setSearch('');setEdit(null);setLinkedFinance(null);};
 const leaveWorkspaceEntry=hrLeaveTabs.length?{key:'leave_workspace',label:leaveWorkspaceTitle,icon:CalendarDays,active:leaveWorkspaceActive,onClick:()=>openLeaveWorkspaceTab(leaveWorkspaceActive?module:hrLeaveTabs[0][0])}:null;
 const navigationGroups=[
 {key:'workspace',label:'مساحة العمل',items:[
 ...((user?.role==='admin'||user?.has_gm_delegation)?[{key:'general_delegation',label:'تفويض المدير العام',icon:ShieldCheck,active:module==='general_delegation',onClick:()=>setModule('general_delegation')}]:[]),
 {key:'overview',label:'لوحة التحكم',icon:LayoutDashboard,active:module==='overview',onClick:()=>setModule('overview')},
 ...(attendancePilotAllowed?[{key:'attendance_pilot',label:'الحضور والانصراف الذكي (تجريبي)',icon:MapPin,active:module==='attendance_pilot',onClick:()=>setModule('attendance_pilot')}]:[]),
 ...(allowed.includes('employees')?[{key:'iqama_register',label:'الإقامات والتأمين الصحي',icon:TriangleAlert,active:module==='iqama_register',onClick:()=>{setIqamaFilter('');setSearch('');setModule('iqama_register')}}]:[])]},
 ...['شؤون الموظفين','المالية','الإدارة والإعدادات'].map(g=>({key:g,label:g,items:[...(g==='المالية'?financeLeaveEntries:[]),...(g==='شؤون الموظفين'&&leaveWorkspaceEntry?[leaveWorkspaceEntry]:[]),...(g==='شؤون الموظفين'&&reviewAccess?[{key:'performance_reviews',label:'تقييم أداء الموظفين',icon:FileText,active:module==='performance_reviews',onClick:()=>setModule('performance_reviews')}]:[]),...(g==='الإدارة والإعدادات'&&assetTabs.length?[{key:'asset_workspace',label:assetWorkspaceTitle,icon:Building2,active:assetWorkspaceActive,onClick:()=>openAssetTab(assetTabs[0].key)}]:[]),...allowed.filter(k=>modules[k].group===g&&!['project_managers','repayments','leave_dues','returns','appointments','leave'].includes(k)&&!['notifications','pending_requests'].includes(k)).filter(k=>!isAssetWorkspaceModule(k)).map(k=>({key:k,label:modules[k].label,icon:icons[modules[k].icon],active:module===k||(k==='projects'&&module==='project_customers'),onClick:()=>setModule(k)}))]})),
 ...(mepEstimatorAuthorized?[{key:'technical_estimation',label:'التكاليف والأسعار',items:[{key:'mep_estimator',label:'حصر وتكاليف الفلل والشقق وعروض الأسعار',icon:Building2,active:module==='mep_estimator'&&mepWorkspacePane!=='basket',onClick:()=>{setEdit(null);setMepWorkspacePane('estimate');setModule('mep_estimator')}},{key:'mep_price_basket',label:'سلة أسعار الأصناف',icon:FileText,active:module==='mep_estimator'&&mepWorkspacePane==='basket',onClick:()=>{setEdit(null);setMepWorkspacePane('basket');setModule('mep_estimator')}}]}]:[]),
 ...(clientFinanceAuthorized?[{key:'client_finance',label:'العقود والمطالبات المالية',items:[{key:'client_finance',label:'المطالبات المالية واستحقاقات العملاء',icon:FileText,active:module==='client_finance',onClick:()=>setModule('client_finance')}]}]:[]),
 ...(user?.role==='admin'?[{key:'admin',label:'إدارة المنصة',items:[{key:'members',label:'المستخدمون والصلاحيات',icon:ShieldCheck,active:module==='members',onClick:()=>setModule('members')},{key:'audit',label:'سجل العمليات',icon:FileText,active:module==='audit',onClick:()=>setModule('audit')},{key:'migration',label:'نقل بيانات V38',icon:Upload,active:module==='migration',onClick:()=>setModule('migration')}]}]:[])
];
const signedInName=managerAccountDisplayName(user?{...user,username:user.name,...members.find(m=>String(m.email||'').toLowerCase()===String(user.email||'').toLowerCase())}:null,rows)||user?.name||'';
const renderAssetRenewal=compact=>{const assetRows=scoped.filter(r=>isAssetWorkspaceModule(r.module)&&allowed.includes(r.module)&&!r.data?._deleted&&!r.data?._archived);const dateFields={vehicles:[['license_expiry','رخصة القيادة'],['insurance_expiry','التأمين'],['registration_expiry','الاستمارة'],['inspection_expiry','الفحص الدوري']],office_rents:[['end','انتهاء الإيجار'],['due_date','استحقاق الإيجار']]};const rents=assetRows.filter(r=>r.module==='office_rents');const balance=r=>Math.max(0,Math.round((Number(r.data.annual_amount||0)-Number(r.data.paid_amount||0))*100)/100);const due=assetRows.flatMap(r=>dateFields[r.module].filter(([key])=>r.data[key]&&(key!=='due_date'||balance(r)>0)).map(([key,label])=>({r,key,label,a:iqamaAlert(r.data[key],iqamaDay)}))).filter(x=>x.a.days<=30).sort((a,b)=>a.a.days-b.a.days);if(!assetTabs.length)return null;
 const renewalBody=<><p>{allowed.includes('vehicles')&&<>{assetRows.filter(r=>r.module==='vehicles').length} سيارة · </>}{allowed.includes('office_rents')&&<>{rents.length} عقد / فترة إيجار · </>}{due.filter(x=>x.a.days<0).length} منتهي أو متأخر · {due.filter(x=>x.a.days>=0).length} خلال 30 يومًا</p>{allowed.includes('office_rents')&&<p>الإيجار السنوي المسجل: <b>{money(rents.reduce((n,r)=>n+Number(r.data.annual_amount||0),0))} ر.س</b> · المسدد: <b>{money(rents.reduce((n,r)=>n+Number(r.data.paid_amount||0),0))} ر.س</b> · المتبقي: <b>{money(rents.reduce((n,r)=>n+balance(r),0))} ر.س</b></p>}{due.length?<div style={{overflowX:'auto'}}><table><thead><tr><th>الشركة</th><th>السجل</th><th>نوع التنبيه</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>{due.map(({r,key,label,a})=><tr key={r.id+key} className="expiry-row" data-expiry={a.days<0?'expired':'due-soon'}><td>{companyDisplayName(r.company)}</td><td>{r.data.name} · {r.data.code||r.data.contract_no}</td><td>{label}</td><td dir="ltr">{r.data[key]}</td><td style={{color:a.color,fontWeight:700}}>{a.label} · {a.days} يوم</td></tr>)}</tbody></table></div>:<p>لا توجد تواريخ مسجلة منتهية أو مستحقة خلال 30 يومًا.</p>}</>;
 if(compact)return <DashboardFold title="متابعة التجديد والاستحقاق" caption={<>{due.filter(x=>x.a.days<0).length} منتهي أو متأخر · {due.filter(x=>x.a.days>=0).length} خلال 30 يومًا</>} className="dashboard-asset-renewal"><div className="dashboard-inline-tools"><button type="button" onClick={()=>openAssetTab(assetTabs[0].key)}>{assetWorkspaceTitle}</button></div>{renewalBody}</DashboardFold>;
 return <section className="panel" dir="rtl" style={{padding:16,marginBottom:16}}><div className="panel-head"><h2>متابعة التجديد والاستحقاق</h2>{module==='overview'&&<button type="button" onClick={()=>openAssetTab(assetTabs[0].key)}>{assetWorkspaceTitle}</button>}</div>{renewalBody}</section>;
};
 return <div className="app"><a className="workspace-skip" href="#workspace-content">انتقل إلى محتوى الصفحة</a>{commentDialog}<PlatformNavigation module={module} groups={navigationGroups} buildVersion={buildVersion}/>
<div className="workspace"><header><div className="crumb">المنصة الموحدة لإدارة شؤون الموظفين <ChevronLeft size={14}/><b>{assetWorkspaceActive?assetWorkspaceTitle:financeDedicatedLeaveWindow?'سجل مستحقات الإجازات الموحد':leaveWorkspaceActive?leaveWorkspaceTitle:module==='project_managers'?'المشاريع والتكليفات':spec?.label||({performance_reviews:'تقييم أداء الموظفين',general_delegation:'تفويض المدير العام',overview:'لوحة التحكم',members:'المستخدمون والصلاحيات',audit:'سجل العمليات',attendance:'الحضور والانصراف',attendance_pilot:'الحضور والانصراف الذكي (تجريبي)',migration:'نقل بيانات V38',pending_requests:'الطلبات قيد الإجراء',notifications:'سجل الإشعارات',mep_estimator:mepWorkspacePane==='basket'?'سلة أسعار الأصناف':'حصر التكاليف وعروض الأسعار',client_finance:'المطالبات المالية واستحقاقات العملاء'}[module])}</b></div><div className="account"><AccountSignatureControl user={user} notify={notify}/>{notificationAccess&&<button type="button" className="notification-status-button" data-status={notificationHeaderStatus} aria-label={'سجل الإشعارات: '+notificationHeaderLabel} title={notificationHeaderLabel} aria-current={module==='notifications'||module==='pending_requests'?'page':undefined} onClick={()=>{setRequestNoticeOpen(false);setModule('notifications')}}><Bell size={16} aria-hidden="true"/> الإشعارات <b className="notification-status-count" aria-live="polite">{notificationHeaderStatus==='checking'?'—':notificationCount}</b></button>}<span className={'connection '+(error?'offline':'')}>{loading?'جارٍ الاتصال':error?'تعذر الاتصال':'متصل بالسحابة'}</span><span className="avatar">{signedInName?.[0]||'م'}</span><span>{signedInName||'تسجيل الدخول'}<small>{{admin:'مدير المنصة',administrative_assistant:'مساعد الإدارة',hr:'شؤون الموظفين',finance:'الإدارة المالية',project_manager:'مدير مشروع',projects_director:'إدارة المشاريع',administrative_manager:'المدير الإداري',procurement:'قسم المشتريات'}[user?.role]}</small></span></div></header>
<main id="workspace-content" tabIndex={-1}><div className={'page-heading '+(module==='overview'?'overview-heading':'')}><div><h1>{assetWorkspaceActive?assetWorkspaceTitle:financeDedicatedLeaveWindow?'سجل مستحقات الإجازات الموحد':leaveWorkspaceActive?leaveWorkspaceTitle:module==='project_managers'?'المشاريع والتكليفات':spec?.label||({performance_reviews:'تقييم أداء الموظفين',general_delegation:'تفويض المدير العام',overview:'لوحة المؤشرات',mep_estimator:mepWorkspacePane==='basket'?'سلة أسعار الأصناف':'حصر التكاليف وعروض الأسعار',client_finance:'المطالبات المالية واستحقاقات العملاء',members:'المستخدمون والصلاحيات',audit:'سجل العمليات',attendance:'الحضور والانصراف',attendance_pilot:'الحضور والانصراف الذكي (تجريبي)',migration:'نقل بيانات V38',pending_requests:'الطلبات قيد الإجراء',notifications:'سجل الإشعارات',iqama_register:'الإقامات والتأمين الصحي'}[module])}</h1>{!leaveWorkspaceActive&&workspaceTerms[module]&&<span className="workspace-term" lang="en" dir="ltr">{workspaceTerms[module]}</span>}{module==='overview'&&<time dateTime={today}>{new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Riyadh'}).format(new Date(today+'T12:00:00+03:00'))}</time>}</div><div className="company-picker"><label htmlFor="workspace-company">{(module==='employees'||module==='pending_requests'||isEmployeeRequestModule(module))?'الشركة الكفيلة / شركة السجل':'الشركة الحالية'}</label><select id="workspace-company" value={company} onChange={e=>setCompany(e.target.value)}><option value="">جميع الشركات</option>{[...companies,'غير محددة'].map(c=><option key={c} value={c}>{companyDisplayName(c)}</option>)}</select></div></div>
{module==='overview'&&(()=>{
 const dashboardActiveIds=dashboardActiveEmployeeIds(rows,iqamaDay);
 const allDashboardEmployees=rows.filter(r=>r.in_manager_register!==false&&r.module==='employees'&&dashboardActiveIds.has(r.id));
 const dashboardWorkCompany=r=>canonicalCompany(r.data?.working_company||r.company)||'غير محددة';
 const activeEmployeeRows=allDashboardEmployees.filter(r=>!company||dashboardWorkCompany(r)===canonicalCompany(company));
 const isActive=r=>dashboardActiveIds.has(r.id);
 const activeStaff=activeEmployeeRows.filter(isActive).length;
 const approvedLeaves=scoped.filter(r=>r.module==='leave'&&r.status==='approved'&&!r.data?._deleted).length;
 const paidAdvances=scoped.filter(r=>r.module==='advances'&&r.status==='paid'&&!r.data?._deleted);
 const openAdvances=scoped.filter(r=>r.module==='advances'&&['approved','finance_approved'].includes(r.status)&&!r.data?.paid_at&&!r.data?._deleted);
 const outstanding=paidAdvances.reduce((sum,loan)=>sum+Math.max(0,Number(loan.data?.amount||0)-scoped.filter(p=>p.module==='repayments'&&!p.data?._deleted&&p.data?.advance_id===loan.id).reduce((paid,p)=>paid+Number(p.data?.amount||0),0)),0);
 const currentPeriod=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit'}).slice(0,7);
 const periodBatches=scoped.filter(r=>r.module==='payroll_batches'&&r.data?.month===currentPeriod&&!r.data?._deleted);
 const periodPayroll=dashboardActivePayrollRows(scoped,periodBatches,currentPeriod,dashboardActiveIds);
 const currentPayrollNet=periodPayroll.reduce((total,r)=>total+Math.round(Number(r.data?.net||0)*100),0)/100;
 const currentPayrollGross=periodPayroll.reduce((total,r)=>total+Math.round(Number(r.data?.salary||0)*100),0)/100;
 const currentPayrollStaff=new Set(periodPayroll.map(r=>r.data.employee_id)).size;
 const outstandingApprovals=allPendingRequestRows.filter(r=>pendingInboxOpen(r)&&requestMatchesCompany(r,company,requestRecordIndex,companies)&&r.status!=='draft').length;
 const companyStats=[...new Set([...companies,'غير محددة',...allDashboardEmployees.map(dashboardWorkCompany).filter(Boolean)])].filter(c=>!company||canonicalCompany(company)===canonicalCompany(c)).map(c=>{const list=scoped.filter(r=>canonicalCompany(r.company)===canonicalCompany(c)&&!r.data?._deleted);const emp=allDashboardEmployees.filter(r=>dashboardWorkCompany(r)===canonicalCompany(c));const sponsored=allDashboardEmployees.filter(r=>canonicalCompany(r.company)===canonicalCompany(c)&&String(r.data?.sponsorship||'').trim()==='yes');const outside=emp.filter(r=>String(r.data?.sponsorship||'').trim()==='no');const groupOutside=outside.filter(r=>companies.some(co=>canonicalCompany(co)===canonicalCompany(r.data?.sponsor_company)));const activeOutside=outside.filter(isActive);const wages=activeOutside.map(r=>r.data?.salary??r.data?.total_monthly_salary);return {name:c,total:emp.length,sponsored:sponsored.length,outside:outside.length,active:emp.filter(isActive).length,groupOutside:groupOutside.length,externalOutside:outside.length-groupOutside.length,unknown:emp.filter(r=>!['yes','no'].includes(String(r.data?.sponsorship||'').trim())).length,activeOutside:activeOutside.length,outsideSalaryCents:wages.every(v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v)))?wages.reduce((sum,v)=>sum+Math.round(Number(v)*100),0):null,leaves:list.filter(r=>r.module==='leave'&&r.status==='approved').length,advances:list.filter(r=>r.module==='advances'&&['approved','finance_approved'].includes(r.status)&&!r.data?.paid_at).length};}).filter(x=>x.total||x.sponsored||x.leaves||x.advances||company===x.name);
 const outsideSponsorship=activeEmployeeRows.filter(r=>String(r.data?.sponsorship||'').trim()==='no');
 const summaryWagesAllowed=allowed.includes('employees')&&permission(user||{},'salary_data','view')&&!['project_manager','projects_director'].includes(user?.role);
 const companyTotal=key=>companyStats.reduce((sum,c)=>sum+Number(c[key]||0),0);
 const summaryWages=cents=>cents===null?'غير مكتمل':payrollWholeMoney(cents/100)+' ر.س';
 const dashboardPayrollMonths=[...new Set(scoped.filter(r=>r.module==='payroll_batches'&&!r.data?._deleted).map(r=>r.data?.month).filter(Boolean))].sort().reverse();
 const summaryMonth=dashboardPayrollMonths.includes(payrollMonth)?payrollMonth:dashboardPayrollMonths[0]||currentPeriod;
 const summaryBatches=scoped.filter(r=>r.module==='payroll_batches'&&r.data?.month===summaryMonth&&!r.data?._deleted);
 const summaryBatchMap=new Map(summaryBatches.map(b=>[b.id,b]));
 const summaryPayroll=dashboardActivePayrollRows(scoped,summaryBatches,summaryMonth,dashboardActiveIds);
 const payrollSum=(list,key)=>list.reduce((n,r)=>n+Math.round(Number(projectedPayrollPayout(r,summaryBatchMap.get(r.data.batch_id))?.[key]||0)*100),0)/100;
 const companyPayrollStats=[...new Set(summaryBatches.map(b=>b.company))].map(name=>{const list=summaryPayroll.filter(r=>summaryBatchMap.get(r.data.batch_id)?.company===name);const paid=list.filter(r=>summaryBatchMap.get(r.data.batch_id)?.status==='paid');return {name,list,paid,status:summaryBatches.filter(b=>b.company===name).map(b=>cycleStatus[b.status]||b.status).join(' / ')}});
 const companyPayrollColumns=(list,paid)=>[list.length,...[payrollSum(list,'salary'),payrollSum(list,'overtime'),payrollSum(list,'deductions')+payrollSum(list,'advance_deduction')+payrollSum(list,'absence_deduction'),payrollSum(list,'net'),payrollSum(list,'bank_amount'),payrollSum(list,'cash_amount'),payrollSum(paid,'net'),payrollSum(list,'net')-payrollSum(paid,'net')].map(payrollWholeMoney)];
 const companyPayrollAllRows=companyPayrollStats.flatMap(x=>x.list);
 const companyPayrollPaidRows=companyPayrollStats.flatMap(x=>x.paid);
 const iqamaRows=allowed.includes('employees')?scoped.filter(r=>r.module==='employees'&&!r.data?._archived&&!r.data?._deleted):[];
 const openIqamaRegister=filter=>{
  setEmployeeFieldFilters({});
  setShowArchivedEmployees(false);
  setSearch('');
  setIqamaFilter(filter);
  setModule(filter?'iqama_register':'employees');
 };
 const policySummary=healthInsuranceDashboardSummary(insuranceNotices,company);
 const openDashboardPolicyNotices=()=>{
  const followUp=document.getElementById('dashboard-policy-notices');
  if(followUp){followUp.open=true;followUp.scrollIntoView({block:'start',behavior:'smooth'});}
 };
 const cards=[['الموظفون النشطون',activeEmployeeRows.length,'على رأس العمل: '+activeStaff,Users,'employees'],['إقامات على وشك الانتهاء',iqamaRows.filter(r=>matchesIqamaFilter(r,'due_soon',iqamaDay)).length,'تنتهي اليوم أو خلال 30 يومًا',TriangleAlert,'employees','due_soon'],['الإقامات المنتهية',iqamaRows.filter(r=>matchesIqamaFilter(r,'expired',iqamaDay)).length,'انتهى تاريخ صلاحيتها',TriangleAlert,'employees','expired'],['انتهاء بوليصات التأمين',policySummary.verified?policySummary.total:'—',policySummary.verified?policySummary.expired+' منتهية · '+policySummary.upcoming+' خلال 30 يومًا':insuranceNotices.error?'تعذّر تحديث البوليصات':'جارٍ التحقق من البوليصات',ShieldCheck,'insurance_policies'],['الإجازات المعتمدة',approvedLeaves,'طلبات إجازة',CalendarDays,'leave'],['السلف قيد الصرف',openAdvances.length,'رصيد السلف المصروفة: '+money(outstanding)+' ر.س',Wallet,'advances'],['طلبات تنتظر إجراء',outstandingApprovals,'لا تشمل المسودات',FileText,'notifications'],['صافي مسير الشهر – النشطون فقط',periodPayroll.length?payrollWholeMoney(currentPayrollNet)+' ر.س':'—',periodPayroll.length?'إجمالي الرواتب: '+payrollWholeMoney(currentPayrollGross)+' ر.س · '+currentPayrollStaff+' موظف · '+currentPeriod:'لا توجد بنود مسير مؤهلة للشهر '+currentPeriod,ChartNoAxesCombined,'payroll']];
 return <div dir="rtl" className="executive-dashboard">
 <DashboardFold title="الملخص التنفيذي" caption={<>{company?companyDisplayName(company):'جميع الشركات المصرح بها'} · شهر الرواتب {currentPeriod}</>} defaultOpen className="dashboard-executive-summary">
  <div className="dashboard-inline-tools"><button type="button" disabled={loading} onClick={()=>refresh()}><RefreshCw size={14}/> تحديث البيانات</button><small>الإصدار {buildVersion}{buildCommit?' · '+buildCommit:''}</small></div>
  <div className="overview-metrics">
   {cards.filter(c=>(!c[5]||!['project_manager','projects_director'].includes(user?.role))&&(allowed.includes(c[4])||c[4]==='insurance_policies'&&insuranceNotices.allowed||c[4]==='notifications'&&notificationAccess&&accessiblePendingTypes.length>0)).map(([label,value,note,Icon,target,iqamaStatus])=><button type="button" key={label} onClick={()=>target==='insurance_policies'?openDashboardPolicyNotices():iqamaStatus?openIqamaRegister(iqamaStatus):target==='employees'?openIqamaRegister(''):target==='notifications'?(setRequestNoticeOpen(true),setModule('notifications')):setModule(target)} className={'metric-tile tone-'+(iqamaStatus||target)} data-expiry={target==='insurance_policies'?policySummary.expiry:iqamaStatus==='expired'&&Number(value)>0?'expired':iqamaStatus==='due_soon'&&Number(value)>0?'due-soon':undefined}>
    <span className="metric-label"><span className="metric-icon"><Icon size={18} aria-hidden="true"/></span>{label}</span>
    <strong>{typeof value==='number'?value.toLocaleString('ar-SA'):value}</strong><small>{note}</small>
   </button>)}
  </div>
 </DashboardFold>
 {allowed.includes('employees')&&(()=>{const companyCounts=new Map(),jobTotals=new Map();
 for(const r of activeEmployeeRows){const co=dashboardWorkCompany(r),job=executiveJobCategory(r.data?.job||r.data?.job_title,jobClassification.rules);if(!companyCounts.has(co))companyCounts.set(co,{total:0,jobs:new Map()});const group=companyCounts.get(co);group.total++;group.jobs.set(job,(group.jobs.get(job)||0)+1);jobTotals.set(job,(jobTotals.get(job)||0)+1);}
 const companyKeys=[...companyCounts.keys()].sort((a,b)=>String(a||'').localeCompare(String(b||''),'ar'));
 const jobKeys=[...jobTotals.keys()].sort((a,b)=>jobTotals.get(b)-jobTotals.get(a)||a.localeCompare(b,'ar'));
 const cellStyle={textAlign:'center',whiteSpace:'nowrap',padding:'8px 10px',verticalAlign:'middle',fontVariantNumeric:'tabular-nums',fontSize:13};
 return <DashboardFold title="أعداد الموظفين حسب الوظيفة والشركة" caption={<>{activeEmployeeRows.length} موظف نشط · {companyKeys.length} شركة · {jobKeys.length} تصنيف وظيفي</>} className="dashboard-job-summary">{user?.role==='admin'&&permittedWrite(user||{},'employees')&&<div className="dashboard-inline-tools"><button type="button" onClick={()=>setClassificationOpen(true)}>مركز التصنيفات الوظيفية</button></div>}<div className="table-wrap" style={{overflowX:'auto'}}><style>{'.executive-job-counts tbody td:not(:first-child), .executive-job-counts thead th:not(:first-child), .executive-job-counts tfoot th:not(:first-child) {text-align:center !important;vertical-align:middle !important;font-variant-numeric:tabular-nums;} .executive-job-counts tbody td:not(:first-child){min-width:48px;}'}</style><table className="executive-job-counts" style={{minWidth:'max-content',width:'100%'}}><thead><tr><th style={{whiteSpace:'nowrap',padding:'7px 9px'}}>الشركة</th><th style={cellStyle}>الإجمالي</th>{jobKeys.map(job=><th key={job} style={cellStyle}>{job}</th>)}</tr></thead><tbody>{companyKeys.map(co=>{const group=companyCounts.get(co);return <tr key={co||'__unknown__'}><td style={{whiteSpace:'nowrap',padding:'7px 9px'}}>{companyDisplayName(co)||'غير محدد'}</td><td style={{...cellStyle,fontWeight:700}}>{group.total}</td>{jobKeys.map(job=><td key={job} style={cellStyle}>{group.jobs.get(job)||0}</td>)}</tr>})}</tbody><tfoot><tr><th style={{textAlign:'right',padding:'8px 10px'}}>الإجمالي</th><th style={{...cellStyle,fontWeight:700}}>{activeEmployeeRows.length}</th>{jobKeys.map(job=><th key={job} style={{...cellStyle,fontWeight:700}}>{jobTotals.get(job)}</th>)}</tr></tfoot></table></div>{!companyKeys.length&&<p>لا توجد بيانات موظفين مطابقة.</p>}</DashboardFold>
 })()}

 {((insuranceNotices.allowed||lastSync&&payrollSubmissionNoticeAccess&&payrollUnsentNotices.length>0||lastSync&&(allowed.includes('employees')||allowed.includes('leave')&&allowed.includes('returns'))))&&<DashboardFold id="dashboard-policy-notices" title="المتابعة التشغيلية" caption="التأمين الصحي والمباشرات والمسيرات" className="dashboard-operational-followup">
 {/* Operational reminders are dashboard information, not request notifications. */}
 {insuranceNotices.allowed&&<HealthInsuranceNotices state={insuranceNotices} company={company} onOpen={openInsuranceNotice} onRefresh={()=>setInsuranceNoticeVersion(n=>n+1)}/>}
 {lastSync&&payrollSubmissionNoticeAccess&&payrollUnsentNotices.length>0&&<PayrollSubmissionNotices notices={payrollUnsentNotices} month={ksaMonth} monitorAll={canMonitorAllPayrollNotices} onOpen={openUnsentPayrollNotice}/>}
 {lastSync&&(allowed.includes('employees')||allowed.includes('leave')&&allowed.includes('returns'))&&<DashboardFollowUp key={JSON.stringify([user?.email,company])}
  employees={activeEmployeeRows} today={iqamaDay} lastSync={lastSync} syncIssue={Boolean(error||syncWarning)}
  records={scoped.filter(r=>(r.module==='leave'||r.module==='returns')&&(user?.role!=='project_manager'||pendingRecordIndex.get(r.data?.employee_id)?.in_manager_register===true))}
  notices={[]} showApprovals={false} showReturns={allowed.includes('leave')&&allowed.includes('returns')} showInsurance={allowed.includes('employees')}
  employeeName={pendingEmployeeName}
  onNotice={openNoticeInbox}
  onReturn={permittedWrite(user||{},'returns')&&!saving ? (leave,expected)=>{
    setFormError('');setCompany(managerEmployeeCompany(leave));setModule('returns');
    setEdit({company:leave.company,data:{leave_id:leave.id,employee_id:leave.data.employee_id,leave_start:leave.data.start,leave_end:leave.data.end,expected_return:expected,actual_return:'',notes:''}});
  } : undefined}
  onLeave={r=>{setCompany(managerEmployeeCompany(r));setModule('leave');setEdit({...r,data:{...r.data}})}}
  onEmployee={r=>{setModule('employees');openEmployee(r,true)}}/>}
 </DashboardFold>}

 <DashboardFold title="ملخص الشركات والموظفين والكفالة" caption={<>{companyStats.length} شركة · {companyTotal('active')} نشط · {companyTotal('outside')} خارج الكفالة</>} className="dashboard-company-summary">
  <div className="dashboard-inline-tools"><small>اضغط اسم الشركة لتصفية المؤشرات.</small>{company&&<button type="button" onClick={()=>setCompany('')}>جميع الشركات</button>}</div>
  <div className="table-wrap" style={{overflowX:'auto',border:'1px solid #e9dfc9',borderRadius:10}}>
   <table style={{width:'100%',minWidth:summaryWagesAllowed?950:840,borderCollapse:'collapse',textAlign:'center'}}>
    <thead><tr style={{background:'#f8f3e7'}}><th>الشركة</th><th>الموظفون</th><th>النشطون</th><th>على الكفالة</th><th>خارج الكفالة</th><th>كفالة أخرى داخل المجموعة</th><th>خارج المجموعة / جهة غير محددة</th><th>النشطون خارج الكفالة</th>{summaryWagesAllowed&&<th>أجور النشطين خارج الكفالة شهريًا</th>}<th>الإجازات المعتمدة</th></tr></thead>
    <tbody>{companyStats.map(c=><tr key={c.name}><td style={{textAlign:'right'}}><button type="button" onClick={()=>setCompany(c.name)} style={{fontWeight:700,color:'#795b21',background:'transparent',border:'none',cursor:'pointer',padding:'5px 2px'}}>{companyDisplayName(c.name)}</button></td><td>{c.total}</td><td>{c.active}</td><td>{c.sponsored}</td><td style={{fontWeight:700,color:'#795b21'}}>{c.outside}</td><td>{c.groupOutside}</td><td>{c.externalOutside}</td><td>{c.activeOutside}</td>{summaryWagesAllowed&&<td>{summaryWages(c.outsideSalaryCents)}</td>}<td>{c.leaves}</td></tr>)}{!companyStats.length&&<tr><td colSpan={summaryWagesAllowed?10:9}>لا توجد بيانات ضمن نطاق الشركة المختارة.</td></tr>}</tbody>
    {companyStats.length>0&&<tfoot><tr style={{background:'#f8f3e7',color:'#795b21',fontWeight:700,borderTop:'2px solid #c9ae72'}}><th scope="row">الإجمالي</th>{['total','active','sponsored','outside','groupOutside','externalOutside','activeOutside'].map(key=><td key={key}>{companyTotal(key)}</td>)}{summaryWagesAllowed&&<td>{summaryWages(companyStats.some(c=>c.outsideSalaryCents===null)?null:companyTotal('outsideSalaryCents'))}</td>}<td>{companyTotal('leaves')}</td></tr></tfoot>}
   </table>
  </div>
  {allowed.includes('employees')&&<details><summary style={{cursor:'pointer',padding:10}}>عرض كشف الموظفين خارج الكفالة ({outsideSponsorship.length})</summary><div style={{overflowX:'auto'}}><table><thead><tr><th>الرقم الوظيفي</th><th>الموظف</th><th>شركة العمل</th><th>الشركة الكفيلة</th><th>الحالة</th></tr></thead><tbody>{outsideSponsorship.map(r=><tr key={r.id}><td>{r.data?.code||r.code}</td><td>{r.data?.name}</td><td>{companyDisplayName(dashboardWorkCompany(r))}</td><td>{r.data?.sponsor_company||'غير محددة'}</td><td>{isActive(r)?'نشط':r.data?.employment_status==='active'?'غير قيد العمل':r.data?.employment_status||'غير محدد'}</td></tr>)}</tbody></table></div></details>}
 </DashboardFold>
 {allowed.includes('payroll')&&<DashboardFold title="ملخص رواتب كل شركة" caption={<>{summaryMonth} · {companyPayrollStats.length} شركة · الموظفون النشطون فقط</>} className="dashboard-payroll-summary">
 <div className="dashboard-inline-tools"><label>شهر الرواتب <select value={summaryMonth} onChange={e=>setPayrollMonth(e.target.value)}>{(dashboardPayrollMonths.length?dashboardPayrollMonths:[currentPeriod]).map(m=><option key={m} value={m}>{m}</option>)}</select></label><small>السجلات التاريخية المصروفة محفوظة في المسير.</small></div>
 <div style={{overflowX:'auto'}}><table><thead><tr><th>الشركة</th><th>عدد الموظفين</th><th>إجمالي الرواتب</th><th>الإضافي</th><th>الخصومات</th><th>الصافي</th><th>التحويل البنكي</th><th>الكاش</th><th>المصروف</th><th>غير المصروف</th><th>الحالة</th></tr></thead><tbody>{companyPayrollStats.map(x=><tr key={x.name}><td><button type="button" onClick={()=>{setPayrollMonth(summaryMonth);setPayrollCompany(x.name);setModule('payroll')}}>{companyDisplayName(x.name)}</button></td>{companyPayrollColumns(x.list,x.paid).map((value,index)=><td key={index}>{value}</td>)}<td>{x.status}</td></tr>)}{!companyPayrollStats.length&&<tr><td colSpan={11}>لا توجد مسيرات للشهر المختار</td></tr>}</tbody><tfoot><tr style={{background:'#f8f3e7',color:'#795b21',fontWeight:700,borderTop:'2px solid #c9ae72'}}><th scope="row">الإجمالي</th>{companyPayrollColumns(companyPayrollAllRows,companyPayrollPaidRows).map((value,index)=><td key={index}>{value}</td>)}<td>—</td></tr></tfoot></table></div><p>إجمالي صافي مسيرات النشطين: <b>{payrollWholeMoney(payrollSum(summaryPayroll,'net'))} ر.س</b></p></DashboardFold>}
 {renderAssetRenewal(true)}
 {permittedRead(user||{},'employees')&&<details className="panel dashboard-fold dashboard-reports" onToggle={e=>{if(e.currentTarget.open)setEmployeeReportsOpened(true)}}><summary className="dashboard-fold-summary"><span className="dashboard-fold-heading"><strong>كشوف الموظفين والفلاتر التفصيلية</strong></span><span className="dashboard-fold-mark" aria-hidden="true"/></summary>{employeeReportsOpened&&<div style={{marginTop:12}}><EmployeeReportsDashboard rows={rows} user={user} company={company} loading={loading} onRefresh={refresh} onOpenEmployees={()=>setModule('employees')}/></div>}</details>}
 {user?.role==='admin'&&<details className="panel dashboard-fold dashboard-integrity"><summary className="dashboard-fold-summary"><span className="dashboard-fold-heading"><strong>الفحص التشغيلي وترابط البيانات</strong><small>أدوات الإدارة</small></span><span className="dashboard-fold-mark" aria-hidden="true"/></summary><button type="button" disabled={integrityBusy} onClick={scanIntegrity} style={{marginTop:10}}>{integrityBusy?'جارٍ الفحص…':'فحص الترابط الآن'}</button>{integrityReport&&<div><p>نتيجة الفحص: {integrityReport.issue_count} ملاحظة · {integrityReport.counts?.employees||0} موظف · {integrityReport.counts?.requests||0} طلب</p>{integrityReport.issues?.length>0&&<div style={{maxHeight:230,overflowY:'auto'}}><table><thead><tr><th>الشركة</th><th>النافذة</th><th>الملاحظة</th></tr></thead><tbody>{integrityReport.issues.slice(0,60).map((issue,i)=><tr key={issue.record_id+'-'+i}><td>{issue.company}</td><td>{modules[issue.module]?.label||issue.module}</td><td>{issue.message}</td></tr>)}</tbody></table></div>}</div>}</details>}
 <small style={{color:'#76847c'}}>المؤشرات للعرض فقط؛ لا تُعد الموافقات أو أرصدة السلف إثباتًا للتحويل البنكي.</small>
 </div>;
})()}

{assetWorkspaceActive&&assetTabs.length>0&&<nav className="panel" dir="rtl" aria-label="تبويبات الأصول والخدمات الإدارية" style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8,padding:10,marginBottom:12}}>
 {assetTabs.map(tab=><button type="button" key={tab.key} className={module===tab.key?'primary':''} aria-current={module===tab.key?'page':undefined} onClick={()=>openAssetTab(tab.key)}>{tab.label}</button>)}
 </nav>}
{(leaveWorkspaceActive||unifiedLeaveDues)&&<nav className="panel leave-workspace-tabs" dir="rtl" aria-label="تبويبات التعيين والمباشرة والإجازات والمستحقات">
 {hrLeaveTabs.map(([key,label])=>{if(key==='leave_dues'&&financeLeaveNavigation)return null;const active=module===key&&(key!=='leave_dues'||!financeLeaveNavigation);return <button key={key} type="button" className={active?'active':''} aria-current={active?'page':undefined} onClick={()=>openLeaveWorkspaceTab(key)}>{label}</button>})}
 {financeLeaveNavigation&&<><button type="button" className={unifiedLeaveDues&&!annualSettlementOpen?'active':''} aria-current={unifiedLeaveDues&&!annualSettlementOpen?'page':undefined} onClick={()=>openLeaveSettlementTab(false)}>سجل مستحقات الإجازات المعتمدة</button><button type="button" className={unifiedLeaveDues&&annualSettlementOpen?'active':''} aria-current={unifiedLeaveDues&&annualSettlementOpen?'page':undefined} onClick={()=>openLeaveSettlementTab(true)}>تسوية المستحقات السنوية</button></>}
 </nav>}
{unifiedLeaveDues&&annualSettlementOpen&&<AnnualBalanceSettlement rows={rows} employees={rows.filter(r=>annualSettlementSponsored(r)&&(!company||requestEmployeeMatchesCompany(r,company,companies)))} today={today} canPrepare={canPrepareLeaveDues&&permittedWrite(user||{},'leave_dues')&&permission(user||{},'leave_dues','approve')} canFinance={assignedDuesFinance} canPay={assignedDuesFinance&&permission(user||{},'leave_dues','pay')} canPrint={permission(user||{},'leave_dues','print')} saving={saving} companyName={r=>companyDisplayName(employeeSponsorshipCompany(r,companies))} onSubmit={async payload=>{setSaving(true);try{const result=await post(payload);await refresh();notify(payload.action==='set_annual_leave_salary_reference'?'تم حفظ راتب سنة الاستحقاق دون تعديل المسير':'تم إرسال التسوية السنوية للمالية');return result}finally{setSaving(false)}}} onWageReview={(emp,year,salary)=>{setFormError('');setLinkedFinance(null);setEdit({company:emp.company,requestCompanyFilter:employeeSponsorshipCompany(emp,companies),annualClaimMode:'year',data:{employee_id:emp.id},annualClaimReview:{id:'year:'+emp.id+':'+year,data:{employee_id:emp.id,annual_claim_year:year,year_salary:salary}}})}} onLegacyReview={openLeaveFinanceRecord} onPrint={printLeaveDuesReceipt}/>}
{unifiedLeaveDues&&!annualSettlementOpen&&(()=>{
 const entries=[],prepareByDue=new Map(leavePreparationRows.filter(x=>x.dues).map(x=>[x.dues.id,x]));
 const matched=r=>Boolean(r&&!r.data?.independent_year_settlement&&!r.data?._deleted&&!r.data?._archived&&requestMatchesCompany(r,company,requestRecordIndex,companies)&&(!linkedEmployee||(r.data?.employee_id||requestEmployeeRecord(r,requestRecordIndex)?.id)===linkedEmployee.id));
 const sponsored=rows.filter(r=>annualSettlementSponsored(r)&&(!linkedEmployee||r.id===linkedEmployee.id)&&(!company||requestEmployeeMatchesCompany(r,company,companies)));
 const fy=assignedDuesFinance?annualDuesFinanceGroups(rows,today):[];
 const eligibleBatch=new Map(fy.flatMap(g=>g.years.flatMap(y=>y.dueRows.map(d=>[d.id,{group:g,year:y}]))));
 const identity=(r,emp,details={})=>({companyKey:emp?.company||r.company,company:companyDisplayName(managerEmployeeCompany(r)),employeeId:emp?.id||r.data?.employee_id||details.leave?.data?.employee_id,hireDate:emp?.data?.hire_date,name:emp?.data?.name||details.employeeName||r.data?.employee_snapshot?.name||'—',code:emp?.data?.code||details.employeeNumber||r.data?.employee_snapshot?.code||'—'});
 const salaryFor=(leave,emp,due=null)=>{
  const review=leaveRequestSalaryReview({leave,employee:emp,due,canEdit:canPrepareLeaveDues&&permittedWrite(user||{},'leave_dues')&&permission(user||{},'leave_dues','edit')&&permission(user||{},'salary_data','view')});
  const key=String(user?.email||'')+':'+salaryReviewKey(leave,due),initial=review.basis==null?'':String(review.basis),value=review.editable&&Object.hasOwn(leaveSalaryReviews,key)?leaveSalaryReviews[key]:initial;
  const preview=salaryReviewPreview(review,value);
  return {salaryBasis:review.basis,salarySource:review.source,salaryReview:{...review,value,preview,changed:review.editable&&value!==initial,onChange:v=>setLeaveSalaryReviews(p=>({...p,[key]:v})),onReset:()=>setLeaveSalaryReviews(p=>{const n={...p};delete n[key];return n})}};
 };
 const openYear=(emp,year,taken=0)=>{const plan=annualYearClaimPlan(rows,emp,year,today);if(plan.returnedSettlement&&!(Number(taken)>0))return openLeaveFinanceRecord(plan.returnedSettlement,plan.anchor);setFormError('');setLinkedFinance(null);setEdit({company:emp.company,requestCompanyFilter:employeeSponsorshipCompany(emp,companies),annualClaimMode:'year',data:{employee_id:emp.id},annualClaimReview:{id:'year:'+emp.id+':'+year,data:{employee_id:emp.id,annual_claim_year:year}}})};
 if(canPrepareLeaveDues)for(const rev of annualClaimReviewRows(rows,sponsored,today)){
  const emp=rev.employee,plan=annualYearClaimPlan(rows,emp,rev.year,today),access=annualReviewAction(rev,plan,permittedWrite(user||{},'leave')&&permission(user||{},'leave','edit'));
  const {stage,canSend}=access;
  const yearWageEstimate=rev.taken>0&&permission(user||{},'salary_data','view')?annualReviewWageEstimate(rev.candidates):null;
  entries.push({...identity(emp,emp),key:'year:'+emp.id+':'+rev.year,kind:'year',year:rev.year,from:rev.from,reference:rev.unallocated?'رصيد غير موزع':'رصيد سنة الخدمة',balance:rev.remaining,days:rev.taken,yearWageEstimate,salarySource:rev.taken>0?(yearWageEstimate?.missingMonths.length?'راتب تاريخي يحتاج مراجعة':'حسب راتب كل شهر'):'—',ticketLabel:rev.ticketAvailable?'متاحة':'—',annualState:rev.unallocated?'يحتاج توزيعًا موثقًا':'رصيد سنة الاستحقاق',duesState:canSend?'تحتاج مراجعة المستحقات':plan.returnedSettlement?'بيان السنة معاد من المالية':rev.inFinance.length?'محالة للمالية':'رصيد محفوظ — ليس مبلغًا واجب الصرف',stage,work:canSend,actions:access.canReview?<button type="button" className={canSend?'primary':''} disabled={saving} onClick={()=>openYear(emp,rev.year,rev.taken)}>{canSend?(access.forwarded?'إعداد مطالبة مستقلة':'إعداد المستحقات'):plan.returnedSettlement?'مراجعة البيان المعاد':'عرض رصيد السنة'}</button>:access.locked?<small>لدى المالية — للعرض فقط</small>:null});
 }
 for(const leave of rows.filter(r=>r.module==='leave'&&r.annual_wage_reconciliation&&matched(r))){
  const review=leave.annual_wage_reconciliation,emp=requestEmployeeRecord(leave,requestRecordIndex);
  if(canPrepareLeaveDues&&!annualSettlementSponsored(emp)||!canPrepareLeaveDues&&!['finance','reconciled','closed','returned'].includes(review.state))continue;
  const gmWork=canPrepareLeaveDues&&annualWageReviewNeedsGm(review),financeWork=assignedDuesFinance&&review.state==='finance';
  const stage=review.state==='returned'?'returned':review.state==='finance'?'finance':review.state==='required'?'prepare':'closed';
  entries.push({...identity(leave,emp),key:'reconciliation:'+leave.id,kind:'reconciliation',year:review.year,from:review.from,reference:leave.data?.document_no||leave.code,takenDays:review.paid_days,days:null,verifiedWages:['reconciled','closed'].includes(review.state)&&leave.data?.annual_wage_review?.wage_evidence_reference?leave.data?.annual_wage_review?.verified_wages??null:null,salarySource:'توثيق فقط',annualState:annualReviewLabels[review.state],duesState:['reconciled','closed'].includes(review.state)?'توثيق الأجور مكتمل — لا صرف جديد':'أيام مأخوذة — تحتاج توثيق الصرف',stage,work:gmWork||financeWork,reason:review.state==='returned'?leave.data?.annual_wage_review?.return_reason:'',details:['reconciled','closed'].includes(review.state)&&leave.data?.annual_wage_review?.wage_evidence_reference?<small>مرجع التسوية: {leave.data.annual_wage_review.wage_evidence_reference} — {money(leave.data.annual_wage_review.verified_wages)} ر.س</small>:null,
  actions:<>{canPrepareLeaveDues&&review.actual_recorded&&['required','returned'].includes(review.state)&&<button type="button" className="primary" disabled={saving} onClick={()=>annualWageAction(leave,'submit')}>إحالة للمالية</button>}{financeWork&&<><button type="button" className="primary" disabled={saving} onClick={()=>annualWageAction(leave,'finance_approve')}>توثيق تسوية الأجور</button><button type="button" disabled={saving} onClick={()=>annualWageAction(leave,'finance_return')}>إعادة للمراجعة</button></>}{user?.role==='admin'&&review.actual_recorded&&review.state==='reconciled'&&<button type="button" className="primary" disabled={saving} onClick={()=>annualWageAction(leave,'finalize')}>اعتماد إقفال السنة والمباشرة</button>}{!review.actual_recorded&&<small>سجل الحضور الفعلي أولاً</small>}</>});
 }
 for(const r of scoped.filter(r=>r.module==='leave_dues'&&matched(r))){
  const d=leaveFinanceDetails(r),emp=requestEmployeeRecord(r,requestRecordIndex),data=r.data||{},prep=prepareByDue.get(r.id),payroll=assignedDuesFinance?leaveDuesPayrollReview(r,d.leave):null,financialStage=leaveDuesFinanceStage(r);
  if(!canPrepareLeaveDues&&!financialStage&&!payroll&&!isFinanceReturnedLeaveDues(r)&&r.status!=='paid')continue;
  const returned=isFinanceReturnedLeaveDues(r),stage=payroll?'review':returned?'returned':prep?'prepare':financialStage||(r.status==='paid'?'paid':r.status==='draft'?'prepare':'closed');
  const canEditDraft=canPrepareLeaveDues&&r.status==='draft'&&isEditableLeaveDues(r),canPay=assignedDuesFinance&&permission(user||{},'leave_dues','pay'),batch=eligibleBatch.get(r.id);
  const salary=salaryFor(d.leave,emp,r),salaryOverride=salary.salaryReview.editable&&salary.salaryReview.preview?Number(salary.salaryReview.value):undefined,salaryInputInvalid=salary.salaryReview.editable&&!salary.salaryReview.preview;
  const reason=payroll?payroll.reason+' — الأشهر: '+payroll.months.join('، '):data.dues_approval?.finance_return_reason||'';
  const canPrintReceipt=permission(user||{},'leave_dues','print')&&leaveDuesRegisterReceiptKind(r,requestApprovalOwners.finance.email);
  entries.push({...identity(r,emp,d),...salary,key:'due:'+r.id,dueId:r.id,batchGroup:batch?.group.key,kind:'statement',year:annualDuesYear(emp,d.leave,r),reference:d.duesNo+' / '+d.leaveNo,period:d.start&&d.end?d.start+' — '+d.end:'',days:data.days,net:data.net,ticketValue:Number(data.travel_amount||0),annualState:data.annual_claim_no?'مطالبة '+data.annual_claim_no:data.source==='balance_settlement'?'تسوية تذكرة السنة':'—',
   duesState:payroll?'مستبعدة من الصرف — مراجعة الراتب':returned?'معاد من المالية — إجازة معتمدة':prep?leavePreparationStatus(prep):stage==='finance'?'لدى المالية':stage==='approved'?'معتمد للصرف':stage==='paid'?'تم الصرف':states[r.status]||r.status,stage,reason,work:Boolean(prep||canEditDraft||canPrepareLeaveDues&&returned||assignedDuesFinance&&(payroll||financialStage==='finance'||financialStage==='approved'&&canPay)),
   details:<>{data.annual_claim_lines?.length>0&&<details><summary>تفصيل احتساب الراتب</summary>{data.annual_claim_lines.map(l=><small key={l.month}>{l.month}: {l.days} يوم × {money(l.salary)} ÷ 30 = {money(l.days*l.salary/30)} ر.س</small>)}</details>}{stage==='paid'&&<small>{data.payment_receipt_no||'سند سابق'} · {String(data.paid_at||'').slice(0,10)} {data.payment_reference||''}</small>}</>,
   actions:<>{batch&&!payroll&&<input type="checkbox" aria-label={'تحديد بيان '+d.duesNo} checked={annualDuesSelected.includes(r.id)} disabled={saving} onChange={e=>setAnnualDuesSelected(prev=>e.target.checked?[...new Set([...prev,r.id])]:prev.filter(id=>id!==r.id))}/>}
   {prep&&<button type="button" className="primary" disabled={saving||salaryInputInvalid} onClick={()=>openLeavePreparation(prep,salaryOverride)}>{returned?'مراجعة المستحقات المعادة':'استكمال البيان وإحالته'}</button>}
   {!prep&&returned&&canPrepareLeaveDues&&d.leave&&<button type="button" className="primary" disabled={saving||salaryInputInvalid} onClick={()=>openLeavePreparation({dues:r,leave:d.leave},salaryOverride)}>مراجعة المستحقات المعادة</button>}
   {!prep&&!returned&&canEditDraft&&<button type="button" className="primary" disabled={saving||salaryInputInvalid} onClick={()=>d.leave?openLeaveFinanceRecord(r,d.leave,salaryOverride):startEdit(r)}>فتح / تعديل</button>}
   {payroll?.covered&&<button type="button" className="primary" disabled={saving} onClick={async()=>{if(!window.confirm('إقفال البيان لأن كامل أجوره صرفت مع مسير الراتب، دون دفع جديد؟'))return;setSaving(true);try{await post({action:'leave_dues_workflow',module:'leave_dues',id:r.id,revision:r.revision,decision:'payroll_covered'});await refresh();notify('تم إقفال البيان كمدفوع مع الراتب دون صرف جديد')}catch(err){notify(err.message)}finally{setSaving(false)}}}>إقفال كمدفوع بالراتب</button>}
   {!payroll&&canEditFinanceDues(r)&&<button type="button" className="primary" disabled={saving||!d.leave} onClick={()=>openFinanceDuesEdit(r)}>تعديل البيان</button>}
   {!payroll&&(financialStage==='finance'&&assignedDuesFinance||financialStage==='approved'&&canPay)&&<button type="button" className="primary" disabled={saving||!d.leave} onClick={()=>openLeaveFinanceRecord(r)}>{financialStage==='finance'?'فتح واعتماد المالية':'اعتماد الصرف وحفظ السند'}</button>}
   {!payroll&&(stage==='paid'||financialStage==='approved'&&!canPay)&&<button type="button" disabled={saving||!canPrintReceipt} onClick={()=>printLeaveDuesReceipt(r)}>{stage==='paid'?'عرض وطباعة السند':'عرض وطباعة البيان المعتمد'}</button>}
   {!payroll&&financialStage==='finance'&&!assignedDuesFinance&&<button type="button" disabled={saving||!d.leave} onClick={()=>openLeaveFinanceRecord(r)}>عرض المستحقات</button>}
   {canFinanceReturnLeaveDues(r,assignedDuesFinance)&&<button type="button" className="danger-action" disabled={saving||!d.leave} onClick={()=>decideLeaveDues(r,'finance_return')}>رفض وإعادة للمدير العام</button>}
   {financialStage==='finance'&&d.leave&&leaveFinancialDetailsAllowed(true)&&<button type="button" onClick={()=>{setModule('leave');printSelectedRequest(d.leave)}}>طباعة طلب الإجازة المالي</button>}
   {!['paid','approved'].includes(stage)&&requestFilesAccess(r).read&&<button type="button" onClick={()=>setLeaveAttachmentRow(r)}>المرفقات</button>}</>});
 }
 for(const item of leavePreparationRows.filter(x=>!x.dues)){
  const leave=item.leave,d=leavePreparationDetails(item),emp=requestEmployeeRecord(leave,requestRecordIndex);
  const salary=salaryFor(leave,emp),salaryOverride=salary.salaryReview.editable&&salary.salaryReview.preview?Number(salary.salaryReview.value):undefined;
  entries.push({...identity(leave,emp),...salary,key:'prepare:'+leave.id,kind:'preparation',year:annualDuesYear(emp,leave,null),reference:d.requestNo,period:d.start+' — '+d.end,days:d.days,duesState:leavePreparationStatus(item),stage:'prepare',work:true,actions:<button type="button" className="primary" disabled={saving||salary.salaryReview.editable&&!salary.salaryReview.preview} onClick={()=>openLeavePreparation(item,salaryOverride)}>إعداد المستحقات</button>});
 }
 const exportUnified=values=>{const url=URL.createObjectURL(new Blob([workbookBytes(values)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download='سجل_مستحقات_الإجازات_الموحد_'+today+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 const printUnified=values=>{const w=window.open('','_blank');if(!w)return notify('اسمح بالنوافذ المنبثقة للطباعة');const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');const cells=(row,tag)=>row.map(c=>'<'+tag+'>'+safe(c)+'</'+tag+'>').join('');w.document.write('<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>سجل مستحقات الإجازات الموحد</title><style>@page{size:A4 landscape;margin:8mm}body{font:11px Tahoma,Arial}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:5px;overflow-wrap:anywhere}th{background:#e5d3a6}tr{break-inside:avoid}</style></head><body><h2>سجل مستحقات الإجازات الموحد — '+safe(today)+'</h2><table><thead><tr>'+cells(values[0],'th')+'</tr></thead><tbody>'+values.slice(1).map(r=>'<tr>'+cells(r,'td')+'</tr>').join('')+'</tbody></table></body></html>');w.document.close();w.focus();w.print()};
 return <UnifiedLeaveDues key={'unified-'+leaveFinanceSelection} entries={entries.filter(e=>e.kind!=='year'&&e.kind!=='preparation'&&!(e.kind==='statement'&&isUnapprovedLeaveDuesRegisterRecord(recordsById.get(e.dueId))))} initialFilter={leaveFinanceSelection&&leaveFinanceSelection!=='all'?leaveFinanceSelection:'all'} search={search} onSearch={setSearch} saving={saving} canExport={permission(user||{},'leave_dues','export')} canPrint={permission(user||{},'leave_dues','print')} onExport={exportUnified} onPrint={printUnified} onTemplate={canPrepareLeaveDues&&permittedWrite(user||{},'leave_dues')?template:null} onNew={canPrepareLeaveDues&&permittedWrite(user||{},'leave_dues')?()=>startEdit(null):null} batchControls={assignedDuesFinance?g=>{
  const ids=g.entries.filter(e=>e.batchGroup).map(e=>e.dueId),group=fy.find(f=>g.entries.some(e=>e.batchGroup===f.key));if(!group||!ids.length)return null;
  const all=group.years.flatMap(y=>y.dueRows).filter(d=>ids.includes(d.id)),selection=selectedAnnualDues(all,annualDuesSelected);
  return <><label><input type="checkbox" checked={selection.selected.length===all.length} disabled={saving} onChange={e=>setAnnualDuesSelected(prev=>e.target.checked?[...new Set([...prev,...ids])]:prev.filter(id=>!ids.includes(id)))}/> تحديد الظاهر</label><button type="button" className="primary" disabled={saving||!selection.waiting.length} onClick={()=>decideAnnualDuesBatch(group,'finance_approve',selection.selected.map(d=>d.id))}>تعميد المحدد ({selection.waiting.length})</button><button type="button" className="primary" disabled={saving||!selection.ready.length||selection.waiting.length>0||!permission(user||{},'leave_dues','pay')} onClick={()=>decideAnnualDuesBatch(group,'pay',selection.selected.map(d=>d.id))}>صرف المحدد ({selection.ready.length})</button></>
 }:null}/>
})()}

{!unifiedLeaveDues&&leaveFinanceAccess&&<nav aria-label="مراحل مالية مستحقات الإجازات" dir="rtl" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:7,marginBottom:12}}>
 {[[ 'all',module==='leave'?(gmSettlementWorkView?'سجل الإجازات قيد العمل':'سجل الإجازات الكامل'):(gmSettlementWorkView?'سجل المستحقات قيد العمل':'سجل المستحقات الكامل'),list.length],['finance',leaveFinanceLabels.finance,leaveFinancePendingCount],['approved',leaveFinanceLabels.approved,leaveFinanceStages.approved.length],['paid',leaveFinanceLabels.paid,leaveFinanceStages.paid.length]].map(([key,label,count])=><button key={key} type="button" aria-pressed={leaveFinanceStage===key} onClick={()=>{setLeaveFinanceSelection(key);setEdit(null);setLinkedFinance(null);setDuesPayment({method:'bank',reference:''})}} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,padding:'10px 12px',border:'1px solid '+(leaveFinanceStage===key?'#b89a5d':'#dedede'),borderBottom:leaveFinanceStage===key?'3px solid #b89a5d':'1px solid #dedede',borderRadius:6,background:'#fff',color:'#161616',fontWeight:800,textAlign:'right'}}><span>{label}</span><span style={{background:'#f4f2ed',border:'1px solid #ddd',borderRadius:14,minWidth:25,padding:'2px 7px',textAlign:'center'}}>{count}</span></button>)}
 </nav>}
{!unifiedLeaveDues&&module==='leave_dues'&&['all','finance'].includes(leaveFinanceStage)&&leaveFinanceAccess&&(canPrepareLeaveDues||assignedDuesFinance)&&(()=>{const annualRows=rows.filter(r=>r.module==='leave'&&r.annual_wage_reconciliation&&(gmSettlementWorkView?annualWageReviewNeedsGm(r.annual_wage_reconciliation):['finance','reconciled','closed'].includes(r.annual_wage_reconciliation.state))&&requestMatchesCompany(r,company,requestRecordIndex,companies)).filter(r=>{const emp=requestEmployeeRecord(r,requestRecordIndex);return (!gmSettlementWorkView||annualSettlementSponsored(emp))&&searchWords.every(w=>normalizeSearch([emp?.data?.name,emp?.data?.code,r.annual_wage_reconciliation.year,companyDisplayName(r.company)].join(' ')).includes(w));});return <section className="panel" dir="rtl" style={{padding:12,marginBottom:12,border:'1px solid #d7bd82'}}><div className="panel-head"><h2>تسوية أجور الإجازات حسب سنة الاستحقاق</h2><span>{gmSettlementWorkView?annualRows.length+' تحتاج إجراء المدير العام':annualRows.filter(r=>r.annual_wage_reconciliation.state==='finance').length+' بانتظار المالية'}</span></div><small>سنة الاستحقاق تبدأ بتاريخ التعيين وتنتهي في اليوم السابق للذكرى السنوية الميلادية. توثيق أجور الإجازات المأخوذة فعلاً فقط، دون صرف بدل الأيام غير المستخدمة أو خصمها أو ترحيلها.</small>{canPrepareLeaveDues&&<AnnualWageClaim rows={rows} employees={rows.filter(r=>annualSettlementSponsored(r)&&(!linkedEmployee||r.id===linkedEmployee.id)&&(!company||requestEmployeeMatchesCompany(r,company,companies)))} companyName={r=>companyDisplayName(employeeSponsorshipCompany(r,companies))} today={today} saving={saving} canTicketOnly={permittedWrite(user||{},'leave')&&permission(user||{},'leave','edit')} onReviewSettlement={(row,parent)=>openLeaveFinanceRecord(row,parent)} onSubmit={async payload=>{setSaving(true);try{const result=await post(payload);await refresh();notify(payload.action==='prepare_leave_balance_settlement'?'تم إرسال مطالبة التذكرة عن سنة '+payload.settlement_year+' للمالية':'تم رفع المطالبة '+result.claim_no+' للمالية بمبلغ '+money(result.total)+' ر.س');return result}finally{setSaving(false)}}}/>} {annualRows.length?<details open={!gmSettlementWorkView} style={{marginTop:10}}><summary>متابعة توثيق أجور السنة وإقفالها ({annualRows.length})</summary><div className="table-wrap"><table><thead><tr><th>الشركة</th><th>الموظف</th><th>سنة الاستحقاق</th><th>أيام مأخوذة مدفوعة</th><th>الرصيد المحفوظ</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{annualRows.map(leave=>{const review=leave.annual_wage_reconciliation,emp=requestEmployeeRecord(leave,requestRecordIndex);return <tr key={leave.id}><td>{companyDisplayName(managerEmployeeCompany(leave))}</td><td>{emp?.data?.name||leave.data?.employee_snapshot?.name||'—'}</td><td>{review.from} — {review.year}</td><td>{review.paid_days}</td><td><strong>{review.remaining} يوم</strong></td><td>{annualReviewLabels[review.state]}{leave.data?.annual_wage_review?.return_reason&&review.state==='returned'&&<small style={{display:'block'}}>{leave.data.annual_wage_review.return_reason}</small>}</td><td>{canPrepareLeaveDues&&review.actual_recorded&&['required','returned'].includes(review.state)&&<button type="button" disabled={saving} onClick={()=>annualWageAction(leave,'submit')}>إحالة للمالية</button>}{assignedDuesFinance&&review.state==='finance'&&<><button type="button" className="primary" disabled={saving} onClick={()=>annualWageAction(leave,'finance_approve')}>توثيق تسوية الأجور</button><button type="button" disabled={saving} onClick={()=>annualWageAction(leave,'finance_return')}>إعادة للمراجعة</button></>}{user?.role==='admin'&&review.actual_recorded&&review.state==='reconciled'&&<button type="button" className="primary" disabled={saving} onClick={()=>annualWageAction(leave,'finalize')}>اعتماد إقفال السنة والمباشرة</button>}{!review.actual_recorded&&<span>سجل الحضور الفعلي أولاً</span>}{['reconciled','closed'].includes(review.state)&&leave.data?.annual_wage_review?.wage_evidence_reference&&<small style={{display:'block'}}>مرجع التسوية: {leave.data.annual_wage_review.wage_evidence_reference} — {money(leave.data.annual_wage_review.verified_wages)} ر.س</small>}</td></tr>})}</tbody></table></div></details>:null}</section>})()}
{!unifiedLeaveDues&&assignedDuesFinance&&leaveFinanceAccess&&leaveFinanceStage!=='paid'&&(()=>{const flagged=rows.filter(r=>r.module==='leave_dues'&&requestMatchesCompany(r,company,requestRecordIndex,companies)).map(r=>({r,d:leaveFinanceDetails(r),review:leaveDuesPayrollReview(r,recordsById.get(r.data?.leave_id))})).filter(x=>x.review&&(!linkedEmployee||x.r.data?.employee_id===linkedEmployee.id)&&searchWords.every(w=>normalizeSearch([x.d.employeeName,x.d.employeeNumber,x.d.leaveNo,x.review.months.join(' ')].join(' ')).includes(w)));return flagged.length?<section className="panel" dir="rtl" style={{padding:12,border:'1px solid #b89a5d',marginBottom:12}}><div className="panel-head"><h2>مستبعدة من الصرف — مراجعة الأجور المدفوعة بالراتب</h2><span>{flagged.length} بيان</span></div><small>لا تدخل هذه البيانات ضمن إجمالي المستحقات غير المصروفة. يتم الإقفال دون صرف جديد إذا ثبت دفع الأجر كاملًا ضمن الراتب، أو إعادة البيان لتصحيح الأيام والتذكرة.</small><div className="table-wrap"><table><thead><tr><th>الموظف</th><th>طلب الإجازة</th><th>الأيام التي سبق دفعها مع الراتب</th><th>الأيام المؤهلة المتبقية قبل المراجعة</th><th>أشهر المسير</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{flagged.map(({r,d,review})=><tr key={r.id}><td>{d.employeeName}</td><td>{d.leaveNo}</td><td>{review.paidDays}</td><td>{review.payable??'—'}</td><td>{review.months.join('، ')}</td><td>{review.reason}</td><td>{review.covered&&<button type="button" disabled={saving} className="primary" onClick={async()=>{if(!window.confirm('إقفال البيان لأن كامل أجوره صرفت مع مسير الراتب، دون دفع جديد؟'))return;setSaving(true);try{await post({action:'leave_dues_workflow',module:'leave_dues',id:r.id,revision:r.revision,decision:'payroll_covered'});await refresh();notify('تم إقفال البيان كمدفوع مع الراتب دون صرف جديد');}catch(err){notify(err.message)}finally{setSaving(false)}}}>إقفال كمدفوع بالراتب</button>}{canFinanceReturnLeaveDues(r,assignedDuesFinance)&&<button type="button" className="danger-action" style={{color:'#9b292d',borderColor:'#ca8b8b',fontWeight:700}} disabled={saving} onClick={()=>decideLeaveDues(r,'finance_return')}>رفض وإعادة للمدير العام</button>}</td></tr>)}</tbody></table></div></section>:null})()}
{!unifiedLeaveDues&&module==='leave_dues'&&assignedDuesFinance&&leaveFinanceAccess&&leaveFinanceStage!=='paid'&&(()=>{const grouped=annualDuesFinanceGroups(rows,today).filter(g=>(!company||requestMatchesCompany(g.years[0]?.items[0]?.leave,company,requestRecordIndex,companies))&&(!linkedEmployee||g.employee.id===linkedEmployee.id)&&searchWords.every(w=>normalizeSearch([g.employee.data.name,g.employee.data.code,companyDisplayName(g.employee.company),...g.years.flatMap(y=>[y.year,...y.items.map(i=>i.leave.data.document_no||i.leave.code)])].join(' ')).includes(w)));return <section className="panel" dir="rtl" aria-label="المستحقات السنوية المجمعة" style={{padding:12,marginBottom:14,border:'1px solid #c5a66a',background:'#fff'}}><div className="panel-head"><div><h2>المستحقات السنوية المجمعة لكل موظف</h2><small>تجميع أجور الإجازات المأخوذة غير المصروفة والتذاكر المعتمدة؛ حفظ رصيد الأيام غير المستخدمة.</small></div><span>{grouped.length} موظف</span></div>{grouped.length?grouped.map(g=>{const all=g.years.flatMap(y=>y.dueRows),selection=selectedAnnualDues(all,annualDuesSelected),{waiting,ready}=selection,total=all.reduce((s,d)=>s+Math.round(Number(d.data.net||0)*100),0)/100;return <details key={g.key} style={{border:'1px solid #ddd',margin:'8px 0',borderRadius:6,padding:9}}><summary style={{cursor:'pointer',fontWeight:800,color:'#171717'}}>{g.employee.data.name} · {g.employee.data.code||'—'} · {companyDisplayName(managerEmployeeCompany(g.years[0].items[0].leave))} — {g.years.length} سنوات · {all.length} بيان جاهز للمراجعة · {money(total)} ر.س</summary><div style={{paddingTop:8}}><label style={{display:'flex',alignItems:'center',gap:6}}><input type="checkbox" checked={all.length>0&&selection.selected.length===all.length} disabled={saving} onChange={e=>setAnnualDuesSelected(prev=>e.target.checked?[...new Set([...prev,...all.map(d=>d.id)])]:prev.filter(id=>!all.some(d=>d.id===id)))}/> تحديد جميع البيانات المؤهلة لهذا الموظف</label>{g.years.map(y=><section key={y.year} style={{margin:'8px 0',padding:8,border:'1px solid #ddd',borderRadius:4}}><div style={{display:'flex',gap:14,flexWrap:'wrap',background:'#f4f0e8',padding:8,fontWeight:700}}><span>سنة الاستحقاق: {y.from?y.from+' — ':''}{y.year}</span><span>أيام الإجازات الموثقة: {y.takenDays}</span><span>أيام سبق صرف أجورها: {y.paidDays} (منها {y.salaryPaidDays} بالراتب)</span><span>الأيام التي لم تُصرف أجورها: {y.reviewDays}</span><span>الرصيد غير المستخدم المحفوظ: {y.unused??'—'}</span><span>التذكرة: {y.ticketStatus==='used'?'سبق استخدامها':y.ticketStatus==='available'?'متاحة — تحتاج بيانًا':y.ticketStatus==='reserved'?'محجوزة':'تحتاج مراجعة'}</span><span>قيمة التذاكر المحالة: {money(y.ticketValue)} ر.س</span>{[...new Set(y.dueRows.map(d=>d.data.annual_claim_no).filter(Boolean))].map(n=><span key={n}>مطالبة: {n}</span>)}<strong>صافي المحال: {money(y.net)} ر.س</strong></div><div className="table-wrap"><table><thead><tr><th>تحديد</th><th>رقم الطلب</th><th>فترة الإجازة</th><th>الأيام</th><th>راتب الاحتساب</th><th>التذكرة / السنة</th><th>الصافي</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{y.items.map((item,i)=>{const d=item.due,l=item.leave;return <tr key={d?.id||l.id+'-'+i}><td>{d&&<input type="checkbox" aria-label={'تحديد بيان '+(l.data.document_no||l.code||l.id)} checked={annualDuesSelected.includes(d.id)} disabled={saving} onChange={e=>setAnnualDuesSelected(prev=>e.target.checked?[...new Set([...prev,d.id])]:prev.filter(id=>id!==d.id))}/>}</td><td>{l.data.document_no||l.code||'—'}{item.ticketOnly&&<small style={{display:'block'}}>تذكرة فقط</small>}</td><td>{l.data.start} — {l.data.end}</td><td>{item.days}</td><td>{d?money(d.data.salary_basis):'—'}{d?.data?.annual_claim_lines?.length>0&&<details><summary>تفصيل راتب كل شهر</summary>{d.data.annual_claim_lines.map(l=><small key={l.month} style={{display:'block'}}>{l.month}: {l.days} يوم × {money(l.salary)} ÷ 30 = {money(l.days*l.salary/30)} ر.س</small>)}<small style={{display:'block'}}>مرجع المراجعة: {d.data.annual_claim_evidence}</small></details>}</td><td>{d?money(d.data.travel_amount||0)+' ر.س':''}<small style={{display:'block'}}>{d?.data.ticket_years?.join('، ')||''}</small></td><td>{d?money(d.data.net):'—'}</td><td>{item.kind==='paid'?'سبق الصرف — مستبعد من الدفعة':item.kind==='unverified'?'تاريخي — يحتاج تحقق من إثبات الصرف':item.kind==='unprepared'?'لم يعد بيان المستحقات لدى المدير العام':item.kind==='pending'?'تحتاج تصحيحًا أو إعدادًا':d.status==='finance_approved'?'معتمد للصرف':'بانتظار تعميد المالية'}</td><td>{d&&item.kind!=='paid'&&<button type="button" disabled={saving} onClick={()=>openLeaveFinanceRecord(d)}>عرض البيان</button>}{canEditFinanceDues(d)&&<button type="button" className="primary" disabled={saving} onClick={()=>openFinanceDuesEdit(d)}>تعديل البيان</button>}{canFinanceReturnLeaveDues(d,assignedDuesFinance)&&<button type="button" className="danger-action" style={{color:'#9b292d',borderColor:'#ca8b8b',fontWeight:700}} disabled={saving} onClick={()=>decideLeaveDues(d,'finance_return')}>رفض وإعادة للمدير العام</button>}{d&&item.kind==='paid'&&d.status==='paid'&&<button type="button" disabled={!permission(user||{},'leave_dues','print')} onClick={()=>printLeaveDuesReceipt(d)}>عرض السند</button>}</td></tr>})}</tbody></table></div><div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}><button type="button" className="primary" disabled={saving||!y.dueRows.some(d=>['finance','approved'].includes(d.status))} onClick={()=>decideAnnualDuesBatch(g,'finance_approve',y.dueRows.map(d=>d.id))}>تعميد جميع بيانات هذه السنة</button><button type="button" className="primary" disabled={saving||!y.dueRows.length||y.dueRows.some(d=>d.status!=='finance_approved')||!permission(user||{},'leave_dues','pay')} onClick={()=>decideAnnualDuesBatch(g,'pay',y.dueRows.map(d=>d.id))}>توثيق صرف هذه السنة دفعة واحدة</button></div></section>)}<div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',padding:8}}><strong>المحدد: {selection.days} يوم · {money(selection.total)} ر.س من {money(total)} ر.س</strong><button type="button" disabled={saving||!waiting.length} className="primary" onClick={()=>decideAnnualDuesBatch(g,'finance_approve',annualDuesSelected)}>تعميد المحدد ({waiting.length})</button><button type="button" disabled={saving||!ready.length||waiting.length>0||!permission(user||{},'leave_dues','pay')} className="primary" onClick={()=>decideAnnualDuesBatch(g,'pay',annualDuesSelected)}>توثيق صرف المحدد ({ready.length})</button><small>البيانات غير المحددة تبقى للمراجعة أو الصرف اللاحق؛ لا يشمل الصرف الأيام غير المستخدمة أو الرواتب المصروفة سابقًا.</small></div></div></details>}):<p>لا توجد مستحقات سنوية غير مصروفة ضمن النطاق المحدد.</p>}</section>})()}
{!unifiedLeaveDues&&leaveFinancePane&&<section className="panel records" dir="rtl" aria-label={leaveFinanceLabels[leaveFinanceStage]} style={{padding:12,marginBottom:12,background:'#fff'}}>
 <div className="panel-head" style={{background:'#fff',borderBottom:'1px solid #e0e0e0',color:'#171717'}}><div><h2 style={{color:'#171717',fontWeight:800}}>{leaveFinanceLabels[leaveFinanceStage]}</h2><small>{company?companyDisplayName(company):'جميع الشركات المتاحة'}</small></div><div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}><span>{leaveFinanceStage==='finance'?leaveFinancePendingCount:leaveFinanceRows.length} طلب</span><strong>{leaveFinanceStage==='finance'?'إجمالي المحال للمالية':'الإجمالي'}: {money(leaveFinanceRows.reduce((sum,r)=>sum+Math.round(Number(r.data?.net||0)*100),0)/100)} ر.س</strong></div></div>
 <div className="toolbar" style={{margin:'10px 0',gap:8,background:'#fff',border:0}}><div className="search"><Search size={16}/><RegisterSearchInput key={'leave-finance-'+leaveFinanceStage} type="search" aria-label="البحث في مستحقات الإجازات" placeholder="اسم الموظف، الرقم الوظيفي أو رقم الطلب" value={search} onCommit={setSearch}/>{search&&<button type="button" className="search-clear" aria-label="مسح البحث" onClick={()=>setSearch('')}>×</button>}</div><div className="tools">{permission(user||{},'leave_dues','export')&&<button type="button" disabled={!leaveFinanceRows.length} onClick={exportLeaveFinanceStage}><Download size={16}/>تصدير الكشف Excel</button>}</div></div>
 {leaveFinanceStage==='finance'&&<div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',borderBottom:'1px solid #ddd',padding:'8px 0',marginBottom:8,color:'#171717'}}><strong>محالة لتعميد المالية: {leaveFinanceRows.length}</strong>{canPrepareLeaveDues&&module!=='leave'&&<span>طلبات تحتاج إعداد المدير العام: <b>{leavePreparationRows.length}</b></span>}</div>}
 {leaveFinanceRows.length?<div className="table-wrap"><table><thead><tr><th>الشركة</th><th>الموظف / الرقم الوظيفي</th><th>رقم الطلب / البيان</th><th>مدة الإجازة</th><th>الأيام المستحقة</th><th>صافي المستحق (ر.س)</th>{leaveFinanceStage==='paid'?<><th>طريقة الصرف / المرجع</th><th>رقم السند / التاريخ</th></>:<th>{leaveFinanceStage==='finance'?'تاريخ الإحالة':'تاريخ اعتماد المالية'}</th>}<th>الإجراء</th></tr></thead><tbody>{leaveFinanceRows.map(r=>{const d=leaveFinanceDetails(r);return <tr key={r.id}><td>{companyDisplayName(managerEmployeeCompany(r))}{managerEmployeeCompany(r)!==canonicalCompany(r.company)&&<small style={{display:'block'}}>شركة القيد: {companyDisplayName(r.company)}</small>}</td><td><strong>{d.employeeName}</strong><small style={{display:'block'}}>{d.employeeNumber}</small>{d.employeeJob&&<small style={{display:'block'}}>{d.employeeJob}</small>}</td><td>{d.leaveNo}<small style={{display:'block'}}>{d.duesNo}</small></td><td>{d.start||'—'}{d.end&&<> — {d.end}</>}</td><td>{r.data?.days??'—'}</td><td><strong>{money(r.data?.net)}</strong></td>{leaveFinanceStage==='paid'?<><td>{r.data?.payment_method==='bank'?'تحويل بنكي':r.data?.payment_method==='cash'?'نقدًا':'—'}<small style={{display:'block'}}>{r.data?.payment_reference}</small></td><td>{r.data?.payment_receipt_no||'سند سابق'}{r.data?.annual_payment_batch_no&&<small style={{display:'block'}}>دفعة {r.data.annual_payment_batch_no}</small>}<small style={{display:'block'}}>{String(r.data?.paid_at||'').slice(0,10)}</small></td></>:<td>{String((leaveFinanceStage==='finance'?(r.data?.dues_approval?.finance_notified_at||r.data?.dues_approval?.director_at):r.data?.dues_approval?.finance_at)||r.updated_at||'').slice(0,10)||'—'}</td>}<td>{leaveFinanceStage==='paid'||leaveFinanceStage==='approved'&&!(assignedDuesFinance&&permission(user||{},'leave_dues','pay'))?<button type="button" disabled={saving||!permission(user||{},'leave_dues','print')||!leaveDuesRegisterReceiptKind(r,requestApprovalOwners.finance.email)} onClick={()=>printLeaveDuesReceipt(r)}>{leaveFinanceStage==='paid'?'عرض وطباعة السند':'عرض وطباعة البيان المعتمد'}</button>:<button type="button" className="primary" disabled={saving||!d.leave} onClick={()=>openLeaveFinanceRecord(r)}>{leaveFinanceStage==='finance'?(assignedDuesFinance?'فتح واعتماد المالية':'عرض المستحقات') :(assignedDuesFinance&&permission(user||{},'leave_dues','pay')?'اعتماد الصرف وحفظ السند':'عرض المستحقات')}</button>}{canEditFinanceDues(r)&&<button type="button" className="primary" disabled={saving||!d.leave} onClick={()=>openFinanceDuesEdit(r)}>تعديل البيان</button>}{canFinanceReturnLeaveDues(r,assignedDuesFinance)&&<button type="button" className="danger-action" style={{color:'#9b292d',borderColor:'#ca8b8b',fontWeight:700}} disabled={saving||!d.leave} onClick={()=>decideLeaveDues(r,'finance_return')}>رفض وإعادة للمدير العام</button>}{leaveFinanceStage==='finance'&&d.leave&&leaveFinancialDetailsAllowed(true)&&<button type="button" onClick={()=>{setModule('leave');printSelectedRequest(d.leave)}}>طباعة طلب الإجازة المالي</button>}{!d.leave&&leaveFinanceStage!=='paid'&&<small style={{display:'block'}}>طلب الإجازة غير متاح</small>}</td></tr>})}</tbody></table></div>:<p style={{textAlign:'center',padding:'24px 12px',color:'#555'}}>{leaveFinanceStage==='finance'?'لا توجد حاليًا بيانات محالة للمالية للتعميد. الطلبات التي تحتاج التجهيز تظهر أدناه.':'لا توجد طلبات في هذه المرحلة ضمن الشركة والبحث المحددين.'}</p>}
 {leaveFinanceStage==='finance'&&canPrepareLeaveDues&&module!=='leave'&&<section aria-label="طلبات الإجازات المعتمدة التي تحتاج تجهيز المستحقات" style={{marginTop:18,borderTop:'1px solid #ddd',paddingTop:12}}>
 <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap',marginBottom:8}}><div><strong style={{fontSize:15,color:'#171717'}}>طلبات معتمدة تحتاج إعداد أو استكمال بيان المستحقات ({leavePreparationRows.length})</strong><small style={{display:'block',color:'#575757'}}>يُعد المدير العام البيان ويحيله مباشرة للمالية. تراجع المالية المبلغ وتعتمد الصرف دون إعادة الاعتماد الإداري.</small></div>{permission(user||{},'leave_dues','export')&&<button type='button' onClick={exportLeavePreparation} disabled={!leavePreparationRows.length}><Download size={15}/>تصدير كشف التجهيز</button>}</div>
 {leavePreparationRows.length?<div className='table-wrap'><table><thead><tr><th>الشركة</th><th>الموظف / الرقم الوظيفي</th><th>رقم الطلب</th><th>الفترة</th><th>الأيام المؤهلة للمراجعة</th><th>صافي البيان (ر.س)</th><th>المرحلة الحالية</th><th>الإجراء</th></tr></thead><tbody>{leavePreparationRows.map(item=>{const d=leavePreparationDetails(item);return <tr key={item.leave.id}><td>{companyDisplayName(managerEmployeeCompany(item.leave))}{managerEmployeeCompany(item.leave)!==canonicalCompany(item.leave.company)&&<small style={{display:'block'}}>شركة القيد: {companyDisplayName(item.leave.company)}</small>}</td><td><strong>{d.name}</strong><small style={{display:'block'}}>{d.number}</small></td><td>{d.requestNo}</td><td>{d.start||'—'}{d.end&&<> — {d.end}</>}</td><td>{d.days??'تحتاج مراجعة'}</td><td>{item.dues?.data?.net!=null?<><strong>{money(item.dues.data.net)}</strong><small style={{display:'block'}}>غير معتمد للصرف</small></>:'لم يُحتسب'}</td><td>{leavePreparationStatus(item)}{item.dues?.data?.dues_approval?.finance_return_reason&&<small style={{display:'block',color:'#9b292d',whiteSpace:'normal'}}>سبب الإعادة: {item.dues.data.dues_approval.finance_return_reason}</small>}</td><td><button type='button' className='primary' disabled={saving} onClick={()=>openLeavePreparation(item)}>{isFinanceReturnedLeaveDues(item.dues)?'مراجعة المستحقات المعادة':item.dues?'استكمال البيان وإحالته للمالية':'إعداد المستحقات'}</button></td></tr>})}</tbody></table></div>:<p style={{padding:8,color:'#555'}}>لا توجد طلبات معتمدة تحتاج تجهيزًا ضمن الفلاتر الحالية.</p>}
 </section>}
 </section>}
 {module==='attendance_pilot' &&attendancePilotAllowed&&<AttendancePilot user={user} enabled={attendancePilotEnabled} rows={rows} company={company} loading={loading} today={today}/>}
 {classificationOpen&&user?.role==='admin'&&<JobClassificationCenter rows={rows} settings={jobClassification} today={iqamaDay} onClose={()=>setClassificationOpen(false)} onSave={async payload=>{await post(payload);await refresh();notify('تم حفظ التصنيفات وتحديث التقرير التنفيذي')}}/>}
 {error&&<div className="error-box">{error}<button onClick={refresh}>إعادة المحاولة</button></div>}
{['projects','project_customers'].includes(module)&&<nav className="panel project-register-nav" dir="rtl" aria-label="تبويبات المشاريع">
 {allowed.includes('projects')&&<button type="button" className={module==='projects'?'primary':''} aria-current={module==='projects'?'page':undefined} onClick={()=>setModule('projects')}>المشاريع والتكليفات</button>}
 {allowed.includes('projects')&&<button type="button" className={module==='project_customers'?'primary':''} aria-current={module==='project_customers'?'page':undefined} onClick={()=>setModule('project_customers')}>ربط العملاء بالمشاريع</button>}
 {user?.role==='admin'&&allowed.includes('projects')&&<button type="button" onClick={openManagerRegistration}>إضافة مدير مشروع</button>}
 {permittedWrite(user||{},'projects')&&<button type="button" onClick={()=>{if(!company)return notify('اختر الشركة أولًا لإضافة مشروع تكلفة');setFormError('');setModule('projects');setEdit({company,data:Object.fromEntries(modules.projects.fields.map(f=>[f.key,f.type==='number'?'0':'']))});}}>إضافة مشروع تكلفة جديد</button>}
 </nav>}

{['projects','project_customers'].includes(module)&&managerRegistrationOpen&&user?.role==='admin'&&<ManagerRegistration rows={rows} members={members} initialCompany={company} busy={managerRegistrationBusy} onClose={()=>setManagerRegistrationOpen(false)} onRegister={registerEmployeeManager} onOpenAccount={openManagerRegistrationAccount}/>}
{module==='projects'&&allowed.includes('projects')&&<UnifiedProjectList rows={rows} members={members} company={company} user={user} onSave={async(p,name,customer)=>{await post({action:'save',...p,module:'projects',data:{...p.data,name,main_customer:customer}});await refresh()}} onSaveDetails={async(payload)=>{await post(payload);await refresh()}} onDelete={deleteProject} onOpenEmployee={permittedWrite(user||{},'employees')||rows.some(r=>r.module==='employees'&&r.can_edit_employee_profile===true)?r=>{setModule('employees');openEmployee(r,managerEmployeeRole&&!r.can_edit_employee_profile)}:undefined} onOpen={p=>{setModule('projects');setFormError('');setEdit({...p,data:{...p.data,work_scope:projectWorkScope(p)}})}} onAdd={()=>{setModule('projects');setFormError('');setEdit({company:company||companies[0],data:Object.fromEntries(modules.projects.fields.map(f=>[f.key,f.type==='number'?'0':'']))})}}/>}
{module==='project_customers'&&allowed.includes('projects')&&<CustomerProjectRegister rows={rows} company={company} user={user} onSave={async (project,customer)=>{await post({action:'save',...project,module:'projects',data:{...project.data,main_customer:customer}});await refresh()}}/>}
{['advances','resignations'].includes(module)&&!leaveFinancePane&&<section className="panel request-approval-guide" aria-label="مسار اعتماد طلبات الموظفين" dir="rtl">
 <div className="request-approval-top"><strong>دورة الاعتماد والصلاحيات</strong><small>المدير المباشر ← مجدي محجوب، المدير العام / إدارة المشاريع ← م. محمد يوسف، شؤون الموظفين</small></div>
 <div className="request-approval-flow">{(approvalStages).map((step,i)=><div className="request-approval-step" key={step.id}><span>{i+1}</span><b>{step.label}</b></div>)}</div>
 <small>تُوجَّه طلبات الإجازات والسلف والاستقالات إلى المدير المباشر ثم إدارة المشاريع وشؤون الموظفين. يعتمد المدير العام أو موظف المالية المخول مصعب عبد القيوم مبلغ صرف السلفة، ثم يُقيد في سجل الموظف ويصدر السند دون مرحلة اعتماد مالية إضافية. لا يثبت السند التسلم الفعلي إلا بعد توقيع الموظف.</small>
 </section>}
 {module==='members'&&user?.role==='admin'&&managerSetup&&<div className="modal-backdrop" role="presentation"><section className="modal" dir="rtl" role="dialog" aria-modal="true" aria-label="ربط مدير مباشر بالمشاريع" style={{width:'min(96vw,1000px)',maxHeight:'88vh',overflowY:'auto',padding:20}}>
 <div className="modal-head"><div><h2 style={{marginBottom:3}}>تعيين مدير مشروع</h2><small>اختر المدير المباشر المسجل مسبقًا، ثم حدد مشاريعه</small></div><button type="button" disabled={managerSetupBusy} onClick={()=>setManagerSetup(null)} aria-label="إغلاق"><X/></button></div>
 <form onSubmit={saveManagerSetup} style={{display:'grid',gap:11}}>
 {(()=>{const directory=rows.filter(r=>r.module==='project_managers'&&(!company||r.company===company));
  const staff=rows.filter(r=>r.module==='employees'&&(!company||canonicalCompany(r.data?.working_company||r.company)===canonicalCompany(company))&&!r.data?._archived);
  const companiesForRoster=company?[company]:companies;
  const choices=companiesForRoster.flatMap(co=>preferredProjectManagers.map(profile=>{
   const registered=directory.filter(r=>r.company===co&&preferredManagerForName(r.data?.name)?.id===profile.id);
   const related=staff.filter(r=>canonicalCompany(r.data?.working_company||r.company)===co&&(preferredManagerForName(r.data?.manager)?.id===profile.id||registered.some(d=>d.id===r.data?.direct_manager_id)));
   const emails=[...new Set([...registered.map(r=>r.data?.email),...related.map(r=>r.data?.manager_email)].map(v=>String(v||'').trim().toLowerCase()).filter(Boolean))];
   const adminMagdi=profile.id==='magdi'&&members.find(m=>isMagdiGeneralManagerAccount(m,profile.name));
   const ahmed=profile.id==='mohamed_ahmed'&&members.find(m=>isAhmedDirectorAccount(m)&&(!m.companies||m.companies==='*'||(()=>{try{return JSON.parse(m.companies).includes(co)}catch{return false}})()));
   const rosterAccounts=members.filter(m=>m.role==='project_manager'&&m.is_active!==false&&preferredManagerForName(m.display_name||m.username)?.id===profile.id&&scopeIncludes(m.companies,co,canonicalCompany));
   const matched=resolveExistingManagerAccount(members,profile.id,profile.name,emails.length===1?emails[0]:'',co);
   const email=adminMagdi?magdiGeneralManagerEmail:ahmed?ahmed.email:matched.account?String(matched.account.email).trim().toLowerCase():emails.length===1?emails[0]:!emails.length&&rosterAccounts.length===1?String(rosterAccounts[0].email).trim().toLowerCase():'';
   const account=members.find(m=>String(m.email||'').trim().toLowerCase()===email);
   const name=managerAccountDisplayName(account,rows,adminMagdi?magdiProjectManagerName:registered[0]?.data?.name||related[0]?.data?.manager||profile.name)||profile.name;
   return {profileId:profile.id,label:name,name,email,company:co,phone:registered[0]?.data?.phone||related[0]?.data?.manager_phone||'',ambiguous:!adminMagdi&&!ahmed&&(matched.ambiguous||!matched.account&&emails.length>1)};
  }));
  // Include registered managers and existing active manager accounts beyond the original roster.
  for(const co of companiesForRoster){
   const extra=directory.filter(d=>canonicalCompany(d.company)===canonicalCompany(co)&&!d.data?._deleted&&!d.data?._archived).map(d=>({name:d.data?.name,email:String(d.data?.email||'').trim().toLowerCase(),phone:d.data?.phone||'',id:d.id}));
   for(const m of members){if(m.role!=='project_manager'||m.is_active===false)continue;let scope=m.companies;try{if(typeof scope==='string'&&scope!=='*')scope=JSON.parse(scope)}catch{scope=[]}if(scope!=='*'&&(!Array.isArray(scope)||!scope.some(c=>canonicalCompany(c)===canonicalCompany(co))))continue;const email=String(m.email||'').trim().toLowerCase();const employee=staff.find(e=>e.id===m.employee_id);extra.push({name:managerAccountDisplayName(m,rows)||'اسم المدير يحتاج مراجعة',email,phone:employee?.data?.phone||'',id:email});}
   for(const d of extra){if(!d.name||choices.some(x=>canonicalCompany(x.company)===canonicalCompany(co)&&(d.email&&x.email===d.email||preferredManagerForName(d.name)?.id===x.profileId||normalizeManagerName(x.name)===normalizeManagerName(d.name))))continue;choices.push({profileId:'registered:'+ (d.email||d.id),label:d.name,name:d.name,email:d.email,company:co,phone:d.phone,ambiguous:false});}
  }
  const keyOf=m=>m.company+'|'+m.profileId;
  const found=choices.filter(m=>(!managerSetup.rosterCompany||canonicalCompany(m.company)===canonicalCompany(managerSetup.rosterCompany))&&(!managerSetup.managerSearch||normalizeSearch([m.label,m.name,m.email,m.company].join(' ')).includes(normalizeSearch(managerSetup.managerSearch))));
  const selected=choices.find(m=>keyOf(m)===(managerSetup.choiceKey||''));
  return <div style={{display:'grid',gap:7}}>
   <label>شركة المدير / التخصيص<select aria-label="شركة تخصيص المدير" value={managerSetup.rosterCompany||''} onChange={e=>{const co=e.target.value;setManagerSetup(p=>({...p,rosterCompany:co,projectCompanyFilter:co,choiceKey:''}))}}><option value="">جميع الشركات</option>{companiesForRoster.map(co=><option key={co} value={co}>{companyDisplayName(co)}</option>)}</select></label>
   <label>اختيار مدير المشروع من القائمة المعتمدة
    <input type="search" aria-label="فلترة المدراء المباشرين" placeholder="بحث بالاسم أو البريد" value={managerSetup.managerSearch||''} onChange={e=>setManagerSetup(p=>({...p,managerSearch:e.target.value}))}/>
    <select aria-label="اختيار المدير المباشر لتعيينه مدير مشروع" value={selected?keyOf(selected):''} onChange={e=>{
      const m=choices.find(x=>keyOf(x)===e.target.value);
      const employee=m?.email&&staff.find(x=>String(x.data?.email||'').trim().toLowerCase()===m.email&&canonicalCompany(x.data?.working_company||x.company)===m.company&&(m.profileId.startsWith('registered:')||preferredManagerForName(x.data?.name)?.id===m.profileId));
      const account=m&&resolveExistingManagerAccount(members,m.profileId,m.name,m.email,m.company).account;
      const identity=employee?.data||{};
      const suggested=m?(m.profileId.startsWith('registered:')?rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived&&canonicalCompany(r.company)===canonicalCompany(m.company)&&m.email&&String(r.data?.manager_email||'').trim().toLowerCase()===m.email).map(r=>r.id):suggestedProjectsForManager(rows,m.profileId,m.company,m.email)):[];
      setManagerSetup(p=>({...p,choiceKey:m?keyOf(m):'',employeeId:employee?.id||'',name:identity.name||m?.name||'',email:account?.email||m?.email||'',phone:m?.phone||identity.phone||'',username:account?.username||'',...(account||m?.email?savedManagerAllocation(rows,account?.email||m?.email):{ids:suggested,employeeSelections:{},transferProjects:[]}),allocationEmail:account?.email||m?.email||'',savedOnly:false,showDetails:!account,selectedCompany:m?.company||'',rosterCompany:m?.company||p.rosterCompany||'',projectCompanyFilter:m?.company||'',managerSearch:''}));
    }}>
     <option value="">اختر مدير المشروع المسجل…</option>
     {found.map(m=><option key={keyOf(m)} value={keyOf(m)}>{m.label} — {companyDisplayName(m.company)}{m.ambiguous?' · راجع تكرار البريد':!m.email?' · يتطلب ربط بريد':''}</option>)}
     {selected&&!found.some(m=>keyOf(m)===keyOf(selected))&&<option value={keyOf(selected)}>{selected.label} — {companyDisplayName(selected.company)}</option>}
    </select>
   </label>
   <small>{found.length} خيار مطابق من سجل المدراء وحساباتهم النشطة. تُحدد مشاريع المدير تلقائيًا بناءً على «المدير المباشر» في سجل الموظفين، ويمكن مراجعتها وتعديلها قبل الحفظ. لا يُنشأ حساب دون بريد حقيقي.</small>
  </div>;
 })()}
 {managerSetup.email&&members.some(m=>String(m.email||'').trim().toLowerCase()===String(managerSetup.email||'').trim().toLowerCase()&&m.is_active!==false&&['project_manager','projects_director'].includes(m.role))&&<button type="button" onClick={()=>{const m=members.find(x=>String(x.email||'').trim().toLowerCase()===String(managerSetup.email||'').trim().toLowerCase());if(m){setManagerSetup(null);startMemberEdit(m);setModule('members')}}}>فتح تخصيص الموظفين الموحد في الصلاحيات</button>}
 {managerSetup.email&&!managerSetup.showDetails&&<div style={{display:'flex',justifyContent:'space-between',gap:8,flexWrap:'wrap',background:'#f7f2e7',padding:10,borderRadius:8,fontSize:13}}>
 <span><b>{managerSetup.name}</b> · <span dir="ltr">{managerSetup.email}</span></span>
 <button type="button" onClick={()=>setManagerSetup(p=>({...p,showDetails:true}))}>مراجعة بيانات الحساب</button>
 </div>}
 <button type="button" style={{justifySelf:'start',fontSize:12}} onClick={()=>setManagerSetup(p=>({...p,showDetails:!p.showDetails}))}>{managerSetup.showDetails?'إخفاء البيانات الإضافية':'إضافة مدير جديد أو استكمال بيانات الدخول'}</button>
 {managerSetup.showDetails&&<div style={{display:'grid',gap:9,padding:10,border:'1px solid #e6d5b6',borderRadius:8}}>
 <label>اختيار أحد الموظفين لتعيينه مدير مشروع
 <select value={managerSetup.employeeId||''} onChange={e=>{
  const employee=rows.find(r=>r.module==='employees'&&r.id===e.target.value);
  const d=employee?.data||{};const email=String(d.email||'').trim().toLowerCase();const account=members.find(m=>String(m.email||'').toLowerCase()===email);
  setManagerSetup(p=>({...p,choiceKey:'',employeeId:employee?.id||'',name:d.name||'',email,phone:d.phone||'',username:account?.username||'',...(account?savedManagerAllocation(rows,account.email):{ids:!p.allocationEmail||p.allocationEmail===email?p.ids:[],employeeSelections:{},transferProjects:[]}),allocationEmail:account?.email||email,savedOnly:false,selectedCompany:d.working_company||employee?.company||''}));
 }}><option value="">مدير مستقل غير مرتبط بسجل موظف</option>{rows.filter(r=>isEmployeeAllocationEligible(r,rows)&&(!company||canonicalCompany(r.data?.working_company||r.company)===canonicalCompany(company))).map(r=><option value={r.id} key={r.id}>{r.data?.name} — {r.data?.code||r.code} — {companyDisplayName(r.data?.working_company||r.company)}</option>)}</select></label>
 <label>مدير مشروع لديه حساب سابق
 <select disabled={!!managerSetup.employeeId} value={members.some(m=>m.email===managerSetup.email&&isAllocationManagerAccount(m,managerSetup.name))?managerSetup.email:'new'} onChange={e=>{const email=e.target.value;const account=members.find(x=>x.email===email);const directory=rows.find(r=>r.module==='project_managers'&&r.data?.email===email);setManagerSetup(p=>({...p,choiceKey:'',employeeId:'',email:account?.email||'',name:managerAccountDisplayName(account,rows,isMagdiGeneralManagerAccount(account)?magdiProjectManagerName:directory?.data?.name||''),username:account?.username||'',phone:directory?.data?.phone||'',...savedManagerAllocation(rows,account?.email||''),allocationEmail:account?.email||'',savedOnly:false}))}}><option value="new">+ مدير مشروع جديد</option>{members.filter(m=>isAllocationManagerAccount(m)).map(m=><option value={m.email} key={m.email}>{managerAccountDisplayName(m,rows,rows.find(r=>r.module==='project_managers'&&r.data?.email===m.email&&!r.data?._deleted&&!r.data?._archived)?.data?.name||'')}{isMagdiGeneralManagerAccount(m)?' — حساب المدير العام':''}</option>)}</select></label>
 <div className="form-grid">
 <label>اسم المدير<input required readOnly={!!managerSetup.employeeId} minLength={3} value={managerSetup.name} onChange={e=>setManagerSetup(p=>({...p,name:e.target.value}))}/></label>
 <label>البريد الإلكتروني<input required type="email" dir="ltr" value={managerSetup.email} onChange={e=>setManagerSetup(p=>({...p,email:e.target.value}))} onBlur={e=>{const email=e.target.value.trim().toLowerCase();if(String(managerSetup.allocationEmail||'').trim().toLowerCase()===email)return;const member=members.find(m=>String(m.email||'').trim().toLowerCase()===email);setManagerSetup(p=>({...p,...(member?savedManagerAllocation(rows,email):p.allocationEmail?{ids:[],employeeSelections:{},transferProjects:[]}:{}),allocationEmail:email}));}}/></label>
 <label>اسم المستخدم<input readOnly={!!resolveExistingManagerAccount(members,preferredManagerForName(managerSetup.name)?.id||'',managerSetup.name,managerSetup.email,managerSetup.rosterCompany).account} required={!resolveExistingManagerAccount(members,preferredManagerForName(managerSetup.name)?.id||'',managerSetup.name,managerSetup.email,managerSetup.rosterCompany).account} value={resolveExistingManagerAccount(members,preferredManagerForName(managerSetup.name)?.id||'',managerSetup.name,managerSetup.email,managerSetup.rosterCompany).account?.username||managerSetup.username} onChange={e=>setManagerSetup(p=>({...p,username:e.target.value}))}/></label>
 <label>رقم الهاتف<input type="tel" dir="ltr" value={managerSetup.phone} onChange={e=>setManagerSetup(p=>({...p,phone:e.target.value}))}/></label>
 </div></div>}
 <fieldset style={{padding:10}}><legend>ربط المدير بمشروع واحد أو عدة مشاريع</legend>
 {(()=>{
  const allProjects=rows.filter(r=>r.module==='projects'&&!r.data?._archived&&!r.data?._deleted).filter((r,i,all)=>all.findIndex(x=>x.id===r.id)===i);
  const isEligible=r=>canSelectManagerProject(r);
  const eligible=allProjects.filter(isEligible);
  const savedAllocation=savedManagerAllocation(rows,managerSetup.email);
  const allocation=includeSavedManagerAllocation(managerSetup,savedAllocation);
  const matching=allProjects.filter(r=>(!managerSetup.projectCompanyFilter||canonicalCompany(r.company)===canonicalCompany(managerSetup.projectCompanyFilter))&&(!managerSetup.projectSearch||normalizeSearch([r.data?.name,r.data?.code,r.code,r.company].join(' ')).includes(normalizeSearch(managerSetup.projectSearch))));
  const shown=prioritizeManagerProjects(matching,savedAllocation.ids,allocation.ids,Boolean(managerSetup.savedOnly));
  const shownSavedCount=shown.filter(r=>savedAllocation.ids.includes(r.id)).length;
  const managerName=(email,fallback='')=>{const member=members.find(m=>String(m.email||'').trim().toLowerCase()===email);return managerAccountDisplayName(member,rows,fallback)||(isInternalManagerAccount(email)?managerDisplayLabel(email,rows,fallback,'',members):email);};
  const linkedEmployees=rows.filter(r=>isEmployeeAllocationEligible(r,rows)&&allocation.ids.includes(String(r.data?.project_id||''))&&allocation.employeeSelections?.[r.data?.project_id]?.includes(r.id)&&allProjects.some(p=>p.id===r.data.project_id&&employeeProjectCompanyMatches(p.company,p.data?._shared_companies,r.company,r.data?.working_company)));
  const shownEligible=shown.filter(isEligible);
  return <>
   <div style={{display:'flex',gap:7,flexWrap:'wrap',alignItems:'center',justifyContent:'space-between'}}>
    <div><strong style={{fontSize:13}}>المشاريع المختارة: {allocation.ids.length} من {eligible.length} متاحة</strong><small style={{display:'block'}}>الربط المحفوظ: {savedAllocation.ids.length} مشروع · {Object.values(savedAllocation.employeeSelections).reduce((n,ids)=>n+ids.length,0)} موظف نشط</small></div>
    <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
     <button type="button" disabled={!shownEligible.length} onClick={()=>setManagerSetup(p=>({...p,ids:[...new Set([...p.ids,...shownEligible.map(r=>r.id)])]}))}>تحديد كل المشاريع المعروضة</button>
     <button type="button" disabled={!allocation.ids.length} onClick={()=>setManagerSetup(p=>{const base=includeSavedManagerAllocation(p,savedAllocation);return {...base,employeeSelections:Object.fromEntries(allProjects.filter(r=>base.ids.includes(r.id)).map(r=>[r.id,managerProjectStaff(rows,r).map(e=>e.id)]))}})}>تحديد جميع موظفي المشاريع المختارة (يشمل النقل)</button><button type="button" disabled={!allocation.ids.length} onClick={()=>setManagerSetup(p=>({...p,...savedAllocation,staffBeforeTransfer:{}}))}>استعادة التخصيص المحفوظ</button>
    </div>
   </div>
   <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}><button type="button" className={!managerSetup.savedOnly?'primary':''} onClick={()=>setManagerSetup(p=>({...p,savedOnly:false,projectSearch:'',projectCompanyFilter:''}))}>جميع المشاريع</button><button type="button" className={managerSetup.savedOnly?'primary':''} onClick={()=>setManagerSetup(p=>({...p,savedOnly:true,projectSearch:'',projectCompanyFilter:''}))}>تخصيصات هذا المدير ({savedAllocation.ids.length})</button><small>المحفوظة في النتائج: {shownSavedCount} من {savedAllocation.ids.length} · علامة ✓ الخضراء = تخصيص محفوظ، والمربع القابل للتعديل = اختيار للمدير الحالي.</small></div>
   <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><select aria-label="شركة المشروع" value={managerSetup.projectCompanyFilter||''} onChange={e=>setManagerSetup(p=>({...p,projectCompanyFilter:e.target.value}))}><option value="">جميع الشركات</option>{[...new Set(allProjects.map(r=>r.company))].map(co=><option key={co} value={co}>{companyDisplayName(co)}</option>)}</select><input type="search" aria-label="فلترة مشاريع المدير" placeholder="بحث باسم المشروع أو رمزه" value={managerSetup.projectSearch||''} onChange={e=>setManagerSetup(p=>({...p,projectSearch:e.target.value}))}/></div>
   <div style={{maxHeight:265,overflowY:'auto',display:'grid',gap:5,marginTop:8}}>
    {shown.map(r=>{
     const assigned=String(r.data?.manager_email||'').trim().toLowerCase();
     const other=assigned&&assigned!==String(managerSetup.email||'').trim().toLowerCase();
     const employees=managerProjectStaff(rows,r);
     const savedSummary=projectAssignmentSummary(r,employees,rows);
     const ownership=projectTransferCheckboxState(r,managerSetup.email,managerSetup.transferProjects||[]);
     const savedStaff=new Set(savedAllocation.employeeSelections[r.id]||[]);
     const savedProject=savedAllocation.ids.includes(r.id);
     const selectedStaff=(allocation.employeeSelections?.[r.id]||[]).filter(id=>employees.some(e=>e.id===id));const selectedProject=allocation.ids.includes(r.id);
     const staffReassigned=e=>employeeAssignmentLocked(employeeManagerAssignment(e,rows),managerSetup.email);
     const selectableStaff=employees;
     const toggleStaff=(ids,on)=>setManagerSetup(p=>{const base=!on&&p.transferProjects?.includes(r.id)?setProjectTransferMode(p,r.id,false,[],savedAllocation.employeeSelections[r.id]||[]):p;return {...base,ids:[...new Set([...base.ids,r.id])],employeeSelections:{...(base.employeeSelections||{}),[r.id]:on?[...new Set([...(base.employeeSelections?.[r.id]||[]),...ids])]: (base.employeeSelections?.[r.id]||[]).filter(id=>!ids.includes(id))}}});
     return <div key={r.id} style={{padding:'8px 9px',border:'1px solid #e8ddc8',borderRadius:7,opacity:isEligible(r)?1:0.6,display:'grid',gap:4}}>
      <label style={{display:'flex',alignItems:'center',gap:9,fontSize:13,cursor:isEligible(r)?'pointer':'not-allowed'}}>
       <input type="checkbox" aria-label={'اختيار مشروع '+(r.data?.name||r.code)+' لهذا المدير'} disabled={savedProject||!isEligible(r)||managerSetupBusy} checked={selectedProject} title={savedProject?'هذا مؤشر لربط محفوظ؛ استخدم زر تعديل تخصيص الموظفين أدناه':undefined} onChange={e=>{const checked=e.target.checked;setManagerSetup(p=>({...p,ids:checked?[...new Set([...p.ids,r.id])]:p.ids.filter(id=>id!==r.id),employeeSelections:{...(p.employeeSelections||{}),[r.id]:checked?p.employeeSelections?.[r.id]||[]:[]},transferProjects:checked?p.transferProjects||[]:(p.transferProjects||[]).filter(id=>id!==r.id)}))}}/>
       <span style={{flex:1}}><strong>{r.data?.name||r.code}</strong> <small>· {companyDisplayName(r.company)} · رمز {unifiedProjectCode(r)||r.data?.code||r.code||'—'}{(r.data?.code||r.code)&&String(r.data?.code||r.code)!==String(unifiedProjectCode(r)||'')?' · مركز '+(r.data?.code||r.code):''} · {employees.length} موظف · {other?'مدير المشروع مختلف':assigned?'مرتبط بهذا المدير':'متاح للتعيين'}</small></span>
      </label>
      {(savedSummary.projectManagerEmail||savedSummary.projectManagerName||savedSummary.staffManagers.length>0)&&<div style={{display:'flex',gap:'5px 13px',flexWrap:'wrap',paddingInlineStart:25}}>
       {savedSummary.projectManagerEmail?<SavedAllocationMark label={'مدير المشروع: '+managerName(savedSummary.projectManagerEmail,savedSummary.projectManagerName)}/>:savedSummary.projectManagerName?<small>مدير المشروع: {savedSummary.projectManagerName} (اسم مسجل دون حساب)</small>:null}
       {savedSummary.staffManagers.map(m=><SavedAllocationMark key={m.email} label={managerName(m.email,m.name)+' · '+m.count+' موظف'}/>)}
      </div>}
      {(selectedProject||ownership.saved)&&<label style={{display:'flex',gap:8,alignItems:'center',paddingInlineStart:20,color:ownership.saved?'#237854':undefined}}>
       <input type="checkbox" aria-label={ownership.saved?'إدارة المشروع محفوظة لهذا المدير':'نقل إدارة المشروع نفسه (اختياري)'} checked={ownership.checked} disabled={ownership.saved||managerSetupBusy||!isEligible(r)} style={{accentColor:ownership.saved?'#237854':undefined}} onChange={e=>{if(ownership.saved)return;const checked=e.target.checked;setManagerSetup(p=>setProjectTransferMode(p,r.id,checked,employees.map(e=>e.id),savedAllocation.employeeSelections[r.id]||[]))}}/>
       {ownership.saved?<strong>إدارة المشروع محفوظة لهذا المدير ✓</strong>:'نقل إدارة المشروع نفسه (اختياري)'}{ownership.pending&&<small> · بانتظار الحفظ</small>}
      </label>}
      {selectedProject&&ownership.pending&&<small style={{paddingInlineStart:20,color:'#875b26'}}>لتغيير موظف منفرد اضغط زر تغيير المدير المباشر؛ سيُلغى النقل الكامل لهذا المشروع.</small>}
      {!!employees.length&&<details open={selectedProject||undefined} style={{fontSize:12,paddingInlineStart:25}}><summary style={{cursor:'pointer',fontWeight:700}}>تعديل تخصيص الموظفين / عرض الأسماء ({employees.length}) · المحدد {selectedStaff.length}</summary><small style={{display:'block',padding:'5px 0'}}>للموظف المحفوظ اضغط تغيير المدير المباشر أو إلغاء التخصيص أدناه؛ لا يلزم نقل إدارة المشروع.</small><div style={{display:'flex',gap:8,flexWrap:'wrap',padding:'6px 0'}}><button type="button" disabled={!isEligible(r)||managerSetupBusy} onClick={()=>toggleStaff(selectableStaff.map(e=>e.id),true)}>تحديد جميع موظفي المشروع</button><button type="button" disabled={!selectedStaff.some(id=>!savedStaff.has(id))||managerSetupBusy} onClick={()=>toggleStaff(employees.filter(e=>!savedStaff.has(e.id)).map(e=>e.id),false)}>إلغاء التحديد الجديد</button></div><div style={{display:'grid',gap:4}}>{employees.map(e=><div key={e.id} className="permission-staff-row" style={{background:'#faf7ef',padding:'5px 8px',borderRadius:5}}><label style={{display:'flex',alignItems:'center',gap:8,padding:'5px 8px',background:'#faf7ef',borderRadius:5}}><input type="checkbox" aria-label={'اختيار الموظف '+(e.data?.name||e.id)} disabled={savedStaff.has(e.id)||!isEligible(r)||managerSetupBusy||saving} checked={selectedProject&&selectedStaff.includes(e.id)} title={savedStaff.has(e.id)?'تخصيص محفوظ؛ استخدم زر تغيير المدير المباشر أو إلغاء التخصيص':undefined} onChange={event=>toggleStaff([e.id],event.target.checked)}/><span><strong>{e.data?.name||e.data?.code||'غير مسمى'}</strong> · {e.data?.code||e.code||'—'} · {e.data?.job||'—'}<small style={{display:'block'}}>المدير الحالي: {employeeManagerAssignment(e,rows).email?<SavedAllocationMark label={managerName(employeeManagerAssignment(e,rows).email,employeeRegisterValue(e,'manager',rows))}/>:employeeRegisterValue(e,'manager',rows)||'غير محدد'}{staffReassigned(e)?' — سيتم نقله عند التحديد وتأكيد الحفظ':''}</small></span></label><PermissionManagerTransfer key={e.id+':'+e.revision} employee={e} rows={rows} managerOptions={employeeManagerOptions} preferredEmail={managerSetup.email} disabled={managerSetupBusy||saving} wholeProjectPending={Boolean(managerSetup.transferProjects?.includes(r.id))} onTransfer={canTransferFromPermissions?saveManagerSetupTransfer:undefined}/>{savedStaff.has(e.id)&&canTransferFromPermissions&&<button type="button" disabled={managerSetupBusy||saving} onClick={()=>{if(window.confirm('إلغاء تخصيص '+(e.data?.name||e.code)+' لهذا المدير مع إبقاء إدارة المشروع والراتب ومركز التكلفة دون تغيير؟'))saveManagerSetupTransfer(e,'__unassigned__')}}>إلغاء تخصيص الموظف</button>}</div>)}</div></details>}
     </div>;
    })}
    {!shown.length&&<small>لا توجد مشاريع مطابقة لبحثك</small>}
   </div>
   <div style={{display:'grid',gap:4,padding:'9px 10px',background:'#f7f2e7',borderRadius:8,fontSize:13}}>
    <strong>ملخص الربط: {allocation.ids.length} مشروع · {linkedEmployees.length} موظف نشط</strong>
    <small>التخصيصات المحفوظة تظهر محددة وثابتة، وإلغاء التحديد الجديد لا يلغيها. لتغيير مدير موظف محفوظ استخدم تغيير المدير المباشر. اختر الموظفين تحت كل مشروع. يبقى مدير المشروع ثابتًا حتى عند تحديد جميع الموظفين، إلا إذا اخترت «نقل إدارة المشروع نفسه» صراحةً. لا تتغير الرواتب أو توزيع التكلفة. يمكن تحديد موظف مخصص لمدير آخر؛ سيتم نقله حصريًا إلى المدير الحالي بعد مراجعة الأسماء وتأكيد الحفظ. أو استخدم زر «تغيير المدير المباشر» للنقل الفوري.</small>
    {linkedEmployees.length>0&&<details><summary style={{cursor:'pointer'}}>أسماء الموظفين الذين سيُربطون بهذا المدير</summary><div style={{paddingTop:5,lineHeight:1.8}}>{linkedEmployees.map(e=><span key={e.id} style={{display:'inline-block',marginInlineEnd:9}}>{e.data?.name||e.data?.code||'غير مسمى'}</span>)}</div></details>}
   </div>
  </>;
 })()}</fieldset>
 <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',justifyContent:'flex-start'}}>
 <button className="primary" type="submit" disabled={managerSetupBusy||saving}>{managerSetupBusy?'جارٍ الحفظ…':'حفظ وتعيين المدير'}</button>
 <button type="button" disabled={managerSetupBusy||saving} onClick={()=>setManagerSetup(null)}>إلغاء</button>
 </div></form></section></div>}
 {module==='pending_requests'&&<section className="panel" dir="rtl" style={{padding:20}}>
 <div className="panel-head"><div><h2>{projectsApprovalView?'اعتمادات إدارة المشاريع':'الطلبات قيد الإجراء'}</h2><span>الطلبات ضمن صلاحيات حسابك والشركات المتاحة له</span></div><span className="members-count">{pendingRequestRows.length} طلب</span></div>
 {allPendingRequestRows.some(r=>requestMatchesCompany(r,company,requestRecordIndex,companies)&&canReviewReturned(r))&&<section dir="rtl" style={{border:'1px solid #c9b37e',borderRadius:10,padding:12,marginTop:12,background:'#fbf8ef'}}><h3>الطلبات المعادة إليك للمراجعة ({allPendingRequestRows.filter(r=>requestMatchesCompany(r,company,requestRecordIndex,companies)&&canReviewReturned(r)).length})</h3>{allPendingRequestRows.filter(r=>requestMatchesCompany(r,company,requestRecordIndex,companies)&&canReviewReturned(r)).map(r=><div key={r.id} style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12,padding:8,borderBottom:'1px solid #e4dbc4'}}><div><strong>{pendingEmployeeName(r)}</strong><div>{companyDisplayName(managerEmployeeCompany(r))} · {modules[r.module]?.label} · {r.data?.document_no||r.code||'—'}</div></div>{returnedManagerActions(r)}</div>)}</section>}
 {canOpenProjectsApprovals&&<nav aria-label="نوافذ الطلبات" style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}}><button type="button" className={!projectsApprovalView?'primary':''} aria-pressed={!projectsApprovalView} onClick={()=>{setPendingApprovalView('all');setPendingStage('');setPendingType('')}}>جميع الطلبات قيد الإجراء</button><button type="button" className={projectsApprovalView?'primary':''} aria-pressed={projectsApprovalView} onClick={()=>{setPendingApprovalView('projects');setPendingStage('');setPendingType('');setPendingSearch('')}}>اعتمادات إدارة المشاريع ({projectsApprovalRows.length})</button></nav>}
 {!projectsApprovalView&&<nav className="request-inbox-stage-tabs" aria-label="تسلسل الاعتمادات" style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:16}}><button type="button" className={!pendingStage?'primary':''} aria-pressed={!pendingStage} onClick={()=>setPendingStage('')}>جميع المراحل</button>{adminStageGroups.map(stage=><button type="button" key={stage.id} className={pendingStage==='group:'+stage.id?'primary':''} aria-pressed={pendingStage==='group:'+stage.id} onClick={()=>setPendingStage('group:'+stage.id)}>{stage.title} ({stage.records.length})</button>)}</nav>}
 <div className="form-grid" style={{margin:'16px 0'}}>
 <label>نوع الطلب<select value={pendingType} onChange={e=>setPendingType(e.target.value)}><option value="">جميع أنواع الطلبات</option>{accessiblePendingTypes.map(k=><option key={k} value={k}>{modules[k].label}</option>)}</select></label>
 {!projectsApprovalView&&<label>مرحلة الاعتماد<select value={pendingStage} onChange={e=>setPendingStage(e.target.value)}><option value="">جميع المراحل الجارية</option>{adminStageGroups.map(stage=><option key={'group:'+stage.id} value={'group:'+stage.id}>{stage.title}</option>)}{pendingStages.map(status=><option key={status} value={status}>{states[status]||cycleStatus[status]||status}</option>)}</select></label>}
 <label>بحث عن الموظف أو الطلب<RegisterSearchInput  type="search" value={pendingSearch} onCommit={setPendingSearch} placeholder="اسم الموظف أو رقمه أو بيانات الطلب"/></label>
 </div>
 <div style={{display:'flex',gap:8,justifyContent:'space-between',alignItems:'center',marginBottom:12,flexWrap:'wrap'}}><small>{projectsApprovalView?'الطلبات الجاهزة لاعتماد إدارة المشاريع فقط؛ المسودات العادية تُرسل أولًا عبر مسار الاعتماد. تُراجع المسيرات من نافذة المسير.':'تعرض هذه النافذة المسودات والطلبات قيد المراجعة والمعادة للتصحيح. لا تشمل المعتمدة أو المصروفة أو المرفوضة.'}</small><button type="button" onClick={()=>{setPendingType('');setPendingStage('');setPendingSearch('')}}>مسح الفلاتر</button></div>
 <div style={{overflowX:'auto'}}><table style={{width:'100%'}}><thead><tr><th>الشركة</th><th>نوع الطلب</th><th>الموظف</th><th>المرحلة الحالية</th><th>المدير المباشر المختص</th><th>آخر تحديث</th><th>الإجراء</th></tr></thead><tbody>
 {pendingRequestRows.map(r=><tr key={r.id}><td>{companyDisplayName(managerEmployeeCompany(r))}{isEmployeeRequestModule(r.module)&&managerEmployeeCompany(r)!==canonicalCompany(r.company)&&<small style={{display:'block'}}>شركة القيد: {companyDisplayName(r.company)}</small>}</td><td>{modules[r.module]?.singular||r.module}</td><td>{pendingEmployeeName(r)}</td><td><span className={'badge '+r.status}>{states[r.status]||cycleStatus[r.status]||r.status}</span></td><td>{r.module==='payroll_batches'?'حسب المشاريع المرتبطة بالمسير':(r.data?.direct_manager?.email?managerDisplayLabel(r.data.direct_manager.email,rows,r.data.direct_manager.name,r.company,members):r.data?.direct_manager?.name)||managerDirectoryForRequest(r,r.company)?.direct_name||'غير محدد'}</td><td>{r.updated_at?new Date(r.updated_at).toLocaleDateString('ar-SA'):'—'}</td><td><button type="button" onClick={()=>{if(r.module==='payroll_batches'){setPayrollMonth(r.data?.month||payrollMonth);setPayrollCompany(r.company);setPayrollManageBatchId(r.id);setModule('payroll');}else{setModule(r.module);setEdit({...r,data:{...r.data}})}}} >فتح الطلب ومراجعته</button>{requestFilesAccess(r).read&&<button type="button" onClick={()=>setLeaveAttachmentRow(r)}><FileText size={13}/>{requestFilesAccess(r).upload?'إرفاق / عرض المرفقات':'عرض المرفقات'}</button>}{r.module==='appointments'&&requestCanApprove(r)&&<button type="button" className="primary" disabled={saving} onClick={()=>{if(window.confirm('تأكيد الاعتماد النهائي للتعيين والمباشرة؟'))transition(r)}}>اعتماد التعيين والمباشرة</button>}{leaveRequestActions(r)}{terminationAction(r)}{warningActions(r)}{projectsApprovalView&&r.module!=='payroll_batches'&&r.module!=='leave_dues'&&requestCanApprove(r)&&!(r.module==='leave'&&['admin','hr'].includes(user?.role))&&<div style={{display:'flex',gap:5,flexWrap:'wrap',marginTop:5}}><button type="button" className="primary" disabled={saving} onClick={()=>{if(window.confirm('تأكيد اعتماد إدارة المشاريع لهذا الطلب وإرساله للمرحلة التالية؟'))transition(r)}}>اعتماد إدارة المشاريع</button>{r.status==='projects_director'&&r.module!=='scheduled_deductions'&&<button type="button" disabled={saving} onClick={async()=>{const note=await askComment('سبب الإعادة للتصحيح');if(note?.trim())transition(r,'return',note)}}>إعادة للتصحيح</button>}{r.module!=='leave'&&<button type="button" className="danger-action" disabled={saving} onClick={async()=>{const note=await askComment('سبب الرفض');if(note?.trim())transition(r,'reject',note)}}>رفض</button>}</div>}</td></tr>)}
 {pendingRequestRows.length===0&&<tr><td colSpan={7} style={{padding:24,textAlign:'center'}}>{projectsApprovalView?'لا توجد طلبات تنتظر اعتماد إدارة المشاريع ضمن الفلاتر الحالية.':'لا توجد طلبات قيد الإجراء تطابق الفلاتر.'}</td></tr>}
 </tbody></table></div>
 </section>}
{module==='iqama_register'&&allowed.includes('employees')&&(()=>{
 const entries=scoped.filter(r=>r.module==='employees'&&!r.data?._archived&&!r.data?._deleted);
 const filters=[['','جميع الإقامات'],['expired','منتهية'],['due_soon','عاجلة خلال 30 يومًا'],['warning','أقل من 60 يومًا'],['watch','متابعة'],['valid','سارية'],['unknown','تاريخ غير محدد']];
 const matches=entries.filter(r=>(!iqamaFilter||matchesIqamaFilter(r,iqamaFilter,iqamaDay))&&(!search.trim()||normalizeSearch([r.data?.name,r.data?.code,r.code,r.data?.identity].join(' ')).includes(normalizeSearch(search.trim())))).sort((a,b)=>iqamaAlert(a.data?.iqama_expiry,iqamaDay).days-iqamaAlert(b.data?.iqama_expiry,iqamaDay).days);
 return <section className="panel records" dir="rtl" aria-label="سجل الإقامات والتأمين الصحي">
 <HealthInsurancePolicies user={user} company={company} initiallyOpen={insurancePolicyOpenRequested} onSaved={()=>{setInsuranceNoticeVersion(n=>n+1);return refresh(false,true)}}/>
 <div style={{display:'flex',gap:8,flexWrap:'wrap',padding:12}}><RegisterSearchInput key={module}  type="search" aria-label="بحث في سجل الإقامات" placeholder="بحث بالاسم أو الرقم الوظيفي أو الإقامة" value={search} onCommit={setSearch}/><select aria-label="فلتر حالة الإقامة" value={iqamaFilter} onChange={e=>setIqamaFilter(e.target.value)}>{filters.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
 <div className="table-wrap"><table><thead><tr><th>الموظف</th><th>الرقم الوظيفي</th><th>رقم الإقامة / الهوية</th><th>شركة السجل</th><th>شركة العمل</th><th>انتهاء الإقامة</th><th>الأيام المتبقية للإقامة</th><th>حالة الإقامة</th><th>رقم بوليصة التأمين</th><th>بداية التأمين الصحي</th><th>انتهاء التأمين الصحي</th><th>حالة التأمين</th><th>الإجراء</th></tr></thead><tbody>{matches.map(r=>{const a=iqamaAlert(r.data?.iqama_expiry,iqamaDay),insurance=iqamaAlert(r.data?.health_insurance_expiry,iqamaDay),policy=healthInsuranceEmployeeProjection(r);return <tr key={r.id} className="expiry-row" data-expiry={a.days<0||insurance.days<0?'expired':a.days<=30||insurance.days<=30?'due-soon':undefined}><td>{r.data?.name||'—'}</td><td>{r.data?.code||r.code}</td><td>{r.data?.identity||'—'}</td><td>{companyDisplayName(r.company)}</td><td>{companyDisplayName(r.data?.working_company||r.company)}</td><td>{r.data?.iqama_expiry||'غير مسجل'}</td><td>{Number.isFinite(a.days)?a.days:'—'}</td><td><span style={{color:a.color,fontWeight:700}}>● {a.label}</span></td><td>{policy.policyNumber||'—'}</td><td>{policy.policyStart||'—'}</td><td>{r.data.health_insurance_expiry||'غير مسجل'}</td><td style={{color:insurance.color}}>{insurance.label}</td><td><button type="button" onClick={()=>{setIqamaFilter('');setModule('employees');openEmployee(r,true)}}>فتح بيانات الموظف</button></td></tr>})}</tbody></table>{!matches.length&&<p style={{padding:16}}>لا توجد إقامات مطابقة.</p>}</div></section>;
 })()}
{assetWorkspaceActive&&renderAssetRenewal(false)}
{module==='notifications'&&notificationAccess&&<section dir="rtl" className="panel notifications-workspace" aria-label="الطلبات التي تنتظر المراجعة والاعتماد">
 <div className="table-wrap notification-register-table"><table><thead><tr><th scope="col">الطلب</th><th scope="col">نوع الطلب</th><th scope="col">الإجراء</th></tr></thead><tbody>
 {notificationRows.map(item=>{
  const r=item.record,prep=item.preparation,subject=prep?.leave||r;
  const identity=pendingEmployeeName(subject),number=r.data?.document_no||r.code||subject.code||'';
  const kind=prep||item.kind==='finance'?'مستحقات الإجازة':(modules[r.module]?.singular||modules[r.module]?.label||r.module);
  return <tr key={item.key}>
   <td><div className="notification-request-identity"><strong>{identity}</strong><small>{companyDisplayName(managerEmployeeCompany(subject))}{number?' · '+number:''}</small></div></td>
   <td>{kind}</td>
   <td><button type="button" className="primary notification-review-button" disabled={saving} onClick={()=>openNotificationRequest(item)} aria-label={'مراجعة واعتماد · '+identity+' · '+kind}>مراجعة واعتماد</button></td>
  </tr>;
 })}
 {!notificationRows.length&&<tr><td colSpan={3} className="notification-register-empty">{!lastSync?(loading?'جارٍ تحميل الطلبات…':'تعذّر تحديث الطلبات. حدّث الصفحة لإعادة المحاولة.'):'لا توجد طلبات تنتظر المراجعة أو الاعتماد.'}</td></tr>}
 </tbody></table></div>
 </section>}

{module==='payroll_batches'&&user&&permittedRead(user,'payroll_batches')&&!permittedRead(user,'payroll')&&<section className="panel records" dir="rtl"><div className="panel-head"><div><h2>المسيرات الشهرية — متابعة الحالة</h2><small>عرض إداري فقط، دون تفاصيل الرواتب أو القيم المالية</small></div><button type="button" onClick={refresh}>تحديث</button></div><table><thead><tr><th>الشركة</th><th>شهر المسير</th><th>الحالة</th><th>آخر تحديث</th></tr></thead><tbody>{rows.filter(r=>r.module==='payroll_batches'&&(!company||r.company===company)).sort((a,b)=>String(b.data?.month||'').localeCompare(String(a.data?.month||''))).map(r=><tr key={r.id}><td>{companyDisplayName(r.company)}</td><td>{r.data?.month||'—'}</td><td>{cycleStatus[r.status]||states[r.status]||r.status}</td><td>{r.updated_at?new Date(r.updated_at).toLocaleDateString('ar-SA'):'—'}</td></tr>)}</tbody></table>{!rows.some(r=>r.module==='payroll_batches'&&(!company||r.company===company))&&<p>لا توجد مسيرات ضمن نطاق الصلاحيات.</p>}</section>}
{module==='payroll_batches'&&!permittedRead(user||{},'payroll')&&user&&(user.role==='admin'||["monthly_overtime:edit","monthly_absence:edit","monthly_bonus:edit","monthly_allowance:edit","monthly_deductions:edit","monthly_submit:approve"].some(k=>permissionMap(user.permissions)[k]===true))&&<MonthlyInputsPanel syncVersion={payrollSyncVersion} onSaved={refresh} post={post} notify={notify} cyclePost={cyclePost} company={company} payrollMonth={payrollMonth} setPayrollMonth={setPayrollMonth}/>}
{!unifiedLeaveDues&&spec&&!['payroll_batches','projects'].includes(module)&&<>{module==='scheduled_deductions'&&<section className="panel" style={{padding:12,marginBottom:10}}><strong>سجل الخصومات — الاعتماد الإداري والمالي</strong><p>بعد اعتماد إدارة المشاريع، تعتمد المالية الصرف والقيد. يُحتسب القسط من الكاش أولًا ثم من التحويل البنكي عند عدم كفايته في المسير المفتوح أو عند توليد المسير، دون تكرار الخصومات السابقة.</p><label>نوع الخصم <select aria-label="فلترة نوع الخصم" value={deductionTypeFilter} onChange={e=>setDeductionTypeFilter(e.target.value)}><option value="">جميع الأنواع</option>{deductionTypes.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></section>}{module==='projects'&&<div className="toolbar"><label>فلتر العميل الرئيسي <select aria-label="فلتر العميل الرئيسي" value={projectCustomerFilter} onChange={e=>setProjectCustomerFilter(e.target.value)}><option value="">جميع العملاء</option>{customerOptions(scoped.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived).map(r=>r.data?.main_customer)).map(v=><option key={v} value={v}>{v}</option>)}</select></label><button type="button" onClick={()=>setModule('project_customers')}>اختيار العميل وربط المشاريع</button></div>}{!unifiedLeaveDues&&module!=='payroll'&&!leaveFinancePane&&<div className="toolbar">{module!=='advances'&&<div className="search"><Search size={17}/><RegisterSearchInput key={module}  type="search" dir="rtl" aria-label="البحث في السجلات" autoComplete="off" placeholder={module==='vehicles'?'ابحث باللوحة أو السيارة أو السائق…':module==='office_rents'?'ابحث بالمكتب أو المؤجر أو العقد…':module==='projects'?'ابحث باسم المشروع أو رقمه أو العميل…':'ابحث بالاسم أو رقم الموظف أو نوع الإجازة…'} value={search} onCommit={setSearch}/>{search&&<button type="button" className="search-clear" aria-label="مسح البحث" onClick={()=>setSearch('')}>×</button>}</div>}<div className="tools">{permission(user||{},module,'export')&&<button onClick={exportRows}><Download size={16}/>تصدير Excel</button>}{permission(user||{},module,'print')&&<button onClick={printModuleRegister}><FileText size={16}/>طباعة النموذج الرسمي</button>}{module==='employees'&&user?.can_create_manager_employee_profile&&<button type="button" className="primary" onClick={()=>startEdit(null)}><Plus size={17}/>إضافة موظف</button>}{(permittedWrite(user||{},module))&&!(module==='employees'&&['project_manager','projects_director'].includes(user?.role))&&<><button onClick={template}><Download size={16}/>قالب Excel شامل</button>{module==='employees'&&<label className="upload"><Upload size={16}/>استيراد Excel / CSV<input type="file" accept=".csv,.xlsx" onChange={e=>readImport(e.target.files?.[0])}/></label>}{module==='projects'&&<button type="button" onClick={()=>{if(!company)return notify('اختر الشركة أولًا لإضافة قسم الدفاع المدني');if(rows.some(r=>r.module==='projects'&&r.company===company&&!r.data?._deleted&&r.data?.name==='قسم الدفاع المدني'))return notify('قسم الدفاع المدني مسجل بالفعل لهذه الشركة');startEdit(null);setEdit(old=>old?{...old,data:{...old.data,name:'قسم الدفاع المدني',code:'CIVIL-DEFENSE'}}:old)}}><Plus size={16}/>إضافة قسم الدفاع المدني</button>}{!['projects','project_managers'].includes(module)&&<button className="primary" onClick={()=>startEdit(null)}><Plus size={17}/>إضافة {spec.singular}</button>}</>}</div></div>}
{module==='appointments'&&user?.role==='admin'&&rows.some(r=>r.module==='appointments'&&!String(r.data?.document_no||'').trim())&&<section className="panel" dir="rtl" style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:10,padding:12,marginBottom:12,borderColor:'#d7b86b'}}><div><strong>استكمال أرقام نماذج التعيين السابقة</strong><small style={{display:'block'}}>يوجد {rows.filter(r=>r.module==='appointments'&&!String(r.data?.document_no||'').trim()).length} نموذج دون رقم. سيُولَّد الرقم تلقائيًا من قاعدة البيانات مع الحفاظ على الأرقام السابقة.</small></div><button type="button" className="primary" disabled={saving} onClick={async()=>{if(!window.confirm('توليد أرقام تلقائية للنماذج القديمة غير المرقمة فقط؟ لن يتم تغيير الأرقام المسجلة مسبقًا.'))return;setSaving(true);try{const result=await post({action:'backfill_appointment_numbers'});await refresh();notify('تم توليد أرقام '+result.updated+' نموذج تعيين قديم.')}catch(e){notify(e.message||'تعذر استكمال ترقيم النماذج')}finally{setSaving(false)}}}>استكمال الترقيم التلقائي</button></section>}
{module==='employees'&&<div className="employee-register-actions" dir="rtl" style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
 <label style={{display:'flex',alignItems:'center',gap:5,fontSize:12}}>حالة الإقامة<select value={iqamaFilter} onChange={e=>setIqamaFilter(e.target.value)}><option value="">جميع الحالات</option>{[['due_soon','تنتهي اليوم أو خلال 30 يومًا'],['expired','منتهية'],['warning','قرب الانتهاء'],['watch','متابعة'],['valid','سارية'],['unknown','غير محددة']].map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label style={{display:'flex',alignItems:'center',gap:5,fontSize:12}}>مدير المشروع
  <select aria-label="فلترة باسم مدير المشروع" value={employeeFieldFilters.project_manager_filter||''} onChange={e=>setEmployeeFieldFilters(old=>({...old,project_manager_filter:e.target.value,project_filter:''}))} style={{minWidth:180,maxWidth:310,padding:'6px 8px'}}>
   <option value="">جميع مدراء المشاريع</option>
   {managerProjectDirectory.map(m=><option key={m.key} value={m.key}>{m.name} — {m.projects.map(p=>p.name).join('، ')}{!company?' · '+companyDisplayName(m.company):''}</option>)}
  </select>
 </label>
 <label style={{display:'flex',alignItems:'center',gap:5,fontSize:12}}>المشروع
  <select aria-label="فلترة باسم المشروع" value={projectFilterGroups.find(g=>g.key===employeeFieldFilters.project_filter||g.projects.some(p=>p.id===employeeFieldFilters.project_filter))?.key||''} onChange={e=>setEmployeeFieldFilters(old=>({...old,project_filter:e.target.value}))} style={{minWidth:170,maxWidth:290,padding:'6px 8px'}}>
   <option value="">جميع المشاريع</option>
   {projectFilterGroups.map(g=><option key={g.key} value={g.key}>{g.name}</option>)}
  </select>
 </label>
 {user?.role==='admin'&&permittedWrite(user||{},'employees')&&<button type="button" onClick={()=>setJobManagementOpen(true)}>إدارة ودمج المسميات الوظيفية</button>}
 {user?.role==='admin'&&permittedWrite(user||{},'employees')&&<button type="button" onClick={()=>setClassificationOpen(true)}>مركز التصنيفات الوظيفية</button>}
 {jobManagementOpen&&user?.role==='admin'&&<JobTitleManagement rows={rows} company={company} onClose={()=>setJobManagementOpen(false)} onSave={async payload=>{const result=await post(payload);setEmployeeFieldFilters(old=>({...old,job:''}));await refresh();notify('تم تحديث المسمى الوظيفي لعدد '+result.changed+' موظف')}}/>}
 <label style={{display:'flex',alignItems:'center',gap:5,fontSize:12}}>المسمى الوظيفي<select aria-label="فلتر المسمى الوظيفي" value={employeeFieldFilters.job||''} onChange={e=>setEmployeeFieldFilters(old=>({...old,job:e.target.value}))}><option value="">جميع المسميات</option>{jobTitleChoices(rows).map(v=><option key={v} value={v}>{v}</option>)}</select></label>
 <label style={{display:'flex',alignItems:'center',gap:5,fontSize:12}}>حالة الموظف<select aria-label="فلتر حالة الموظف" value={employeeFieldFilters.employment_status||''} onChange={e=>setEmployeeFieldFilters(old=>({...old,employment_status:e.target.value}))} style={{minWidth:145,maxWidth:220,padding:'6px 8px'}}><option value="">جميع الحالات</option>{employeeStatusChoices.map(v=><option key={v} value={v}>{v}</option>)}</select></label>
 <label style={{display:'flex',alignItems:'center',gap:5,fontSize:12}}>حالة الكفالة<select aria-label="فلتر حالة الكفالة" value={employeeFieldFilters.sponsorship||''} onChange={e=>setEmployeeFieldFilters(old=>({...old,sponsorship:e.target.value}))} style={{minWidth:145,maxWidth:220,padding:'6px 8px'}}><option value="">جميع الحالات</option><option value="على الكفالة">على الكفالة</option><option value="خارج الكفالة">خارج الكفالة</option><option value="غير محددة">غير محددة</option></select></label>
 <button type="button" onClick={()=>setEmployeeFilterOpen(true)}><Search size={16}/> فلاتر تفصيلية لكل حقل {activeEmployeeFilters.length?'('+activeEmployeeFilters.length+')':''}</button>
 {activeEmployeeFilters.length>0&&<button type="button" onClick={()=>setEmployeeFieldFilters({})}>مسح جميع الفلاتر</button>}
 {employeeFieldFilters.project_manager_filter&&permission(user||{},'employees','print')&&<button type="button" className="organization-print-action" onClick={printManagerOrganization}><FileText size={16}/>طباعة الهيكل التنظيمي للمدير</button>}
 <button type="button" onClick={()=>setShowArchivedEmployees(v=>!v)}>{showArchivedEmployees?'عرض الموظفين الحاليين':'عرض أرشيف الموظفين'}</button>
 <small>{list.length} موظف مطابق · {showArchivedEmployees?'الأرشيف للرجوع والاستعادة دون حذف البيانات المالية':'اضغط عرض للاطلاع أو تعديل لتغيير بيانات الموظف أو حذف لنقله للأرشيف'}</small>
 </div>}
{module==='payroll'&&<section className="panel payroll-workspace-v172" dir="rtl">
 <div className="payroll-workspace-head"><div><h2>{financeOnlyWorkspace?'مركز المراجعة المالية والصرف':'مركز مراجعة واعتماد مسيرات الرواتب'}</h2><small>{scopedManagerPayroll?'الموظفون المخصصون لك فقط':'جميع الشركات ضمن صلاحياتك'}</small></div><strong className="payroll-period">شهر المسير: {new Date(payrollMonth+'-01T00:00:00').toLocaleDateString('ar-SA',{month:'long',year:'numeric'})}</strong></div>
 <div className="payroll-filterbar">
  <label>شهر المسير <input type="month" value={payrollMonth} max={ksaMonth} onChange={e=>setPayrollMonth(e.target.value)} style={{marginInlineStart:8}}/></label>
  <label>{financeSponsorDisplay?'الشركة الكفيلة':'الشركة'} <select value={payrollCompany} onChange={e=>setPayrollCompany(e.target.value)} style={{marginInlineStart:8}}><option value="__all__">جميع الشركات</option>{payrollCompanies.map(co=><option key={co} value={co}>{co}</option>)}</select></label>
  {!financeOnlyWorkspace&&<label>حالة المسير <select value={payrollStage} onChange={e=>setPayrollStage(e.target.value)} style={{marginInlineStart:8}}><option value="__all__">جميع الحالات</option>{Object.entries(cycleStatus).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}
  {canGeneratePayroll&&financeSponsorDisplay&&payrollMonth===ksaMonth&&<label>شركة العمل للتوليد <select aria-label="شركة العمل لتوليد المسير" value={payrollGenerationCompany} onChange={e=>setPayrollGenerationCompany(e.target.value)}><option value="__all__">جميع الشركات المصرح بها</option>{generationCompanies.map(co=><option key={co} value={co} disabled={rows.some(b=>b.module==='payroll_batches'&&b.data?.month===payrollMonth&&b.company===co)}>{co}</option>)}</select></label>}
  {canGeneratePayroll&&payrollMonth===ksaMonth&&<button className="primary" disabled={saving||!generationAvailable} onClick={cycleGenerate} title={!generationAvailable?'المسير مولد مسبقًا أو الشركة خارج النطاق':undefined}><Plus size={16}/>توليد مسير الشهر مرة واحدة</button>}
  {canAddMissingPayroll&&<button type="button" className="payroll-all-open" onClick={openMissingPayroll} disabled={missingPayrollBusy}><Plus size={16}/>موظفون لم يُضافوا للمسير</button>}
  {canReviewUnassignedPayroll&&<button type="button" className="payroll-all-open" onClick={()=>{setUnassignedPayrollSearch('');setUnassignedPayrollOpen(true)}}><Users size={16}/>مراجعة الموظفين غير المخصصين ({unassignedPayrollRows.length})</button>}
  {!financeOnlyWorkspace&&<button type="button" className="payroll-all-open" onClick={()=>{setPayrollCompany('__all__');setPayrollStage('__all__');setPayrollAllOpen(true)}} disabled={!cycleBatches.length}>مراجعة كل الشركات</button>}
  {financeOnlyWorkspace&&canExportProjectCosts(user)&&<button type="button" className="primary" onClick={exportFinanceProjectCosts} title="مراكز التكلفة بحسب شركة تحميل المشروع، وليس تصنيف الكفالة" disabled={saving}><Download size={16}/>تصدير مراكز التكلفة Excel</button>}
  {!financeOnlyWorkspace&&<button onClick={cycleExport} disabled={!cyclePayroll.length}><Download size={16}/>Excel</button>}
  {!financeOnlyWorkspace&&canPrintPayroll()&&<button onClick={cyclePrint} disabled={!cyclePayroll.some(printablePayrollRow)}><FileText size={16}/>طباعة / PDF</button>}
 </div>
 {!financeOnlyWorkspace&&<><div className="payroll-kpi-caption">إجماليات الشهر ضمن الصلاحيات <small>مبالغ الصرف المفتوحة لأقرب ريال · القيم الدقيقة محفوظة للتدقيق</small></div>
 <div className="payroll-kpi-grid">
  <div className="payroll-kpi"><small>الموظفون في المسيرات</small><strong>{cycleTotals.count}</strong><span>تمت مراجعتهم: {cycleTotals.reviewed}</span></div>
  <div className="payroll-kpi"><small>إجمالي الرواتب قبل الخصم</small><strong>{payrollWholeMoney(cycleTotals.gross)}</strong><span>الخصومات المجدولة: {payrollWholeMoney(registerTotals.scheduled)}</span></div>
  <div className="payroll-kpi payroll-kpi-net"><small>الصافي بعد الخصومات</small><strong>{payrollWholeMoney(cycleTotals.net)}</strong><span>كاش: {payrollWholeMoney(cycleTotals.cash)} · بنك: {payrollWholeMoney(cycleTotals.bank)}</span></div>
  <div className="payroll-kpi"><small>تم صرفه</small><strong>{payrollWholeMoney(registerTotals.paidAmount)}</strong><span>{registerTotals.paidCount} موظف</span></div>
  <div className="payroll-kpi payroll-kpi-remaining"><small>المتبقي للصرف</small><strong>{payrollWholeMoney(registerTotals.remaining)}</strong><span>لا يُسجل الصرف إلا بعد التوثيق</span></div>
 </div></>}
 {!financeOnlyWorkspace&&heldPayrollEmployees.length>0&&<details className="payroll-modal-disclosure" style={{margin:'10px 0',padding:10,border:'1px solid #d9c6a0',borderRadius:10}}><summary><strong>رواتب محجوبة مؤقتًا ({heldPayrollEmployees.length})</strong></summary><small>تعود الرواتب للمراجعة بعد تسجيل المباشرة أو رفع إيقاف الراتب؛ لا تُحذف المستحقات.</small><div className="table-wrap"><table><thead><tr><th>الموظف / الرقم الوظيفي</th><th>الشركة</th><th>تاريخ الإيقاف / انتهاء الإجازة</th><th>سبب الحجب</th></tr></thead><tbody>{heldPayrollEmployees.map(e=><tr key={e.id}><td>{e.data.name||e.data.employee_name} · {e.data.code||e.code||'—'}</td><td>{companyDisplayName(e.data.working_company||e.company)}</td><td>{e.payroll_return_hold.kind==='salary_stop'?String(e.payroll_return_hold.held_at||'').slice(0,10)||'—':e.payroll_return_hold.end}</td><td>{e.payroll_return_hold.kind==='salary_stop'?'إيقاف الراتب — بانتظار رفع الإيقاف':'بانتظار تسجيل المباشرة'}</td></tr>)}</tbody></table></div></details>}
 {permission(user,'salary_data','view')&&(user?.role==='admin'||financeWorkspaceAllowed())&&(()=>{
 const corrections=cyclePayroll.filter(row=>!row.data.excluded&&!row.data._deleted&&!row.data._archived&&(!financeSponsorDisplay||financeSelectedCompany(row))).flatMap(row=>{
  const list=employeeById.get(row.data.employee_id)?.data?._salary_register_adjustments;
  const adjustment=Array.isArray(list)?list.find(a=>a.row_id===row.id&&a.month===payrollMonth):null;
  return adjustment?[{row,adjustment}]:[];
 });
 if(!corrections.length)return null;
 return <details open className="payroll-modal-disclosure" style={{margin:'12px 0',padding:12,border:'1px solid #d9c6a0',borderRadius:10}}><summary><strong>تصحيحات المسير بعد توثيق الصرف ({corrections.length})</strong></summary><small>اعتماد المدير العام للبيانات المصححة؛ الفروق قيد مراجعة المالية ولا تدخل في إجماليات الصرف أو سنداته السابقة.</small><div className="table-wrap"><table><thead><tr><th>الموظف</th><th>الشركة</th><th>الصافي المسجل</th><th>الأجر المصحح</th><th>الصافي المصحح</th><th>تحويل مصحح</th><th>كاش مصحح</th><th>فرق الاستحقاق</th><th>التوثيق</th></tr></thead><tbody>{corrections.map(({row,adjustment:a})=><tr key={row.id}><td><strong>{registerIdentity(row).name}</strong><small className="payroll-employee-number">{registerIdentity(row).number}</small></td><td>{companyDisplayName(row.company)}</td><td>{money(a.recorded.net)}</td><td>{money(a.revised.salary)}</td><td><strong>{money(a.revised.net)}</strong></td><td>{money(a.revised.bank)}</td><td>{money(a.revised.cash)}</td><td>{money(a.entitlement_difference)}</td><td><strong>{a.source_revision!==row.revision?'تغير سجل الصرف؛ يلزم التحقق':'بانتظار مراجعة المالية'}</strong><small style={{display:'block'}}>{a.reason} · {String(a.at).slice(0,10)} · {a.by}</small></td></tr>)}</tbody></table></div></details>;
 })()}
 {!financeOnlyWorkspace&&<nav className="payroll-workspace-tabs" aria-label="أقسام الرواتب">{payrollTabs.map(tab=><button type="button" key={tab.id} aria-pressed={activePayrollPane===tab.id} onClick={()=>setPayrollWorkspacePane(tab.id)}><span>{tab.id==='finance'&&financeWorkspaceAccess(user,permission)?'سلة المراجعة المالية والصرف':tab.label}</span>{tab.count!==undefined&&<span className="payroll-tab-count">{tab.count}</span>}</button>)}</nav>}
 {activePayrollPane==='finance-approved'&&generalProjectsPayrollApproval&&<section className="payroll-pane-body"><UnpaidPayrollRegister companyLogoFor={co=>companyLogoPath(co,rows)} key="finance-approved" approvedOnly rows={projectFinanceApprovedPayroll} identity={registerIdentity} managerFor={basketManagerName}/></section>}
 {activePayrollPane==='unpaid'&&generalProjectsPayrollApproval&&<section className="payroll-pane-body"><UnpaidPayrollRegister companyLogoFor={co=>companyLogoPath(co,rows)} rows={projectUnpaidPayroll} identity={registerIdentity} managerFor={basketManagerName}/></section>}
 {activePayrollPane==='reports'&&<section className="payroll-pane-body"><div className="payroll-pane-heading"><h3>تقارير الرواتب ومراكز التكلفة</h3></div>
 <div className="payroll-approval-flow payroll-mini-flow" aria-label="تسلسل اعتماد مسير الرواتب">{payrollStageLabels.map((stage,i)=><div key={stage} className="payroll-flow-step"><span>{stage}</span></div>)}</div>
 <details className="payroll-cost-centers" style={{marginBottom:12,padding:10,border:'1px solid #d9c6a0',borderRadius:10}}><summary>إجمالي تكاليف الرواتب حسب مركز التكلفة المستقل ({cycleUnifiedProjectCosts.length})</summary><small>كل مركز تكلفة يبقى مستقلًا حسب عقده، ولو تشابه اسم المشروع. لا تتغير قيود التحميل أو المسيرات.</small><div className="table-wrap"><table><thead><tr><th>مركز التكلفة</th><th>اسم المشروع</th><th>نوع الأعمال</th><th>رقم العقد</th><th>عدد الموظفين</th><th>التحويل البنكي</th><th>الكاش</th><th>إجمالي الأجور</th><th>صافي الرواتب</th></tr></thead><tbody>{cycleUnifiedProjectCosts.map(item=><tr key={item.key}><td>{item.code||'—'}</td><td>{item.name}</td><td>{item.scope}</td><td>{item.contract_no||'—'}</td><td>{item.count}</td><td>{money(item.bank)}</td><td>{money(item.remaining)}</td><td>{money(item.gross)}</td><td>{money(item.net)}</td></tr>)}</tbody></table></div></details>
 <details className="payroll-cost-centers" style={{marginBottom:16,padding:12,border:'1px solid #d9c6a0',borderRadius:10}}><summary style={{cursor:'pointer',fontWeight:700}}>توزيع الرواتب على شركات ومراكز تكلفة المشاريع ({cycleCostBreakdown.length})</summary><small>كامل تكلفة الراتب للمشروع لدى شركة العمل مرة واحدة. يظهر إجمالي الأجر قبل الخصومات وصافي المستحق بعد الخصومات؛ وتبقى المسيرات المصروفة على جهة التحميل التاريخية. مصادر الصرف منفصلة ولا تمثل قيداً مالياً أو تحويلًا فعليًا.</small><div className="table-wrap" style={{marginTop:10}}><table><thead><tr><th>الشركة المحمّل عليها الراتب</th><th>مركز تكلفة المشروع</th><th>عدد الموظفين</th><th>حصة التحويل البنكي</th><th>حصة المتبقي</th><th>إجمالي الأجور قبل الخصم</th><th>إجمالي صافي الرواتب (ر.س)</th></tr></thead><tbody>{cycleCostBreakdown.map(item=><tr key={item.key}><td>{companyDisplayName(item.company)}</td><td>{cycleCostProjectName(item.project_id)}</td><td>{item.count}</td><td>{payrollWholeMoney(item.bank)}</td><td>{payrollWholeMoney(item.remaining)}</td><td>{payrollWholeMoney(item.gross)}</td><td>{payrollWholeMoney(item.net)}</td></tr>)}</tbody></table></div></details>
 <details style={{marginBottom:12,padding:12,border:'1px solid #d9c6a0',borderRadius:10}}><summary>كشف مصادر صرف الرواتب حسب الشركة (المبالغ المراجعة)</summary><div className="table-wrap"><table><thead><tr><th>مصدر الصرف</th><th>تحويل بنكي</th><th>المتبقي</th><th>إجمالي المصدر</th></tr></thead><tbody>{cyclePaymentSources.map(item=><tr key={item.company}><td>{companyDisplayName(item.company)}</td><td>{payrollWholeMoney(item.bank)}</td><td>{payrollWholeMoney(item.remaining)}</td><td>{payrollWholeMoney(item.bank+item.remaining)}</td></tr>)}</tbody></table></div></details>
 <small>تُجمع الإجماليات بالهللات قبل التقريب، ويُعتمد الصرف بالقيم الدقيقة.</small></section>}
 {activePayrollPane==='inputs'&&<section className="payroll-pane-body"><div className="payroll-pane-heading"><h3>الاستحقاقات والمراجعة</h3></div>
 {manualStatusReviewPayroll.length>0&&<section style={{margin:'12px 0',padding:12,border:'1px solid #d9c6a0',borderRadius:10}}><h3>مستحقات محفوظة تحتاج مراجعة حالة الموظف ({manualStatusReviewPayroll.length})</h3><small>تم تغيير حالة الموظف إداريًا. المبالغ المحفوظة لم تتغير ولم تُصرف تلقائيًا؛ يُراجع تاريخ آخر يوم عمل أو القرار المعتمد قبل اعتماد المستحقات.</small><div className="table-wrap"><table><thead><tr><th>الموظف</th><th>الرقم الوظيفي</th><th>الشركة</th><th>صافي الراتب المحفوظ</th><th>الحالة</th></tr></thead><tbody>{manualStatusReviewPayroll.map(row=><tr key={row.id}><td>{registerIdentity(row).name}</td><td>{registerIdentity(row).number}</td><td>{row.company}</td><td>{payrollWholeMoney(registerAmounts(row).net)}</td><td>بانتظار مراجعة المستحقات</td></tr>)}</tbody></table></div></section>}
 {user&&(user.role==='admin'||["monthly_overtime:edit","monthly_absence:edit","monthly_bonus:edit","monthly_allowance:edit","monthly_deductions:edit","monthly_submit:approve"].some(k=>permissionMap(user.permissions)[k]===true))&&<MonthlyInputsDisclosure initialOpen syncVersion={payrollSyncVersion} onSaved={refresh} post={post} notify={notify} cyclePost={cyclePost} company={payrollCompany==='__all__'?'':payrollCompany} payrollMonth={payrollMonth} setPayrollMonth={setPayrollMonth}/>}
 </section>}
 {activePayrollPane==='basket'&&showPayrollBasket&&<section className="payroll-pane-body"><div className="payroll-pane-heading"><div><h3>السلة الموحدة للرواتب المعتمدة ({basketVisible.length})</h3><small>إرسال الرواتب الجاهزة مباشرة إلى سلة المدير المالي دون تسجيل صرف فعلي.</small></div></div>{renderUnifiedBasket(basketVisible,'global|'+payrollMonth+'|'+payrollCompany+'|'+payrollStage)}</section>}
 {activePayrollPane==='finance'&&showPayrollFinance&&<section className="payroll-pane-body"><div className="payroll-pane-heading"><h3>الرواتب المحالة للمالية ({financeUnifiedRows.length})</h3></div>{resignationSettlementAllowed()&&<ResignationSettlements records={rows} company={payrollCompany==='__all__'?'':payrollCompany} saving={saving} onAction={resignationSettlementAction}/>}{financeDeductionAllowed()?<FinanceDisbursementWorkspace deductionOnly={!financeWorkspaceAllowed()} companyLogoFor={co=>companyLogoPath(co,rows)} onFinancialDetails={financialDetailsAllowed()?openFinancialDetails:undefined} renderExistingActions={row=><>{salaryPrintAction(row)}{individualFinanceAction(row)}</>} rows={financeUnifiedRows} noticeRows={financeNoticeRows} paidRows={financePaidVisible} historyRows={financeHistoryRows} projects={financeWorkspaceAllowed()?rows.filter(r=>r.module==='projects'):[]} month={payrollMonth} companyFor={financeDisplayCompany} company={payrollCompany==='__all__'?'':payrollCompany} identity={registerIdentity} managerFor={basketManagerName} onReceipt={cycleReceipt} onVoucher={printFinancePaymentVoucher} onRegenerateNotice={regenerateFinanceFinalNotice} onDownloadNotice={downloadFinanceNotice} employeeFor={financePaymentEmployee} approved={cycleIndividualFinanceApproved} eligible={canRecordSalaryPayment} saving={saving} progress={financeBulkProgress} canPrint={canPrintPayroll()} onApprove={approveSalaryPayment} onApproveGroup={approveFinanceCompanyGroup} onConfirmNotice={confirmFinanceNotice} onEdit={adjustFinanceSplit} onSchedule={financeScheduleAction} key={payrollMonth+'|'+String(user?.email||'')} notice={financeFinalNotice?.month===payrollMonth?financeFinalNotice:null} onDismissNotice={()=>setFinanceFinalNotice(null)} onPrint={printFinanceDisbursement} onRecord={row=>recordSalaryPayment(row,{stayInFinance:true})} onRecordChannel={recordFinanceChannelPayments} onReturn={row=>cycleIndividualFinance(row,true)}/>:financeBasketVisible.length?<div className="table-wrap"><table><thead><tr><th>الموظف</th><th>الشركة</th><th>صافي الراتب</th><th>كاش</th><th>تحويل</th><th>تاريخ الاعتماد</th><th>الإجراء</th></tr></thead><tbody>{financeBasketVisible.map(row=><tr key={row.id}><td>{row.data.employee_name}</td><td>{row.company}</td><td>{payrollWholeMoney(row.data.net)}</td><td>{payrollWholeMoney(row.data.cash_amount)}</td><td>{payrollWholeMoney(row.data.bank_amount)}</td><td>{String(row.data.individual_finance_sent_at||row.data.individual_finance_approved_at||'').slice(0,10)}</td><td>{salaryPrintAction(row)}{individualFinanceAction(row)}</td></tr>)}</tbody></table></div>:<p>لا توجد رواتب محالة فرديًا ضمن نطاق الشهر والشركة المختارين.</p>}</section>}
 {activePayrollPane==='managers'&&<div className="payroll-pane-body">  {showPayrollManagers&&<section className="payroll-pane-body payroll-manager-list"><div className="payroll-pane-heading"><div><h3>متابعة مسيرات جميع المدراء ({managerOverview.length})</h3><small>تظهر رواتب كل مدير مباشرة حسب تخصيص الموظفين، ثم تُراجع الطلبات المرسلة وتُعتمد في السلة.</small></div><label className="payroll-search"><Search size={15}/><RegisterSearchInput type="search" value={payrollManagerSearch} onCommit={setPayrollManagerSearch} placeholder="بحث باسم المدير" aria-label="بحث باسم المدير"/></label></div>{!filteredPayrollManagerOverview.length&&<p role="status">لا توجد نتائج مطابقة للبحث.</p>}{filteredPayrollManagerOverview.map(group=>{const name=group.name||(group.sender?managerDisplayLabel(group.sender,rows,'',payrollCompany,members):'غير مخصص لمدير');const magdi=group.sender===magdiGeneralManagerEmail,groupItems=[...group.pending,...(magdi?group.waiting:[])];return <details key={group.key} className="payroll-manager-card"><summary style={{cursor:'pointer'}}><strong>{name}</strong><span style={{display:'inline-flex',gap:8,flexWrap:'wrap',marginInlineStart:10,fontSize:12}}><span className="payroll-status-chip">يحتاج مراجعة: {group.pending.length+(magdi?group.waiting.length:0)}</span><span style={{color:'#236240'}}>في السلة: {group.basket.length}</span>{group.held.length>0&&<span style={{color:'#9b5e1a'}}>محجوبة عن الإرسال: {group.held.length}</span>}{!magdi&&<span>بانتظار الإرسال: {group.waiting.length}</span>}</span></summary>{group.basket.length>0&&<p style={{color:'#376a4e'}}>الرواتب الجاهزة والمعتمدة ({group.basket.length}) داخل تبويب سلة الاعتماد. استخدم فلتر المدير لإرسالها منفردة أو جماعيًا.</p>}{group.held.length>0&&<details style={{margin:'8px 0',padding:8,border:'1px solid #e0cb9f',borderRadius:8}}><summary style={{color:'#85591e'}}>رواتب محجوبة عن الإرسال ({group.held.length})</summary><p>تبقى هذه الرواتب خارج الإرسال ما دامت حالة الموظف غير مؤهلة. تُحفظ الاعتمادات السابقة ولا تُلغى المستحقات.</p><div className="table-wrap"><table><thead><tr><th>الموظف</th><th>الشركة</th><th>الحالة</th></tr></thead><tbody>{group.held.map(row=><tr key={row.id}><td>{registerIdentity(row).name}</td><td>{companyDisplayName(row.company)}</td><td>{projectQueuePartition.stagedIds.has(row.id)?'معتمد إداريًا · محجوب':'محجوب عن الاعتماد والإرسال'}</td></tr>)}</tbody></table></div></details>}{groupItems.length>0&&<ManagerGroupReviewPanel key={group.key} items={groupItems} identity={registerIdentity} saving={saving} canApprove={Boolean(generalProjectsPayrollApproval&&group.sender)} selection={reviewKeys('manager|'+group.key)} onSelectionChange={keys=>setReviewKeys('manager|'+group.key,keys)} isReviewed={projectReviewReady} onPreviewSelection={keys=>openPayrollReview(selectedReviewedPayroll(groupItems,keys),{managerKey:group.sender})} onReject={selection=>managerGroupDecision(group,groupItems,selection,true)} onReview={row=>generalProjectsPayrollApproval?<button className="primary" type="button" disabled={saving} onClick={()=>openPayrollReview([row],{managerKey:group.sender})}>مراجعة واعتماد للسلة</button>:null}/>} {!magdi&&group.waiting.length>0&&(group.sender?<section style={{marginTop:12}}><div className="payroll-pane-heading"><div><h4>رواتب الموظفين بانتظار إرسال المدير ({group.waiting.length})</h4><small>مرتبطة بالمدير المباشر تلقائيًا؛ لم تُرسل أو تُعتمد بعد.</small></div></div>{reviewSelectionBar(group.waiting,'waiting|'+group.key)}<div className="table-wrap payroll-register-table"><table><thead><tr><th className="payroll-check-column">{reviewCheckAll(group.waiting,'waiting|'+group.key)}</th><th>الموظف / الرقم الوظيفي</th><th>شركة العمل</th><th>صافي المستحق (ر.س)</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{group.waiting.map(row=>{const emp=registerIdentity(row),d=row.data;return <tr key={row.id}><td className="payroll-check-column">{reviewCheckRow(row,'waiting|'+group.key)}</td><td><strong>{emp.name}</strong><small className="payroll-employee-number">{emp.number||'—'}</small>{payrollCurrentSite(row)}{row.payroll_suspension_due&&<small className="payroll-pending">مستحقات حتى آخر يوم عمل</small>}</td><td>{companyLogoPath(emp.workingCompany||row.company,rows)&&<img src={companyLogoPath(emp.workingCompany||row.company,rows)} alt="شعار الشركة" loading="lazy" style={{width:32,height:28,objectFit:'contain',verticalAlign:'middle',marginInlineEnd:6}}/>}{companyDisplayName(emp.workingCompany||row.company)}</td><td className="payroll-money">{payrollWholeMoney(registerAmounts(row).net)}</td><td>{d.manager_projects_returned_at?'أعيد للمدير للمراجعة':d.monthly_inputs_pending?'بانتظار مزامنة الاستحقاقات':'بانتظار مراجعة وإرسال المدير'}{d.manager_projects_return_note&&<small style={{display:'block'}}>{d.manager_projects_return_note}</small>}</td><td><div className="payroll-register-actions">{reviewKindFor(row)&&<button type="button" className="primary" disabled={saving} onClick={()=>openPayrollReview([row],reviewKindFor(row)==='projects'?{}:null)}>{reviewKindFor(row)==='projects'?'مراجعة واعتماد للسلة':'عرض ومراجعة'}</button>}{cycleEmployeeEditMode(row)&&<button type="button" disabled={saving} onClick={()=>cycleEditEmployee(row)}>{cycleEmployeeEditLabel(row)}</button>}{managerPayrollAction(row)}{salaryPrintAction(row)}</div></td></tr>})}</tbody></table></div></section>:<small style={{display:'block'}}>رواتب تحتاج تخصيص مدير مرتبط بحساب نشط: {group.waiting.length} · تبقى في سجل الرواتب للمراجعة.</small>)}</details>})}</section>}</div>}
 {activePayrollPane==='own-manager'&&showOwnManagerPayroll&&<section className="payroll-pane-body payroll-own-manager" dir="rtl">
  <div className="payroll-pane-heading"><div><h3>مسير موظفيني — مراجعة وإرسال لإدارة المشاريع</h3><small>الموظفون المخصصون لك مباشرةً فقط حسب الشهر والشركة المختارين. المراجعة والإرسال لا يعتمدان الصرف.</small></div><label className="payroll-search"><Search size={15}/><RegisterSearchInput  type="search" aria-label="بحث في مسير موظفيني" placeholder="بحث بالموظف أو الرقم أو الشركة" value={payrollOwnManagerSearch} onCommit={setPayrollOwnManagerSearch}/></label></div>
  <div className="payroll-own-summary"><div><small>بانتظار المراجعة</small><strong>{ownManagerPayroll.review.filter(row=>!reviewReady(row)).length}</strong></div><div><small>تمت المراجعة · جاهز للإرسال</small><strong>{managerBulkCandidates(ownManagerPayroll.review).length}</strong></div><div><small>تم الإرسال أو إغلاق المراجعة</small><strong>{ownManagerPayroll.history.length}</strong></div><div><small>شركات الموظفين تحت المراجعة</small><strong>{new Set(ownManagerPayroll.review.map(row=>row.company)).size}</strong></div></div>
  {reviewSelectionBar(ownManagerReviewFiltered,'own-manager')}
  <div className="table-wrap payroll-register-table"><table><thead><tr><th className="payroll-check-column">{reviewCheckAll(ownManagerReviewFiltered,'own-manager')}</th><th>الموظف / الرقم الوظيفي</th><th>شركة العمل</th><th>مركز تكلفة المشروع</th><th>صافي المستحق (ر.س)</th><th>حالة المراجعة</th><th>الإجراء</th></tr></thead><tbody>{ownManagerReviewFiltered.map(row=>{const emp=registerIdentity(row),d=row.data;return <tr key={row.id}><td className="payroll-check-column">{reviewCheckRow(row,'own-manager')}</td><td><strong>{emp.name}</strong><small className="payroll-employee-number">{emp.number||'—'}</small>{payrollCurrentSite(row)}</td><td>{companyDisplayName(emp.workingCompany||row.company)}</td><td>{cycleCostProjectName(d.cost_project_id||d.project_id,d.cost_project_name)}</td><td className="payroll-money">{payrollWholeMoney(registerAmounts(row).net)}</td><td>{d.monthly_inputs_pending?'بانتظار مزامنة الاستحقاقات':payrollReviewActionLabel(row)}</td><td><div className="payroll-register-actions">{managerPayrollAction(row)}{cycleEmployeeEditMode(row)&&<button type="button" disabled={saving} onClick={()=>cycleEditEmployee(row)}>{cycleEmployeeEditLabel(row)}</button>}{salaryPrintAction(row)}</div></td></tr>})}{!ownManagerReviewFiltered.length&&<tr><td colSpan={7} className="payroll-empty-cell">{ownManagerPayroll.review.length?'لا توجد نتائج مطابقة للبحث.':'لا توجد رواتب مخصصة لك بانتظار المراجعة والإرسال ضمن الفلاتر الحالية.'}</td></tr>}</tbody></table></div>
  {ownManagerPayroll.history.length>0&&<details className="payroll-modal-disclosure"><summary>متابعة الرواتب المرسلة والمغلقة ({ownManagerHistoryFiltered.length})</summary><div className="table-wrap"><table><thead><tr><th>الموظف / الرقم الوظيفي</th><th>شركة العمل</th><th>الصافي (ر.س)</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{ownManagerHistoryFiltered.map(row=><tr key={row.id}><td><strong>{registerIdentity(row).name}</strong><small className="payroll-employee-number">{registerIdentity(row).number||'—'}</small></td><td>{companyLogoPath(row.company,rows)&&<img src={companyLogoPath(row.company,rows)} alt="شعار الشركة" loading="lazy" style={{width:32,height:28,objectFit:'contain',verticalAlign:'middle',marginInlineEnd:6}}/>}{companyDisplayName(row.company)}</td><td>{payrollWholeMoney(registerAmounts(row).net)}</td><td>{payrollReviewLabel(row,cycleBatchFor(row))}</td><td>{salaryPrintAction(row)}</td></tr>)}</tbody></table></div></details>}
 </section>}
 {activePayrollPane==='register'&&<section className="payroll-pane-body">
 {managerWaitingIds.size>0&&<div className="payroll-own-register-link"><span>رواتب مرتبطة بمدرائها مباشرة ({managerWaitingIds.size})</span><button type="button" className="primary" onClick={()=>{setPayrollManagerSearch('');setPayrollWorkspacePane('managers')}}>فتح سجل المدراء</button></div>}
 {showOwnManagerPayroll&&<div className="payroll-own-register-link"><span>رواتب موظفيك تحت المراجعة والإرسال في قائمة مستقلة ({ownManagerPayroll.review.length})</span><button type="button" className="primary" onClick={()=>{setPayrollOwnManagerSearch('');setPayrollWorkspacePane('own-manager')}}>فتح مسير موظفيني</button></div>}
 {returnedManagerPayroll.length>0&&<details style={{margin:'12px 0',padding:12,border:'1px solid #d9c6a0',borderRadius:10}}><summary>طلبات أعيدت إلى المدير للمراجعة ({returnedManagerPayroll.length})</summary><div className="table-wrap"><table><thead><tr><th>الموظف</th><th>الشركة</th><th>سبب الإعادة</th><th>الإجراء</th></tr></thead><tbody>{returnedManagerPayroll.map(row=><tr key={row.id}><td>{registerIdentity(row).name}</td><td>{row.company}</td><td>{row.data.manager_projects_return_note}</td><td>{managerPayrollAction(row)}</td></tr>)}</tbody></table></div></details>}
 
 <details className="payroll-companies-disclosure">
  <summary className="payroll-companies-summary"><span className="payroll-companies-label">مسيرات الشركات <span className="payroll-tab-count">{visibleCycleBatches.length}</span></span><span className="payroll-companies-toggle" aria-hidden="true"></span></summary>
 <div className="payroll-company-grid">
  {visibleCycleBatches.map(b=>{const employees=cyclePayroll.filter(r=>r.data.batch_id===b.id);const eligible=employees.filter(cycleRowIncluded);const reviewable=eligible.filter(r=>!payrollReviewClosed(r,b));const confirmed=eligible.filter(payrollReviewedForRole).length;const pendingReview=reviewable.filter(r=>reviewKindFor(r)&&!reviewReady(r)).length;const individuallySent=eligible.some(individualFinanceReserved),managerRequests=eligible.some(r=>projectsManagerRequest(r)||projectsBasketStamped(r)),hasPhaseAction=Boolean(financeWorkspaceAllowed()&&canPrintPayroll()&&approvedPayrollNotice(b,'https://maskan-hr-cloud.vercel.app')||confirmed===eligible.length&&eligible.length>0||b.status==='draft'&&['admin','administrative_assistant'].includes(user?.role)||['draft','manager_review','projects_review','admin_review'].includes(b.status)&&generalProjectsPayrollApproval||payrollStageIndex(b.status)>=1||['finance_review','finance_approved','finance'].includes(b.status)&&(['admin','finance'].includes(user?.role)||isRequestFinanceActor(user))||b.status==='paid');return <article className="payroll-company-card" key={b.id}>
   <div className="payroll-company-summary"><div>{companyLogoPath(b.company,rows)&&<img src={companyLogoPath(b.company,rows)} alt="شعار الشركة" loading="lazy" style={{width:50,height:42,objectFit:'contain',verticalAlign:'middle',marginInlineEnd:6}}/>}<strong>{b.company}{b.data.individual_payment?' · صرف فردي':''}</strong><span className="payroll-month-mini">{b.data.month}</span>{b.data.individual_payment&&<small>{eligible[0]?.data.employee_name}</small>}<span className="payroll-status-chip">{cycleStatus[b.status]||b.status}</span></div><div className="payroll-progress-label"><small>تمت المراجعة</small><strong>{confirmed} / {eligible.length}</strong></div><progress max={Math.max(1,eligible.length)} value={confirmed} aria-label="تقدم مراجعة الرواتب"/>{pendingReview>0&&<small className="payroll-pending">{pendingReview} يحتاج مراجعة</small>}{managerRequests&&<small>طلبات المدراء والسلة الموحدة</small>}{individuallySent&&<small>توجد رواتب محالة فرديًا للمالية</small>}</div>
   <div className="payroll-company-actions">
    <button type="button" disabled={saving} onClick={()=>{setPayrollManageBatchId(b.id);setPayrollAddEmployeeId('')}} className="primary">فتح إدارة المسير</button>
    {['draft','manager_review'].includes(b.status)&&(fullPayrollPreparation||generalProjectsPayrollApproval||managerPayrollHandoffAccess(user,permission))&&<button type="button" disabled={saving||!pendingReview} onClick={()=>cycleReviewMatching(b)}>معاينة ومراجعة المسير ({pendingReview})</button>}
    {hasPhaseAction&&<details className="payroll-company-more"><summary>إجراءات المرحلة</summary><div className="payroll-disclosure-actions">{financeWorkspaceAllowed()&&canPrintPayroll()&&approvedPayrollNotice(b,'https://maskan-hr-cloud.vercel.app')&&<button type="button" onClick={()=>shareApprovedPayroll(b)}>إرسال المسير عبر واتساب</button>}
    {confirmed===eligible.length&&eligible.length>0&&<span className="payroll-completed-action">✓ اكتملت مراجعة إعداد الرواتب</span>}
    {b.status==='draft'&&['admin','administrative_assistant'].includes(user?.role)&&<button disabled={saving||individuallySent||managerRequests||confirmed!==eligible.length||!eligible.length} onClick={()=>cycleTransition(b,'submit')}>إرسال لإدارة المشاريع</button>}
    {['draft','manager_review','projects_review'].includes(b.status)&&generalProjectsPayrollApproval&&<button disabled={saving||!payrollBatchReady(b)} onClick={()=>cycleTransition(b,'projects_approve')}>فتح مراجعة المسير للاعتماد</button>}
    {payrollStageIndex(b.status)>=1&&<span className="payroll-completed-action">✓ تم اعتماد إدارة المشاريع</span>}
    {b.status==='finance_review'&&<span className="payroll-status-chip" role="status">{cycleStatus[b.status]}</span>}
    {['manager_review','projects_review','admin_review'].includes(b.status)&&generalProjectsPayrollApproval&&<button disabled={saving} onClick={()=>cycleTransition(b,'return')}>إعادة للمراجعة</button>}
    {['finance_review','finance_approved'].includes(b.status)&&(['admin','finance'].includes(user?.role)||isRequestFinanceActor(user))&&<><button disabled={saving} title="اعتماد الصرف أو توثيق الدفع الفعلي" onClick={()=>cycleTransition(b,cycleBatchFinanceApproved(b)?'finance_pay':'finance_approve')}>{cycleBatchFinanceApproved(b)?'تم الصرف · توثيق المسير':'اعتماد الصرف'}</button><button disabled={saving} onClick={()=>cycleTransition(b,'return')}>إعادة للمراجعة</button></>}
    {b.status==='finance'&&(['admin','finance'].includes(user?.role)||isRequestFinanceActor(user))&&<button disabled={saving} onClick={()=>cycleTransition(b,'return')}>إعادة للتحقق من الاعتماد</button>}
    {b.status==='paid'&&<span className="payroll-completed-action">✓ تم الصرف · السندات متاحة</span>}
   </div></details>}</div>
  </article>})}
  {!visibleCycleBatches.length&&<p className="payroll-companies-empty">لا توجد مسيرات شركات مطابقة للفلاتر الحالية.</p>}
 </div>
 </details>
 {!cycleBatches.length?<div className="empty"><h3>لم يتم توليد مسير لهذا الشهر</h3><p>{payrollMonth===ksaMonth?(canGeneratePayroll?'اختر شركة العمل أو جميع الشركات واضغط توليد مسير الشهر مرة واحدة.':'بانتظار توليد مسير الشهر من المدير العام أو الإدارة المالية.'):'لا يمكن إنشاء مسير جديد لشهر سابق؛ المتاح عرض المسيرات المسجلة فقط.'}</p></div>:<div className="payroll-register"><div className="payroll-pane-heading"><div><h3>سجل الرواتب</h3><small>{filteredPayrollRegister.length} من {reviewRegisterRows.length} سجل</small></div><label className="payroll-search"><Search size={15}/><RegisterSearchInput  type="search" value={payrollRegisterSearch} onCommit={setPayrollRegisterSearch} placeholder="بحث بالموظف أو الرقم أو المدير" aria-label="بحث في سجل الرواتب"/></label><button type="button" aria-pressed={payrollRegisterDetailed} onClick={()=>setPayrollRegisterDetailed(v=>!v)}>{payrollRegisterDetailed?'عرض مختصر':'عرض كل الأعمدة'}</button></div>
 {reviewSelectionBar(filteredPayrollRegister,'register')}<div className={'table-wrap payroll-register-table '+(payrollRegisterDetailed?'payroll-register-expanded':'')}><table><thead><tr><th className="payroll-check-column">{reviewCheckAll(filteredPayrollRegister,'register')}</th>{['الموظف / الرقم الوظيفي','شركة العمل','مركز تكلفة المشروع',...(payrollRegisterDetailed?['شركة السجل/الكفالة','شركة تحميل الراتب','الأساسي','السكن','النقل','خصم إدارة المشاريع']:[]),'الصافي بعد الخصومات المجدولة','المتبقي للصرف',...(payrollRegisterDetailed?['صرف كاش','تحويل بنكي']:['توزيع الصرف']),'حالة الصرف','إعداد الراتب','الإجراء'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{[...regularCyclePayroll,...suspensionDuesPayroll].map((row,index)=>{const d=row.data,b=cycleBatchFor(row),emp=registerIdentity(row),extraActions=Boolean(managerPayrollAction(row)||salaryPrintAction(row)||individualFinanceAction(row)||canPrintPayroll()&&b?.status==='paid'&&!d.excluded||cycleFullPrepEdit&&['draft','manager_review','projects_review'].includes(b?.status)&&!managerPayrollHandoffLocked(row,user,permission)&&b.status==='draft');return <Fragment key={row.id}>{index===regularCyclePayroll.length&&suspensionDuesPayroll.length>0&&<tr><th colSpan={payrollRegisterDetailed?17:10} style={{background:'#f8eed3',textAlign:'right'}}>مستحقات الموظفين الموقوفين حتى آخر يوم عمل ({suspensionDuesPayroll.length})</th></tr>}<tr key={row.id}>
 <td className="payroll-check-column">{reviewCheckRow(row,'register')}</td><td><strong>{emp.name}</strong><small className="payroll-employee-number">{emp.number||'—'}</small>{payrollCurrentSite(row)}{row.payroll_suspension_due&&<small className="payroll-pending">غير نشط · مستحقات حتى آخر يوم عمل</small>}{row.data.resignation_last_day&&<small className="payroll-pending">مستحقات استقالة حتى {row.data.resignation_last_day}</small>}{(row.current_employee_manager_name||row.current_project_manager_name)&&<small className="payroll-manager-caption">المدير: {row.current_employee_manager_name||row.current_project_manager_name}</small>}</td>
 <td>{companyDisplayName(emp.workingCompany||row.company)}</td><td>{cycleCostProjectName(d.cost_project_id||d.project_id,d.cost_project_name)}</td>
 {payrollRegisterDetailed&&<><td>{companyDisplayName(d.source_company||rows.find(r=>r.id===d.employee_id)?.company||row.company)}</td><td>{companyDisplayName(d.cost_company||row.company)}</td><td>{payrollWholeMoney(d.basic)}</td><td>{payrollWholeMoney(d.housing)}</td><td>{payrollWholeMoney(d.transport)}</td><td style={{color:Number(d.scheduled_deduction||0)>0?'#a53028':'inherit',fontWeight:700}}>{payrollWholeMoney(d.scheduled_deduction||0)}</td></>}
 <td className="payroll-money">{payrollWholeMoney(registerAmounts(row).net)}</td><td className="payroll-money">{payrollWholeMoney(registerAmounts(row).remaining)}</td>
 {payrollRegisterDetailed?<><td>{formatPayrollPayout(projectedPayrollPayout(row,b).cash_amount)}</td><td>{formatPayrollPayout(projectedPayrollPayout(row,b).bank_amount)}</td></>:<td className="payroll-split"><small>كاش <b>{formatPayrollPayout(projectedPayrollPayout(row,b).cash_amount)}</b></small><small>بنك <b>{formatPayrollPayout(projectedPayrollPayout(row,b).bank_amount)}</b></small></td>}
 <td><span className={'badge '+(registerAmounts(row).paid?'paid':d.excluded?'rejected':'draft')}>{registerPaymentState(row)}</span></td><td>{payrollReviewActionLabel(row)}</td><td><div className="payroll-register-actions">
 {reviewKindFor(row)&&<button type="button" className="primary" disabled={saving} onClick={()=>openPayrollReview([row],reviewKindFor(row)==='projects'?{}:null)}>{reviewKindFor(row)==='projects'?'مراجعة واعتماد للسلة':'عرض ومراجعة'}</button>}
 {!d.excluded&&cycleEmployeeEditMode(row)&&<button disabled={saving} onClick={()=>cycleEditEmployee(row)}>{cycleEmployeeEditLabel(row)}</button>}
 {extraActions&&<details className="payroll-row-disclosure"><summary>إجراءات أخرى</summary><div className="payroll-disclosure-actions">
 {cycleFullPrepEdit&&['draft','manager_review','projects_review'].includes(b?.status)&&!managerPayrollHandoffLocked(row,user,permission)&&<>{!d.excluded?b.status==='draft'&&<button disabled={saving} onClick={()=>cycleExcludeEmployee(row)}>استبعاد الموظف</button>:b.status==='draft'&&<button disabled={saving} onClick={()=>cycleRestoreEmployee(row)}>إعادة الموظف</button>}</>}
 {managerPayrollAction(row)}{salaryPrintAction(row)}{individualFinanceAction(row)}{canPrintPayroll()&&b?.status==='paid'&&!d.excluded&&<button onClick={()=>cycleReceipt(row)}><FileText size={15}/>سند استلام</button>}
 </div></details>}{!extraActions&&(!cycleEmployeeEditMode(row)||d.excluded)&&<span>—</span>}
 </div></td></tr></Fragment>})}{!filteredPayrollRegister.length&&<tr><td colSpan={payrollRegisterDetailed?17:10} className="payroll-empty-cell">لا توجد رواتب مطابقة ضمن سجل المراجعة.</td></tr>}</tbody></table></div></div>}
 </section>}
 </section>}
 {missingPayrollOpen&&module==='payroll'&&canAddMissingPayroll&&<div className="modal-backdrop" role="presentation"><section className="modal payroll-management-modal" dir="rtl" role="dialog" aria-modal="true" aria-label="الموظفون غير المدرجين في المسير" style={{width:'min(1160px,calc(100vw - 24px))',maxWidth:'none',maxHeight:'90vh',overflowY:'auto'}}>
  <div className="panel-head"><h2>الموظفون غير المدرجين في المسير ({missingPayrollRows.length})</h2><button type="button" disabled={missingPayrollBusy} onClick={()=>setMissingPayrollOpen(false)}>إغلاق</button></div>
  <p>شهر المسير: <b>{missingPayrollScope?.month}</b> · <b>{missingPayrollScope?.company==='__all__'?'جميع الشركات المتاحة':companyDisplayName(missingPayrollScope?.company)}</b></p>
  <div className="payroll-kpi-grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',marginBottom:12}}><div className="payroll-kpi payroll-kpi-net"><small>جاهز للإضافة</small><strong>{missingPayrollReady.length}</strong></div><div className="payroll-kpi"><small>غير متاح للإضافة</small><strong>{missingPayrollRows.length-missingPayrollReady.length}</strong></div><div className="payroll-kpi"><small>محدد للإضافة</small><strong>{missingPayrollPicked.length}</strong></div></div>
  <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',marginBottom:12}}><RegisterSearchInput  type="search" aria-label="بحث الموظفين غير المدرجين" placeholder="بحث بالاسم أو الرقم الوظيفي أو الشركة" value={missingPayrollSearch} onCommit={setMissingPayrollSearch} style={{flex:'1 1 260px'}}/><button type="button" disabled={missingPayrollBusy||!missingPayrollFiltered.some(r=>r.can_add)} onClick={()=>setMissingPayrollSelected([...new Set([...missingPayrollSelected,...missingPayrollFiltered.filter(r=>r.can_add).map(r=>r.employee_id)])])}>تحديد النتائج المؤهلة</button><button type="button" disabled={missingPayrollBusy||!missingPayrollSelected.length} onClick={()=>setMissingPayrollSelected([])}>إلغاء التحديد</button><button type="button" disabled={missingPayrollBusy} onClick={()=>loadMissingPayroll(missingPayrollScope)}>تحديث القائمة</button></div>
  {missingPayrollError&&<p role="alert" style={{color:'#a02e2e'}}>{missingPayrollError}</p>}
  {missingPayrollBusy?<p role="status">جارٍ تحميل أو معالجة الموظفين…</p>:<div className="table-wrap" style={{overflowX:'auto'}}><table className="payroll-table"><thead><tr><th>اختيار</th><th>اسم الموظف / الرقم</th><th>الشركة التي يعمل بها</th><th>المسمى الوظيفي</th><th>المشروع / المدير</th><th>تاريخ التعيين</th><th>حالة الإضافة</th></tr></thead><tbody>{missingPayrollFiltered.map(row=><tr key={row.employee_id}><td><input type="checkbox" aria-label={'اختيار '+row.employee_name} disabled={!row.can_add||missingPayrollBusy} checked={missingPayrollSelectedIds.has(row.employee_id)&&row.can_add} onChange={e=>setMissingPayrollSelected(previous=>e.target.checked?[...new Set([...previous,row.employee_id])]:previous.filter(id=>id!==row.employee_id))}/></td><td><strong>{row.employee_name}</strong><small style={{display:'block'}}>{row.employee_number}</small></td><td>{companyDisplayName(row.company)}</td><td>{row.job||'—'}</td><td>{row.project||'—'}<small style={{display:'block'}}>{row.manager}</small></td><td>{row.hire_date||'—'}</td><td style={{color:row.can_add?'#246745':'#9a5a12'}}>{row.reason}</td></tr>)}{!missingPayrollFiltered.length&&<tr><td colSpan={7}>{missingPayrollRows.length?'لا توجد نتائج مطابقة':'لا يوجد موظفون غير مدرجين ضمن الشهر والشركات المحددة'}</td></tr>}</tbody></table></div>}
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,flexWrap:'wrap',paddingTop:14,borderTop:'1px solid #e1e6e1',marginTop:12}}><small>المستبعدون سابقًا لا يعادون تلقائيًا. الرواتب الجديدة تبقى للمراجعة دون اعتماد أو صرف.</small><button type="button" className="primary" disabled={missingPayrollBusy||!missingPayrollPicked.length} onClick={addMissingPayroll}><Plus size={16}/>إضافة المحدد للمسير ({missingPayrollPicked.length})</button></div>
 </section></div>}
 {unassignedPayrollOpen&&module==='payroll'&&canReviewUnassignedPayroll&&<div className="modal-backdrop" role="presentation"><section className="modal payroll-management-modal" dir="rtl" role="dialog" aria-modal="true" aria-label="مراجعة الموظفين غير المخصصين" style={{width:'min(1100px,calc(100vw - 24px))',maxWidth:'none',maxHeight:'90vh',overflowY:'auto'}}>
  <div className="panel-head"><h2>الموظفون غير المخصصين لمدراء المشاريع ({unassignedPayrollRows.length})</h2><button type="button" onClick={()=>setUnassignedPayrollOpen(false)}>إغلاق</button></div>
  <p>شهر المسير: <b>{payrollMonth}</b> · الشركة: <b>{payrollCompany==='__all__'?'جميع الشركات المتاحة':companyDisplayName(payrollCompany)}</b></p>
  <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',marginBottom:12}}><RegisterSearchInput  type="search" aria-label="بحث الموظفين غير المخصصين" placeholder="ابحث بالاسم أو الرقم الوظيفي أو المشروع أو الشركة" value={unassignedPayrollSearch} onCommit={setUnassignedPayrollSearch} style={{flex:1,minWidth:220}}/><button type="button" onClick={()=>refresh()} disabled={loading}><RefreshCw size={16}/> تحديث التخصيصات</button></div>
  <small>يُراجع التخصيص الحالي من سجل الموظف، ويختفي الموظف المخصص تلقائيًا عند مزامنة البيانات. لا تُعدّل هذه القائمة الرواتب أو المسيرات.</small>
  {payrollEmployees.some(e=>!e.current_manager_review_status)&&<p role="status">بعض الأسماء غير قابلة للتحقق ضمن الصلاحيات الحالية أو لم تصل بيانات تخصيصها؛ لا تُعرض حتى يتم التحقق.</p>}
  <div className="table-wrap" style={{marginTop:12}}><table><thead><tr><th>الرقم الوظيفي</th><th>اسم الموظف</th><th>شركة العمل</th><th>المشروع</th><th>حالة التخصيص</th><th>حالة المسير</th><th>الإجراء</th></tr></thead><tbody>{unassignedPayrollFiltered.map(({employee,company,generated})=><tr key={employee.id}><td>{employee.data?.code||employee.code||'—'}</td><td><strong>{employee.data?.name||'—'}</strong></td><td>{companyDisplayName(company)}</td><td>{employee.data?.project_name||rows.find(r=>r.module==='projects'&&r.id===employee.data?.project_id)?.data?.name||'غير محدد'}</td><td>{employee.current_manager_review_status==='unresolved'?'مدير غير مرتبط بحساب':'غير مخصص'}</td><td>{generated?'مدرج في المسير':'لم يولّد المسير للموظف'}</td><td><button type="button" onClick={()=>{setUnassignedPayrollOpen(false);setModule('employees');openEmployee(employee,!permittedWrite(user,'employees'))}}>مراجعة سجل الموظف</button></td></tr>)}</tbody></table></div>
  {!unassignedPayrollFiltered.length&&<p role="status">{unassignedPayrollRows.length?'لا توجد نتائج مطابقة للبحث.':payrollEmployees.some(e=>!e.current_manager_review_status)?'لا توجد أسماء مؤكدة غير مخصصة في البيانات المتاحة.':'لا يوجد موظفون غير مخصصين في نطاق المسير المحدد.'}</p>}
 </section></div>}
 {payrollAllOpen&&module==='payroll'&&<div className="modal-backdrop" role="presentation"><section className="modal payroll-all-modal" role="dialog" aria-modal="true" aria-label="مراجعة مسيرات جميع الشركات" dir="rtl">
  <div className="payroll-all-header"><div><h2>المراجعة الموحّدة لجميع الشركات</h2><p>شهر المسير: <strong className="payroll-month-pill">{new Date(payrollMonth+'-01T00:00:00').toLocaleDateString('ar-SA',{year:'numeric',month:'long'})}</strong></p></div><button type="button" onClick={()=>setPayrollAllOpen(false)}>إغلاق</button></div>
  <p>{scopedManagerPayroll?'يمكن فتح مسيرات الموظفين المخصصين لك حسب الشركة ومراجعتهم وإرسال المحدد من داخل المسير.':'يمكن فتح مسير أي شركة للمراجعة، أو تحديد المسيرات المكتملة ثم إرسالها معًا إلى إدارة المشاريع بإجراء واحد.'}</p>
  <div className="payroll-all-list">{cycleBatches.map(batch=>{const items=cyclePayroll.filter(x=>x.data.batch_id===batch.id&&cycleRowIncluded(x)),reviewed=items.filter(x=>x.data.split_confirmed).length,ready=payrollBatchReady(batch);
   return <div className="payroll-all-company" key={batch.id}><label><input type="checkbox" disabled={saving||batch.status!=='draft'||!ready||!['admin','administrative_assistant'].includes(user?.role)} checked={payrollBulkSelected.includes(batch.id)} onChange={e=>setPayrollBulkSelected(p=>e.target.checked?[...p,batch.id]:p.filter(id=>id!==batch.id))}/><span>{companyLogoPath(batch.company,rows)&&<img src={companyLogoPath(batch.company,rows)} alt="شعار الشركة" loading="lazy" style={{width:45,height:36,objectFit:'contain',verticalAlign:'middle',marginInlineEnd:6}}/>}<strong>{batch.company}{batch.data.individual_payment?' · صرف فردي':''}</strong><small>{cycleStatus[batch.status]||batch.status} · {reviewed} / {items.length} تمت مراجعتهم</small></span></label><span className={'payroll-status-chip '+(ready?'complete':'pending')}>{scopedManagerPayroll?'مسير ضمن تخصيصك':ready?'مكتمل للمراجعة':'يحتاج مراجعة'}</span><button type="button" onClick={()=>{setPayrollAllOpen(false);setPayrollManageBatchId(batch.id)}}>فتح إدارة المسير</button></div>})}</div>
  <div className="payroll-all-footer">{!scopedManagerPayroll&&<><small>{payrollBulkSelected.filter(id=>cycleBatches.some(b=>b.id===id)).length} مسير محدد للإرسال</small><button type="button" className="primary" disabled={saving||!payrollBulkSelected.some(id=>cycleBatches.some(b=>b.id===id))} onClick={cycleBulkSubmit}>إرسال المسيرات المحددة دفعة واحدة</button></>}<button type="button" onClick={()=>setPayrollAllOpen(false)}>إغلاق</button></div>
 </section></div>}
 {payrollManagedBatch&&module==='payroll'&&<div className="modal-backdrop" role="presentation" onClick={e=>{if(e.target===e.currentTarget)closePayrollManagement()}}>
 <section className="modal payroll-management-modal payroll-compact-modal" dir="rtl" role="dialog" aria-modal="true" aria-label="إدارة مسير الرواتب" onKeyDown={e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();e.stopPropagation();closePayrollManagement()}}} style={{width:'calc(100vw - 24px)',maxWidth:'none',maxHeight:'95vh',overflowY:'auto',padding:16}}>
  <div className="panel-head"><h2>{companyLogoPath(payrollManagedBatch.company,rows)&&<img src={companyLogoPath(payrollManagedBatch.company,rows)} alt="شعار الشركة" loading="lazy" style={{width:48,height:40,objectFit:'contain',verticalAlign:'middle',marginInlineEnd:6}}/>}إدارة مسير الرواتب — {payrollManagedBatch.company}{payrollManagedBatch.data.individual_payment?' · صرف فردي':''}</h2><button type="button" autoFocus aria-label="إغلاق إدارة مسير الرواتب" onClick={closePayrollManagement}>إغلاق</button></div>
  <p>شهر المسير: <b>{payrollManagedBatch.data.month}</b> · المرحلة: <b>{cycleStatus[payrollManagedBatch.status]}</b> · تمت مراجعة <b>{payrollManagedReviewed}</b> من <b>{payrollManagedIncluded.length}</b> موظف مدرج</p>
  
  {['draft','manager_review'].includes(payrollManagedBatch.status)&&fullPayrollPreparation&&<div style={{padding:'8px 10px',background:'#fff8e9',border:'1px solid #d4bb83',borderRadius:8,margin:'12px 0',display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}><span>الخصومات المجدولة والغياب من محاضر المباشرة تُحسب عند توليد المسير أو إضافة الموظف. يمكن مزامنة المسير الحالي دون إعادة توليده.</span><button type="button" disabled={saving} onClick={cycleSyncDeductions}>مزامنة الخصومات والسلف والغياب</button><button type="button" disabled={saving} onClick={()=>cycleReviewMatching()}>معاينة ومراجعة الموظفين</button></div>}
  {reviewSelectionBar(payrollManagedReviewRows,'managed|'+payrollManagedBatch.id)}
  {(generalProjectsPayrollApproval||payrollManagedBasketRows.length>0)&&<details className="payroll-modal-disclosure"><summary>سلة الرواتب الجاهزة والمعتمدة ({payrollManagedBasketRows.length})</summary>{renderUnifiedBasket(payrollManagedBasketRows,'batch|'+payrollManagedBatch.id+'|'+payrollListedSearch)}</details>}
  {payrollManagedFinanceRows.length>0&&<details className="payroll-modal-disclosure"><summary>المحالة للمالية · خارج قائمة المراجعة ({payrollManagedFinanceRows.length})</summary><div className="table-wrap"><table><thead><tr><th>الموظف</th><th>الرقم الوظيفي</th><th>الصافي</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{payrollManagedFinanceRows.map(row=><tr key={row.id}><td>{registerIdentity(row).name}</td><td>{registerIdentity(row).number}</td><td>{payrollWholeMoney(registerAmounts(row).net)}</td><td>{payrollReviewLabel(row,payrollManagedBatch)}</td><td>{salaryPrintAction(row)}{individualFinanceAction(row)}</td></tr>)}</tbody></table></div></details>}
  {payrollManagedBatch.status==='draft'&&['admin','administrative_assistant'].includes(user?.role)&&<details className="payroll-modal-disclosure"><summary>إضافة موظف للمسير</summary><div className="payroll-management-add">
   <label>إضافة موظف إلى المسير بعد مراجعة ملفه الوظيفي
    <input type="search" aria-label="بحث الموظف المراد إضافته للمسير" placeholder="ابحث باسم الموظف أو رقمه الوظيفي" value={payrollEmployeeSearch} onChange={e=>{setPayrollEmployeeSearch(e.target.value);setPayrollAddEmployeeId('');}} autoComplete="off"/>
     <select aria-label="نتائج بحث الموظفين غير المدرجين" value={payrollAddEmployeeId} onChange={e=>setPayrollAddEmployeeId(e.target.value)}><option value="">{payrollFilteredAvailableEmployees.length?'اختر موظفًا نشطًا غير مدرج':'لا توجد نتائج مطابقة'}</option>{payrollFilteredAvailableEmployees.map(emp=><option key={emp.id} value={emp.id}>{emp.data.name||emp.data.employee_name} · {emp.data.code||emp.data.employee_number||emp.code}</option>)}</select>
     <small role="status">نتائج البحث: {payrollFilteredAvailableEmployees.length} موظف</small>
   </label>
   <button type="button" disabled={saving||!payrollAddEmployeeId||!payrollEmployeeIsActive(payrollAddEmployeeId)} onClick={cycleAddEmployee}>إضافة الموظف</button>
  </div></details>}
  <div style={{display:'flex',alignItems:'center',gap:9,flexWrap:'wrap',margin:'12px 0'}}>
    <label style={{flex:'1 1 260px'}}>بحث داخل موظفي المسير
     <RegisterSearchInput  type="search" aria-label="بحث موظفي المسير بالاسم أو الرقم الوظيفي" placeholder="اسم الموظف أو الرقم الوظيفي" value={payrollListedSearch} onCommit={setPayrollListedSearch} autoComplete="off"/>
    </label>
    {canPrintPayroll()&&<button type="button" onClick={printManagedPayroll} disabled={!payrollManagedFilteredRows.some(printablePayrollRow)}><FileText size={16}/>طباعة المعروض / حفظ PDF</button>}
    {financeWorkspaceAllowed()&&canPrintPayroll()&&['finance_review','finance_approved','paid'].includes(payrollManagedBatch.status)&&<button type="button" className="organization-print-action" onClick={()=>shareApprovedPayroll(payrollManagedBatch)}>مشاركة المسير المعتمد عبر واتساب</button>}
    <span role="status">المعروض {payrollManagedFilteredRows.length} من {payrollManagedRows.length}</span>
    {(payrollListedSearch||payrollEmployeeSearch)&&<button type="button" onClick={()=>{setPayrollListedSearch('');setPayrollEmployeeSearch('');setPayrollAddEmployeeId('');}}>مسح البحث</button>}
   </div>
   <div className="payroll-horizontal-controls" role="group" aria-label="التمرير الأفقي للجدول"><button type="button" onClick={e=>e.currentTarget.parentElement.nextElementSibling.scrollBy({left:420,behavior:'smooth'})}>يمين →</button><span>حرّك الجدول يميناً ويساراً لعرض جميع الأعمدة</span><button type="button" onClick={e=>e.currentTarget.parentElement.nextElementSibling.scrollBy({left:-420,behavior:'smooth'})}>← يسار</button></div><div className="table-wrap payroll-management-list" tabIndex={0} aria-label="جدول الرواتب قابل للتمرير أفقياً وعمودياً"><table className="payroll-readable-grid"><colgroup><col style={{width:36}}/><col className="payroll-col-name"/><col className="payroll-col-id"/><col className="payroll-col-job"/><col className="payroll-col-company"/><col className="payroll-col-project"/><col className="payroll-col-period"/><col className="payroll-col-days" span={2}/><col className="payroll-col-money" span={6}/><col className="payroll-col-net" span={2}/><col className="payroll-col-money" span={2}/><col className="payroll-col-review" span={2}/><col className="payroll-col-actions"/></colgroup><thead><tr><th>{reviewCheckAll(payrollManagedReviewRows,'managed|'+payrollManagedBatch.id)}</th><th>الموظف</th><th>الرقم</th><th>المسمى الوظيفي</th><th>شركة تحميل الراتب</th><th>مركز تكلفة المشروع</th><th>تاريخ وفترة الإيقاف</th><th>أيام الإيقاف</th><th>أيام الغياب</th><th>خصم الغياب</th><th>خصم السلف المجدولة</th><th>سلف غير مجدولة</th><th>خصم إدارة المشاريع</th><th>خصومات أخرى</th><th>قيمة الساعات الإضافية</th><th>الصافي المستحق بعد الخصومات المجدولة</th><th>المتبقي للصرف</th><th>الكاش</th><th>التحويل</th><th>حالة الصرف</th><th>إعداد الراتب</th><th>الإجراءات</th></tr></thead>
   <tbody>{payrollManagedReviewRows.map(row=><tr key={row.id}><td>{reviewCheckRow(row,'managed|'+payrollManagedBatch.id)}</td><td><strong>{registerIdentity(row).name}</strong>{payrollCurrentSite(row)}{(row.current_employee_manager_name||row.current_project_manager_name)&&<small style={{display:'block'}}>المدير المباشر الحالي: {row.current_employee_manager_name||row.current_project_manager_name}</small>}{row.data.monthly_inputs_pending&&<small style={{display:'block'}}>استحقاقات معدّلة بانتظار المراجعة</small>}{payrollManagedBatch.status==='draft'&&!payrollEmployeeIsActive(row.data.employee_id)&&<small style={{display:'block'}}>غير نشط · مطلوب الاستبعاد</small>}</td><td>{registerIdentity(row).number}</td><td>{registerIdentity(row).job||'—'}</td><td>{companyDisplayName(row.data.cost_company||row.company)}</td><td>{(()=>{const e=rows.find(x=>x.module==='employees'&&x.id===row.data.employee_id);return cycleCostProjectName(row.data.cost_project_id||row.data.project_id,row.data.cost_project_name||row.data.project_name||'');})()}</td><td>{(row.data.suspension_parts||[]).map(p=><small key={p.suspension_id} style={{display:'block',whiteSpace:'nowrap'}}>{p.from} — {p.through}{p.resume_date?' · مباشرة '+p.resume_date:''}</small>)}{!row.data.suspension_parts?.length?'—':null}</td><td>{row.data.suspension_days||0}{Number(row.data.suspension_pending_days||0)>0&&<small style={{display:'block',color:'#a53028'}}>بانتظار تحديد الأجر</small>}{Number(row.data.suspension_unpaid_days||0)>0&&<small style={{display:'block'}}>{row.data.suspension_unpaid_days} يوم غير مدفوع</small>}</td><td>{row.data.absence_days||0}</td><td>{payrollWholeMoney(row.data.absence_deduction||0)}</td><td>{payrollWholeMoney(Math.max(0,Number(row.data.advance_deduction||0)-Number(row.data.unscheduled_advance_deduction||0)))}</td><td>{payrollWholeMoney(row.data.unscheduled_advance_deduction||0)}</td><td style={{color:Number(row.data.scheduled_deduction||0)>0?'#a53028':'inherit',fontWeight:700}}>{payrollWholeMoney(row.data.scheduled_deduction||0)}</td><td>{payrollWholeMoney(row.data.deductions||0)}</td><td>{payrollWholeMoney(row.data.overtime||0)}</td><td>{payrollWholeMoney(registerAmounts(row).net)}</td><td style={{fontWeight:700}}>{payrollWholeMoney(registerAmounts(row).remaining)}</td><td>{formatPayrollPayout(projectedPayrollPayout(row,payrollManagedBatch).cash_amount)}</td><td>{formatPayrollPayout(projectedPayrollPayout(row,payrollManagedBatch).bank_amount)}</td><td><span className={'badge '+(registerAmounts(row).paid?'paid':row.data.excluded?'rejected':'draft')}>{registerPaymentState(row)}</span></td><td>{payrollReviewActionLabel(row)}</td><td><div className="row-actions">
     {reviewKindFor(row)&&<button type="button" className="primary" disabled={saving} onClick={()=>openPayrollReview([row],reviewKindFor(row)==='projects'?{}:null)}>{reviewKindFor(row)==='projects'?'مراجعة واعتماد للسلة':'عرض ومراجعة'}</button>}
     {!row.data.excluded&&payrollEmployeeIsActive(row.data.employee_id)&&cycleEmployeeEditMode(row)&&<button type="button" disabled={saving} onClick={()=>cycleEditEmployee(row)}>{cycleEmployeeEditLabel(row)}</button>}
     {cycleFullPrepEdit&&['draft','manager_review','projects_review'].includes(payrollManagedBatch.status)&&!managerPayrollHandoffLocked(row,user,permission)&&<>{row.data.excluded?<button type="button" disabled={saving} onClick={()=>cycleRestoreEmployee(row)}>إعادة الموظف</button>:payrollManagedBatch.status==='draft'&&<button type="button" disabled={saving} onClick={()=>cycleExcludeEmployee(row)}>حذف من المسير (استبعاد)</button>}</>}
     {managerPayrollAction(row)}{salaryPrintAction(row)}{individualFinanceAction(row)}{canPrintPayroll()&&payrollManagedBatch.status==='paid'&&!row.data.excluded&&<button type="button" onClick={()=>cycleReceipt(row)}>سند استلام</button>}
   </div></td></tr>)}</tbody></table></div>
  {payrollManagedPaidIndividually.length>0&&<details className="payroll-modal-disclosure"><summary>موظفون صُرفت رواتبهم فرديًا من هذا المسير ({payrollManagedPaidIndividually.length})</summary><small>سجلات مصروفة مستقلة؛ لا تدخل مرة أخرى في المستحق أو الاعتماد.</small><div className="table-wrap"><table><thead><tr><th>الموظف</th><th>الرقم</th><th>صافي المصروف</th><th>المتبقي</th><th>تاريخ الصرف</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{payrollManagedPaidIndividually.map(row=><tr key={row.id}><td>{row.data.employee_name}</td><td>{row.data.employee_number}</td><td>{payrollWholeMoney(registerAmounts(row).paidAmount)}</td><td>0</td><td>{String(row.data.paid_at||'').slice(0,10)}</td><td>تم الصرف فرديًا</td><td>{canPrintPayroll()&&<button type="button" onClick={()=>cycleReceipt(row)}>سند استلام</button>}</td></tr>)}</tbody></table></div></details>}
  <div className="member-account-actions">
   {payrollManagedBatch.status==='draft'&&['admin','administrative_assistant'].includes(user?.role)&&<button type="button" className="primary" disabled={saving||payrollManagedIncluded.some(individualFinanceReserved)||payrollManagedIncluded.some(r=>projectsManagerRequest(r)||projectsBasketStamped(r))||payrollManagedIncluded.length===0||payrollManagedReviewed!==payrollManagedIncluded.length} onClick={async()=>{if(await cycleTransition(payrollManagedBatch,'submit'))setPayrollManageBatchId(null)}}>إرسال المسير إلى إدارة المشاريع</button>}
   {['draft','manager_review','projects_review'].includes(payrollManagedBatch.status)&&generalProjectsPayrollApproval&&<button type="button" className="primary" disabled={saving||!payrollBatchReady(payrollManagedBatch)} onClick={async()=>{if(await cycleTransition(payrollManagedBatch,'projects_approve'))setPayrollManageBatchId(null)}}>فتح مراجعة المسير للاعتماد</button>}
   {['finance_review','finance_approved'].includes(payrollManagedBatch.status)&&(['admin','finance'].includes(user?.role)||isRequestFinanceActor(user))&&<button type="button" className="primary" disabled={saving} title="اعتماد الصرف أو توثيق الدفع الفعلي" onClick={async()=>{if(await cycleTransition(payrollManagedBatch,cycleBatchFinanceApproved(payrollManagedBatch)?'finance_pay':'finance_approve'))setPayrollManageBatchId(null)}}>{cycleBatchFinanceApproved(payrollManagedBatch)?'تم الصرف · توثيق المسير':'اعتماد الصرف'}</button>}
   <button type="button" onClick={closePayrollManagement}>إغلاق النافذة</button>
  </div>
  <small>الحذف هنا استبعاد قابل للإرجاع قبل إرسال المسير، ولا يحذف ملف الموظف. بعد الإرسال تتوقف الإضافة والتعديل والاستبعاد لحين إعادة المسير إلى التجهيز من صاحب صلاحية الاعتماد.</small>
 </section></div>}
 {payrollPreviewQueue&&(payrollPreviewQueue.group?<PayrollGroupPreviewDialog key={payrollPreviewQueue.id} queue={payrollPreviewQueue} onRetry={retryGroupPayrollPreview} entries={payrollPreviewData||{}} loading={payrollPreviewLoading} saving={saving} error={payrollPreviewError} onConfirm={confirmGroupPayrollPreview} onClose={()=>closePayrollPreview()} onRefresh={()=>closePayrollPreview(true)} canEdit={item=>Boolean(groupPreviewEditRow(item))} onEdit={editGroupPreviewRow}/>:<PayrollPreviewDialog queue={payrollPreviewQueue} loading={payrollPreviewLoading} saving={saving} error={payrollPreviewError} preview={payrollPreviewData?.preview} onClose={()=>closePayrollPreview()} onSkip={skipPayrollPreview} onConfirm={confirmPayrollPreview} onRetry={()=>loadPayrollPreview(payrollPreviewQueue)} onRefresh={()=>closePayrollPreview(true)} onEdit={(()=>{const item=payrollPreviewQueue.items[payrollPreviewQueue.index],row=cyclePayroll.find(r=>r.id===item?.row_id&&r.revision===item.revision);return row&&['full','monthly'].includes(cycleEmployeeEditMode(row))?()=>{closePayrollPreview();cycleEditEmployee(row)}:undefined;})()}/>)}
 {cycleEdit&&<div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-label="مراجعة بيانات الموظف داخل المسير" style={{width:'95vw',maxWidth:780,padding:22,maxHeight:'90vh',overflowY:'auto'}}>
 <h2>{cycleEdit.readOnly?'بيانات راتب الموظف: ':cycleEdit.monthlyOnly?'المدخلات الشهرية للموظف: ':'تعديل بيانات الموظف داخل مسير الشهر: '}{cycleEdit.name}</h2>{cycleEdit.monthlyOnly&&<p>{cycleEdit.readOnly?'عرض فقط وفق صلاحياتك؛ لا يمكن تعديل المدخلات الشهرية.':'يمكنك تعديل المدخلات الشهرية الممنوحة لك. الأجر الأساسي وتوزيع الصرف ومراكز التكلفة معروضة للقراءة.'}</p>}{cycleEdit.data.needs_review&&<p className="review-warning" role="alert">تنبيه للمراجعة: {cycleEdit.data.review_reason||'هناك بيانات تحتاج للتحقق قبل الاعتماد'}</p>}<p>الشركة التي يعمل بها (شركة المسير): {companyDisplayName(cycleEdit.data.working_company||cycleEdit.company)} · شركة السجل/الكفالة: {companyDisplayName(cycleEdit.data.source_company||rows.find(r=>r.id===cycleEdit.data.employee_id)?.company||cycleEdit.company)} · الرقم الوظيفي: {cycleEdit.employee_number} · التعديلات خاصة بالمسير الحالي ولا تغيّر سجل الموظف الأساسي</p>
 {(()=>{const month=String(cycleEdit.data?.month||payrollMonth||'');
 const y=Number(month.slice(0,4)),m=Number(month.slice(5,7));
 if(!/^\d{4}-\d{2}$/.test(month)||m<1||m>12)return null;
 const monthStart=month+'-01',monthEnd=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
 const unpaid=rows.filter(r=>r.module==='leave'&&r.status==='approved'&&r.company===(cycleEdit.data.source_company||cycleEdit.company)&&r.data?.employee_id===cycleEdit.data?.employee_id&&r.data?.start<=monthEnd&&r.data?.end>=monthStart&&!isFullyPaidLeave(r.data?.leave_type)&&Number(r.data?.unpaid_days??(r.data?.leave_type==='unpaid'?r.data?.days:0))>0);
 if(!unpaid.length)return null;
 return <div role="status" style={{padding:11,border:'1px solid #d8b975',background:'#fff9ea',borderRadius:9,margin:'12px 0'}}>
  <strong>إجازات غير مدفوعة مرتبطة بهذا الموظف خلال شهر المسير</strong>
  {unpaid.map(r=><div key={r.id} style={{fontSize:12,marginTop:5}}>{r.data.start} إلى {r.data.end} · إجمالي الأيام غير المدفوعة في الطلب: <b>{Number(r.data?.unpaid_days??r.data?.days)||0} يوم</b> · طلب إجازة معتمد</div>)}
  <small>هذا تنبيه مرتبط بسجل الإجازات. راجع الأيام الواقعة فعليًا في شهر المسير والمبلغ المخصوم مسبقًا قبل إدخال خصم الغياب؛ لا يجري الخصم المالي تلقائيًا لمنع تكراره.</small>
 </div>;
})()}
 <form onSubmit={cycleSave}>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:10,padding:12,marginBottom:12,background:'#f5f8f2',border:'1px solid #cfdfc7',borderRadius:10}}><label>{cycleEdit.monthlyOnly?'صافي الراتب التقديري (ر.س)':'صافي الراتب (ر.س)'}<input readOnly value={payrollWholeMoney(cycleSalarySummary(cycleEdit.data).net)}/></label><label>التحويل البنكي (ر.س)<input aria-label="مبلغ التحويل البنكي في المسير" type="number" readOnly={cycleEdit.monthlyOnly||!permission(user,'cost_changes','edit')} min="0" step="0.01" required value={cycleEdit.data.bank_amount===""?"":cycleSalarySummary(cycleEdit.data).bank} onChange={e=>setCycleEdit(p=>({...p,data:{...p.data,bank_amount:e.target.value}}))}/></label><label>الكاش المستحق (ر.س)<input aria-label="مبلغ الكاش في المسير" readOnly value={payrollWholeMoney(cycleSalarySummary(cycleEdit.data).cash)}/></label><small style={{gridColumn:'1 / -1'}}>مجموع الكاش والتحويل يساوي صافي الراتب بعد الخصومات؛ هذه مبالغ مقترحة حتى اعتماد المسير.</small>{cycleSalarySummary(cycleEdit.data).bankAdjusted&&<small style={{gridColumn:"1 / -1",color:"#795511"}}>{cycleSalarySummary(cycleEdit.data).valid?'يُخفض تحويل هذا الشهر تلقائيًا بعد نفاد الكاش بسبب الغياب والسلف والخصومات المجدولة؛ لا يتغير التحويل المسجل بملف الموظف.':'الكاش غير كافٍ لتغطية الخصومات الأخرى؛ راجع توزيع الصرف قبل اعتماد المسير.'}</small>}</div>
 {cycleEdit.monthlyOnly?<div style={{padding:12,marginBottom:12,background:'#f8f4e9',border:'1px solid #d9c6a0',borderRadius:10}}><div>شركة تحميل الراتب: <strong>{companyDisplayName(cycleEdit.data.cost_company||cycleEdit.data.working_company||cycleEdit.company)}</strong></div><div>مركز التكلفة: <strong>{cycleCostProjectName(cycleEdit.data.cost_project_id||cycleEdit.data.project_id,cycleEdit.data.cost_project_name||'')}</strong></div><small>توزيع التكلفة المسجل: {projectAllocationParts(cycleEdit.data).map(p=>cycleCostProjectName(p.project_id)+' · '+p.percent+'%').join('، ')||'غير محدد'}</small></div>:<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(250px,1fr))',gap:10,marginBottom:12,padding:12,background:'#f8f4e9',border:'1px solid #d9c6a0',borderRadius:10}}>
  <label>الشركة المحمّلة بتكلفة الراتب (شركة العمل فقط)
   <input aria-label="شركة تحميل الراتب في المسير" readOnly value={companyDisplayName(cycleEdit.data.working_company||cycleEdit.company)}/>
  </label>
  <label>مركز تكلفة المشروع الذي يتحمل الراتب
   <RegisterSearchInput  aria-label="بحث مراكز التكلفة" type="search" placeholder="ابحث باسم المشروع أو رقمه أو الشركة" value={cycleProjectSearch} onCommit={setCycleProjectSearch}/>
   <select disabled={!permission(user,'cost_changes','edit')} aria-label="مركز تكلفة المشروع في المسير" value={cycleEdit.data.cost_project_id||''} onChange={e=>{const id=e.target.value;setCycleEdit(p=>({...p,data:{...p.data,cost_project_id:id,cost_project_override:true,cost_allocations:[{project_id:id,percent:100}]}}));}}><option value="">اختر مركز التكلفة</option>{cycleCostProjectOptions.filter(r=>r.id===cycleEdit.data.cost_project_id||normalizeSearch([r.data.name,r.data.code,r.code,r.company].join(' ')).includes(normalizeSearch(cycleProjectSearch))).map(r=><option key={r.id} value={r.id}>{r.data.name} · {r.data.code||r.code||''}</option>)}</select>
   <small>تعديل خاص بتكلفة المسير فقط؛ لا يغير مشروع الموظف الأصلي.</small>
  </label>
  <section style={{gridColumn:'1 / -1',padding:10,border:'1px solid #d9c6a0',borderRadius:8}}>
  <strong>توزيع تكلفة الراتب على المشاريع</strong>
  {(()=>{const parts=projectAllocationParts(cycleEdit.data),multi=parts.length>1,update=next=>setCycleEdit(p=>({...p,data:{...p.data,cost_allocations:next}})),total=parts.reduce((n,p)=>n+Number(p.percent||0),0),valid=validProjectAllocation(parts),amounts=valid?apportionCost(cycleSalarySummary(cycleEdit.data).gross,parts):[];return <>
  <div style={{margin:'8px 0'}}><button type="button" disabled={!permission(user,'cost_changes','edit')} onClick={()=>{const id=rows.find(r=>r.module==='employees'&&r.id===cycleEdit.data.employee_id)?.data?.project_id||cycleEdit.data.project_id||'';setCycleEdit(p=>({...p,data:{...p.data,cost_project_id:id,cost_project_override:false,cost_allocations:[{project_id:id,percent:100}]}}));}}>مشروع الموظف 100%</button> <button type="button" disabled={!permission(user,'cost_changes','edit')||parts.length>=Math.min(100,cycleCostProjectOptions.length)} onClick={()=>update([...parts,{project_id:'',percent:0}])}>إضافة مشروع</button></div>
  {parts.map((part,i)=><div key={i} style={{display:'grid',gridTemplateColumns:'2fr 1fr 1fr auto',gap:6,alignItems:'center',marginBottom:6}}>
  <select disabled={!permission(user,'cost_changes','edit')} aria-label={'مشروع توزيع التكلفة '+(i+1)} value={part.project_id} onChange={e=>update(parts.map((v,j)=>i===j?{...v,project_id:e.target.value}:v))}><option value="">اختر المشروع</option>{cycleCostProjectOptions.filter(r=>r.id===part.project_id||(!parts.some(p=>p.project_id===r.id)&&normalizeSearch([r.data.name,r.data.code,r.code,r.company].join(' ')).includes(normalizeSearch(cycleProjectSearch)))).map(r=><option key={r.id} value={r.id}>{r.data.name} · {r.data.code||r.code||''}</option>)}</select>
  <input readOnly={!permission(user,'cost_changes','edit')} aria-label={'نسبة المشروع '+(i+1)} type="number" min="0.01" max="100" step="0.01" value={part.percent} onChange={e=>update(parts.map((v,j)=>i===j?{...v,percent:e.target.value}:v))}/>
  <span>{valid?payrollWholeMoney(amounts[i])+' ر.س':'—'}</span>
  <button type="button" disabled={!permission(user,'cost_changes','edit')||!multi} onClick={()=>update(parts.filter((v,j)=>i!==j))}>حذف</button></div>)}
  <strong style={{color:validProjectAllocation(parts)?'#226b40':'#a32a22'}}>مجموع النسب: {money(total)}%</strong>
  </>})()}
  </section>
  <small style={{gridColumn:'1 / -1'}}>التكلفة تخص شركة العمل، ويمكن توزيعها على عدة مشاريع دون ازدواجية. مصدر التحويل البنكي: {companyDisplayName(cycleEdit.data.source_company||cycleEdit.company)}؛ مصدر المتبقي: {companyDisplayName(cycleEdit.data.working_company||cycleEdit.company)}.</small>
 </div>}
 <div role="status" style={{padding:'10px 12px',border:'1px solid #dbc492',borderRadius:9,background:'#fff9eb',margin:'10px 0'}}>
 <strong>أقساط السلف المرتبطة بهذا المسير</strong>
 {(()=>{const scheduled=rows.filter(r=>r.module==='advances'&&r.data?.employee_id===cycleEdit.data.employee_id&&r.data?.schedule_mode!=='manual'&&(r.data?.first_month||r.data?.paid_at||r.data?.date)&&String(r.data.first_month||r.data.paid_at||r.data.date).slice(0,7)<=cycleEdit.data.month&&!r.data?._deleted);
 const outstanding=scheduled.filter(r=>r.status!=='paid');
 return outstanding.length?<div role="alert" style={{fontSize:12,marginTop:8,padding:8,background:'#fff1db',border:'1px solid #dfb875',borderRadius:7}}>يوجد {outstanding.length} طلب سلفة مجدولة لم يُوثّق صرفها بعد. لا يمكن خصم الأقساط من الراتب قبل صرف السلفة فعليًا. بعد توثيق الصرف، تُعاد مزامنة أقساط السلف تلقائيًا في مسير الشهر ما دام في مرحلة التجهيز، وتلزم إعادة مراجعة الراتب.</div>:null;
 })()}
 <div style={{fontSize:12,marginTop:5}}>خصم السلف المجدولة: <b>{payrollWholeMoney(cycleEdit.data.scheduled_advance_deduction_display||0)} ر.س</b> · يحسب النظام القسط تلقائياً من السلف المصروفة وأرصدة سدادها، ويُحدث الخصم عند حفظ التعديل أو مزامنة المسير.</div>
 {Array.isArray(cycleEdit.data.advance_allocations)&&cycleEdit.data.advance_allocations.length>0&&<div style={{fontSize:12,marginTop:5}}>تفاصيل الخصم المحفوظ قبل التعديل: {cycleEdit.data.advance_allocations.map(a=>payrollWholeMoney(a.amount)+' ر.س · السلفة '+String(a.advance_id).slice(0,8)).join(' | ')}</div>}
 <small>لا يُثبت السداد في رصيد السلفة عند توليد المسير؛ يُثبت فقط بعد تأكيد صرف المسير ماليًا. يستمر خصم القسط الشهري من السلف المصروفة حتى اكتمال السداد. ولا يُستقطع مبلغ من سلفة لم تُصرف. خصم السلف غير المجدولة اختياري لمرة واحدة من الرصيد المصروف المتبقي، ويُسجل سداده عند الصرف فقط.</small>
 </div>
 <div role="status" style={{padding:'9px 12px',background:'#f5f8f2',border:'1px solid #cfdfc7',borderRadius:8,margin:'12px 0'}}>
 <strong>استحقاق الحضور في المسير</strong>{Number(cycleEdit.data.suspension_days||0)>0&&<div>أيام الإيقاف: <b>{cycleEdit.data.suspension_days}</b> · غير مدفوعة: <b>{cycleEdit.data.suspension_unpaid_days||0}</b>{Number(cycleEdit.data.suspension_pending_days||0)>0&&<small> · يلزم تحديد معاملة الأجر للقرار المعتمد</small>}{(cycleEdit.data.suspension_parts||[]).map(p=><small key={p.suspension_id} style={{display:'block'}}>{p.from} — {p.through} · {p.salary_treatment==='through_last_work_day'?'استحقاق الأجر حتى آخر يوم عمل ('+p.last_work_day+')':p.salary_treatment==='paid'?'استمرار صرف الأجر أثناء الإيقاف':p.salary_treatment==='unpaid'?'إيقاف دون أجر':'معاملة الأجر غير محددة'}</small>)}{(cycleEdit.data.suspension_parts||[]).some(p=>p.salary_treatment==='through_last_work_day')&&<small style={{display:'block',marginTop:6}}>مدة الإيقاف غير المدفوعة داخلة في إجمالي أيام الغياب أدناه. لا تضفها مرة أخرى.</small>}{(cycleEdit.data.suspension_parts||[]).some(p=>p.salary_treatment==='paid')&&Number(cycleEdit.data.absence_days||0)>Number(cycleEdit.data.return_absence_days||0)&&<p role="alert" style={{color:'#854a09',margin:'6px 0'}}>يوجد غياب مسجل بشكل منفصل عن الإيقاف بأجر. راجع أيام الغياب حتى لا تُخصم أيام الإيقاف المدفوعة.</p>}</div>}<div>أيام الغياب: <b>{Number(cycleEdit.data.absence_days||0)}</b> · أيام الاستحقاق: <b>{Math.max(0,payrollMonthDays(cycleEdit.data.month)-Number(cycleEdit.data.absence_days||0))}</b> من {payrollMonthDays(cycleEdit.data.month)} يوم</div><div>خصم الغياب التلقائي: <b>{payrollWholeMoney(salaryAbsenceDeduction(cycleSalarySummary(cycleEdit.data).gross,Number(cycleEdit.data.absence_days||0),cycleEdit.data.month))} ر.س</b> · صافي المستحق للصرف: <b>{payrollWholeMoney(cycleSalarySummary(cycleEdit.data).net)} ر.س</b></div><small>لا يُخصم من أيام الإجازة المدفوعة. عند مباشرة الموظف تُحدّث بيانات المسير المفتوح وتلزم مراجعة المستحقات.</small>
 </div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(175px,1fr))',gap:10}}>
 { [['basic','الراتب الأساسي'],['housing','بدل السكن'],['transport','بدل النقل'],['bonus','مكافآت'],['extra_allowance','بدلات أخرى'],['overtime_hours','ساعات إضافية'],['absence_days','أيام الغياب'],['absence_deduction','خصم الغياب'],['scheduled_advance_deduction_display','خصم السلف المجدولة'],['unscheduled_advance_deduction','خصم سلف غير مجدولة'],['deductions','خصومات أخرى']].map(([key,label])=><label key={key}>{label}<input type="number" min="0" max={key==='absence_days'?payrollMonthDays(cycleEdit.data.month):cycleEdit.monthlyOnly&&key==='overtime_hours'?300:cycleEdit.monthlyOnly&&['bonus','extra_allowance','deductions','unscheduled_advance_deduction'].includes(key)?1000000:undefined} step="0.01" required readOnly={cycleEdit.readOnly||key==='absence_deduction'||key==='scheduled_advance_deduction_display'||cycleEdit.monthlyOnly&&!cycleMonthlyEditKeys.includes(key)||(!permission(user,'cost_changes','edit')&&permissionMap(user?.permissions)[({overtime_hours:'monthly_overtime:edit',absence_days:'monthly_absence:edit',bonus:'monthly_bonus:edit',extra_allowance:'monthly_allowance:edit',deductions:'monthly_deductions:edit',unscheduled_advance_deduction:'monthly_deductions:edit'})[key]]!==true)} value={key==='absence_deduction'?salaryAbsenceDeduction(cycleSalarySummary(cycleEdit.data).gross,Number(cycleEdit.data.absence_days||0),cycleEdit.data.month):cycleEdit.data[key]??0} onChange={e=>setCycleEdit(p=>({...p,data:{...p.data,[key]:e.target.value}}))}/></label>)}
 </div>
 {!cycleEdit.monthlyOnly&&cycleBatches.find(b=>b.id===cycleEdit.batch_id)?.status==='manager_review'&&<DraftField label="ملاحظات مدير المشروع على بيانات الموظف" value={cycleEdit.data.manager_notes||''} onChange={value=>setCycleEdit(p=>({...p,data:{...p.data,manager_notes:value}}))}/>}
 {!cycleEdit.monthlyOnly&&(()=>{const master=rows.find(r=>r.module==='employees'&&r.id===cycleEdit.data.employee_id)?.data;const cent=v=>Math.round(Number(v||0)*100);const mismatch=!master||['basic','housing','transport'].some(k=>!Number.isFinite(Number(master[k]))||cent(master[k])!==cent(cycleEdit.data[k]))||cent(master.salary)!==cent(cycleSalarySummary(cycleEdit.data).gross);return <DraftField label="مبرر اختلاف الأجر" required={mismatch} value={cycleEdit.data.exception_note||''} onChange={value=>setCycleEdit(p=>({...p,data:{...p.data,exception_note:value}}))}/>})()}
 {!cycleEdit.monthlyOnly&&<DraftField label="ملاحظات التعديل" value={cycleEdit.data.notes||''} onChange={value=>setCycleEdit(p=>({...p,data:{...p.data,notes:value}}))}/>}
 {Number(cycleEdit.data.scheduled_deduction||0)>0&&<div role="status"><p>إجمالي الخصومات المجدولة <b>{payrollWholeMoney(cycleEdit.data.scheduled_deduction)} ر.س</b></p>{(cycleEdit.data.scheduled_deduction_allocations||[]).map((a,i)=>{const plan=rows.find(r=>r.module==='scheduled_deductions'&&r.id===a.deduction_id&&r.data?.employee_id===cycleEdit.data.employee_id);return <small key={a.deduction_id||i} style={{display:'block'}}>{deductionTypeLabel(plan?.data?.deduction_type)}: {money(a.amount)} ر.س{plan?.code?' · '+plan.code:''}</small>})}</div>}
 <div className="payroll-net-summary" role="status" aria-live="polite">
  <div className="payroll-net-summary-heading"><span>{cycleEdit.monthlyOnly?'صافي الراتب التقديري بعد المدخلات':'صافي راتب الموظف بعد التعديلات'}</span><strong>{Number.isFinite(cycleSalarySummary(cycleEdit.data).net)?payrollWholeMoney(cycleSalarySummary(cycleEdit.data).net):'—'} <small>ر.س</small></strong></div>
  <div className="payroll-net-breakdown">
    <span>إجمالي الراتب <b>{payrollWholeMoney(cycleSalarySummary(cycleEdit.data).gross)}</b></span>
    <span>إضافات ومكافآت وساعات إضافية <b>+ {payrollWholeMoney(cycleSalarySummary(cycleEdit.data).additions)}</b></span>
    <span>خصم الغياب والسلف والخصومات الأخرى <b>− {payrollWholeMoney(cycleSalarySummary(cycleEdit.data).deductions)}</b></span>
    <span>تحويل بنكي <b>{payrollWholeMoney(cycleSalarySummary(cycleEdit.data).bank)}</b> · المتبقي كاش <b>{payrollWholeMoney(cycleSalarySummary(cycleEdit.data).cash)}</b></span>
  </div>
  <div className={cycleSalarySummary(cycleEdit.data).valid?'payroll-net-check ok':'payroll-net-check warning'}>
    {cycleSalarySummary(cycleEdit.data).valid?'✓ التحويل البنكي والمتبقي كاش يساويان صافي الراتب':'مبلغ التحويل البنكي يجب ألا يتجاوز صافي الراتب أو يكون سالبًا'}
  </div>
  <small className="payroll-net-explanation">{cycleEdit.monthlyOnly&&<>القيم تقديرية حتى الحفظ؛ تُحدّث السلف والخصومات المعتمدة عند الحفظ، وتظهر النتيجة المحفوظة في سجل الرواتب. </>}يُحتسب الصافي تلقائيًا من الرواتب والإضافات والخصومات المدخلة. خصم الغياب يُحتسب تلقائياً من عدد أيام الغياب × (إجمالي الراتب ÷ عدد أيام الشهر الفعلي)، ولا تُحسب أيام الإجازة السنوية المدفوعة غياباً غير مدفوع.</small>
 </div>
 {!cycleEdit.readOnly&&cycleEditHandoffLocked&&<p role="alert">تعديل هذا الراتب مغلق الآن؛ حدّث السجل لمراجعة حالة الإرسال والصلاحيات.</p>}
 <div style={{display:'flex',gap:10}}>{!cycleEdit.readOnly&&<button className="primary" type="submit" disabled={saving||cycleEditHandoffLocked}>{cycleEdit.monthlyOnly?'حفظ المدخلات الشهرية':'حفظ ومراجعة بيانات الموظف'}</button>}<button type="button" disabled={saving} onClick={()=>setCycleEdit(null)}>{cycleEdit.readOnly?'إغلاق':'إلغاء'}</button></div></form></section></div>}
 {importRows&&<section className="panel import-panel"><h2>معاينة الاستيراد — {importRows.length} سجل</h2><p>يدعم XLSX بالقيم فقط أو CSV UTF-8 من Excel. لا تستورد بيانات حتى تضغط التأكيد.</p><div className="table-wrap"><table><thead><tr><th>الصف</th><th>الشركة</th><th>الاسم / الرقم</th><th>الملاحظة</th></tr></thead><tbody>{importRows.map((r,i)=><tr key={i}><td>{r.line}</td><td>{r.company}</td><td>{r.data.name} / {r.data.code}</td><td>{r.error||'بانتظار التحقق والحفظ'}</td></tr>)}</tbody></table></div><button className="primary" disabled={saving} onClick={confirmImport}>تأكيد الاستيراد</button><button disabled={saving} onClick={()=>setImportRows(null)}>إلغاء</button></section>}
{linkedEmployee&&['leave','advances','warnings','resignations','returns','terminations','leave_dues','settlements'].includes(module)&&<div className="panel" style={{padding:12,marginBottom:12,display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}><span>عرض السجلات المرتبطة بالموظف: <b>{linkedEmployee.name}</b></span><button type="button" onClick={()=>setLinkedEmployee(null)}>عرض جميع السجلات</button></div>}

{module==='advances'&&(()=>{
 const searchedEmployees=rows.filter(employee=>employee.module==='employees'&&!employee.data?._archived&&requestEmployeeMatchesCompany(employee,company,companies)).filter(employee=>{
  const source=[employee.data?.name,employee.data?.code,employee.code,employee.data?.identity,employee.data?.project_name,companyDisplayName(employeeSponsorshipCompany(employee,companies)),companyDisplayName(employee.company)].join(' ');
  return (!advanceProjectFilter||employee.data?.project_id===advanceProjectFilter)&&normalizeSearch(search).split(' ').filter(Boolean).every(word=>normalizeSearch(source).includes(word));
 }).sort((a,b)=>companyDisplayName(employeeSponsorshipCompany(a,companies)).localeCompare(companyDisplayName(employeeSponsorshipCompany(b,companies)),'ar')||String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'));
 const allAdvances=rows.filter(record=>record.module==='advances'&&!record.data?._deleted&&record.status!=='rejected');
 const allRepayments=rows.filter(record=>record.module==='repayments');
 const employeeAdvanceBalance=employee=>{
  const issued=allAdvances.filter(a=>advanceBelongsTo(a,employee)&&a.status==='paid'&&a.data?.paid_at);
  const ids=new Set(issued.map(a=>a.id));
  const totalIssued=issued.reduce((sum,a)=>sum+Number(a.data?.amount||0),0);
  const totalPaid=allRepayments.filter(p=>ids.has(p.data?.advance_id)&&!p.data?._deleted).reduce((sum,p)=>sum+Number(p.data?.amount||0),0);
  return Math.max(0,Math.round((totalIssued-totalPaid)*100)/100);
 };
 const employeesWithBalance=searchedEmployees.filter(e=>employeeAdvanceBalance(e)>0).length;
 const employeeLoans=e=>allAdvances.filter(a=>advanceBelongsTo(a,e));
 const employeePaid=e=>{const ids=new Set(employeeLoans(e).filter(a=>a.status==='paid'&&a.data?.paid_at).map(a=>a.id));return allRepayments.filter(p=>ids.has(p.data?.advance_id)&&!p.data?._deleted).reduce((n,p)=>n+Number(p.data?.amount||0),0)};
 const matchingEmployees=searchedEmployees.filter(e=>{
  const loans=employeeLoans(e),balance=employeeAdvanceBalance(e),paid=employeePaid(e),issued=loans.some(a=>a.status==='paid'&&a.data?.paid_at);
  return (advanceBalanceFilter==='all'||(advanceBalanceFilter==='outstanding'?balance>0:balance===0))&&(advanceStatusFilter==='all'||loans.some(a=>a.status===advanceStatusFilter))&&(advancePaymentFilter==='all'||(advancePaymentFilter==='full'?issued&&balance===0:advancePaymentFilter==='partial'?paid>0&&balance>0:issued&&paid===0&&balance>0));
 });
 const summaryLoans=allAdvances.filter(a=>requestMatchesCompany(a,company,requestRecordIndex,companies));
 const summaryIssued=summaryLoans.filter(a=>a.status==='paid'&&a.data?.paid_at);
 const summaryIds=new Set(summaryIssued.map(a=>a.id));
 const summaryPaid=allRepayments.filter(p=>summaryIds.has(p.data?.advance_id)&&!p.data?._deleted).reduce((n,p)=>n+Number(p.data?.amount||0),0);
 const summaryOutstanding=Math.max(0,Math.round((summaryIssued.reduce((n,a)=>n+Number(a.data?.amount||0),0)-summaryPaid)*100)/100);
 const balanceAvailable=permittedRead(user||{},'repayments')&&summaryLoans.every(a=>a.data?.employee_id&&a.data?.amount!==undefined);
 const costGroups=isRequestFinanceActor(user)&&permittedRead(user||{},'repayments')?advanceCostRegister(allAdvances,allRepayments,c=>user?.role==='admin'||scopeIncludes(user?.companies,c,canonicalCompany)).filter(g=>!company||g.company===company):null;
 const advanceEmployeeProjectIds=new Set(searchedEmployees.map(e=>e.data?.project_id).filter(Boolean));
 const projectOptions=rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&(!company||r.company===company||advanceEmployeeProjectIds.has(r.id)));
 const canCreate=permittedWrite(user||{},'advances');
 const canDelete=['admin','hr'].includes(user?.role)&&canCreate&&permission(user||{},'advances','edit');
 const canOpening=['admin','finance','hr'].includes(user?.role);
 return <section className="panel records advance-workspace" dir="rtl" aria-label="دليل الموظفين والسلف" style={{marginBottom:14}}>
  <div className="panel-head" style={{flexWrap:'wrap',gap:8}}><div><h2 style={{marginBottom:4}}>دليل الموظفين وإدارة السلف</h2><small>الموظفون حسب الشركة الكفيلة ضمن صلاحيتك — إضافة السلفة من سجل الموظف</small></div><span>{matchingEmployees.length} موظف · {company?companyDisplayName(company):'جميع الشركات'}</span></div>
  <div className="advance-kpis">{[['طلبات السلف',summaryLoans.length],['بانتظار الاعتماد',summaryLoans.filter(a=>!['paid','approved','finance_approved'].includes(a.status)).length],['بانتظار الصرف',summaryLoans.filter(a=>['approved','finance_approved'].includes(a.status)&&!a.data?.paid_at).length],['إجمالي السداد',balanceAvailable?money(summaryPaid)+' ر.س':'غير متاح'],['الرصيد المتبقي',balanceAvailable?money(summaryOutstanding)+' ر.س':'غير متاح'],['موظفون عليهم سلف',balanceAvailable?employeesWithBalance:'غير متاح']].map(([label,value])=><div className="advance-kpi" key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
  {costGroups&&<details style={{margin:'8px 0',padding:'8px 12px',background:'#f3f7f3',border:'1px solid #d4dfd5',borderRadius:8}}><summary style={{cursor:'pointer',fontWeight:600}}>تحميل السلف المصروفة حسب الشركة ومركز التكلفة ({costGroups.length})</summary><small>الأرصدة الحالية للسلف، منفصلة عن تكلفة أجور المسير وسندات الصرف الأصلية.</small><div className="table-wrap" style={{maxHeight:320,overflow:'auto'}}><table><thead><tr><th>الشركة المتحملة</th><th>مركز التكلفة</th><th>عدد السلف</th><th>الأصل (ر.س)</th><th>المسدد (ر.س)</th><th>المتبقي (ر.س)</th></tr></thead><tbody>{costGroups.map(g=>{const p=rows.find(r=>r.module==='projects'&&r.id===g.project_id&&r.company===g.company);return <tr key={g.company+'|'+g.project_id}><td>{companyDisplayName(g.company)}</td><td>{p?[p.data?.code||p.code,p.data?.name].filter(Boolean).join(' — '):[g.project_code,g.project_name].filter(Boolean).join(' — ')||'غير محدد'}</td><td>{g.count}</td><td>{money(g.principal/100)}</td><td>{money(g.repaid/100)}</td><td>{money(g.balance/100)}</td></tr>})}</tbody></table></div>{!costGroups.length&&<small>لا توجد سلف مصروفة ضمن هذه النتائج.</small>}</details>}
  <div className="advance-filterbar">
   <label>البحث الموحد<RegisterSearchInput key={module}  type="search" aria-label="بحث الموظفين والسلف" value={search} onCommit={setSearch} placeholder="الاسم، الرقم الوظيفي أو الإقامة"/></label>
   <label>المشروع<select value={advanceProjectFilter} onChange={e=>setAdvanceProjectFilter(e.target.value)}><option value="">جميع المشاريع</option>{projectOptions.map(p=><option key={p.id} value={p.id}>{p.data?.name||p.code}</option>)}</select></label>
   <label>حالة رصيد السلف<select disabled={!balanceAvailable} aria-label="تصفية الموظفين حسب رصيد السلف" value={advanceBalanceFilter} onChange={e=>setAdvanceBalanceFilter(e.target.value)}><option value="all">جميع الموظفين</option><option value="outstanding">عليهم سلف متبقية</option><option value="clear">ليس عليهم سلف متبقية</option></select></label>
   <label>حالة الطلب<select value={advanceStatusFilter} onChange={e=>setAdvanceStatusFilter(e.target.value)}><option value="all">جميع الحالات</option>{['draft','project_manager','projects_director','hr','approved','finance_approved','paid'].map(k=><option key={k} value={k}>{states[k]||k}</option>)}</select></label>
   <label>حالة السداد<select disabled={!balanceAvailable} value={advancePaymentFilter} onChange={e=>setAdvancePaymentFilter(e.target.value)}><option value="all">جميع الحالات</option><option value="full">مسدد بالكامل</option><option value="partial">مسدد جزئياً</option><option value="none">بدون سداد</option></select></label>
   <button type="button" onClick={()=>{setSearch('');setAdvanceBalanceFilter('all');setAdvanceProjectFilter('');setAdvanceStatusFilter('all');setAdvancePaymentFilter('all')}}>مسح الفلاتر</button>
  </div><div className="advance-results"><strong>{matchingEmployees.length} نتيجة</strong><small>الشركة من أعلى الصفحة · المؤشرات المالية حسب البيانات المتاحة لصلاحيتك</small></div>
  {!matchingEmployees.length?<div className="empty"><Users size={28}/><h3>{loading?'جارٍ تحميل الموظفين…':'لا يوجد موظفون مطابقون'}</h3><p>راجع اختيار الشركة أو نص البحث أو فلتر حالة السلف.</p></div>:
  <>
  <div dir="rtl" role="group" aria-label="التحريك الأفقي لجدول السلف" style={{position:'sticky',top:0,zIndex:5,display:'flex',alignItems:'center',gap:6,justifyContent:'flex-start',padding:'5px 10px',background:'#faf6ed',borderBottom:'1px solid #e4d6bd'}}>
   <span style={{fontSize:11,color:'#755f37',fontWeight:600}}>تحريك الجدول</span>
   <button type="button" aria-label="حرك جدول السلف يمينًا" title="يمين — عرض أعمدة الشركة والموظف" style={{padding:'4px 9px',minWidth:34,minHeight:27,borderRadius:6}} onClick={()=>advanceTableScrollRef.current?.scrollBy({left:480,behavior:'smooth'})}><span aria-hidden="true">▶</span> يمين</button>
   <button type="button" aria-label="حرك جدول السلف يسارًا" title="يسار — عرض أعمدة الأرصدة والإجراءات" style={{padding:'4px 9px',minWidth:34,minHeight:27,borderRadius:6}} onClick={()=>advanceTableScrollRef.current?.scrollBy({left:-480,behavior:'smooth'})}>يسار <span aria-hidden="true">◀</span></button>
   <small style={{fontSize:10,color:'#87745a'}}>يمكن التمرير بالسحب أيضًا</small>
  </div>
  <div className="table-wrap advance-directory-table" ref={advanceTableScrollRef} dir="rtl" style={{overflowX:'auto',scrollBehavior:'smooth',scrollbarGutter:'stable'}}><table className="employee-register">
   <thead><tr><th>الشركة</th><th>الرقم الوظيفي</th><th>اسم الموظف</th><th>المشروع</th><th>عدد السلف</th><th>إجمالي السلف المسجلة</th><th>قيد الاعتماد / مسودة</th><th>معتمد بانتظار الصرف</th><th>السلف المقيدة والمصروفة</th><th>السداد الافتتاحي</th><th>إجمالي السداد</th><th>المتبقي</th><th>حالة السلف</th><th>الإجراءات</th></tr></thead>
   <tbody>{matchingEmployees.map(employee=>{
    const loans=allAdvances.filter(advance=>advanceBelongsTo(advance,employee));
    const issued=loans.filter(advance=>advance.status==='paid'&&advance.data?.paid_at);
    const pendingDisbursement=loans.filter(advance=>['approved','finance_approved'].includes(advance.status)&&!advance.data?.paid_at);
    const sumAdvanceAmounts=list=>list.reduce((sum,advance)=>sum+Math.round(Number(advance.data?.amount||0)*100),0)/100;
    const totalRegistered=sumAdvanceAmounts(loans);
    const awaitingApproval=sumAdvanceAmounts(loans.filter(advance=>!['paid','approved','finance_approved'].includes(advance.status)));
    const pendingAmount=pendingDisbursement.reduce((sum,advance)=>sum+Math.round(Number(advance.data?.amount||0)*100),0)/100;
    const loanIds=new Set(issued.map(advance=>advance.id));
    const settled=allRepayments.filter(payment=>loanIds.has(payment.data?.advance_id)&&!payment.data?._deleted);
    const totalIssued=issued.reduce((sum,advance)=>sum+Number(advance.data?.amount||0),0);
    const totalPaid=settled.reduce((sum,payment)=>sum+Number(payment.data?.amount||0),0);
    const openingPaid=settled.filter(payment=>payment.data?._opening_balance===true).reduce((sum,payment)=>sum+Number(payment.data?.amount||0),0);
    const balance=employeeAdvanceBalance(employee);
    const drafts=loans.filter(advance=>advance.status==='draft');
    const project=rows.find(record=>record.module==='projects'&&record.id===employee.data?.project_id);
    return <tr key={employee.id}>
     <td><span className="company-tag">{companyDisplayName(employeeSponsorshipCompany(employee,companies))}</span>{employeeSponsorshipCompany(employee,companies)!==canonicalCompany(employee.company)&&<small style={{display:'block'}}>جهة السجل: {companyDisplayName(employee.company)}</small>}</td>
     <td>{employee.data?.code||employee.code||'—'}</td><td><strong>{employee.data?.name||'غير محدد'}</strong></td>
     <td>{project?.data?.name||employee.data?.project_name||'—'}</td>
     <td>{loans.length}{loans.some(a=>a.data?.advance_balance_transfer)&&<small style={{display:'block',color:'#496b52'}}>رصيد محوّل</small>}</td><td><strong>{money(totalRegistered)} ر.س</strong></td><td>{money(awaitingApproval)} ر.س</td><td><strong>{money(pendingAmount)} ر.س</strong>{pendingDisbursement.length>0&&<small style={{display:'block',color:'#936d2c'}}>بانتظار توثيق الصرف</small>}</td><td>{money(totalIssued)} ر.س</td><td>{money(openingPaid)} ر.س</td><td>{money(totalPaid)} ر.س</td><td><strong>{balanceAvailable?money(balance)+' ر.س':'—'}</strong></td><td><span className={"advance-state "+(balanceAvailable&&balance>0?"outstanding":"clear")}>{!balanceAvailable?"غير متاح":balance>0?"رصيد متبقٍ":issued.length?"مسدد بالكامل":loans.length?"طلبات مسجلة":"لا توجد سلف"}</span></td>

     <td style={{minWidth:350}}><div className="row-actions" style={{display:'flex',flexDirection:'row',gap:4,alignItems:'center',justifyContent:'flex-start',flexWrap:'nowrap',width:'max-content',whiteSpace:'nowrap'}}>
      {canCreate&&<button type="button" className="primary" style={{fontSize:11,padding:'5px 8px',minHeight:28}} onClick={()=>{setFormError('');setLinkedEmployee(null);setEdit({company:employee.company,requestCompanyFilter:employeeSponsorshipCompany(employee,companies),data:{employee_id:employee.id,amount:'0',date:saudiDate(),installments:'1',first_month:saudiDate().slice(0,7),notes:''}})}}>+ إضافة</button>}
      <button type="button" style={{fontSize:11,padding:'5px 8px',minHeight:28}} onClick={()=>setAdvanceManager({id:employee.id,mode:'view'})}>عرض</button>
      <button type="button" style={{fontSize:11,padding:'5px 8px',minHeight:28}} onClick={()=>setAdvanceManager({id:employee.id,mode:'edit'})}>تعديل</button>
      <button type="button" className="danger-action" style={{fontSize:11,padding:'5px 8px',minHeight:28}} onClick={()=>setAdvanceManager({id:employee.id,mode:'delete'})}>حذف</button>
      <button type="button" style={{fontSize:11,padding:'5px 8px',minHeight:28}} onClick={()=>{
       if(!canOpening){notify('تسجيل سداد افتتاحي يتطلب صلاحية المدير العام أو المالية أو شؤون الموظفين');return;}
       setOpeningForm({employeeId:employee.id,amount:'',date:saudiDate(),reference:'',balance});
      }}>سداد افتتاحي</button>
     </div></td>
    </tr>;
   })}</tbody>
  </table></div></>}
  <details className="advance-help"><summary>تعليمات احتساب الأرصدة والسداد</summary><div className="footnote" style={{padding:'9px 14px'}}>إجمالي السلف المسجلة يشمل المسودات والطلبات قيد الاعتماد والمعتمدة والمصروفة، ويستبعد المحذوفة والمرفوضة. يستطيع المدير العام والمالي تعديل السلفة بعد الاعتماد، وتصحيح أصل المصروفة بتسوية موثقة. الرصيد المحوّل يُعرض على الشركة المستفيدة دون تكرار، وسند الصرف والسداد السابق يبقيان محفوظين. السداد الافتتاحي إجراء مالي موثق بمرجع وتاريخ، ويُخصم من السلف المعتمدة الأقدم. إجمالي السداد يشمل السداد الافتتاحي والسدادات الأخرى مرة واحدة. الرصيد المتبقي = السلف المقيدة والمصروفة − السدادات الفعلية؛ المعتمد بانتظار الصرف يظهر منفصلًا ولا يدخل جدول خصم الرواتب حتى يوثق المعتمد صرفه.</div></details>
 </section>;
})()}



{module==='advances'&&permittedRead(user||{},'repayments')&&(()=>{
 const repayments=rows.filter(r=>r.module==='repayments'&&!r.data?._deleted&&requestMatchesCompany(r,company,requestRecordIndex,companies)).sort((a,b)=>String(b.data?.date||b.created_at||'').localeCompare(String(a.data?.date||a.created_at||'')));
 const advancesById=new Map(rows.filter(r=>r.module==='advances').map(r=>[r.id,r]));
 const employeesById=new Map(rows.filter(r=>r.module==='employees').map(r=>[r.id,r]));
 const completed=repayments.reduce((n,r)=>n+Number(r.data?.amount||0),0);
 const printRepayments=()=>{
  const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const tr=(r,i)=>{
   const loan=advancesById.get(r.data?.advance_id);
   const employee=employeesById.get(loan?.data?.employee_id||r.data?._opening_employee_id||r.data?.employee_id);
   const cells=[i+1,employee?.data?.name||'—',companyDisplayName(requestDisplayCompany(r,requestRecordIndex,companies))+' / القيد: '+companyDisplayName(r.company),r.data?.date||'—',r.data?.code||r.code||'—',money(r.data?.amount),r.data?.method==='payroll'?'خصم مسير':r.data?.method==='bank'?'تحويل بنكي':'سداد نقدي / آخر',r.data?.payroll_month||'—'];
   return '<tr>'+cells.map(v=>'<td>'+safe(v)+'</td>').join('')+'</tr>';
  };
  const title=company?companyOfficialName(company,rows):'جميع الشركات';
  const html='<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>سجل سداد السلف</title><style>@page{size:A4 landscape;margin:12mm}body{font-family:Tajawal,Tahoma,Arial,sans-serif;direction:rtl;color:#26342d}header{text-align:center;border-bottom:3px solid #b3944d;padding-bottom:10px;margin-bottom:14px}h1{font-size:20px;margin:5px}p{font-size:12px}table{border-collapse:collapse;width:100%;font-size:10px}th,td{border:1px solid #d9d0bf;padding:6px;text-align:right}th{background:#eee1c7}tbody tr:nth-child(even){background:#fbf7f0}.foot{margin-top:15px;border-top:1px solid #ccc;padding-top:10px;font-size:11px}button{margin:12px;padding:8px;background:#b2934c;border:0}@media print{button{display:none}}</style></head><body><header><h1>'+safe(title)+'</h1><h2>سجل سداد السلف</h2><p>تاريخ الطباعة: '+safe(new Date().toLocaleString('ar-SA'))+' · السجلات: '+repayments.length+' · إجمالي السداد: '+safe(money(completed))+' ريال</p></header><table><thead><tr>'+['م','الموظف','الشركة','تاريخ السداد','المرجع','المبلغ','الطريقة','شهر المسير'].map(v=>'<th>'+safe(v)+'</th>').join('')+'</tr></thead><tbody>'+repayments.map(tr).join('')+'</tbody></table><div class="foot">سجل صادر من منصة شؤون الموظفين؛ يرجى مطابقة السدادات بالمستندات والرواتب المصروفة. لا يعد السجل بحد ذاته إثبات تحويل بنكي.</div><button onclick="window.print()">طباعة / حفظ PDF</button></body></html>';
  const w=window.open('','_blank');if(!w){notify('اسمح بالنوافذ المنبثقة لطباعة سجل السداد');return;}w.document.open();w.document.write(html);w.document.close();installSinglePagePrint(w,{landscape:true});
 };
 return <details className="panel" dir="rtl" style={{marginBottom:12,padding:'8px 12px'}} open={false}>
  <summary style={{cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8,padding:'6px 3px'}}>
   <strong>سجل سداد السلف — داخل ملف السلف</strong>
   <small>{repayments.length} عملية · إجمالي السداد {money(completed)} ر.س</small>
  </summary>
  <p style={{fontSize:12,margin:'8px 0'}}>جميع القيود محفوظة في قاعدة بيانات السداد الأصلية. لإضافة سداد جديد اختر الموظف ثم «عرض السلف ← سداد / السجل»؛ والسداد الافتتاحي من صف الموظف. لا يتم تعديل السداد المقفل المرتبط بمسير مصروف.</p>
  {!repayments.length?<div className="empty" style={{padding:14}}>لا توجد قيود سداد في نطاق الشركة المختارة.</div>:<div className="table-wrap" style={{maxHeight:440,overflow:'auto'}}><table><thead><tr><th>الموظف</th><th>الشركة</th><th>التاريخ</th><th>المرجع</th><th>المبلغ (ر.س)</th><th>الطريقة</th><th>المسير</th><th>السلفة المرتبطة</th></tr></thead><tbody>
  {repayments.map(payment=>{const loan=advancesById.get(payment.data?.advance_id);const employee=employeesById.get(loan?.data?.employee_id||payment.data?._opening_employee_id||payment.data?.employee_id);return <tr key={payment.id}>
  <td>{employee?.data?.name||'—'}</td><td>{companyDisplayName(requestDisplayCompany(payment,requestRecordIndex,companies))}{requestDisplayCompany(payment,requestRecordIndex,companies)!==canonicalCompany(payment.company)&&<small style={{display:'block'}}>جهة القيد: {companyDisplayName(payment.company)}</small>}</td><td>{payment.data?.date||payment.created_at?.slice(0,10)||'—'}</td><td>{payment.data?.code||payment.code||'—'}</td><td>{money(payment.data?.amount)}</td><td>{payment.data?.method==='payroll'?'خصم مسير':payment.data?.method==='bank'?'تحويل بنكي':payment.data?.method==='cash'?'نقدًا':payment.data?.method||'—'}</td><td>{payment.data?.payroll_month||'—'}</td>
  <td>{loan&&employee?<button type="button" onClick={()=>setAdvanceManager({id:employee.id,mode:'view'})}>عرض السلفة</button>:<span>{payment.data?._opening_reference?'سداد افتتاحي':'—'}</span>}</td>
  </tr>})}
  </tbody></table></div>}
  <div className="row-actions" style={{display:'flex',gap:7,flexWrap:'wrap',marginTop:9}}>
   <button type="button" onClick={printRepayments}>طباعة سجل السداد المعروض</button>
   {permittedWrite(user||{},'repayments')&&<small>تسجيل السداد وصلاحياته المالية تعمل من أزرار السلفة المرتبطة، دون إنشاء تبويب منفصل.</small>}
  </div>
 </details>;
})()}

{module==='advances'&&advanceManager&&(()=>{
 const employee=rows.find(r=>r.module==='employees'&&r.id===advanceManager.id);
 const employeeLoans=rows.filter(r=>r.module==='advances'&&advanceBelongsTo(r,employee)&&!r.data?._deleted).sort((a,b)=>String(b.data?.date||b.created_at).localeCompare(String(a.data?.date||a.created_at)));
 const canCreateLoan=!!employee&&!employee.data?._archived&&permittedWrite(user||{},'advances');
 const canChange=permittedWrite(user||{},'advances')&&permission(user||{},'advances','edit');
 const canRemove=canChange&&['admin','hr'].includes(user?.role);
 const openNewEmployeeLoan=()=>{if(!canCreateLoan)return;setFormError('');setAdvanceManager(null);setLinkedEmployee(null);setEdit({company:employee.company,data:{employee_id:employee.id,amount:'0',date:saudiDate(),installments:'1',first_month:saudiDate().slice(0,7),notes:''}});};
 const canAmendLoan=loan=>loan.status==='draft'||(user?.role==='admin'&&loan.status!=='paid');
 const canCorrectLoan=loan=>canChange&&isRequestFinanceActor(user)&&['paid','approved','finance_approved'].includes(loan.status);
 const visibleLoans=advanceManager.mode==='delete'?employeeLoans.filter(canAmendLoan):employeeLoans;
 const readRepayments=permittedRead(user||{},'repayments');
 const paidFor=loan=>rows.filter(r=>r.module==='repayments'&&r.data?.advance_id===loan.id&&!r.data?._deleted).reduce((sum,r)=>sum+Math.round(Number(r.data?.amount||0)*100),0)/100;
 return <div className="modal-backdrop" onClick={()=>setAdvanceManager(null)}><section className="modal" role="dialog" aria-modal="true" dir="rtl" aria-label="إدارة سلف الموظف" onClick={e=>e.stopPropagation()} style={{maxWidth:760,width:'min(94vw,760px)',maxHeight:'85vh',overflowY:'auto'}}>
  <div className="modal-head"><div><h2>إدارة سلف الموظف — {employee?.data?.name||'الموظف'}</h2><small>{companyDisplayName(employee?.company||'')} · {employee?.data?.code||''} · {employeeLoans.filter(r=>r.status!=='rejected').length} سلفة · إجمالي المسجلة {money(employeeLoans.filter(r=>r.status!=='rejected').reduce((sum,r)=>sum+Math.round(Number(r.data?.amount||0)*100),0)/100)} ر.س</small></div><button type="button" onClick={()=>setAdvanceManager(null)} aria-label="إغلاق"><X/></button></div>
  <div className="row-actions" style={{display:'flex',flexDirection:'row',gap:6,flexWrap:'wrap',marginBottom:12}}>
   {[['view','عرض السلف'],['edit','تعديل السلف'],['delete','حذف السلف']].map(([mode,label])=><button key={mode} type="button" className={advanceManager.mode===mode?'primary':''} onClick={()=>setAdvanceManager({...advanceManager,mode})}>{label}</button>)}
   <button type="button" disabled={loading||saving} onClick={()=>refresh()}>{loading?'جارٍ تحديث السلف…':'تحديث السجل'}</button>
  </div>
  {!visibleLoans.length?<div className="empty"><p>{advanceManager.mode==='delete'?'لا توجد سلف قابلة للحذف ضمن صلاحياتك. السلف المصروفة تتطلب تسوية مالية.':'لا توجد سلفة مسجلة لهذا الموظف للتعديل.'}</p>{advanceManager.mode!=='delete'&&canCreateLoan&&<><p>يمكنك تسجيل سلفة جديدة مرتبطة بالموظف ثم حفظها وإكمال اعتمادها حسب مسار الصلاحيات.</p><button type="button" className="primary" disabled={saving||loading} onClick={openNewEmployeeLoan}>+ إضافة سلفة للموظف</button></>}</div>:
   <div className="table-wrap"><table><thead><tr><th>التاريخ</th><th>أصل السلفة</th><th>المسدد فعليًا</th><th>الرصيد المتبقي</th><th>شركة / مركز تحميل السلفة</th><th>حالة السلفة</th><th>الإجراء</th></tr></thead><tbody>{visibleLoans.map(loan=><tr key={loan.id}><td>{loan.data?.date||'—'}</td><td>{money(loan.data?.amount)} ر.س{loan.data?.advance_balance_transfer&&<small style={{display:'block',color:'#496b52'}}>رصيد محوّل من {companyDisplayName(loan.company)} · {money(loan.data.advance_balance_transfer.transferred_balance)} ر.س عند النقل</small>}</td><td>{readRepayments&&loan.status==='paid'?money(paidFor(loan))+' ر.س':'—'}</td><td>{readRepayments&&loan.status==='paid'?money(Math.max(0,Number(loan.data.amount||0)-paidFor(loan)))+' ر.س':'—'}</td><td>{(()=>{const a=advanceCostAllocation(loan),p=rows.find(r=>r.module==='projects'&&r.id===a.project_id&&r.company===a.company);return <>{companyDisplayName(a.company)}<small style={{display:'block'}}>{p?[p.data?.code||p.code,p.data?.name].filter(Boolean).join(' — '):[a.project_code,a.project_name].filter(Boolean).join(' — ')||'غير محدد'}</small></>})()}</td><td>{states[loan.status]||loan.status}</td><td><div className="row-actions" style={{display:'flex',gap:6,flexWrap:'nowrap'}}>
    <button type="button" onClick={()=>{setAdvanceManager(null);setLinkedEmployee(null);setEdit({...loan,data:{...loan.data}})}}>{!canCorrectLoan(loan)&&canAmendLoan(loan)&&canChange?'تعديل':'عرض'}</button>
    {canCorrectLoan(loan)&&<button type="button" onClick={()=>{setAdvanceManager(null);setSchedulePanel({id:loan.id,kind:'amend_principal',amount:String(loan.data.amount),mode:loan.data?.schedule_mode||'auto',month:saudiDate().slice(0,7),reason:'',settlement_reference:''})}}>تعديل أصل السلفة</button>}
    {canAmendLoan(loan)&&canRemove&&<button type="button" className="danger-action" disabled={saving} onClick={async()=>{await deleteDraftRequest(loan);setAdvanceManager(null);}}>حذف</button>}
    {['paid','approved','finance_approved'].includes(loan.status)&&<button type="button" onClick={()=>{setAdvanceManager(null);setSchedulePanel({id:loan.id,mode:loan.data?.schedule_mode||'auto',kind:isRequestFinanceActor(user)?'set_amount':'set_mode',month:saudiDate().slice(0,7)})}}>الجدولة / التأجيل</button>}
 {['approved','finance_approved'].includes(loan.status)&&isRequestFinanceActor(user)&&<button type="button" className="primary" disabled={saving} onClick={async()=>{await gmFinalizeAdvance(loan);setAdvanceManager(null);}}>اعتماد الصرف وربطه بالرواتب</button>}
    {loan.status==='paid'&&<small>سلفة مقيدة في حساب الموظف · الخصم الشهري {money(loan.data?.monthly_deduction||loan.data?.installment_amount||0)} ر.س · بدء الجدولة {loan.data?.first_month||'—'}</small>}
    {loan.status==='paid'&&<button type="button" onClick={()=>{setAdvanceManager(null);setLinkedFinance({kind:'repayments',parentId:loan.id,amount:'',date:saudiDate(),reference:'',method:'cash',travel_amount:'0',other_amount:'0',deductions:'0',notes:''})}}>سداد / السجل</button>}
    {!canAmendLoan(loan)&&!canCorrectLoan(loan)&&<small>يتطلب صلاحية المدير العام أو المالي وتسوية موثقة</small>}
   </div></td></tr>)}</tbody></table></div>}
  {advanceManager.mode==='delete'&&!canRemove&&<p className="footnote">حذف المسودات يتطلب صلاحية المدير العام أو شؤون الموظفين وصلاحية التعديل.</p>}
 </section></div>;
})()}

{module==='advances'&&schedulePanel&&(()=>{
 const loan=rows.find(r=>r.module==='advances'&&r.id===schedulePanel.id);
 if(!loan)return null;
 const currentMonth=saudiDate().slice(0,7);
 const skipped=Array.isArray(loan.data?.deferred_months)?loan.data.deferred_months:[];
 const canSeeRepayments=permittedRead(user||{},'repayments');
 const actualRepaid=canSeeRepayments?rows.filter(r=>r.module==='repayments'&&r.data?.advance_id===loan.id&&!r.data?._deleted).reduce((n,r)=>n+Math.round(Number(r.data?.amount||0)*100),0)/100:null;
 const balance=actualRepaid===null?null:Math.max(0,Number(loan.data.amount||0)-actualRepaid);
 const canConfigure=isRequestFinanceActor(user)&&permission(user||{},'advances','edit');
 const cost=advanceCostAllocation(loan);
 const costCompany=schedulePanel.cost_company??cost.company,costProject=schedulePanel.cost_project_id??cost.project_id;
 const costCompanies=companies.filter(c=>user?.role==='admin'||scopeIncludes(user?.companies,c,canonicalCompany));
 const costProjects=rows.filter(r=>r.module==='projects'&&r.company===costCompany&&!r.data?._deleted&&!r.data?._archived).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'));
 const costProjectText=rows.find(r=>r.module==='projects'&&r.id===cost.project_id&&r.company===cost.company);
 const close=()=>setSchedulePanel(null);
 return <div className="modal-backdrop" onClick={()=>!saving&&close()}>
 <section className="modal" dir="rtl" role="dialog" aria-modal="true" aria-label="جدولة وتقسيط السلفة" onClick={e=>e.stopPropagation()} style={{width:'min(94vw,590px)',maxHeight:'85vh',overflow:'auto'}}>
 <div className="modal-head"><div><h2>{schedulePanel.kind==='change_cost_allocation'?'تغيير شركة تحميل السلفة':schedulePanel.kind==='amend_principal'?'تصحيح أصل السلفة':'جدولة أقساط السلفة وتأجيلها'}</h2><small>قيمة السلفة: {money(loan.data.amount)} ر.س · {balance===null?'':('متبقي '+money(balance)+' ر.س · ')}{loan.data.remaining_installments??loan.data.installments??'—'} قسط متبقٍ/مقدر · أول قسط: {loan.data.first_month||'—'}</small></div><button type="button" onClick={close} disabled={saving} aria-label="إغلاق"><X/></button></div>
 <p>الاستقطاع الشهري المعتمد: <strong>{money(loan.data.monthly_deduction||loan.data.installment_amount)} ر.س</strong> · الترحيل الشهري إلى مسير الرواتب يعتمد على حالة صرف السلفة والرصيد المتبقي.</p>
 <div style={{background:'#edf4ef',border:'1px solid #d0ded4',borderRadius:8,padding:9,margin:'8px 0'}}><small>شركة التحميل الحالية</small><strong style={{display:'block'}}>{companyDisplayName(cost.company)}</strong><small>مركز التكلفة: {costProjectText?[(costProjectText.data?.code||costProjectText.code),costProjectText.data?.name].filter(Boolean).join(' — '):[cost.project_code,cost.project_name].filter(Boolean).join(' — ')||'غير محدد'} · شركة السند الأصلي: {companyDisplayName(loan.company)}</small></div>
 {!!skipped.length&&<p style={{fontSize:12}}>الأشهر المؤجلة: <strong>{skipped.join('، ')}</strong></p>}
 {!canConfigure&&<p className="review-warning-box">تعديل مبلغ السلفة والجدولة متاح للمدير العام والمدير المالي حسب الصلاحية.</p>}
 <form style={{display:'grid',gap:11}} onSubmit={async e=>{
  e.preventDefault();if(!canConfigure)return;
  const request={action:'configure_advance_schedule',module:'advances',id:loan.id,revision:loan.revision,kind:schedulePanel.kind,month:schedulePanel.month,schedule_mode:schedulePanel.mode,monthly_deduction:schedulePanel.monthly_deduction??loan.data.monthly_deduction??loan.data.installment_amount,amount:schedulePanel.amount??loan.data.amount,reason:schedulePanel.reason,settlement_reference:schedulePanel.settlement_reference,cost_company:costCompany,cost_project_id:costProject};
  if(saving)return;
  if(!window.confirm(schedulePanel.kind==='change_cost_allocation'?'تأكيد تغيير شركة ومركز تحميل السلفة؟ لن تتغير جهة صرف السند الأصلي أو استقطاع الموظف.':schedulePanel.kind==='set_amount'?'تأكيد تعديل القسط؟ سيتم تحديث المسير المفتوح القابل للتعديل، دون المسيرات المعتمدة أو المصروفة.':schedulePanel.kind==='amend_principal'?'تأكيد تصحيح أصل السلفة وحفظ التسوية؟':'تأكيد تحديث جدول السلفة؟'))return;
  setSaving(true);
  try{const result=await post(request);
   if(!result.unchanged){
    const updated=result.records?.find(r=>r.id===loan.id&&r.module==='advances'&&Number(r.revision)===Number(loan.revision)+1);
    if(updated&&result.records.length===1+(result.synced_months?.length||0)){
     ++refreshGeneration.current;workspaceSyncToken.current=null;
     setRows(previous=>mergeFinanceScheduleRecords(previous,result.records));setLastSync(new Date().toISOString());
    }else await refresh(false,true);
    try{localStorage.setItem('maskan:payroll-changed',String(Date.now())+Math.random())}catch{}
   }
   close();notify((result.unchanged?'لم يطرأ تغيير على السلفة. ':schedulePanel.kind==='change_cost_allocation'?'تم حفظ شركة ومركز تحميل السلفة. ':schedulePanel.kind==='amend_principal'?'تم حفظ تصحيح أصل السلفة. ':'تم تحديث جدولة السلفة. ')+(result.synced_months?.length?'تم تحديث المسير: '+result.synced_months.join('، ')+'. ':'')+(result.locked_months?.length?'مسيرات معتمدة لم تُعدل: '+result.locked_months.join('، ')+'. ':'')+'راجع مسير الرواتب قبل الاعتماد.')}catch(err){notify(err.message||'تعذر حفظ جدول السلفة')}finally{setSaving(false)}
 }}>
 {!['amend_principal','change_cost_allocation'].includes(schedulePanel.kind)&&<label>طريقة التحصيل<select disabled={!canConfigure||saving} value={schedulePanel.mode} onChange={e=>setSchedulePanel(p=>({...p,mode:e.target.value,kind:'set_mode'}))}><option value="auto">خصم تلقائي من مسير الرواتب</option><option value="manual">سداد يدوي — دون خصم تلقائي</option></select></label>}
 <label>الإجراء<select disabled={!canConfigure||saving} value={schedulePanel.kind} onChange={e=>{const kind=e.target.value;setSchedulePanel(p=>({...p,kind,amount:String(loan.data.amount),reason:'',settlement_reference:'',monthly_deduction:loan.data.monthly_deduction??loan.data.installment_amount??''}));}}><option value="set_mode">تغيير طريقة التحصيل</option>{canConfigure&&<><option value="set_amount">تعديل مبلغ الاستقطاع الشهري</option><option value="amend_principal">تعديل أصل مبلغ السلفة</option><option value="change_cost_allocation">تغيير الشركة ومركز التكلفة للسلفة</option></>}<option value="defer_installment">تأجيل قسط شهر واحد</option><option value="defer_loan">تأجيل السلفة بالكامل حتى نهاية الشهر المحدد</option><option value="resume">إلغاء التأجيل للأشهر من الحالي إلى المحدد</option></select></label>
 {!['set_mode','set_amount','amend_principal','change_cost_allocation'].includes(schedulePanel.kind)&&<label>الشهر المستهدف<input type="month" required min={currentMonth} value={schedulePanel.month} onChange={e=>setSchedulePanel(p=>({...p,month:e.target.value}))}/></label>}
 {schedulePanel.kind==='set_amount'&&canConfigure&&<label>مبلغ الاستقطاع الشهري الجديد (ريال سعودي)<input type="number" min="0.01" max={Number(loan.data.amount||0)} step="0.01" required value={schedulePanel.monthly_deduction??loan.data.monthly_deduction??loan.data.installment_amount??''} onChange={e=>setSchedulePanel(p=>({...p,monthly_deduction:e.target.value}))}/></label>}
 {schedulePanel.kind==='amend_principal'&&canConfigure&&<><label>أصل السلفة المصحح (ريال)<input type="number" min="0.01" step="0.01" required value={schedulePanel.amount??String(loan.data.amount)} onChange={e=>setSchedulePanel(p=>({...p,amount:e.target.value}))}/></label>{loan.status==='paid'&&<label>مرجع التسوية المالية الموثقة (إلزامي)<input required minLength={3} maxLength={120} value={schedulePanel.settlement_reference||''} onChange={e=>setSchedulePanel(p=>({...p,settlement_reference:e.target.value}))}/></label>}<small>سند الصرف الأصلي والسدادات السابقة لا تتغير. يحفظ فرق التصحيح ومرجعه في سجل التدقيق.</small></>}
 {schedulePanel.kind==='change_cost_allocation'&&canConfigure&&<><label>الشركة المتحملة للسلفة<select required disabled={saving} value={costCompany} onChange={e=>setSchedulePanel(p=>({...p,cost_company:e.target.value,cost_project_id:''}))}><option value="">اختر الشركة</option>{costCompanies.map(c=><option key={c} value={c}>{companyDisplayName(c)}</option>)}</select></label><label>مركز التكلفة<select required disabled={saving} value={costProject} onChange={e=>setSchedulePanel(p=>({...p,cost_project_id:e.target.value}))}><option value="">اختر مركز التكلفة</option>{costProjects.map(p=><option key={p.id} value={p.id}>{[p.data?.code||p.code,p.data?.name].filter(Boolean).join(' — ')}</option>)}</select></label>{!costProjects.length&&<small role="status">لا توجد مراكز تكلفة نشطة متاحة لهذه الشركة.</small>}<label>مرجع التسوية المالية (إلزامي)<input required minLength={3} maxLength={120} value={schedulePanel.settlement_reference||''} onChange={e=>setSchedulePanel(p=>({...p,settlement_reference:e.target.value}))}/></label><small>التعديل يغيّر جهة تحميل السلفة الحالية فقط. تبقى مبالغ الصرف والسدادات والخصم من راتب الموظف دون تغيير.</small></>}
 {['set_amount','amend_principal','change_cost_allocation'].includes(schedulePanel.kind)&&<label>سبب التعديل (إلزامي)<textarea required minLength={3} maxLength={500} value={schedulePanel.reason||''} onChange={e=>setSchedulePanel(p=>({...p,reason:e.target.value}))}/></label>}
 {schedulePanel.kind!=='change_cost_allocation'&&<small>المسير المفتوح القابل للتعديل يُعاد للمراجعة. إذا تأثر راتب مرسل أو معتمد، يجب إعادته للمراجعة أو تعديل الجدولة من نافذة المالية؛ الصرف السابق محمي.</small>}
 <div className="row-actions" style={{display:'flex',gap:8}}><button type="submit" className="primary" disabled={saving||!canConfigure||schedulePanel.kind==='change_cost_allocation'&&(!costCompanies.includes(costCompany)||!costProjects.some(p=>p.id===costProject))}>{saving?'جارٍ الحفظ…':schedulePanel.kind==='change_cost_allocation'?'حفظ تحميل السلفة':schedulePanel.kind==='amend_principal'?(loan.status==='paid'?'حفظ التسوية المالية':'حفظ تصحيح مبلغ السلفة'):'حفظ الجدولة'}</button><button type="button" disabled={saving} onClick={close}>إغلاق</button></div>
 </form>
 </section></div>;
})()}

{module==='advances'&&openingForm&&(()=>{
 const employee=rows.find(r=>r.module==='employees'&&r.id===openingForm.employeeId);
 const loans=rows.filter(r=>r.module==='advances'&&advanceBelongsTo(r,employee)&&['approved','paid'].includes(r.status));
 const loanIds=new Set(loans.map(r=>r.id));
 const repaid=rows.filter(r=>r.module==='repayments'&&loanIds.has(r.data?.advance_id)&&!r.data?._deleted).reduce((sum,r)=>sum+Number(r.data?.amount||0),0);
 const available=Math.max(0,Math.round((loans.reduce((sum,r)=>sum+Number(r.data?.amount||0),0)-repaid)*100)/100);
 const canOpening=['admin','finance','hr'].includes(user?.role);
 return <div className="modal-backdrop" onClick={()=>!saving&&setOpeningForm(null)}><section className="modal" role="dialog" aria-modal="true" dir="rtl" aria-label="تسجيل سداد افتتاحي" onClick={e=>e.stopPropagation()} style={{width:'min(94vw,500px)',maxHeight:'88vh',overflowY:'auto'}}>
  <div className="modal-head"><div><h2>تسجيل سداد افتتاحي</h2><small>{employee?.data?.name||'الموظف'} · {companyDisplayName(employee?.company||'')}</small></div><button type="button" disabled={saving} onClick={()=>setOpeningForm(null)} aria-label="إغلاق"><X/></button></div>
  <p>المتبقي من السلف المعتمدة أو المصروفة: <b>{money(available)} ر.س</b></p>
  {available<=0&&<p className="review-warning-box">لا توجد سلف معتمدة برصيد قائم. السلف المسودة أو الجاري اعتمادها لا تدخل في الأرصدة المالية، ويجب اعتماد السلفة أولًا أو تسجيل الرصيد التاريخي في سجلات السلف قبل إثبات سداده.</p>}
  {!canOpening&&<p className="review-warning-box">هذا الإجراء يتطلب صلاحية المدير العام أو شؤون الموظفين أو المالية.</p>}
  <form onSubmit={async e=>{
   e.preventDefault();if(!canOpening)return notify('لا توجد صلاحية لتسجيل السداد الافتتاحي');
   const amount=Number(openingForm.amount),reference=String(openingForm.reference||'').trim();
   if(!Number.isFinite(amount)||amount<=0||Math.round(amount*100)>Math.round(available*100)||Math.abs(amount*100-Math.round(amount*100))>0.000001)return notify('المبلغ غير صحيح أو يتجاوز الرصيد المستحق');
   if(!/^\d{4}-\d{2}-\d{2}$/.test(openingForm.date)||openingForm.date>saudiDate())return notify('تاريخ السداد غير صحيح');
   if(reference.length<3)return notify('أدخل مرجعًا لا يقل عن ثلاثة أحرف');
   if(!window.confirm('تأكيد تسجيل سداد تاريخي بمبلغ '+money(amount)+' ر.س؟ سيتم خصمه من أقدم السلف المعتمدة وتوثيق العملية.'))return;
   setSaving(true);
   try{await post({action:'record_opening_advance_repayment',module:'repayments',company:employee.company,employee_id:employee.id,amount,date:openingForm.date,reference});setOpeningForm(null);await refresh();notify('تم تسجيل السداد وتحديث إجمالي المتبقي بنجاح');}
   catch(error){notify(error.message||'تعذر حفظ السداد الافتتاحي');}finally{setSaving(false);}
  }} style={{display:'grid',gap:12}}>
   <label>المبلغ المسدد سابقًا (ر.س)<input type="number" min="0.01" step="0.01" max={available||undefined} required value={openingForm.amount} onChange={e=>setOpeningForm(p=>({...p,amount:e.target.value}))} placeholder="0.00"/></label>
   <label>تاريخ السداد<input type="date" required max={saudiDate()} value={openingForm.date} onChange={e=>setOpeningForm(p=>({...p,date:e.target.value}))}/></label>
   <label>المرجع / مستند الإثبات<input type="text" minLength={3} maxLength={120} required value={openingForm.reference} onChange={e=>setOpeningForm(p=>({...p,reference:e.target.value}))} placeholder="مرجع كشف السلف السابق"/></label>
   <small>يُوزّع السداد على أقدم السلف المعتمدة، ولا يتم تنفيذ أي صرف أو تحويل بنكي.</small>
   <div className="row-actions" style={{display:'flex',flexDirection:'row',gap:8}}><button type="submit" className="primary" disabled={saving||!canOpening||available<=0}>حفظ السداد</button><button type="button" disabled={saving} onClick={()=>setOpeningForm(null)}>إلغاء</button></div>
  </form>
 </section></div>;
})()}


{returnedBalanceReview&&canPrepareLeaveDues&&<ReturnedLeaveSettlementReview key={returnedBalanceReview.row.id+':'+returnedBalanceReview.row.revision} row={returnedBalanceReview.row} parent={returnedBalanceReview.parent} employeeName={returnedBalanceReview.employeeName} saving={saving} onClose={()=>setReturnedBalanceReview(null)} onSubmit={async payload=>{
 if(saving||!canPrepareLeaveDues)return;
 const review=returnedBalanceReview,{net:previewNet,entitlement_rounding,...changes}=payload;
 setSaving(true);try{const result=await post({action:'prepare_leave_balance_settlement',module:'leave',id:review.parent.id,revision:review.parent.revision,...changes});setReturnedBalanceReview(null);await refresh();notify('تم اعتماد إعادة إحالة البيان '+(result.document_no||review.row.data.document_no)+' إلى المالية بمبلغ '+money(result.net)+' ر.س؛ لم يتم الصرف.')}catch(err){notify(err.message||'تعذرت إعادة الإحالة؛ حدّث الصفحة وراجع السبب')}finally{setSaving(false)}
 }}/>}

{financeDuesEdit&&canEditFinanceDues(financeDuesEdit)&&<FinanceLeaveDuesEdit key={financeDuesEdit.id+':'+financeDuesEdit.revision} row={financeDuesEdit} employeeName={leaveFinanceDetails(financeDuesEdit).employeeName} saving={saving} onClose={()=>setFinanceDuesEdit(null)} onSave={async(changes,note)=>{
 if(saving||!canEditFinanceDues(financeDuesEdit))return;
 const record=financeDuesEdit;
 setSaving(true);try{const result=await post({action:'leave_dues_workflow',module:'leave_dues',id:record.id,revision:record.revision,decision:'finance_edit',changes,note});setFinanceDuesEdit(null);await refresh();notify('تم حفظ تعديل نفس البيان بمبلغ '+money(result.net)+' ر.س — بانتظار تعميد المالية');}catch(err){notify(err.message||'تعذر حفظ التعديل المالي')}finally{setSaving(false)}
 }}/>}

{linkedFinance&&(()=>{
 const isRepayment=linkedFinance.kind==='repayments';
 const parent=rows.find(r=>r.id===linkedFinance.parentId&&r.module===(isRepayment?'advances':'leave'));
 if(!parent)return null;
 const related=rows.filter(r=>r.module===linkedFinance.kind&&(isRepayment||r.company===parent.company)&&!r.data?._deleted&&r.data?.[isRepayment?'advance_id':'leave_id']===parent.id);
 const employee=rows.find(r=>r.module==='employees'&&r.id===parent.data?.employee_id&&r.company===parent.company);
 const repaid=related.reduce((sum,r)=>sum+Number(r.data?.amount||0),0);
 const balance=Math.max(0,Math.round((Number(parent.data?.amount||0)-repaid)*100)/100);
 const validParent=isRepayment?parent.status==='paid':parent.status==='approved'||parent.status==='historical_consumed'&&related.some(r=>r.data?.source==='balance_settlement');
 const authorized=permittedWrite(user||{},linkedFinance.kind)&&permission(user||{},linkedFinance.kind,'edit');
 const existing=linkedFinance.duesId?related.find(r=>r.id===linkedFinance.duesId)||null:linkedFinance.balanceSettlement?null:related.find(r=>r.data?.source!=='balance_settlement')||null;
 const historical=!isRepayment&&parent.status==='historical_consumed';
 const balanceSettlement=!isRepayment&&(existing?.data?.source==='balance_settlement'||linkedFinance.balanceSettlement);
 const tickets=parent.leave_ticket_balance||employee?.employee_ticket_summary;
 const availableTickets=tickets?.available_for_request??tickets?.available;
 const requestedTicket=!isRepayment&&!existing?requestedTravelTicketCount(parent,tickets):0;
 const ticketInput=linkedFinance.ticket_count??existing?.data?.ticket_count??(Number(linkedFinance.travel_amount||0)>0?1:requestedTicket);
 const ticketCount=Number(ticketInput);
 const travelInput=linkedFinance.ticket_count!=null||linkedFinance.ticket_amount_touched||existing||Number(linkedFinance.travel_amount||0)>0?linkedFinance.travel_amount??existing?.data?.travel_amount??0:defaultTravelTicketAmount(ticketCount);
 const selectedTicketYears=selectedTravelTicketYears(ticketCount,tickets,[...(existing?.data?.ticket_years||[]),parent.data?.ticket_due_date,...(tickets?.claim_years||[])]);
 const canDirector=canPrepareLeaveDues;
 const canFinance=assignedDuesFinance&&permission(user||{},'leave_dues','pay');
 const referenceSalary=Number(existing?.data?.salary_reference??parent.data?.employee_snapshot?.salary??employee?.data?.salary??0);
 const salaryInput=linkedFinance.salary_basis??existing?.data?.salary_basis??parent.data?.leave_salary_basis??referenceSalary;
 const salary=Number(salaryInput);
 const validSalary=String(salaryInput).trim()!==''&&Number.isFinite(salary)&&salary>=0&&salary<=1e9;
 const payableDays=parent.data?.leave_type==='annual'?Number(parent.data?.days||0)-Number(parent.data?.unpaid_days??(parent.data?.leave_payment==='unpaid'?parent.data?.days:parent.data?.paid_days!=null?Number(parent.data.days)-Number(parent.data.paid_days):0)):parent.data?.leave_type==='unpaid'?0:Number(parent.data?.days||0);
 const eligibility=parent.leave_dues_eligibility;
 const days=balanceSettlement&&existing?Number(existing.data?.days||0):existing?.status==='paid'?Number(existing.data?.days||0):eligibility?eligibility.payable_wage_days??eligibility.paid??0:Number.isFinite(payableDays)?Math.max(0,payableDays):0;
 const eligibilityReady=isRepayment||Boolean(eligibility&&eligibility.paid!==null&&!eligibility.payroll_review_required)||Boolean(balanceSettlement&&existing);
 const inheritedLeaveApproval=!isRepayment&&validParent?(parent.leave_dues_admin_approval||leaveDuesAdministrativeApproval(parent,requestApprovalOwners.projects_director.email)):null;
 const staleDue=!isRepayment&&!balanceSettlement&&existing&&existing.status!=='paid'&&eligibilityReady&&existing.data?.days!=null&&Number(existing.data.days)!==days;
 const financeActions=leaveDuesFinanceActionState({row:existing,parent,eligibilityPaid:balanceSettlement?existing?.data?.days:eligibility?.payable_wage_days??eligibility?.paid,relatedCount:balanceSettlement?related.filter(r=>r.data?.source==='balance_settlement'&&r.data.settlement_year===existing?.data?.settlement_year).length:related.filter(r=>r.data?.source!=='balance_settlement').length,priorPayment:Array.isArray(employee?.data?.leave_payment_ledger)&&employee.data.leave_payment_ledger.some(entry=>balanceSettlement?entry.source==='balance_settlement'&&entry.balance_settlement_year===existing?.data?.settlement_year:String(entry.leave_id)===String(parent.id)&&entry.source!=='balance_settlement'),inheritedApproval:inheritedLeaveApproval,canApprove:assignedDuesFinance,canPay:canFinance,canPrint:permission(user||{},'salary_data','view')&&permittedRead(user||{},'leave_dues')&&permission(user||{},'leave_dues','print'),financeEmail:requestApprovalOwners.finance.email});
 const showFinanceActions=!isRepayment&&existing&&assignedDuesFinance&&['finance','approved','finance_approved','paid'].includes(existing.status);
 const editingDue=!isRepayment&&isEditableLeaveDues(existing);
 const pendingLeave=!isRepayment&&['draft','project_manager','projects_director','hr','finance'].includes(parent.status)&&!parent.data?._deleted&&!parent.data?._archived;
 const canSave=authorized&&!balanceSettlement&&!historical&&(isRepayment?validParent&&balance>0:canDirector&&(validParent||pendingLeave)&&eligibilityReady&&(!existing||editingDue));
 const close=()=>setLinkedFinance(null);
 const historyStart=linkedFinance.historyStart??parent.data.start,historyEnd=linkedFinance.historyEnd??parent.data.end,historyPayment=linkedFinance.historyPayment??parent.data.leave_payment??'paid',historyType=linkedFinance.historyType??parent.data.leave_type??'annual';
 const historySalary=linkedFinance.historySalary??parent.data.leave_salary_basis??'';
 const historyDays=(()=>{try{return leaveChargedDays(historyStart,historyEnd,parent.data.holiday_dates||'',parent.data.holiday_policy||'include')}catch{return null}})();
 const historyUnpaid=historyPayment==='unpaid'?historyDays:historyPayment==='mixed'?Number(linkedFinance.historyUnpaid??parent.data.unpaid_days??0):0;
 const plannedHistory={...parent.data,start:historyStart,end:historyEnd,days:historyDays,leave_type:historyType,leave_payment:historyPayment,unpaid_days:historyUnpaid,paid_days:Math.max(0,historyDays-historyUnpaid),balance_deducted:historyType==='annual'&&historyPayment!=='unpaid'};
 const pastRows=rows.filter(r=>r.module==='leave'&&r.data?.employee_id===parent.data.employee_id&&['approved','historical_consumed'].includes(r.status));
 const dated=historical&&employee?leaveRequestBalanceSummary(employee.data,{...parent,data:plannedHistory},pastRows,today):null;
 const histYears=linkedFinance.historyTicketYears??parent.data.historical_ticket_years??[];
 const predictedHistoricalValue=dated?.after!=null&&String(historySalary).trim()!==''?Math.max(0,dated.after)*Number(historySalary)/30:null;
 const currentBalance=employee?.employee_leave_summary||parent.employee_leave_summary;
 const annualAccount=parent.employee_settlement_years||employee?.employee_settlement_years;
 const sentSettlementYears=forwardedLeaveSettlementYears(rows,parent.data?.employee_id);
 const eligibleYears=availableLeaveSettlementYears(annualAccount,tickets,sentSettlementYears,existing);
 const historicEntitlementYear=historical?Math.max(1,annualLeave(employee?.data?.hire_date||'',parent.data.start)?.years||1):null;
 const selectedYear=linkedFinance.settlementYear??existing?.data?.settlement_year??eligibleYears.find(y=>y.year===historicEntitlementYear&&(y.remaining>0||tickets?.available_years?.includes(y.date)))?.date??eligibleYears.find(y=>y.remaining>0||tickets?.available_years?.includes(y.date))?.date??'';
 const yearBalance=eligibleYears.find(y=>y.date===selectedYear);
 const valuationYears=annualAccount?.years||[];
 const valuationYear=linkedFinance.valuationYear??valuationYears.find(y=>y.year===historicEntitlementYear&&y.remaining>0)?.date??valuationYears.find(y=>y.remaining>0)?.date??valuationYears[0]?.date??'';
 const valuationBalance=valuationYears.find(y=>y.date===valuationYear);
 const valuationSalary=linkedFinance.valuationSalary??(historical&&valuationBalance?.year===historicEntitlementYear?parent.data.leave_salary_basis:employee?.data?.salary)??'';
 const valuationDays=linkedFinance.valuationDays??valuationBalance?.remaining??'';
 const valuation=leaveBalanceValuation(valuationBalance?.remaining,valuationSalary,valuationDays);
 const settlementDays=0;
 const settlementCount=tickets?.available_years?.includes(selectedYear)||isFinanceReturnedLeaveDues(existing)&&existing.data?.settlement_year===selectedYear&&Number(existing.data?.ticket_count||0)>0?1:0;
 const settlementSalary=linkedFinance.settlementSalary??existing?.data?.salary_basis??(historical&&yearBalance?.year===historicEntitlementYear?parent.data.leave_salary_basis:'')??'';
 const settlementFareInput=linkedFinance.settlementFare??(balanceSettlement&&existing?.data?.settlement_year===selectedYear?existing.data?.travel_amount:undefined)??defaultTravelTicketAmount(settlementCount);
 const settlementFare=Number(settlementFareInput);
 const settlementFareValid=String(settlementFareInput).trim()!==''&&Number.isFinite(settlementFare)&&settlementFare>=0&&settlementFare<=1e9;
 const canPrepareSettlement=!isRepayment&&canPrepareLeaveDues&&permission(user||{},'leave_dues','approve')&&permittedWrite(user||{},'leave')&&permission(user||{},'leave','edit')&&['historical_consumed','approved'].includes(parent.status)&&eligibleYears.length>0&&(!balanceSettlement||!existing||isEditableLeaveDues(existing));
 return <div className="modal-backdrop"  onClick={()=>!saving&&close()}><section className="modal" role="dialog" aria-modal="true" dir="rtl" aria-label={isRepayment?'سداد السلفة وسجل السداد':'مستحقات طلب الإجازة'} onClick={e=>e.stopPropagation()} style={{width:'min(95vw,730px)',maxHeight:'88vh',overflowY:'auto'}}>
 <div className="modal-head"><div><h2>{isRepayment?'سداد السلفة والسدادات السابقة':'مستحقات الإجازة المرتبطة بالطلب'}</h2><small>{employee?.data?.name||parent.data?.employee_snapshot?.name||'الموظف'} · {companyDisplayName(parent.company)} · {states[parent.status]||parent.status}</small></div><button type="button" disabled={saving} onClick={close} aria-label="إغلاق"><X/></button></div>
 {isRepayment?<div className="employee-payout-summary"><strong>بيانات السلفة والسداد</strong><div className="employee-payout-grid"><span>إجمالي السلفة <b>{money(parent.data?.amount)} ر.س</b></span><span>المدفوع سابقًا <b>{money(repaid)} ر.س</b></span><span>المتبقي <b>{money(balance)} ر.س</b></span></div></div>:
 <div className="employee-payout-summary"><strong>بيانات طلب الإجازة</strong><div className="employee-payout-grid"><span>أيام الإجازة <b>{parent.data?.days||0}</b></span><span>الأيام غير المدفوعة <b>{existing?.status==='paid'?existing.data?.unpaid_leave_days??parent.data?.unpaid_days??0:eligibility?.unpaid??'غير متاح'}</b></span><span>الأيام المدفوعة مع مسير الراتب <b>{eligibility?.paid_via_salary??0}</b></span><span>أيام الأجور المتبقية للصرف <b>{eligibilityReady||existing?.status==='paid'?days:'تحتاج تحقق'}</b></span><span>الراتب الشهري المرجعي <b>{money(referenceSalary)+' ر.س'}</b></span><span>راتب احتساب المستحقات <b>{validSalary?money(salary)+' ر.س':'أدخل مبلغًا صالحًا'}</b></span></div></div>}
 {!isRepayment&&eligibility&&<div className="employee-payout-summary"><strong>رصيد الإجازة منذ المباشرة الفعلية</strong><div className="employee-payout-grid"><span>تاريخ المباشرة <b>{eligibility.hire_date||'غير متاح'}</b></span><span>الاستحقاق حتى {eligibility.as_of} <b>{eligibility.earned??'غير متاح'}</b></span><span>أيام الإجازات السابقة <b>{eligibility.prior_taken}</b></span><span>المستهلك من الرصيد <b>{eligibility.used}</b></span><span>أيام سابقة غير مدفوعة <b>{eligibility.prior_unpaid}</b></span><span>المتاح لهذا الطلب <b>{eligibility.available??'غير متاح'}</b></span><span>المتبقي بعد الطلب <b>{eligibility.remaining??'غير متاح'}</b></span></div><small>الأيام غير المدفوعة تُسجل في البيان دون تكرار الخصم من الراتب أو تعديل الصرف السابق.</small></div>}
 {!isRepayment&&<TravelTicketSummary summary={tickets}/>}
 {historical&&!balanceSettlement&&<section className="employee-payout-summary"><strong>تصحيح الإجازة التاريخية وراتبها</strong>{canPrepareLeaveDues?<form style={{display:'grid',gap:8}} onSubmit={async e=>{e.preventDefault();if(historyDays==null||!String(historySalary).trim()||!String(linkedFinance.historyReason||'').trim())return notify('حدد الراتب الفعلي وقت الإجازة وسبب التصحيح');setSaving(true);try{await post({action:'amend_historical_leave',module:'leave',id:parent.id,revision:parent.revision,reason:linkedFinance.historyReason,changes:{start:historyStart,end:historyEnd,leave_type:historyType,leave_payment:historyPayment,unpaid_days:historyUnpaid,leave_salary_basis:historySalary,historical_ticket_years:histYears}});await refresh();setLinkedFinance(p=>({...p,historyReason:'',historyStart:undefined,historyEnd:undefined,historyPayment:undefined,historySalary:undefined,historyTicketYears:undefined}));notify('تم تصحيح التاريخ والراتب دون إعادة صرف الأيام السابقة');}catch(error){notify(error.message)}finally{setSaving(false)}}}>
 <div className="form-grid"><label>بداية الإجازة<input required type="date" value={historyStart} max={today} onChange={e=>setLinkedFinance(p=>({...p,historyStart:e.target.value}))}/></label><label>نهاية الإجازة<input required type="date" min={historyStart} max={today} value={historyEnd} onChange={e=>setLinkedFinance(p=>({...p,historyEnd:e.target.value}))}/></label><label>نوع الإجازة<select value={historyType} onChange={e=>setLinkedFinance(p=>({...p,historyType:e.target.value}))}>{enumOptions.leave_type.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>تصنيف الأجر<select value={historyPayment} onChange={e=>setLinkedFinance(p=>({...p,historyPayment:e.target.value}))}><option value="paid">مدفوعة</option><option value="unpaid">غير مدفوعة</option><option value="mixed">جزئيًا</option></select></label>{historyPayment==='mixed'&&<label>الأيام غير المدفوعة<input type="number" min="1" max={Math.max(1,historyDays-1)} value={historyUnpaid} onChange={e=>setLinkedFinance(p=>({...p,historyUnpaid:e.target.value}))}/></label>}<label>الراتب الفعلي وقت الإجازة (ر.س)<input required type="number" min="0" step=".01" value={historySalary} placeholder="حدد الراتب حينذاك" onChange={e=>setLinkedFinance(p=>({...p,historySalary:e.target.value}))}/></label></div>
 <small>المدة: {historyDays??'—'} يوم · المتبقي بتاريخ الإجازة: {leaveDaysText(dated?.after)} · القيمة التقديرية للمتبقي للعرض فقط وفق الراتب التاريخي: <b>{predictedHistoricalValue==null?'—':money(predictedHistoricalValue)+' ر.س'}</b></small>
 <strong>التذاكر التي استلمها فعليًا وقت الإجازة (توثيق تاريخي)</strong><div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{(tickets?.editable_historical_years||[]).filter(d=>d<=historyStart).map(d=><label key={d} style={{display:'flex',alignItems:'center',gap:4}}><input type="checkbox" checked={histYears.includes(d)} onChange={e=>setLinkedFinance(p=>({...p,historyTicketYears:e.target.checked?[...histYears,d]:histYears.filter(x=>x!==d)}))}/>{d}</label>)}</div><small>ضع علامة فقط على التذاكر المستلمة سابقًا. لا تُنشئ هذه العملية سند صرف جديدًا.</small><label>سبب التصحيح<input required value={linkedFinance.historyReason||''} onChange={e=>setLinkedFinance(p=>({...p,historyReason:e.target.value}))}/></label><button className="primary" disabled={saving} type="submit">حفظ تصحيح الإجازة التاريخية</button>
 </form>:<small>الراتب التاريخي المعتمد: {parent.data.leave_salary_basis==null?'لم يحدد':money(parent.data.leave_salary_basis)+' ر.س'} · قيمة الرصيد حينذاك للبيان فقط.</small>}</section>}
 {!isRepayment&&leaveFinancialDetailsAllowed()&&valuationYears.length>0&&<section className="employee-payout-summary" aria-label="قيمة رصيد الإجازات المتبقي"><strong>قيمة رصيد الأيام المتبقية بعد التسويات</strong><div className="form-grid"><label>سنة الاستحقاق<select value={valuationYear} onChange={e=>setLinkedFinance(p=>({...p,valuationYear:e.target.value,valuationDays:undefined,valuationSalary:undefined}))}>{valuationYears.map(y=><option key={y.date} value={y.date}>{y.from} — {y.date} ({leaveDaysText(y.remaining)})</option>)}</select></label><label>راتب الاحتساب المرجعي للعرض (ر.س)<input type="number" min="0.01" step=".01" value={valuationSalary} placeholder="حدد الراتب المرجعي" onChange={e=>setLinkedFinance(p=>({...p,valuationSalary:e.target.value}))}/></label><label>عدد الأيام المطلوب تقييمها<input type="number" min="0" max={valuationBalance?.remaining??0} step=".01" value={valuationDays} onChange={e=>setLinkedFinance(p=>({...p,valuationDays:e.target.value}))}/></label><button type="button" onClick={()=>setLinkedFinance(p=>({...p,valuationDays:valuationBalance?.remaining??0}))}>كامل الرصيد</button></div><div className="employee-payout-grid"><span>الرصيد بعد التسويات <b>{leaveDaysText(valuationBalance?.remaining)}</b></span><span>قيمة كامل الرصيد التقديرية <b>{valuation?money(valuation.fullValue)+' ر.س':'حدد الراتب المرجعي'}</b></span><span>قيمة {valuation?.selected??0} يوم محدد <b>{valuation?money(valuation.selectedValue)+' ر.س':'—'}</b></span><span>الأيام غير المحددة للمعاينة <b>{valuation?leaveDaysText(valuation.unselected):'—'}</b></span></div><small>القيمة للعرض والتخطيط فقط (الراتب المرجعي ÷ 30). لا ينشئ هذا الاختيار استحقاق صرف ولا يغير رصيد الإجازة. تُصرف الأجور المثبت عدم صرفها والتذاكر المعتمدة من بياناتها الفعلية.</small></section>}
  {canPrepareSettlement&&<section className="employee-payout-summary"><strong>رصيد كل سنة خدمة محفوظ — تسوية التذاكر المتاحة فقط</strong><div style={{display:'grid',gap:4}}>{(annualAccount?.years||[]).map(y=><div key={y.date} style={{display:'flex',justifyContent:'space-between',borderBottom:'1px solid #ddd',padding:4}}><span>{y.from} — {y.date}</span><b>{y.paid?'تمت التسوية':!y.completed?'السنة لم تكتمل':leaveDaysText(y.remaining)}</b></div>)}{annualAccount?.reason&&<small>{annualAccount.reason}</small>}{annualAccount?.unallocated>0&&<small>رصيد غير موزع على سنوات الخدمة: {leaveDaysText(annualAccount.unallocated)}؛ يحتاج مراجعة مستقلة.</small>}</div><div className="employee-payout-grid"><span>الأيام غير المستخدمة المحفوظة <b>{leaveDaysText(yearBalance?.remaining??0)}</b></span><span>التذاكر المتاحة <b>{settlementCount}</b></span><span>أيام سُويت سابقًا <b>{leaveDaysText(currentBalance?.settled??0)}</b></span></div><form style={{display:'grid',gap:8}} onSubmit={async e=>{e.preventDefault();if(!window.confirm('إحالة قيمة تذكرة السنة المختارة فقط إلى المالية؟ يبقى رصيد الأيام غير المستخدمة محفوظًا.'))return;setSaving(true);try{const result=await post({action:'prepare_leave_balance_settlement',module:'leave',id:parent.id,revision:parent.revision,reason:linkedFinance.settlementReason||'تسوية رصيد سنة الخدمة بعد اعتماد الإجازات',settlement_year:selectedYear,salary_basis:0,travel_amount:settlementFare,ticket_description:linkedFinance.settlementTicketDescription??existing?.data.ticket_description??'',expected_days:settlementDays,expected_tickets:settlementCount});await refresh();setLinkedFinance(null);notify('تم إرسال تسوية السنة المحددة إلى المالية وإزالتها من سجل إعداد المدير العام');}catch(error){notify(error.message)}finally{setSaving(false)}}}><label>سنة الخدمة المستحقة<select required disabled={Boolean(balanceSettlement&&existing)} value={selectedYear} onChange={e=>setLinkedFinance(p=>({...p,settlementYear:e.target.value,settlementSalary:'',settlementFare:undefined}))}><option value=''>اختر سنة</option>{eligibleYears.map(y=><option key={y.date} value={y.date}>{y.from} — {y.date} ({y.remaining} يوم)</option>)}</select></label><label>القيمة الإجمالية للتذاكر (ر.س)<input required type="number" min="0" step=".01" value={settlementFareInput} placeholder="أدخل قيمة التذكرة أو صفرًا للتسليم المباشر" onChange={e=>setLinkedFinance(p=>({...p,settlementFare:e.target.value}))}/></label><label>بيان التذاكر<input value={linkedFinance.settlementTicketDescription??existing?.data.ticket_description??''} onChange={e=>setLinkedFinance(p=>({...p,settlementTicketDescription:e.target.value}))} placeholder="بيان التسليم المباشر أو تكلفة التذاكر"/></label><small>تاريخ استحقاق تذكرة السنة: {settlementCount?selectedYear:'لا توجد تذكرة متاحة لهذه السنة'}</small><b>قيمة التسوية المتوقعة: {money(Number(settlementSalary||0)/30*settlementDays+settlementFare)} ر.س</b><label>ملاحظات التسوية<input value={linkedFinance.settlementReason||''} onChange={e=>setLinkedFinance(p=>({...p,settlementReason:e.target.value}))}/></label><button type="submit" className="primary" disabled={saving||!selectedYear||!settlementFareValid||settlementDays<=0&&settlementCount<=0}>إعداد المستحقات وإرسالها للمالية للصرف</button></form><small>تُراجع التذكرة حسب سنة استحقاقها؛ لا يُخصم رصيد الأيام غير المستخدمة عند صرفها.</small></section>}
 {balanceSettlement&&existing&&<section className="employee-payout-summary"><strong>بيان تسوية سنة الخدمة</strong><div>سنة الخدمة: {existing.data.service_year_start} — {existing.data.settlement_year} · تاريخ التسوية: {existing.data.settlement_as_of} · الأيام: {leaveDaysText(existing.data.days)} · التذاكر: {existing.data.ticket_count}</div><small>تواريخ استحقاق التذاكر: {(existing.data.ticket_years||[]).join('، ')||'—'}</small></section>}

 {!isRepayment&&leaveFinancialDetailsAllowed()&&<LeaveRequestFinancialDetails rows={rows} request={parent} access={leaveFinanceDetailGrants()} onFullDetails={()=>openFinancialDetails(parent)}/>}
 {!isRepayment&&!eligibilityReady&&existing?.status!=='paid'&&<p className="review-warning-box">{eligibility?.payroll_review_required?'توجد خصومات أو إثباتات دفع في مسير الراتب تحتاج مراجعة: '+(eligibility.payroll_review_months||[]).join('، '):'لا يمكن احتساب المستحقات قبل استكمال تاريخ المباشرة الفعلي وتاريخ الإجازة.'}</p>}
 {staleDue&&<p className="review-warning-box">عدد الأيام المسجل يختلف عن الاستحقاق المحسوب. راجع البيان واحفظه قبل الاعتماد أو الصرف.</p>}
 {isRepayment&&<div style={{padding:12,margin:'10px 0',border:'1px solid #d9c6a0',borderRadius:8,display:'grid',gap:8}}><strong>القسط الشهري الحالي: {money(parent.data?.monthly_deduction||parent.data?.installment_amount||0)} ر.س</strong>{parent.data?.remaining_installments!=null&&<small>الأقساط المتبقية المقدرة عند آخر تعديل: {parent.data.remaining_installments}</small>}{['approved','finance_approved','paid'].includes(parent.status)&&balance>0&&isRequestFinanceActor(user)&&permission(user||{},'advances','edit')&&<button type="button" disabled={saving} onClick={()=>{close();setSchedulePanel({id:parent.id,kind:'set_amount',mode:parent.data?.schedule_mode||'auto',month:saudiDate().slice(0,7),monthly_deduction:parent.data?.monthly_deduction??parent.data?.installment_amount??''});}}>تعديل القسط الشهري بعد الاعتماد</button>}{['approved','finance_approved','paid'].includes(parent.status)&&isRequestFinanceActor(user)&&permission(user||{},'advances','edit')&&<button type="button" disabled={saving} onClick={()=>{close();setSchedulePanel({id:parent.id,kind:'amend_principal',amount:String(parent.data.amount),mode:parent.data?.schedule_mode||'auto',month:saudiDate().slice(0,7),reason:'',settlement_reference:''});}}>تعديل أصل مبلغ السلفة</button>}<small>تعديل القسط لا يغير أصل السلفة، وتصحيح الأصل يحفظ السدادات السابقة وسند الصرف الأصلي.</small></div>}
 {inheritedLeaveApproval&&<p style={{color:'#17653c',fontWeight:700}}>اعتماد المدير العام محفوظ في الطلب الأصلي بتاريخ {String(inheritedLeaveApproval.director_at).slice(0,10)}. يُحال البيان مباشرة للمالية دون إعادة الاعتماد الإداري.</p>}
 {validParent&&existing?.data?.awaiting_leave_approval&&!inheritedLeaveApproval&&<p>تم اعتماد الإجازة. راجع المسودة واحفظها لتفعيل الإرسال.</p>}
 {!!related.length&&<div style={{margin:'10px 0'}}><strong>{isRepayment?'سجل السدادات السابقة':'بيان المستحقات المسجل'}</strong><div className="table-wrap"><table><thead><tr><th>المرجع</th><th>التاريخ</th><th>المبلغ</th><th>الحالة</th></tr></thead><tbody>{related.map(r=><tr key={r.id}><td>{r.data?.code||r.code||r.id.slice(0,8)}</td><td>{r.data?.date||r.created_at?.slice(0,10)||'—'}</td><td>{money(isRepayment?r.data?.amount:r.data?.net)} ر.س</td><td>{states[r.status]||r.status||'مسجل'}{r.data?.source==='balance_settlement'&&<><small style={{display:'block'}}>سنة {r.data.settlement_year}</small><button type='button' onClick={()=>openLeaveFinanceRecord(r)}>عرض تسوية السنة</button></>}</td></tr>)}</tbody></table></div></div>}
 {!isRepayment&&existing&&<div dir="rtl" style={{padding:12,margin:'10px 0',background:'#fff9e9',border:'1px solid #d5bd83',borderRadius:8,display:'grid',gap:9}}>
 <strong>إعداد المستحقات — المدير العام ← مراجعة وتعميد المالية ← توثيق الصرف وحفظ السند</strong>
 <span>الحالة: <b>{isFinanceReturnedLeaveDues(existing)?'معاد من المالية — الإجازة معتمدة':existing.status==='draft'?'مسودة — لدى المدير العام':existing.status==='projects_director'?'بانتظار اعتماد المدير العام':duesAwaitFinance(existing)?'بانتظار اعتماد المالية — مصعب عبد القيوم':existing.status==='finance_approved'?'معتمد من المالية — بانتظار الصرف':existing.status==='paid'?'تم الصرف':existing.status==='rejected'?'مرفوض':existing.status}</b> · صافي المستحقات: <b>{money(existing.data?.net)} ر.س</b></span>{existing.data?.entitlement_rounding&&<small>تم تقريب المستحق النهائي لأقرب ريال؛ فرق الجبر موثق في السجل المالي.</small>}
 <div style={{display:'flex',gap:7,flexWrap:'wrap'}}>
 {isEditableLeaveDues(existing)&&!balanceSettlement&&validParent&&eligibilityReady&&!staleDue&&(!existing.data?.awaiting_leave_approval||inheritedLeaveApproval)&&canPrepareLeaveDues&&<button type="button" className="primary" disabled={saving} onClick={()=>decideLeaveDues(existing,'submit')}>إحالة إلى المالية</button>}
 {existing.status==='projects_director'&&canDirector&&<><button type="button" className="primary" disabled={saving} onClick={()=>decideLeaveDues(existing,'approve')}>اعتماد وإشعار المالية للصرف</button><button type="button" disabled={saving} onClick={()=>decideLeaveDues(existing,'return')}>إعادة للمراجعة</button><button type="button" className="danger-action" disabled={saving} onClick={()=>decideLeaveDues(existing,'reject')}>رفض</button></>}
 </div>
 {showFinanceActions&&<div style={{background:'#fff',padding:12,border:'1px solid #dedede',borderRadius:8,display:'grid',gap:8}}>
  <strong style={{color:'#171717'}}>مراجعة بيان المستحقات المسجل</strong><small>عدد تذاكر الذهاب والعودة في البيان: <b>{leaveDuesTicketCount(existing.data)}</b> · {(existing.data.ticket_years||[]).join('، ')}</small>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(115px,1fr))',gap:8}}>
   {[['الراتب المرجعي',referenceSalary],['راتب احتساب الإجازة',existing.data?.salary_basis],['أجر أيام الإجازة',Number(existing.data?.salary_basis||0)/30*Number(existing.data?.days||0)],['تذكرة السفر',existing.data?.travel_amount],['إضافات أخرى',existing.data?.other_amount],['الخصومات',existing.data?.deductions]].map(([label,amount])=><div key={label} style={{padding:8,border:'1px solid #eee',borderRadius:6}}><small>{label}</small><strong style={{display:'block',marginTop:3}}>{money(amount||0)} ر.س</strong></div>)}
  </div><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'9px 0',borderTop:'1px solid #ddd'}}><strong>صافي المبلغ المستحق</strong><strong style={{fontSize:18,color:'#161616'}}>{money(existing.data?.net)} ر.س</strong></div>
  {['ticket_description','other_description','deduction_reason','payment_note','notes'].some(field=>existing.data?.[field])&&<dl style={{display:'grid',gap:4,margin:0}}>{[['ticket_description','بيان التذكرة'],['other_description','بيان الإضافات'],['deduction_reason','سبب الخصومات'],['payment_note','ملاحظات الصرف'],['notes','ملاحظات المدير العام']].filter(([field])=>existing.data?.[field]).map(([field,label])=><div key={field}><dt style={{fontWeight:700}}>{label}</dt><dd style={{margin:0,whiteSpace:'pre-wrap'}}>{existing.data[field]}</dd></div>)}</dl>}
  {financeActions.reason&&<small style={{color:'#9c4218'}}>{financeActions.reason}</small>}
  
 </div>}
 {existing.data?.dues_approval?.finance_return_reason&&<small style={{color:'#9c4218'}}>سبب آخر إعادة من المالية: {existing.data.dues_approval.finance_return_reason}</small>}
 {existing.data?.dues_approval?.finance_at&&<small>اعتماد المالية: {existing.data.dues_approval.finance_name} · {new Date(existing.data.dues_approval.finance_at).toLocaleString('ar-SA')}</small>}
 {existing.status==='finance_approved'&&canFinance&&<div style={{display:'flex',gap:8,alignItems:'end',flexWrap:'wrap'}}>
 <label>طريقة الصرف<select value={duesPayment.method} onChange={e=>setDuesPayment(p=>({...p,method:e.target.value}))}><option value="bank">تحويل بنكي</option><option value="cash">نقدًا</option></select></label>
 <label>مرجع الصرف<input value={duesPayment.reference} onChange={e=>setDuesPayment(p=>({...p,reference:e.target.value}))} placeholder="رقم الحوالة / السند (اختياري)" maxLength={200}/></label>
 <small style={{flexBasis:'100%'}}>مرجع الحوالة أو سند التسليم اختياري؛ عند تركه فارغًا ينشأ مرجع توثيق داخلي.</small>
 </div>}
 {existing.data?.dues_approval?.director_at&&<small>اعتماد المدير العام: {existing.data.dues_approval.director_by} · {new Date(existing.data.dues_approval.director_at).toLocaleString('ar-SA')}</small>}
 {existing.status==='paid'&&<><small>تم تسجيل المبلغ في الحساب المحاسبي الداخلي للموظف: {money(existing.data.net)} ر.س · تاريخ الصرف: {existing.data.paid_at?.slice(0,10)} · المرجع: {existing.data.payment_reference} · بواسطة: {existing.data.paid_by}{existing.data.payment_receipt_no?' · السند: '+existing.data.payment_receipt_no:''}</small>{!showFinanceActions&&financeActions.print&&<button type='button' onClick={()=>printLeaveDuesReceipt(existing)}>عرض وطباعة سند الصرف / حفظ PDF</button>}</>}
 </div>}
 {!validParent&&!historical&&<p className="review-warning-box">{isRepayment?'يلزم توثيق صرف السلفة قبل تسجيل سداد جديد.':pendingLeave?'يمكن استكمال مسودة المستحقات الآن. بعد اعتماد الإجازة، راجع المسودة واحفظها ثم أرسلها للاعتماد.':'حالة الإجازة لا تسمح بإعداد المستحقات.'}</p>}
 {!authorized&&<p className="review-warning-box">{isRepayment?'لا تمتلك صلاحية تسجيل أو تعديل المعاملات المالية.':'إعداد وتعديل بيان المستحقات من اختصاص المدير العام فقط. المالية تراجع البيان المحال وتعتمد الصرف.'}</p>}
 {!isRepayment&&existing&&!editingDue&&!balanceSettlement&&<p className="review-warning-box">يوجد بيان مستحقات مسجل بالفعل لهذه الإجازة، ولا يمكن تكراره. تعديل البيان المعتمد يكون بإجراء مالي مستقل.</p>}
 {canSave&&<form style={{display:'grid',gap:10,marginTop:12}} onSubmit={async e=>{
  e.preventDefault();
  const amount=Number(linkedFinance.amount),travel=Number(travelInput||0),extra=Number(linkedFinance.other_amount||0),deduction=Number(linkedFinance.deductions||0);
  const code=String(linkedFinance.reference||'').trim();
  const data=isRepayment?{advance_id:parent.id,amount,date:linkedFinance.date,code,method:linkedFinance.method,notes:linkedFinance.notes||''}:
   {leave_id:parent.id,salary_basis:salary,days,ticket_count:ticketCount,ticket_years:selectedTicketYears,travel_amount:travel,ticket_description:linkedFinance.ticket_description||'',other_amount:extra,other_description:linkedFinance.other_description||'',deductions:deduction,deduction_reason:linkedFinance.deduction_reason||'',payment_note:linkedFinance.payment_note||'',notes:linkedFinance.notes||''};
  if(isRepayment&&(!Number.isFinite(amount)||amount<=0||Math.round(amount*100)>Math.round(balance*100)||code.length<3)){notify('أدخل مبلغًا صحيحًا لا يتجاوز المتبقي ومرجعًا واضحًا');return;}
  if(!isRepayment&&(!validSalary||![travel,extra,deduction].every(n=>Number.isFinite(n)&&n>=0)||salary/30*days+travel+extra-deduction<0)){notify('راجع مبالغ مستحقات الإجازة');return;}
  if(!isRepayment&&(!Number.isSafeInteger(ticketCount)||ticketCount<0||travel>0&&ticketCount===0||ticketCount>0&&(availableTickets==null||ticketCount>availableTickets))){notify('راجع عدد تذاكر الذهاب والعودة والرصيد المتاح');return;}
  if(!isRepayment&&ticketCount>0&&travel===0&&!String(linkedFinance.ticket_description||'').trim()){notify('وضح تسليم التذكرة مباشرة إذا كانت قيمتها صفرًا');return;}
  const routeLeaveDues=!isRepayment&&validParent&&e.nativeEvent?.submitter?.value==='route';
  if(!window.confirm(isRepayment?'إثبات سداد السلفة بمبلغ '+money(amount)+' ر.س؟':routeLeaveDues?(inheritedLeaveApproval?'حفظ البيان وإحالته مباشرة إلى المالية للتعميد؟':canDirector?'حفظ واعتماد بيان المستحقات وإشعار المالية للصرف؟':'حفظ وإرسال بيان المستحقات إلى المدير العام للاعتماد؟'):'حفظ مسودة بيان المستحقات للطلب، وفق الأيام المدفوعة فقط؟'))return;
  setSaving(true);
  try{
   const result=await post({action:'save',module:linkedFinance.kind,route_leave_dues:routeLeaveDues,company:isRepayment?advanceRepaymentCompany(parent,parent.data.payroll_deduction_employee_id||parent.data.employee_id,String(linkedFinance.date||'').slice(0,7)):parent.company,...(!isRepayment&&existing?{id:existing.id,revision:existing.revision}:{}),data});
   await refresh();notify(isRepayment?'تم إثبات سداد السلفة وتحديث الرصيد المتبقي':result.status==='finance'?'تم حفظ واعتماد البيان وإحالته لإشعارات المالية للصرف':result.status==='projects_director'?'تم الحفظ وإرسال المستحقات للمدير العام':'تم حفظ مسودة مستحقات الإجازة');if(isRepayment)close();
  }catch(error){notify(error.message||'تعذر حفظ البيان المرتبط')}finally{setSaving(false)}
 }}>
  {isRepayment?<><label>المبلغ المسدد (ر.س)<input required type="number" min="0.01" max={balance} step="0.01" value={linkedFinance.amount} onChange={e=>setLinkedFinance(p=>({...p,amount:e.target.value}))}/></label><label>تاريخ السداد<input required type="date" max={saudiDate()} value={linkedFinance.date} onChange={e=>setLinkedFinance(p=>({...p,date:e.target.value}))}/></label><label>المرجع / سند السداد<input required minLength={3} value={linkedFinance.reference} onChange={e=>setLinkedFinance(p=>({...p,reference:e.target.value}))}/></label><label>طريقة السداد<select value={linkedFinance.method} onChange={e=>setLinkedFinance(p=>({...p,method:e.target.value}))}><option value="cash">نقدًا</option><option value="bank">تحويل بنكي</option></select></label></>:
  <><small>الأيام المدفوعة: {days} · أساس الحساب: الراتب المحدد ÷ 30 · يُستبعد الجزء غير المدفوع.</small><label>الراتب الشهري المعتمد لاحتساب مستحقات الإجازة (ر.س)<input required type="number" min="0" max="1000000000" step="0.01" value={salaryInput} onChange={e=>setLinkedFinance(p=>({...p,salary_basis:e.target.value}))}/></label><div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}><button type="button" onClick={()=>setLinkedFinance(p=>({...p,salary_basis:referenceSalary}))}>استخدام الراتب المرجعي</button><small>هذا المبلغ لهذه الإجازة فقط ولا يغيّر الراتب في سجل الموظف أو مسير الرواتب.</small></div><label>عدد تذاكر الذهاب والعودة<input required type="number" min="0" max={availableTickets??0} step="1" value={ticketInput} onChange={e=>setLinkedFinance(p=>({...p,...travelTicketSelectionFields(e.target.value),ticket_amount_touched:true}))}/></label><small>قيمة التذكرة الافتراضية: {money(DEFAULT_TRAVEL_TICKET_FARE)} ر.س · تواريخ التذاكر المحددة: {selectedTicketYears.join('، ')||'—'}</small><label>إجمالي قيمة تذاكر السفر (ر.س)<input type="number" min="0" step="0.01" value={travelInput} onChange={e=>setLinkedFinance(p=>({...p,travel_amount:e.target.value,ticket_amount_touched:true}))}/></label><DraftField label="بيان تذكرة السفر" rows={2} value={linkedFinance.ticket_description||''} onChange={value=>setLinkedFinance(p=>({...p,ticket_description:value}))}/><label>إضافات أخرى (ر.س)<input type="number" min="0" step="0.01" value={linkedFinance.other_amount} onChange={e=>setLinkedFinance(p=>({...p,other_amount:e.target.value}))}/></label><DraftField label="تفاصيل الإضافات" rows={2} value={linkedFinance.other_description||''} onChange={value=>setLinkedFinance(p=>({...p,other_description:value}))}/><label>الخصومات (ر.س)<input type="number" min="0" step="0.01" value={linkedFinance.deductions} onChange={e=>setLinkedFinance(p=>({...p,deductions:e.target.value}))}/></label><DraftField label="سبب الخصميات" rows={2} value={linkedFinance.deduction_reason||''} onChange={value=>setLinkedFinance(p=>({...p,deduction_reason:value}))}/><DraftField label="ملاحظات الصرف" rows={2} value={linkedFinance.payment_note||''} onChange={value=>setLinkedFinance(p=>({...p,payment_note:value}))}/>{validSalary&&<strong>صافي المستحقات التقديري (بعد الجبر): {payrollWholeMoney(entitlementRounding(Math.max(0,salary/30*days+Number(travelInput||0)+Number(linkedFinance.other_amount||0)-Number(linkedFinance.deductions||0))).net)} ر.س</strong>}</>}
  <DraftField label="ملاحظات" rows={2} value={linkedFinance.notes||''} onChange={value=>setLinkedFinance(p=>({...p,notes:value}))}/>
  <div className="row-actions" style={{display:'flex',gap:8,flexWrap:'wrap'}}>{!isRepayment&&validParent&&<button className="primary" type="submit" name="dues_action" value="route" disabled={saving}>{saving?'جارٍ الحفظ…':'حفظ وإرسال المستحقات للمالية للصرف'}</button>}<button className={isRepayment||!validParent?'primary':''} type="submit" name="dues_action" value="draft" disabled={saving}>{saving?'جارٍ الحفظ…':isRepayment?'حفظ السداد':'حفظ مسودة المستحقات'}</button><button type="button" disabled={saving} onClick={close}>إغلاق</button></div>
 </form>}
 {showFinanceActions&&<div role="group" aria-label="إجراءات المدير المالي لمستحقات الإجازة" style={{position:'sticky',bottom:0,zIndex:4,background:'#fff',borderTop:'1px solid #d7cebb',padding:'12px 0 6px',marginTop:14,boxShadow:'0 -5px 14px rgba(0,0,0,.05)'}}>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(145px,1fr))',gap:7}}>
   {canEditFinanceDues(existing)&&<button type="button" className="primary" disabled={saving} onClick={()=>openFinanceDuesEdit(existing)}>تعديل البيان</button>}
   <button type="button" className={financeActions.review?'primary':''} disabled={saving||!financeActions.review} onClick={()=>decideLeaveDues(existing,'finance_approve')}>{existing.status==='finance_approved'||existing.status==='paid'?'✓ تم تعميد المالية':'مراجعة واعتماد المالية'}</button>
   <button type="button" className={financeActions.pay?'primary':''} disabled={saving||!financeActions.pay} aria-label="توثيق صرف المستحقات — اعتماد الصرف وحفظ السند" onClick={()=>decideLeaveDues(existing,'pay')}>{existing.status==='paid'?'✓ تم اعتماد الصرف':'اعتماد الصرف وحفظ السند'}</button>
   <button type="button" className={financeActions.print?'primary':''} disabled={saving||!financeActions.print} onClick={()=>printLeaveDuesReceipt(existing)} title="عرض وطباعة / حفظ PDF">{existing.status==='paid'?'طباعة السند':'طباعة بيان المستحقات'}</button>{canFinanceReturnLeaveDues(existing,assignedDuesFinance)&&<button type="button" className="danger-action" style={{color:'#9b292d',borderColor:'#ca8b8b',fontWeight:700}} disabled={saving} onClick={()=>decideLeaveDues(existing,'finance_return')}>رفض وإعادة للمدير العام</button>}
  </div>
  <small style={{display:'block',color:'#575757',marginTop:6}}>{existing.status==='paid'?'السند محفوظ ويمكن طباعته دون تكرار الصرف.':existing.status==='finance_approved'?'يمكن طباعة البيان الآن، أو اعتماد الصرف بعد الدفع الفعلي لتحويله إلى سند صرف.':'راجع المبلغ واعتمد المالية أولًا؛ يتاح الصرف والطباعة بالتسلسل.'}</small>
 </div>}
 </section></div>;
})()}

{module==='returns'&&(()=>{const queue=availableReturnLeaves(rows,'').filter(r=>requestMatchesCompany(r,company,requestRecordIndex,companies));
 const linkedEmployeeIds=new Set(queue.map(r=>r.data.employee_id));
 const onLeaveEmployees=rows.filter(r=>r.module==='employees'&&(!company||employeeSponsorshipCompany(r,companies)===canonicalCompany(company))&&!r.data?._archived&&!r.data?._deleted&&employeeOnLeave(r));
 const registered=returnToWorkRegister(rows,'').filter(entry=>requestMatchesCompany(entry.leave,company,requestRecordIndex,companies));
 const historicalRegistered=historicalReturnRegister(rows,'').filter(entry=>requestMatchesCompany(entry.leave,company,requestRecordIndex,companies));
 const pendingLeaves=rows.filter(l=>l.module==='leave'&&requestMatchesCompany(l,company,requestRecordIndex,companies)&&!l.data?._deleted&&!l.data?._archived&&l.data?.start&&l.data.start<=today&&!isReturnEligibleLeave(l)&&!isHistoricalReturnEligibleLeave(l)&&!['rejected','cancelled'].includes(l.status)&&!l.data?.return_record_id);
 const missing=onLeaveEmployees.filter(e=>!linkedEmployeeIds.has(e.id));
 const canBulkReturn=user?.role==='admin'&&permittedWrite(user||{},'returns')&&permission(user||{},'returns','create');
 const entries=unifiedReturnRows([...registered,...historicalRegistered],pendingLeaves,baseList,missing);
 const employeeFor=entry=>entry.employee||rows.find(e=>e.module==='employees'&&e.id===(entry.leave?.data?.employee_id||entry.returnRecord?.data?.employee_id)&&e.company===(entry.leave||entry.returnRecord)?.company);
 const kindFor=entry=>entry.kind==='approval'?'approval':entry.kind==='missing'?'missing':entry.returnRecord?.status&&entry.returnRecord.status!=='completed'?'record_status':entry.completed||entry.returnRecord?.status==='completed'?'completed':entry.historical?'historical':'waiting';
 const labels={all:'جميع الحالات',waiting:'بانتظار المباشرة / قيد الإجازة',approval:'بانتظار اعتماد الإجازة',historical:'بانتظار التوثيق التاريخي',completed:'تمت المباشرة',record_status:'حالات محاضر أخرى',missing:'تحتاج ربط الإجازة'};
 const ordered=entries.filter(entry=>{const employee=employeeFor(entry),r=entry.leave||entry.returnRecord||employee;return (!linkedEmployee||employee?.id===linkedEmployee.id||r?.data?.employee_id===linkedEmployee.id)&&searchWords.every(word=>normalizeSearch([employee?.data?.name,employee?.data?.code,employee?.code,r?.data?.employee_snapshot?.name,r?.data?.employee_snapshot?.code,r?.data?.document_no,entry.returnRecord?.data?.document_no,r?.company,companyDisplayName(managerEmployeeCompany(r)),entry.leave?.data?.start,entry.leave?.data?.end,entry.actualReturn,entry.returnRecord?.data?.notes,labels[kindFor(entry)],states[r?.status]].join(' ')).includes(word))});
 const filtered=ordered.filter(entry=>returnRegisterStatus==='all'||kindFor(entry)===returnRegisterStatus).sort((a,b)=>Number(kindFor(a)==='completed')-Number(kindFor(b)==='completed')||String(a.leave?.data?.expected_return||a.returnRecord?.data?.actual_return||leaveNextDate(a.leave?.data?.end)||'').localeCompare(String(b.leave?.data?.expected_return||b.returnRecord?.data?.actual_return||leaveNextDate(b.leave?.data?.end)||'')));
 const selectable=filtered.filter(entry=>entry.kind==='leave'&&!entry.completed&&!entry.returnRecord&&!entry.leave.data?._archived&&entry.leave.data?.start<=today&&Boolean(employeeFor(entry)));
 const selectableIds=new Set(selectable.map(entry=>entry.leave.id));
 const ready=selectable.filter(entry=>{const expected=entry.leave.data.expected_return||leaveNextDate(entry.leave.data.end)||'';return confirmedReturnDate(entry.leave,returnActualDates[entry.leave.id]??(expected<=today?expected:''),today);});
 const selectedCount=selectable.filter(x=>returnSelected.includes(x.leave.id)).length;
 const reviewLeave=(l,employee)=>{setCompany(managerEmployeeCompany(l));setModule('leave');setSearch(employee?.data?.code||employee?.data?.name||'')};
 const openReturnRecord=r=>{setFormError('');setEdit({...r,data:{...r.data}})};
 return <section className="panel records return-unified-panel" dir="rtl">
 <div className="panel-head"><h2>سجل المباشرة بعد الإجازة الموحد</h2><span>{filtered.length} من {ordered.length} سجل · {company||'جميع الشركات'}</span></div>
 <div className="return-unified-toolbar">
 <label>الحالة <select aria-label="حالة طلب المباشرة" value={returnRegisterStatus} onChange={e=>{setReturnRegisterStatus(e.target.value);setReturnSelected([])}}>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label} ({key==='all'?ordered.length:ordered.filter(entry=>kindFor(entry)===key).length})</option>)}</select></label>
 <button type="button" title="تحديث بيانات الإجازات والموظفين" disabled={loading} onClick={refresh}>تحديث</button>
 {canBulkReturn&&<><button type='button' disabled={saving||!ready.length} onClick={()=>setReturnSelected(ready.map(x=>x.leave.id))}>تحديد جميع المؤهلين</button><button type='button' disabled={saving||!selectedCount} onClick={()=>setReturnSelected([])}>إلغاء التحديد</button><button type='button' className='primary' disabled={saving||!selectedCount} onClick={()=>gmConfirmReturnsBulk(selectable)}>اعتماد المباشرة الجماعية ({selectedCount})</button></>}
 </div>
 {filtered.length?<div className="table-wrap return-unified-scroll"><table className="return-unified-table"><thead><tr>{canBulkReturn&&<th>تحديد</th>}<th>الشركة / الموظف</th><th>رقم الطلب / المحضر</th><th>فترة الإجازة</th><th>المباشرة المتوقعة</th><th>تاريخ المباشرة الفعلي</th><th>التأخر</th><th>حالة الطلب</th><th>الإجراء</th></tr></thead>
 <tbody>{filtered.map(entry=>{const {leave,actualReturn,completed,returnRecord}=entry;const employee=employeeFor(entry),source=leave||returnRecord||employee,recordData=returnRecord?.data||{},leaveData=leave?.data||{},snapshot=leaveData.employee_snapshot||recordData.employee_snapshot||{};
 const expected=leaveData.expected_return||recordData.expected_return||leaveNextDate(leaveData.end||recordData.leave_end)||'';
 const started=Boolean(leaveData.start&&leaveData.start<=today),canSelect=Boolean(leave&&selectableIds.has(leave.id));
 const delay=leave&&entry.kind==='leave'?leaveReturnDelay(leaveData,completed?actualReturn:'',rows.filter(r=>r.module==='leave'&&r.id!==leave.id&&isReturnEligibleLeave(r)&&!r.data._archived&&r.data.employee_id===leaveData.employee_id).map(r=>r.data)):null;
 const project=rows.find(p=>p.module==='projects'&&p.id===(employee?.data.project_id||leaveData.project_id||recordData.project_id));
 const statusKind=kindFor(entry),due=leave?.annual_wage_reconciliation;
 const name=employee?.data?.name||snapshot.name||requestEmployeeName(source)||'غير محدد';
 return <tr key={entry.key} data-return-status={statusKind}>{canBulkReturn&&<td className="return-select-cell">{canSelect&&<input type='checkbox' aria-label={'تحديد مباشرة '+name} disabled={saving} checked={returnSelected.includes(leave.id)} onChange={e=>setReturnSelected(p=>e.target.checked?[...new Set([...p,leave.id])]:p.filter(id=>id!==leave.id))}/>}</td>}
 <td><strong>{name}</strong><small>{employee?.data?.code||snapshot.code||'—'} · {companyDisplayName(managerEmployeeCompany(source))}</small>{project&&<small>{project.data.name}</small>}</td>
 <td>{leaveData.document_no&&<code dir="ltr">{leaveData.document_no}</code>}{recordData.document_no&&<code dir="ltr">{recordData.document_no}</code>}{!leaveData.document_no&&!recordData.document_no&&'—'}{(returnRecord?.current_employee_manager_name||returnRecord?.current_project_manager_name)&&<small>{returnRecord.current_employee_manager_name||returnRecord.current_project_manager_name}</small>}{recordData.notes&&<details className="return-note"><summary>ملاحظة / سبب التصحيح</summary><small>{recordData.notes}</small></details>}</td>
 <td className="return-date-cell"><span dir="ltr">{leaveData.start||recordData.leave_start||'—'}</span><span dir="ltr">{leaveData.end||recordData.leave_end||'—'}</span></td>
 <td className="return-date-cell">{expected||'—'}</td>
 <td>{actualReturn||recordData.actual_return?<strong dir="ltr">{actualReturn||recordData.actual_return}</strong>:canBulkReturn&&canSelect?<input type='date' aria-label='تاريخ المباشرة الفعلي' min={leave.data.start} max={today} value={returnActualDates[leave.id]??(expected&&expected<=today?expected:'')} onChange={e=>setReturnActualDates(p=>({...p,[leave.id]:e.target.value}))}/>:<strong>—</strong>}</td>
 <td><strong style={{color:delay?.unpaidLateDays>0?'#a02e34':'#40543b'}}>{delay?.unpaidLateDays==null?'—':delay.unpaidLateDays+' يوم'}</strong></td>
 <td>{entry.kind==='approval'?<><span className="badge returned">بانتظار اعتماد الإجازة</span><small>{states[leave.status]||leave.status}</small></>:entry.kind==='missing'?<span className="badge returned">تحتاج ربط الإجازة</span>:statusKind==='record_status'?<span className={'badge '+returnRecord.status}>{states[returnRecord.status]||returnRecord.status}</span>:statusKind==='completed'?(due&&due.state!=='closed'?<span className="badge approved">تم تسجيل الحضور الفعلي</span>:<span className="badge approved">تمت المباشرة</span>):entry.historical?<span className="badge returned">بانتظار التوثيق التاريخي</span>:<span className="badge returned">{!started?'الإجازة لم تبدأ':expected&&expected>today?'قيد الإجازة':'بانتظار تسجيل المباشرة'}</span>}
 {due&&<small>{annualReviewLabels[due.state]} · سنة {due.year} · رصيد {due.remaining} يوم</small>}{entry.historical&&<small>إجازة تاريخية مؤكدة</small>}{!completed&&leave?.status==='finance'&&<small>اعتماد قديم بعد شؤون الموظفين</small>}{returnRecord?.data?._review_flags?.length>0&&<small className="review-warning">تحتاج {returnRecord.data._review_flags.length} بيانات للمراجعة</small>}</td>
 <td><div className="return-row-actions">
 {entry.kind==='approval'&&<button type="button" className="primary" onClick={()=>reviewLeave(leave,employee)}>فتح طلب الإجازة للاعتماد</button>}
 {entry.kind==='missing'&&<button type="button" onClick={()=>{setCompany(employeeSponsorshipCompany(employee,companies));setModule('leave');setSearch(employee.data.code||employee.data.name||'')}}>مراجعة طلبات الإجازة</button>}
 {returnRecord&&<><button type="button" onClick={()=>openReturnRecord(returnRecord)}>{completed&&user?.role==='admin'&&!entry.historical?'تصحيح تاريخ المباشرة (المدير العام)':returnRecord.status==='draft'&&permittedWrite(user||{},'returns')?'فتح / تعديل':'عرض محضر المباشرة'}</button>{requestFilesAccess(returnRecord).read&&<button type="button" onClick={()=>setLeaveAttachmentRow(returnRecord)}><FileText size={13}/>{requestFilesAccess(returnRecord).upload?'إرفاق / عرض المرفقات':'عرض المرفقات'}</button>}</>}
 {entry.kind==='leave'&&completed&&!returnRecord&&<span>تم تسجيل المباشرة</span>}
 {entry.kind==='leave'&&!completed&&!returnRecord&&!entry.historical&&<button type="button" disabled={saving||!started||!employee||!permittedWrite(user||{},'returns')} onClick={()=>{setFormError('');setEdit({company:leave.company,data:{leave_id:leave.id,employee_id:leave.data.employee_id,leave_start:leave.data.start||'',leave_end:leave.data.end||'',expected_return:expected,actual_return:expected&&expected<=today?expected:'',notes:''}})}}>تسجيل المباشرة</button>}
 {entry.kind==='leave'&&!completed&&!returnRecord&&canBulkReturn&&<button type="button" className="primary" disabled={saving||!canSelect} onClick={()=>gmConfirmReturn(leave,employee,expected,returnActualDates[leave.id]??expected)}>{due&&due.state!=='closed'?'تسجيل الحضور الفعلي':entry.historical?'اعتماد المباشرة التاريخية':'اعتماد المباشرة الفردية'}</button>}{canPrepareLeaveDues&&completed&&leave&&['required','returned'].includes(due?.state)&&<button type='button' disabled={saving} onClick={()=>annualWageAction(leave,'submit')}>إحالة تسوية أجور السنة للمالية</button>}{canBulkReturn&&completed&&leave&&due?.state==='reconciled'&&<button type='button' className='primary' disabled={saving} onClick={()=>annualWageAction(leave,'finalize')}>اعتماد إقفال السنة والمباشرة</button>}
 </div></td></tr>})}</tbody></table></div>:<p className="return-empty">لا توجد طلبات مطابقة للشركة والحالة المحددتين.</p>}
 <small className="return-register-note">حالة الموظف وحدها لا تثبت اعتماد الإجازة؛ يجب اعتمادها وتأكيد تاريخ الحضور الفعلي.</small>
 </section>;
 })()}
 {module!=='payroll'&&module!=='returns'&&!leaveFinancePane&&<section className={"panel records "+(module==='advances'?'loan-register-panel':module==='leave'?'leave-register-panel leave-compact-register':'')}><div className="panel-head"><div><h2>{module==='leave'?'سجل طلبات الإجازات الموحد':'سجل '+spec.label}</h2>{module==='advances'&&<small>متابعة الطلبات والاعتمادات والصرف والأقساط</small>}</div><span>{module==='leave'?leaveCompactEntries.length:list.length} سجل · {company||'جميع الشركات'}{module==='employees'&&list.length>displayList.length&&<> · عرض {displayList.length} <button type="button" onClick={()=>setEmployeeVisibleLimit(v=>v+60)}>عرض المزيد</button></>}</span></div>{module==='leave'&&<div className="leave-compact-toolbar" dir="rtl"><label>حالة الإجازة<select aria-label="فلتر حالة الإجازة" value={leaveRegisterApprovalFilter} onChange={e=>setLeaveRegisterApprovalFilter(e.target.value)}>{Object.entries(leaveApprovalFilterLabels).map(([key,value])=><option key={key} value={key}>{value} ({key==='all'?leaveCompactAll.length:leaveCompactAll.filter(entry=>entry.approval===key).length})</option>)}</select></label><label>حالة المستحقات<select aria-label="فلتر حالة المستحقات" value={leaveRegisterFinanceFilter} onChange={e=>setLeaveRegisterFinanceFilter(e.target.value)}>{Object.entries(leaveFinancialFilterLabels).map(([key,value])=><option key={key} value={key}>{value} ({key==='all'?leaveCompactAll.length:leaveCompactAll.filter(entry=>entry.financial.includes(key)).length})</option>)}</select></label><button type="button" onClick={()=>{setLeaveRegisterApprovalFilter('all');setLeaveRegisterFinanceFilter('all')}}>إظهار الكل</button>{permittedWrite(user||{},'leave')&&(()=>{const activeStaff=leaveRequestEmployees(rows,company,companies);
 const staff=activeStaff.filter(e=>searchWords.every(word=>normalizeSearch([e.data?.name,e.data?.code,e.code,companyDisplayName(employeeSponsorshipCompany(e,companies))].join(' ')).includes(word))).sort((a,b)=>String(a.data?.code||a.code||'').localeCompare(String(b.data?.code||b.code||''),'ar',{numeric:true}));
 return <details className="leave-staff-picker"><summary title="الموظفون النشطون — رفع طلب إجازة" aria-label="عرض الموظفين واختيار رفع الطلب">رفع طلب لموظف نشط ({staff.length})</summary>
 {staff.length?<div className="table-wrap" style={{maxHeight:280,overflow:'auto'}}><table><thead><tr><th>الرقم الوظيفي</th><th>الموظف</th><th>الشركة الكفيلة</th><th>شركة العمل</th><th>الرصيد المكتسب المتبقي (أيام)</th><th>إجازة السنة الأولى</th><th>رفع طلب</th></tr></thead><tbody>{staff.map(e=><tr key={e.id}><td>{e.data?.code||e.code||'—'}</td><td>{e.data?.name||'—'}</td><td>{companyDisplayName(employeeSponsorshipCompany(e,companies))}</td><td>{companyDisplayName(e.data?.working_company||e.company)}</td><td>{registerDisplay(e,{key:'current_leave'})}</td><td>{firstYearPolicyControl(e)}</td><td><button type="button" className="primary" onClick={()=>startEditWithEmployee(null,e)}>رفع طلب إجازة</button></td></tr>)}</tbody></table></div>:<p>لا يوجد موظفون نشطون مطابقون للشركة والبحث.</p>}</details>;
})()}</div>}{module==='advances'&&<div className="loan-register-filters" dir="rtl"><label>بحث في الطلبات<RegisterSearchInput  type="search" value={loanRegisterSearch} onCommit={setLoanRegisterSearch} placeholder="اسم الموظف أو رقم النموذج"/></label><label>حالة الطلب<select value={loanRegisterStatus} onChange={e=>setLoanRegisterStatus(e.target.value)}><option value="all">جميع الحالات</option><option value="pending">قيد الاعتماد</option><option value="payout">بانتظار الصرف</option><option value="paid">تم الصرف</option><option value="rejected">مرفوض</option></select></label><label>طريقة الاستقطاع<select value={loanRegisterMethod} onChange={e=>setLoanRegisterMethod(e.target.value)}><option value="all">جميع الطرق</option>{(enumOptions.advance_schedule||[]).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>شهر الطلب<input type="month" value={loanRegisterMonth} onChange={e=>setLoanRegisterMonth(e.target.value)}/></label><button type="button" onClick={()=>{setLoanRegisterSearch('');setLoanRegisterStatus('all');setLoanRegisterMethod('all');setLoanRegisterMonth('');setSearch('');setLinkedEmployee(null);setAdvanceBulkSelected([]);setAdvancePaymentSelected([])}}>مسح الفلاتر</button><small>تطبق الإجراءات الجماعية على النتائج المعروضة والمؤهلة فقط.</small></div>}{module==='advances'&&(user?.role==='admin'||isRequestFinanceActor(user))&&<div className="advance-bulk-horizontal" dir="rtl">{module==='advances'&&user?.role==='admin'&&<div dir="rtl" className="advance-bulk-actions" style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',padding:'8px 12px',borderBottom:'1px solid #d8c49b'}}><label style={{display:'flex',alignItems:'center',gap:5}}><input type="checkbox" checked={advanceBulkEligible.length>0&&advanceSelected.length===advanceBulkEligible.length} disabled={saving||!advanceBulkEligible.length} onChange={e=>setAdvanceBulkSelected(e.target.checked?advanceBulkEligible.map(r=>r.id):[])}/> تحديد الكل</label><button type="button" className="primary" disabled={saving||!advanceSelected.length} onClick={()=>approveAdvanceBulk(false)}>اعتماد المحدد</button><button type="button" className="primary" disabled={saving||!advanceBulkEligible.length} onClick={()=>approveAdvanceBulk(true)}>اعتماد الكل</button><small>{advanceSelected.length} محدد من {advanceBulkEligible.length} مؤهل · اعتماد إداري دون صرف</small>{advanceBulkBlocked.length>0&&<details><summary>طلبات مستثناة للمراجعة ({advanceBulkBlocked.length})</summary><ul>{advanceBulkBlocked.map(r=><li key={r.id}>{rows.find(e=>e.module==='employees'&&e.id===r.data?.employee_id)?.data?.name||r.code||r.id} — سجل مؤرشف أو محذوف أو غير متاح</li>)}</ul></details>}</div>}{module==='advances'&&isRequestFinanceActor(user)&&<div dir="rtl" className="advance-bulk-actions" style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',padding:'8px 12px',borderBottom:'1px solid #d8c49b'}}><label><input type="checkbox" checked={advancePaymentEligible.length>0&&advancePaymentChecked.length===advancePaymentEligible.length} disabled={saving||!advancePaymentEligible.length} onChange={e=>setAdvancePaymentSelected(e.target.checked?advancePaymentEligible.map(r=>r.id):[])}/> تحديد السلف للصرف</label><button type="button" className="primary" disabled={saving||!advancePaymentChecked.length} onClick={finalizeAdvanceBulk}>اعتماد مبلغ الصرف وتقييده جماعيًا</button><small>{advancePaymentChecked.length} من {advancePaymentEligible.length} · إجمالي المحدد {money(advancePaymentChecked.reduce((n,r)=>n+Number(r.data.amount),0))} ر.س</small>{advancePaymentProgress&&<span role="status">تمت معالجة {advancePaymentProgress.done} من {advancePaymentProgress.total} · نجح {advancePaymentProgress.success} · تعذر {advancePaymentProgress.failed}</span>}</div>}</div>}{!(module==='leave'?leaveCompactEntries.length:list.length)?<div className="empty"><Building2 size={34}/><h3>{loading?'جارٍ تحميل البيانات…':'لا توجد سجلات بعد'}</h3><p>اختر الشركة وأضف {spec.singular} لبدء العمل.</p></div>:<div className={"table-wrap "+(module==='advances'?'loan-register-scroll':module==='leave'?'leave-register-scroll':'')}><table key={module} className={module==='leave'?'leave-register-horizontal':module==='employees'?(['project_manager','projects_director'].includes(user?.role)?'employee-register employee-register-limited employee-register-compact':'employee-register employee-register-compact'):module==='work_suspensions'?'suspension-register':undefined}><thead><tr>{module==='advances'&&user?.role==='admin'&&<th>تحديد</th>}{module==='leave'?<><th className="leave-identity-col">الموظف / الشركة / رقم الطلب</th><th className="leave-details-col">بيانات الإجازة</th></>:<><th>الشركة</th>{module==='leave_dues'&&<th>الموظف / الرقم الوظيفي</th>}{module!=='employees'&&!tableFields.some(f=>f.key==='document_no')&&<th>رقم النموذج</th>}{tableFields.map(f=><th key={module+':'+f.key}>{f.label}</th>)}{['advances','resignations','warnings','returns','terminations','leave_dues','settlements','appointments','work_suspensions','scheduled_deductions','repayments'].includes(module)&&<th>المدير المباشر الحالي</th>}</>}{module==='project_managers'&&<th>المشاريع والموظفون المرتبطون</th>}{module==='payroll'&&<th>صافي الراتب</th>}{module==='advances'&&<><th>شركة / مركز تحميل السلفة</th><th>الرصيد المتبقي</th></>}{module==='leave'&&<><th className="leave-balance-col">رصيد الإجازة (يوم)</th><th className="leave-payment-col">المبلغ المستحق / المصروف</th></>}{['leave','advances','resignations'].includes(module)&&<th className="approval-stage-header">{module==='leave'?'حالة الإجازة':'مسار الاعتماد والقرار'}</th>}{module==='leave'&&<th className="leave-approval-sequence-col">تسلسل الاعتماد</th>}<th>{module==='employees'?'حالة الموظف':module==='leave'?'حالة المستحقات':'حالة الطلب'}</th><th>الإجراء</th></tr></thead><tbody>{(module==='leave'?leaveCompactEntries:displayList.map(row=>({row}))).map(entry=>{const row=entry.row;
 if(module==='leave'&&entry.kind==='review'){const item=entry.reviewItems[0],subject=item.leave||item.dues,d=item.leave?leavePreparationDetails(item):null,fin=item.dues?leaveFinanceDetails(item.dues):null;
 return <tr key={entry.key} className="leave-review-only-row"><td className="leave-identity-col"><div className="leave-identity-stack"><strong>{d?.name||fin?.employeeName||'—'}</strong><small>{d?.number||fin?.employeeNumber||'—'} · {companyDisplayName(managerEmployeeCompany(subject))}</small><code dir="ltr">{d?.requestNo||fin?.leaveNo||'—'}</code></div></td><td><div className="leave-details-stack"><span dir="ltr">{d?.start||fin?.start||'—'} — {d?.end||fin?.end||'—'}</span></div></td><td>—</td><td>{entry.reviewItems.map(review=><div key={review.dues?.id||review.leave?.id}>{review.dues?.data?.net!=null?money(review.dues.data.net)+' ر.س':'لم يُحتسب'}{leaveCompactReviewAction(review)}</div>)}</td><td>{leaveCompactApprovalBadge(item.leave)}</td><td className="leave-approval-sequence-col"><LeaveApprovalSequence row={item.leave} managerName={item.leave?managerDirectoryForRequest(item.leave,item.leave.company)?.direct_name:undefined}/></td><td>{leaveCompactFinancialState(entry)}</td><td>{item.leave&&<button type="button" onClick={()=>{setFormError('');setEdit({...item.leave,data:{...item.leave.data}})}}>عرض الطلب</button>}</td></tr>;}
 const approvable=!(module==='settlements'&&row.data?.source==='resignation')&&permission(user||{},module,'approve')&&!operationalModules.includes(module)&&module!=='repayments'&&module!=='leave_dues'&&!['approved','paid','rejected','completed','cancelled'].includes(row.status)&&requestCanApprove(row);return <tr key={row.id} data-leave-state={module==='leave'?entry.approval:undefined}>{module==='advances'&&user?.role==='admin'&&<td><input type="checkbox" aria-label={'تحديد طلب '+(row.data?.document_no||row.id)} disabled={saving||!advanceBulkIds.has(row.id)} checked={advanceBulkIds.has(row.id)&&advanceBulkSelected.includes(row.id)} onChange={e=>setAdvanceBulkSelected(p=>e.target.checked?[...new Set([...p,row.id])]:p.filter(id=>id!==row.id))}/></td>}{module==='leave'?<><td className="leave-identity-col"><div className="leave-identity-stack"><strong>{requestEmployeeName(row)}</strong><small className="leave-employee-number">{requestEmployeeRecord(row,requestRecordIndex)?.data?.code||requestEmployeeRecord(row,requestRecordIndex)?.code||row.data?.employee_snapshot?.code||'—'} · {companyDisplayName(managerEmployeeCompany(row))}</small>{managerEmployeeCompany(row)!==canonicalCompany(row.company)&&<small>شركة القيد: {companyDisplayName(row.company)}</small>}<code dir="ltr">{row.data?.document_no||'—'}</code><small>المدير المباشر: {row.current_employee_manager_name||row.current_project_manager_name||'—'}</small></div></td><td className="leave-details-col"><div className="leave-details-stack"><strong>{display(row,{key:'leave_type',type:'leave_type'})}</strong><span>{display(row,{key:'leave_payment',type:'leave_payment'})}</span><div className="leave-period" dir="ltr">{row.data?.start||'—'} — {row.data?.end||'—'}</div><small>مدة الإجازة: <b className="leave-number">{row.data.days??'—'}</b> يوم · غير مدفوعة: <b className="leave-number">{display(row,{key:'unpaid_days',type:'number'})}</b></small><small>تاريخ الطلب: {row.data?.request_date||'—'}</small>{(row.data?.contact_phone||row.data?.replacement)&&<details className="leave-extra-details"><summary>بيانات التواصل والبديل</summary><small>هاتف التواصل: {display(row,{key:'contact_phone'})}</small><small>الموظف البديل: {display(row,{key:'replacement'})}</small></details>}</div></td></>:<><td><span className="company-tag">{companyDisplayName(managerEmployeeCompany(row))}</span>{isEmployeeRequestModule(row.module)&&managerEmployeeCompany(row)!==canonicalCompany(row.company)&&<small style={{display:'block'}}>{row.module==='advances'?'سند الصرف':'شركة القيد'}: {companyDisplayName(row.company)}</small>}</td>{module==='leave_dues'&&(()=>{const d=leaveFinanceDetails(row);return <td style={{minWidth:160}}><strong>{d.employeeName}</strong><small style={{display:'block'}}>{d.employeeNumber!=='—'?'الرقم الوظيفي: '+d.employeeNumber:'الرقم الوظيفي غير متاح'}</small>{d.employeeJob&&<small style={{display:'block'}}>{d.employeeJob}</small>}</td>})()}{module!=='employees'&&!tableFields.some(f=>f.key==='document_no')&&<td><code dir="ltr">{row.data?.document_no||'—'}</code></td>}{tableFields.map(f=><td data-employee-field={module==='employees'?f.key:undefined} data-suspension-field={module==='work_suspensions'?f.key:undefined} key={module+':'+f.key}>{module==='employees'&&f.key==='current_leave'?(()=>{const v=employeeRegisterRead(row,'current_leave');return <strong title={row.employee_leave_summary?.reserved>0?'يشمل حجز '+row.employee_leave_summary.reserved+' يوم لإجازات مستقبلية':row.employee_leave_summary?.firstYear?'رصيد مكتسب حتى اليوم، مستقل عن إذن استخدامه قبل إكمال السنة الأولى':'رصيد الإجازات المكتسب المتبقي'} style={{whiteSpace:'nowrap',color:typeof v==='number'?(v>0?'#21633e':v<0?'#a42626':'#59655a'):'#925d27'}}>{registerDisplay(row,f)}</strong>})():module==='employees'&&f.key==='first_year_leave_policy'?firstYearPolicyControl(row):module==='employees'&&f.key==='name'&&row.can_edit_employee_profile===true?<div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}><strong>{registerDisplay(row,f)}</strong><button type="button" disabled={saving} aria-label={'تعديل بيانات '+row.data.name} onClick={()=>openManagerProfile(row)}>تعديل</button><button type="button" disabled={saving} onClick={()=>openEmployee(row,true)}>عرض</button></div>:module==='employees'&&f.key==='sponsorship'?<span style={{display:'inline-block',whiteSpace:'nowrap',fontWeight:700,color:registerDisplay(row,f)==='على الكفالة'?'#21633e':registerDisplay(row,f)==='خارج الكفالة'?'#a42626':'#6b7280'}}>{registerDisplay(row,f)}</span>:module==='employees'&&f.key==='manager'?<EmployeeDirectManagerCell employee={row} rows={rows} managers={employeeManagerOptions[row.company]||[]} disabled={saving||!['admin','hr'].includes(user?.role)||!permittedWrite(user||{},'employees')||row.data?._archived} onSave={saveEmployeeDirectManager}/>:(module==='employees'&&['iqama_expiry','health_insurance_expiry'].includes(f.key)||module==='vehicles'&&f.key.endsWith('_expiry')||module==='office_rents'&&(f.key==='end'||f.key==='due_date'&&Number(row.data.paid_amount||0)<Number(row.data.annual_amount||0)))?(()=>{const a=iqamaAlert(row.data?.[f.key],iqamaDay);return <span style={{color:a.color,fontWeight:700,whiteSpace:'nowrap'}}>{row.data?.[f.key]||'—'}<small style={{display:'block'}}>● {a.label}{Number.isFinite(a.days)?' · '+a.days+' يوم':''}</small></span>})():module==='work_suspensions'&&['notes','salary_instruction'].includes(f.key)?<div className="suspension-register-text">{display(row,f)}</div>:module==='employees'?registerDisplay(row,f):display(row,f)}</td>)}{['advances','resignations','warnings','returns','terminations','leave_dues','settlements','appointments','work_suspensions','scheduled_deductions','repayments'].includes(module)&&<td>{row.current_employee_manager_name||row.current_project_manager_name||'—'}</td>}</>}{module==='project_managers'&&<td>{(()=>{
 const overview=managerStaffOverview(rows,row.data?.email,row.company,saudiDate());
 return <details style={{minWidth:260,fontSize:12}}><summary style={{cursor:'pointer',fontWeight:600}}>{overview.ownedCount} مشروع بإدارته · {overview.independentCount} مشروع بتخصيص مستقل · {overview.employeeCount} موظف</summary>
 <div style={{display:'grid',gap:8,maxHeight:300,overflowY:'auto',padding:6}}>
 {overview.groups.map(g=><div key={g.id} style={{borderBottom:'1px solid #e8dfce',paddingBottom:5}}><strong>{g.name}</strong><small style={{display:'block'}}>{g.ownsProject?'مشروع بإدارته':'تخصيص موظفين مستقل'} · {g.staff.length} موظف</small>{g.staff.map(e=><div key={e.id}>{e.data?.name||e.data?.code||'غير مسمى'}</div>)}</div>)}
 {!overview.groups.length&&<small>لا توجد مشاريع أو موظفون مخصصون لهذا المدير</small>}
 </div></details>;
 })()}</td>}{module==='payroll'&&<td>{money(row.data.net)} ر.س</td>}{module==='advances'&&<td>{(()=>{const a=advanceCostAllocation(row),p=rows.find(r=>r.module==='projects'&&r.id===a.project_id&&r.company===a.company);return <>{companyDisplayName(a.company)}<small style={{display:'block'}}>{p?[p.data?.code||p.code,p.data?.name].filter(Boolean).join(' — '):[a.project_code,a.project_name].filter(Boolean).join(' — ')||'غير محدد'}</small></>})()}</td>}{module==='advances'&&<td>{money(Number(row.data.amount)-rows.filter(r=>r.module==='repayments'&&r.data.advance_id===row.id).reduce((n,r)=>n+Number(r.data.amount),0))} ر.س</td>}{module==='leave'&&<>{(()=>{const b=leaveBalanceFor(row.data.employee_id,row.company,{...row.data,id:row.id});
 const dues=rows.find(r=>r.module==='leave_dues'&&r.company===row.company&&!r.data?._deleted&&r.data?.leave_id===row.id&&r.data?.source!=='balance_settlement');
 const reviewItems=entry.reviewItems||[],reviewedDueIds=new Set(reviewItems.map(item=>item.dues?.id).filter(Boolean));
 const reviewedOrdinary=reviewItems.some(item=>item.dues?item.dues.id===dues?.id:!dues);
 const historicalValue=leaveFinancialDetailsAllowed()&&row.status==='historical_consumed'?leaveBalanceValuation(b.after,row.data.leave_salary_basis):null;
 const registerEmployee=requestEmployeeRecord(row,requestRecordIndex);
 const registerTickets=row.leave_ticket_balance||registerEmployee?.employee_ticket_summary;
 const registerAnnual=row.employee_settlement_years||registerEmployee?.employee_settlement_years;
 const historicalDraft=rows.find(r=>r.module==='leave_dues'&&r.company===row.company&&r.data?.leave_id===row.id&&r.data?.source==='balance_settlement'&&isEditableLeaveDues(r)&&!r.data?._deleted&&!r.data?._archived);
 const settlementYears=canPrepareLeaveDues&&permission(user||{},'leave_dues','approve')&&permittedWrite(user||{},'leave')&&permission(user||{},'leave','edit')?availableLeaveSettlementYears(registerAnnual,registerTickets,forwardedLeaveSettlementYears(rows,row.data.employee_id),historicalDraft):[];
 const returnedForParent=leavePreparationAccess?returnedLeaveDuesForParent(rows,row):[];
 const preparationItem=leavePreparationAll.find(item=>item.leave.id===row.id&&item.leave.company===row.company&&item.dues?.data?.source!=='balance_settlement');
 const pendingPreparation=canPrepareLeaveDues&&['draft','project_manager','projects_director','hr','finance'].includes(row.status)&&!row.leave_dues_eligibility?.payroll_review_required&&(Number(row.leave_dues_eligibility?.payable_wage_days??row.leave_dues_eligibility?.paid)>0||row.data.ticket==='yes'&&Number(registerTickets?.available_for_request??registerTickets?.available)>0);
 const ordinaryPreparation=Boolean(preparationItem||pendingPreparation);
 const goldDueStyle={background:'#c7a46a',borderColor:'#a88040',color:'#2b2112',fontWeight:800};
 const approvedLeave=row.status==='approved';
 const canPayout=assignedDuesFinance&&permission(user||{},'leave_dues','pay');
 const paid=dues?.status==='paid'&&Boolean(dues.data?.paid_at)&&Boolean(dues.data?.payment_reference);
 return <><td className="leave-balance-col"><div className="leave-balance-grid"><div title={b.request_asOf||''}><small title="المستحق بتاريخ الإجازة">المستحق</small><b>{leaveDaysText(b.request_entitled)}</b></div><div><small title="المستهلك سابقًا">المستهلك</small><b>{leaveDaysText(b.request_used)}</b></div><div><small>قبل الطلب</small><b>{leaveDaysText(b.before)}</b></div><div className="leave-balance-after" title={b.reason||''}><small>بعد الطلب</small><b>{leaveDaysText(b.after)}</b></div></div></td>
 <td className="leave-payment-col"><div className="leave-payment-value">{reviewItems.map(item=><div key={item.dues?.id||item.leave?.id}>{item.dues?.data?.net!=null?<b>{money(item.dues.data.net)} ر.س</b>:'لم يُحتسب'}</div>)}{reviewItems.length>0&&(!dues||reviewedDueIds.has(dues.id))?null:returnedForParent.some(d=>!reviewedDueIds.has(d.id))?returnedForParent.filter(d=>!reviewedDueIds.has(d.id)).map(d=><div key={d.id}><b>{money(d.data.net)} ر.س</b><small style={{display:'block'}}>{d.data.document_no||d.id}</small></div>):row.status==='historical_consumed'&&dues?.data?.source!=='balance_settlement'?<><span>قيد تاريخي — لا صرف مكرر</span>{historicalValue&&<small style={{display:'block'}}>قيمة الرصيد التقديرية بتاريخ الطلب: {money(historicalValue.fullValue)} ر.س</small>}</>:dues?money(dues.data?.net)+' ر.س':approvedLeave?'لم يُعد بيان المستحقات':'—'}</div>
 
 <div className="leave-payment-actions" role="group" aria-label="صرف المبلغ">{reviewItems.map(item=><Fragment key={item.dues?.id||item.leave?.id}>{leaveCompactReviewAction(item)}</Fragment>)}
 {returnedForParent.length>0?returnedForParent.filter(d=>!reviewedDueIds.has(d.id)).map(d=><button key={d.id} type="button" className="primary" disabled={saving} onClick={()=>openLeavePreparation({leave:row,dues:d,phase:'returned'})}>مراجعة المستحقات المعادة {returnedForParent.length>1?(d.data.settlement_year||d.data.document_no||''):''}</button>):row.status==='historical_consumed'?<>{settlementYears.length>0&&(!historicalDraft||!reviewedDueIds.has(historicalDraft.id))&&<button type='button' className='primary' style={goldDueStyle} disabled={saving} onClick={()=>{if(historicalDraft)return openLeaveFinanceRecord(historicalDraft);setDuesPayment({method:'bank',reference:''});setLinkedFinance({kind:'leave_dues',parentId:row.id,balanceSettlement:true,settlementYear:settlementYears[0].date,settlementFare:undefined,travel_amount:'0',other_amount:'0',deductions:'0'})}}>إعداد المستحقات</button>}{!canPrepareLeaveDues&&<button type='button' disabled={saving} onClick={()=>{setDuesPayment({method:'bank',reference:''});setLinkedFinance({kind:'leave_dues',parentId:row.id,balanceSettlement:false,travel_amount:'0',other_amount:'0',deductions:'0'})}}>عرض الرصيد التاريخي</button>}</>:<> {row.status==='finance'&&<button type="button" disabled={saving||!['admin','hr'].includes(user?.role)} onClick={()=>transition(row)}>استكمال اعتماد الإجازة</button>}{paid?<button type="button" onClick={()=>setLinkedFinance({kind:'leave_dues',parentId:row.id,amount:'',date:saudiDate(),reference:'',method:'bank',travel_amount:'0',other_amount:'0',deductions:'0',notes:''})}>عرض إيصال الصرف</button>:
 (dues||ordinaryPreparation)&&!reviewedOrdinary?<button type="button" className={canPayout||ordinaryPreparation?'primary':''} style={ordinaryPreparation?goldDueStyle:undefined} disabled={saving||(!approvedLeave&&!['draft','project_manager','projects_director','hr','finance'].includes(row.status))} onClick={()=>{setDuesPayment({method:'bank',reference:''});setLinkedFinance({kind:'leave_dues',parentId:row.id,amount:'',date:saudiDate(),reference:'',method:'bank',travel_amount:dues?.data?.travel_amount??0,other_amount:dues?.data?.other_amount??0,deductions:dues?.data?.deductions??0,notes:dues?.data?.notes||'',ticket_description:dues?.data?.ticket_description||'',other_description:dues?.data?.other_description||'',deduction_reason:dues?.data?.deduction_reason||'',payment_note:dues?.data?.payment_note||''})}}>{dues&&duesAwaitFinance(dues)?(assignedDuesFinance?'مراجعة واعتماد المالية':'عرض المستحقات المحالة'):dues?.status==='finance_approved'?(canPayout?'اعتماد الصرف وحفظ السند':'عرض المستحقات المعتمدة'):ordinaryPreparation?(dues?'استكمال بيان المستحقات':'إعداد المستحقات'):'عرض بيان المستحقات'}</button>:null}{approvedLeave&&!ordinaryPreparation&&settlementYears.length>0&&(!historicalDraft||!reviewedDueIds.has(historicalDraft.id))&&<button type='button' className='primary' style={goldDueStyle} disabled={saving} onClick={()=>{if(historicalDraft)return openLeaveFinanceRecord(historicalDraft);setLinkedFinance({kind:'leave_dues',parentId:row.id,balanceSettlement:true,settlementYear:settlementYears[0].date,settlementFare:undefined,travel_amount:'0',other_amount:'0',deductions:'0'})}}>إعداد المستحقات</button>}{paid&&canPayout&&permission(user||{},'leave_dues','print')&&<button type='button' onClick={()=>printLeaveDuesReceipt(dues)}>طباعة السند</button>}</>}
 </div></td></>})()}</>}{['leave','advances','resignations'].includes(module)&&<td className="approval-stage-td">{module==='leave'?<div className="leave-approval-summary">{leaveCompactApprovalBadge(row)}{row.data?.return_review?.to===row.status&&row.data.return_review.reason&&<small className="leave-return-reason">سبب الإعادة: {row.data.return_review.reason}</small>}{row.status==='rejected'&&row.data?.rejection_reason&&<small className="leave-return-reason">{row.data.rejection_reason}</small>}{canSubmitOfficeDraft(row)&&!permission(user||{},row.module,'approve')&&<button type="button" className="primary" disabled={saving} onClick={()=>transition(row)}>تقديم الطلب لإدارة المشاريع</button>}
 {approvable&&['draft','project_manager','projects_director','hr'].includes(row.status)&&<div className="leave-stage-actions"><button type="button" className="primary" disabled={saving} onClick={()=>transition(row)}>{directManagerReturnReview(row)?'إعادة إرسال':row.status==='draft'?'إرسال للاعتماد':'اعتماد المرحلة'}</button>{row.status!=='draft'&&<button type="button" disabled={saving} onClick={async()=>{const note=await askComment('سبب الإعادة للمراجعة');if(note)transition(row,'return',note)}}>إعادة</button>}</div>}
 </div>:<>{canSubmitOfficeDraft(row)&&!permission(user||{},row.module,'approve')&&<button type="button" className="primary" disabled={saving} onClick={()=>transition(row)}>تقديم الطلب لإدارة المشاريع</button>}{row.status==='historical_consumed'?<span className="badge approved">قيد تاريخي مؤكد — لا يحتاج اعتمادًا جديدًا</span>:<ApprovalCompactStrip row={row} managerName={managerDirectoryForRequest(row,row.company)?.direct_name} approvable={module==='advances'?false:approvable} onReview={canReviewReturned(row)?()=>setEdit({...row,data:{...row.data}}):undefined} saving={saving} canFinance={false} onFinanceApprove={()=>financeApproveAdvance(row)} onDisburse={()=>disburse(row)} onApprove={()=>transition(row)} onReturn={async()=>{const note=await askComment('سبب الإعادة للمراجعة');if(note)transition(row,'return',note)}} onReject={async()=>{const note=await askComment('سبب الرفض');if(note)transition(row,'reject',note)}}/>}</>}
 </td>}{module==='leave'&&<td className="leave-approval-sequence-col"><LeaveApprovalSequence row={row} managerName={managerDirectoryForRequest(row,row.company)?.direct_name||row.current_employee_manager_name||row.current_project_manager_name}/></td>}<td>{module==='leave'?leaveCompactFinancialState(entry):<div className={module==='employees'?'employee-status-horizontal':'record-status-stack'}><span className={'badge '+(module==='leave'&&leavePreparationAccess&&returnedLeaveDuesForParent(rows,row).length?'returned':row.status)}>{module==='employees'?registerDisplay(row,{key:'employment_status'}):module==='settlements'&&row.data?.source==='resignation'?settlementStageLabel(row):module==='advances'?row.status==='paid'?'تم القيد والصرف':row.status==='approved'||row.status==='finance_approved'?'قيد العمل':states[row.status]||row.status:module==='leave'?(()=>{if(row.status==='rejected')return 'مرفوض';if(leavePreparationAccess&&returnedLeaveDuesForParent(rows,row).length)return 'إجازة معتمدة — معادة من المالية';if(row.status==='historical_consumed')return 'إجازة تاريخية مستهلكة';if(row.data?.return_review?.to===row.status)return 'معاد للمراجعة — '+(states[row.status]||row.status);const dues=rows.find(r=>r.module==='leave_dues'&&r.company===row.company&&!r.data?._deleted&&r.data?.leave_id===row.id);return dues?.status==='paid'&&dues.data?.paid_at&&dues.data?.payment_reference?'تم الصرف':dues&&duesAwaitFinance(dues)?'بانتظار اعتماد المالية':dues?.status==='finance_approved'?'معتمد من المالية — بانتظار الصرف':dues?'قيد إعداد واعتماد المستحقات':'لم يُعد بيان المستحقات'})():module==='work_suspensions'?(row.status==='approved'?'قرار إيقاف معتمد':row.status==='completed'?'تم رفع الإيقاف':row.status==='rejected'?'مرفوض':'بانتظار اعتماد إدارة المشاريع'):module==='scheduled_deductions'?(row.status==='approved'?(row.data.finance_approval_at?'معتمد ماليًا للقيد':'مقيد سابقًا — بانتظار توثيق المالية'):row.status==='finance'?'معتمد إداريًا — بانتظار المالية':row.status==='rejected'?'مرفوض':'بانتظار اعتماد إدارة المشاريع'):module==='office_rents'?(Number(row.data.paid_amount||0)>=Number(row.data.annual_amount||0)?'مسدد بالكامل':Number(row.data.paid_amount||0)>0?'مسدد جزئيًا':'غير مسدد'):operationalModules.includes(module)?'مسجل':states[row.status]||row.status}</span>{module==='employees'&&hasSalaryHold(row)&&employeeStatusLabel(row)==='غير نشط'&&<small className="badge returned" title="حجب الراتب مستقل عن حالة العمل">إيقاف الراتب</small>}{module==='leave'&&leavePreparationAccess&&returnedLeaveDuesForParent(rows,row).map(d=><small key={d.id} style={{display:'block',color:'#94352b',whiteSpace:'normal'}}>سبب الإعادة: {d.data.dues_approval.finance_return_reason}</small>)}{module==='scheduled_deductions'&&row.status==='approved'&&row.data?.deduction_overcollection?.refund_due_cents>0&&<small style={{display:'block',color:'#245a42',fontWeight:700}}>فرق لصالح الموظف: {money(row.data.deduction_overcollection.refund_due_cents/100)} ر.س · بانتظار التسوية</small>}{row.data._review_flags?.length>0&&<small className="review-warning">تحتاج {row.data._review_flags.length} بيانات للمراجعة</small>}</div>}</td><td><div className={module==='employees'?'row-actions employee-actions-horizontal':module==='work_suspensions'?'row-actions suspension-actions':module==='leave'?'row-actions leave-register-row-actions':'row-actions'}>{module==='leave_dues'&&['paid','finance_approved'].includes(row.status)?<button type="button" disabled={saving||!permission(user||{},'salary_data','view')||!permission(user||{},'leave_dues','print')||!leaveDuesRegisterReceiptKind(row,requestApprovalOwners.finance.email)} onClick={()=>printLeaveDuesReceipt(row)}>{row.status==='paid'?'عرض وطباعة السند':'عرض وطباعة البيان المعتمد'}</button>:module==='employees'?<>
 <button type="button" onClick={()=>openEmployee(row,true)}>عرض</button>{financialDetailsAllowed()&&<button type="button" onClick={()=>openFinancialDetails(row)}>التفاصيل المالية</button>}
 {row.can_edit_employee_profile&&<button type="button" className={wideHrEmployeeForm?'primary':undefined} onClick={()=>openManagerProfile(row)}>{wideHrEmployeeForm?'تعديل':'تعديل بيانات الموظف'}</button>}
 {row.can_assign_projects&&<button type="button" onClick={()=>openProjectAssignment(row)}>تخصيص المشاريع</button>}
 {['admin','hr','finance'].includes(user?.role)&&permittedRead(user||{},'employees')&&<button type="button" onClick={()=>setContractEmployee(row)}><FileText size={13}/>{permittedWrite(user||{},'employees')?'إرفاق العقد':'عرض العقد'}</button>}
 {!managerEmployeeRole&&!wideHrEmployeeForm&&!row.can_edit_employee_profile&&permittedWrite(user||{},'employees')&&<button type="button" onClick={()=>openEmployee(row,false)}>تعديل</button>}
 {permittedWrite(user||{},'employees')&&['admin','hr'].includes(user?.role)&&<button type="button" disabled={saving} onClick={()=>archiveEmployee(row,Boolean(row.data?._archived))}>{row.data?._archived?'استعادة الموظف':'حذف'}</button>}
 </>:<>{module==='work_suspensions'&&<>
 {row.status==='approved'&&permittedWrite(user||{},module)&&(user?.role==='admin'||permissionMap(user?.permissions)['approved_suspension:edit']===true)&&<button type="button" onClick={()=>setEdit({...row,data:{...row.data},amendingSuspension:true})}>تعديل القرار المعتمد</button>}
 {permission(user||{},module,'print')&&<button type="button" onClick={()=>printSelectedRequest(row)}>طباعة الطلب</button>}
 {permittedWrite(user||{},module)&&permission(user||{},module,'delete')&&['draft','rejected','completed'].includes(row.status)&&<button type="button" className="danger-action" disabled={saving} onClick={()=>deleteSuspensionRequest(row)}>حذف الطلب</button>}
 </>}{module==='work_suspensions'&&['admin','projects_director'].includes(user?.role)&&permission(user||{},module,'approve')&&<>{row.status==='draft'&&<><button type="button" className="primary" disabled={saving} onClick={()=>transition(row)}>اعتماد الإيقاف</button><button type="button" disabled={saving} onClick={async()=>{const note=await askComment('سبب الرفض');if(note?.trim())transition(row,'reject',note)}}>رفض</button></>}{row.status==='approved'&&<button type="button" disabled={saving} onClick={async()=>{const note=await askComment('سبب رفع الإيقاف');if(!note?.trim())return;const actual=window.prompt('تاريخ المباشرة الفعلي (YYYY-MM-DD)',today);if(actual)transition(row,'return',note,actual)}}>رفع الإيقاف</button>}</>}{module==='scheduled_deductions'&&row.status==='draft'&&['admin','projects_director'].includes(user?.role)&&permission(user||{},module,'approve')&&<><button type="button" className="primary" disabled={saving} onClick={()=>transition(row)}>اعتماد إدارة المشاريع</button><button type="button" className="danger-action" disabled={saving} onClick={async()=>{const note=await askComment('سبب رفض الخصم');if(note?.trim())transition(row,'reject',note)}}>رفض</button></>}{module==='scheduled_deductions'&&canAmendApprovedDeduction(user,row,permission)&&permittedRead(user||{},module)&&<button type="button" className="primary" disabled={saving} onClick={()=>openApprovedDeductionAmendment(row)}>تعديل الخصم المعتمد</button>}{module==='scheduled_deductions'&&(row.status==='finance'||row.status==='approved'&&!row.data.finance_approval_at)&&isRequestFinanceActor(user)&&permission(user||{},module,'approve')&&<><button type="button" className="primary" disabled={saving} onClick={()=>{if(window.confirm('تأكيد اعتماد المالية للخصم دون تكرار القيد؟'))transition(row)}}>اعتماد المالية للخصم</button>{row.status==='finance'&&<button type="button" disabled={saving} onClick={async()=>{const note=await askComment('سبب رفض المالية');if(note?.trim())transition(row,'reject',note)}}>رفض المالية</button>}</>}{module==='advances'&&<div className="advance-row-actions" dir="rtl" style={{display:'flex',flexDirection:'row',alignItems:'center',flexWrap:'nowrap',gap:6,minWidth:'max-content'}}>
 <button type="button" onClick={()=>setEdit({...row,data:{...row.data}})} >{canReviewReturned(row)?'مراجعة الطلب':(row.status==='draft'||(user?.role==='admin'&&row.status!=='paid'))&&permittedWrite(user||{},'advances')?'تعديل':'عرض'}</button>
 {row.status==='draft'&&permittedWrite(user||{},'advances')&&permission(user||{},'advances','approve')&&(!directManagerReturnReview(row)||returnedReviewIsReady(row))&&<button type="button" className="primary" disabled={saving} onClick={()=>transition(row)}>إرسال</button>}
 {['project_manager','projects_director','hr'].includes(row.status)&&approvable&&<button type="button" className="primary" disabled={saving} onClick={()=>transition(row)}>اعتماد</button>}
 {['project_manager','projects_director','hr'].includes(row.status)&&approvable&&<button type="button" disabled={saving} onClick={async()=>{const reason=await askComment('سبب إعادة الطلب للمراجعة');if(reason?.trim())transition(row,'return',reason)}}>إعادة</button>}
 {['project_manager','projects_director','hr'].includes(row.status)&&approvable&&<button type="button" className="danger-action" disabled={saving} onClick={async()=>{const reason=await askComment('سبب رفض السلفة');if(reason?.trim())transition(row,'reject',reason)}}>رفض</button>}
 {(row.status==='draft'||(user?.role==='admin'&&row.status!=='paid'))&&['admin','hr'].includes(user?.role)&&permittedWrite(user||{},'advances')&&permission(user||{},'advances','edit')&&<button type="button" className="danger-action" disabled={saving} onClick={()=>deleteDraftRequest(row)}>حذف</button>}
 {user?.role==='admin'&&['draft','project_manager','projects_director','hr','finance'].includes(row.status)&&<button type="button" className="primary" disabled={saving} onClick={()=>gmApproveAllStages(row)}>اعتماد السلفة وقيدها</button>}
 {['approved','finance_approved'].includes(row.status)&&isRequestFinanceActor(user)&&<label title="تحديد السلفة للصرف الجماعي"><input type="checkbox" aria-label="تحديد السلفة للصرف الجماعي" disabled={saving||!advancePaymentIds.has(row.id)} checked={advancePaymentSelected.includes(row.id)} onChange={e=>setAdvancePaymentSelected(p=>e.target.checked?[...new Set([...p,row.id])]:p.filter(id=>id!==row.id))}/> تحديد للصرف</label>}
 {['approved','finance_approved'].includes(row.status)&&isRequestFinanceActor(user)&&<button type="button" className="primary" disabled={saving} onClick={()=>gmFinalizeAdvance(row)}>اعتماد مبلغ الصرف وتقييده</button>}
 {row.status==='paid'&&<button type="button" onClick={()=>advanceReceipt(row)}>طباعة سند الصرف</button>}
 {row.status==='paid'&&<button type="button" onClick={()=>{setLinkedFinance({kind:'repayments',parentId:row.id,amount:'',date:saudiDate(),reference:'',method:'cash',travel_amount:'0',other_amount:'0',deductions:'0',notes:''})}}>السداد والأقساط</button>}
 {['approved','finance_approved','paid'].includes(row.status)&&isRequestFinanceActor(user)&&permission(user||{},'advances','edit')&&<button type="button" disabled={saving} onClick={()=>setSchedulePanel({id:row.id,kind:'set_amount',mode:row.data?.schedule_mode||'auto',month:saudiDate().slice(0,7),monthly_deduction:row.data?.monthly_deduction??row.data?.installment_amount??''})}>تعديل القسط</button>}
 {['approved','finance_approved','paid'].includes(row.status)&&isRequestFinanceActor(user)&&permission(user||{},'advances','edit')&&<button type="button" disabled={saving} onClick={()=>setSchedulePanel({id:row.id,kind:'amend_principal',amount:String(row.data.amount),mode:row.data?.schedule_mode||'auto',month:saudiDate().slice(0,7),reason:'',settlement_reference:''})}>تعديل أصل مبلغ السلفة</button>}
 {row.status==='paid'&&isRequestStageActor(user,'projects_director')&&<button type="button" className="danger-action" disabled={saving} onClick={()=>notify('لا يمكن حذف سلفة مصروفة مباشرة؛ يلزم إجراء تسوية مالية موثقة لحماية الرصيد والسدادات السابقة')}>حذف / تسوية</button>}
 </div>}
 {module==='resignations'&&row.status==='approved'&&row.data.resignation_effective_date&&<div style={{color:'#365b43',fontSize:11,lineHeight:1.5}}><strong>آخر استحقاق: {row.data.resignation_effective_date}</strong><div>{row.data.resignation_payroll_sync_state==='previously_paid'?'راتب الشهر مصروف سابقًا · راجع التسوية عند الحاجة':'مسير '+row.data.resignation_payroll_month+' · تمت المزامنة للمراجعة'}</div>{row.data.resignation_settlement_id?<div>تم إنشاء المخالصة النهائية للمراجعة المالية</div>:['admin','hr'].includes(user?.role)&&permission(user||{},'resignations','approve')&&<button type="button" disabled={saving} onClick={async()=>{if(!window.confirm('إنشاء مخالصة للطلب المعتمد سابقًا دون تعديل الراتب أو صرف أي مبلغ؟'))return;setSaving(true);try{await post({action:'prepare_resignation_settlement',module:'resignations',id:row.id,revision:row.revision});await refresh(false,true);notify('تم إرسال المخالصة للمراجعة المالية')}catch(e){notify(e.message)}finally{setSaving(false)}}}>إنشاء المخالصة للمراجعة</button>}</div>}
 {['leave','advances','resignations'].includes(module)&&leaveRequestActions(row)}
 
 {requestFilesAccess(row).read&&(module==='leave'&&permittedRead(user||{},'leave')&&<button type="button" onClick={()=>setLeaveAttachmentRow(row)}><FileText size={13}/>{requestFilesAccess(row).upload?'إرفاق / عرض المرفقات':'عرض المرفقات'}</button>)}
 {module!=='leave'&&requestFilesAccess(row).read&&<button type="button" onClick={()=>setLeaveAttachmentRow(row)}><FileText size={13}/>{requestFilesAccess(row).upload?'إرفاق / عرض المرفقات':'عرض المرفقات'}</button>}
 {module==='settlements'&&row.data.source==='resignation'&&permission(user||{},'salary_data','view')&&<SettlementRegisterActions row={row} records={rows} saving={saving} canApprove={resignationSettlementAllowed()} canPrint={permission(user||{},'settlements','print')} onAction={resignationSettlementAction}/>}{module!=='advances'&&!(module==='settlements'&&row.data.source==='resignation')&&!canReviewReturned(row)&&<button onClick={()=>setEdit({...row,data:{...row.data}})} >{canReviewReturned(row)?'مراجعة الطلب':row.status==='draft'&&(permittedWrite(user||{},module))?'فتح / تعديل':'عرض'}</button>}{module==='projects'&&user?.role==='admin'&&<button type="button" className="danger-action" disabled={saving} onClick={()=>deleteProject(row)}>حذف المشروع</button>}{module==='project_managers'&&user?.role==='admin'&&<button type="button" disabled={saving} onClick={()=>renameProjectManager(row)}>تعديل اسم المدير</button>}{module==='project_managers'&&user?.role==='admin'&&<button type="button" className="danger-action" disabled={saving} onClick={()=>deleteProjectManager(row)}>حذف المدير</button>}{module==='leave'&&permission(user||{},module,'print')&&<button type="button" onClick={()=>printSelectedRequest(row)}>طباعة الطلب</button>}{row.status==='draft'&&['resignations','warnings'].includes(module)&&['admin','hr'].includes(user?.role)&&permittedWrite(user||{},module)&&permission(user||{},module,'edit')&&<button type="button" className="danger-action" disabled={saving} onClick={()=>deleteDraftRequest(row)}>حذف الطلب</button>}{['leave','resignations'].includes(module)&&<button type="button" style={{fontSize:11,padding:'5px 8px'}} onClick={()=>{
 const linkedDue=module==='leave'?rows.find(record=>record.module==='leave_dues'&&record.company===row.company&&record.data?.leave_id===row.id&&!record.data?._deleted):null;
 setLinkedFinance({kind:module==='leave'?'leave_dues':'repayments',parentId:row.id,amount:'',date:saudiDate(),reference:'',method:'cash',travel_amount:String(linkedDue?.data?.travel_amount??0),other_amount:String(linkedDue?.data?.other_amount??0),deductions:String(linkedDue?.data?.deductions??0),notes:linkedDue?.data?.notes||'',ticket_description:linkedDue?.data?.ticket_description||'',other_description:linkedDue?.data?.other_description||'',deduction_reason:linkedDue?.data?.deduction_reason||'',payment_note:linkedDue?.data?.payment_note||''});
}}>{module==='leave'?'مستحقات الإجازة':'السداد والسجل'}</button>}{module==='leave_dues'&&row.status==='draft'&&!row.data?.awaiting_leave_approval&&permittedWrite(user||{},'leave_dues')&&<button type="button" disabled={saving} onClick={()=>decideLeaveDues(row,'submit')}>إحالة إلى المالية</button>}
{module==='leave_dues'&&row.status==='projects_director'&&canPrepareLeaveDues&&<><button type="button" disabled={saving} onClick={()=>decideLeaveDues(row,'approve')}>اعتماد المدير العام</button><button type="button" disabled={saving} onClick={()=>decideLeaveDues(row,'return')}>إعادة للمراجعة</button><button type="button" disabled={saving} onClick={()=>decideLeaveDues(row,'reject')}>رفض</button></>}
{module==='leave_dues'&&row.status==='paid'&&row.data?.paid_at&&row.data?.payment_reference&&permission(user||{},'salary_data','view')&&<button type='button' onClick={()=>printLeaveDuesReceipt(row)}>عرض وطباعة سند الصرف</button>}{module==='leave_dues'&&(['approved','finance','finance_approved'].includes(row.status)||inheritedDuesIds.has(row.id))&&<button type="button" disabled={saving} onClick={()=>{setDuesPayment({method:'bank',reference:''});setModule('leave');setLinkedFinance({kind:'leave_dues',parentId:row.data?.leave_id,amount:'',date:saudiDate(),reference:'',method:'bank',travel_amount:String(row.data?.travel_amount??0),other_amount:String(row.data?.other_amount??0),deductions:String(row.data?.deductions??0),notes:row.data?.notes||'',ticket_description:row.data?.ticket_description||'',other_description:row.data?.other_description||'',deduction_reason:row.data?.deduction_reason||'',payment_note:row.data?.payment_note||''})}} >{assignedDuesFinance?'فتح مراجعة المالية والصرف':'عرض بيان المستحقات'}</button>}
{!['leave','advances','resignations','leave_dues'].includes(module)&&approvable&&<button disabled={saving} onClick={()=>transition(row)}>{row.status==='draft'?'إرسال للاعتماد':'اعتماد المرحلة'}</button>}{!['leave','advances','resignations','leave_dues'].includes(module)&&approvable&&row.status!=='draft'&&<button disabled={saving} onClick={async()=>{const note=await askComment('سبب الإعادة للمراجعة');if(note)transition(row,'return',note)}}>إعادة للمراجعة</button>}{!['leave','advances','resignations','leave_dues'].includes(module)&&approvable&&row.status!=='draft'&&<button disabled={saving} onClick={async()=>{const note=await askComment('سبب الرفض');if(note)transition(row,'reject',note)}}>رفض</button>}</>}</div></td></tr>})}</tbody></table></div>}{module==='employees'&&list.length>displayList.length&&<div style={{padding:10,textAlign:'center'}}><button type="button" onClick={()=>setEmployeeVisibleLimit(v=>v+60)}>عرض المزيد ({list.length-displayList.length} متبقي)</button></div>}</section>}{module!=='payroll'&&module!=='returns'&&!leaveFinancePane&&<div className="footnote">{module==='leave'?'المتبقي = المتراكم منذ التعيين + تسوية الرصيد الافتتاحي − الإجازات المعتمدة. راجع الافتتاحي لمنع تكرار الاستحقاق.':module==='payroll'?'صافي الراتب = الأجر الشهري + المكافآت − الخصميات المدخلة. هذا سجل مستحقات ولا ينفذ دفعًا بنكيًا.':module==='advances'?'حالة «قيد العمل» تعني اكتمال الاعتمادات الإدارية وانتظار توثيق صرف السلفة. يستطيع المدير العام أو مسؤول المالية المخوّل الضغط على «اعتماد مبلغ الصرف وتقييده». يمكن للمدير العام تعديل أو حذف السلفة قبل قيد الصرف حتى بعد الاعتماد، أما السلفة المصروفة فتتطلب تسوية مالية.':'التعديل متاح للمسودات. طلبات الموظفين: المدير المباشر ← إدارة المشاريع ← شؤون الموظفين. الصرف المالي منفصل عن الاعتماد. مستحقات الإجازة: المدير العام ← المالية.'}</div>}</>}
{module==='mep_estimator'&&mepEstimatorAuthorized&&<MepEstimator key={user.email+'|'+company} user={user} company={company} workspacePane={mepWorkspacePane} onWorkspacePaneChange={setMepWorkspacePane} profiles={rows.filter(r=>r.module==='company_profiles')} projects={rows.filter(r=>r.module==='projects'&&r.in_manager_register!==false&&!r.data?._deleted&&!r.data?._archived&&(!company||canonicalCompany(r.company)===canonicalCompany(company)))}/>}
 {module==='client_finance'&&clientFinanceAuthorized&&<ClientFinance user={user} company={company} profiles={rows} companyList={companies} projectManagers={rows.filter(r=>r.module==='project_managers').map(r=>r.data?.name||r.data?.display_name).filter(Boolean)}/>}

{module==='migration'&&user?.role==='admin'&&<Migration notify={notify} onDone={refresh}/>}
{module==='general_delegation'&&<GeneralDelegation/>}
{module==='performance_reviews'&&reviewAccess&&<PerformanceReviews role={user.role} key={user.email} company={company} rows={rows}/>}
{module==='members'&&<section className="panel members-directory" dir="rtl">
 <div className="members-head"><div><h2>دليل المستخدمين</h2><span className="members-count">{members.length} مستخدم</span></div><div className="members-head-actions">{user?.role==='admin'&&<button type="button" onClick={()=>openManagerAllocation()}>تخصيص المشاريع والموظفين</button>}<button type="button" onClick={memberExport}><Download size={15}/> تصدير Excel / CSV</button><button type="button" onClick={memberPrint}><FileText size={15}/> طباعة / PDF</button><button type="button" className="primary" onClick={()=>setMemberFormOpen(v=>!v)}><Plus size={16}/> {memberFormOpen?'إغلاق إضافة المستخدم':'إضافة مستخدم'}</button></div></div>
 <div className="members-filter-panel">
  <div className="members-filter-grid">
   <label>بحث سريع<RegisterSearchInput  type="search" placeholder="ابحث داخل القائمة..." value={memberSearch} onCommit={setMemberSearch}/></label>
   <label>حسب نوع الحساب<select value={memberRoleFilter} onChange={e=>setMemberRoleFilter(e.target.value)}><option value="">جميع الأدوار</option>{Object.entries(memberRoleLabel).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   <label>حسب الحالة<select value={memberStatusFilter} onChange={e=>setMemberStatusFilter(e.target.value)}><option value="">جميع الحالات</option><option value="active">نشط</option><option value="inactive">غير نشط</option></select></label>
   <label>حسب المستخدم<select value={memberUserFilter} onChange={e=>setMemberUserFilter(e.target.value)}><option value="">جميع المستخدمين</option><option value="named">له اسم مستخدم</option><option value="unnamed">بدون اسم مستخدم</option></select></label>
  </div>
  <div className="members-filter-foot"><span>عرض {visibleMembers.length} من {members.length} سجل</span><button type="button" onClick={()=>{setMemberSearch('');setMemberRoleFilter('');setMemberStatusFilter('');setMemberUserFilter('');}}>مسح الفلاتر</button></div>
 </div>
 {memberFormOpen&&<div className="members-add-panel"><div className="members-add-heading"><h3>إضافة مستخدم وصلاحيات الدخول</h3><span>بريد التواصل اختياري؛ تسجيل الدخول باسم المستخدم وكلمة المرور. كلمة المرور لا تقل عن 8 أحرف.</span></div><form className="member-form" onSubmit={async e=>{e.preventDefault();try{if(members.some(m=>m.username?.trim().toLowerCase()===memberUsername.trim().replace(/\s+/g,' ').toLowerCase()))throw Error('المستخدم موجود مسبقًا. استخدم تعديل الصلاحية من دليل المستخدمين بدل إضافة حساب مكرر.');if(!memberUsername.trim())throw Error('اسم المستخدم مطلوب لتوليد كلمة مرور مستقلة');if(memberRole==='project_manager'&&memberProject!=='*'&&!memberSelectedProjects.length)throw Error('اختر مشروعًا واحدًا على الأقل لتخصيص صلاحيات المدير');const form=e.currentTarget;const fields=new FormData(form);const password=String(fields.get('new_account_password')||'');const confirmation=String(fields.get('new_account_confirmation')||'');if(password.length<8||password!==confirmation)throw Error('أدخل كلمة مرور لا تقل عن 8 أحرف وتأكيدًا مطابقًا');await post({action:'member',email:'',contact_email:memberContactEmail,password,password_confirmation:confirmation,role:memberRole,username:memberUsername,employee_id:memberEmployee,companies:memberCompany==='*'?'*':[memberCompany],projects:memberRole==='project_manager'?(memberProject==='*'?'*':memberSelectedProjects):memberProject==='*'?'*':[memberProject],permissions:memberPermissions});form.reset();const linkMessage='؛ تم إنشاء حساب الدخول بكلمة المرور المحددة';const response=await (await fetch('/api/erp?module=members',{cache:'no-store'})).json();if(!Array.isArray(response.rows))throw Error('تعذر تحديث سجل الصلاحيات');setMembers(response.rows);setMemberEmail('');setMemberContactEmail('');setMemberUsername('');setMemberSelectedProjects([]);notify('تم حفظ الصلاحية'+linkMessage)}catch(e){notify(e.message)}}}><input type="email" placeholder="بريد التواصل المشترك (اختياري)" value={memberContactEmail} onChange={e=>setMemberContactEmail(e.target.value)}/><input required type="text" minLength={3} maxLength={64} placeholder="اسم المستخدم (عربي أو إنجليزي)" dir="auto" value={memberUsername} onChange={e=>setMemberUsername(e.target.value)}/><input required name="new_account_password" type="password" minLength={8} maxLength={256} autoComplete="new-password" placeholder="كلمة المرور (إجباري)"/><input required name="new_account_confirmation" type="password" minLength={8} maxLength={256} autoComplete="new-password" placeholder="تأكيد كلمة المرور (إجباري)"/><select value={memberRole} onChange={e=>{const role=e.target.value;setMemberRole(role);setMemberProject(role==='project_manager'?'selected':'*');setMemberSelectedProjects([])}}><option value="hr">شؤون الموظفين</option><option value="administrative_assistant">مساعد الإدارة</option><option value="finance">الإدارة المالية</option><option value="procurement">قسم المشتريات</option><option value="project_manager">مدير مشروع</option><option value="projects_director">إدارة المشاريع</option><option value="administrative_manager">المدير الإداري</option><option value="employee">موظف — بوابة الحضور</option></select><div><label>{['project_manager','projects_director'].includes(memberRole)?'مدير المشروع (المدير المباشر)':'سجل الموظف المرتبط'}</label><SearchableEmployeePicker items={rows.filter(r=>r.module==='employees'&&!r.data?._deleted&&!r.data?._archived&&!members.some(m=>m.employee_id===r.id)).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'))} value={memberEmployee} onChange={setMemberEmployee} emptyLabel="بدون ربط بموظف" showCompany/></div><select value={memberCompany} onChange={e=>setMemberCompany(e.target.value)}><option value="*">صلاحية جميع الشركات</option>{companies.map(c=><option key={c}>{c}</option>)}</select>{memberRole==='project_manager'&&<ManagerProjectPicker projects={rows} employeeIndex={scopeEmployees} managerEmail={memberEmail} companies={memberCompany==='*'?'*':[memberCompany]} mode={memberProject==='*'?'all':'selected'} selected={memberSelectedProjects} onModeChange={mode=>setMemberProject(mode==='all'?'*':'selected')} onSelectedChange={setMemberSelectedProjects}/>}
 <ReviewPermissions role={memberRole} values={memberPermissions} setValues={setMemberPermissions} disabled={memberBusy}/>{memberRole==='project_manager'&&<fieldset className="member-scope-picker"><legend>تفويض العقود والمطالبات</legend>{[['view','عرض المشاريع المخصصة'],['progress','تحديث الإنجاز'],['certify','اعتماد الدفعة المستحقة وتوليد المستخلص'],['print','الطباعة'],['export','التصدير']].map(([action,label])=><label key={action}><input type="checkbox" checked={financePermissions(memberRole,memberPermissions,action)} onChange={e=>setMemberPermissions(p=>({...p,[action==='certify'?'client_installments:approve':action==='progress'?'client_finance_progress:edit':'client_finance:'+action]:e.target.checked}))}/>{label}</label>)}</fieldset>}<details className="permission-grid"><summary>تفصيل الصلاحيات حسب النافذة</summary>{financeModules.map(k=><div key={k}><b>{accountPermissionLabel(k)}</b>{(k===pricingPermissionKey?[['view','عرض'],['create','إضافة'],['edit','تعديل'],['delete','حذف'],['approve','اعتماد'],['print','طباعة'],['export','تصدير']]:[['view','عرض'],['edit','تعديل'],['approve','اعتماد']]).map(([action,label])=><label key={action}><input type="checkbox" checked={k===pricingPermissionKey?pricingPermissionChoice(memberRole,memberPermissions,action):k==='client_finance'?financePermissions(memberRole,memberPermissions,action):permissionChoice(memberRole,memberPermissions,k,action)} onChange={e=>setMemberPermissions({...memberPermissions,[k+':'+action]:e.target.checked})}/>{label}</label>)}</div>)}</details><div className="member-account-actions"><button type="submit" className="primary">حفظ الحساب والصلاحيات</button><button type="button" disabled title="أضف المستخدم واحفظه أولًا ثم افتح إدارة الحساب">إعادة تعيين كلمة المرور</button><button type="button" disabled title="يُرسل رابط الإعداد تلقائيًا بعد حفظ مستخدم له اسم مستخدم">إرسال رابط الاستعادة عبر البريد</button></div></form></div>}
 <div className="members-table-scroll"><table className="members-directory-table"><thead><tr><th>م</th><th>المستخدم</th><th>المسمى</th><th>نوع الحساب</th><th>نوع الشركة</th><th>نطاق المشاريع</th><th>الحالة</th><th>الصلاحيات</th><th>إدارة</th></tr></thead><tbody>{visibleMembers.map((m,i)=><Fragment key={m.email}><tr><td className="members-number">{i+1}</td><td><strong>{managerAccountDisplayName(m,rows)||m.email.split('@')[0]}</strong>{m.employee_name&&m.username!==m.employee_name&&<small>اسم الدخول: {m.username}</small>}<small dir="ltr">{m.email}</small>{!m.employee_id&&['project_manager','projects_director'].includes(m.role)&&<small>غير مرتبط بسجل موظف</small>}{isMagdiGeneralManagerAccount(m)&&<small>م. مجدي محجوب — نفس حساب المدير العام</small>}{m.role==='project_manager'&&<small>بريد التواصل: <span dir="ltr">{m.contact_email||'غير محدد'}</span></small>}</td><td>{memberRoleLabel[m.role]||m.role}</td><td>{memberRoleLabel[m.role]||m.role}</td><td><span className="members-soft-pill">{m.companies==='*'?'الشركات':'محددة'}</span></td><td><span className="members-project-pill">{m.projects==='*'?'الكل':(()=>{try{return JSON.parse(m.projects).length}catch{return 'محدد'}})()}</span></td><td><span className={m.is_active!==false?"members-active-pill":"members-soft-pill"}>{m.is_active!==false?"نشط":"غير نشط"}</span>{!m.auth_ready&&<small>لم يُنشأ حساب الدخول</small>}{m.auth_ready&&!m.auth_confirmed&&<small>لم يُؤكد البريد</small>}</td><td><button type="button" className="members-permissions-toggle" aria-expanded={expandedPermissions===m.email} onClick={()=>setExpandedPermissions(p=>p===m.email?null:m.email)}>{expandedPermissions===m.email?'إخفاء الصلاحيات':'عرض جميع الصلاحيات'} ({memberPermissionRows(m).filter(p=>p.view||p.edit||p.approve).length}/{Object.keys(modules).length})</button></td><td><div className="row-actions" style={{display:"flex",flexDirection:"row",flexWrap:"nowrap",alignItems:"center",gap:6,width:"max-content",whiteSpace:"nowrap"}}><button type="button" onClick={()=>startMemberEdit(m)}>تعديل الصلاحية</button>{user?.role==='admin'&&m.is_active!==false&&isAllocationManagerAccount(m)&&<button type="button" disabled={memberBusy} onClick={()=>openManagerAllocation(m)}>تخصيص المشاريع والموظفين</button>}{user?.role==='admin'&&(()=>{const d=rows.find(r=>r.module==='project_managers'&&!r.data?._deleted&&!r.data?._archived&&String(r.data?.email||'').trim().toLowerCase()===String(m.email||'').trim().toLowerCase());return d?<button type="button" disabled={memberBusy} onClick={()=>renameProjectManager(d)}>تعديل اسم المدير</button>:null})()}<button type="button" disabled={memberBusy} onClick={()=>openCredentialManager(m)}>بيانات الدخول / واتساب</button><button type="button" disabled={memberBusy||!m.username} title={!m.username?'احفظ اسم المستخدم أولًا':undefined} onClick={()=>sendMemberPasswordLink(m.email,m.username)}>رابط كلمة المرور</button><button type="button" disabled={memberBusy||m.role==='admin'} onClick={async()=>{if(!window.confirm(m.is_active===false?'تفعيل المستخدم؟':'تعطيل هذا المستخدم ومنعه من الوصول إلى المنصة؟'))return;setMemberBusy(true);try{const result=await post({action:'set_member_status',email:m.email,is_active:m.is_active===false});setMembers(old=>old.map(x=>x.email===m.email?{...x,is_active:result.is_active}:x));notify(result.is_active?'تم تفعيل المستخدم':'تم تعطيل المستخدم')}catch(err){notify(err.message||'تعذر تعديل الحالة')}finally{setMemberBusy(false)}}}>{m.is_active===false?'تفعيل المستخدم':'تعطيل المستخدم'}</button><button type="button" disabled={m.role==='admin'} onClick={async()=>{if(!window.confirm('إزالة صلاحية هذا المستخدم؟'))return;try{await post({action:'remove_member',email:m.email});setMembers(members.filter(x=>x.email!==m.email))}catch(e){notify(e.message)}}}>إزالة الصلاحية</button></div></td></tr>{expandedPermissions===m.email&&<tr className="members-permissions-expanded"><td colSpan={9}><div className="members-permissions-panel"><div className="members-permissions-title"><strong>جميع صلاحيات المستخدم: {managerAccountDisplayName(m,rows)||'اسم الموظف يحتاج مراجعة'}</strong><small>تفاصيل كل نافذة، بما فيها النوافذ غير المسموح بها. «مخصص» يعني وجود إعداد محفوظ يختلف عن الافتراضي أو يؤكده.</small></div><div className="members-permissions-scroll"><table className="members-permissions-matrix"><thead><tr><th>النافذة</th><th>عرض</th><th>تعديل</th><th>اعتماد*</th><th>مصدر الإعداد</th></tr></thead><tbody>{memberPermissionRows(m).map(p=><tr key={p.key}><td>{p.label}</td>{[['view','عرض'],['edit','تعديل'],['approve','اعتماد']].map(([key,label])=><td key={key}><span className={p[key]?'permission-yes':'permission-no'} aria-label={label+': '+(p[key]?'مسموح':'غير مسموح')}>{p[key]?'✓ مسموح':'—'}</span></td>)}<td>{p.source}</td></tr>)}</tbody></table></div><small className="members-permission-note">* اعتماد الطلبات مشروط أيضًا بتسلسل الاعتماد والمرحلة الحالية. الصلاحيات التشغيلية الخاصة بالمنصة (إدارة المستخدمين وسجل العمليات والنقل) مقصورة على المدير ولا تمنحها هذه المصفوفة.</small><button type="button" className="members-edit-from-matrix" onClick={()=>startMemberEdit(m)}>{m.role==='admin'?'تعديل بيانات المدير':'تعديل هذه الصلاحيات'}</button></div></td></tr>}</Fragment>)}{!visibleMembers.length&&<tr><td colSpan={9} className="members-empty">لا توجد نتائج مطابقة. جرّب تعديل الفلاتر.</td></tr>}</tbody></table></div>
 <p className="members-footer-note">الصلاحيات تُطبّق وفق الدور ونطاق الشركات وإعدادات النوافذ. إنشاء كلمة المرور يتم برابط آمن ولا تُخزَّن داخل المنصة.</p>
 </section>}
{memberEdit&&module==='members'&&<div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-label="تعديل صلاحيات المستخدم" style={{width:'min(95vw,820px)',maxHeight:'90vh',overflowY:'auto',padding:22}}>
 <h2>تعديل جميع بيانات المستخدم وصلاحياته</h2><p>يمكن تعديل البريد واسم المستخدم (بالعربية أو الإنجليزية) والدور وسجل الموظف ونطاق الشركات والمشاريع وصلاحيات النوافذ. يمكن تحديث اسم مستخدم المدير وربطه بموظف، بينما يظل دوره وصلاحياته وبريده محمية.</p>
 <AccountSignatureControl key={memberEdit.original_email} user={user} target={memberEdit} notify={notify} embedded/>
 <form onSubmit={saveMemberEdit}>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:12}}>
   
   <label>بريد التواصل (اختياري ويمكن مشاركته)<input type="email" dir="ltr" value={memberEdit.contact_email||''} onChange={e=>setMemberEdit(p=>({...p,contact_email:e.target.value}))}/></label><label>اسم المستخدم<input type="text" dir="ltr" minLength={3} maxLength={64} value={memberEdit.username||''} onChange={e=>setMemberEdit(p=>({...p,username:e.target.value}))} placeholder="username"/></label>
   <label>الدور الوظيفي<select disabled={memberEdit.role==='admin'} value={memberEdit.role} onChange={e=>setMemberEdit(p=>({...p,role:e.target.value}))}>{[['hr','شؤون الموظفين'],['administrative_assistant','مساعد الإدارة'],['finance','الإدارة المالية'],['procurement','قسم المشتريات'],['project_manager','مدير مشروع'],['projects_director','إدارة المشاريع'],['administrative_manager','المدير الإداري'],['employee','موظف']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
   <div><label>{['project_manager','projects_director','admin'].includes(memberEdit.role)?'مدير المشروع (المدير المباشر)':'سجل الموظف المرتبط'}</label><SearchableEmployeePicker key={memberEdit.original_email} items={rows.filter(x=>x.module==='employees'&&!x.data?._deleted&&!x.data?._archived&&(x.id===memberEdit.employee_id||!members.some(m=>m.employee_id===x.id&&m.email!==memberEdit.original_email))).sort((a,b)=>String(a.data?.name||'').localeCompare(String(b.data?.name||''),'ar'))} value={memberEdit.employee_id||''} onChange={id=>setMemberEdit(p=>({...p,employee_id:id}))} emptyLabel="بدون ربط بموظف" showCompany/><small>{['project_manager','projects_director','admin'].includes(memberEdit.role)?'اختر السجل الوظيفي الشخصي للمدير صاحب الحساب؛ لن تتغير بيانات الدخول أو نطاق الصلاحيات.':'اختر السجل الوظيفي لصاحب الحساب.'}</small></div>
   <label>نطاق الشركات<select disabled={memberEdit.role==='admin'} value={memberEdit.companyMode} onChange={e=>setMemberEdit(p=>({...p,companyMode:e.target.value}))}><option value="all">جميع الشركات</option><option value="selected">شركات محددة</option></select></label>
   {memberEdit.companyMode==='selected'&&<fieldset className="member-scope-picker"><legend>حدد الشركات المسموحة</legend>{companies.map(c=><label key={c}><input type="checkbox" disabled={memberEdit.role==='admin'} checked={memberEdit.selectedCompanies.includes(c)} onChange={e=>setMemberEdit(p=>({...p,selectedCompanies:e.target.checked?[...p.selectedCompanies,c]:p.selectedCompanies.filter(x=>x!==c)}))}/>{c}</label>)}</fieldset>}
   {memberEdit.role!=='project_manager'&&<label>نطاق المشاريع<select disabled={memberEdit.role==='admin'} value={memberEdit.projectMode} onChange={e=>setMemberEdit(p=>({...p,projectMode:e.target.value}))}><option value="all">جميع المشاريع</option><option value="selected">مشاريع محددة</option></select></label>}
   {memberEdit.role==='project_manager'&&<ManagerProjectPicker projects={rows} employeeIndex={scopeEmployees} managerEmail={memberEdit.email} companies={memberEdit.companyMode==='all'?'*':memberEdit.selectedCompanies} mode={memberEdit.projectMode} selected={memberEdit.selectedProjects} disabled={memberBusy||saving} onModeChange={mode=>setMemberEdit(p=>({...p,projectMode:mode}))} onSelectedChange={ids=>setMemberEdit(p=>({...p,selectedProjects:ids}))} member={memberEdit} onStaffAssign={saveIndependentStaff} managerOptions={employeeManagerOptions} onTransfer={canTransferFromPermissions?saveEmployeeDirectManager:undefined}/>}
   {memberEdit.role==='project_manager'&&<ManagerEmployeePicker key={memberEdit.original_email} records={rows} member={memberEdit} members={members} disabled={memberBusy||saving} managerOptions={employeeManagerOptions} onTransfer={canTransferFromPermissions?saveEmployeeDirectManager:undefined} onLinkDirect={async row=>{
    const options=employeeManagerOptions[canonicalCompany(row.data.working_company)||canonicalCompany(row.company)]||[];
    const match=options.find(m=>m.email&&m.email.toLowerCase()===memberEdit.original_email.toLowerCase());
    if(!match){notify('اربط حساب المدير بدليل المدراء في شركة عمل الموظف أولًا');return}
    if(window.confirm('تحديث المدير المباشر في بيانات '+(row.data.name||row.code)+' إلى '+match.name+'؟'))await saveEmployeeDirectManager(row,match.key);
   }} onAssign={async(edits)=>{
    setMemberBusy(true);
    try{const result=await post({module:'employees',action:'assign_manager_employees',assignment_mode:'direct_selection',email:memberEdit.original_email,edits});await refresh();notify('تم تحديث تكليف '+result.changed+' موظف');return true}
    catch(error){notify(error.message||'تعذر حفظ تكليف الموظفين');return false}finally{setMemberBusy(false)}
   }}/>}
   {memberEdit.role!=='project_manager'&&memberEdit.projectMode==='selected'&&<fieldset className="member-scope-picker scope-project-grid"><legend>حدد المشاريع المسموحة</legend>{groupedProjectOptions(rows.filter(x=>x.module==='projects'&&!x.data?._deleted&&!x.data?._archived&&(memberEdit.companyMode==='all'||memberEdit.selectedCompanies.includes(x.company)))).map(group=><section key={group.key} className="manager-project-group" style={{gridColumn:'1 / -1'}}><h4>{group.name} · {group.scope} · {group.code||'—'}</h4>{group.projects.map(x=><div key={x.id}><label><input type="checkbox" disabled={memberEdit.role==='admin'} checked={memberEdit.selectedProjects.includes(x.id)} onChange={e=>setMemberEdit(p=>({...p,selectedProjects:e.target.checked?[...p.selectedProjects,x.id]:p.selectedProjects.filter(id=>id!==x.id)}))}/><ProjectScopeLabel project={x} employeeIndex={scopeEmployees} showName={false} showStaff={memberEdit.role!=='projects_director'}/></label>{memberEdit.role==='projects_director'&&<ProjectStaffAssignment project={x} rows={rows} member={memberEdit} disabled={memberBusy||saving} onAssign={saveIndependentStaff} managerOptions={employeeManagerOptions} onTransfer={canTransferFromPermissions?saveEmployeeDirectManager:undefined}/>}</div>)}</section>)}{!rows.some(x=>x.module==='projects')&&<span>لا توجد مشاريع ظاهرة في السجلات.</span>}</fieldset>}
  </div>
  {memberEdit.role==='projects_director'&&memberEdit.projectMode==='all'&&<ManagerEmployeePicker key={memberEdit.original_email+'-supervision'} records={rows} member={memberEdit} members={members} disabled={memberBusy||saving} supervisionOnly onAssign={saveIndependentStaff} managerOptions={employeeManagerOptions} onTransfer={canTransferFromPermissions?saveEmployeeDirectManager:undefined}/>}
  {memberEdit.role==='hr'&&<fieldset className="member-scope-picker"><legend>صلاحية سجل شؤون الموظفين</legend><label><input type="checkbox" disabled={memberBusy||memberEditPermissions['manager_employee_profile:edit']===false||memberEditPermissions['employees:edit']===false||memberEditPermissions['employees:view']===false} checked={memberEditPermissions['hr_employee_profile_all:edit']===true} onChange={e=>setMemberEditPermissions(p=>({...p,'hr_employee_profile_all:edit':e.target.checked}))}/>عرض وتعديل البيانات الإدارية لجميع الموظفين ضمن الشركات والمشاريع المصرح بها، دون توسيع صلاحيات الرواتب</label><label><input type="checkbox" disabled={memberBusy||memberEditPermissions['hr_employee_profile_all:edit']!==true||memberEditPermissions['employees:view']===false} checked={memberEditPermissions['hr_employee_finance:view']===true} onChange={e=>setMemberEditPermissions(p=>({...p,'hr_employee_finance:view':e.target.checked}))}/>عرض التفاصيل المالية داخل سجل الموظف فقط (دون تعديل أو اعتماد أو صرف الرواتب)</label></fieldset>}
  {(['project_manager','projects_director'].includes(memberEdit.role)||memberEdit.role==='hr'&&memberEditPermissions.assigned_payroll_only===true||memberEdit.role==='finance'&&isAuthorizedProjectManagerAccount(memberEdit,magdiProjectManagerName))&&<fieldset className="member-scope-picker"><legend>مهام مدراء المشاريع</legend><label><input type="checkbox" disabled={memberBusy} checked={memberEditPermissions['manager_employee_profile:edit']!==false} onChange={e=>setMemberEditPermissions(p=>({...p,'manager_employee_profile:edit':e.target.checked}))}/>تعديل البيانات الإدارية للموظفين المخصصين للمدير</label>{['project_manager','projects_director'].includes(memberEdit.role)&&<label><input type="checkbox" disabled={memberBusy||memberEditPermissions['manager_employee_profile:edit']===false||memberEditPermissions['employees:edit']===false||memberEditPermissions['employees:view']===false} checked={memberEditPermissions['manager_employee_profile_all:edit']===true} onChange={e=>setMemberEditPermissions(p=>({...p,'manager_employee_profile_all:edit':e.target.checked}))}/>تعديل كامل البيانات الإدارية للموظفين المخصصين (التعيين والعقد والإجازات، دون الراتب والتخصيص)</label>}<label><input type="checkbox" disabled={memberBusy||memberEditPermissions['manager_employee_profile:edit']===false} checked={memberEditPermissions['employee_status:edit']!==false} onChange={e=>setMemberEditPermissions(p=>({...p,'employee_status:edit':e.target.checked}))}/>تعديل حالة الموظف ضمن التخصيص</label></fieldset>}
  <label><input type="checkbox" disabled={memberBusy||memberEdit.role==='admin'} checked={memberEdit.role==='admin'||memberEditPermissions['approved_suspension:edit']===true} onChange={e=>setMemberEditPermissions(p=>({...p,'approved_suspension:edit':e.target.checked}))}/>تعديل قرارات الإيقاف بعد الاعتماد (يتطلب صلاحية تعديل الإيقاف)</label>
  <ReviewPermissions role={memberEdit.role} values={memberEditPermissions} setValues={setMemberEditPermissions} disabled={memberBusy}/>{memberEdit.role==='project_manager'&&<fieldset className="member-scope-picker"><legend>تفويض العقود والمطالبات لمدير المشروع</legend>{[['view','عرض عقود المشاريع المخصصة'],['progress','تحديث نسبة الإنجاز'],['certify','اعتماد الدفعة المستحقة وتوليد المستخلص'],['print','طباعة المستندات والسندات'],['export','تصدير سجل العقود']].map(([action,label])=><label key={action}><input type="checkbox" disabled={memberBusy} checked={financePermissions(memberEdit.role,memberEditPermissions,action)} onChange={e=>setMemberEditPermissions(p=>({...p,[action==='certify'?'client_installments:approve':action==='progress'?'client_finance_progress:edit':'client_finance:'+action]:e.target.checked}))}/>{label}</label>)}<small>العرض مرتبط بالمشاريع المخصصة. لا يسمح للمدير بإدخال الأرصدة أو اعتماد التحصيل أو حذف العقود.</small></fieldset>}<p style={{marginTop:15}}>تحديد صلاحيات كل نافذة</p><small>صلاحيات التكاليف والأسعار تخص الدراسات والعروض؛ تعديل وحذف الأصناف والأسعار المرجعية المركزية للمدير العام فقط.</small>
  <div style={{overflowX:'auto',maxHeight:440,overflowY:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',textAlign:'center'}}><thead><tr><th>القسم</th>{[['view','عرض'],['create','إضافة'],['edit','تعديل'],['delete','حذف'],['approve','اعتماد'],['print','طباعة'],['export','تصدير']].map(([a,l])=><th key={a}>{l}</th>)}</tr></thead><tbody>{financeModules.map(k=><tr key={k} style={{borderBottom:'1px solid #e4e0d5'}}><th style={{textAlign:'right',padding:8}}>{accountPermissionLabel(k)}</th>{['view','create','edit','delete','approve','print','export'].map(action=><td key={action}><input aria-label={accountPermissionLabel(k)+' '+action} type="checkbox" disabled={memberBusy||memberEdit.role==='admin'||memberEdit.role==='project_manager'&&['scheduled_deductions','client_finance'].includes(k)&&['create','edit','delete','approve'].includes(action)} checked={memberEdit.role==='admin'||(k===pricingPermissionKey?pricingPermissionChoice(memberEdit.role,memberEditPermissions,action):k==='client_finance'?financePermissions(memberEdit.role,memberEditPermissions,action):permissionChoice(memberEdit.role,memberEditPermissions,k,action))} onChange={e=>setMemberEditPermissions(p=>({...p,[k+':'+action]:e.target.checked}))}/></td>)}</tr>)}</tbody></table></div>
  <h3 style={{color:'#a58a50'}}>صلاحيات إدخال الاستحقاقات الاختيارية</h3><div dir="rtl" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(175px,1fr))",gap:8,margin:"8px 0 16px"}}>{[["monthly_overtime:edit","الساعات الإضافية"],["monthly_absence:edit","أيام الغياب"],["monthly_bonus:edit","المكافآت"],["monthly_allowance:edit","الاستحقاقات الإضافية"],["monthly_deductions:edit","الخصومات الشهرية"],["monthly_submit:approve","إرسال المسير لإدارة المشاريع"]].map(([key,label])=><label key={key} style={{display:'flex',flexDirection:'row',alignItems:'center',justifyContent:'flex-start',gap:8,padding:'9px 12px',border:'1px solid #e4dcc8',borderRadius:8,background:'#faf8f2',minWidth:0,whiteSpace:'normal',fontSize:13,lineHeight:1.5}}><input type="checkbox" style={{width:18,height:18,minWidth:18,maxWidth:18,flex:"0 0 18px",margin:0,accentColor:"#a58a50"}} disabled={memberBusy||memberEdit.role==='admin'} checked={memberEdit.role==='admin'||memberEditPermissions[key]===true} onChange={e=>setMemberEditPermissions(p=>({...p,[key]:e.target.checked}))}/>{label}</label>)}</div><h3 style={{color:'#a58a50'}}>القيود الخاصة</h3>
  <div dir="rtl" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(175px,1fr))",gap:8,margin:"8px 0 16px"}}>{[['salary_data:view','إخفاء الرواتب والبدلات والبيانات المالية'],['project_changes:edit','منع تعديل المشاريع'],['cost_changes:edit','منع تعديل مراكز التكلفة وتوزيع التكاليف']].map(([key,label])=><label key={key} style={{display:'flex',flexDirection:'row',alignItems:'center',justifyContent:'flex-start',gap:8,padding:'9px 12px',border:'1px solid #e4dcc8',borderRadius:8,background:'#faf8f2',minWidth:0,whiteSpace:'normal',fontSize:13,lineHeight:1.5}}><input type="checkbox" style={{width:18,height:18,minWidth:18,maxWidth:18,flex:"0 0 18px",margin:0,accentColor:"#a58a50"}} disabled={memberBusy||memberEdit.role==='admin'} checked={memberEdit.role!=='admin'&&memberEditPermissions[key]===false} onChange={e=>setMemberEditPermissions(p=>({...p,[key]:!e.target.checked}))}/>{label}</label>)}</div>
  <small>قيد التطوير: لا تعتمد القيود المالية قبل اكتمال اختبار حماية البيانات على الخادم.</small>
  <div className="member-account-actions">
 <button type="submit" className="primary" disabled={memberBusy}>حفظ الحساب والصلاحيات</button>
 <button type="button" disabled={memberBusy||!memberEdit.username||memberEdit.email!==memberEdit.original_email} onClick={()=>openCredentialManager(memberEdit)} title={!memberEdit.username?'احفظ اسم المستخدم أولًا':memberEdit.email!==memberEdit.original_email?'احفظ البريد الجديد أولًا':undefined}>إعادة تعيين كلمة المرور</button>
 <button type="button" disabled={memberBusy||!memberEdit.username||memberEdit.email!==memberEdit.original_email} onClick={()=>sendMemberPasswordLink(memberEdit.email,memberEdit.username)} title={!memberEdit.username?'احفظ اسم المستخدم أولًا':memberEdit.email!==memberEdit.original_email?'احفظ البريد الجديد أولًا':undefined}>إرسال رابط الاستعادة عبر البريد</button>
 <button type="button" className="member-close-action" disabled={memberBusy} onClick={()=>setMemberEdit(null)}>إغلاق</button>
 </div>
 </form>
 <small>بعد حفظ اسم المستخدم اضغط «إرسال رابط تعيين كلمة المرور». إذا غيّرت البريد فاحفظ التعديل أولًا. لا تُعرض كلمة المرور للمدير.</small>
 </section></div>}
{payrollShare&&financeWorkspaceAllowed()&&<div className="modal-backdrop" role="presentation"><section className="modal" dir="rtl" role="dialog" aria-modal="true" aria-label="إرسال المسير المعتمد عبر واتساب" style={{width:'min(95vw,560px)',padding:20}}><h2>إرسال المسير المعتمد عبر واتساب</h2><p>{companyDisplayName(payrollShare.company)} · {payrollShare.data?.month}</p><p>يصل للمستلم رابط المسير المحدد، ولا تظهر البيانات المالية إلا بعد الدخول بحساب مخول. اختر المستلم المختص.</p><label>رقم واتساب المستلم (اختياري)<input type="tel" dir="ltr" placeholder="9665xxxxxxxx" value={payrollSharePhone} onChange={e=>setPayrollSharePhone(e.target.value)}/></label><label>معاينة الرسالة<textarea readOnly rows={5} value={approvedPayrollNotice(payrollShare,typeof window==='undefined'?'https://maskan-hr-cloud.vercel.app':window.location.origin)||''}/></label><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button type="button" className="primary" onClick={sendPayrollWhatsApp}>فتح واتساب للإرسال</button><button type="button" onClick={()=>{setPayrollShare(null);setPayrollSharePhone('')}}>إغلاق</button></div><small>لا يتم الإرسال تلقائيًا، ولا يُعتبر فتح واتساب إثباتًا للتسليم.</small></section></div>}
{newMemberCredential&&module==='members'&&<div className="modal-backdrop" role="presentation"><section className="modal member-reset-dialog" role="dialog" aria-modal="true" aria-label="كلمة مرور المستخدم الجديد"><h2>تم إنشاء بيانات دخول المستخدم</h2><p>كلمة المرور مؤقتة وتظهر مرة واحدة فقط. استخدم قناة خاصة آمنة لمشاركتها ولا ترسلها بالبريد كنص صريح.</p><p><b>اسم المستخدم:</b> {newMemberCredential.username}</p><p><b>بريد الدخول:</b> <span dir="ltr">{newMemberCredential.email}</span></p><label className="credential-whatsapp-phone">رقم جوال واتساب (مع رمز الدولة)<input type="tel" dir="ltr" inputMode="tel" placeholder="9665xxxxxxxx" value={credentialPhone} onChange={e=>setCredentialPhone(e.target.value)}/></label>{newMemberCredential.password?<div className="member-generated-password"><b>كلمة المرور المؤقتة (تظهر مرة واحدة):</b><code dir="ltr">{newMemberCredential.password}</code><button type="button" onClick={()=>navigator.clipboard.writeText(newMemberCredential.password).then(()=>notify('تم نسخ كلمة المرور')).catch(()=>notify('انسخ كلمة المرور يدويًا'))}>نسخ كلمة المرور</button></div>:<div className="member-generated-password"><b>لم يتم إنشاء كلمة مرور بعد</b><small>{newMemberCredential.error||'حساب الصلاحية محفوظ، لكن حساب تسجيل الدخول لم يكتمل.'}</small><button type="button" disabled={memberBusy} onClick={async()=>{setMemberBusy(true);try{const result=await post({action:'generate_temporary_password',email:newMemberCredential.email});if(!result.password)throw Error('لم تُرجع خدمة المصادقة كلمة مرور');setNewMemberCredential({...newMemberCredential,password:result.password,error:null});notify('تم توليد كلمة المرور وعرضها')}catch(err){setNewMemberCredential(old=>({...old,error:err.message}));notify(err.message)}finally{setMemberBusy(false)}}}>إعادة محاولة إنشاء كلمة المرور</button></div>}<div className="member-account-actions"><button type="button" style={{background:'#16784b',color:'#fff',borderColor:'#16784b'}} disabled={memberBusy||!newMemberCredential.username} onClick={()=>shareMemberOnWhatsApp(newMemberCredential)}>إرسال بيانات الدخول عبر واتساب</button><button type="button" onClick={async()=>{try{const response=await post({action:'send_password_link',email:newMemberCredential.email});notify(response.ok?'تم طلب إرسال رابط الاستعادة':'تعذر الإرسال')}catch(err){notify(err.message)}}}>إرسال رابط استعادة آمن</button><button type="button" className="primary" onClick={()=>setNewMemberCredential(null)}>إغلاق بعد حفظ البيانات</button></div></section></div>}{passwordResetDialog&&module==='members'&&<div className="modal-backdrop" role="presentation" onClick={()=>{if(!memberBusy){setGeneratedPassword(null);setPasswordResetDialog(null)}}}><section className="modal member-reset-dialog" role="dialog" aria-modal="true" aria-label="إعادة تعيين كلمة المرور" onClick={e=>e.stopPropagation()}>
 <h2>بيانات دخول المستخدم ومشاركتها</h2>
 <p>أنشئ كلمة مرور مؤقتة للحساب أو أرسل رابط الاستعادة إلى بريد المستخدم. كلمة المرور الجديدة تظهر هنا مرة واحدة فقط بعد إنشائها.</p>
 <p><b>اسم المستخدم:</b> {passwordResetDialog.username||'لم يُحفظ اسم مستخدم بعد'}</p><p><b>بريد الدخول:</b> <span dir="ltr">{passwordResetDialog.email}</span></p>
 <label className="credential-whatsapp-phone">رقم جوال واتساب (مع رمز الدولة)<input type="tel" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="9665xxxxxxxx" value={credentialPhone} onChange={e=>setCredentialPhone(e.target.value)}/></label>
 {generatedPassword&&<div className="member-generated-password"><b>كلمة المرور المؤقتة (تظهر مرة واحدة):</b><code dir="ltr">{generatedPassword.password}</code><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(generatedPassword.password);notify('تم نسخ كلمة المرور')}catch{notify('حدد كلمة المرور وانسخها يدويًا')}}}>نسخ كلمة المرور</button><small>شاركها مع المستخدم عبر قناة خاصة، واطلب منه تغييرها بعد الدخول. لا تُحفظ في سجل الصلاحيات.</small></div>}
 <div className="member-account-actions"><button type="button" style={{background:'#16784b',color:'#fff',borderColor:'#16784b'}} disabled={memberBusy||!passwordResetDialog.username} onClick={()=>shareMemberOnWhatsApp({username:passwordResetDialog.username,password:generatedPassword?.password})}>إرسال بيانات الدخول عبر واتساب</button><button type="button" className="primary" disabled={memberBusy||passwordResetDialog.role==='admin'} title={passwordResetDialog.role==='admin'?'حساب المدير يُستعاد عن طريق البريد الإلكتروني فقط':undefined} onClick={generateMemberPassword}>توليد كلمة مرور مؤقتة</button><button type="button" disabled={memberBusy} onClick={async()=>{await sendMemberPasswordLink(passwordResetDialog.email,passwordResetDialog.username)}}>إرسال رابط الاستعادة عبر البريد</button><button type="button" disabled={memberBusy} onClick={()=>{setGeneratedPassword(null);setPasswordResetDialog(null)}}>إغلاق</button></div>
 </section></div>}
{module==='audit'&&<section className="panel"><div className="panel-head"><h2>سجل العمليات</h2><span>آخر 100 عملية</span></div><div className="table-wrap"><table><thead><tr><th>المستخدم</th><th>العملية</th><th>الوقت</th><th>التفاصيل</th></tr></thead><tbody>{audit.map(r=><tr key={r.id}><td>{r.actor}</td><td>{{create:'إضافة',update:'تعديل',transition:'تغيير مرحلة',member:'صلاحية مستخدم'}[r.action]||r.action}</td><td>{new Date(r.at).toLocaleString('ar-SA')}</td><td>{(()=>{try{const d=JSON.parse(r.details);return [d.module?modules[d.module]?.label:'',d.company,d.from?'من '+(states[d.from]||d.from):'',d.to?'إلى '+(states[d.to]||d.to):'',d.note,d.reference,d.name].filter(Boolean).join(' · ')||'عملية مسجلة'}catch{return 'عملية مسجلة'}})()}</td></tr>)}</tbody></table></div></section>}
<footer><span>المنصة الموحدة لإدارة شؤون الموظفين <b>HR · {buildVersion}</b></span><span>رياح الاعمار · مسكن الكيان · البلد المتحدة · احواض الطاقة</span><a href="/signout-with-chatgpt?return_to=/" target="_top"><LogOut size={14}/>خروج</a></footer></main></div>
{module==='employees'&&employeeFilterOpen&&<div className="modal-backdrop" onClick={()=>setEmployeeFilterOpen(false)}>
 <section className="modal" role="dialog" aria-modal="true" aria-label="فلاتر سجل الموظفين" onClick={e=>e.stopPropagation()} style={{maxWidth:900,width:'min(96vw,900px)',maxHeight:'90vh',overflowY:'auto'}}>
  <div className="modal-head"><div><span className="eyebrow">بحث متقدم</span><h2>فلاتر سجل الموظفين لكل حقل</h2></div><button type="button" onClick={()=>setEmployeeFilterOpen(false)} aria-label="إغلاق الفلاتر"><X/></button></div>
  <p>يمكن تصفية الموظفين بأي حقل أو بعدة حقول معًا. تُطبَّق الفلاتر على الجدول والطباعة وتصدير Excel دون تعديل سجلات الموظفين.</p>
  <div className="form-grid">{availableEmployeeFields.map(f=><label key={f.key}>{f.label}
   {f.key==='gender'?<select value={employeeFieldFilters.gender||''} onChange={e=>setEmployeeFieldFilters(old=>({...old,gender:e.target.value}))}><option value="">الكل</option><option value="male">ذكر</option><option value="female">أنثى</option></select>:f.key==='company'||['employment_status','sponsorship','payment_method'].includes(f.key)?
    <select value={employeeFieldFilters[f.key]||''} onChange={e=>setEmployeeFieldFilters(old=>({...old,[f.key]:e.target.value}))}><option value="">جميع القيم</option>{[...new Set(rows.filter(r=>r.module==='employees').map(r=>{
     const v=f.key==='company'?r.company:employeeRegisterValue(r,f.key,rows,members);
     const type=modules.employees.fields.find(x=>x.key===f.key)?.type;
     return type&&enumOptions[type]?enumOptions[type].find(opt=>opt[0]===v)?.[1]||v:v;
    }).filter(v=>v!==null&&v!==undefined&&String(v).trim()!=='').map(String))].sort((a,b)=>a.localeCompare(b,'ar')).map(v=><option key={v} value={v}>{v}</option>)}</select>:
    <input type="search" value={employeeFieldFilters[f.key]||''} placeholder={'بحث في '+f.label} onChange={e=>setEmployeeFieldFilters(old=>({...old,[f.key]:e.target.value}))}/>}
  </label>)}</div>
  <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center',flexWrap:'wrap',paddingTop:20}}>
   <small>النتائج المطابقة حاليًا: {list.length} موظف · فلاتر نشطة: {activeEmployeeFilters.length}</small>
   <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button type="button" onClick={()=>setEmployeeFieldFilters({})}>مسح الكل</button><button className="primary" type="button" onClick={()=>setEmployeeFilterOpen(false)}>عرض النتائج</button></div>
  </div>
 </section>
</div>}
{leaveAttachmentRow&&requestFilesAccess(leaveAttachmentRow).read&&<LeaveAttachments key={leaveAttachmentRow.id} row={leaveAttachmentRow} onClose={()=>setLeaveAttachmentRow(null)} employeeName={employeeById.get(leaveAttachmentRow.data?.employee_id)?.data?.name||leaveAttachmentRow.data?.employee_snapshot?.name||leaveAttachmentRow.data?.employee_name||''} requestLabel={modules[leaveAttachmentRow.module]?.singular||'الطلب'} canUpload={requestFilesAccess(leaveAttachmentRow).upload} notify={notify}/>}
{contractEmployee&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-label="عقود الموظف" dir="rtl"><div className="modal-head"><div><h2>عقود الموظف</h2><small>{contractEmployee.data.name} · {contractEmployee.data.code||contractEmployee.code}</small></div><button type="button" onClick={()=>setContractEmployee(null)} aria-label="إغلاق"><X/></button></div><Attachments record={contractEmployee.id} notify={notify} contractOnly={true} readOnly={!permittedWrite(user||{},'employees')}/><small>يُحفظ كل عقد جديد كمرفق مستقل، وتظل العقود السابقة متاحة.</small></section></div>}
 {edit?.assignmentOnly&&<div className="modal-backdrop"><section className="modal" dir="rtl"><div className="modal-head"><h2>تخصيص مشاريع {edit.data.name}</h2><button disabled={saving} onClick={()=>setEdit(edit.employeeDraft||null)} aria-label="إغلاق"><X/></button></div><fieldset disabled={saving}>{renderProjectAssignment()}</fieldset><button className="primary" disabled={saving} onClick={saveManagerProjects}>حفظ التخصيص</button></section></div>}
{edit?.amendingApprovedLeave&&<div className="modal-backdrop"><form className="modal" noValidate onSubmit={saveApprovedLeaveAmendment}><div className="modal-head"><div><h2>{edit.status==='approved'?'تعديل الإجازة المعتمدة':'مراجعة وتعديل طلب الإجازة'}</h2><small>{rows.find(r=>r.id===edit.data.employee_id)?.data?.name||edit.data.employee_snapshot?.name} · {edit.code}</small></div><button type="button" disabled={saving||edit.medicalUploadBusy} onClick={()=>setEdit(null)}>إغلاق</button></div>
 <div className="review-warning-box">{edit.status==='approved'?'تبقى الإجازة معتمدة. يمكن تعديل المدة والحقول، وتُراجع المستحقات غير المصروفة دون تغيير المدفوعات السابقة. لا يُغيّر تاريخ إجازة مرتبطة بمباشرة أو صرف إلا بعد تصحيح ارتباطها بالطريقة المعتمدة.':'تُحفظ التعديلات في المرحلة الحالية دون اعتماد تلقائي أو صرف. لا يمكن تغيير الموظف أو الشركة.'}</div>
 {(()=>{const original=rows.find(r=>r.id===edit.id&&r.module==='leave'),employee=rows.find(r=>r.module==='employees'&&r.id===edit.data.employee_id),base=leaveBalanceFor(edit.data.employee_id,edit.company),restart=employee?.data?.leave_restart_date||'',approved=edit.status==='approved',oldCharge=approved&&original?leaveBalanceCharge(original.data,restart):0,duration=leaveDurationBreakdown(edit.data,{legacyPaid:true}),total=duration.total,unpaid=duration.unpaid,paidDays=duration.paid,annual=edit.data.leave_type==='annual',planned={...edit.data,days:total??0,paid_days:annual?paidDays??0:0,unpaid_days:unpaid??0,balance_deducted:annual&&paidDays>0},usedOther=base.used==null?null:Math.max(0,Number(base.used)-oldCharge),entitled=base.entitled;
 const b=leaveAmendmentBalance({entitlement:entitled,usedOther,previous:original?.data,next:planned,restart,approved}),amount=v=>v==null?'غير متاح':Number(v).toFixed(2)+' يوم',needsMore=annual&&paidDays>0&&(!b.allowed||b.whole!==null&&b.newCharge>b.whole),unknown=entitled==null||(!base.anniversary&&entitled===0&&employee?.data?.leave_balance_mode!=='manual');
 return <section dir="rtl" aria-label="معاينة رصيد الإجازة بعد التعديل" style={{background:'#f3f6ef',border:'1px solid #ccd4c5',borderRadius:8,padding:10,margin:'8px 0 12px'}}>
  <strong>رصيد الإجازة المستحق وأثر التعديل</strong>
  <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:7,marginTop:8}}>
  {[['إجمالي الاستحقاق المكتسب',unknown?'استكمال تاريخ التعيين':amount(entitled)],['المستخدم في الإجازات الأخرى',amount(usedOther)],['المتاح لهذا الطلب بعد استبعاد مدته السابقة',unknown?'غير مكتمل':amount(b.before)],['المتبقي بعد التعديل',unknown||paidDays===null?'غير مكتمل':amount(b.after)]].map(([label,value],i)=><div key={label} style={{padding:'6px 9px',border:'1px solid #d9e0d3',borderRadius:5,background:'#fff',display:'grid',gap:2}}><small>{label}</small><b style={{color:i===3&&b.after!==null&&b.after<0?'#9b3535':'#33583b'}}>{value}</b></div>)}
  </div>
  <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:9}}><span>المدة السابقة: <b>{original?.data?.days??'—'} يوم</b></span><span>المدة الجديدة: <b>{total===null?"—":total+" يوم"}</b></span></div>
  {needsMore&&<div role="alert" style={{color:'#9a3412',marginTop:8}}>{b.before===null?'يلزم استكمال تاريخ التعيين قبل زيادة المدة المدفوعة.':'الأيام المدفوعة تتجاوز الرصيد المتاح لهذا الطلب. يمكنك تقليل المدة أو اختيار توزيع مدفوع وغير مدفوع.'}{b.whole>0&&b.whole<total&&<div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:5}}><button type="button" disabled={saving} onClick={()=>applyAmendedLeaveDays(String(b.whole))}>تقليل المدة إلى {b.whole} يوم</button>{approved&&<button type="button" disabled={saving} onClick={()=>setEdit(p=>({...p,amendError:'',data:{...p.data,leave_payment:'mixed',unpaid_days:String(total-b.whole),paid_days:b.whole,balance_deducted:true}}))}>توزيع {b.whole} مدفوعة والباقي غير مدفوع</button>}</div>}</div>}
  {b.historicalCorrection&&b.after!==null&&b.after<0&&<small style={{color:'#925d27'}}>تصحيح اعتماد سابق دون زيادة الأيام المخصومة؛ يبقى العجز التاريخي ظاهرًا للمراجعة.</small>}
  {base.firstYear&&base.policy!=='allow_early'&&String(edit.data.start||today)<base.anniversary&&<small style={{display:'block',marginTop:6,color:'#925d27'}}>الاستحقاق مكتسب؛ زيادة الإجازة المدفوعة قبل إكمال السنة تتطلب سماح المدير.</small>}
 </section>;})()}
 <div className="form-grid">
 <label>نوع الإجازة<select disabled={saving||edit.medicalUploadBusy} value={edit.data.leave_type||'annual'} onChange={e=>applyLeaveField('leave_type',e.target.value)}>{enumOptions.leave_type.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {edit.data.leave_type==='annual'&&<label>تصنيف الإجازة<select required value={edit.data.leave_payment||'paid'} onChange={e=>applyLeaveField('leave_payment',e.target.value)}><option value="paid">مدفوعة</option><option value="unpaid">مخصومة من الراتب</option>{edit.status==='approved'&&<option value="mixed">مدفوعة جزئيًا</option>}</select></label>}
 {edit.data.leave_type==='annual'&&edit.data.leave_payment==='mixed'&&<label>عدد الأيام غير المدفوعة<input type="number" min={1} max={Math.max(1,Number(edit.data.days||1)-1)} step={1} required value={edit.data.unpaid_days??''} onChange={e=>applyLeaveField('unpaid_days',e.target.value)}/><small>الأيام المدفوعة: {Math.max(0,Number(edit.data.days||0)-Number(edit.data.unpaid_days||0))}</small></label>}
 {[['start','من تاريخ'],['end','إلى تاريخ']].map(([key,label])=><label key={key}>{label}<input type="date" required disabled={key==='end'&&fixedLeaveDays(edit.data.leave_type)!==null} value={edit.data[key]||''} onChange={e=>applyLeaveField(key,e.target.value)}/></label>)}
 {(()=>{const original=rows.find(r=>r.id===edit.id&&r.module==='leave'),linked=linkedLeaveReturn(original||edit,rows),approvedPeriods=rows.filter(r=>r.module==='leave'&&r.id!==edit.id&&isReturnEligibleLeave(r)&&!r.data._archived&&r.data.employee_id===edit.data.employee_id).map(r=>r.data);return <LeaveDurationSummary data={edit.data} legacyPaid actualReturn={linked.actual} approvedPeriods={approvedPeriods} actualAccount={original?.leave_actual_account} hasReturn={Boolean(linked.record||linked.actual)} onOpenReturn={original&&isReturnEligibleLeave(original)&&original.data.start<=today&&user?.role==='admin'&&permittedWrite(user||{},'returns')?openLeaveReturnFromReview:undefined}/>;})()}
 { [['last_work_day','آخر يوم عمل'],['request_date','تاريخ الطلب'],['last_return','آخر مباشرة سابقة']].map(([key,label])=><label key={key}>{label}<input type="date" value={edit.data[key]||''} onChange={e=>applyLeaveField(key,e.target.value)}/></label>)}
 <label>عدد أيام الإجازة<input aria-label="عدد أيام الإجازة بعد التعديل" type="number" min={1} max={3660} step={1} required readOnly={fixedLeaveDays(edit.data.leave_type)!==null} disabled={saving||edit.medicalUploadBusy} value={edit.amendDaysInput??edit.data.days??''} onChange={e=>applyAmendedLeaveDays(e.target.value)}/><small>{fixedLeaveDays(edit.data.leave_type)!==null?'مدة ثابتة حسب نوع الإجازة':'يتغير تاريخ النهاية تلقائيًا عند تعديل الأيام.'}</small></label>
 {edit.data.last_work_day&&edit.data.start&&edit.data.last_work_day>=edit.data.start&&<div className="full" style={{color:'#925d27',fontSize:12}}>آخر يوم عمل المسجل لا يسبق بداية الإجازة؛ راجع هذا التاريخ قبل تعديل بداية الإجازة.</div>}
 <label>احتساب العطلات<select value={edit.data.holiday_policy||'include'} onChange={e=>applyLeaveField('holiday_policy',e.target.value)}><option value="include">احتساب العطلات</option><option value="exclude">استبعاد العطلات المحددة</option></select></label>
 {edit.data.holiday_policy==='exclude'&&<label>تواريخ العطلات (مفصولة بفاصلة)<input value={edit.data.holiday_dates||''} onChange={e=>applyLeaveField('holiday_dates',e.target.value)}/></label>}
 <label>تذكرة السفر<select value={edit.data.ticket||'no'} onChange={e=>applyLeaveField('ticket',e.target.value)}><option value="yes">نعم</option><option value="no">لا</option></select></label>
 {edit.data.ticket==='yes'&&<label>تاريخ استحقاق التذكرة<input type="date" value={edit.data.ticket_due_date||''} onChange={e=>applyLeaveField('ticket_due_date',e.target.value)}/></label>}
 {[['contact_phone','هاتف التواصل'],['replacement','الموظف البديل'],['conduct','تقييم السلوك'],['other_reason','توضيح الأسباب الأخرى']].map(([key,label])=><label key={key}>{label}<input value={edit.data[key]||''} onChange={e=>setEdit(p=>({...p,data:{...p.data,[key]:e.target.value}}))}/></label>)}
 </div>
 <LeaveAmendmentAttachments key={edit.id} record={edit.id} medicalOnly={edit.data.leave_type==='sick'} readOnly={saving||!requestFilesAccess({...edit,module:'leave'}).upload} notify={notify} onBusy={busy=>setEdit(p=>p?.id===edit.id?{...p,medicalUploadBusy:busy,medicalVerified:busy?false:p.medicalVerified}:p)}/>
 {edit.data.leave_type==='sick'&&<label><input type="checkbox" disabled={saving||edit.medicalUploadBusy} checked={!!edit.medicalVerified} onChange={e=>setEdit(p=>({...p,medicalVerified:e.target.checked}))}/>أؤكد مراجعة المرفق الطبي</label>}
 <label>الملاحظات<textarea rows={3} value={edit.data.notes||''} onChange={e=>setEdit(p=>({...p,data:{...p.data,notes:e.target.value}}))}/></label>
 <label htmlFor="approved-leave-amend-reason">سبب التعديل (إلزامي)<textarea id="approved-leave-amend-reason" rows={3} required maxLength={1000} placeholder="مثال: تصحيح نوع الإجازة إلى عمرة مدفوعة" value={edit.amendReason||''} onChange={e=>setEdit(p=>({...p,amendReason:e.target.value,amendError:''}))}/><small>يُسجل السبب في سجل التدقيق دون تغيير الاعتمادات السابقة.</small></label>
 <div style={{position:'sticky',bottom:0,background:'white',padding:'12px 0',borderTop:'1px solid #e4dfd3'}}>{edit.amendError&&<div role="alert" className="review-warning-box" style={{color:'#9a3412',marginBottom:8}}>{edit.amendError}</div>}<button type="submit" className="primary" disabled={saving||edit.medicalUploadBusy}>{saving?'جارٍ الحفظ…':edit.medicalUploadBusy?'جارٍ رفع المستند…':'حفظ تعديل الإجازة'}</button></div></form></div>}
{edit?.amendingSuspension&&<div className="modal-backdrop"><form className="modal" onSubmit={saveSuspensionAmendment}><div className="modal-head"><h2>تعديل قرار الإيقاف المعتمد</h2><button type="button" disabled={saving} onClick={()=>setEdit(null)}>إغلاق</button></div>
 <p>{edit.data.document_no||edit.code} · {rows.find(r=>r.id===edit.data.employee_id)?.data.name||edit.data.employee_name}</p>
 <div className="form-grid">{[['date','تاريخ القرار'],['last_work_day','تاريخ آخر يوم عمل'],['start_date','بداية الإيقاف']].map(([key,label])=><label key={key}>{label}<input type="date" required value={edit.data[key]||''} onChange={e=>setEdit({...edit,data:{...edit.data,[key]:e.target.value}})}/></label>)}
 <SuspensionReasonPicker employeeId={edit.data.employee_id} decisionDate={edit.data.date} startDate={edit.data.start_date} salaryInstruction={edit.data.salary_instruction||''} applyFinancial={value=>setEdit(prev=>prev&&prev.id===edit.id&&prev.data.employee_id===edit.data.employee_id&&!prev.data.salary_instruction?{...prev,data:{...prev.data,salary_instruction:value}}:prev)} currentText={edit.data.notes||''} applyText={(text,expected)=>setEdit(prev=>prev?.amendingSuspension&&prev.id===edit.id&&(prev.data.notes||'')===expected?{...prev,data:{...prev.data,notes:text}}:prev)}/>
 <DraftField className="full" label="سبب الإيقاف ونص الخطاب" required kind="work_suspensions" facts={draftFacts(module,edit.data)} rows={6} maxLength={5000} value={edit.data.notes||''} onChange={value=>setEdit(prev=>({...prev,data:{...prev.data,notes:value}}))}/>
 {user?.role==='admin'&&<label>معاملة الراتب أثناء الإيقاف<select required value={edit.data.salary_treatment||''} onChange={e=>setEdit(prev=>({...prev,data:{...prev.data,salary_treatment:e.target.value}}))}>{enumOptions.suspension_salary.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>{edit.data.salary_treatment==='through_last_work_day'&&<small style={{display:'block',marginTop:6,color:'#4c5c4a'}}>يُحتسب الأجر حتى آخر يوم عمل شاملًا، ويتوقف من اليوم التالي حتى المباشرة. لا تُدخل مدة الإيقاف مرة أخرى كغياب.</small>}</label>}<DraftField className="full" label="تعليمات الاستحقاق المالي" maxLength={5000} value={edit.data.salary_instruction||''} onChange={value=>setEdit(prev=>({...prev,data:{...prev.data,salary_instruction:value}}))}/></div>
 <button className="primary" disabled={saving}>حفظ تعديل القرار</button></form></div>}
{edit?.amendingApprovedDeduction&&<div className="modal-backdrop" onClick={()=>!saving&&setEdit(null)}><form className="modal" role="dialog" aria-modal="true" aria-label="تعديل الخصم المعتمد" dir="rtl" onClick={e=>e.stopPropagation()} onSubmit={saveApprovedDeductionAmendment}>
 <div className="modal-head"><div><h2>تعديل الخصم المعتمد</h2><small>{rows.find(r=>r.module==='employees'&&r.id===edit.data.employee_id)?.data?.name||edit.data.employee_snapshot?.name||'الموظف'} · {edit.code} · {companyDisplayName(edit.company)}</small></div><button type="button" disabled={saving} onClick={()=>setEdit(null)}>إغلاق</button></div>
 <div className="payroll-own-summary"><div><small>إجمالي الخصم الحالي</small><strong>{money(edit.amendmentDetails.total_cents/100)} ر.س</strong></div><div><small>المخصوم فعليًا</small><strong>{money(edit.amendmentDetails.paid_cents/100)} ر.س</strong></div><div><small>الرصيد قبل التعديل</small><strong>{money(edit.amendmentDetails.balance_cents/100)} ر.س</strong></div>{edit.amendmentDetails.refund_due_cents>0&&<div><small>فرق سابق لصالح الموظف</small><strong>{money(edit.amendmentDetails.refund_due_cents/100)} ر.س</strong></div>}</div>
 <p className="footnote">يمكن للمدير العام والمدير المالي المخول تعديل الخصم حتى بعد إحالته للصرف. تعديل المبلغ أو الجدولة يعيد الراتب غير المصروف إلى المراجعة المالية ويستلزم اعتمادًا جديدًا؛ لا يغير المبالغ المخصومة فعليًا أو إثباتات الصرف الجزئي. إذا أصبح إجمالي الخصم أقل من المحصّل، يسجل الفرق لصالح الموظف للتسوية المالية دون صرف تلقائي.</p>
 <div className="form-grid">
 <label>نوع الخصم<select required disabled={saving} value={edit.amendmentChanges.deduction_type} onChange={e=>setEdit(p=>({...p,amendmentChanges:{...p.amendmentChanges,deduction_type:e.target.value},amendError:''}))}>{deductionTypes.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label>إجمالي الخصم بعد التعديل (ر.س)<input required type="number" min="0" step=".01" disabled={saving} value={edit.amendmentChanges.amount} onChange={e=>{const amount=e.target.value;setEdit(p=>{const cents=amount!==''?Math.round(Number(amount)*100):NaN,paid=p.amendmentDetails.paid_cents;const remaining=Number.isFinite(cents)&&cents<=paid?'0':Number.isFinite(cents)&&Number(p.amendmentChanges.remaining_installments)===0?'1':p.amendmentChanges.remaining_installments;return {...p,amendmentChanges:{...p.amendmentChanges,amount,remaining_installments:remaining},amendError:''}})}}/><small>يمكن أن يقل المبلغ عن المحصّل فعليًا أو يصل إلى صفر.</small></label>
 <label>عدد الأقساط المتبقية<input required type="number" min="0" max="120" step="1" disabled={saving||edit.amendmentChanges.amount!==''&&Math.round(Number(edit.amendmentChanges.amount)*100)<=edit.amendmentDetails.paid_cents} value={edit.amendmentChanges.remaining_installments} onChange={e=>setEdit(p=>({...p,amendmentChanges:{...p.amendmentChanges,remaining_installments:e.target.value},amendError:''}))}/><small>صفر إذا لم يبق رصيد للخصم، وإلا من 1 إلى 120.</small></label>
 <label>شهر أول خصم<input required type="month" disabled={saving} min={String(edit.data.date||'').slice(0,7)} value={edit.amendmentChanges.first_month} onChange={e=>setEdit(p=>({...p,amendmentChanges:{...p.amendmentChanges,first_month:e.target.value},amendError:''}))}/></label>
 <label className="full">سبب الخصم والسند النظامي<textarea required rows={3} maxLength={4000} disabled={saving} value={edit.amendmentChanges.notes} onChange={e=>setEdit(p=>({...p,amendmentChanges:{...p.amendmentChanges,notes:e.target.value},amendError:''}))}/></label>
 <label className="full">سبب تعديل الخصم المعتمد (للتوثيق)<textarea required rows={2} maxLength={1000} disabled={saving} value={edit.amendReason} onChange={e=>setEdit(p=>({...p,amendReason:e.target.value,amendError:''}))}/></label>
 </div>
 <div className="employee-payout-summary"><strong>الرصيد الجديد المقترح للخصم</strong><span>{edit.amendmentChanges.amount===''?'—':money(Math.max(0,Math.round(Number(edit.amendmentChanges.amount)*100)-edit.amendmentDetails.paid_cents)/100)+' ر.س'}</span>{Number(edit.amendmentChanges.remaining_installments)>0&&<small>متوسط القسط المتبقي: {money(Math.max(0,Math.round(Number(edit.amendmentChanges.amount)*100)-edit.amendmentDetails.paid_cents)/100/Number(edit.amendmentChanges.remaining_installments))} ر.س</small>}{edit.amendmentChanges.amount!==''&&Number(edit.amendmentChanges.amount)>=0&&Math.round(Number(edit.amendmentChanges.amount)*100)<edit.amendmentDetails.paid_cents&&<div role="status" style={{borderTop:'1px solid #d8c49b',paddingTop:8,marginTop:8,color:'#245a42'}}><strong>فرق مستحق للموظف: {money((edit.amendmentDetails.paid_cents-Math.round(Number(edit.amendmentChanges.amount)*100))/100)} ر.س</strong><small style={{display:'block'}}>يتوقف الخصم ويظهر الفرق للتسوية المالية. لا يسجل صرف الفرق تلقائيًا.</small></div>}</div>
 {edit.amendError&&<p role="alert" style={{color:'#9a251c',background:'#fff1ee',padding:10,borderRadius:7}}>{edit.amendError}</p>}
 <div className="row-actions"><button type="submit" className="primary" disabled={saving}>{saving?'جارٍ الحفظ…':'حفظ تعديل الخصم'}</button><button type="button" disabled={saving} onClick={()=>setEdit(null)}>إلغاء</button></div>
 </form></div>}
 {edit&&!edit.amendingSuspension&&!edit.amendingApprovedLeave&&!edit.assignmentOnly&&spec&&!edit.amendingApprovedDeduction&&<div className="modal-backdrop" onClick={()=>!saving&&setEdit(null)}><section ref={module==='employees'?employeeEditorModalRef:undefined} className={edit.printPreview?'modal record-print-preview':'modal'} onClick={e=>e.stopPropagation()}>{edit.printPreview&&<RecordPrintControls key={edit.id+':'+(edit.signatureRefresh||0)} onClose={()=>setEdit(edit.printFromRegister?null:{...edit,printPreview:false})} signatureControl={module==='work_suspensions'&&edit.status==='approved'&&['admin','projects_director'].includes(user?.role)&&permission(user||{},module,'approve')&&String(edit.data.projects_approval_by||'').toLowerCase()===String(user?.email||'').toLowerCase()?<ApprovalSignatureUpload row={edit} notify={notify} onSaved={()=>setEdit(prev=>({...prev,signatureRefresh:(prev.signatureRefresh||0)+1}))}/>:null}/>}<div className="modal-head"><div><span className="eyebrow">{edit.id?'بيانات السجل':'سجل جديد'}</span><h2>{module==='employees'?(edit.id?(employeeReadOnly?'عرض بيانات الموظف':'تعديل بيانات الموظف'):'إضافة موظف جديد'):spec.singular}</h2></div><button disabled={saving} onClick={()=>{setEdit(null);setNewHire(null)}} aria-label="إغلاق"><X/></button></div>{module==='leave'&&edit.id&&!edit.printPreview&&leaveFinancialDetailsAllowed()&&<div className="no-print"><LeaveRequestFinancialDetails rows={rows} request={{...edit,module}} access={leaveFinanceDetailGrants()} onFullDetails={()=>openFinancialDetails({...edit,module})}/></div>}{module==='scheduled_deductions'&&edit.id&&(()=>{const record=rows.find(r=>r.id===edit.id&&r.module==='scheduled_deductions')||edit;const emp=rows.find(r=>r.module==='employees'&&r.id===record.data.employee_id);const d=record.data;const project=rows.find(r=>r.module==='projects'&&r.id===(d.project_id||d.employee_snapshot?.project_id));const fields=[['رقم النموذج',d.document_no||record.code||'—'],['اسم الموظف',emp?.data?.name||d.employee_snapshot?.name||'غير متاح ضمن صلاحياتك'],['الرقم الوظيفي',emp?.data?.code||d.employee_snapshot?.code||'—'],['الشركة التي يعمل بها',emp?companyDisplayName(emp.data.working_company||emp.company):'—'],['المسمى الوظيفي',emp?.data?.job||'—'],['المشروع',project?.data?.name||d.project_name||'—'],['حالة الطلب',record.status==='approved'?(d.finance_approval_at?'معتمد ماليًا للقيد':'مقيد سابقًا — بانتظار توثيق المالية'):record.status==='finance'?'بانتظار اعتماد المالية':record.status==='rejected'?'مرفوض':'بانتظار اعتماد إدارة المشاريع'],['تاريخ الاعتماد الإداري',d.projects_approval_at?String(d.projects_approval_at).slice(0,10):'—'],['تاريخ الاعتماد المالي',d.finance_approval_at?String(d.finance_approval_at).slice(0,10):'—'],['إجمالي الخصم',money(d.amount)+' ر.س'],['القسط الشهري',money(d.monthly_deduction||0)+' ر.س'],...(d.deduction_overcollection?.refund_due_cents>0?[['فرق لصالح الموظف — بانتظار التسوية المالية',money(d.deduction_overcollection.refund_due_cents/100)+' ر.س']]:[])];return <section className="no-print" dir="rtl" style={{background:'#faf6eb',border:'1px solid #d9c69c',borderRadius:10,padding:12,marginBottom:12}}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}><strong>بيانات الموظف والخصم المسجل</strong><button type="button" className="primary" onClick={printEmployeeDocument}><FileText size={16}/>طباعة النموذج</button></div><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:8,marginTop:10}}>{fields.map(([label,value])=><div key={label}><small>{label}</small><div style={{fontWeight:700}}>{value}</div></div>)}</div></section>})()}{['leave','advances','resignations'].includes(module)&&edit.id&&edit.status==='draft'&&draftManagerProblem({...edit,module})&&<div dir="rtl" role="alert" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:9,flexWrap:'wrap',padding:'9px 12px',margin:'8px 0',background:'#fff7e6',border:'1px solid #e0bd76',borderRadius:8}}>
 <span style={{fontSize:12,color:'#745020'}}><strong>اعتماد المدير المباشر:</strong> {draftManagerProblem({...edit,module}).message} — يلزم تصحيحه قبل إرسال الطلب للاعتماد.</span>
 <button type="button" disabled={saving} onClick={()=>repairDraftManager({...edit,module})}>فتح سجل الموظف</button>
 </div>}
{['leave','advances','resignations'].includes(module)&&edit.id&&edit.status==='draft'&&['admin','hr'].includes(user?.role)&&(()=>{const employee=rows.find(r=>r.module==='employees'&&r.id===edit.data?.employee_id&&r.company===edit.company);return employee?<div dir="rtl" style={{padding:'10px 12px',margin:'8px 0',background:'#f5f9f5',border:'1px solid #c7dac7',borderRadius:8}}>
 <strong style={{display:'block',marginBottom:6}}>المدير المباشر للموظف (للعرض والتكليف)</strong>
 <EmployeeDirectManagerCell key={employee.id+':'+String(employee.revision)} employee={employee} rows={rows} managers={employeeManagerOptions[canonicalCompany(employee.data?.working_company||employee.company)]||[]} disabled={saving||!permittedWrite(user||{},'employees')} onSave={saveEmployeeDirectManager}/>
 <small style={{display:'block',marginTop:6}}>المدير المباشر المحدد للموظف هو المعتمد الأول للطلب، ويجب ربطه بحساب دخول نشط.</small>
 </div>:null;})()}
{module==='appointments'&&!edit.id&&permittedWrite(user||{},'employees')&&<section className="employee-payout-summary" style={{marginBottom:12,border:'1px solid #d7b86b',padding:14}}>
 <strong>نوع نموذج التعيين</strong>
 <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:9}}>
 <button type="button" className={!newHire?'primary':''} disabled={saving} onClick={()=>{setNewHire(null);setEdit({...edit,data:{...edit.data,employee_id:''}})}}>تعيين موظف موجود</button>
 <button type="button" className={newHire?'primary':''} disabled={saving} onClick={()=>{setNewHireManagerOpen(false);setNewHire({name:'',identity:'',job:'',department:'',project_id:'',nationality:'',phone:'',email:'',salary:'',bank_amount:'0',sponsorship:'unknown',bank:'',iban:'',manager:'',notes:''});setEdit({...edit,data:{...edit.data,employee_id:'',probation:edit.data.probation||'90 يومًا'}})}}>تعيين موظف جديد وإضافته للسجل تلقائيًا</button>
 </div>
 {newHire&&<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(205px,1fr))',gap:10,marginTop:14}}>
 {[['name','الاسم الرباعي','text',true],['identity','رقم الهوية / الإقامة','text',true],['phone','رقم الجوال','tel',false],['email','البريد الإلكتروني','email',false],['salary','الراتب الشهري الإجمالي (ر.س)','number',true],['bank_amount','التحويل البنكي (ر.س)','number',false],['bank','البنك','text',false],['iban','الآيبان','text',false]].map(([key,label,type,required])=><label key={key}>{label}{required?' *':''}<input type={type} required={required} min={type==='number'?'0':undefined} step={type==='number'?'0.01':undefined} value={newHire[key]??''} onChange={e=>setNewHire(prev=>({...prev,[key]:e.target.value}))}/></label>)}
 {(['job','department','nationality'].map(key=>{
  const title={job:'المسمى الوظيفي',department:'القسم',nationality:'الجنسية'}[key];
  const dataRows=rows.filter(r=>r.module==='employees'&&!r.data?._deleted&&!r.data?._archived&&(r.company===edit.company||!edit.company));
  if(key==='department')return <label key={key}>{title}<DepartmentPicker id="hire-department-choices" key={edit.company} values={dataRows.map(r=>r.data?.department)} value={newHire.department||''} onChange={value=>setNewHire(prev=>({...prev,department:value}))}/></label>;
  const suggestions=[...new Set(dataRows.map(r=>String(r.data?.[key]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
  return <label key={key}>{title}{key==='job'?' *':''}
   <input list={'hire-filter-'+key} type="text" required={key==='job'} autoComplete="off" value={newHire[key]||''} placeholder={'ابحث أو اختر '+title} onChange={e=>setNewHire(prev=>({...prev,[key]:e.target.value}))}/>
   <datalist id={'hire-filter-'+key}>{suggestions.map(value=><option key={value} value={value}/>)}</datalist>
   <small style={{display:'block',marginTop:3,color:'#81745c'}}>{suggestions.length} اختيار من بيانات الموظفين المسجلة</small>
  </label>;
 }))}
 {(()=>{const available=employeeManagerOptions[canonicalCompany(edit.data?.working_company||edit.company)]||[];
  const search=normalizeManagerName(newHire.manager||'');
  const filtered=available.filter(m=>!search||[m.name,...(m.aliases||[])].some(n=>normalizeManagerName(n).includes(search))).slice(0,30);
  const chosen=available.find(m=>normalizeManagerName(m.name)===search);
  const activeCount=available.filter(m=>m.hasLogin&&m.email).length;
  return <div style={{position:'relative',minWidth:0}}><label htmlFor="new-hire-manager-search">المدير المباشر</label>
   <input id="new-hire-manager-search" type="text" role="combobox" aria-expanded={newHireManagerOpen} aria-controls="new-hire-manager-list" aria-autocomplete="list" autoComplete="off" value={newHire.manager||''} placeholder="ابحث عن اسم المدير من القائمة" onFocus={()=>setNewHireManagerOpen(true)} onChange={e=>{setNewHire(prev=>({...prev,manager:e.target.value}));setNewHireManagerOpen(true)}} style={{width:'100%'}}/>
   {newHireManagerOpen&&<div id="new-hire-manager-list" role="listbox" style={{position:'absolute',top:'100%',right:0,left:0,zIndex:30,background:'#fffdf8',border:'1px solid #cdb476',borderRadius:8,maxHeight:225,overflowY:'auto',boxShadow:'0 6px 20px #6d512a26'}}>
    {filtered.map(m=><button type="button" role="option" aria-selected={Boolean(chosen&&chosen.key===m.key)} key={m.key} onClick={()=>{setNewHire(prev=>({...prev,manager:m.name}));setEdit(prev=>({...prev,data:{...prev.data,direct_manager:m.name}}));setNewHireManagerOpen(false)}} style={{width:'100%',padding:'9px 12px',textAlign:'right',display:'block',background:'transparent',border:'none',borderBottom:'1px solid #f1e9d9',cursor:'pointer',color:'#263e35'}}><strong>{m.name}</strong><small style={{display:'block',fontSize:11,color:m.hasLogin?'#217448':'#97712f'}}>{m.hasLogin?'حساب اعتماد نشط':'مسجل في الدليل — يلزم ربط حساب للاعتماد'}</small></button>)}
    {!filtered.length&&<div style={{padding:12,fontSize:12}}>لا يوجد اسم مطابق. راجع قائمة المدراء أو بيانات الموظفين.</div>}
    <button type="button" style={{margin:6,fontSize:12}} onClick={()=>setNewHireManagerOpen(false)}>إغلاق القائمة</button>
   </div>}
   <small style={{display:'block',marginTop:5,color:'#81745c'}}>{available.length} اسم مسجل · {activeCount} مرتبط بحساب اعتماد. {chosen&&!chosen.hasLogin?'سيُحفظ اسم المدير دون صلاحية اعتماد حتى ربط حساب نشط.':newHire.manager&&!chosen?'اختر الاسم من نتائج البحث قبل الحفظ.':''}</small>
  </div>;
 })()}
 <label>المشروع<select value={newHire.project_id||''} onChange={e=>setNewHire(prev=>({...prev,project_id:e.target.value}))}><option value="">بدون تكليف مشروع حاليًا</option><ProjectSelectOptions projects={rows.filter(r=>r.module==='projects'&&!r.data?._archived&&!r.data?._deleted&&(r.company===edit.company||(r.data?._shared_companies||[]).includes(edit.company)))}/></select></label>
 <label>حالة الكفالة<select value={newHire.sponsorship||'unknown'} onChange={e=>setNewHire(prev=>({...prev,sponsorship:e.target.value}))}><option value="unknown">غير محدد</option><option value="yes">على كفالة الشركة</option><option value="no">خارج الكفالة</option></select></label>
 <small style={{gridColumn:'1 / -1'}}>سيُنشئ الحفظ سجل الموظف ورقمه الوظيفي ورقم نموذج التعيين، وتُحسب فترة التجربة من تاريخ المباشرة. لن يُنشأ سجل مكرر إذا سبق تسجيل رقم الهوية لدى الشركة.</small>
 </div>}
 </section>}
 {module==='employees'&&edit.can_assign_projects&&employeeReadOnly&&<section className="employee-payout-summary" dir="rtl">
 <strong>مشاريع الموظف</strong>
 <p>{employeeRegisterValue(edit,'project_id',rows)||'لم يُحدد مشروع'}</p>
 <button type="button" className="primary" disabled={saving} onClick={()=>openProjectAssignment(edit)}>تخصيص المشاريع ونسب التكلفة</button>
 </section>}
 {module==='employees'&&edit.id&&edit.employee_finance_summary&&(!wideHrEmployeeForm||permission(user||{},'salary_data','view')||wideScopedManagerEmployeeForm)&&<section className="employee-payout-summary" dir="rtl"><strong>البيانات المالية للموظف المخصص لك — عرض فقط</strong><div className="employee-payout-grid">{[['salary','إجمالي الراتب الشهري'],['basic','الراتب الأساسي'],['housing','بدل السكن'],['transport','بدل النقل'],['bank_amount','مبلغ التحويل البنكي'],['cash_amount','المبلغ النقدي']].map(([key,label])=><span key={key}>{label}: <b>{edit.employee_finance_summary[key]==null?'غير مسجل':money(edit.employee_finance_summary[key])+' ر.س'}</b></span>)}</div><small>لا يتيح هذا العرض تعديل الرواتب أو اعتماد الصرف.</small></section>}
 {module==='employees'&&edit.id&&<div className="employee-edit-mode"><span>{employeeReadOnly?'وضع العرض: الحقول للقراءة فقط':restrictedEmployeeForm?'وضع التعديل: البيانات الإدارية المسموح بها فقط؛ الراتب والتخصيص المالي محميان':'وضع التعديل: يمكن تغيير البيانات ثم حفظ السجل'}</span>{employeeReadOnly&&(restrictedEmployeeForm?edit.can_edit_employee_profile:permittedWrite(user||{},'employees'))&&<button type="button" disabled={saving} onClick={()=>managerEmployeeRole||wideHrEmployeeForm||edit.can_edit_employee_profile?openManagerProfile(edit):setEmployeeReadOnly(false)}>تفعيل تعديل بيانات الموظف</button>}</div>}{module==='employees'&&edit.id&&<div dir="rtl" style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:10,padding:'9px 12px',margin:'8px 0',background:edit.data.hire_date?'#eef4ec':'#fff6e5',border:'1px solid #d1d9c9',borderRadius:7}}><strong>تاريخ التعيين:</strong><b style={{color:edit.data.hire_date?'#27563a':'#9d402d'}}>{edit.data.hire_date||'غير مسجل في سجل الموظف'}</b>{edit.data.hire_date?'':<small>يُستكمل من مستند التعيين الفعلي، ولا يُحتسب تاريخ افتراضي.</small>}{employeeReadOnly&&edit.can_edit_employee_profile&&<button type="button" onClick={()=>openManagerProfile(edit)}>تعديل تاريخ التعيين</button>}{!employeeReadOnly&&edit.profileOnly&&restrictedEmployeeEditable('hire_date')&&<button type="button" onClick={()=>{const input=employeeEditorModalRef.current?.querySelector('input[aria-label="تاريخ التعيين"]');input?.scrollIntoView({block:'center'});input?.focus()}}>تعديل التاريخ</button>}</div>}{module==='employees'&&edit.id&&(()=>{const employee=rows.find(r=>r.module==='employees'&&r.id===edit.id)||edit;const b=employee.employee_leave_summary;if(!b)return null;return <section className="employee-payout-summary" style={{margin:'8px 0',background:'#f1f5ee',borderColor:'#a5b39b'}}><strong>رصيد الإجازة السنوية</strong><div style={{display:'flex',flexWrap:'wrap',gap:12}}><span>المكتسب: <b>{b.accrued==null?'غير متاح':b.accrued.toFixed(2)+' يوم'}</b></span><span>المستخدم: <b>{b.used==null?'—':b.used.toFixed(2)+' يوم'}</b></span><span>الرصيد المكتسب المتبقي: <b>{typeof employeeRegisterRead(employee,'current_leave')==='number'?registerDisplay(employee,{key:'current_leave'})+' يوم':registerDisplay(employee,{key:'current_leave'})}</b></span><span>المتاح للاستخدام الآن: <b>{typeof employeeRegisterRead(employee,'current_leave')!=='number'?'غير متاح':b.firstYear&&b.policy!=='allow_early'?'مؤجل حتى إكمال السنة':b.available==null?'غير متاح':b.available+' يوم'}</b></span></div>{b.firstYear&&<div style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8}}><strong>إجازة السنة الأولى:</strong>{firstYearPolicyControl(employee)}<small>اكتمال السنة: {b.anniversary}</small></div>}{!b.anniversary&&<small>أكمل تاريخ التعيين لاحتساب الرصيد تلقائيًا.</small>}</section>;})()}{module==='employees'&&edit.profileOnly&&!wideHrEmployeeForm&&<ManagerEmployeeProfileEditor row={edit} fields={editableProfileFields} wideScope={user?.hr_employee_profile_all===true} canEdit={restrictedEmployeeEditable} enumOptions={enumOptions} onChange={(key,value)=>setEdit(prev=>({...prev,data:{...prev.data,[key]:value}}))} onSubmit={saveManagerProfile} onView={()=>openEmployee(rows.find(r=>r.module==='employees'&&r.id===edit.id)||edit,true)} saving={saving} error={formError}/>}{module==='employees'&&edit.id&&!restrictedEmployeeForm&&['admin','hr'].includes(user?.role)&&permittedWrite(user||{},'employees')&&<div style={{padding:'8px 0 12px',display:'flex',gap:8,flexWrap:'wrap'}}><button type="button" className="primary" disabled={saving} onClick={()=>cloneEmployeeToSecondCompany(edit)}>إضافة الموظف إلى شركة ثانية (سجل مستقل)</button><small>للنقل الكامل: فعّل التعديل، ثم اختر الشركة الجديدة من حقل الشركة. يحتفظ النظام بمعاملات الشركة السابقة.</small></div>}{module==='employees'&&edit.dual_source_id&&<div className="employee-company-transfer-note" role="status"><strong>إضافة توظيف ثانٍ مستقل</strong><span>الأصل: {edit.dual_source_company} / رقم {edit.dual_source_code}. اختر شركة مختلفة؛ وسيتم توليد رقم وظيفي جديد تلقائيًا عند الحفظ. بيانات الهوية منسوخة للمراجعة، بينما الراتب والبدلات والتحويل البنكي قابلة للتعديل باستقلال. لن يتغير سجل الشركة الأولى.</span></div>}{module==='employees'&&edit.id&&<div style={{padding:'12px 0',display:'flex',gap:8,flexWrap:'wrap'}}>{[['leave','الإجازات'],['advances','السلف'],['warnings','الإنذارات'],['resignations','الاستقالات'],['returns','المباشرة'],['terminations','إنهاء الخدمة'],['leave_dues','مستحقات الإجازة'],['settlements','المخالصات']].filter(([key])=>allowed.includes(key)).map(([key,label])=><button key={key} type="button" disabled={saving} onClick={()=>{setLinkedEmployee({id:edit.id,name:edit.data.name||edit.data.employee_name||edit.data.code||'الموظف'});setEdit(null);setModule(key);}}>{label} ({rows.filter(x=>x.module===key&&x.data?.employee_id===edit.id).length})</button>)}</div>}{edit&&['leave','advances','resignations','returns','terminations','leave_dues','settlements','warnings','appointments'].includes(module)&&managerDirectoryForRequest(edit,edit.company)&&<div className="employee-payout-summary" role="status"><strong>مسؤولية المدير والموافقات</strong><div>المدير المباشر للموظف: {managerDirectoryForRequest(edit,edit.company).direct_name||'لم يربط بعد'}</div><div>حساب المدير المباشر: {isInternalManagerAccount(managerDirectoryForRequest(edit,edit.company).direct_email)?managerDisplayLabel(managerDirectoryForRequest(edit,edit.company).direct_email,rows,managerDirectoryForRequest(edit,edit.company).direct_name,edit.company,members):managerDirectoryForRequest(edit,edit.company).direct_email||'غير محدد'}</div><div>{'المشروع: '+managerDirectoryForRequest(edit,edit.company).project}</div><div>{'مدير المشروع: '+(managerDirectoryForRequest(edit,edit.company).name||'لم يتم تعيينه')}</div><div>{'بريد المدير: '+(managerDirectoryForRequest(edit,edit.company).email||'غير محدد')}</div><small>تُرسل الإجازات والسلف إلى المدير المباشر للموظف للاعتماد الأول، ثم إدارة المشاريع وشؤون الموظفين. واعتماد صرف السلفة وتوثيقها للمالية أو مدير النظام فقط. ويجوز للمدير العام اعتماد المراحل غير المالية.</small></div>}{edit?.status==='historical_consumed'&&<div className="employee-payout-summary"><strong>إجازة تاريخية مدفوعة الأجر ومستهلكة</strong><small>تم تثبيت الأيام من الرصيد بناءً على تأكيد المستخدم، دون إنشاء سند صرف جديد أو تعديل مسير سابق.</small></div>}{edit&&edit.status!=='historical_consumed'&&['leave','advances','resignations'].includes(module)&&<div className="request-approval-summary" role="status"><strong>دورة اعتماد الطلب</strong>
 <div className="request-approval-flow approval-modal-tracking">{requestApprovalStages.map((stage,i)=>{const state=requestStageView(edit,stage.id);return <div key={stage.id} className={'request-approval-step '+(state.kind==='done'?'done':state.kind==='waiting'?'current':'future')}><span>{state.kind==='done'?'✓':i+1}</span><div><b>{stage.title}</b><ApprovalStageCell row={edit} stage={stage} managerName={managerDirectoryForRequest(edit,edit.company)?.direct_name}/></div></div>})}</div>
 <small>المدير المباشر المعتمد: {managerDirectoryForRequest(edit,edit.company)?.direct_name||'غير محدد؛ اربط مديرًا مباشرًا بحساب نشط قبل الإرسال'} · المرحلة: {states[edit.status||'draft']||'إعداد الطلب'}</small>{canReviewReturned({...edit,module})&&<div className="review-warning-box" role="status"><b>الطلب معاد للمدير المباشر للمراجعة</b><p>سبب الإرجاع: {edit.data.return_review?.reason||'—'}</p><small>راجع البيانات والمرفقات، ثم احفظ المراجعة. بعد الحفظ يظهر زر إعادة الإرسال من سجل الطلبات.</small></div>}{edit.id&&edit.status==='projects_director'&&requestCanApprove({...edit,module})&&<div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}}><button type="button" className="primary" disabled={saving} onClick={()=>transition({...edit,module})}>اعتماد إدارة المشاريع</button><button type="button" disabled={saving} onClick={async()=>{const note=await askComment('سبب الإعادة للمراجعة');if(note?.trim())transition({...edit,module},'return',note)}}>إعادة للتصحيح</button>{module!=='leave'&&<button type="button" className="danger-action" disabled={saving} onClick={async()=>{const note=await askComment('سبب الرفض');if(note?.trim())transition({...edit,module},'reject',note)}}>رفض</button>}</div>}</div>}
 {edit.data._review_flags?.length>0&&<div className="review-warning-box"><b>بيانات تحتاج استكمال</b>{edit.data._source_company&&<p>الشركة كما وردت في المصدر: {edit.data._source_company}</p>}<ul>{edit.data._review_flags.map((f,i)=><li key={i}>{f}</li>)}</ul></div>}{module==='leave'&&edit.id&&<div className="employee-payout-summary"><strong>إجراءات طلب الإجازة المحفوظ</strong>{leaveRequestActions({...edit,module})}{edit.status==='rejected'&&edit.data?.rejection_reason&&<small>سبب الرفض: {edit.data.rejection_reason}</small>}{edit.data?.return_review?.to===edit.status&&<small>سبب الإعادة: {edit.data.return_review.reason}</small>}<small>احفظ أي تعديلات قبل تنفيذ قرار الاعتماد.</small></div>}{module==='employees'&&edit.managerCreateOnly&&<form onSubmit={saveManagerNewEmployee}><fieldset disabled={saving}><p className="full">تُحفظ البيانات الإدارية ضمن تخصيصك. لا يتم إدراج الموظف في مسير الرواتب حتى استكمال الراتب وتنشيط الموظف من شؤون الموظفين أو مدير النظام.</p><label>الشركة<select required value={edit.company} onChange={e=>setEdit(prev=>({...prev,company:e.target.value,data:{...prev.data,project_id:''}}))}><option value="">اختر الشركة</option>{managerCreateCompanies.map(c=><option key={c} value={c}>{companyDisplayName(c)}</option>)}</select></label><label>المشروع<select required value={edit.data.project_id} onChange={e=>setEdit(prev=>({...prev,data:{...prev.data,project_id:e.target.value}}))}><option value="">اختر المشروع المخصص لك</option>{managerCreateProjects(edit.company).map(r=><option key={r.id} value={r.id}>{r.data.name} {r.data.project_number||r.data.code||''}</option>)}</select></label>{managerCreateFields.map(([key,label])=><label key={key} className={key==='notes'?'full':undefined}>{label}{key==='gender'?<select value={edit.data[key]} onChange={e=>setEdit(prev=>({...prev,data:{...prev.data,[key]:e.target.value}}))}><option value="">اختر</option>{enumOptions.gender.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select>:key==='notes'?<textarea value={edit.data[key]} onChange={e=>setEdit(prev=>({...prev,data:{...prev.data,[key]:e.target.value}}))}/>:<input required={['name','job','identity'].includes(key)} type={['hire_date','iqama_expiry','health_insurance_expiry'].includes(key)?'date':key==='email'?'email':'text'} maxLength={key==='identity'?40:4000} value={edit.data[key]} onChange={e=>setEdit(prev=>({...prev,data:{...prev.data,[key]:e.target.value}}))}/>}</label>)}<div className="full"><button className="primary" type="submit" disabled={saving}>{saving?'جارٍ الحفظ…':'حفظ سجل الموظف'}</button> <button type="button" onClick={()=>setEdit(null)}>إلغاء</button>{formError&&<p role="alert" style={{color:'#a02e2e'}}>{formError}</p>}</div></fieldset></form>}{!(module==='employees'&&(edit.profileOnly&&!wideHrEmployeeForm||edit.managerCreateOnly))&&<form onSubmit={save}><fieldset disabled={saving||(module==='employees'?(employeeReadOnly||(restrictedEmployeeForm?!edit.can_edit_employee_profile:!permittedWrite(user||{},'employees'))):(!!edit.id&&((directManagerReturnReview({...edit,module})&&!canReviewReturned({...edit,module})||edit.status!=='draft'&&!canReviewReturned({...edit,module})&&!(module==='returns'&&user?.role==='admin'&&edit.status==='completed')&&!(module==='advances'&&user?.role==='admin'&&edit.status!=='paid'))||!permittedWrite(user||{},module))))}><label className="full">{module==='employees'?'الشركة المالكة للسجل الوظيفي':isEmployeeRequestModule(module)&&!edit.id?'الشركة الكفيلة / شركة السجل للبحث':'الشركة'}{module==='projects'&&<RegisterSearchInput  type="search" aria-label="بحث الشركة" placeholder="ابحث عن الشركة بالاسم" value={projectCompanySearch} onCommit={setProjectCompanySearch} style={{marginBottom:8}}/>}<select required value={isEmployeeRequestModule(module)&&!edit.id?edit.requestCompanyFilter||edit.company:edit.company} disabled={restrictedEmployeeForm||directManagerReturnReview({...edit,module})||module!=='employees'&&!!edit.id&&edit.company!=='غير محددة'} onChange={async e=>{
 const nextCompany=e.target.value;
 if(restrictedEmployeeForm||directManagerReturnReview({...edit,module})||nextCompany===(isEmployeeRequestModule(module)&&!edit.id?edit.requestCompanyFilter||edit.company:edit.company))return;
 if(module==='employees'&&edit.id){
  const originalCompany=rows.find(row=>row.id===edit.id)?.company||edit.company;
  if(nextCompany!==originalCompany){
   const reason=await askComment('سبب نقل أو تصحيح شركة الموظف (سيُحفظ في سجل التدقيق، وستظل المسيرات والطلبات السابقة على شركاتها الأصلية):',edit.transfer_reason||'تصحيح تبعية الموظف');
   if(!reason?.trim())return;
   setEdit({...edit,company:nextCompany,transfer_reason:reason.trim(),data:{...edit.data,project_id:'',_direct_manager_manual:false,direct_manager_id:'',manager_email:'',supervisor_account:''}});
   return;
  }
 }
 setEdit({...edit,company:nextCompany,transfer_reason:'',...(isEmployeeRequestModule(module)&&!edit.id?{requestCompanyFilter:nextCompany}:{}),data:module==='employees'?{...edit.data,project_id:'',_direct_manager_manual:false,direct_manager_id:'',manager_email:'',supervisor_account:''}:{...edit.data,employee_id:'',leave_id:'',project_id:'',contract_id:'',...(module==='leave'?{leave_salary_basis:''}:{}),...(module==='terminations'?{resignation_id:''}:{}),...(module==='repayments'?{advance_id:''}:{}),...(module==='leave_dues'?{salary_basis:'0',days:'0'}:{})}});
 }}>{[...companies,'غير محددة'].filter(c=>module!=='projects'||!projectCompanySearch.trim()||normalizeSearch(companyDisplayName(c)).includes(normalizeSearch(projectCompanySearch))||c===edit.company).map(c=><option key={c} value={c}>{companyDisplayName(c)}</option>)}</select>{module==='projects'&&<small>اختر الشركة قبل ربط المشروع ومديره. تظهر نتائج مطابقة للبحث.</small>}</label>{module==='employees'&&edit.id&&edit.company!==rows.find(r=>r.id===edit.id)?.company&&<div className="employee-company-transfer-note" role="status"><strong>تغيير تبعية الشركة</strong><span>سيُحدّث السجل الحالي للموظف مع الإبقاء على الرواتب والطلبات السابقة دون تغيير. يجب استبعاد الموظف من أي مسير غير مصروف قبل النقل، ومراجعة حساب الدخول المرتبط إن وجد.</span><small>السبب: {edit.transfer_reason}</small></div>} {module==='leave'&&isFullyPaidLeave(edit.data.leave_type)&&<p role="status">{edit.data.leave_type==='sick'?'تُدفع أيام الإجازة المرضية المعتمدة كاملة ولا تُخصم من رصيد الإجازة السنوية.':edit.data.leave_type==='umrah'?'إجازة عمرة مدفوعة ليوم واحد في السنة الميلادية، لا تخصم من الرصيد السنوي أو الراتب.':'لكل موظف يوم شخصي واحد مدفوع في كل سنة ميلادية، مستقل عن رصيد الإجازة السنوية.'}</p>}{module==='leave'&&!isFullyPaidLeave(edit.data.leave_type)&&fixedLeaveDays(edit.data.leave_type)!==null&&<p role="status" style={{fontSize:12,color:'#465f50',margin:'8px 0'}}>مدة هذه الإجازة محددة بسياسة الشركة: {fixedLeaveDays(edit.data.leave_type)} يومًا تقويميًا؛ تُحسب النهاية تلقائيًا من تاريخ البداية ولا تخصم من رصيد الإجازة السنوية.</p>}{module==='leave_dues'&&!edit.id&&<div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'10px 0'}}><button type="button" className={isYearClaimComposer()?'primary':''} onClick={()=>setEdit(p=>({...p,annualClaimMode:'year'}))}>مطالبة سنة الاستحقاق</button><button type="button" className={!isYearClaimComposer()?'primary':''} onClick={()=>setEdit(p=>({...p,annualClaimMode:'request'}))}>بيان طلب إجازة منفرد</button></div>}{isYearClaimComposer()&&<AnnualWageClaim key={edit.annualClaimReview?.id||edit.company} inline initialReview={edit.annualClaimReview} rows={rows} employees={rows.filter(r=>requestEmployeeMatchesCompany(r,edit.requestCompanyFilter||edit.company,companies,edit.data.employee_id))} today={today} saving={saving} canTicketOnly={permittedWrite(user||{},'leave')&&permission(user||{},'leave','edit')} onReviewSettlement={(row,parent)=>openLeaveFinanceRecord(row,parent)} onSubmit={async payload=>{setSaving(true);try{const result=await post(payload);await refresh();setEdit(null);notify(payload.action==='prepare_leave_balance_settlement'?'تم إرسال مطالبة التذكرة عن سنة '+payload.settlement_year+' للمالية':'تم رفع المطالبة '+result.claim_no+' للمالية بمبلغ '+money(result.total)+' ر.س');return result}finally{setSaving(false)}}}/>}{module==='leave_dues'&&!isYearClaimComposer()&&<div className="employee-payout-summary" style={{marginBottom:12}}><strong>اختيار الموظف من الشركة</strong><select aria-label="اختيار موظف مستحقات الإجازة" value={edit.data.employee_id||''} onChange={e=>applyDuesEmployeeToForm(e.target.value)}><option value="">اختر الموظف أولًا…</option>{rows.filter(r=>!edit.id?requestEmployeeMatchesCompany(r,edit.requestCompanyFilter||edit.company,companies,edit.data.employee_id):r.module==='employees'&&r.company===edit.company&&!r.data._archived).map(r=><option key={r.id} value={r.id}>{r.data.name} · {r.data.code||r.code}</option>)}</select><small>بعد اختيار الموظف تظهر طلبات إجازته المعتمدة فقط. يُسحب أساس الراتب والأيام تلقائيًا ويمكن مراجعة المبالغ قبل الحفظ.</small></div>}
{!isYearClaimComposer()&&module!=='employees'&&['leave','advances','warnings','resignations','returns','terminations','leave_dues','settlements','appointments'].includes(module)&&linkedEmployeeFor(edit)&&<div className="employee-payout-summary" aria-live="polite"><strong>بيانات الموظف المسحوبة من السجل</strong><div className="employee-payout-grid">{[['الاسم',linkedEmployeeFor(edit)?.data.name],['الرقم الوظيفي',linkedEmployeeFor(edit)?.data.code],['القسم',linkedEmployeeFor(edit)?.data.department],['المسمى الوظيفي',linkedEmployeeFor(edit)?.data.job],['المشروع',rows.find(r=>r.id===linkedEmployeeFor(edit)?.data.project_id)?.data.name||'غير محدد'],['المدير المباشر',employeeRegisterValue(linkedEmployeeFor(edit),'manager',rows,members)],['الهوية / الإقامة',linkedEmployeeFor(edit)?.data.identity],['تاريخ التعيين',linkedEmployeeFor(edit)?.data.hire_date],['الأجر الشهري',money(linkedEmployeeFor(edit)?.data.salary)+' ر.س'],['الأساسي',money(linkedEmployeeFor(edit)?.data.basic)+' ر.س'],['بدل السكن',money(linkedEmployeeFor(edit)?.data.housing)+' ر.س'],['بدل النقل',money(linkedEmployeeFor(edit)?.data.transport)+' ر.س'],['التحويل البنكي',money(linkedEmployeeFor(edit)?.data.bank_amount)+' ر.س']].filter(([label])=>module!=='terminations'||permission(user||{},'salary_data','view')||!['الأجر الشهري','الأساسي','بدل السكن','بدل النقل','التحويل البنكي'].includes(label)).map(([label,value])=><span key={label}>{label}: <b>{value||'—'}</b></span>)}</div><small>بيانات مرجعية تلقائية من سجل الموظفين؛ يتم حفظ نسخة منها مع الطلب لحفظ تاريخ المعاملة.</small></div>}
{module==='returns'&&!edit.id&&edit.data.expected_return&&edit.data.expected_return<iqamaDay&&
 <p className="review-warning" role="status">يمكن تسجيل المباشرة بعد الموعد المتوقع. اختر تاريخ عودة الموظف الفعلي، حتى لو كان في شهر سابق.</p>}
{module==='returns'&&edit.data.leave_id&&edit.data.actual_return&&(()=>{const leave=rows.find(r=>r.module==='leave'&&r.id===edit.data.leave_id);
 const employee=rows.find(r=>r.module==='employees'&&r.id===edit.data.employee_id);
 const returnMonth=String(edit.data.actual_return||today).slice(0,7);
 const paidPeriods=approvedPaidLeaves(rows,returnMonth).filter(r=>r.data.employee_id===leave?.data?.employee_id).map(r=>r.data);
 const approvedPeriods=rows.filter(r=>r.module==='leave'&&isReturnEligibleLeave(r)&&!r.data._archived&&r.data.employee_id===leave?.data?.employee_id).map(r=>r.data);
 const calculated=returnPeriodAttendance(leave?.data||{},edit.data.actual_return,returnMonth,paidPeriods,null,approvedPeriods);
 const delay=leaveReturnDelay(leave?.data||{},edit.data.actual_return,approvedPeriods);
 const salary=Number(employee?.data?.salary||0);
 return <div className="employee-payout-summary" role="status"><strong>احتساب استحقاق شهر المباشرة</strong><div>الإجازة الفعلية: <b>{leaveCalendarDays(leave?.data?.start,edit.data.actual_return)===null?'—':Math.max(0,leaveCalendarDays(leave?.data?.start,edit.data.actual_return)-1)+' يوم'}</b> · المخصوم من الرصيد السنوي وفق الإجازة المعتمدة: <b>{leaveBalanceCharge(leave?.data||{})} يوم</b></div><div>إجمالي فرق تاريخ المباشرة: <b>{delay.delayDays??'—'} يوم</b> · <b style={{color:'#a02e34'}}>إجمالي أيام التأخر غير المدفوعة: {delay.unpaidLateDays??'—'} يوم</b>{delay.coveredDays>0&&<> · مستثنى لتداخل إجازة معتمدة: {delay.coveredDays} يوم</>}</div><div>أيام الغياب غير المدفوعة في شهر المباشرة: <b>{calculated.absence_days}</b> · أيام الاستحقاق: <b>{calculated.payable_days}</b> من {payrollMonthDays(returnMonth)}</div><div>خصم الغياب: <b>{money(salaryAbsenceDeduction(salary,calculated.absence_days,returnMonth))} ر.س</b> · الراتب بعد خصم الغياب: <b>{money(Math.max(0,salary-salaryAbsenceDeduction(salary,calculated.absence_days,returnMonth)))} ر.س</b></div><small>يحسب فقط الجزء غير المدفوع من الإجازة والتأخر بعد انتهائها. يحدث المسير المفتوح عند الحفظ ويعاد حساب صافي الراتب بعد السلف والإضافات.</small></div>;
 })()}
{module==='returns'&&edit.id&&user?.role==='admin'&&<div className="review-warning" role="status">المدير العام: يمكنك تصحيح تاريخ المباشرة المكتمل مع كتابة سبب التعديل في ملاحظات التعديل. سيُعاد احتساب السجلات المرتبطة إذا كان المسير مفتوحاً، مع توثيق من عدّل.</div>}{module==='returns'&&edit.data.leave_id&&<div className="employee-payout-summary" role="status"><strong>تفاصيل الإجازة المعتمدة والمباشرة</strong><div>بداية الإجازة: {edit.data.leave_start||'—'} · نهاية الإجازة: {edit.data.leave_end||'—'}</div><div>تاريخ المباشرة المتوقع: <b>{edit.data.expected_return||'—'}</b></div><small>يُقترح تاريخ المباشرة تلقائيًا في اليوم التالي لانتهاء الإجازة إذا حلّ موعده. يمكن تصحيحه يدويًا، ولا يُعتمد حضور الموظف الفعلي إلا بعد الحفظ والتأكيد.</small></div>}{module==='employees'&&<div className="employee-payout-summary" role="status"><strong>سجل السلف المقيدة للموظف</strong><div>إجمالي مبالغ السلف المعتمدة والمقيدة: <b>{restrictedEmployeeForm&&edit.data.advance_total_received==null?'غير متاح':money(edit.data.advance_total_received||0)+' ر.س'}</b></div><small>آخر سند سلفة: {edit.data.last_advance_receipt_reference||'—'} · بتاريخ: {edit.data.last_advance_receipt_at?.slice(0,10)||'—'}</small><small>هذا رصيد مالي للسلف مرتبط بسندات القيد وأقساط المسير، ولا يمثل رصيد أيام الإجازات أو إثبات استلام نقدي دون توقيع.</small></div>}
 {module==='employees'&&edit.id&&(()=>{const b=edit.employee_leave_summary||rows.find(r=>r.module==='employees'&&r.id===edit.id)?.employee_leave_summary||employeeLeaveBalanceSummary(edit.data,[],today);return <section className="employee-payout-summary" role="status"><strong>رصيد الإجازات منذ تاريخ المباشرة الفعلي — حتى {b.asOf||today}</strong><div className="employee-payout-grid"><span>تاريخ المباشرة <b>{b.hire_date||'غير مسجل'}</b></span><span>الاستحقاق السنوي <b>{b.annual==null?'غير متاح':b.annual+' يوم'}</b></span><span>المستحق <b>{b.complete===false&&!b.entitled?'غير متاح':leaveDaysText(b.entitled)}</b></span><span>المستهلك المعتمد <b>{leaveDaysText(b.used)}</b></span>{b.settled>0&&<span>المسوى ماليًا <b>{leaveDaysText(b.settled)}</b></span>}{b.reserved>0&&<span>محجوز مستقبلًا <b>{leaveDaysText(b.reserved)}</b></span>}<span>المتبقي <b>{b.complete===false&&!b.entitled?'غير متاح':leaveDaysText(b.remaining)}</b></span></div>{b.complete===false&&<small>تاريخ المباشرة غير مكتمل؛ يظهر الرصيد الافتتاحي المؤكد فقط إن وجد.</small>}</section>})()}
{module==='employees'&&edit.id&&<TravelTicketSummary summary={edit.employee_ticket_summary||rows.find(r=>r.id===edit.id)?.employee_ticket_summary}/>}
{module==='leave'&&edit.data.employee_id&&<TravelTicketSummary summary={rows.find(r=>r.id===edit.id&&r.data?.employee_id===edit.data.employee_id)?.leave_ticket_balance||rows.find(r=>r.id===edit.data.employee_id)?.employee_ticket_summary}/>}
{module==='employees'&&<div className="employee-payout-summary" role="status"><strong>سجل مستحقات الإجازة المصروفة للموظف</strong><div>الإجمالي المصروف الموثق: <b>{restrictedEmployeeForm&&edit.data.leave_dues_paid_total==null?'غير متاح':money(edit.data.leave_dues_paid_total||0)+' ر.س'}</b> · آخر مبلغ: <b>{restrictedEmployeeForm&&edit.data.last_leave_payment_amount==null?'غير متاح':money(edit.data.last_leave_payment_amount||0)+' ر.س'}</b></div><small>مرجع آخر صرف: {edit.data.last_leave_payment_reference||'—'} · التاريخ: {edit.data.last_leave_payment_at?.slice(0,10)||'—'}</small><small>هذا سجل محاسبي ولا ينفذ تحويلًا بنكيًا أو يزيد رصيد أيام الإجازات.</small></div>}{module==='employees'&&<EmployeeActualLeaveAccounts summary={edit.leave_actual_accounts}/>}{module==='employees'&&edit.data.last_return_date&&<div className="employee-payout-summary" role="status">آخر مباشرة من إجازة مسجلة: <b>{edit.data.last_return_date}</b> · أيام الغياب: <b>{edit.data.last_return_absence_days??0}</b> · أيام الاستحقاق: <b>{edit.data.last_return_payable_days??payrollMonthDays(edit.data.last_return_payroll_month)}</b> · خصم الغياب: <b>{money(edit.data.last_return_absence_amount||0)} ر.س</b></div>}{module==='project_managers'&&<div style={{display:'grid',gap:3,padding:'9px 12px',background:'#f8f3e9',borderRadius:8,marginBottom:12}}><strong>اختيار مدير مشروع من القائمة</strong><small>ابحث عن المدير واختر القسم، ثم احفظ السجل دون إدخال بيانات الحساب يدويًا.</small></div>}
{module==='leave'&&edit.data.employee_id&&canPrepareLeaveDues&&permission(user||{},'salary_data','view')&&<section className="employee-payout-summary"><strong>راتب احتساب مستحقات الإجازة</strong><small>الراتب المرجعي عند الطلب: {money(edit.data.employee_snapshot?.salary??linkedEmployeeFor(edit)?.data?.salary??0)} ر.س</small><label>الراتب الشهري لهذه الإجازة (ر.س)<input type="number" min="0" max="1000000000" step="0.01" value={edit.data.leave_salary_basis??''} placeholder="تلقائي من الراتب المرجعي" disabled={saving||Boolean(edit.id&&edit.status!=='draft')} onChange={e=>setEdit(p=>({...p,data:{...p.data,leave_salary_basis:e.target.value}}))}/></label><small>اتركه فارغًا للاستحقاق التلقائي. يمكن للمدير العام تحديده أو مراجعته عند إعداد المستحقات دون تعديل الأجر المسجل.</small></section>}
 {module==='leave'&&edit.data.employee_id&&<div className="leave-balance-summary employee-payout-summary" dir="rtl" role="status">{(()=>{const b=leaveBalanceFor(edit.data.employee_id,edit.company,{...edit.data,id:edit.id});return <><strong>رصيد الموظف الحالي — حتى {b.asOf||today}</strong><div className="employee-payout-grid"><span>المستحق <b>{leaveDaysText(b.entitled)}</b></span><span>المستهلك المعتمد <b>{leaveDaysText(b.used)}</b></span>{b.reserved>0&&<span>محجوز لإجازات مستقبلية <b>{leaveDaysText(b.reserved)}</b></span>}<span>المتبقي الحالي <b>{leaveDaysText(b.remaining)}</b></span></div><strong style={{display:'block',marginTop:10}}>رصيد الإجازة بتاريخ الطلب الفعلي {b.request_asOf||'—'}</strong><div className="employee-payout-grid"><span>المستحق بتاريخ الإجازة <b>{leaveDaysText(b.request_entitled)}</b></span><span>المستهلك قبل الإجازة <b>{leaveDaysText(b.request_used)}</b></span><span>المتبقي قبل الطلب <b>{leaveDaysText(b.before)}</b></span><span>المتبقي بعد الطلب <b>{leaveDaysText(b.after)}</b></span></div><small>{b.reason||'المسودات لا تخصم من الرصيد إلا بعد اعتماد الطلب.'}{b.complete===false?' · تاريخ المباشرة الفعلي يحتاج استكمالًا.':''}</small>{b.firstYear&&<div style={{marginTop:8,display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}><strong>قرار استخدام الرصيد قبل السنة الأولى:</strong>{firstYearPolicyControl(rows.find(r=>r.id===edit.data.employee_id))}<small>الرصيد المكتسب ظاهر دائمًا؛ يتاح استخدامه بعد السماح أو حلول تاريخ اكتمال السنة.</small></div>}</>})()}</div>}
{module==='terminations'&&edit.id&&<div className="employee-payout-summary" role="status"><strong>بيانات ملف إنهاء الخدمة المحفوظ</strong><div className="employee-payout-grid"><span>رقم الملف: <b>{edit.data.document_no||edit.code||'—'}</b></span><span>الموظف: <b>{linkedEmployeeFor(edit)?.data?.name||edit.data.employee_name||edit.data.employee_snapshot?.name||'غير محدد'}</b></span><span>تاريخ إنهاء الخدمة: <b>{edit.data.date||'غير محدد'}</b></span><span>حالة الملف: <b>{states[edit.status]||edit.status||'مسودة'}</b></span></div><small>راجع التاريخ والسبب واحفظ أي تعديل قبل الاعتماد النهائي.</small></div>}{module==='terminations'&&edit.id&&terminationAction({...edit,module})}
{module==='appointments'&&edit.id&&requestCanApprove({...edit,module})&&<button type="button" className="primary" disabled={saving} onClick={()=>{if(window.confirm('سيتم اعتماد البيانات المحفوظة للنموذج نهائيًا؛ تأكد من حفظ أي تعديل أولًا. هل تعتمد التعيين والمباشرة؟'))transition({...edit,module})}}>اعتماد التعيين والمباشرة</button>}
{module==='employees'&&<div className="employee-profile-section-nav" style={{display:'flex',flexWrap:'wrap',gap:6,margin:'10px 0'}} aria-label="أقسام سجل الموظف">{employeeEditorFields.filter(f=>f.type==='employee_section').map(f=><button key={f.key} type="button" onClick={()=>document.getElementById('employee-editor-'+f.sectionId)?.scrollIntoView({block:'start',behavior:'smooth'})}>{f.label}</button>)}{wideHrEmployeeForm&&edit.profileOnly&&!employeeReadOnly&&<button className="primary" type="submit" disabled={saving}>حفظ تعديل بيانات الموظف</button>}</div>}
{module==='employees'&&wideHrEmployeeForm&&formError&&<p role="alert" className="review-warning-box">{formError}</p>}
<div className="form-grid">{(isYearClaimComposer()?[]:employeeEditorFields).filter(f=>!(module==='employees'&&edit.can_assign_projects&&employeeReadOnly&&!restrictedEmployeeForm&&f.key==='project_id')&&(module!=='appointments'||!newHire||f.key!=='employee_id')&&(module!=='project_managers'||['name','email','department'].includes(f.key))&&(module!=='leave'||f.key!=='unpaid_days'||['annual','unpaid'].includes(edit.data.leave_type)||edit.data.leave_payment==='mixed')&&(module!=='leave'||f.key!=='leave_payment'||['annual','unpaid'].includes(edit.data.leave_type))).flatMap(f=>module==='leave'&&f.key==='end'?[f,{key:'leave_duration_preview',type:'leave_duration_preview'}]:[f]).map(f=>f.type==='leave_duration_preview'?<LeaveDurationSummary key={f.key} data={edit.data} actualReturn={linkedLeaveReturn(edit,rows).actual} actualAccount={edit.leave_actual_account} approvedPeriods={rows.filter(r=>r.module==='leave'&&r.id!==edit.id&&isReturnEligibleLeave(r)&&!r.data._archived&&r.data.employee_id===edit.data.employee_id).map(r=>r.data)}/>:f.type==='employee_section'?<h3 key={f.key} id={'employee-editor-'+f.sectionId} className="full" style={{gridColumn:'1 / -1',color:'#78632d',background:'#f8f3e9',padding:'8px 10px',borderRadius:6,margin:'10px 0 0',scrollMarginTop:10}}>{f.label}{f.sectionId==='finance'&&hrFinanceRegisterView&&<small style={{marginInlineStart:8,fontWeight:400}}>— عرض فقط</small>}</h3>:f.type==='employee_finance_readonly'?<label key={f.key}>{f.label}<input type="text" readOnly aria-label={f.label+' (عرض فقط)'} value={hrEmployeeFinanceDisplay(edit.hr_employee_finance_summary,f.key)} style={{background:'#f6f5f0',color:'#514922'}}/>{f.key==='salary'&&<small>بيانات مرجعية للعرض فقط؛ لا يمكن تعديلها من هذه النافذة.</small>}</label>:directManagerReturnReview({...edit,module})&&f.key==='employee_id'?<label key={f.key}>{f.label}<input readOnly value={rows.find(e=>e.id===edit.data.employee_id&&e.module==='employees')?.data?.name||edit.data.employee_name||'الموظف المرتبط بالطلب'}/></label>:restrictedEmployeeForm&&!restrictedEmployeeEditable(f.key)?<label key={f.key} className={f.type==='textarea'?'full':''}>{f.label}<input readOnly aria-label={f.label+' (عرض فقط)'} value={restrictedEmployeeValue(f)}/>{f.key==='employment_status'&&edit.employee_status_lock_reason&&<small>{edit.employee_status_lock_reason}</small>}</label>:module==='work_suspensions'&&f.key==='notes'&&permittedWrite(user||{},module)&&(!edit.id||edit.status==='draft')?<Fragment key={f.key}><SuspensionReasonPicker employeeId={edit.data.employee_id} decisionDate={edit.data.date} startDate={edit.data.start_date} salaryInstruction={edit.data.salary_instruction||''} applyFinancial={value=>setEdit(prev=>prev&&prev.id===edit.id&&prev.data.employee_id===edit.data.employee_id&&!prev.data.salary_instruction?{...prev,data:{...prev.data,salary_instruction:value}}:prev)} key={[edit.id||'new',edit.company,edit.data.employee_id].join('|')} currentText={edit.data.notes||''} applyText={(text,expected)=>setEdit(prev=>prev&&prev.id===edit.id&&prev.company===edit.company&&prev.data.employee_id===edit.data.employee_id&&(prev.data.notes||'')===expected?{...prev,data:{...prev.data,notes:text}}:prev)}/><DraftField className="full" label={f.label} required kind="work_suspensions" facts={draftFacts(module,edit.data)} value={edit.data.notes||''} onChange={value=>setEdit(prev=>({...prev,data:{...prev.data,notes:value}}))}/></Fragment>:isDraftField(f.key)?<DraftField key={[module,edit.id||'new',edit.company,edit.data.employee_id,f.key].join('|')} className={f.type==='textarea'?'full':''} label={f.label} required={f.required} value={edit.data[f.key]||''} kind={draftKindFor(module,f.key)} facts={draftFacts(draftKindFor(module,f.key),edit.data)} onChange={value=>setEdit(prev=>({...prev,data:{...prev.data,[f.key]:value}}))}/>:<label className={f.type==='textarea'?'full':''} key={f.key}>{f.label}{fieldTerms[module]?.[f.key]&&<span className="admin-field-term" lang="en" dir="ltr">{fieldTerms[module][f.key]}</span>}{f.required&&!((module==='employees'||module==='projects')&&!edit.id&&f.key==='code')&&<span className="required"> *</span>}{module==='projects'&&f.key==='main_customer'?<ProjectCustomerPicker rows={rows} company={edit.company} value={edit.data.main_customer||''} financeAllowed={!!clientFinanceAuthorized} onChange={value=>setEdit(p=>({...p,data:{...p.data,main_customer:value}}))}/>:module==='projects'&&f.key==='manager_email'?<div style={{display:'grid',gap:6}}><input aria-label="مدير المشروع الحالي" readOnly value={projectManagerName(edit,false)||'غير محدد'}/><small>للعرض فقط. يتم تعيين المدير وتخصيص الموظفين من المستخدمون والصلاحيات بعد حفظ المشروع.</small></div>:module==='project_managers'&&f.key==='name'?(()=>{
 const directory=rows.filter(r=>r.module==='project_managers'&&r.company===edit.company);
 const staff=rows.filter(r=>r.module==='employees'&&r.company===edit.company&&!r.data?._archived);
 const candidates=members.filter(m=>isAllocationManagerAccount(m)&&(!m.companies||m.companies==='*'||(()=>{try{return JSON.parse(m.companies).includes(edit.company)}catch{return false}})())).map(m=>{
  const email=String(m.email||'').trim().toLowerCase();
  const listed=directory.find(r=>String(r.data?.email||'').trim().toLowerCase()===email);
  const employee=staff.find(r=>r.id===m.employee_id)||staff.find(r=>String(r.data?.email||'').trim().toLowerCase()===email);
  const managed=staff.find(r=>String(r.data?.manager_email||'').trim().toLowerCase()===email);
  return {email,name:managerAccountDisplayName(m,rows,isMagdiGeneralManagerAccount(m)?magdiProjectManagerName:listed?.data?.name||employee?.data?.name||managed?.data?.manager||email),department:listed?.data?.department||employee?.data?.department||'إدارة المشاريع',phone:listed?.data?.phone||employee?.data?.phone||'',job:listed?.data?.job||employee?.data?.job||'مدير مشاريع'};
 });
 const choices=candidates.filter(m=>!managerRecordSearch||normalizeSearch([m.name,m.email,m.department].join(' ')).includes(normalizeSearch(managerRecordSearch)));
 const current=candidates.find(m=>m.email===String(edit.data.email||'').toLowerCase());
 return <div style={{display:'grid',gap:7}}>
  <input type="text" aria-label="اسم مدير المشروع المحدد" readOnly value={edit.data.name||''} placeholder="اختر الاسم من القائمة أدناه"/>
  <RegisterSearchInput  type="search" aria-label="فلترة أسماء مدراء المشاريع" placeholder="ابحث بالاسم أو البريد أو القسم لتصفية القائمة" value={managerRecordSearch} onCommit={setManagerRecordSearch}/>
  <select required aria-label="اختيار اسم مدير المشروع من القائمة" value={edit.data.email||''} onChange={e=>{
   const m=candidates.find(x=>x.email===e.target.value);
   setFormError('');
   if(!m){setEdit({...edit,data:{...edit.data,name:'',email:'',department:''}});setManagerRecordSearch('');return}
   const existingRecord=directory.find(r=>String(r.data?.email||'').trim().toLowerCase()===m.email);
   if(existingRecord&&existingRecord.id!==edit.id){
    setEdit({...existingRecord,data:{...existingRecord.data,name:m.name}});
    notify('هذا المدير مسجل لدى الشركة؛ تم فتح سجله الحالي للتعديل');
   }else if(edit.id&&String(edit.data.email||'').trim().toLowerCase()!==m.email){
    setEdit({company:edit.company,data:{name:m.name,email:m.email,department:m.department,phone:m.phone,job:m.job}});
    notify('تم إعداد سجل جديد للمدير المختار دون تعديل حساب المدير السابق');
   }else setEdit({...edit,data:{...edit.data,name:m.name,email:m.email,department:edit.data.department||m.department,phone:edit.data.phone||m.phone,job:edit.data.job||m.job}});
   setManagerRecordSearch('');
  }}><option value="">اختر مدير المشروع…</option>{preferredProjectManagers.map(p=>{const matching=choices.filter(m=>preferredManagerForName(m.name)?.id===p.id),active=matching.length===1?matching[0]:null;return <option key={p.id} value={active?.email||'pending:'+p.id} disabled={!active}>{active?.name||p.name}{active?' — '+active.email:matching.length>1?' — حسابات متكررة تحتاج مراجعة':' — يحتاج ربط حساب نشط'}</option>})}{current&&!preferredManagerForName(current.name)&&<option value={current.email}>{current.name} — {current.email}</option>}{edit.data.email&&!current&&<option value={edit.data.email}>{edit.data.name||edit.data.email} — حساب غير متاح أو غير نشط</option>}</select>
  <small>الاسم المحدد: <b>{edit.data.name||'لم يُحدّد بعد'}</b> · حسابات مدراء متاحة: {choices.length}. تظهر أسماء المدراء كاملة، ولا يمكن اختيار اسم دون حساب نشط ومخوّل للشركة.</small>
  {formError&&<div role="alert" style={{color:'#a12724',background:'#fff1ee',border:'1px solid #dfaaa2',borderRadius:8,padding:'9px 12px',fontSize:13}}>{formError}</div>}
 </div>;
})():module==='project_managers'&&f.key==='email'?<input type="email" dir="ltr" readOnly aria-label="بريد حساب المدير المحدد" value={edit.data.email||''} placeholder="يُملأ عند اختيار الاسم"/>:module==='project_managers'&&f.key==='department'?(()=>{
 const directory=rows.filter(r=>r.module==='project_managers'&&r.company===edit.company);
 const employees=rows.filter(r=>r.module==='employees'&&r.company===edit.company&&!r.data?._archived);
 const account=String(edit.data.email||'').trim().toLowerCase();
 const associated=employees.filter(r=>String(r.data?.email||'').trim().toLowerCase()===account||String(r.data?.manager_email||'').trim().toLowerCase()===account);
 const departments=departmentChoices([...associated,...directory,...employees].filter(r=>!r.data?._archived&&!r.data?._deleted).map(r=>r.data?.department),edit.data.department);
 return <select required aria-label="اختيار الإدارة والقسم من القائمة" value={edit.data.department||''} onChange={e=>setEdit({...edit,data:{...edit.data,department:e.target.value}})}><option value="">اختر الإدارة / القسم…</option>{departments.map(value=><option key={value} value={value}>{value}</option>)}</select>;
})():module==='projects'&&f.key==='name'?<div style={{display:'grid',gap:8}}>
 <input type="text" id="project-name-entry" aria-label="اسم المشروع الجديد" placeholder="اكتب اسم المشروع الجديد مباشرة" required value={edit.data.name||''} onChange={e=>setEdit({...edit,data:{...edit.data,name:e.target.value}})}/>
 {!edit.id&&<button type="button" onClick={()=>{setEdit({...edit,data:{...edit.data,name:''}});document.getElementById('project-name-entry')?.focus()}}>＋ إضافة مشروع جديد</button>}
 {!edit.id&&<select aria-label="اختيار اسم مشروع موجود" value="" onChange={e=>{if(e.target.value)setEdit({...edit,data:{...edit.data,name:e.target.value}})}}><option value="">أو اختر اسمًا من المشاريع الموجودة</option>{[...new Set(rows.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived).map(r=>String(r.data?.name||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar')).map(v=><option key={v} value={v}>{v}</option>)}</select>}
 <small>اكتب اسم المشروع الجديد مباشرة ثم اضغط حفظ السجل؛ الشركة المختارة تحدد تبعية المشروع.</small>
 </div>:module==='appointments'&&['direct_manager','work_location','work_hours','form_status','contract_type','probation'].includes(f.key)?<div style={{display:'grid',gap:6}}>
 <input type="search" list={'appointment-options-'+f.key} aria-label={'فلتر '+f.label} placeholder={'ابحث أو اختر '+f.label} value={edit.data[f.key]||''} onChange={e=>setEdit({...edit,data:{...edit.data,[f.key]:e.target.value}})} autoComplete="off"/>
 <datalist id={'appointment-options-'+f.key}>{[...new Set([
 ...(f.key==='direct_manager'?rows.filter(r=>r.module==='projects'&&r.company===edit.company).map(r=>projectManagerName(r,false)).concat(rows.filter(r=>r.module==='project_managers'&&r.company===edit.company&&!r.data?._archived&&!r.data?._deleted).map(r=>r.data?.email?managerDisplayLabel(r.data.email,rows,r.data.name,r.company,members):r.data?.name)):[]),
 ...(f.key==='work_location'?rows.filter(r=>r.module==='projects'&&r.company===edit.company).map(r=>r.data.name):[]),
 ...(f.key==='work_hours'?['8','6','7','9','10','12']:[]),
 ...(f.key==='contract_type'?['عقد دوام ثابت','عقد محدد المدة','عقد غير محدد المدة','عقد دوام جزئي','عقد مؤقت']:[]),
 ...(f.key==='probation'?['بدون فترة تجربة','30 يومًا','60 يومًا','90 يومًا','180 يومًا','3 شهور','6 شهور']:[]),
 ...(f.key==='form_status'?['قيد التجهيز','جاهز للاعتماد','مكتمل','ملغي']:[]),
 ...rows.filter(r=>r.module==='appointments'&&r.company===edit.company).map(r=>r.data[f.key])
 ].map(v=>String(v||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar')).map(value=><option key={value} value={value}/>)}</datalist>
 </div>:module==='projects'&&f.key==='code'?<div style={{display:'grid',gap:6}}>
 <input type="text" aria-label="رمز المشروع التسلسلي" value={edit.id?(edit.data.code||''):'يُولّد تلقائيًا عند الحفظ'} readOnly disabled={!edit.id} style={{direction:'ltr',textAlign:'center'}}/>
 <small>رمز مختصر من 4 أرقام، فريد على مستوى المنصة، ولا يُغيّر يدويًا.</small>
 </div>:module==='employees'&&!edit.id&&f.key==='code'?<input type="text" value="يُولّد تلقائيًا عند الحفظ" disabled aria-label="الرقم الوظيفي يُولّد تلقائيًا عند الحفظ"/>:
module==='leave'&&edit.data.leave_type==='annual'&&f.key==='leave_payment'?<div><select required value={['paid','unpaid','mixed'].includes(edit.data.leave_payment)?edit.data.leave_payment:''} onChange={e=>applyLeaveField('leave_payment',e.target.value)}><option value="" disabled>اختر التصنيف</option><option value="paid">مدفوعة الأجر من الرصيد السنوي</option><option value="unpaid">مخصومة من الراتب (غير مدفوعة)</option><option value="mixed">مدفوعة جزئيًا</option></select><small>تغطى الأيام من الرصيد المكتسب حتى تاريخ بدء الإجازة؛ الجزء غير المغطى يسجل غير مدفوع.</small></div>:
 module==='leave'&&edit.data.leave_type==='annual'&&f.key==='unpaid_days'?<div><input type="number" min={1} max={Math.max(1,Number(edit.data.days||1)-1)} readOnly={edit.data.leave_payment!=='mixed'} value={automaticLeaveSplit(edit.data,edit.data.employee_id,edit.company)?.unpaid_days??''} onChange={e=>applyLeaveField('unpaid_days',e.target.value)}/><small>أيام غير مدفوعة لا تخصم من رصيد الإجازة السنوية ولا تدخل في مستحقاتها.</small></div>:
 module==='employees'&&f.key==='department'?<DepartmentPicker id="employee-department-choices" key={edit.id+'|'+edit.company} values={rows.filter(r=>r.module==='employees'&&r.company===edit.company&&!r.data?._deleted&&!r.data?._archived).map(r=>r.data?.department)} value={edit.data.department||''} onChange={value=>setEdit(prev=>({...prev,data:{...prev.data,department:value}}))}/>:
module==='employees'&&f.key==='hire_date'?<div style={{display:'grid',gap:4}}><input type="date" aria-label="تاريخ التعيين" max={today} value={edit.data.hire_date||''} onChange={e=>setEdit(prev=>({...prev,data:{...prev.data,hire_date:e.target.value}}))}/>{!edit.data.hire_date?<small style={{color:'#925d27'}}>غير مسجل — أدخل تاريخ التعيين الصحيح ثم احفظ السجل.</small>:<small>تاريخ التعيين المعتمد لحساب مدة الخدمة ورصيد الإجازة.</small>}</div>:
 module==='employees'&&f.key==='probation'?<div><input aria-label="مدة فترة التجربة المحسوبة" readOnly value={employeeProbationDays(edit.data.probation_start,edit.data.probation_end)!==null?employeeProbationDays(edit.data.probation_start,edit.data.probation_end)+' يومًا':edit.data.probation_start&&edit.data.probation_end?'راجع ترتيب التاريخين':edit.data.probation||''}/><small>تحسب تلقائيًا من تاريخ البداية والنهاية شاملًا اليومين.</small></div>:
 module==='employees'&&f.key==='leave_balance_mode'?<div style={{display:'grid',gap:5}}>
 <select aria-label="طريقة احتساب الإجازة" value={edit.data.contract_expiry_mode==='manual'?'auto':edit.data.leave_balance_mode||'auto'} disabled={edit.data.contract_expiry_mode==='manual'} onChange={e=>{const mode=e.target.value;setEdit({...edit,data:{...edit.data,leave_balance_mode:edit.data.contract_expiry_mode==='manual'?'auto':mode,manual_leave_entitlement:mode==='manual'&&edit.data.leave_balance_mode!=='manual'?String(Math.round(((annualLeave(edit.data.hire_date,leaveAccrualAsOf(edit.data,today))?.accrued||0)+(edit.data.opening_leave_confirmed==='yes'?Number(edit.data.opening_leave||0):0))*100)/100):edit.data.manual_leave_entitlement}})}}><option value="auto">تلقائي يوميًا حسب تاريخ التعيين</option><option value="manual">تحديد إجمالي الاستحقاق يدويًا</option></select>
 <small>{edit.data.contract_expiry_mode==='manual'?'يُحسب الاستحقاق الفعلي يوميًا من تاريخ المباشرة، ولا يؤثر تاريخ انتهاء العقد اليدوي في الرصيد المكتسب.':edit.data.leave_balance_mode==='manual'?'الرصيد اليدوي هو إجمالي الأيام المستحقة قبل خصم الإجازات المعتمدة، ولا يضاف الرصيد المرحّل مرة ثانية.':'يحسب الاستحقاق من تاريخ المباشرة حتى اليوم، مع إضافة الرصيد المرحّل المؤكد فقط.'}</small>
 </div>:
 module==='employees'&&f.key==='manual_leave_entitlement'?<div style={{display:'grid',gap:5}}>
 {edit.data.contract_expiry_mode!=='manual'&&edit.data.leave_balance_mode==='manual'?<><input type="number" min="0" step="0.01" required aria-label="إجمالي الاستحقاق اليدوي" value={edit.data.manual_leave_entitlement??''} onChange={e=>setEdit({...edit,data:{...edit.data,manual_leave_entitlement:e.target.value}})}/><small>يُطرح منه عدد أيام الإجازات السنوية المدفوعة المعتمدة. لا يُحدَّث يوميًا في الوضع اليدوي.</small></>:<div style={{padding:'9px 10px',border:'1px solid #e2d4b8',borderRadius:6,background:'#faf7ef'}}>المستحق حتى {leaveAccrualAsOf(edit.data,today)}: <strong>{money(leaveEntitlement(edit.data,leaveAccrualAsOf(edit.data,today))||0)} يوم</strong></div>}
 </div>:
 module==='employees'&&f.key==='contract_expiry_mode'?<div style={{display:'grid',gap:5}}>
 <select aria-label="طريقة تحديد انتهاء العقد" value={edit.data.contract_expiry_mode||'auto'} onChange={e=>setEdit({...edit,data:{...edit.data,contract_expiry_mode:e.target.value,leave_balance_mode:e.target.value==='manual'?'auto':edit.data.leave_balance_mode,contract_expiry:e.target.value==='auto'?nextContractExpiry(edit.data.contract_start||edit.data.hire_date,today):edit.data.contract_expiry_mode==='manual'?edit.data.contract_expiry:edit.data.contract_expiry||nextContractExpiry(edit.data.contract_start||edit.data.hire_date,today)}})}><option value="auto">تلقائي سنويًا من بداية العقد (أو التعيين عند عدم تحديدها)</option><option value="manual">تحديد تاريخ انتهاء العقد يدويًا</option></select>
 <small>الوضع اليدوي يحتفظ بالتاريخ المحدد حتى تغيّره بنفسك، ولا يتم تجديده تلقائيًا.</small></div>:
 module==='employees'&&f.key==='leave_restart_date'?<div><input type="date" max={today} min={edit.data.hire_date||undefined} disabled={user?.role!=='admin'&&!(wideHrEmployeeForm&&restrictedEmployeeEditable('leave_restart_date'))} value={edit.data.leave_restart_date||''} onChange={e=>setEdit({...edit,data:{...edit.data,leave_restart_date:e.target.value}})}/><small>تاريخ اختياري بعد تسوية جميع الأرصدة السابقة. لا يغير تاريخ التعيين. المستحق الجديد: {money(leaveEntitlement(edit.data)||0)} يوم.</small></div>:
 module==='employees'&&f.key==='opening_leave_confirmed'?<div style={{display:'grid',gap:5}}><select value={edit.data.opening_leave_confirmed||'no'} onChange={e=>setEdit({...edit,data:{...edit.data,opening_leave_confirmed:e.target.value}})}><option value="no">غير معتمد — لا يضاف للاستحقاق</option><option value="yes">معتمد — يضاف للاستحقاق</option></select><small>الرصيد الافتتاحي صفر افتراضياً حتى يُدخل ويُعتمد يدوياً. تُحفظ جميع الأرصدة السابقة المعتمدة والمدخلة يدوياً، ولا تُصفّر أثناء تحديث المنصة.</small></div>:
 module==='employees'&&f.key==='contract_expiry'?<div style={{display:'grid',gap:5}}><input type="date" required={edit.data.contract_expiry_mode==='manual'} value={edit.data.contract_expiry_mode==='manual'?edit.data.contract_expiry||'':nextContractExpiry(edit.data.contract_start||edit.data.hire_date,today)} onChange={e=>setEdit({...edit,data:{...edit.data,contract_expiry_mode:'manual',leave_balance_mode:'auto',contract_expiry:e.target.value}})}/><small>{edit.data.contract_expiry_mode==='manual'?'موعد انتهاء العقد يدويًا؛ يجب أن يكون بعد التعيين.':'موعد انتهاء العقد محسوب تلقائيًا. عند تعديل التاريخ تتحول طريقة تحديده إلى يدوي تلقائيًا، ثم احفظ السجل.'}</small></div>:
 module==='employees'&&f.key==='payment_method'?<div style={{display:'grid',gap:5}}><select value={edit.data.payment_method||'bank'} onChange={e=>{const method=e.target.value;setEdit({...edit,data:{...edit.data,payment_method:method,...(method==='bank'?{bank_amount:edit.data.salary}:method==='cash'?{bank_amount:'0'}:{})}})}}><option value="bank">كامل الراتب تحويل بنكي</option><option value="mixed">{canonicalCompany(edit.company)===canonicalCompany(edit.data.working_company||edit.company)?'تحويل بنكي والمتبقي من نفس الشركة':'تحويل بنكي من شركة السجل والمتبقي من شركة العمل'}</option><option value="cash">نقدي — يتطلب استثناء نظامياً</option></select><small>توزيع التكلفة لا يثبت صرف الأجر؛ الصرف النقدي يتطلب استثناء نظامياً. شركة السجل تعد شركة الكفالة فقط إذا كانت حالة الكفالة نعم.</small></div>:
 module==='employees'&&f.key==='sponsorship'?<div style={{display:'grid',gap:5}}><select aria-label="حالة الكفالة" value={edit.data.sponsorship||'unknown'} onChange={e=>{const status=e.target.value;setEdit(prev=>({...prev,data:{...prev.data,sponsorship:status,sponsor_company:status==='yes'?prev.company:status==='unknown'||canonicalCompany(prev.data.sponsor_company||'')===canonicalCompany(prev.company)?'':prev.data.sponsor_company||''}}))}}>{enumOptions.sponsorship.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><small>عند تغيير الحالة يتم تحديث الشركة الكفيلة بما يطابق الاختيار، دون تغيير شركة العمل.</small></div>:
 module==='employees'&&f.key==='sponsor_company'?<div style={{display:'grid',gap:5}}><input list="employee-sponsor-companies" value={edit.data.sponsor_company??(edit.data.sponsorship==='yes'?edit.company:'')} placeholder="اختر أو أدخل اسم الشركة الكفيلة" onChange={e=>{const value=e.target.value;setEdit(prev=>({...prev,data:{...prev.data,sponsor_company:value,sponsorship:value.trim()?(canonicalCompany(value)===canonicalCompany(prev.company)?'yes':'no'):prev.data.sponsorship==='yes'?'unknown':prev.data.sponsorship}}))}}/><datalist id="employee-sponsor-companies">{[...new Set([...companies,...rows.filter(r=>r.module==='employees'&&!r.data?._deleted).map(r=>String(r.data?.sponsor_company||'').trim()).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'ar')).map(c=><option key={c} value={c}>{companyDisplayName(c)}</option>)}</datalist><button type="button" onClick={()=>{const entered=window.prompt('أدخل اسم الشركة الكفيلة الجديدة');if(!entered?.trim())return;const value=entered.trim().replace(/\s+/g,' ');if(value.length>200){notify('اسم الشركة طويل جداً');return}setEdit(prev=>({...prev,data:{...prev.data,sponsor_company:value,sponsorship:canonicalCompany(value)===canonicalCompany(prev.company)?'yes':'no'}}))}}>＋ إضافة شركة كفيلة</button><small>يمكن إضافة شركة خارج المجموعة. اضغط حفظ السجل لتثبيت الاسم وإتاحته في قائمة الشركات الكفيلة للموظفين الآخرين ضمن نطاق صلاحياتك. لا تتغير شركة العمل أو الرواتب.</small></div>:
 module==='employees'&&f.key==='working_company'?<div style={{display:'grid',gap:5}}><select aria-label="اختيار الشركة التي يعمل بها الموظف" value={edit.data.working_company||edit.company} onChange={e=>setEdit({...edit,data:{...edit.data,working_company:e.target.value}})}>{companies.map(c=><option key={c} value={c}>{companyDisplayName(c)}</option>)}</select><small>تُحدد جهة العمل الفعلية دون تغيير الشركة المالكة للسجل أو صلاحيات الرواتب والاعتماد.</small></div>:
module==='employees'&&f.key==='manager'?<div className="employee-manager-picker">
 <RegisterSearchInput  type="search" aria-label="بحث المدير المباشر" placeholder="ابحث باسم المدير المسجل" value={employeeManagerSearch} onCommit={setEmployeeManagerSearch} autoComplete="off"/>
 {(()=>{const available=employeeManagerOptions[canonicalCompany(edit.data?.working_company||edit.company)]||[];
 const choices=available.filter(m=>!employeeManagerSearch||normalizeSearch([m.name,m.email,...(m.aliases||[])].join(' ')).includes(normalizeSearch(employeeManagerSearch))||managerOptionMatchesName(m,edit.data.manager));
 const chosenProject=rows.find(r=>r.module==='projects'&&r.id===edit.data.project_id);
 const projectManagerEmail=String(chosenProject?.data?.manager_email||'').trim().toLowerCase();
 const assignment=employeeManagerAssignment(edit,rows);
 const selectedManager=available.find(m=>assignment.email&&m.email===assignment.email)||available.find(m=>managerOptionMatchesName(m,edit.data.manager));
 const choice=edit.data._manager_assignment_excluded&&!assignment.email?'__unassigned__':edit.data._direct_manager_manual||assignment.source==='delegated'?selectedManager?.key||'__unavailable__':'__project__';
 return <><select aria-label="اختيار المدير المباشر من قائمة المدراء المعتمدين" value={choice} onChange={e=>{
  const selected=available.find(x=>x.key===e.target.value);
  const automatic=e.target.value==='__project__',unassigned=e.target.value==='__unassigned__';
  const email=automatic?projectManagerEmail:selected?.email||'';
  setEdit({...edit,data:{...edit.data,_manager_assignment_excluded:unassigned,delegated_manager_email:'',_direct_manager_manual:!automatic,direct_manager_id:automatic?'':selected?.directory_id||'',manager:automatic?(chosenProject?projectManagerName(chosenProject,false):''):selected?.name||'',manager_email:email,manager_phone:automatic?chosenProject?.data.manager_phone||'':selected?.phone||'',supervisor_account:email}});
 }}><option value="__project__">تلقائيًا حسب مدير المشروع</option><option value="__unassigned__">بدون تخصيص مدير</option>{choice==='__unavailable__'&&<option value="__unavailable__" disabled>المدير السابق غير متاح</option>}{choices.map(m=><option value={m.key} key={m.key}>{m.name}{m.hasLogin?' ✓ حساب نشط':''}</option>)}</select>
 <small>المدراء المتاحون: {available.length}؛ تظهر الأسماء المعتمدة سابقًا حتى دون حساب دخول. تعيين الاسم لا يمنح صلاحية اعتماد الطلبات.</small>
 </>})()}
 </div>:
 module==='employees'&&f.key==='project_id'?edit.can_assign_projects&&!employeeReadOnly?<div>
 <p>{employeeRegisterValue(edit,'project_id',rows)||'لم يُحدد مشروع'}</p>
 <button type="button" className="primary" onClick={()=>openProjectAssignment(rows.find(r=>r.module==='employees'&&r.id===edit.id)||edit,edit)}>تخصيص المشاريع ونسب التكلفة</button>
 </div>:renderProjectAssignment():
module==='advances'&&f.key==='monthly_deduction'?<div style={{display:'grid',gap:5}}><select aria-label="طريقة احتساب الاستقطاع الشهري" value={edit.data._deduction_input_mode||(edit.id&&Number(edit.data.monthly_deduction)>0&&Math.floor(Math.round(Number(edit.data.amount)*100)/Math.max(1,Number(edit.data.installments)))/100!==Number(edit.data.monthly_deduction)?'manual':'auto')} onChange={e=>{const mode=e.target.value,data={...edit.data,_deduction_input_mode:mode};if(mode==='auto'){const c=Number(data.installments);data.monthly_deduction=c>0?String(Math.floor(Math.round(Number(data.amount||0)*100)/c)/100):'';}setEdit({...edit,data});}}><option value="auto">احتساب تلقائي حسب عدد الأقساط</option><option value="manual">إدخال مبلغ الخصم يدوياً</option></select><input type="number" min="0.01" max={Number(edit.data.amount)||undefined} step="0.01" value={edit.data.monthly_deduction||''} onChange={e=>{const data={...edit.data,_deduction_input_mode:'manual',monthly_deduction:e.target.value};const amount=Math.round(Number(data.amount)*100),deduction=Math.round(Number(e.target.value)*100);if(amount>0&&deduction>0&&deduction<=amount)data.installments=String(Math.ceil(amount/deduction));setEdit({...edit,data});}}/><small>يمكن إدخال مبلغ الخصم يدوياً، ويُحتسب عدد الأقساط والقسط الأخير وفق المبلغ المحدد.</small></div>:
module==='employees'&&f.key==='document_no'?<input type="text" readOnly value={edit.data?.document_no||'سيُولّد تلقائيًا عند الحفظ'} aria-label="رقم نموذج بيانات الموظف"/>:
 module==='appointments'&&f.key==='document_no'?<input type="text" readOnly value={edit.id?edit.data.document_no||'سيُولّد الرقم عند حفظ النموذج':'يُولّد تلقائيًا عند الحفظ'} aria-label="رقم نموذج التعيين التلقائي"/>:
 module==='leave'&&f.key==='ticket_due_date'&&edit.data.ticket!=='yes'?<input type="text" disabled value="غير مستحق — لا يوجد تاريخ" aria-label="تاريخ التذكرة غير مطلوب"/>:
 module==='leave'&&f.key==='holiday_dates'?<div className="leave-holidays-control">
  <div className="leave-holiday-add"><input aria-label="تاريخ يوم العطلة" type="date" min={edit.data.start||undefined} max={edit.data.end||undefined} value={leaveHolidayCandidate} onChange={e=>setLeaveHolidayCandidate(e.target.value)} disabled={fixedLeaveDays(edit.data.leave_type)!==null}/><button type="button" disabled={!leaveHolidayCandidate||fixedLeaveDays(edit.data.leave_type)!==null} onClick={addLeaveHolidayDate}>إضافة يوم عطلة</button></div>
  <div className="leave-holiday-tags">{String(edit.data.holiday_dates||'').split(',').filter(Boolean).map(date=><span key={date}>{date}<button type="button" aria-label={'إزالة عطلة '+date} onClick={()=>applyLeaveField('holiday_dates',String(edit.data.holiday_dates||'').split(',').filter(x=>x&&x!==date).join(','))}>×</button></span>)}</div>
  <small>حدد أيام العطلة داخل الفترة. تُحسب أو تُستبعد وفق الخيار المحدد. لا يمكن استبعاد أيام من الإجازة النظامية ذات المدة الثابتة.</small>
 </div>:
 module==='terminations'&&f.key==='resignation_id'?(()=>{
  const approved=approvedResignationsFor(rows,edit.company,edit.data.employee_id);
  const reference=edit.data.resignation_id||'';
  const selected=approved.find(r=>r.id===reference)||approved.find(r=>r.code===reference);
  return <select value={selected?.id||reference} onChange={e=>setEdit({...edit,data:{...edit.data,resignation_id:e.target.value}})}>
   <option value="">إنهاء خدمة دون ربط باستقالة</option>
   {reference&&!selected&&<option value={reference} disabled>{reference} — مرجع سابق، راجع الربط</option>}
   {approved.map(r=><option key={r.id} value={r.id}>{[r.code||r.data.document_no||r.id,r.data.date].filter(Boolean).join(' · ')}</option>)}
  </select>;
 })():
 module==='employees'&&f.key==='job'?<select required={f.required} value={normalizedJobTitle(edit.data.job||'')} onChange={e=>setEdit({...edit,data:{...edit.data,job:e.target.value}})}><option value="">اختر المسمى الوظيفي</option>{[...new Set([...jobTitleChoices(rows),normalizedJobTitle(edit.data.job)].filter(Boolean))].map(v=><option key={v} value={v}>{v}</option>)}</select>:
 module==='returns'&&f.key==='actual_return'?<><input type="date" required={f.required} min={edit.data.leave_start||undefined} max={iqamaDay} value={edit.data.actual_return||''} onChange={e=>setEdit({...edit,data:{...edit.data,actual_return:e.target.value}})}/><small style={{display:'block',marginTop:5}}>اختر تاريخ الحضور الفعلي من التقويم، ولو بعد الموعد المتوقع. التاريخ المختار: {edit.data.actual_return||'—'} (سنة-شهر-يوم). لا يجوز تسجيل حضور مستقبلي أو قبل بداية الإجازة.</small>{edit.data.actual_return&&edit.data.expected_return&&edit.data.actual_return>edit.data.expected_return&&<small style={{display:'block'}}>مباشرة متأخرة — الفرق: {leaveReturnDelay({start:edit.data.leave_start,end:edit.data.leave_end},edit.data.actual_return).delayDays??'—'} يوم. تُحتسب أيام التأخر غير المدفوعة تلقائيًا.</small>}</>:
 f.type==='employee'?<SearchableEmployeePicker key={module+':'+(isEmployeeRequestModule(module)&&!edit.id?edit.requestCompanyFilter||edit.company:edit.company)+':'+f.key} items={rows.filter(r=>isEmployeeRequestModule(module)&&!edit.id?requestEmployeeMatchesCompany(r,edit.requestCompanyFilter||edit.company,companies,edit.data[f.key]):r.module==='employees'&&(r.company===edit.company||(['leave','advances','resignations','warnings'].includes(module)&&departmentRequestEmployee(r)))&&r.in_manager_register!==false&&(!r.data?._archived||r.id===edit.data[f.key]))} value={edit.data[f.key]||''} onChange={applyEmployeeToForm} required={f.required}/>:relationModules[f.type]?<select required={f.required} value={edit.data[f.key]||''} onChange={e=>f.type==='employee'?applyEmployeeToForm(e.target.value):f.type==='leave'?applyLeaveToForm(e.target.value):f.type==='advance'&&module==='repayments'?applyAdvanceToForm(e.target.value):setEdit({...edit,data:{...edit.data,[f.key]:e.target.value}})}><option value="">اختر…</option>{rows.filter(r=>(isEmployeeRequestModule(module)&&!edit.id&&['leave','advance'].includes(f.type)?requestMatchesCompany(r,edit.requestCompanyFilter||edit.company,requestRecordIndex,companies)||r.id===edit.data[f.key]:r.company===edit.company||f.type==='project'&&(r.data._shared_companies||[]).includes(edit.company)||f.type==='advance'&&r.id===edit.data[f.key])&&r.module===relationModules[f.type]&&(!['leave','advance'].includes(f.type)||(f.type==='leave'&&module==='returns'?isReturnEligibleLeave(r):['approved','paid'].includes(r.status)))&&(f.type!=='leave'||(!['leave_dues','returns'].includes(module)||!edit.data.employee_id||r.data.employee_id===edit.data.employee_id)&&(module!=='returns'||(!r.data?.return_record_id&&!rows.some(x=>x.module==='returns'&&x.company===r.company&&x.data?.leave_id===r.id&&x.id!==edit.id)||r.id===edit.data.leave_id)))).map(r=><option value={r.id} key={r.id}>{r.data.name||r.data.reference||name(r.data.employee_id)||r.id.slice(0,8)} {r.data.code?'· '+r.data.code:''}</option>)}</select>:module==='employees'&&f.key==='employment_status'&&canSetSalaryHold?<><select aria-label="حالة الموظف" disabled={saving} value={hasSalaryHold(edit)?'salary_hold':edit.data.employment_status||'active'} onChange={event=>{const value=event.target.value;if(value==='salary_hold'||value==='salary_hold_release'){void changeEmployeeSalaryHold(value==='salary_hold');return;}setEdit({...edit,data:{...edit.data,employment_status:value}});}}>{enumOptions.employment.map(([k,v])=><option key={k} value={k} disabled={hasSalaryHold(edit)}>{v}</option>)}<option value="salary_hold">إيقاف الراتب</option>{hasSalaryHold(edit)&&<option value="salary_hold_release">رفع إيقاف الراتب</option>}</select><small style={{display:'block',marginTop:6}}>{hasSalaryHold(edit)?'الراتب محجوب حتى رفع الإيقاف؛ حالة العمل الفعلية محفوظة.':'إيقاف الراتب يحجب الصرف دون تغيير حالة العمل أو المستحقات.'}</small></>:enumOptions[f.type]?<><select required={f.type==='deduction_type'&&f.required} value={edit.data[f.key]??''} onChange={e=>module==='leave'&&['leave_type','leave_payment','holiday_policy','ticket'].includes(f.key)?applyLeaveField(f.key,e.target.value):setEdit({...edit,data:{...edit.data,[f.key]:e.target.value}})}>{enumOptions[f.type] .filter(([k])=>(f.type!=='deduction_type'||k!=='unclassified'||Boolean(edit.id))&&(f.type!=='suspension_salary'||k===''||k==='through_last_work_day')&&(!(f.key==='employment_status'&&edit.profileOnly)||['active','inactive','needs_review'].includes(k)||k===edit.data.employment_status)).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>{f.key==='deduction_type'&&edit.data.deduction_type==='scheduled_absence'&&<small style={{display:'block',marginTop:6}}>دوّن فترة الغياب ومرجعه في سبب الخصم، وتحقق من عدم إدخال نفس الغياب مرة أخرى في خصم حضور المسير.</small>}{f.key==='employment_status'&&edit.profileOnly&&<small style={{display:'block',marginTop:6}}>حالة الإجازة والإيقاف والإنهاء المعتمدة تُعدّل من سجلاتها؛ لا يتم تغيير مبالغ الرواتب بهذا الإجراء.</small>}{f.type==='suspension_salary'&&<>{edit.data.salary_treatment==='through_last_work_day'&&<small style={{display:'block',marginTop:6,color:'#4c5c4a'}}>يُحتسب الأجر حتى آخر يوم عمل شاملًا، ويتوقف من اليوم التالي حتى المباشرة. لا تُدخل مدة الإيقاف مرة أخرى كغياب.</small>}</>}</>:f.type==='textarea'?<textarea required={f.required} value={edit.data[f.key]} onChange={e=>setEdit({...edit,data:{...edit.data,[f.key]:e.target.value}})}/>:<input required={f.required} type={f.type} step={f.type==='number'?'0.01':undefined} min={module==='returns'&&f.key==='actual_return'?edit.data.leave_start:f.type==='number'&&f.key!=='opening_leave'?0:undefined} max={module==='returns'&&f.key==='actual_return'?iqamaDay:undefined} readOnly={(module==='employees'&&f.key==='cash_amount')||(module==='leave'&&(f.key==='days'||f.key==='expected_return'||f.key==='end'&&fixedLeaveDays(edit.data.leave_type)!==null))} value={module==='advances'&&f.key==='monthly_deduction'&&!(Number(edit.data.monthly_deduction)>0)&&Number(edit.data.amount)>0&&Number.isInteger(Number(edit.data.installments))&&Number(edit.data.installments)>=1&&Number(edit.data.installments)<=120?Math.floor(Math.round(Number(edit.data.amount)*100)/Number(edit.data.installments))/100:module==='employees'&&f.key==='cash_amount'?Math.max(0,(Math.round(Number(edit.data.salary||0)*100)-Math.round(Number(edit.data.bank_amount||0)*100))/100):edit.data[f.key]??''} onChange={e=>{
 if(module==='employees'&&['salary','basic'].includes(f.key)){
  const incoming=e.target.value,amount=Number(incoming||0);
  const rounded=value=>Math.round(value*100)/100;
  if(f.key==='basic'){
   const adjustedSalary=rounded(amount/.65);
   setEdit({...edit,salary_edit_source:'basic',data:{...edit.data,basic:incoming,salary:String(adjustedSalary)}});
  }else{
   const nextBasic=rounded(amount*.65);
   setEdit({...edit,salary_edit_source:'salary',data:{...edit.data,salary:incoming,basic:String(nextBasic)}});
  }
 }else if(module==='employees'&&f.key==='opening_leave')setEdit({...edit,data:{...edit.data,opening_leave:e.target.value,opening_leave_confirmed:'yes'}});
  else if(module==='leave'&&['start','end','unpaid_days'].includes(f.key))applyLeaveField(f.key,e.target.value);
 else if(module==='leave_dues'&&f.key==='ticket_count')setEdit({...edit,data:{...edit.data,...travelTicketSelectionFields(e.target.value)}});
 else if(module==='advances'&&['amount','installments'].includes(f.key)){const data={...edit.data,[f.key]:e.target.value};const cents=Math.round(Number(data.amount||0)*100),count=Number(data.installments||0);if(data._deduction_input_mode==='manual'&&f.key==='amount'&&Number(data.monthly_deduction)>0){data.installments=String(Math.ceil(cents/Math.round(Number(data.monthly_deduction)*100)));}else{data._deduction_input_mode='auto';data.monthly_deduction=cents>0&&Number.isInteger(count)&&count>=1&&count<=120?String(Math.floor(cents/count)/100):'';}setEdit({...edit,data});}
 else setEdit({...edit,data:{...edit.data,[f.key]:e.target.value}});
 }}/>}</label>)}</div>{module==='advances'&&<div className="leave-days-preview" role="status">{(()=>{const amount=Math.round(Number(edit.data.amount||0)*100),count=Number(edit.data.installments||0);if(!(amount>0&&Number.isInteger(count)&&count>=1&&count<=120))return 'أدخل قيمة السلفة وعدد الأقساط من 1 إلى 120 لعرض خطة السداد.';const automatic=Math.floor(amount/count),custom=Math.round(Number(edit.data.monthly_deduction||0)*100),regular=custom>0?custom:automatic,last=Math.max(0,amount-regular*(count-1));return <>عدد الأقساط: <b>{count}</b> · القسط الدوري / مبلغ الاستقطاع الشهري: <b>{(regular/100).toFixed(2)}</b> ر.س · القسط الأخير: <b>{(last/100).toFixed(2)}</b> ر.س · الإجمالي: <b>{(amount/100).toFixed(2)}</b> ر.س</>})()}</div>}{module==='leave'&&<div className="leave-days-preview" role="status">المباشرة المتوقعة: <b>{leaveNextDate(edit.data.end)||'—'}</b> · التذكرة: <b>{edit.data.ticket==='yes'?'مستحق'+(permission(user||{},'salary_data','view')?' — '+money(DEFAULT_TRAVEL_TICKET_FARE)+' ر.س افتراضيًا':''):edit.data.ticket==='no'?'غير مستحق':'حدد الاستحقاق'}</b></div>}</fieldset>{module==='company_profiles'&&<section className="employee-payout-summary no-print" style={{marginTop:12}}>
 <strong>هوية الشركة وشعار النماذج</strong>
 <p>يُستخدم الشعار الخاص بهذه الشركة تلقائيًا في الإجازات والسلف والتعيين والمخالصات وسائر نماذج الطباعة.</p>
 {companyLogoPath(edit.company,rows)?<img src={edit.data.logo_file_id?'/api/files?id='+encodeURIComponent(edit.data.logo_file_id)+'&logo=1':companyLogoPath(edit.company,rows)} alt={'شعار '+edit.company} style={{width:115,height:85,objectFit:'contain'}}/>:<p>لم يُرفع شعار لهذه الشركة بعد؛ لن يُستخدم شعار شركة أخرى.</p>}
 {edit.id&&user?.role==='admin'?<label>رفع الشعار المعتمد (PNG / JPG / WebP – 1 MB)
 <input type="file" accept="image/png,image/jpeg,image/webp" disabled={saving} onChange={e=>{const file=e.target.files?.[0];if(file)uploadCompanyLogo(file)}}/>
 </label>:<small>احفظ بيانات هوية الشركة أولًا، ثم افتح السجل لرفع الشعار. الرفع متاح للمدير العام.</small>}
 {edit.id && user?.role==='admin' && <CompanyStampUpload key={edit.id} record={edit.id} notify={notify}/>}
 <div style={{borderTop:'1px solid #ded6c5',marginTop:12,paddingTop:12}}>
  <strong>إعدادات ورقة الطباعة</strong>
  <small style={{display:'block',margin:'5px 0 10px'}}>الهوامش بالملليمتر (8–25 مم). اترك الخانة فارغة لاستخدام الهامش الأصلي للنموذج.</small>
  <div className="form-grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(105px,1fr))',gap:8}}>
   {companyPaperMarginFields.map(([key,label])=><label key={key}>{'هامش '+label+' (مم)'}<input type="number" min="8" max="25" step="any" placeholder="افتراضي" value={edit.data[key]??''} disabled={saving||!permittedWrite(user||{},module)||!permission(user||{},module,edit.id?'edit':'create')} onChange={e=>setEdit(p=>({...p,data:{...p.data,[key]:e.target.value}}))}/></label>)}
  </div>
  <label style={{display:'block',marginTop:10}}>تذييل الورقة<textarea rows={3} maxLength={1000} placeholder="العنوان، أرقام التواصل، الموقع الإلكتروني أو النص الرسمي للشركة" value={edit.data.print_footer??''} disabled={saving||!permittedWrite(user||{},module)||!permission(user||{},module,edit.id?'edit':'create')} onChange={e=>setEdit(p=>({...p,data:{...p.data,print_footer:e.target.value}}))}/></label>
  <small>يُحفظ التذييل مع هوية الشركة ويظهر أسفل مستنداتها دون حذف التذييلات الأصلية. احفظ السجل لتطبيق الإعدادات.</small>
 </div>
 </section>}{module==='employees'&&!restrictedEmployeeForm&&permission(user||{},'salary_data','view')&&<div className="employee-payout-summary" aria-live="polite">
 <strong>توزيع الراتب الشهري بين الشركات</strong>
 <div style={{margin:'8px 0',fontWeight:600}}>{canonicalCompany(edit.company)===canonicalCompany(edit.data.working_company||edit.company)?'شركة واحدة — كامل تكلفة الراتب على الشركة نفسها':'مصدران للصرف — التحويل البنكي من شركة السجل والمتبقي من شركة العمل؛ كامل التكلفة على شركة العمل'}</div>
 <div className="employee-payout-grid">
  <span>صافي الراتب المرجعي <b>{money(edit.data.salary)} ر.س</b></span>
  <span>التحويل البنكي — {companyDisplayName(edit.company)} <b>{money(edit.data.bank_amount)} ر.س</b></span>
  <span>المتبقي — {companyDisplayName(edit.data.working_company||edit.company)} <b>{money(salaryCompanyAllocation(edit.company,edit.data.working_company,edit.data.salary,edit.data.bank_amount).remaining)} ر.س</b></span>
 </div>
 {Math.round(Number(edit.data.bank_amount||0)*100)>Math.round(Number(edit.data.salary||0)*100)?<small className="employee-payout-error">التحويل البنكي أكبر من الراتب، يرجى تعديل المبلغ.</small>:<small>✓ المبلغ كاش + التحويل البنكي = الراتب المرجعي. الخصومات والمكافآت الشهرية تُحتسب داخل مسير الرواتب مستقلاً.</small>}
 </div>}{module==='employees'&&!restrictedEmployeeForm&&permission(user||{},'salary_data','view')&&<div className="calculation">توزيع الأجر: أساسي {money(edit.salary_edit_source==='basic'?Number(edit.data.basic||0):Math.round(Number(edit.data.salary||0)*65)/100)} · سكن {money(Number(edit.data.salary||0)*.25)} · نقل {money(Math.round((Number(edit.data.salary||0)-(edit.salary_edit_source==='basic'?Number(edit.data.basic||0):Math.round(Number(edit.data.salary||0)*65)/100)-Math.round(Number(edit.data.salary||0)*25)/100)*100)/100)} ريال</div>}{module==='work_suspensions'&&edit.status==='approved'&&['admin','projects_director'].includes(user?.role)&&permission(user||{},module,'approve')&&String(edit.data.projects_approval_by||'').toLowerCase()===String(user?.email||'').toLowerCase()&&<ApprovalSignatureUpload row={edit} notify={notify}/>}{edit.id&&(!['employees','leave','work_suspensions'].includes(module)||permission(user||{},module,'print'))&&<button type="button" className="no-print" onClick={printEmployeeDocument}>{module==='scheduled_deductions'?'طباعة نموذج الخصم الرسمي / PDF':'طباعة النموذج باسم الشركة'}</button>}{!isYearClaimComposer()&&(module==='employees'?(!employeeReadOnly&&(restrictedEmployeeForm?!!edit.can_edit_employee_profile:permittedWrite(user||{},'employees'))):((!directManagerReturnReview({...edit,module})||canReviewReturned({...edit,module}))&&(!edit.id||edit.status==='draft'||canReviewReturned({...edit,module})||(module==='advances'&&user?.role==='admin'&&edit.status!=='paid'))&&permittedWrite(user||{},module)))&&<button className="primary save" disabled={saving}>{saving?'جارٍ الحفظ…':wideHrEmployeeForm&&module==='employees'&&edit.profileOnly?'حفظ تعديل بيانات الموظف':canReviewReturned({...edit,module})?'حفظ مراجعة الطلب':'حفظ السجل'}<Check size={17}/></button>}{module==='employees'&&formError&&<div role="alert" style={{padding:'10px 12px',color:'#9a251c',background:'#fff1ee',border:'1px solid #d9a39d',borderRadius:8,fontSize:13}}><strong>لم يتم حفظ التعديل:</strong> {formError} <button type="button" onClick={()=>setFormError('')}>إغلاق الرسالة</button></div>}</form>}{!isYearClaimComposer()&&!edit.id&&isEmployeeRequestModule(module)&&<p className="no-print" role="status">احفظ الطلب أولًا كمسودة، ثم افتحه لإرفاق الملفات قبل إرساله للاعتماد.</p>}{module==='employees'&&!restrictedEmployeeForm&&['admin','hr'].includes(user?.role)&&!employeeReadOnly&&<section className="attachments"><h3>بيانات إضافية مفهومة</h3>{Object.entries(edit.data.extra_fields||{}).filter(([k])=>!/^([A-Z]{1,3}|source_.*)$/.test(k)).map(([k,v])=><label key={k}>{k}<input value={v} onChange={e=>setEdit({...edit,data:{...edit.data,extra_fields:{...edit.data.extra_fields,[k]:e.target.value}}})}/></label>)}<button type="button" onClick={()=>{const k=window.prompt('اسم البيان الإضافي');if(k)setEdit({...edit,data:{...edit.data,extra_fields:{...edit.data.extra_fields,[k]:''}}})}}>إضافة بيان إضافي</button></section>}{edit.id&&<>{isEmployeeRequestModule(module)?(requestFilesAccess({...edit,module}).read&&<LeaveAmendmentAttachments key={edit.id} record={edit.id} medicalOnly={module==='leave'&&edit.data.leave_type==='sick'} readOnly={saving||!requestFilesAccess({...edit,module}).upload} notify={notify} requestLabel={modules[module]?.singular||'الطلب'}/>):<Attachments record={edit.id} notify={notify} readOnly={restrictedEmployeeForm}/>}{(!restrictedEmployeeForm||permission(user||{},'salary_data','view'))&&<RecordHistory record={edit.id}/>}</>}{edit.id&&<RecordPaper row={{...edit,module,data:{...edit.data,...(module==='leave'?(()=>{const b=leaveBalanceFor(edit.data.employee_id,edit.company,{...edit.data,id:edit.id});return {leave_entitled:leaveDaysText(b.request_entitled),leave_used:leaveDaysText(b.request_used),leave_remaining:leaveDaysText(b.before),leave_after:leaveDaysText(b.after)};})():{})}}} financeDetails={module==='leave'&&leaveFinancialDetailsAllowed(true)?<LeaveRequestFinancialDetails rows={rows} request={{...edit,module}} access={leaveFinanceDetailGrants()} print/>:null} spec={{...spec,fields:module==='leave'?[...fieldsFor,{key:'leave_entitled',label:'رصيد الإجازات المستحق حتى اليوم'},{key:'leave_remaining',label:'الرصيد المتبقي الحالي'},{key:'leave_after',label:'الرصيد المتوقع بعد الطلب'}]:fieldsFor}} rows={rows} display={(row,f)=>module==='leave'&&['leave_entitled','leave_remaining','leave_after'].includes(f.key)?row.data[f.key]:display(row,f)}/>}</section></div>}{financeEmployeeDetails&&financialDetailsAllowed()&&<EmployeeFinancialDetails key={financeEmployeeDetails.key} rows={rows} initial={financeEmployeeDetails} access={{advances:permittedRead(user,'advances'),repayments:permittedRead(user,'repayments'),scheduled:permittedRead(user,'scheduled_deductions'),dues:permittedRead(user,'leave_dues')&&permittedRead(user,'leave'),settlements:permittedRead(user,'settlements')}} onClose={()=>setFinanceEmployeeDetails(null)}/>} {toast&&<div className="toast" role="status">{toast}</div>}</div>}

class HRViewErrorBoundary extends Component {
 constructor(props){super(props);this.state={error:null};}
 static getDerivedStateFromError(error){return {error};}
 componentDidCatch(error,info){console.error('Maskan HR interface render error',error,info?.componentStack);}
 render(){
  if(this.state.error)return <main dir="rtl" style={{maxWidth:720,margin:'8vh auto',padding:28,fontFamily:'Tahoma,Arial,sans-serif',lineHeight:1.9}}>
   <h1 style={{fontSize:22}}>تعذر عرض هذه النافذة</h1>
   <p>حدث خطأ أثناء عرض بيانات النافذة. لم يتم حفظ أو تعديل أي سجل بسبب هذا الخطأ.</p>
   <p style={{fontSize:13,color:'#825322'}}>تفاصيل التشخيص: {String(this.state.error?.message||'خطأ غير معروف').slice(0,250)}</p>
   <button style={{padding:'10px 22px',marginLeft:12}} onClick={()=>this.setState({error:null})}>إعادة المحاولة</button>
   <button style={{padding:'10px 22px'}} onClick={()=>window.location.assign('/')}>العودة للصفحة الرئيسية</button>
  </main>;
  return this.props.children;
 }
}
export default function ERP(){return <HRViewErrorBoundary><ERPContent/></HRViewErrorBoundary>;}


