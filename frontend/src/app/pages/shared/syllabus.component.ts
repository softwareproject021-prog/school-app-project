import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api, errText } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { Toast } from '../../core/toast.service';
import { ClassPipe, SUBJECTS } from '../../core/format';

const LABEL: Record<string, string> = { TODO: 'Not started', DOING: 'In progress', DONE: 'Completed' };

@Component({
  selector: 'app-syllabus', standalone: true, imports: [FormsModule, ClassPipe, NgTemplateOutlet],
  styles: [`.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
    .hd h2{margin:0 0 8px;font-size:18px}.two{display:flex;flex-wrap:wrap;gap:8px 22px;align-items:center;font-size:15px}.good2{color:#15803d}.warn2{color:#b45309}
    .pb{display:block;height:8px;border-radius:99px;background:var(--line);overflow:hidden;margin:6px 0 4px}.pb.big{height:12px;margin-top:10px}.pb i{display:block;height:100%;background:#0b2a7a;border-radius:99px}.pb i.full{background:var(--good,#1f9d63)}
    .sl{display:grid;gap:0;border:1px solid var(--line);border-radius:12px;overflow:hidden}
    .slh,.slr{display:grid;grid-template-columns:minmax(110px,170px) 1fr 120px;gap:14px;align-items:center;padding:11px 14px}
    .slh{background:var(--sunk);font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
    .slr{border:0;border-top:1px solid var(--line);background:var(--surface);color:inherit;font:inherit;text-align:left;cursor:pointer;width:100%}.slr:hover,.slr:focus-visible{background:var(--sunk);outline:none}
    .slr{border-left:5px solid transparent}.slh{padding-left:19px}.dot{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:9px;vertical-align:baseline}.dot.big{width:14px;height:14px;margin-right:10px}
    .sn{font-weight:700}.sb{display:flex;align-items:center;gap:10px}.sb .pb{flex:1;margin:0}.sb b{min-width:42px;text-align:right}
    @media (max-width:640px){.slh{display:none}.slr{grid-template-columns:1fr auto;grid-template-areas:"n s" "b b"}.slr .sn{grid-area:n}.slr .pill{grid-area:s;justify-self:end}.slr .sb{grid-area:b}}
    .sh{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
    .tp{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line);flex-wrap:wrap}.tp .t{flex:1;min-width:180px}.tp .t b{font-weight:600}.tp .t span{display:block;font-size:12px;color:var(--muted)}
    .st{display:inline-flex;border:1px solid var(--line);border-radius:99px;overflow:hidden}.st button{border:0;background:var(--surface);color:var(--ink);padding:6px 11px;font-weight:600;font-size:13px;cursor:pointer}
    .st button.on.TODO{background:var(--line)}.st button.on.DOING{background:var(--warn-soft,#fff1d6);color:var(--warn,#a86400)}.st button.on.DONE{background:var(--good,#1f9d63);color:#fff}`],
  template: `
  <div class="head"><div><h1>Syllabus</h1><p class="sub">{{ staff ? 'Add the topics of each subject and update how far they have been taught. Any teacher can update any class.' : 'What your child\\'s class is learning, and how far each subject has been taught.' }}</p></div></div>
  <div class="stack">
    @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
    @if (!open()) {
      <section class="panel hd"><h2>All subjects' syllabus &amp; status</h2>
        @if (rows().length) { <div class="two"><span class="good2"><b>Completed</b> ({{ donePct() }}%)</span><span class="warn2"><b>Not completed</b> ({{ 100 - donePct() }}%)</span><span class="muted">{{ subjDone() }} of {{ subjects().length }} subjects fully completed</span></div>
          <div class="pb big" role="img" [attr.aria-label]="donePct() + ' percent of topics completed'"><i [style.width.%]="donePct()"></i></div> }
        @else if (loaded()) { <p class="muted" style="margin:6px 0 0">No syllabus added for this class yet.</p> }
      </section>
      <section class="panel">
        <div class="bar" style="margin:0 0 10px">
          @if (staff) { <label style="display:flex;gap:8px;align-items:center;font-weight:700">Class
            <select [(ngModel)]="classCode" (change)="load()" aria-label="Class">@for (c of classes(); track c.code) { <option [value]="c.code">{{ c.code | cls }}</option> }</select></label> }
          @else if (classCode) { <span class="pill good">Class {{ classCode | cls }}</span> }
          <b>Total subjects: {{ subjects().length }}</b>
        </div>
        @if (rows().length) {
          <div class="sl" role="list"><div class="slh"><span>Subject</span><span>Progress</span><span>Status</span></div>
            @for (g of groups(); track g.subject) {
              <button type="button" class="slr" role="listitem" [style.border-left-color]="col(g.subject)" (click)="open.set(g.subject)" [attr.aria-label]="g.subject + ', ' + g.pct + ' percent, ' + g.status + '. Open'">
                <b class="sn"><i class="dot" [style.background]="col(g.subject)"></i>{{ g.subject }}</b>
                <span class="sb"><span class="pb" aria-hidden="true"><i [style.width.%]="g.pct" [style.background]="col(g.subject)"></i></span><b class="mono">{{ g.pct }}%</b></span>
                <span class="pill" [class.good]="g.status === 'Completed'" [class.warn]="g.status === 'In progress'">{{ g.status }}</span>
              </button> }
          </div> }
        @else if (loaded()) { <div class="empty">{{ staff ? 'No topics yet for this class. Add the first subject below.' : 'The school has not added the syllabus for your child\\'s class yet.' }}</div> }
      </section>
      @if (staff && classCode) { <ng-container *ngTemplateOutlet="addForm"/> }
    } @else {
      @for (g of groups(); track g.subject) {
        <section class="panel">
          <div class="sh"><button class="btn sm pri" type="button" (click)="open.set('')">← All subjects</button><span class="pill" [class.good]="g.status === 'Completed'" [class.warn]="g.status === 'In progress'">{{ g.status }}</span></div>
          <h2 style="margin:10px 0 2px"><i class="dot big" [style.background]="col(g.subject)"></i>{{ g.subject }}</h2><p class="muted" style="margin:0">Class {{ classCode | cls }} · {{ g.done }} of {{ g.items.length }} topics completed</p>
          <div class="sb" style="margin:10px 0 6px"><span class="pb big" role="img" [attr.aria-label]="g.subject + ' ' + g.pct + ' percent completed'"><i [style.width.%]="g.pct" [style.background]="col(g.subject)"></i></span><b class="mono">{{ g.pct }}%</b></div>
          @for (t of g.items; track t.id) {
            <div class="tp"><div class="t"><b>{{ t.title }}</b><span>{{ t.updatedBy ? 'Updated by ' + t.updatedBy : '' }}</span></div>
              @if (staff) {
                <div class="st" role="group" [attr.aria-label]="'Progress of ' + t.title">@for (s of states; track s) { <button type="button" [class]="s + (t.status === s ? ' on' : '')" [attr.aria-pressed]="t.status === s" (click)="setStatus(t, s)">{{ label(s) }}</button> }</div>
                @if (confirmId() === t.id) { <button class="btn sm danger" type="button" (click)="remove(t)">Confirm</button> } @else { <button class="btn sm" type="button" (click)="confirmId.set(t.id)" [attr.aria-label]="'Remove ' + t.title">Remove</button> }
              } @else { <span class="pill" [class.good]="t.status === 'DONE'" [class.warn]="t.status === 'DOING'">{{ label(t.status) }}</span> }
            </div> }
        </section>
      } @empty { <section class="panel"><button class="btn sm pri" type="button" (click)="open.set('')">← All subjects</button><div class="empty">That subject has no topics any more.</div></section> }
      @if (staff && classCode) { <ng-container *ngTemplateOutlet="addForm"/> }
    }
    <ng-template #addForm>
      <section class="panel"><div class="ph"><h2>Add topics to {{ open() || ('class ' + (classCode | cls)) }}</h2></div>
        <form class="form" (ngSubmit)="add()">
          @if (!open()) { <label>Subject<input type="text" name="subject" [(ngModel)]="f.subject" list="syl-subjects" maxlength="40" placeholder="e.g. Maths"></label>
          <datalist id="syl-subjects">@for (s of subjectOptions(); track s) { <option [value]="s"></option> }</datalist> }
          <label>Topics (one on each line)<textarea name="title" [(ngModel)]="f.title" rows="4" placeholder="Chapter 1 - Real numbers&#10;Chapter 2 - Polynomials"></textarea></label>
          <div><button class="btn pri" type="submit" [disabled]="busy()">{{ busy() ? 'Adding…' : 'Add topics' }}</button></div></form>
      </section>
    </ng-template>
  </div>`,
})
export class SyllabusComponent implements OnInit {
  private api = inject(Api); private auth = inject(Auth); private toast = inject(Toast);
  staff = this.auth.effectiveRole() !== 'PARENT';
  states = ['TODO', 'DOING', 'DONE']; label = (s: string) => LABEL[s] ?? s;
  classes = signal<any[]>([]); classCode = ''; rows = signal<any[]>([]); open = signal(''); loaded = signal(false); error = signal(''); busy = signal(false); confirmId = signal<number | null>(null);
  f = { subject: '', title: '' };
  subjects = computed(() => [...new Set(this.rows().map(r => r.subject))]);
  subjectOptions = computed(() => [...new Set([...this.subjects(), ...SUBJECTS])]);
  /** One colour per subject: well-known subjects keep a fixed colour, any other subject gets a stable colour from its name. */
  private static readonly SUBJECT_COLOURS: Record<string, string> = { maths: '#2563eb', math: '#2563eb', mathematics: '#2563eb', science: '#16a34a', english: '#ea580c', telugu: '#db2777', hindi: '#9333ea', social: '#ca8a04', 'social studies': '#ca8a04', evs: '#0d9488', computer: '#0891b2', computers: '#0891b2', physics: '#4f46e5', chemistry: '#dc2626', biology: '#65a30d', sanskrit: '#b45309', drawing: '#e11d48', 'general knowledge': '#0369a1', gk: '#0369a1', reasoning: '#c026d3', 'moral science': '#0f766e' };
  private static readonly FALLBACK = ['#2563eb', '#16a34a', '#ea580c', '#db2777', '#9333ea', '#0d9488', '#ca8a04', '#dc2626', '#0891b2', '#4f46e5'];
  col(subject: string): string {
    const k = (subject || '').trim().toLowerCase();
    const known = SyllabusComponent.SUBJECT_COLOURS[k]; if (known) return known;
    let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return SyllabusComponent.FALLBACK[h % SyllabusComponent.FALLBACK.length];
  }
  private statusOf = (s: string) => { const it = this.rows().filter(r => r.subject === s); return it.length && it.every(r => r.status === 'DONE') ? 'Completed' : it.some(r => r.status !== 'TODO') ? 'In progress' : 'Not started'; };
  subjDone = computed(() => this.subjects().filter(s => this.statusOf(s) === 'Completed').length);
  pct = computed(() => this.subjects().length ? Math.round(this.subjDone() * 100 / this.subjects().length) : 0);
  summary = computed(() => this.subjects().map(s => ({ subject: s, status: this.statusOf(s) })));
  donePct = computed(() => { const n = this.rows().length; return n ? Math.round(this.rows().filter(r => r.status === 'DONE').length * 100 / n) : 0; });
  groups = computed(() => this.subjects().filter(s => !this.open() || s === this.open()).map(s => {
    const items = this.rows().filter(r => r.subject === s), done = items.filter(r => r.status === 'DONE').length;
    return { subject: s, items, done, status: this.statusOf(s), pct: items.length ? Math.round(done * 100 / items.length) : 0 }; }));
  ngOnInit() {
    if (this.staff) this.api.get<any[]>('/school/classes').subscribe({ next: c => { this.classes.set(c); this.classCode = c[0]?.code ?? ''; this.load(); }, error: e => this.error.set(errText(e)) });
    else this.load();
  }
  load() {
    this.error.set(''); this.open.set('');
    if (this.staff && !this.classCode) { this.loaded.set(true); return; }
    this.api.get<any[]>('/syllabus', this.staff ? { classCode: this.classCode } : undefined).subscribe({
      next: r => { this.rows.set(r); if (!this.staff && r.length) this.classCode = r[0].classCode; this.loaded.set(true); }, error: e => { this.loaded.set(true); this.error.set(errText(e)); } });
  }
  setStatus(t: any, s: string) {
    if (t.status === s) return; const old = t.status; t.status = s; this.rows.update(r => [...r]);
    this.api.put<any>('/syllabus/' + t.id, { status: s }).subscribe({ error: e => { t.status = old; this.rows.update(r => [...r]); this.toast.show(errText(e)); } });
  }
  add() {
    this.error.set(''); this.busy.set(true);
    this.api.post<any>('/syllabus', { classCode: this.classCode, subject: this.open() || this.f.subject, title: this.f.title }).subscribe({
      next: r => { this.busy.set(false); this.toast.show(r.added + (r.added === 1 ? ' topic added' : ' topics added')); this.f.title = ''; this.load(); },
      error: e => { this.busy.set(false); this.error.set(errText(e)); } });
  }
  remove(t: any) { this.api.delete('/syllabus/' + t.id).subscribe({ next: () => { this.confirmId.set(null); this.load(); }, error: e => this.toast.show(errText(e)) }); }
}
