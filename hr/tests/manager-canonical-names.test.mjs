import test from 'node:test';
import assert from 'node:assert/strict';
import * as frontend from '../lib/project-manager-roster.mjs';
import * as backend from '../backend/project-manager-roster.mjs';

const company='مسكن الكيان',otherCompany='رياح الاعمار';
const employee=(id,name,extra={})=>({id,module:'employees',company,data:{name,...extra}});
const member=(extra={})=>({email:'manager@example.test',role:'project_manager',is_active:true,companies:JSON.stringify([company]),projects:'["project-1"]',permissions:'{}',...extra});
const canonicalProfiles=[
 ['amjad_fouad','م. أمجد الدعاس','امجد فؤاد محمد راجح'],
 ['mohamed_ahmed','م محمداحمد','محمداحمد محمد'],
 ['alhadi','م الهادي الرحيمة','الهادي الرحيمة علي حمدين'],
 ['mohamed_yousef','م محمد يوسف','محمد يوسف محمد بدوي'],
 ['musab','أ مصعب عبد القيوم','مصعب عبد القيوم'],
 ['magdi','م مجدي محجوب','مجدي محجوب إبراهيم عثمان'],
 ['mohamed_ismail','م محمد إسماعيل','محمد إسماعيل سليمان إسحاق'],
 ['mohamed_abdullah','محمد عبد الله','محمد عبدالله يوسف رحمة الله']
];

