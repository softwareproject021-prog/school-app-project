import { Component, signal } from '@angular/core';

type Cell = { t: string; k: 'full' | 'lim' | 'no' };
const F: Cell = { t: 'Full', k: 'full' }, NO: Cell = { t: 'No access', k: 'no' };
const L = (t: string): Cell => ({ t, k: 'lim' });
const ROLES: { name: string; line: string; can: string[]; cannot: string[] }[] = [
  { name: 'Principal', line: 'Full access to the school', can: ['Add and edit students, teachers and classes', 'Collect fees and print receipts', 'Create examinations and publish results', 'Send progress reports to parents', 'Manage school settings and users', 'Raise a help ticket and track it'], cannot: ['See other schools', 'See the tickets of other schools'] },
  { name: 'Teacher', line: 'Class-level academic access', can: ['Mark attendance for own classes', 'Enter marks for own classes', 'Create homework and view class reports', 'Write the class teacher remark', 'Share progress reports with parents'], cannot: ['See or collect fees', 'Open other teachers\u2019 classes', 'Change school settings or users'] },
  { name: 'Parent', line: 'View-only access for their child', can: ['See their child\u2019s profile, attendance and marks', 'Upload the child\u2019s photo', 'Pay fees and download receipts', 'Read progress reports and add a remark', 'Get bus boarding alerts'], cannot: ['See any other child', 'Change marks or attendance', 'See the fees of other students'] },
  { name: 'Other staff', line: 'Accountant, librarian, driver, cleaner', can: ['Only the modules the principal switches on', 'Bus driver and cleaner: mark boarding after approval'], cannot: ['Anything not switched on for that person'] },
];
const ROWS: { m: string; p: Cell; t: Cell; g: Cell }[] = [
  { m: 'Students (admission, profile, photo)', p: F, t: L('View own classes'), g: L('Own child; upload photo') },
  { m: 'Attendance', p: F, t: L('Mark own classes'), g: L('View own child') },
  { m: 'Examinations and papers', p: F, t: L('View'), g: L('View') },
  { m: 'Marks and results', p: F, t: L('Enter own classes'), g: L('View published') },
  { m: 'Progress reports', p: F, t: L('Remark + share own classes'), g: L('View + add remark') },
  { m: 'Fees and receipts', p: F, t: NO, g: L('Pay + receipts') },
  { m: 'Timetable and leave', p: F, t: L('Own timetable, apply leave'), g: L('View timetable') },
  { m: 'Homework', p: F, t: L('Create for own classes'), g: L('View') },
  { m: 'Transport and bus alerts', p: F, t: L('Bus duty'), g: L('Boarding alerts') },
  { m: 'Notices and messages', p: F, t: L('Send to own classes'), g: L('Receive') },
  { m: 'Reports and analytics', p: F, t: L('Own classes'), g: NO },
  { m: 'School settings, users, roles', p: F, t: NO, g: NO },
  { m: 'Help and support tickets', p: L('Raise + track'), t: L('Raise + track'), g: L('Raise + track') },
];
const MENUS = [
  { n: 'Principal menu', t: 'Dashboard \u00b7 Classes \u00b7 Student Information \u00b7 Teachers \u00b7 Admission \u00b7 Attendance \u00b7 Leave & substitutes \u00b7 Timetable \u00b7 Examinations \u00b7 Marks \u00b7 Syllabus \u00b7 Fees \u00b7 Reports \u00b7 Progress Reports \u00b7 Transport \u00b7 Roles & Access \u00b7 Help & Support' },
  { n: 'Teacher menu', t: 'Today \u00b7 Attendance \u00b7 Marks \u00b7 Progress Reports \u00b7 Homework \u00b7 My timetable \u00b7 My students \u00b7 Bus duty \u00b7 Leave requests \u00b7 Messages \u00b7 Help & Support' },
  { n: 'Parent menu', t: 'Home \u00b7 Marks \u00b7 Progress Report \u00b7 Fees \u00b7 Homework \u00b7 Timetable \u00b7 School bus \u00b7 Messages \u00b7 Help & Support' },
];

