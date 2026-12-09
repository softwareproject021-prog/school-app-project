import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errText } from '../../core/api.service';
import { Toast } from '../../core/toast.service';
import { ClassPipe, InrPipe, sortByClass } from '../../core/format';
import { copyText } from '../../core/clipboard';
import { downloadXlsx } from '../../core/excel';
import { StudentProfileComponent } from './student-profile.component';

@Component({
  selector: 'app-students', standalone: true, imports: [FormsModule, ClassPipe, InrPipe, RouterLink, StudentProfileComponent],
  template: `
  <div class="head"><div><h1>Students</h1><p class="sub">Showing {{ rows().length }} students@if (year()) { • Academic Year {{ year() }} }</p></div>
    <div class="bar" style="margin:0"><button class="btn acc" (click)="open()">{{ showForm() ? 'Close form' : '+ Add New Student' }}</button> <button class="btn" type="button" (click)="exportXlsx()" [disabled]="filtered().length === 0">Export to Excel</button></div></div>
  <div class="stack">
    @if (showForm()) {
      <section class="panel"><div class="ph"><h2>{{ editId() ? 'Edit student' : 'Add student & invite parent' }}</h2></div>
        <form class="form" (ngSubmit)="save()">
          <label>Student name<input type="text" name="name" [(ngModel)]="f.name" required></label>
          @if (classes().length === 0) { <div class="note" style="grid-column:1/-1">There are no classes yet. <a routerLink="/classes">Add a class first</a>, then come back to add students.</div> }
          <label>Class<select name="classCode" [(ngModel)]="f.classCode" required>@for (c of classes(); track c.code) { <option [value]="c.code">{{ c.code | cls }}</option> }</select></label>
          <label>Parent name<input type="text" name="parentName" [(ngModel)]="f.parentName" required></label>
          <label>Parent phone<input type="text" name="phone" [(ngModel)]="f.phone" required></label>
          @if (editId()) { <h3 style="grid-column:1/-1;margin:6px 0 0;font-size:14px">Personal &amp; family details <span class="muted" style="font-weight:400">(optional)</span></h3>
          <label>Gender<select name="gender" [(ngModel)]="d.gender"><option value="">—</option><option>Male</option><option>Female</option><option>Other</option></select></label>
          <label>Date of birth<input type="date" name="dob" [(ngModel)]="d.dob"></label>
          <label>Blood group<select name="bg" [(ngModel)]="d.bloodGroup"><option value="">—</option>@for (b of blood; track b) { <option>{{ b }}</option> }</select></label>
          <label>Category<select name="cat" [(ngModel)]="d.category"><option value="">—</option><option>General</option><option>OBC</option><option>SC</option><option>ST</option><option>EWS</option></select></label>
          <label>Aadhaar number<input type="text" inputmode="numeric" name="aad" [(ngModel)]="d.aadhaarNo" [placeholder]="aadhaarShown ? aadhaarShown + ' (leave blank to keep)' : '12 digits'" maxlength="14"></label>
          <label>Student email<input type="email" name="semail" [(ngModel)]="d.email"></label>
          <label>Father's / guardian's occupation<input type="text" name="fo" [(ngModel)]="d.fatherOccupation"></label>
          <label>Mother's name<input type="text" name="mn" [(ngModel)]="d.motherName"></label>
          <label>Mother's occupation<input type="text" name="mo" [(ngModel)]="d.motherOccupation"></label>
          <label>Alternative contact<input type="text" name="alt" [(ngModel)]="d.altPhone"></label>
          <label style="grid-column:1/-1">Address<input type="text" name="addr" [(ngModel)]="d.address" maxlength="300"></label>
          <h3 style="grid-column:1/-1;margin:6px 0 0;font-size:14px">Fee</h3>
          <label>Annual fee (₹)<input type="number" name="feeTotal" [(ngModel)]="f.feeTotal"></label>
          <label>Fee paid (₹)<input type="number" name="feePaid" [(ngModel)]="f.feePaid"></label> } @else {
          <label>Parent email (their login)<input type="email" name="login" [(ngModel)]="f.login" required></label>
          <p class="muted" style="grid-column:1/-1;margin:0;font-size:13px">The yearly fee set for this class under Fees is applied to the new student automatically.</p> }
          <div><button class="btn pri" type="submit" [disabled]="classes().length === 0">{{ editId() ? 'Save changes' : 'Add & create invite' }}</button></div></form>
        @if (link()) { <div class="note" style="margin-top:12px">Send this link to the parent. It works once and they set their own password. @if (emailOn()) { <b>We also emailed it.</b> } @else { Email is not set up yet, so send the link yourself. }
          <div class="cred" style="margin-top:8px;word-break:break-all">{{ link() }}</div>
          <div class="bar" style="margin:8px 0 0"><button class="btn sm" type="button" (click)="copy()">Copy link</button></div></div> }
        @if (error()) { <div class="err" style="margin-top:10px">{{ error() }}</div> }</section> }
    <section class="panel">
      <div class="bar"><input type="search" [ngModel]="q()" (ngModelChange)="q.set($event); page.set(1)" placeholder="Search name, roll no, phone…" aria-label="Search students">
        <select [ngModel]="classCode()" (ngModelChange)="classCode.set($event); page.set(1)" aria-label="Class"><option value="">Class: All</option>@for (c of classOptions(); track c) { <option [value]="c">Class: Grade {{ c | cls }}</option> }</select>
        <select [ngModel]="section()" (ngModelChange)="section.set($event); page.set(1)" aria-label="Section"><option value="">Section: All</option>@for (x of sectionOptions(); track x) { <option [value]="x">Section: {{ x }}</option> }</select>
        <select [ngModel]="status()" (ngModelChange)="status.set($event); page.set(1)" aria-label="Status"><option value="">Status: Active</option><option value="PRESENT">Present today</option><option value="ABSENT">Absent today</option><option value="NOT_MARKED">Attendance not marked</option></select></div>
      @if (filtered().length === 0) { <div class="empty">No students match.</div> } @else {
      <div class="tw"><table class="st-t"><thead><tr><th>Photo</th><th>Roll No</th><th>Name</th><th>Class</th><th>Parent / Guardian</th><th>Phone Number</th><th class="n">Attendance</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        @for (s of pageRows(); track s.id) {
          <tr><td>@if (s.thumb) { <img class="st-ph" [src]="s.thumb" [alt]="'Photo of ' + s.name"> } @else { <span class="st-ph st-in" aria-hidden="true">{{ s.name.charAt(0) }}</span> }</td>
            <td>{{ s.roll }}</td><td><b>{{ s.name }}</b></td><td>{{ s.classCode | cls }}</td><td>{{ s.parentName }}</td><td class="mono">{{ s.phone }}</td><td class="n">{{ s.attendancePct == null ? '—' : s.attendancePct + '%' }}</td>
            <td><span class="pill good">Active</span></td>
            <td class="acts"><button class="lnk" type="button" (click)="viewId.set(s.id)" [attr.aria-label]="'View ' + s.name">View</button><span class="sep">|</span><button class="lnk" type="button" (click)="edit(s)" [attr.aria-label]="'Edit ' + s.name">Edit</button><span class="sep">|</span>
              @if (confirmId() === s.id) { <button class="btn sm danger" (click)="remove(s)">Confirm delete</button> } @else { <button class="lnk bad" type="button" (click)="confirmId.set(s.id)" [attr.aria-label]="'Delete ' + s.name">Delete</button> }</td></tr> }
      </tbody></table></div>
      <div class="st-pg"><span class="muted">Showing {{ from() }}-{{ to() }} of {{ filtered().length }} students</span>
        <nav class="st-pn" aria-label="Pages"><button type="button" class="btn sm" (click)="go(page() - 1)" [disabled]="page() === 1">Previous</button>
          @for (n of pages(); track $index) { @if (n === 0) { <span class="muted">…</span> } @else { <button type="button" class="btn sm" [class.pri]="n === page()" (click)="go(n)" [attr.aria-current]="n === page() ? 'page' : null">{{ n }}</button> } }
          <button type="button" class="btn sm" (click)="go(page() + 1)" [disabled]="page() === pageCount()">Next</button></nav></div> }
    </section>
  @if (viewId(); as vid) { <app-student-profile [id]="vid" (closed)="viewId.set(null)" (edit)="editFromView($event)" (photoChanged)="load()" /> }
  </div>`,
  styles: [`.st-ph{width:60px;height:60px;border-radius:10px;font-size:22px;object-fit:cover;display:inline-flex;align-items:center;justify-content:center;background:#e0e7ff;color:#3730a3;font-weight:700;vertical-align:middle}.st-t td{padding-top:12px;padding-bottom:12px;font-size:15px}.lnk{border:0;background:none;color:#1d4ed8;cursor:pointer;padding:0;font:inherit}.lnk:hover{text-decoration:underline}.lnk.bad{color:var(--bad,#b91c1c)}.sep{color:var(--muted,#94a3b8);margin:0 7px}.st-pg{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 4px 2px}.st-pn{display:flex;gap:6px;align-items:center;flex-wrap:wrap}`],
})
export class StudentsComponent implements OnInit {
  private api = inject(Api); private toast = inject(Toast); private route = inject(ActivatedRoute);
  rows = signal<any[]>([]); classes = signal<any[]>([]); showForm = signal(false); editId = signal<number | null>(null); confirmId = signal<number | null>(null); error = signal(''); link = signal(''); emailOn = signal(false);
  viewId = signal<number | null>(null);
  q = signal(''); classCode = signal(''); section = signal(''); status = signal(''); page = signal(1); year = signal('');
  readonly size = 10;
  classOptions = computed(() => sortByClass<string>([...new Set(this.rows().map(r => r.classCode as string))], c => c));
  sectionOptions = computed(() => [...new Set(this.classOptions().map(c => c.replace(/^\d+/, '')).filter(x => x))].sort());
  filtered = computed(() => {
    const q = this.q().trim().toLowerCase(), c = this.classCode(), sec = this.section(), st = this.status();
    return this.rows().filter(r => (!c || r.classCode === c) && (!sec || r.classCode.replace(/^\d+/, '') === sec) && (!st || r.today === st)
      && (!q || [r.name, r.parentName, r.phone, String(r.roll)].some(v => (v ?? '').toString().toLowerCase().includes(q))));
  });
  pageCount = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.size)));
  pageRows = computed(() => this.filtered().slice((Math.min(this.page(), this.pageCount()) - 1) * this.size, Math.min(this.page(), this.pageCount()) * this.size));
  from = computed(() => this.filtered().length ? (Math.min(this.page(), this.pageCount()) - 1) * this.size + 1 : 0);
  to = computed(() => Math.min(this.filtered().length, Math.min(this.page(), this.pageCount()) * this.size));
  /** 1 2 3 4 … last, with 0 standing for the dots. */
  pages = computed(() => { const n = this.pageCount(), c = Math.min(this.page(), n); if (n <= 6) return Array.from({ length: n }, (_, i) => i + 1);
    const set = new Set([1, 2, c - 1, c, c + 1, n]); const list = [...set].filter(x => x >= 1 && x <= n).sort((a, b) => a - b); const out: number[] = [];
    list.forEach((x, i) => { if (i && x - list[i - 1] > 1) out.push(0); out.push(x); }); return out; });
  go(n: number) { this.page.set(Math.max(1, Math.min(this.pageCount(), n))); }
  exportXlsx() {
    downloadXlsx('students.xlsx', 'Students', ['Roll No', 'Name', 'Class', 'Parent / Guardian', 'Phone', 'Attendance %'],
      this.filtered().map(r => [r.roll, r.name, (r.classCode as string).replace(/^(\d+)/, '$1-'), r.parentName, r.phone, r.attendancePct]), [10, 26, 10, 26, 18, 14]);
  }
  blood = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  /** Personal and family details of the student being edited; the masked Aadhaar is only shown as a hint. */
  d: any = {}; aadhaarShown = '';
  f: any = { name: '', classCode: '8A', parentName: '', phone: '+91 ', feeTotal: 44000, feePaid: 0 };
  ngOnInit() {
    this.classCode.set(this.route.snapshot.queryParamMap.get('classCode') ?? '');
    this.api.get<any[]>('/school/classes').subscribe(c => { this.classes.set(c); this.year.set(c.find((x: any) => x.academicYear)?.academicYear ?? ''); if (c.length && !c.some(x => x.code === this.f.classCode)) this.f.classCode = c[0].code; });
    this.load();
  }
  load() { this.api.get<any[]>('/school/students').subscribe(r => this.rows.set(sortByClass<any>(r))); }
  open() { if (this.showForm()) { this.showForm.set(false); return; } this.editId.set(null); this.f = { name: '', classCode: this.classCode() || this.classes()[0]?.code || '8A', parentName: '', phone: '+91 ', login: '', feeTotal: 0, feePaid: 0 }; this.link.set(''); this.error.set(''); this.showForm.set(true); }
  edit(s: any) {
    this.editId.set(s.id); this.f = { name: s.name, classCode: s.classCode, parentName: s.parentName, phone: s.phone, feeTotal: s.feeTotal, feePaid: s.feePaid };
    this.d = {}; this.aadhaarShown = ''; this.error.set(''); this.showForm.set(true); window.scrollTo(0, 0);
    this.api.get<any>('/school/students/' + s.id + '/profile').subscribe(r => { const t = r.student; this.aadhaarShown = t.aadhaarNo || '';
      this.d = { gender: t.gender || '', dob: t.dob || '', bloodGroup: t.bloodGroup || '', category: t.category || '', aadhaarNo: '', email: t.email || '', fatherOccupation: t.fatherOccupation || '', motherName: t.motherName || '', motherOccupation: t.motherOccupation || '', altPhone: t.altPhone || '', address: t.address || '' }; });
  }
  /** The Edit Student button inside the profile window. */
  editFromView(id: number) { const s = this.rows().find(r => r.id === id); this.viewId.set(null); if (s) this.edit(s); }
  save() {
    this.error.set('');
    if (this.editId()) {
      this.api.put('/school/students/' + this.editId(), this.f).subscribe({ next: () => {
        const det: any = { ...this.d, dob: this.d.dob || null }; if (!det.aadhaarNo) delete det.aadhaarNo;
        this.api.put('/school/students/' + this.editId() + '/details', det).subscribe({ next: () => { this.toast.show('Student updated'); this.showForm.set(false); this.load(); }, error: e => this.error.set(errText(e)) });
      }, error: e => this.error.set(errText(e)) });
      return;
    }
    this.api.post<any>('/invites/student', this.f).subscribe({ next: r => { this.link.set(r.link); this.emailOn.set(!!r.emailEnabled); this.toast.show(this.f.name + ' added'); this.load(); }, error: e => this.error.set(errText(e)) });
  }
  copy() { copyText(this.link()).then(ok => this.toast.show(ok ? 'Link copied' : 'Select the link and copy it')); }
  remove(s: any) { this.api.delete('/school/students/' + s.id).subscribe({ next: () => { this.toast.show(s.name + ' removed'); this.confirmId.set(null); this.load(); }, error: e => this.toast.show(errText(e)) }); }
}
