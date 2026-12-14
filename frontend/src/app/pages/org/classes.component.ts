import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Api, errText } from '../../core/api.service';
import { Toast } from '../../core/toast.service';
import { ClassPipe, InrPipe } from '../../core/format';
import { ClassFeeDialogComponent } from './class-fee-dialog.component';

@Component({
  selector: 'app-classes', standalone: true, imports: [ClassPipe, InrPipe, FormsModule, ClassFeeDialogComponent],
  template: `
  <div class="head"><div><h1>Classes</h1><p class="sub">{{ rows().length }} {{ rows().length === 1 ? 'class' : 'classes' }}. Add each class, then invite teachers and students.</p></div>
    <button class="btn acc" (click)="showForm.set(!showForm())">{{ showForm() ? 'Close form' : '+ Add class' }}</button></div>
  <div class="stack">
  @if (showForm()) {
    <section class="panel"><div class="ph"><h2>Add a class</h2></div>
      <form class="form" (ngSubmit)="add()">
        <label>Class<select name="grade" [(ngModel)]="f.grade">@for (g of grades; track g) { <option [ngValue]="g">{{ g }}</option> }</select></label>
        <label>Section *<input type="text" name="section" [ngModel]="f.section" (ngModelChange)="setSection($event)" maxlength="2" required placeholder="e.g. A"></label>
        @if (!sectionOk()) { <div class="err" style="grid-column:1/-1">Enter a section of 1 or 2 letters or numbers, for example A.</div> }
        <label>Room<input type="text" name="room" [(ngModel)]="f.room" placeholder="Optional, e.g. Room 12"></label>
        <label>Class teacher<select name="classTeacherId" [(ngModel)]="f.classTeacherId"><option [ngValue]="null">Decide later</option>@for (t of teachers(); track t.id) { <option [ngValue]="t.id">{{ t.name }} ({{ t.subject }})</option> }</select></label>
        <div><button class="btn pri" type="submit" [disabled]="!sectionOk()">Add class</button></div></form>
      @if (error()) { <div class="err" style="margin-top:10px">{{ error() }}</div> }
    </section> }
  @if (rows().length === 0) {
    <section class="panel"><div class="empty">No classes yet. Click <b>+ Add class</b> to create your first one, for example Class 8, Section A.</div></section>
  } @else {
  @if (editCode(); as code) {
    <section class="panel"><div class="ph"><h2>Edit class {{ code | cls }}</h2></div>
      <form class="form" (ngSubmit)="saveEdit()">
        <label>Room<input type="text" name="room" [(ngModel)]="ef.room" placeholder="e.g. Room 12"></label>
        <label>Class teacher<select name="classTeacherId" [(ngModel)]="ef.classTeacherId"><option [ngValue]="null">Not assigned</option>@for (t of teachers(); track t.id) { <option [ngValue]="t.id">{{ t.name }} ({{ t.subject }})</option> }</select></label>
        <label>Online class link<input type="url" name="onlineLink" [(ngModel)]="ef.onlineLink" placeholder="https://meet.google.com/..."></label>
        <label>Online class timing<input type="text" name="onlineTime" [(ngModel)]="ef.onlineTime" maxlength="60" placeholder="e.g. Mon-Fri 5:00 PM"></label>
        <p class="muted" style="grid-column:1/-1;margin:0;font-size:12px">Leave the link empty if this class has no online class. Teachers, students and parents see a Join button.</p>
        <div><button class="btn pri" type="submit">Save changes</button> <button class="btn" type="button" (click)="editCode.set(null)">Cancel</button></div></form>
      @if (error()) { <div class="err" style="margin-top:10px">{{ error() }}</div> }
    </section> }
  <section class="panel">
    <div class="cl-sum"><span><b>{{ rows().length }}</b> classes</span><span><b>{{ totalStudents() }}</b> students</span><span>Attendance taken today in <b>{{ takenCount() }}</b> of {{ rows().length }} classes</span></div>
    <div class="tw"><table class="cl-t"><thead><tr><th>Class</th><th>Room</th><th>Class teacher</th><th class="n">Students</th><th>Attendance today</th><th>Online class</th><th>Actions</th></tr></thead><tbody>
    @for (c of rows(); track c.code) {
      <tr><td><b>{{ c.code | cls }}</b></td><td class="mono">{{ roomOf(c.code) || '—' }}</td><td>@if (teacherOf(c.code); as tn) { {{ tn }} } @else { <span class="muted">Not assigned</span> }</td>
        <td class="n">{{ c.strength }}</td>
        <td>@if (c.submitted) { <span class="pill good">Taken</span> <span class="muted cl-pa">{{ c.present }} present · {{ c.absent }} absent</span> } @else { <span class="pill warn">Not taken yet</span> }</td>
        <td>@if (online(c.code); as o) { <a class="btn sm acc" [href]="o.onlineLink" target="_blank" rel="noopener noreferrer">Join</a> @if (o.onlineTime) { <span class="muted cl-pa"> {{ o.onlineTime }}</span> } } @else { <span class="muted">Not set</span> }</td>
        <td><div class="cl-acts"><button class="btn sm" (click)="go('/students', c.code)" [attr.aria-label]="'Students of class ' + c.code">Students</button><button class="btn sm" (click)="go('/timetable', c.code)" [attr.aria-label]="'Timetable of class ' + c.code">Timetable</button><button class="btn sm" (click)="openFee(c.code, true)" [attr.aria-label]="'Fee structure of class ' + c.code">₹ Fees</button><button class="btn sm" (click)="edit(c.code)" [attr.aria-label]="'Edit class ' + c.code">Edit</button><button class="btn sm danger" (click)="askRemove(c)" [attr.aria-label]="'Remove class ' + c.code">Remove</button></div></td></tr> }
  </tbody></table></div></section> }
  @if (removeAsk(); as r) {
    <div class="cfm-bg" (click)="removeAsk.set(null)"><div class="cfm" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
      <button class="cfm-x" type="button" (click)="removeAsk.set(null)" aria-label="Close">×</button>
      @if (r.strength === 0) {
        <h2>Remove class {{ r.code | cls }}?</h2><p class="muted">This class has no students. Removing it also clears its timetable. This cannot be undone.</p>
        <div class="cfm-row"><button class="btn" type="button" (click)="removeAsk.set(null)">Cancel</button><button class="btn danger" type="button" (click)="remove(r.code)">Yes, remove class</button></div>
      } @else {
        <h2>Class {{ r.code | cls }} has {{ r.strength }} {{ r.strength === 1 ? 'student' : 'students' }}</h2>
        <p class="muted">A class can be removed only when it has no students, so no student is left without a class. Move the students to another class (Edit student), or remove them, then come back and remove this class.</p>
        <div class="cfm-row"><button class="btn" type="button" (click)="removeAsk.set(null)">Close</button><button class="btn pri" type="button" (click)="removeAsk.set(null); go('/students', r.code)">View students</button></div>
      } </div></div> }
  @if (step() === 1) {
    <div class="cfm-bg" (click)="closeFlow()"><div class="cfm" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
      <button class="cfm-x" type="button" (click)="closeFlow()" aria-label="Close">×</button>
      <div class="cfm-ok">✓</div><h2>Class {{ newCode() | cls }} created successfully</h2><p class="muted">Next, set the fee structure so every student added to this class gets the right fees.</p>
      <button class="btn pri cfm-w" type="button" (click)="openFee(newCode())">₹ Set fee structure</button>
      <button class="cfm-skip" type="button" (click)="closeFlow()">Skip for now</button>
    </div></div> }
  @if (step() === 2) {
    <app-class-fee-dialog [code]="newCode()" [classes]="feeClasses()" (saved)="feeSaved($event)" (closed)="feeClosed()" />
  }
  @if (step() === 3) {
    <div class="cfm-bg" (click)="closeFlow()"><div class="cfm" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
      <button class="cfm-x" type="button" (click)="closeFlow()" aria-label="Close">×</button>
      <div class="cfm-ok">✓</div><h2>Class {{ newCode() | cls }} setup completed</h2><p class="muted">Fee details have been saved</p>
      <dl class="cfm-s"><div><dt>Class</dt><dd>{{ newCode() | cls }}</dd></div><div><dt>₹ Fee structure</dt><dd class="g">Configured · {{ result()?.total | inr }}</dd></div>
        <div><dt>Students</dt><dd>{{ result()?.updated ? result().updated + ' students got this fee' : 'Not added yet' }}</dd></div></dl>
      <div class="cfm-row"><button class="btn" (click)="viewClass()">View class</button><button class="btn pri" (click)="addStudents()">Add students</button><button class="btn" (click)="another()">Add another class</button></div>
    </div></div> }
  </div>`,
  styles: [`.cl-sum{display:flex;gap:18px;flex-wrap:wrap;padding:4px 4px 12px;color:var(--muted,#64748b);font-size:14px}.cl-sum b{color:inherit;font-size:16px}.cl-t td{padding-top:11px;padding-bottom:11px}.cl-acts{display:flex;gap:6px;flex-wrap:wrap}.cl-pa{font-size:12px;margin-left:4px}.cfm-bg{position:fixed;inset:0;background:rgba(15,23,42,.5);display:flex;align-items:center;justify-content:center;z-index:300;padding:16px}.cfm{position:relative;background:var(--card,#fff);color:inherit;border-radius:14px;padding:26px;width:100%;max-width:420px;max-height:92vh;overflow:auto;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.3)}.cfm h2{margin:6px 0 4px;font-size:19px}.cfm-x{position:absolute;top:8px;right:12px;border:0;background:none;font-size:24px;cursor:pointer;color:inherit}.cfm-ok{width:52px;height:52px;border-radius:50%;background:#16a34a;color:#fff;font-size:28px;display:flex;align-items:center;justify-content:center;margin:0 auto 8px}.cfm-w{display:block;width:100%;margin-top:10px}.cfm-skip{border:0;background:none;color:#2563eb;margin-top:14px;cursor:pointer;text-decoration:underline}.cfm-f{text-align:left;display:grid;gap:10px;margin-top:14px}.cfm-f label{display:grid;gap:4px;font-size:13px}.cfm-note{background:#eff6ff;color:#1e40af;border-radius:8px;padding:8px 10px;font-size:12px;margin:0}.cfm-btns{display:flex;justify-content:space-between;gap:10px}.cfm-btns .btn{flex:1}.cfm-s{margin:14px 0 4px;text-align:left;border-top:1px dashed var(--line,#cbd5e1)}.cfm-s div{display:flex;justify-content:space-between;gap:10px;padding:9px 2px;border-bottom:1px dashed var(--line,#cbd5e1);font-size:14px}.cfm-s dt{color:var(--muted,#64748b)}.cfm-s dd{margin:0;font-weight:700;text-align:right}.cfm-s .g{color:#15803d}.cfm-row{display:flex;gap:8px;margin-top:14px}.cfm-row .btn{flex:1;padding-left:6px;padding-right:6px}`],
})
export class ClassesComponent implements OnInit {
  private api = inject(Api); private router = inject(Router); private toast = inject(Toast);
  removeAsk = signal<any>(null);
  totalStudents = () => this.rows().reduce((n, c) => n + (c.strength || 0), 0);
  takenCount = () => this.rows().filter(c => c.submitted).length;
  askRemove(c: any) { this.removeAsk.set(c); }
  step = signal(0); newCode = signal(''); feeClasses = signal<any[]>([]); result = signal<any>(null); private fromTable = false;
  /** Opens the fee structure window of a class (right after it is created, or from the Fee structure button). */
  openFee(code: string, fromTable = false) {
    this.fromTable = fromTable; this.newCode.set(code);
    this.api.get<any>('/fees/structure').subscribe(r => { this.feeClasses.set(r.classes || []); this.step.set(2); });
  }
  feeSaved(r: any) {
    this.result.set(r); this.load();
    if (this.fromTable) { this.toast.show('Fee structure saved for class ' + this.newCode() + (r.updated ? ' · ' + r.updated + ' students updated' : '')); this.step.set(0); } else this.step.set(3);
  }
  feeClosed() { this.step.set(0); }
  viewClass() { this.step.set(0); window.scrollTo(0, 0); }
  closeFlow() { this.step.set(0); this.error.set(''); }
  addStudents() { const c = this.newCode(); this.step.set(0); this.go('/students', c); }
  another() { this.step.set(0); this.showForm.set(true); window.scrollTo(0, 0); }
  rows = signal<any[]>([]); rooms = signal<any[]>([]); teachers = signal<any[]>([]); showForm = signal(false); error = signal('');
  editCode = signal<string | null>(null); confirmRemove = signal<string | null>(null);
  ef: any = { room: '', classTeacherId: null, onlineLink: '', onlineTime: '' };
  online = (code: string) => { const c = this.rooms().find(r => r.code === code); return c?.onlineLink ? c : null; };
  grades = Array.from({ length: 12 }, (_, i) => i + 1);
  f: any = { grade: 8, section: 'A', room: '', classTeacherId: null };
  roomOf = (code: string) => this.rooms().find(r => r.code === code)?.room ?? '';
  teacherOf = (code: string) => { const id = this.rooms().find(r => r.code === code)?.classTeacherId; return id == null ? '' : this.teachers().find(t => t.id === id)?.name ?? ''; };
  edit(code: string) {
    const c = this.rooms().find(r => r.code === code);
    this.ef = { room: c?.room ?? '', classTeacherId: c?.classTeacherId ?? null, onlineLink: c?.onlineLink ?? '', onlineTime: c?.onlineTime ?? '' };
    this.error.set(''); this.editCode.set(code); window.scrollTo(0, 0);
  }
  saveEdit() {
    const code = this.editCode(); if (!code) return;
    this.error.set('');
    const link = (this.ef.onlineLink || '').trim();
    if (link && !/^https?:\/\/\S+$/i.test(link)) { this.error.set('Enter the full online class link, starting with https://'); return; }
    this.api.put('/school/classes/' + code, { room: this.ef.room, classTeacherId: this.ef.classTeacherId }).subscribe({
      next: () => this.api.put('/school/classes/' + code + '/online', { link, time: this.ef.onlineTime }).subscribe({ next: () => { this.toast.show('Class ' + code + ' updated'); this.editCode.set(null); this.load(); }, error: e => this.error.set(errText(e)) }),
      error: e => this.error.set(errText(e)) });
  }
  ngOnInit() { this.load(); this.api.get<any[]>('/school/teachers').subscribe(t => this.teachers.set(t)); }
  load() { this.api.get<any[]>('/school/class-today').subscribe(d => this.rows.set(d)); this.api.get<any[]>('/school/classes').subscribe(c => this.rooms.set(c)); }
  setSection(v: string) { this.f.section = (v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2); }
  sectionOk() { return /^[A-Z0-9]{1,2}$/.test((this.f.section || '').trim().toUpperCase()); }
  nextSection() {
    const used = new Set((this.rooms() || []).filter((c: any) => +c.grade === +this.f.grade).map((c: any) => String(c.section || '').toUpperCase()));
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!used.has(ch)) return ch;
    return 'A';
  }
  add() {
    this.error.set('');
    if (!this.sectionOk()) { this.error.set('Section must be 1 or 2 letters or numbers, for example A.'); return; }
    this.f.section = this.f.section.trim().toUpperCase();
    this.api.post('/school/classes', this.f).subscribe({ next: () => { const code = this.f.grade + this.f.section.toUpperCase(); this.toast.show('Class ' + code + ' added'); this.showForm.set(false); this.load(); this.newCode.set(code); this.fromTable = false; this.step.set(1); this.f = { ...this.f, room: '', classTeacherId: null }; this.load(); setTimeout(() => this.f.section = this.nextSection(), 400); }, error: e => this.error.set(errText(e)) });
  }
  remove(code: string) { this.api.delete('/school/classes/' + code).subscribe({ next: () => { this.toast.show('Class removed'); this.removeAsk.set(null); this.load(); }, error: e => { this.removeAsk.set(null); this.toast.show(errText(e), 6000); } }); }
  go(path: string, code: string) { this.router.navigate([path], { queryParams: { classCode: code } }); }
}
