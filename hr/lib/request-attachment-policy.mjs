// Independent permission for supporting files, never for editing/approving requests or salaries.
export const requestAttachmentModules=Object.freeze(['leave','advances','scheduled_deductions','work_suspensions','warnings','settlements','appointments','resignations','returns','terminations','leave_dues','repayments']);
export const isRequestAttachmentModule=module=>requestAttachmentModules.includes(module);
const managerRoles=new Set(['admin','hr','finance','project_manager','projects_director','administrative_manager','administrative_assistant','procurement']);
export function requestAttachmentAccess(user,row,{permittedRead,permission,scopeAllowed}){
 const denied={read:false,upload:false};
 if(!user||user.is_active===false||!row?.id||!isRequestAttachmentModule(row.module)||row.data?._deleted||row.data?._archived||scopeAllowed!==true)return denied;
 if(!permittedRead(user,row.module)||!permission(user,row.module,'attachment_view'))return denied;
 return {read:true,upload:managerRoles.has(user.role)&&permission(user,row.module,'attachment_upload')};
}

 // Deletion is scoped separately; an explicit denial always wins and read-only
 // accounts cannot remove attachments even if granted the delete flag.
export function canDeleteRequestAttachment(user,row,checks){
 return requestAttachmentAccess(user,row,checks).upload&&checks.permission(user,row.module,'attachment_delete');
}
