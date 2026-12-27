import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Api, errText } from '../../core/api.service';
import { Toast } from '../../core/toast.service';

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
  selector: 'app-roles-access', standalone: true, imports: [FormsModule],
  styles: [`.rl .side{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:16px}
  .rb{text-align:left;border-radius:12px;padding:12px 14px;border:2px solid var(--line);background:var(--surface);cursor:pointer;color:var(--ink);font:inherit}.rb.on{border-color:var(--brand);background:var(--accent-soft)}
  .rb b{display:block;font-size:16px}.rb span{display:block;font-size:13px;color:var(--muted);margin-top:3px}
  .mtx{min-width:0}.tw table td,.tw table th{vertical-align:middle}
  .c{display:inline-block;padding:3px 10px;border-radius:99px;font-size:13px;font-weight:600}.c.full{background:var(--good-soft);color:var(--good)}.c.lim{background:var(--warn-soft);color:var(--warn)}.c.no{background:var(--sunk);color:var(--muted)}
  .three{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-top:16px}.three ul{margin:6px 0 0;padding:0;list-style:none}.three li{padding:4px 0;font-size:14px}
  .ok li::before{content:'\\2713  ';color:var(--good);font-weight:700}.no li::before{content:'\\2715  ';color:var(--bad);font-weight:700}
  .c{display:inline-block;padding:3px 10px;border-radius:99px;font-size:13px;font-weight:600}.c.full{background:var(--good-soft);color:var(--good)}select.chg{border-color:var(--warn);background:var(--warn-soft)}.tabs2{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}.tabs2 button{border:1px solid var(--line);background:var(--surface);color:var(--ink);padding:9px 16px;border-radius:8px;font-weight:600;cursor:pointer}.tabs2 button.on{background:var(--brand);color:#fff;border-color:var(--brand)}`],
  template: `
  <div class="head"><div><h1>Roles &amp; Access</h1><p class="sub">Choose a role, then set how far each module goes for that role. Teachers and parents are limited to their own classes and child either way.</p></div></div>
  <div class="tabs2" role="tablist"><button role="tab" [class.on]="tab() === 'roles'" [attr.aria-selected]="tab() === 'roles'" (click)="tab.set('roles')">Roles &amp; Permissions</button><button role="tab" [class.on]="tab() === 'members'" [attr.aria-selected]="tab() === 'members'" (click)="tab.set('members')">Members</button><button role="tab" [class.on]="tab() === 'menus'" [attr.aria-selected]="tab() === 'menus'" (click)="tab.set('menus')">What each role sees</button></div>
  @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
  @if (tab() === 'roles') {
    <div class="rl"><div class="side">@for (r of roles; track r.name) { <button type="button" class="rb" [class.on]="sel() === r.name" (click)="choose(r.name)"><b>{{ r.name }}</b><span>{{ r.line }}</span></button> }</div></div>
    @if (sel() === 'Other staff') {
      <section class="panel"><h2 style="margin:0 0 6px;font-size:16px">Other staff</h2><p style="margin:0;font-size:14px;line-height:1.6">Accountant, librarian, driver and cleaner accounts come with the bus and staff features. They will appear here with their own access settings.</p></section>
    } @else {
      <section class="panel"><div class="ph"><h2>Module access: {{ sel() }}</h2>@if (key() !== 'PRINCIPAL') { <span class="pill" [class.warn]="dirty()">{{ dirty() ? 'Unsaved changes' : 'Saved' }}</span> }</div>
        <div class="tw"><table><thead><tr><th>Module</th><th>Access</th><th>What it allows</th></tr></thead><tbody>
          @for (m of mods(); track m.key) { <tr><td><b>{{ m.label }}</b></td>
            <td>@if (key() === 'PRINCIPAL') { <span class="c full">Full</span> } @else { <select [attr.aria-label]="m.label + ' access'" [ngModel]="cur()[m.key]" (ngModelChange)="set(m.key, $event)" [class.chg]="cur()[m.key] !== def()[m.key]">@for (l of levels(); track l) { <option [value]="l">{{ lname(l) }}</option> }</select> }</td>
            <td class="muted" style="font-size:13px">{{ key() === 'PRINCIPAL' ? 'Everything, always' : hint(cur()[m.key]) }}</td></tr> }
        </tbody></table></div>
        @if (key() === 'PRINCIPAL') { <p class="muted" style="margin:10px 0 0;font-size:13px">The Principal always has full access to every module.</p> }
        @else { <div class="bar" style="margin:12px 0 0"><button class="btn pri" type="button" (click)="save()" [disabled]="busy() || !dirty()">{{ busy() ? 'Saving…' : 'Save access' }}</button><button class="btn" type="button" (click)="reset()" [disabled]="busy()">Reset to standard</button>
          <span class="muted" style="font-size:13px">Highlighted rows differ from the standard setting. Changes apply to everyone with this role in your school, the next time they open a page.</span></div> }
      </section>
    }
    <div class="three"><section class="panel"><h2 style="margin:0;font-size:16px">What the levels mean</h2><p style="margin:6px 0 0;font-size:14px;line-height:1.7"><b>No access</b>: blocked. <b>View</b>: can only look. <b>Create</b>: view and add new records. <b>Edit</b>: view, add and change. <b>Full</b>: also delete.</p></section>
      <section class="panel"><h2 style="margin:0;font-size:16px">Why this matters</h2><p style="margin:6px 0 0;font-size:14px;line-height:1.5">Teachers only reach their own classes and parents only see their own child, whatever you choose here. The choices are checked on the server for every request, not just hidden in the menu.</p></section></div>
  } @else if (tab() === 'members') {
    <section class="panel"><div class="ph"><h2>Members and roles</h2><div class="bar" style="margin:0"><button class="btn" type="button" (click)="go('/teachers')">Add teacher</button><button class="btn pri" type="button" (click)="go('/admission')">Add student &amp; parent</button></div></div>
      <div class="tw"><table><thead><tr><th>Name</th><th>Sign-in</th><th>Role</th></tr></thead><tbody>
        @for (u of members(); track u.id) { <tr><td><b>{{ u.name }}</b></td><td>{{ u.login }}</td><td><span class="pill" [class.good]="u.role === 'ORG_ADMIN'">{{ roleName(u.role) }}</span></td></tr> }
      </tbody></table></div>
      @if (!members().length) { <div class="empty">No members yet.</div> }
      <p class="muted" style="margin:10px 0 0;font-size:13px">A teacher or parent gets their login when you add them, and the role comes with it. Share the login details with them so they can sign in.</p></section>
  } @else {
    <div class="three">@for (m of menus; track m.n) { <section class="panel"><h2 style="margin:0 0 8px;font-size:16px">{{ m.n }}</h2><p style="margin:0;font-size:14px;line-height:1.9">{{ m.t }}</p></section> }</div>
  }`,
})
export class RolesAccessComponent implements OnInit {
  private api = inject(Api); private toast = inject(Toast); private router = inject(Router);
  roles = ROLES; menus = MENUS;
  tab = signal<'roles' | 'members' | 'menus'>('roles'); sel = signal('Principal');
  mods = signal<{ key: string; label: string }[]>([]); levels = signal<string[]>([]);
  all = signal<Record<string, Record<string, string>>>({}); defaults = signal<Record<string, Record<string, string>>>({}); saved = signal<Record<string, Record<string, string>>>({});
  members = signal<any[]>([]); error = signal(''); busy = signal(false);
  key() { return this.sel() === 'Teacher' ? 'TEACHER' : this.sel() === 'Parent' ? 'PARENT' : this.sel() === 'Principal' ? 'PRINCIPAL' : 'OTHER'; }
  cur() { return this.all()[this.key()] ?? {}; }
  def() { return this.defaults()[this.key()] ?? {}; }
  dirty() { const a = this.cur(), b = this.saved()[this.key()] ?? {}; return Object.keys(a).some(k => a[k] !== b[k]); }
  ngOnInit() {
    this.api.get<any>('/access').subscribe({ next: r => { this.mods.set(r.modules); this.levels.set(r.levels); this.all.set(clone(r.roles)); this.saved.set(clone(r.roles)); this.defaults.set(r.defaults); }, error: e => this.error.set(errText(e)) });
    this.api.get<any[]>('/access/members').subscribe({ next: r => this.members.set(r), error: () => {} });
  }
  choose(n: string) { this.sel.set(n); this.error.set(''); }
  set(m: string, v: string) { const k = this.key(); this.all.set({ ...this.all(), [k]: { ...this.cur(), [m]: v } }); }
  reset() { const k = this.key(); this.all.set({ ...this.all(), [k]: { ...this.def() } }); }
  save() {
    this.busy.set(true); this.error.set('');
    this.api.put('/access', { role: this.key(), levels: this.cur() }).subscribe({ next: () => { this.busy.set(false); this.saved.set(clone(this.all())); this.toast.show('Access saved for ' + this.sel() + 's'); }, error: e => { this.busy.set(false); this.error.set(errText(e)); } });
  }
  lname(l: string) { return l === 'NONE' ? 'No access' : l === 'VIEW' ? 'View' : l === 'CREATE' ? 'Create' : l === 'EDIT' ? 'Edit' : 'Full'; }
  hint(l: string) { return l === 'NONE' ? 'Blocked' : l === 'VIEW' ? 'Can only look' : l === 'CREATE' ? 'View and add new records' : l === 'EDIT' ? 'View, add and change' : 'View, add, change and delete'; }
  roleName(r: string) { return r === 'ORG_ADMIN' ? 'Principal' : r === 'TEACHER' ? 'Teacher' : r === 'PARENT' ? 'Parent' : r; }
  go(p: string) { this.router.navigateByUrl(p); }
}
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
