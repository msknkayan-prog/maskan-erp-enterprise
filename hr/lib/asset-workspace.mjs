export const assetWorkspaceTitle='إدارة الأصول والخدمات الإدارية';
const sections=[{key:'vehicles',label:'سيارات الشركة'},{key:'office_rents',label:'إيجارات المكاتب'}];
export const isAssetWorkspaceModule=module=>sections.some(s=>s.key===module);
// Read grants are resolved by the existing permission model, not granted by navigation.
export const assetWorkspaceTabs=allowed=>sections.filter(s=>allowed.includes(s.key));
