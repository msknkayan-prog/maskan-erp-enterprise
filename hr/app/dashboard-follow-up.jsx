'use client';
import {useState} from 'react';
import {ArrowUpLeft,CalendarDays,ClipboardList,ShieldCheck} from 'lucide-react';
import {companyDisplayName,modules} from '../lib/modules.mjs';
import {insuranceRenewals,upcomingReturns} from '../lib/dashboard-follow-up.mjs';

const number=value=>value.toLocaleString('ar-SA');
const syncTime=new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Riyadh'});

export default function DashboardFollowUp({employees,records,notices,showApprovals,showReturns,showInsurance,employeeName,onNotice,onLeave,onReturn,onEmployee,lastSync,syncIssue,today}) {
  const [selection,setSelection]=useState(''),[limit,setLimit]=useState(5);
  const groups=[];
  if(showApprovals) groups.push({
    key:'approvals',title:'طلبات تنتظر إجراءك',icon:ClipboardList,
    description:'الطلبات الموجهة إلى حسابك حسب مرحلة الاعتماد، والأقدم تحديثًا أولًا.',
    empty:'لا توجد طلبات تنتظر إجراءك ضمن النطاق المختار.',
    items:[...notices].reverse().map(row=>({
      row,title:employeeName(row),detail:[modules[row.module]?.singular,companyDisplayName(row.company),row.code].filter(Boolean).join(' · '),
      label:'فتح الطلب',date:(row.updated_at||row.created_at||'').slice(0,10),dateLabel:'آخر تحديث',onOpen:onNotice
    }))
  });
  if(showReturns) groups.push({
    key:'returns',title:'مباشرات الإجازة',icon:CalendarDays,
    description:'طلبات الإجازة المعتمدة التي حلّ موعد مباشرتها أو يحلّ خلال ٧ أيام ولم تُسجّل مباشرتها.',
    empty:'لا توجد مباشرات مستحقة أو متوقعة خلال ٧ أيام ضمن النطاق المختار.',
    items:upcomingReturns(records,today).map(({row,date,days,canRegister})=>({
      register:canRegister && onReturn ? ()=>onReturn(row,date) : null,
      row,title:employeeName(row),detail:companyDisplayName(row.company),date,dateLabel:'المباشرة المتوقعة',
      status:days<0?'بانتظار تسجيل المباشرة':days===0?'موعدها اليوم':'قريبة',urgent:days<0,label:'فتح طلب الإجازة',onOpen:onLeave
    }))
  });
  if(showInsurance) groups.push({
    key:'insurance',title:'تجديد التأمين الصحي',icon:ShieldCheck,
    description:'التأمين المنتهي أو الذي ينتهي خلال ٣٠ يومًا، حسب شركة عمل الموظف وتاريخ الانتهاء المسجّل.',
    empty:'لا توجد وثائق مسجّلة منتهية أو تنتهي خلال ٣٠ يومًا ضمن النطاق المختار.',
    items:insuranceRenewals(employees,today).map(({row,date,days})=>({
      row,title:row.data.name||'موظف',detail:[companyDisplayName(row.data.working_company||row.company),row.data.code||row.code].filter(Boolean).join(' · '),
      date,dateLabel:'انتهاء التأمين',status:days<0?'منتهٍ':days===0?'ينتهي اليوم':'قريب الانتهاء',urgent:days<=0,
      label:'فتح سجل الموظف',onOpen:onEmployee
    }))
  });
  if(!groups.length) return null;
  const group=groups.find(item=>item.key===selection) || groups.find(item=>item.items.length) || groups[0];
  return <section className="panel dashboard-follow-up" aria-labelledby="follow-up-heading">
    <div className="follow-up-heading"><h2 id="follow-up-heading">المتابعة التشغيلية</h2>
      {lastSync&&<small>{syncIssue?'تعذّر التحديث · آخر مزامنة ناجحة':'آخر مزامنة ناجحة'} <time dateTime={lastSync}>{syncTime.format(new Date(lastSync))}</time></small>}
    </div>
    <div className="follow-up-options" role="group" aria-label="نوع المتابعة">{groups.map(({key,title,icon:Icon,items})=>
      <button key={key} type="button" aria-pressed={key===group.key} onClick={()=>{setSelection(key);setLimit(5)}}><Icon size={17} aria-hidden="true"/>{title}<b>{number(items.length)}</b></button>)}</div>
    <p className="follow-up-description">{group.description}</p>
    {group.items.length?<ul className="follow-up-list">{group.items.slice(0,limit).map(item=>
      <li key={item.row.id}><div className="follow-up-record"><strong>{item.title}</strong><small>{item.detail}</small></div>
        {item.status&&<span className={'follow-up-state'+(item.urgent?' urgent':'')}>{item.status}</span>}
        <span className="follow-up-date">{item.date&&<>{item.dateLabel} <time dir="ltr" dateTime={item.date}>{item.date}</time></>}</span>
        <div className={item.register?'follow-up-actions with-return':'follow-up-actions'}>
          {item.register&&<button type="button" className="primary" aria-label={'تسجيل المباشرة · '+item.title} onClick={item.register}>تسجيل المباشرة</button>}
          <button type="button" aria-label={item.label+' · '+item.title} onClick={()=>item.onOpen(item.row)}>{item.label}<ArrowUpLeft size={15} aria-hidden="true"/></button>
        </div></li>
    )}</ul>:<p className="follow-up-empty">{group.empty}</p>}
    {group.items.length>limit&&<button type="button" className="follow-up-more" onClick={()=>setLimit(limit+10)}>عرض المزيد ({number(group.items.length-limit)})</button>}
  </section>;
}
