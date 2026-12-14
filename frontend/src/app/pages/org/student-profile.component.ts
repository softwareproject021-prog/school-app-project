import { Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Api, errText } from '../../core/api.service';
import { ClassPipe, InrPipe } from '../../core/format';
import { resizePhoto } from '../../core/photo';
import { openSlip } from '../../core/receipt-slip';
import { Toast } from '../../core/toast.service';

type Tab = 'personal' | 'academic' | 'attendance' | 'fees' | 'parent';

/** The detailed view of one student: personal details, marks, attendance, fees and parent details. */
@Component({
  selector: 'app-student-profile', standalone: true, imports: [ClassPipe, InrPipe, DatePipe],
  template: `
  <div class="sp-bg" (click)="closed.emit()"><div class="sp" role="dialog" aria-modal="true" aria-label="Student profile" (click)="$event.stopPropagation()">
    @if (p(); as d) {
      <header class="sp-h"><div><h2>Student Profile • {{ d.student.name }}</h2>
        <p class="muted">Roll No: {{ d.student.roll }}@if (d.student.admissionNo) { | Admission No: {{ d.student.admissionNo }} } | Class: {{ d.student.classCode | cls }}</p></div>
        <div class="sp-btns noprint">@if (canEdit) { <button class="btn sm" type="button" (click)="edit.emit(d.student.id)">✎ Edit Student</button> }<button class="btn sm" type="button" (click)="print()">🖶 Print Profile</button><button class="btn sm" type="button" (click)="closed.emit()">Close (X)</button></div></header>
      <div class="sp-body">
        <div class="sp-sum"><div class="sp-avw">@if (d.photo) { <img class="sp-ph" [src]="d.photo" [alt]="'Photo of ' + d.student.name"> } @else { <div class="sp-av">{{ initial(d.student.name) }}</div> }
          @if (canEdit) { <label class="sp-chg noprint">{{ d.photo ? 'Change photo' : 'Add photo' }}<input type="file" accept="image/*" hidden (change)="pick($event)"></label> @if (d.photo) { <button type="button" class="sp-chg noprint" (click)="dropPhoto()">Remove</button> } }</div>
          <div><div class="sp-nm"><b>{{ d.student.name }}</b> <span class="pill" [class.good]="d.student.active">{{ d.student.active ? 'Active' : 'Inactive' }}</span></div>
            <div class="muted">Class {{ d.student.classCode | cls }} <i>|</i> Roll No: {{ d.student.roll }} <i>|</i> Attendance: <b>{{ d.attendance.pct === null ? '—' : d.attendance.pct + '%' }}</b>@if (d.attendance.total) { ({{ d.attendance.present }} / {{ d.attendance.total }} Days) }</div></div></div>
        <nav class="sp-tabs noprint" role="tablist">@for (t of shownTabs(d); track t.k) { <button type="button" role="tab" [class.on]="tab() === t.k" [attr.aria-selected]="tab() === t.k" (click)="tab.set(t.k)">{{ t.l }}</button> }</nav>
        <div class="sp-tabbody">
        @if (tab() === 'personal' || printing()) {
          <div class="sp-3">
            <section class="sp-card"><h3>Student Information</h3><dl>
              <div><dt>Full Name</dt><dd>{{ d.student.name }}</dd></div><div><dt>Date of Birth</dt><dd>{{ d.student.dob ? ((d.student.dob | date:'dd/MM/yyyy') + ' (Age: ' + age(d.student.dob) + ')') : '—' }}</dd></div>
              <div><dt>Gender</dt><dd>{{ d.student.gender || '—' }}</dd></div><div><dt>Blood Group</dt><dd>{{ d.student.bloodGroup || '—' }}</dd></div>
              <div><dt>Aadhaar Number</dt><dd>{{ d.student.aadhaarNo || '—' }}</dd></div><div><dt>Admission Date</dt><dd>{{ d.student.admissionDate ? (d.student.admissionDate | date:'dd/MM/yyyy') : '—' }}</dd></div>
              <div><dt>Category</dt><dd>{{ d.student.category || '—' }}</dd></div><div><dt>Email</dt><dd>{{ d.student.email || '—' }}</dd></div></dl></section>
            <section class="sp-card"><h3>Parent / Guardian Details</h3><dl>
              <div><dt>Father's / Guardian's Name</dt><dd>{{ d.student.parentName || '—' }}</dd></div><div><dt>Occupation</dt><dd>{{ d.student.fatherOccupation || '—' }}</dd></div>
              <div><dt>Mother's Name</dt><dd>{{ d.student.motherName || '—' }}</dd></div><div><dt>Occupation</dt><dd>{{ d.student.motherOccupation || '—' }}</dd></div>
              <div><dt>Contact Number</dt><dd>{{ d.student.phone || '—' }}</dd></div><div><dt>Alternative Contact</dt><dd>{{ d.student.altPhone || '—' }}</dd></div>
              <div class="w"><dt>Address</dt><dd>{{ d.student.address || '—' }}</dd></div></dl></section>
            <section class="sp-card"><h3>Recent Academic &amp; Attendance Performance</h3><dl class="one">
              <div><dt>Marks entered</dt><dd>@if (latest(d).length) { @for (m of latest(d); track m.subject) { <div>{{ m.subject }}: {{ m.marks }}</div> } } @else { No marks yet }</dd></div>
              <div><dt>Attendance</dt><dd>{{ d.attendance.pct === null ? 'No attendance yet' : d.attendance.pct + '%' + (d.attendance.pct >= 90 ? ' (Regular, punctual)' : d.attendance.pct >= 75 ? ' (Satisfactory)' : ' (Needs attention)') }}</dd></div>
              <div><dt>Class Teacher</dt><dd>{{ d.classTeacher || '—' }}</dd></div></dl></section>
          </div> }
        @if (tab() === 'academic' || printing()) {
          <section class="sp-card"><h3>Academic Records</h3>
            @if (!d.marks.length) { <div class="empty">No marks have been entered yet.</div> } @else {
            @for (e of exams(d); track e) { <h4>{{ e }}</h4><div class="tw"><table><thead><tr><th>Subject</th><th class="n">Marks</th></tr></thead><tbody>@for (m of byExam(d, e); track m.subject) { <tr><td>{{ m.subject }}</td><td class="n">{{ m.marks }}</td></tr> }</tbody></table></div> } }</section> }
        @if (tab() === 'attendance' || printing()) {
          <section class="sp-card"><h3>Attendance History</h3>
            <p class="muted">{{ d.attendance.present }} present out of {{ d.attendance.total }} days ({{ d.attendance.pct === null ? '—' : d.attendance.pct + '%' }}). Latest 30 days marked:</p>
            @if (!d.attendance.recent.length) { <div class="empty">No attendance has been marked yet.</div> } @else {
            <div class="sp-days">@for (r of d.attendance.recent; track r.date) { <span class="pill" [class.good]="r.status === 'P'" [class.bad]="r.status === 'A'">{{ r.date | date:'dd MMM' }} · {{ r.status === 'P' ? 'Present' : 'Absent' }}</span> }</div> }</section> }
        @if (d.fees && (tab() === 'fees' || printing())) {
          <section class="sp-card"><h3>Fee Status</h3>
            <div class="sp-fee"><div><span>Total fee</span><b>{{ d.fees.total | inr }}</b></div><div><span>Discount</span><b>{{ d.fees.discount | inr }}</b></div><div><span>Paid</span><b class="g">{{ d.fees.paid | inr }}</b></div><div><span>Due</span><b [class.r]="d.fees.due > 0">{{ d.fees.due ? (d.fees.due | inr) : 'Paid' }}</b></div></div>
            <h4 class="sp-h4">Fee structure · Class {{ d.student.classCode | cls }}</h4>
            <div class="tw"><table class="sp-ph-t"><thead><tr><th>Phase</th><th class="n">Amount</th></tr></thead><tbody>
              @for (x of d.fees.phases ?? []; track x.label) { <tr><td>{{ x.label }}</td><td class="n">{{ x.amount ? (x.amount | inr) : '—' }}</td></tr> }
              <tr class="sp-tot"><td>Total fee</td><td class="n">{{ d.fees.total | inr }}</td></tr>
              @if (d.fees.discount) { <tr><td>Discount</td><td class="n">− {{ d.fees.discount | inr }}</td></tr><tr class="sp-tot"><td>Fee after discount</td><td class="n">{{ d.fees.net | inr }}</td></tr> }
              <tr><td>Paid so far</td><td class="n g">{{ d.fees.paid | inr }}</td></tr><tr class="sp-tot"><td>Pending</td><td class="n" [class.r]="d.fees.due > 0">{{ d.fees.due ? (d.fees.due | inr) : 'Paid' }}</td></tr></tbody></table></div>
            <h4 class="sp-h4">Receipts ({{ d.fees.payments.length }})</h4>
            @if (d.fees.payments.length) { <div class="tw"><table><thead><tr><th>Date</th><th>Receipt</th><th>Mode</th><th class="n">Amount</th><th class="noprint"></th></tr></thead><tbody>@for (x of d.fees.payments; track x.receiptNo) { <tr><td>{{ x.date | date:'dd/MM/yyyy' }}</td><td class="mono">{{ x.receiptNo }}</td><td>{{ x.mode }}</td><td class="n">{{ x.amount | inr }}</td><td class="noprint">@if (x.id) { <button class="btn sm" type="button" (click)="slip(x.id)" [attr.aria-label]="'View receipt ' + x.receiptNo">View</button> }</td></tr> }</tbody></table></div> } @else { <div class="empty">No payments yet.</div> }</section> }
        @if (tab() === 'parent' || printing()) {
          <section class="sp-card"><h3>Parent &amp; Guardian</h3><dl>
            <div><dt>Parent / Guardian</dt><dd>{{ d.student.parentName || '—' }}</dd></div><div><dt>Occupation</dt><dd>{{ d.student.fatherOccupation || '—' }}</dd></div>
            <div><dt>Mother</dt><dd>{{ d.student.motherName || '—' }}</dd></div><div><dt>Occupation</dt><dd>{{ d.student.motherOccupation || '—' }}</dd></div>
            <div><dt>Phone</dt><dd>{{ d.student.phone || '—' }}</dd></div><div><dt>Alternative phone</dt><dd>{{ d.student.altPhone || '—' }}</dd></div>
            <div class="w"><dt>Address</dt><dd>{{ d.student.address || '—' }}</dd></div></dl></section> }
        </div>
      </div>
      <footer class="sp-f noprint"><button class="btn sm" type="button" (click)="closed.emit()">Close View</button></footer>
    } @else if (error()) { <div class="err" style="margin:20px">{{ error() }}</div><footer class="sp-f"><button class="btn sm" (click)="closed.emit()">Close</button></footer> }
    @else { <div class="empty" style="margin:30px">Loading…</div> }
  </div></div>`,
  styles: [`.sp-bg{position:fixed;inset:0;background:rgba(15,23,42,.5);display:flex;align-items:center;justify-content:center;z-index:300;padding:16px}
    .sp{background:var(--surface,#fff);color:inherit;border-radius:14px;width:100%;max-width:1000px;max-height:94vh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.3);display:flex;flex-direction:column}
    .sp-h{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;padding:18px 22px;border-bottom:1px solid var(--line,#e2e8f0);flex-wrap:wrap}.sp-h h2{margin:0 0 4px;font-size:20px}.sp-h p{margin:0;font-size:13px}
    .sp-btns{display:flex;gap:8px;flex-wrap:wrap}.sp-body{padding:18px 22px;display:grid;gap:14px}
    .sp-sum{display:flex;gap:16px;align-items:center;border:1px solid var(--line,#e2e8f0);border-radius:12px;padding:14px 16px}.sp-av{width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,#1d4ed8,#0ea5e9);color:#fff;display:grid;place-items:center;font:700 22px var(--sans,inherit);flex:none}
    .sp-avw{display:grid;gap:4px;justify-items:center;flex:none}.sp-ph{width:84px;height:84px;border-radius:50%;object-fit:cover;border:2px solid var(--line,#e2e8f0)}.sp-chg{font-size:12px;color:#1d4ed8;cursor:pointer;background:none;border:0;padding:0;text-decoration:underline}
    .sp-h4{margin:16px 0 6px;font-size:14px;color:var(--ink)}.sp-tot td{font-weight:800;border-top:1px solid var(--line)}.sp-tot td.r,.sp-ph-t td.r{color:#b91c1c}.sp-ph-t td.g{color:#15803d}
    .sp-nm{font-size:18px;margin-bottom:2px}.sp-sum i{font-style:normal;margin:0 6px;opacity:.5}
    .sp-tabs{display:flex;gap:6px;border-bottom:1px solid var(--line,#e2e8f0);overflow-x:auto}.sp-tabs button{border:0;background:none;padding:10px 14px;font:600 14px inherit;color:var(--muted,#64748b);cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap}.sp-tabs .on{color:#1d4ed8;border-bottom-color:#1d4ed8}
    .sp-3{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.sp-card{border:1px solid var(--line,#e2e8f0);border-radius:12px;padding:14px 16px}.sp-card h3{margin:0 0 10px;font-size:15px}.sp-card h4{margin:12px 0 6px;font-size:13px;color:var(--muted,#64748b)}
    dl{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px;margin:0}dl.one{grid-template-columns:1fr}dt{font-size:12px;color:var(--muted,#64748b)}dd{margin:2px 0 0;font-weight:600;font-size:14px;overflow-wrap:anywhere}.w{grid-column:1/-1}
    .sp-days{display:flex;flex-wrap:wrap;gap:6px}.sp-fee{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:8px}.sp-fee div{background:var(--bg,#f1f5f9);border-radius:10px;padding:10px 12px;display:grid}.sp-fee span{font-size:12px;color:var(--muted,#64748b)}.sp-fee b{font-size:18px}.g{color:#15803d}.r{color:#dc2626}
    .sp-f{padding:12px 22px;border-top:1px solid var(--line,#e2e8f0);display:flex;justify-content:flex-end}
    @media (max-width:900px){.sp-3{grid-template-columns:1fr}.sp-fee{grid-template-columns:1fr 1fr}}
    @media print{.noprint{display:none!important}.sp-bg{position:static;background:none;padding:0}.sp{max-height:none;box-shadow:none}.sp-3{grid-template-columns:repeat(3,1fr)}}`],
})
export class StudentProfileComponent implements OnInit {
  @Input({ required: true }) id!: number;
  @Output() closed = new EventEmitter<void>();
  /** The principal can edit; the class teacher only views. */
  @Input() canEdit = true;
  @Output() edit = new EventEmitter<number>();
  /** Tells the list to refresh its small photos. */
  @Output() photoChanged = new EventEmitter<void>();
  p = signal<any>(null); error = signal(''); tab = signal<Tab>('personal'); printing = signal(false);
  tabs: { k: Tab; l: string }[] = [{ k: 'personal', l: 'Personal Details' }, { k: 'academic', l: 'Academic Records' }, { k: 'attendance', l: 'Attendance History' }, { k: 'fees', l: 'Fee Status' }, { k: 'parent', l: 'Parent & Guardian' }];
  constructor(private api: Api, private toast: Toast) {}
  shownTabs = (d: any) => this.tabs.filter(t => t.k !== 'fees' || !!d.fees);
  slip(id: number) { this.api.get<any>('/fees/slip/' + id).subscribe({ next: sl => { if (!openSlip(sl)) this.toast.show('Allow pop-ups to open the receipt'); }, error: e => this.toast.show(errText(e)) }); }
  pick(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0]; (ev.target as HTMLInputElement).value = ''; if (!f) return;
    resizePhoto(f).then(({ photo, thumb }) => this.api.put<any>('/school/students/' + this.id + '/photo', { photo, thumb }).subscribe({ next: () => { this.p.update(d => ({ ...d, photo })); this.photoChanged.emit(); this.toast.show('Photo saved'); }, error: e => this.toast.show(errText(e)) }), e => this.toast.show(e.message));
  }
  dropPhoto() { this.api.delete<any>('/school/students/' + this.id + '/photo').subscribe({ next: () => { this.p.update(d => ({ ...d, photo: null })); this.photoChanged.emit(); this.toast.show('Photo removed'); }, error: e => this.toast.show(errText(e)) }); }
  ngOnInit() { this.api.get<any>('/school/students/' + this.id + '/profile').subscribe({ next: r => this.p.set(r), error: e => this.error.set(errText(e)) }); }
  initial = (n: string) => (n || '?').trim().charAt(0).toUpperCase();
  age = (dob: string) => { const d = new Date(dob), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
  exams = (d: any): string[] => [...new Set<string>(d.marks.map((m: any) => m.exam))];
  byExam = (d: any, e: string) => d.marks.filter((m: any) => m.exam === e);
  /** The most recent exam that has real marks, for the summary card. */
  latest = (d: any) => { const ex = this.exams(d).reverse().find(e => this.byExam(d, e).some((m: any) => m.marks > 0)); return ex ? this.byExam(d, ex).filter((m: any) => m.marks > 0).slice(0, 4) : []; };
  /** Prints every tab, not only the open one. */
  print() { this.printing.set(true); setTimeout(() => { window.print(); this.printing.set(false); }, 50); }
}
