import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api, errText } from '../../core/api.service';
import { Auth } from '../../core/auth.service';

/** Principal: what happened in their school. Platform owner: what happened across every school. Changes and sign-ins are listed; just opening a page is not. */
@Component({
  selector: 'app-activity-log', standalone: true, imports: [FormsModule, DatePipe],
  styles: [`.afl{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-bottom:12px}.afl label{display:flex;flex-direction:column;gap:3px;font-size:12px;font-weight:600;color:var(--muted)}.afl input,.afl select{min-width:130px}
  .ac{display:inline-block;max-width:340px;font-size:13px;color:var(--muted)}`],
  template: `
  <div class="head"><div><h1>{{ platform ? 'Platform Audit Log' : 'Activity Log' }}</h1><p class="sub">{{ platform ? 'Changes and sign-ins across every school and the platform: school and account changes, role changes, security events.' : 'What the Teachers, Parents and you did in your school: changes to records, access changes and sign-ins.' }}</p></div>
    <button class="btn" type="button" (click)="exportCsv()" [disabled]="!rows().length">Export</button></div>
  @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
  <section class="panel">
    <div class="afl">
      <label>Date range<select [(ngModel)]="days" (change)="load()"><option [ngValue]="1">Today</option><option [ngValue]="7">Last 7 days</option><option [ngValue]="30">Last 30 days</option><option [ngValue]="90">Last 90 days</option></select></label>
      <label>Role<select [(ngModel)]="role" (change)="load()"><option value="">All roles</option><option value="ORG_ADMIN">Principal</option><option value="TEACHER">Teacher</option><option value="PARENT">Parent</option>@if (platform) { <option value="MAIN_ADMIN">Platform owner</option> }</select></label>
      <label>Module<select [(ngModel)]="module" (change)="load()"><option value="">All modules</option>@for (m of modules; track m) { <option>{{ m }}</option> }</select></label>
      <label>Status<select [(ngModel)]="status" (change)="load()"><option value="">All</option><option value="SUCCESS">Success</option><option value="FAILED">Failed</option></select></label>
      <label style="flex:1 1 200px">Search<input type="search" [(ngModel)]="q" (keyup.enter)="load()" (search)="load()" placeholder="Search by user or activity"></label>
      <button class="btn" type="button" (click)="load()">Apply</button>
    </div>
    @if (loaded() && !rows().length) { <div class="empty">No activity found for these filters.</div> }
    <div class="tw"><table><thead><tr><th>Date &amp; time</th><th>User</th><th>Role</th>@if (platform) { <th>School</th> }<th>Activity</th><th>Module</th><th>Details</th><th>Status</th></tr></thead><tbody>
      @for (r of rows(); track r.id) { <tr><td style="white-space:nowrap">{{ r.at | date:'d MMM y, h:mm a' }}</td><td><b>{{ r.user }}</b><br><span class="muted" style="font-size:12px">{{ r.login }}</span></td><td>{{ roleName(r.role) }}</td>@if (platform) { <td>{{ r.school }}</td> }
        <td>{{ r.activity }}</td><td><span class="pill">{{ r.module }}</span></td><td><span class="ac">{{ r.details }}</span></td><td><span class="pill" [class.good]="r.status === 'SUCCESS'" [class.bad]="r.status === 'FAILED'">{{ r.status === 'SUCCESS' ? 'Success' : 'Failed' }}</span></td></tr> }
    </tbody></table></div>
    @if (truncated()) { <p class="muted" style="margin:8px 0 0;font-size:13px">Showing the latest 500. Narrow the date range or filters to see older ones.</p> }
  </section>`,
})
export class ActivityLogComponent implements OnInit {
  private api = inject(Api); private auth = inject(Auth);
  platform = this.auth.effectiveRole() === 'MAIN_ADMIN';
  modules = ['Security', 'Students', 'Teachers', 'Classes', 'Attendance', 'Examinations', 'Marks & Results', 'Progress Reports', 'Fees', 'Timetable', 'Homework', 'Transport', 'Roles & Access', 'Support', 'Users', 'Platform'];
  rows = signal<any[]>([]); loaded = signal(false); error = signal(''); truncated = signal(false);
  days = 7; role = ''; module = ''; status = ''; q = '';
  ngOnInit() { this.load(); }
  load() {
    this.error.set('');
    this.api.get<any>('/activity', { days: this.days, role: this.role, module: this.module, status: this.status, q: this.q }).subscribe({ next: r => { this.rows.set(r.rows); this.truncated.set(r.truncated); this.loaded.set(true); }, error: e => { this.loaded.set(true); this.error.set(errText(e)); } });
  }
  roleName(r: string) { return r === 'ORG_ADMIN' ? 'Principal' : r === 'TEACHER' ? 'Teacher' : r === 'PARENT' ? 'Parent' : r === 'MAIN_ADMIN' ? 'Platform owner' : 'Unknown'; }
  exportCsv() {
    const esc = (v: any) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const head = ['Date & time', 'User', 'Sign-in', 'Role', ...(this.platform ? ['School'] : []), 'Activity', 'Module', 'Details', 'Status'];
    const lines = [head.map(esc).join(',')];
    for (const r of this.rows()) lines.push([r.at, r.user, r.login, this.roleName(r.role), ...(this.platform ? [r.school] : []), r.activity, r.module, r.details, r.status].map(esc).join(','));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = (this.platform ? 'platform-audit-log' : 'activity-log') + '.csv'; a.click(); URL.revokeObjectURL(a.href);
  }
}
