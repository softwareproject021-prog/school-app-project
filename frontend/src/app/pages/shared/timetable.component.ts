import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Api, errText } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { ClassPipe, DAYS, MAX_PERIODS, PERIODS, periodRange, periodTime, todayIdx, BREAK_RANGE, LUNCH_RANGE } from '../../core/format';

@Component({
  selector: 'app-timetable', standalone: true, imports: [FormsModule, ClassPipe],
  styles: [`
    .tabs2{display:flex;gap:6px;margin-bottom:10px}.tabs2 button{flex:1;font:inherit;font-weight:700;font-size:13px;padding:8px 4px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:#0b2a7a;cursor:pointer}
    .tabs2 button.on{background:#0b3fb8;color:#fff;border-color:#0b3fb8}
    .dchips{display:flex;gap:6px;margin:0 0 10px;overflow-x:auto}.dchips button{flex:1;min-width:46px;font:inherit;font-weight:700;font-size:13px;padding:7px 0;border-radius:10px;border:1px solid var(--line);background:var(--surface);cursor:pointer;color:inherit}
    .dchips button.on{background:#0b3fb8;color:#fff;border-color:#0b3fb8}.dchips button.td{box-shadow:inset 0 -3px 0 #f59e0b}
    .pc{display:grid;grid-template-columns:96px 1fr auto;gap:8px;align-items:stretch;margin-bottom:8px}.pc.ro{grid-template-columns:96px 1fr}
    .pc .pt{background:var(--sunk);border-radius:10px;padding:7px 8px;font-size:12px}.pc .pt b{display:block;font-size:13px}.pc .pt span,.t.mono{white-space:pre-line;font-size:11.5px}
    .pc .ps{border-radius:10px;padding:8px 11px;min-width:0}.pc .ps b{display:block;font-size:14px}.pc .ps span{font-size:12.5px;color:#475569}
    .pc .ps.free{background:var(--sunk)!important;color:var(--muted)}.pc .ps.sub{outline:2px solid #f59e0b}
    .pc .pe{border:1px solid var(--line);background:var(--surface);border-radius:10px;padding:0 12px;font-size:18px;cursor:pointer;color:#0b3fb8}
    .brk{background:#fef3c7;border-radius:10px;text-align:center;padding:6px;font-size:12.5px;font-weight:700;margin:0 0 8px;color:#854d0e}
    .ov2{position:fixed;inset:0;z-index:60;background:rgb(10 20 45/.55);display:flex;align-items:flex-end;justify-content:center}
    .sh2{width:min(460px,100%);background:var(--surface);border-radius:20px 20px 0 0;border-top:3px solid #0b3fb8;padding:16px;display:grid;gap:10px}.sh2 h2{margin:0;font-size:17px}
  `],
  template: `
  <div class="head"><div><h1>Timetable</h1><p class="sub">Substitute periods are marked “sub”.{{ canEditAny() ? ' The principal and the class teacher can change a period with the pencil.' : '' }}</p></div>
    @if (canEdit() && week()) { <button class="btn" [class.pri]="!edit()" (click)="edit.set(!edit())">{{ edit() ? 'Done editing' : 'Edit timetable' }}</button> }</div>
  @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
  <section class="panel">
    @if (role === 'ORG_ADMIN') {
      <div class="bar"><select [(ngModel)]="mode" (change)="load()" aria-label="View"><option value="class">By class</option><option value="teacher">By teacher</option></select>
        @if (mode === 'class') { <select [(ngModel)]="classCode" (change)="load()" aria-label="Class">@for (c of classes(); track c.code) { <option [value]="c.code">Class {{ c.code | cls }}</option> }</select> }
        @else { <select [(ngModel)]="teacherId" (change)="load()" aria-label="Teacher">@for (t of teachers(); track t.id) { <option [ngValue]="t.id">{{ t.name }} ({{ t.subject }})</option> }</select> }</div>
    } @else if (role === 'TEACHER' && editable().length) {
      <div class="bar"><select [(ngModel)]="mode" (change)="edit.set(false); load()" aria-label="View"><option value="teacher">My periods</option><option value="class">My class timetable (class teacher)</option></select>
        @if (mode === 'class') { <select [(ngModel)]="classCode" (change)="load()" aria-label="Class">@for (c of editable(); track c) { <option [value]="c">Class {{ c | cls }}</option> }</select> }</div>
    } @else { <p class="muted" style="margin:0 0 12px">{{ role === 'TEACHER' ? 'Your periods for the week, including today\\'s substitute duties.' : 'Your child\\'s class timetable.' }}</p> }
    <div class="tabs2"><button type="button" [class.on]="tab() === 'class'" (click)="tab.set('class'); week.set(false)">Class timetable</button><button type="button" [class.on]="tab() === 'daily'" (click)="tab.set('daily'); week.set(false); edit.set(false)">Daily schedule</button><button type="button" [class.on]="week()" (click)="week.set(!week()); tab.set('class')">Week view</button></div>
    @if (!week()) {
      <div class="dchips" role="tablist" aria-label="Day">@for (d of days; track d; let i = $index) { <button type="button" [class.on]="dayIdx() === i" [class.td]="i === today" (click)="dayIdx.set(i)">{{ d }}</button> }</div>
      @for (p of rows(); track p) {
        @let c = cell(dayIdx(), p);
        <div class="pc" [class.ro]="!(tab() === 'class' && canEdit())">
          <div class="pt"><b>P{{ p + 1 }}</b><span class="mono">{{ range(p) }}</span></div>
          <div class="ps" [class.free]="!c" [class.sub]="c?.substitute" [style.background]="c ? tone(c.subject) : ''">
            @if (c) { @if (byClass()) { <b>{{ c.subject }}{{ c.substitute ? ' · sub' : '' }}</b><span>{{ c.teacherName }}</span> } @else { <b>Class {{ c.classCode | cls }}</b><span>{{ c.subject }}{{ c.substitute ? ' · substitute' : '' }}</span> } }
            @else { <b>Free</b>@if (tab() === 'class' && canEdit()) { <span>Tap the pencil to assign</span> } }
          </div>
          @if (tab() === 'class' && canEdit()) { <button class="pe" type="button" (click)="openSheet(dayIdx(), p)" [attr.aria-label]="'Edit period ' + (p + 1)">✎</button> }
        </div>
        @if (p === 2) { <div class="brk">Break {{ brk }}</div> }
        @if (p === 4) { <div class="brk">Lunch {{ lunch }}</div> }
      }
      @if (tab() === 'class' && canEdit()) { <div class="bar" style="margin:12px 0 0">
        <button class="btn" type="button" (click)="addPeriod()" [disabled]="rows().length >= max">+ Add period</button>
        @if (canRemove()) { <button class="btn" type="button" (click)="removePeriod()">Remove P{{ rows().length }}</button> }
        <span class="muted" style="font-size:13px">Changes are saved as you make them.</span></div> }
    }
    @if (week()) {
    <div class="tw"><table class="tt"><thead><tr><th>Period</th>@for (d of days; track d; let i = $index) { <th>{{ d }}{{ i === today ? ' · today' : '' }}</th> }</tr></thead><tbody>
      @for (p of rows(); track p) {
        <tr><th>P{{ p + 1 }}<div class="t mono">{{ range(p) }}</div></th>
          @for (d of days; track d; let di = $index) {
            @let c = cell(di, p);
            <td [class.today]="di === today" [class.subbed]="c?.substitute">
              @if (edit() && canEdit()) {
                <select class="inl" [ngModel]="c ? c.teacherId : null" (ngModelChange)="setSlot(di, p, $event)" [attr.aria-label]="'Teacher for ' + d + ' period ' + (p + 1)"><option [ngValue]="null">Free</option>@for (t of teachersFor(); track t.id) { <option [ngValue]="t.id">{{ t.name }} · {{ t.subject }}</option> }</select>
              } @else if (c) { @if (byClass()) { <div class="s">{{ c.subject }}{{ c.substitute ? ' · sub' : '' }}</div><div class="t">{{ c.teacherName.replace('Mr. ', '').replace('Mrs. ', '') }}</div> }
                @else { <div class="s">{{ c.classCode | cls }}</div><div class="t">{{ c.subject }}{{ c.substitute ? ' · substitute' : '' }}</div> } }
              @else if (!byClass()) { <span class="muted">Free</span> }
            </td> }
        </tr>
        @if (p === 2) { <tr><td colspan="7" class="muted" style="text-align:center;font-size:12px">Break {{ brk }}</td></tr> }
        @if (p === 4) { <tr><td colspan="7" class="muted" style="text-align:center;font-size:12px">Lunch {{ lunch }}</td></tr> }
      }</tbody></table></div>
    @if (edit() && canEdit()) { <div class="bar" style="margin:12px 0 0">
      <button class="btn" (click)="addPeriod()" [disabled]="rows().length >= max">+ Add period</button>
      @if (canRemove()) { <button class="btn" (click)="removePeriod()">Remove P{{ rows().length }}</button> }
      <span class="muted" style="font-size:13px">Extra periods start 45 minutes after the one before. Up to {{ max }} periods a day.</span></div> }
    }
  </section>
  @if (sheet(); as sh) {
    <div class="ov2" (click)="sheet.set(null)"><div class="sh2" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
      <h2>Edit P{{ sh.period + 1 }} on {{ days[sh.day] }}</h2><div class="muted">Class {{ classCode | cls }}</div>
      <select [(ngModel)]="sheetTeacher" aria-label="Teacher"><option [ngValue]="null">Free</option>@for (t of teachersFor(); track t.id) { <option [ngValue]="t.id">{{ t.name }} · {{ t.subject }}</option> }</select>
      <div class="muted" style="font-size:13px">The subject follows the teacher. Choose Free to clear the period.</div>
      <div class="bar" style="justify-content:flex-end"><button class="btn" type="button" (click)="sheet.set(null)">Cancel</button><button class="btn pri" type="button" (click)="saveSheet()">Save</button></div>
    </div></div>
  }`,
})
export class TimetableComponent implements OnInit {
  private api = inject(Api); private auth = inject(Auth); private route = inject(ActivatedRoute);
  tab = signal<'class' | 'daily'>('class'); week = signal(false); dayIdx = signal(Math.min(todayIdx(), 5)); sheet = signal<{ day: number; period: number } | null>(null); sheetTeacher: number | null = null;
  private PAL = ['#dbeafe', '#dcfce7', '#fce7f3', '#ede9fe', '#fef3c7', '#cffafe', '#ffe4e6', '#e0e7ff'];
  /** The same subject always gets the same soft colour. */
  tone = (subject: string) => { let h = 0; for (const ch of subject || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0; return this.PAL[h % this.PAL.length]; };
  openSheet(day: number, period: number) { this.sheetTeacher = this.cell(day, period)?.teacherId ?? null; this.sheet.set({ day, period }); }
  saveSheet() { const s = this.sheet(); if (!s) return; this.sheet.set(null); this.setSlot(s.day, s.period, this.sheetTeacher); }
  role = this.auth.effectiveRole(); days = DAYS; max = MAX_PERIODS; time = periodTime; range = periodRange; brk = BREAK_RANGE; lunch = LUNCH_RANGE; extra = signal(0); today = todayIdx();
  mode: 'class' | 'teacher' = 'class'; classCode = ''; teacherId: number | null = null;
  /** Primary teachers (Nursery to class 5) are offered only for primary classes, Secondary teachers (6 to 10) only for the rest; teachers without a type are offered everywhere. */
  teachersFor = () => { const g = this.classes().find(x => x.code === this.classCode)?.grade; return this.teachers().filter(t => !t.category || g == null || (t.category === 'PRIMARY') === (g <= 5)); };
  classes = signal<any[]>([]); teachers = signal<any[]>([]); slots = signal<any[]>([]);
  editable = signal<string[]>([]); edit = signal(false); error = signal('');
  byClass = () => this.role === 'PARENT' || (this.mode === 'class' && (this.role === 'ORG_ADMIN' || this.editable().length > 0));
  rows = () => { const hi = this.slots().reduce((m, s) => Math.max(m, s.period + 1), 0); const n = Math.min(MAX_PERIODS, Math.max(PERIODS.length, hi, PERIODS.length + this.extra())); return Array.from({ length: n }, (_, i) => i); };
  addPeriod() { if (this.rows().length < MAX_PERIODS) this.extra.set(this.rows().length - PERIODS.length + 1); }
  canRemove = () => { const n = this.rows().length; return n > PERIODS.length && !this.slots().some(s => s.period === n - 1); };
  removePeriod() { if (this.canRemove()) this.extra.set(this.rows().length - 1 - PERIODS.length); }
  canEditAny = () => this.editable().length > 0;
  canEdit = () => this.byClass() && this.editable().includes(this.classCode);
  setSlot(day: number, period: number, teacherId: number | null) {
    this.error.set('');
    this.api.put<any>('/school/timetable/slot', { classCode: this.classCode, day, period, teacherId }).subscribe({ next: () => this.load(), error: e => { this.error.set(errText(e)); this.load(); } });
  }
  cell(d: number, p: number) { return this.slots().find(s => s.day === d && s.period === p) ?? null; }
  ngOnInit() {
    if (this.role === 'ORG_ADMIN') {
      this.api.get<any[]>('/school/classes').subscribe(c => { this.classes.set(c); this.classCode = this.route.snapshot.queryParamMap.get('classCode') ?? c[0]?.code ?? ''; this.load(); });
      this.api.get<any[]>('/school/teachers').subscribe(t => { this.teachers.set(t); this.teacherId = t[0]?.id ?? null; });
      this.api.get<string[]>('/school/timetable/editable').subscribe(e => this.editable.set(e));
    } else {
      this.mode = this.role === 'TEACHER' ? 'teacher' : 'class';
      if (this.role === 'TEACHER') {
        this.api.get<string[]>('/school/timetable/editable').subscribe(e => { this.editable.set(e); this.classCode = e[0] ?? ''; if (e.length) this.api.get<any[]>('/school/teachers').subscribe(t => this.teachers.set(t)); });
      }
      this.load();
    }
  }
  load() {
    const params = this.role === 'PARENT' ? {} : this.mode === 'class' ? { classCode: this.classCode } : this.role === 'ORG_ADMIN' ? { teacherId: this.teacherId } : {};
    this.api.get<any[]>('/school/timetable', params).subscribe(s => this.slots.set(s));
  }
}
