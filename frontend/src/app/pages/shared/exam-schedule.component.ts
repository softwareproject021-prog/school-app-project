import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errText } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { Toast } from '../../core/toast.service';
import { ClassPipe, SUBJECTS } from '../../core/format';
import { isoToday } from '../../core/dates';
import { NotifyButtonComponent } from './notify-button.component';

const clock = (hhmm: string, add = 0) => { const [h, m] = hhmm.split(':').map(Number); const t = (h * 60 + m + add) % 1440; const hh = Math.floor(t / 60), mm = t % 60; return `${hh % 12 || 12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`; };

@Component({
  selector: 'app-exam-schedule', standalone: true, imports: [FormsModule, ClassPipe, NotifyButtonComponent],
  styles: [`.tabs{display:flex;gap:6px;border-bottom:1px solid var(--line);margin:0 0 12px}.tabs button{border:0;background:none;padding:10px 16px;font:600 14px var(--body);color:var(--muted);cursor:pointer;border-bottom:3px solid transparent;margin-bottom:-1px}.tabs button.on{color:var(--brand);border-bottom-color:var(--brand)}.xcls{border:1px solid var(--line);border-radius:10px;padding:8px 12px;display:flex;flex-wrap:wrap;gap:6px 16px}.xcls legend{font-weight:600;padding:0 6px}.xform{grid-template-columns:1fr}.xform .xcls .xchk{display:inline-flex;flex-direction:row;align-items:center;gap:6px;font-size:14px;font-weight:600;color:var(--ink);text-transform:none;letter-spacing:0;white-space:nowrap}.xchk input{width:auto}.nx{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.nx .big{font:700 22px var(--mono)}.fgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:10px}`],
  template: `
  <div class="head"><div><h1>Examinations</h1><p class="sub">{{ canEdit ? 'Set which class writes which subject, and when. Parents and teachers see it here.' : 'Dates and times of the examinations.' }}</p></div></div>
  @if (canEdit) { <div class="tabs" role="tablist"><button type="button" role="tab" [class.on]="tab() === 'manage'" [attr.aria-selected]="tab() === 'manage'" (click)="tab.set('manage')">Manage Examinations</button><button type="button" role="tab" [class.on]="tab() === 'paper'" [attr.aria-selected]="tab() === 'paper'" (click)="tab.set('paper')">Add a Paper</button></div> }
  <div class="stack">
    @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
    @if (canEdit && tab() === 'manage') {
      <section class="panel"><div class="ph"><h2>{{ xEdit() ? 'Edit examination' : 'Create Examination' }}</h2></div>
        <form class="form xform" (ngSubmit)="saveExam()">
          <div class="fgrid">
            <label>Examination name<input type="text" name="xn" [(ngModel)]="x.name" maxlength="80" placeholder="e.g. Mid-Term Examination"></label>
            <label>Academic year<select name="xy" [(ngModel)]="x.academicYear">@for (y of years(); track y) { <option [value]="y">{{ y }}</option> }</select></label>
            <label>Examination type<select name="xt" [(ngModel)]="x.type">@for (t of types(); track t) { <option [value]="t">{{ t }}</option> }</select></label>
            <label>Start date<input type="date" name="xs" [(ngModel)]="x.startDate"></label>
            <label>End date<input type="date" name="xe" [(ngModel)]="x.endDate"></label>
            <label>Status<select name="xa" [(ngModel)]="x.active"><option [ngValue]="true">Active</option><option [ngValue]="false">Inactive</option></select></label></div>
          <fieldset class="xcls"><legend>Applicable classes</legend>
            <label class="xchk"><input type="checkbox" [checked]="allPicked()" (change)="pickAll($any($event.target).checked)"> <b>All classes</b></label>
            @for (c of classes(); track c.code) { <label class="xchk"><input type="checkbox" [checked]="x.classes.includes(c.code)" (change)="pick(c.code, $any($event.target).checked)"> {{ c.code | cls }}</label> }</fieldset>
          <label>Description / instructions (optional)<textarea name="xd" [(ngModel)]="x.description" rows="2" maxlength="400" placeholder="e.g. Bring your hall ticket"></textarea></label>
          <div class="bar" style="margin:0"><button class="btn pri" type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : xEdit() ? 'Save changes' : 'Create Examination' }}</button>@if (xEdit()) { <button class="btn" type="button" (click)="resetExam()">Cancel</button> }</div>
        </form></section>
      <section class="panel"><div class="ph"><h2>Existing Examinations</h2></div>
        <div class="tw"><table><thead><tr><th>#</th><th>Name</th><th>Type</th><th>Academic year</th><th>Classes</th><th>Start</th><th>End</th><th>Status</th><th></th></tr></thead><tbody>
          @for (e of allExams(); track e.code; let i = $index) {
            <tr><td>{{ i + 1 }}</td><td><b>{{ e.name }}</b></td><td>{{ e.type }}</td><td>{{ e.academicYear }}</td><td>{{ e.allClasses ? 'All classes' : classText(e.classes) }}</td><td>{{ e.startDate ? dateText(e.startDate) : '–' }}</td><td>{{ e.endDate ? dateText(e.endDate) : '–' }}</td>
              <td><span class="pill" [class.good]="e.active">{{ e.active ? 'Active' : 'Inactive' }}</span></td>
              <td>@if (e.custom) { <app-notify-button path="/exam" [body]="{ exam: e.code }" label="Notify parents and staff" [small]="true" /> <button class="btn sm" type="button" (click)="editExam(e)" [attr.aria-label]="'Edit ' + e.name">Edit</button>
                @if (xConfirm() === e.code) { <button class="btn sm danger" type="button" (click)="deleteExam(e)">Confirm</button> } @else { <button class="btn sm" type="button" (click)="xConfirm.set(e.code)" [attr.aria-label]="'Delete ' + e.name">Delete</button> } } @else { <span class="muted" style="font-size:12px">Built in</span> }</td></tr> }
        </tbody></table></div></section>
    }
    @if (!canEdit || tab() === 'paper') {
    @if (next(); as n) { <section class="panel"><div class="nx"><span class="pill good">Next exam</span><b class="big">{{ n.subject }}</b><span>{{ n.examName }}{{ staff ? ' · Class ' + (n.classCode | cls) : '' }}</span><span class="muted">{{ dateText(n.date) }} · {{ clock(n.startTime) }}</span></div></section> }
    <section class="panel">
      <div class="bar" style="margin:0 0 8px">
        <select [(ngModel)]="exam" (change)="load()" aria-label="Examination"><option value="">All examinations</option>@for (e of exams(); track e.code) { <option [value]="e.code">{{ e.name }}</option> }</select>
        @if (staff) { <select [(ngModel)]="classCode" (change)="load()" aria-label="Class"><option value="">All classes</option>@for (c of classes(); track c.code) { <option [value]="c.code">Class {{ c.code | cls }}</option> }</select> }
      </div>
      @for (g of groups(); track g.name) {
        <h2 style="margin:14px 0 4px">{{ g.name }}</h2>
        <div class="tw"><table><thead><tr><th>Date</th><th>Time</th>@if (staff) { <th>Class</th> }<th>Subject</th><th>Note</th><th>Status</th>@if (canEdit) { <th></th> }</tr></thead><tbody>
          @for (p of g.items; track p.id) {
            <tr><td>{{ dateText(p.date) }}</td><td class="mono">{{ clock(p.startTime) }} – {{ clock(p.startTime, p.minutes) }}</td>@if (staff) { <td>{{ p.classCode | cls }}</td> }<td><b>{{ p.subject }}</b></td><td>{{ p.note }}</td>
              <td><span class="pill" [class.good]="p.date > today" [class.warn]="p.date === today">{{ p.date > today ? 'Upcoming' : p.date === today ? 'Today' : 'Done' }}</span></td>
              @if (canEdit) { <td><button class="btn sm" type="button" (click)="startEdit(p)" [attr.aria-label]="'Edit ' + p.subject">Edit</button>
                @if (confirmId() === p.id) { <button class="btn sm danger" type="button" (click)="remove(p)">Confirm</button> } @else { <button class="btn sm" type="button" (click)="confirmId.set(p.id)">Remove</button> }</td> }</tr> }
        </tbody></table></div>
      } @empty { @if (loaded()) { <div class="empty">{{ canEdit ? 'No examination papers scheduled yet. Add the first one below.' : 'No examination has been scheduled yet.' }}</div> } }
    </section>
    @if (canEdit) {
      <section class="panel"><div class="ph"><h2>{{ editId() ? 'Edit paper' : 'Add a paper' }}</h2></div>
        <form class="form" (ngSubmit)="save()">
          <div class="fgrid">
            <label>Examination<select name="ex" [(ngModel)]="f.exam">@for (e of exams(); track e.code) { <option [value]="e.code">{{ e.name }}</option> }</select></label>
            <label>Class<select name="cl" [(ngModel)]="f.classCode">@for (c of classes(); track c.code) { <option [value]="c.code">{{ c.code | cls }}</option> }</select></label>
            <label>Subject<input type="text" name="su" [(ngModel)]="f.subject" list="ex-subjects" maxlength="40"></label>
            <label>Date<input type="date" name="da" [(ngModel)]="f.date"></label>
            <label>Start time<input type="time" name="st" [(ngModel)]="f.startTime"></label>
            <label>Minutes<input type="number" name="mi" [(ngModel)]="f.minutes" min="15" max="480"></label></div>
          <datalist id="ex-subjects">@for (s of subjectList; track s) { <option [value]="s"></option> }</datalist>
          <label>Note (optional)<input type="text" name="no" [(ngModel)]="f.note" maxlength="120" placeholder="e.g. Bring geometry box"></label>
          <div class="bar" style="margin:0"><button class="btn pri" type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : editId() ? 'Save changes' : 'Add paper' }}</button>@if (editId()) { <button class="btn" type="button" (click)="reset()">Cancel</button> }</div>
        </form></section> }
    }
  </div>`,
})
export class ExamScheduleComponent implements OnInit {
  private api = inject(Api); private auth = inject(Auth); private toast = inject(Toast);
  role = this.auth.effectiveRole(); staff = this.role !== 'PARENT'; canEdit = this.role === 'ORG_ADMIN';
  today = isoToday(); clock = clock; subjectList = SUBJECTS;
  exams = signal<any[]>([]); classes = signal<any[]>([]); rows = signal<any[]>([]); loaded = signal(false); error = signal(''); busy = signal(false); confirmId = signal<number | null>(null); editId = signal<number | null>(null);
  tab = signal<'manage' | 'paper'>('manage'); allExams = signal<any[]>([]); types = signal<string[]>([]); xEdit = signal<string | null>(null); xConfirm = signal<string | null>(null);
  x: any = this.blankExam();
  exam = ''; classCode = '';
  f: any = { exam: 'QUARTERLY', classCode: '', subject: '', date: '', startTime: '09:30', minutes: 120, note: '' };
  groups = computed(() => { const m = new Map<string, any[]>(); for (const r of this.rows()) { if (!m.has(r.examName)) m.set(r.examName, []); m.get(r.examName)!.push(r); } return [...m].map(([name, items]) => ({ name, items })); });
  next = computed(() => this.rows().filter(r => r.date >= this.today).sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))[0] ?? null);
  dateText(iso: string) { return new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
  blankExam() { const y = new Date().getFullYear(), m = new Date().getMonth() >= 5 ? y : y - 1; return { name: '', type: 'Unit Test', academicYear: `${m}-${String((m + 1) % 100).padStart(2, '0')}`, classes: [] as string[], startDate: '', endDate: '', description: '', active: true }; }
  years() { const y = new Date().getFullYear(); const l: string[] = []; for (let a = y - 1; a <= y + 1; a++) l.push(`${a}-${String((a + 1) % 100).padStart(2, '0')}`); if (!l.includes(this.x.academicYear)) l.unshift(this.x.academicYear); return l; }
  allPicked() { return this.classes().length > 0 && this.classes().every(c => this.x.classes.includes(c.code)); }
  pickAll(on: boolean) { this.x = { ...this.x, classes: on ? this.classes().map(c => c.code) : [] }; }
  pick(code: string, on: boolean) { const s = new Set<string>(this.x.classes); on ? s.add(code) : s.delete(code); this.x = { ...this.x, classes: [...s] }; }
  classText(l: string[]) { return l.join(', '); }
  loadExams() { this.api.get<any>('/examinations').subscribe({ next: r => { this.allExams.set(r.exams); this.types.set(r.types); }, error: e => this.error.set(errText(e)) }); }
  resetExam() { this.xEdit.set(null); this.x = this.blankExam(); }
  editExam(e: any) { this.xEdit.set(e.code); this.x = { name: e.name, type: e.type, academicYear: e.academicYear, classes: [...e.classes], startDate: e.startDate, endDate: e.endDate, description: e.description, active: e.active }; window.scrollTo({ top: 0, behavior: 'smooth' }); }
  saveExam() {
    this.error.set(''); this.busy.set(true); const code = this.xEdit();
    const call = code ? this.api.put<any>('/examinations/' + code, this.x) : this.api.post<any>('/examinations', this.x);
    call.subscribe({ next: () => { this.busy.set(false); this.toast.show(code ? 'Examination updated' : 'Examination created'); this.resetExam(); this.loadExams(); this.refreshExams(); }, error: e => { this.busy.set(false); this.error.set(errText(e)); } });
  }
  deleteExam(e: any) { this.api.delete('/examinations/' + e.code).subscribe({ next: () => { this.xConfirm.set(null); this.toast.show('Examination deleted'); this.loadExams(); this.refreshExams(); }, error: er => { this.xConfirm.set(null); this.error.set(errText(er)); } }); }
  refreshExams() { this.api.get<any>('/exams').subscribe(r => this.exams.set(r.exams)); }
  ngOnInit() {
    if (this.canEdit) this.loadExams(); else this.tab.set('paper');
    this.api.get<any>('/exams').subscribe(r => { this.exams.set(r.exams); this.f.exam = r.exams.find((e: any) => e.code === 'QUARTERLY') ? 'QUARTERLY' : r.exams[0]?.code; });
    if (this.staff) this.api.get<any[]>('/school/classes').subscribe(c => { this.classes.set(c); this.f.classCode = c[0]?.code ?? ''; });
    this.load();
  }
  load() {
    this.error.set('');
    const q: any = {}; if (this.exam) q.exam = this.exam; if (this.staff && this.classCode) q.classCode = this.classCode;
    this.api.get<any[]>('/exam-schedule', q).subscribe({ next: r => { this.rows.set(r); this.loaded.set(true); }, error: e => { this.loaded.set(true); this.error.set(errText(e)); } });
  }
  reset() { this.editId.set(null); this.f = { ...this.f, subject: '', note: '' }; }
  startEdit(p: any) { this.editId.set(p.id); this.f = { exam: p.exam, classCode: p.classCode, subject: p.subject, date: p.date, startTime: p.startTime, minutes: p.minutes, note: p.note }; window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }
  save() {
    this.error.set(''); this.busy.set(true);
    const id = this.editId(), call = id ? this.api.put<any>('/exam-schedule/' + id, this.f) : this.api.post<any>('/exam-schedule', this.f);
    call.subscribe({ next: () => { this.busy.set(false); this.toast.show(id ? 'Paper updated' : 'Paper added'); this.reset(); this.load(); }, error: e => { this.busy.set(false); this.error.set(errText(e)); } });
  }
  remove(p: any) { this.api.delete('/exam-schedule/' + p.id).subscribe({ next: () => { this.confirmId.set(null); this.toast.show('Paper removed'); this.load(); }, error: e => this.toast.show(errText(e)) }); }
}
