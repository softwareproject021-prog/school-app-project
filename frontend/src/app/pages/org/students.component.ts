import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errText } from '../../core/api.service';
import { Toast } from '../../core/toast.service';
import { ClassPipe, InrPipe, sortByClass } from '../../core/format';
import { copyText } from '../../core/clipboard';
import { StudentProfileComponent } from './student-profile.component';

@Component({
  selector: 'app-students', standalone: true, imports: [FormsModule, ClassPipe, InrPipe, RouterLink, StudentProfileComponent],
  template: `
  <div class="head"><div><h1>Student Information</h1><p class="sub">Showing {{ rows().length }} students</p></div>
    <button class="btn acc" (click)="open()">{{ showForm() ? 'Close form' : '+ Add student' }}</button></div>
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
      <div class="bar"><input type="search" [(ngModel)]="q" (ngModelChange)="typed()" placeholder="Search name, parent or phone…" aria-label="Search students">
        <select [(ngModel)]="classCode" (change)="load()" aria-label="Class"><option value="">All classes</option>@for (c of classes(); track c.code) { <option [value]="c.code">Class {{ c.code | cls }}</option> }</select>
        <select [(ngModel)]="status" (change)="load()" aria-label="Status"><option value="">Any status</option><option value="PRESENT">Present</option><option value="ABSENT">Absent</option><option value="NOT_MARKED">Not marked</option></select></div>
      @if (rows().length === 0) { <div class="empty">No students match.</div> } @else {
      <div class="tw"><table><thead><tr><th>Class</th><th class="n">Roll</th><th>Name</th><th>Parent / Guardian</th><th>Phone number</th><th class="n">Attendance</th><th>Today</th><th class="n">Fee due</th><th>Actions</th></tr></thead><tbody>
        @for (s of rows(); track s.id) {
          <tr><td>{{ s.classCode | cls }}</td><td class="n">{{ s.roll }}</td><td><b>{{ s.name }}</b></td><td>{{ s.parentName }}</td><td class="mono">{{ s.phone }}</td><td class="n">{{ s.attendancePct == null ? '—' : s.attendancePct + '%' }}</td>
            <td><span class="pill" [class.good]="s.today==='PRESENT'" [class.bad]="s.today==='ABSENT'">{{ s.today === 'NOT_MARKED' ? 'Not marked' : s.today === 'PRESENT' ? 'Present' : 'Absent' }}</span></td>
            <td class="n" [style.color]="s.feeDue ? 'var(--bad)' : 'var(--muted)'">{{ s.feeDue ? (s.feeDue | inr) : 'Paid' }}</td>
            <td class="acts"><button class="btn sm" type="button" (click)="viewId.set(s.id)" [attr.aria-label]="'View ' + s.name">View</button> <button class="btn sm" type="button" (click)="edit(s)" [attr.aria-label]="'Edit ' + s.name">Edit</button>
              @if (confirmId() === s.id) { <button class="btn sm danger" (click)="remove(s)">Confirm delete</button> } @else { <button class="btn sm" (click)="confirmId.set(s.id)">Delete</button> }</td></tr> }
      </tbody></table></div> }
    </section>
  @if (viewId(); as vid) { <app-student-profile [id]="vid" (closed)="viewId.set(null)" (edit)="editFromView($event)" /> }
  </div>`,
})
export class StudentsComponent implements OnInit {
  private api = inject(Api); private toast = inject(Toast); private route = inject(ActivatedRoute);
  rows = signal<any[]>([]); classes = signal<any[]>([]); showForm = signal(false); editId = signal<number | null>(null); confirmId = signal<number | null>(null); error = signal(''); link = signal(''); emailOn = signal(false);
  viewId = signal<number | null>(null);
  q = ''; classCode = ''; status = ''; private t: any;
  blood = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  /** Personal and family details of the student being edited; the masked Aadhaar is only shown as a hint. */
  d: any = {}; aadhaarShown = '';
  f: any = { name: '', classCode: '8A', parentName: '', phone: '+91 ', feeTotal: 44000, feePaid: 0 };
  ngOnInit() {
    this.classCode = this.route.snapshot.queryParamMap.get('classCode') ?? '';
    this.api.get<any[]>('/school/classes').subscribe(c => { this.classes.set(c); if (c.length && !c.some(x => x.code === this.f.classCode)) this.f.classCode = c[0].code; });
    this.load();
  }
  typed() { clearTimeout(this.t); this.t = setTimeout(() => this.load(), 250); }
  load() { this.api.get<any[]>('/school/students', { q: this.q, classCode: this.classCode, status: this.status }).subscribe(r => this.rows.set(sortByClass<any>(r))); }
  open() { if (this.showForm()) { this.showForm.set(false); return; } this.editId.set(null); this.f = { name: '', classCode: this.classCode || this.classes()[0]?.code || '8A', parentName: '', phone: '+91 ', login: '', feeTotal: 0, feePaid: 0 }; this.link.set(''); this.error.set(''); this.showForm.set(true); }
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