for(const [runtime,api] of [['frontend',frontend],['backend',backend]]){
 test(`${runtime}: Amjad's approved full name replaces the static label while old aliases still resolve`,()=>{
  const profile=api.preferredManagerForName('م. أمجد الدعاس');
  assert.equal(profile.id,'amjad_fouad');
  assert.equal(profile.name,'امجد فؤاد محمد راجح');
  assert.ok(profile.aliases.includes('م. أمجد الدعاس'));
  const option=api.employeeDirectManagerOptions([],[],company).find(x=>x.key==='roster:amjad_fouad');
  assert.equal(option.name,profile.name);
  assert.equal(option.hasLogin,false);
  assert.equal(option.email,'');
  assert.equal(api.resolveDirectManagerChoice([option],'name:'+api.normalizeManagerName('م. أمجد الدعاس')),option);
 });

 test(`${runtime}: the live linked employee name wins over metadata, directory, account and roster aliases`,()=>{
  const account=member({employee_id:'amjad',employee_name:'اسم مختصر سابق',username:'م. أمجد الدعاس'});
  const records=[employee('amjad','امجد فؤاد محمد راجح'),{id:'directory',module:'project_managers',company,data:{name:'أمجد فؤاد',email:account.email,phone:'123'}}];
  assert.equal(api.linkedManagerEmployeeName(account,records),'امجد فؤاد محمد راجح');
  assert.equal(api.managerAccountDisplayName(account,records,'اسم الدليل القديم'),'امجد فؤاد محمد راجح');
  const option=api.employeeDirectManagerOptions(records,[account],company).find(x=>x.email===account.email);
  assert.equal(option.name,'امجد فؤاد محمد راجح');
  assert.equal(option.key,'roster:amjad_fouad');
  assert.equal(option.directory_id,'directory');
  assert.equal(api.resolveDirectManagerChoice([option],'name:'+api.normalizeManagerName('م. أمجد الدعاس')),option);
 });

 test(`${runtime}: employee metadata supplies the canonical name when its linked row is not visible`,()=>{
  const account=member({employee_id:'hadi',employee_name:'الهادي الرحيمة علي حمدين',username:'م الهادي الرحيمة'});
  assert.equal(api.linkedManagerEmployeeName(account,[]),'الهادي الرحيمة علي حمدين');
  assert.equal(api.managerAccountDisplayName(account,[],'الهادي الرحيمة'),'الهادي الرحيمة علي حمدين');
  const option=api.employeeDirectManagerOptions([], [account],company).find(x=>x.email===account.email);
  assert.equal(option.name,'الهادي الرحيمة علي حمدين');
 });

 test(`${runtime}: missing employee data retains directory or account names instead of replacing them with roster labels`,()=>{
  const account=member({employee_id:'missing',username:'محمد اسماعيل'});
  const directory={id:'directory',module:'project_managers',company,data:{name:'محمد إسماعيل سليمان إسحاق',email:account.email}};
  assert.equal(api.employeeDirectManagerOptions([directory],[account],company).find(x=>x.email===account.email).name,directory.data.name);
  assert.equal(api.managerAccountDisplayName({...account,username:'محمد إسماعيل سليمان إسحاق'},[]),'محمد إسماعيل سليمان إسحاق');
  assert.equal(api.managerAccountDisplayName({...account,username:'',display_name:'اسم الحساب المعتمد'},[]),'اسم الحساب المعتمد');
  assert.equal(api.linkedManagerEmployeeName(member(),[{module:'employees',data:{name:'موظف بلا معرف'}}]),'');
  for(const flag of ['_deleted','_archived']){
   assert.equal(api.linkedManagerEmployeeName(account,[employee('missing','اسم سجل غير حي',{[flag]:true})]),'');
   const stale={...account,employee_name:'اسم موظف قديم في ذاكرة الحساب'};
   const records=[employee('missing','اسم سجل غير حي',{[flag]:true})];
   assert.equal(api.linkedManagerEmployeeName(stale,records),'');
   assert.equal(api.employeeDirectManagerOptions(records,[stale],otherCompany).find(x=>x.key==='roster:mohamed_ismail').name,'م محمد إسماعيل');
  }
 });

 test(`${runtime}: all verified full names remain name-only outside the account's company scope`,()=>{
  const accounts=canonicalProfiles.map(([id,alias,name])=>member({email:id+'@example.test',username:alias,employee_id:id,employee_name:name}));
  const options=api.employeeDirectManagerOptions([],accounts,otherCompany);
  assert.equal(options.filter(x=>x.hasLogin).length,0);
  for(const [id,,name] of canonicalProfiles){
   const option=options.find(x=>x.key==='roster:'+id);
   assert.equal(option.name,name);
   assert.equal(option.email,'');
   assert.equal(option.phone,'');
   assert.equal(option.directory_id,'');
   assert.equal(option.hasLogin,false);
   assert.equal(api.resolveDirectManagerChoice(options,'account:'+id+'@example.test'),null);
   assert.equal(api.resolveDirectManagerChoice(options,option.key,id+'@example.test'),null);
   for(const key of ['role','companies','projects','permissions','employee_id'])assert.equal(Object.hasOwn(option,key),false);
  }
  assert.equal(options.find(x=>x.key==='roster:othman').name,'عثمان محمد احمد نور محمد');
 });

 test(`${runtime}: inactive and unauthorized accounts cannot supply verified name-only fallbacks or login choices`,()=>{
  for(const patch of [{is_active:false},{role:'employee'},{role:'admin',email:'unapproved-admin@example.test'}]){
   const account=member({employee_id:'hadi',employee_name:'الهادي الرحيمة علي حمدين',username:'م الهادي الرحيمة',...patch});
   for(const scope of [company,otherCompany]){
    const options=api.employeeDirectManagerOptions([], [account],scope);
    assert.equal(options.find(x=>x.key==='roster:alhadi').name,'م الهادي الرحيمة');
    assert.ok(!options.some(x=>x.email===account.email));
   }
  }
 });

 test(`${runtime}: ambiguous same-profile accounts cannot override the name-only roster fallback`,()=>{
  const first=member({email:'hadi-one@example.test',employee_id:'hadi-one',employee_name:'الهادي الرحيمة علي حمدين',username:'م الهادي الرحيمة'});
  const second=member({email:'hadi-two@example.test',employee_id:'hadi-two',employee_name:'اسم موظف آخر كامل',username:'م الهادي الرحيمة'});
  const outside=api.employeeDirectManagerOptions([], [first,second],otherCompany);
  const option=outside.find(x=>x.key==='roster:alhadi');
  assert.equal(option.name,'م الهادي الرحيمة');
  assert.equal(option.hasLogin,false);
  assert.equal(option.email,'');
  const inside=api.employeeDirectManagerOptions([], [first,second],company);
  assert.equal(inside.find(x=>x.email===first.email).key,'account:'+first.email);
  assert.equal(inside.find(x=>x.email===second.email).key,'account:'+second.email);
  assert.equal(api.resolveDirectManagerChoice(inside,'name:'+api.normalizeManagerName('م الهادي الرحيمة')),null);
 });

 test(`${runtime}: repeated account metadata and stored full names do not duplicate the name-only option`,()=>{
  const name='محمد إسماعيل سليمان إسحاق الكامل';
  const account=member({employee_id:'ismail',employee_name:name,username:'م محمد إسماعيل'});
  const project={id:'project',module:'projects',company:otherCompany,data:{manager_name:name}};
  const options=api.employeeDirectManagerOptions([project],[account,{...account}],otherCompany);
  assert.equal(options.filter(x=>x.name===name).length,1);
  assert.equal(options.find(x=>x.name===name).key,'roster:mohamed_ismail');
  assert.equal(options.find(x=>x.name===name).hasLogin,false);
 });

 test(`${runtime}: Magdi retains the approved admin identity and exception while linked full names take precedence`,()=>{
  const admin=member({email:api.magdiGeneralManagerEmail,role:'admin',username:'magdi osman',companies:'*',projects:'*'});
  assert.equal(api.managerAccountDisplayName(admin),api.magdiProjectManagerName);
  assert.equal(api.employeeDirectManagerOptions([], [admin],company).find(x=>x.key==='roster:magdi').email,admin.email);
  const linked={...admin,employee_id:'magdi',employee_name:'مجدي محجوب إبراهيم عثمان'};
  assert.equal(api.employeeDirectManagerOptions([], [linked],company).find(x=>x.key==='roster:magdi').name,linked.employee_name);
  assert.equal(api.isAuthorizedProjectManagerAccount(linked,api.magdiProjectManagerName),true);
  assert.equal(api.isAuthorizedProjectManagerAccount({...linked,is_active:false},api.magdiProjectManagerName),false);
  assert.equal(api.isAuthorizedProjectManagerAccount({...linked,email:'other-admin@example.test'},api.magdiProjectManagerName),false);
  assert.equal(linked.role,'admin');
  assert.equal(linked.projects,'*');
 });

 test(`${runtime}: canonical naming does not change account eligibility, identities, permissions or supplied records`,()=>{
  const accounts=[
   member({email:'allowed@example.test',employee_id:'amjad',username:'م. أمجد الدعاس'}),
   member({email:'outside@example.test',employee_id:'hadi',employee_name:'الهادي الرحيمة علي حمدين',username:'م الهادي الرحيمة',companies:JSON.stringify([otherCompany])}),
   member({email:'inactive@example.test',is_active:false,employee_id:'yousef',employee_name:'محمد يوسف محمد بدوي',username:'م محمد يوسف'}),
   member({email:'unlinked-director@example.test',role:'projects_director',username:'محمد اسماعيل'}),
   member({email:'unapproved-hr@example.test',role:'hr',employee_id:'employee-hr',employee_name:'اسم الموارد البشرية'}),
   member({email:'unapproved-finance@example.test',role:'finance',employee_id:'employee-finance',employee_name:'اسم المالية'})
  ];
  const records=[employee('amjad','امجد فؤاد محمد راجح')];
  const before=structuredClone({records,accounts});
  const options=api.employeeDirectManagerOptions(records,accounts,company);
  assert.deepEqual(options.filter(x=>x.hasLogin).map(x=>x.email),['allowed@example.test']);
  assert.equal(options.find(x=>x.email==='allowed@example.test').key,'roster:amjad_fouad');
  assert.deepEqual({records,accounts},before);
  const renamed=accounts.map(x=>({...x,employee_name:'اسم كامل جديد للعرض'}));
  assert.deepEqual(api.employeeDirectManagerOptions(records,renamed,company).filter(x=>x.hasLogin).map(x=>x.email),['allowed@example.test']);
 });
}
