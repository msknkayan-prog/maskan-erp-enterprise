import type {ReactNode} from 'react';

export default function AuthShell({title,version,children}:{title:string,version:string,children:ReactNode}) {
  return <main className="auth-shell" dir="rtl">
    <section className="auth-identity" aria-label="هوية المنصة">
      <span className="auth-mark"><img src="/maskan-logo.jpg" alt="شعار مسكن الكيان"/></span>
      <div><p>شركة مسكن الكيان للمقاولات</p><h2>المنصة الموحدة <br/>لإدارة شؤون الموظفين</h2></div>
      <small dir="ltr">MASKAN HR · {version}</small>
    </section>
    <section className="auth-form"><h1>{title}</h1>{children}</section>
  </main>;
}
