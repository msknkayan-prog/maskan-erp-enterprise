import {companyPaperLayout} from './company-paper-layout.mjs';
// Company identity is selected by the exact company key, never by a generic fallback.
// Brand marks for other companies are intentionally blank until an authorized logo is uploaded.
export function companyLogoPath(company,profiles){
 const profile=profiles.find(r=>r.module==='company_profiles'&&r.company===company&&!r.data?._deleted&&!r.data?._archived);
 const id=String(profile?.data?.logo_file_id||'');
 if(/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i.test(id))return '/api/files?id='+encodeURIComponent(id)+'&logo=1';
 return company==='مسكن الكيان'?'/maskan-logo.jpg':'';
}
export function companyOfficialName(company,profiles){
 const profile=profiles.find(r=>r.module==='company_profiles'&&r.company===company&&!r.data?._deleted&&!r.data?._archived);
 return profile?.data?.name|| (company==='مسكن الكيان'?'شركة مسكن الكيان للمقاولات':company);
}

/** Only the exact paying company's registered identity; never borrow another company's details. */
export function companyPrintIdentity(company,profiles){
 const profile=profiles.find(r=>r.module==='company_profiles'&&r.company===company&&!r.data?._deleted&&!r.data?._archived)?.data||{};
 const paperLayout=companyPaperLayout(profile);
 return {
  ...(paperLayout?{paperLayout}:{}),
  officialName:companyOfficialName(company,profiles),
  englishName:profile.english_name||(company==='مسكن الكيان'?'MASKAN ALKAYAN CONTRACTING CO.':''),
  commercialRegistration:profile.commercial_registration||(company==='مسكن الكيان'?'7028881634':''),
  vatRegistration:profile.vat_registration||'',
  logoPath:companyLogoPath(company,profiles),
  fallbackLogoPath:company==='مسكن الكيان'?'/maskan-logo.jpg':'',
 };
}
