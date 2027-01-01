import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/sidebar-theme.css',import.meta.url),'utf8');
test('navigation group cards use stable group keys without changing permission, search or accordion logic',()=>{
 assert.ok(ui.includes('className="platform-nav-group" data-nav-group={g.key} key={g.key}'));
 assert.ok(ui.includes('const open=!!q||!collapsed[g.key]||g.items.some(i=>i.active)'));
 assert.ok(ui.includes('aria-expanded={open}'));
 assert.ok(ui.includes('onClick={()=>{i.onClick();setMobileOpen(false)}}'));
 for(const key of ['workspace','شؤون الموظفين','المالية','الإدارة والإعدادات','technical_estimation','client_finance','admin']){
  assert.ok(css.includes('[data-nav-group="'+key+'"]'),key);
 }
 assert.match(css,/border-radius:18px!important/);
 assert.match(css,/background:#222326!important;\s*color:#fff!important/);
 assert.match(css,/border-radius:999px!important/);
 assert.match(css,/background:var\(--nav-group-row\)!important/);
 assert.match(css,/background:#e8d1a3!important/);
 assert.ok(css.includes('@media(max-width:720px)'));
});