/** Principal: what each role can and cannot do in the school (the rules are enforced by the server, this page explains them). */
@Component({
  selector: 'app-roles-access', standalone: true,
  styles: [`.rl .side{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:16px}
  .rb{text-align:left;border-radius:12px;padding:12px 14px;border:2px solid var(--line);background:var(--surface);cursor:pointer;color:var(--ink);font:inherit}.rb.on{border-color:var(--brand);background:var(--accent-soft)}
  .rb b{display:block;font-size:16px}.rb span{display:block;font-size:13px;color:var(--muted);margin-top:3px}
  .mtx{min-width:0}.tw table td,.tw table th{vertical-align:middle}
  .c{display:inline-block;padding:3px 10px;border-radius:99px;font-size:13px;font-weight:600}.c.full{background:var(--good-soft);color:var(--good)}.c.lim{background:var(--warn-soft);color:var(--warn)}.c.no{background:var(--sunk);color:var(--muted)}
  .three{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-top:16px}.three ul{margin:6px 0 0;padding:0;list-style:none}.three li{padding:4px 0;font-size:14px}
  .ok li::before{content:'\\2713  ';color:var(--good);font-weight:700}.no li::before{content:'\\2715  ';color:var(--bad);font-weight:700}
  .tabs2{display:flex;gap:8px;margin-bottom:14px}.tabs2 button{border:1px solid var(--line);background:var(--surface);color:var(--ink);padding:9px 16px;border-radius:8px;font-weight:600;cursor:pointer}.tabs2 button.on{background:var(--brand);color:#fff;border-color:var(--brand)}`],
  template: `
  <div class="head"><div><h1>Roles &amp; Access</h1><p class="sub">See what the Principal, Teachers and Parents can do in Campus1Cloud. Pick a role to read its details.</p></div></div>
  <div class="tabs2" role="tablist"><button role="tab" [class.on]="tab() === 'roles'" [attr.aria-selected]="tab() === 'roles'" (click)="tab.set('roles')">Roles &amp; Permissions</button><button role="tab" [class.on]="tab() === 'menus'" [attr.aria-selected]="tab() === 'menus'" (click)="tab.set('menus')">What each role sees</button></div>
  @if (tab() === 'roles') {
    <div class="rl">
      <div class="side">@for (r of roles; track r.name) { <button type="button" class="rb" [class.on]="sel() === r.name" (click)="sel.set(r.name)"><b>{{ r.name }}</b><span>{{ r.line }}</span></button> }</div>
      <section class="panel mtx"><div class="ph"><h2>Module access by role</h2></div>
        <div class="tw"><table><thead><tr><th>Module</th><th>Principal</th><th>Teacher</th><th>Parent</th></tr></thead><tbody>
          @for (r of rows; track r.m) { <tr><td><b>{{ r.m }}</b></td><td><span class="c" [class]="'c ' + r.p.k">{{ r.p.t }}</span></td><td><span [class]="'c ' + r.t.k">{{ r.t.t }}</span></td><td><span [class]="'c ' + r.g.k">{{ r.g.t }}</span></td></tr> }
        </tbody></table></div></section>
    </div>
    <div class="three">
      <section class="panel ok"><h2 style="margin:0;font-size:16px">{{ cur().name }} can</h2><ul>@for (c of cur().can; track c) { <li>{{ c }}</li> }</ul></section>
      <section class="panel no"><h2 style="margin:0;font-size:16px">{{ cur().name }} cannot</h2><ul>@for (c of cur().cannot; track c) { <li>{{ c }}</li> }</ul></section>
      <section class="panel"><h2 style="margin:0;font-size:16px">Why this matters</h2><p style="margin:6px 0 0;font-size:14px;line-height:1.5">Teachers only reach their own classes. Parents only see their own child. Only the Principal changes school settings, fees and users. Every request is checked on the server, not just hidden in the menu.</p></section>
    </div>
  } @else {
    <div class="three">@for (m of menus; track m.n) { <section class="panel"><h2 style="margin:0 0 8px;font-size:16px">{{ m.n }}</h2><p style="margin:0;font-size:14px;line-height:1.9">{{ m.t }}</p></section> }</div>
  }`,
})
export class RolesAccessComponent {
  roles = ROLES; rows = ROWS; menus = MENUS;
  tab = signal<'roles' | 'menus'>('roles'); sel = signal('Principal');
  cur() { return ROLES.find(r => r.name === this.sel()) ?? ROLES[0]; }
}
