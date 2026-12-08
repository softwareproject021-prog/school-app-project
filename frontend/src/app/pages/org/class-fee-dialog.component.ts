import { Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errText } from '../../core/api.service';
import { ClassPipe, InrPipe } from '../../core/format';

/**
 * The fee structure of one class: admission and school fee (required), books, tuition, hostel and van/bus fee (optional).
 * Saving gives the whole structure to every student of the class, and to every student added later.
 */
@Component({
  selector: 'app-class-fee-dialog', standalone: true, imports: [FormsModule, ClassPipe, InrPipe],
  template: `
  <div class="cfm-bg" (click)="closed.emit()"><div class="cfm" role="dialog" aria-modal="true" [attr.aria-label]="'Fee structure for class ' + code" (click)="$event.stopPropagation()">
    <button class="cfm-x" type="button" (click)="closed.emit()" aria-label="Close">×</button>
    <h2>Fee structure · Class {{ code | cls }}</h2><p class="muted">Set the yearly fee for this class. It is applied to every student of the class.</p>
    <form (ngSubmit)="save()" class="cfm-f">
      @if (templates().length) { <label>Copy from another class<select name="tpl" [ngModel]="tpl" (ngModelChange)="applyTpl($event)"><option value="">-- Select a class --</option>@for (c of templates(); track c.code) { <option [value]="c.code">Class {{ c.code | cls }} ({{ total(c) | inr }})</option> }</select></label> }
      <label>Academic year<select name="ay" [(ngModel)]="v.year">@for (y of years; track y) { <option [value]="y">{{ y }}</option> }</select></label>
      <div class="cfm-g">
        <label><span>Admission fee <i class="req">*</i></span><input type="number" min="0" name="adm" [(ngModel)]="v.admission" placeholder="0" required></label>
        <label><span>School fee <i class="req">*</i></span><input type="number" min="0" name="sch" [(ngModel)]="v.school" placeholder="0" required></label>
        <label>Book fee<input type="number" min="0" name="bk" [(ngModel)]="v.books" placeholder="0"></label>
        <label>Tuition fee<input type="number" min="0" name="tui" [(ngModel)]="v.tuition" placeholder="0"></label>
        <label>Hostel fee<input type="number" min="0" name="hos" [(ngModel)]="v.hostel" placeholder="0"></label>
        <label>Van / Bus fee<input type="number" min="0" name="bus" [(ngModel)]="v.bus" placeholder="0"></label>
        @if (v.other > 0) { <label>Other fee<input type="number" min="0" name="oth" [(ngModel)]="v.other"></label> }
      </div>
      <div class="cfm-tot"><span>Total annual fee</span><b>{{ sum() | inr }}</b></div>
      <p class="cfm-note"><b>*</b> Admission and school fee are required; the rest are optional. Students on a bus route keep that route's fee; hostel is given to students who have no hostel fee of their own.</p>
      @if (error()) { <div class="err">{{ error() }}</div> }
      <div class="cfm-btns"><button class="btn" type="button" (click)="closed.emit()">Cancel</button><button class="btn pri" type="submit" [disabled]="!ok() || busy()">{{ busy() ? 'Saving…' : 'Save fee structure' }}</button></div>
    </form>
  </div></div>`,
  styles: [`.cfm-bg{position:fixed;inset:0;background:rgba(15,23,42,.5);display:flex;align-items:center;justify-content:center;z-index:300;padding:16px}
    .cfm{position:relative;background:var(--surface,#fff);color:inherit;border-radius:14px;padding:24px;width:100%;max-width:480px;max-height:92vh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.3)}
    .cfm h2{margin:0 0 4px;font-size:19px;padding-right:28px}.cfm-x{position:absolute;top:8px;right:12px;border:0;background:none;font-size:24px;cursor:pointer;color:inherit}
    .cfm-f{display:grid;gap:12px;margin-top:12px}.cfm-f label{display:grid;gap:4px;font-size:13px;font-weight:600}.cfm-f input,.cfm-f select{width:100%;box-sizing:border-box}
    .cfm-g{display:grid;grid-template-columns:1fr 1fr;gap:10px}.req{color:#dc2626;font-style:normal}
    .cfm-tot{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:12px;background:var(--good-soft,#dcfce7);color:var(--good,#15803d)}.cfm-tot b{font:800 20px var(--mono,monospace)}
    .cfm-note{background:#eff6ff;color:#1e40af;border-radius:8px;padding:8px 10px;font-size:12px;margin:0}
    .cfm-btns{display:flex;gap:10px}.cfm-btns .btn{flex:1}@media (max-width:420px){.cfm-g{grid-template-columns:1fr}}`],
})
export class ClassFeeDialogComponent implements OnInit {
  /** Class code such as 8A, and the fee structure of every class (from /fees/structure). */
  @Input({ required: true }) code!: string;
  @Input() classes: any[] = [];
  @Output() saved = new EventEmitter<any>();
  @Output() closed = new EventEmitter<void>();
  tpl = ''; error = signal(''); busy = signal(false);
  v: any = { year: '', admission: null, school: null, books: null, tuition: null, hostel: null, bus: null, other: 0 };
  years = (() => { const n = new Date(), y = n.getMonth() >= 3 ? n.getFullYear() : n.getFullYear() - 1; return [y, y + 1].map(a => a + '-' + (a + 1)); })();
  constructor(private api: Api) {}
  templates = () => this.classes.filter(c => c.code !== this.code && this.total(c) > 0);
  total = (c: any) => (c.fee || 0) + (c.booksFee || 0) + (c.hostelFee || 0) + (c.busFee || 0);
  n = (x: any) => Math.max(0, Math.round(+x || 0));
  sum = () => this.n(this.v.admission) + this.n(this.v.school) + this.n(this.v.books) + this.n(this.v.tuition) + this.n(this.v.hostel) + this.n(this.v.bus) + this.n(this.v.other);
  filled = (x: any) => x !== null && x !== undefined && x !== '' && +x >= 0;
  ok = () => this.filled(this.v.admission) && this.filled(this.v.school) && this.sum() > 0;
  ngOnInit() { this.fill(this.classes.find(c => c.code === this.code)); }
  private fill(c: any) {
    const has = !!c && (c.fee || c.booksFee || c.hostelFee || c.busFee);
    const year = c?.academicYear ? c.academicYear.slice(0, 5) + '20' + c.academicYear.slice(5) : '';
    this.v = { year: this.years.includes(year) ? year : this.years[0],
      admission: has ? c.admissionFee ?? 0 : null, school: has ? c.schoolFee ?? 0 : null,
      // fees set before the school fee existed keep their old class part as the tuition fee
      tuition: has ? (c.tuitionFee || (c.admissionFee || c.schoolFee || c.otherFee ? 0 : c.fee)) || null : null,
      books: c?.booksFee || null, hostel: c?.hostelFee || null, bus: c?.busFee || null, other: c?.otherFee || 0 };
  }
  applyTpl(code: string) { this.tpl = code; const c = this.classes.find(r => r.code === code); if (!c) return; const y = this.v.year; this.fill(c); this.v.year = y; }
  save() {
    this.error.set(''); if (!this.ok()) return;
    const a = this.n(this.v.admission), s = this.n(this.v.school), t = this.n(this.v.tuition), o = this.n(this.v.other), b = this.n(this.v.books), h = this.n(this.v.hostel), bus = this.n(this.v.bus);
    this.busy.set(true);
    this.api.put<any>('/fees/class/' + this.code, { fee: a + s + t + o, admissionFee: a, schoolFee: s, tuitionFee: t, otherFee: o, booksFee: b, hostelFee: h, busFee: bus,
      academicYear: this.v.year.slice(0, 5) + this.v.year.slice(7) }).subscribe({
      next: r => { this.busy.set(false); this.saved.emit(r); }, error: e => { this.busy.set(false); this.error.set(errText(e)); } });
  }
}
