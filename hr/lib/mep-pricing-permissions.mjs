// Separate technical-estimation access from project cost-centre and payroll permissions.
export const pricingPermissionKey='technical_estimation';
export const pricingPermissionLabel='التكاليف والأسعار';
export const pricingActions=['view','create','edit','delete','approve','print','export'];
export function pricingPermissionChoice(role,raw,action){
 if(!pricingActions.includes(action))return false;
 if(role==='admin')return true;
 let p={};try{const v=typeof raw==='string'?JSON.parse(raw||'{}'):raw;p=v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{}
 const legacy=['projects_director','project_manager','finance'].includes(role)&&p['projects:view']!==false;
 const explicitView=p[pricingPermissionKey+':view'];
 const view=typeof explicitView==='boolean'?explicitView:legacy;
 if(!view)return false;
 if(action==='view')return true;
 const value=p[pricingPermissionKey+':'+action];
 return typeof value==='boolean'?value:legacy;
}
export const pricingPermission=(user,action)=>Boolean(user&&user.is_active!==false&&pricingPermissionChoice(user.role,user.permissions,action));
