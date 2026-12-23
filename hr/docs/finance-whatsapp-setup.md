# Finance-only WhatsApp Cloud API
Disabled by default. Configure through Supabase Edge Function Secrets, never in Git or client-side environment variables. No production send until Meta account, recipients and consent are verified. Use a dedicated business sender (not either recipient).
- MASKAN_FINANCE_WA_ENABLED=false (change to true after test and authorization)
- MASKAN_FINANCE_WA_TOKEN: Meta system-user access token with WhatsApp messaging permission.
- MASKAN_FINANCE_WA_PHONE_NUMBER_ID: official sender phone-number ID (not itself a mobile number).
- MASKAN_FINANCE_WA_GRAPH_VERSION: supported Graph API version from the Meta application.
- MASKAN_FINANCE_WA_TEMPLATE: finance_payroll_approved (create and approve in Meta first).
- MASKAN_FINANCE_WA_LANGUAGE: ar.
- MASKAN_FINANCE_WA_EXECUTIVE_PHONE and MASKAN_FINANCE_WA_PROJECTS_PHONE: verified distinct recipient E.164 digits.
- MASKAN_FINANCE_WA_RECIPIENT_CONSENT=false (set true only with permission from both recipients).
Template Arabic body (two positional variables): تم اعتماد الرواتب للصرف عن شهر {{1}}. تفاصيل الاعتماد: {{2}}. هذا إشعار اعتماد وليس إثباتًا للدفع.
Test with synthetic payroll and approved test recipients before enabling production. Provider acceptance is not delivery. No payment is performed. A claim is recorded prior to sending; ambiguous/partial attempts must be reconciled manually, and are never auto-retried. The manual path remains available after checking actual recipient receipt. Only new approvals trigger automatic sending; previously approved rows require an explicit send action. Backend and frontend must be deployed together from the tested commit. Do not overwrite a divergent live edge function without synchronizing and testing.

## Secure link variant
Create a second Arabic Utility template named finance_payroll_approved_link with the identical two body variables, and add a URL button at index 0 named "عرض مسير الرواتب" with dynamic URL https://maskan-hr-cloud.vercel.app/?payroll_month={{1}} (sample suffix 2026-12). After Meta approves this exact template and synthetic tests pass, configure MASKAN_FINANCE_WA_LINK_TEMPLATE=finance_payroll_approved_link in the Edge Function secrets. Leave it unset for the current text-only template. The URL contains only the selected month; portal login, salary permission and existing company/employee scope are still required. This version does not attach a PDF; authorized users can open and print the existing payroll statements from the portal. Do not substitute a publicly accessible payroll PDF.
