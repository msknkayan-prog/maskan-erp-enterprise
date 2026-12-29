// Presentation theme only: an exact company key chooses the stationery colour.
// Status and collection colours are deliberately independent.
const themes={
 'مسكن الكيان':['#586744','#34432a','#eaf0e5','#b1bcaa'],
 'رياح الاعمار':['#245681','#193c5a','#eaf2fa','#a8bed1'],
 'شركة البلد المتحدة':['#624a81','#42355d','#f1ecf8','#bdb0cd'],
 'شركة احواض الطاقة':['#246a70','#19494e','#e7f4f3','#9ebfc0'],
 'المعايير العصرية':['#865f27','#5d411b','#faf1df','#ccb88e'],
 'بيت الكيان':['#774b65','#513448','#f7edf3','#c6aebd'],
 'سمارت برووف':['#3e526d','#2b384b','#edf1f7','#a8b6c8'],
 'مشاريع حصن الحضارة':['#6d542d','#4a391f','#f4efe5','#c4b69b'],
};
const fallback=['#48575d','#29383d','#ecf1f2','#b2c0c4'];
const keyOf=value=>{const k=String(value??'').normalize('NFKC').trim().replace(/\s+/g,' ').replace(/[أإآ]/g,'ا');return /^(شركة |مؤسسة )?المعايير العصرية( لاعمال التكييف)?$/.test(k)?'المعايير العصرية':k;};
export function claimCompanyTheme(company){
 const k=keyOf(company);const [primary,edge,soft,line]=themes[k]||fallback;return {primary,edge,soft,line};
}
export function claimCompanyStyle(company){const t=claimCompanyTheme(company);return {'--pc-green':t.primary,'--pc-edge':t.edge,'--pc-soft':t.soft,'--pc-line':t.line,'--pc-gold':t.primary};}
export function claimCompanyCss(company){const t=claimCompanyTheme(company);return '--claim-primary:'+t.primary+';--claim-edge:'+t.edge+';--claim-soft:'+t.soft+';--claim-line:'+t.line;}
