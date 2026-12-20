import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errText } from '../../core/api.service';
import { ClassPipe, InrPipe } from '../../core/format';
import { BulkImportComponent } from './bulk-import.component';

/** The admission form: student and parent details, tuition fee, transport fee, discount, and an optional first payment taken at the office. */
@Component({
  selector: 'app-admission', standalone: true, imports: [FormsModule, RouterLink, ClassPipe, InrPipe, BulkImportComponent],
  template: `
  <div class="head"><div><h1>New admission</h1><p class="sub">Enrol a student, set the tuition, transport and hostel fee, and take the first payment if the parent pays at the office.</p></div></div>
  <div class="stack">
    <div class="seg adm-tabs" role="tablist" aria-label="How to add students"><button type="button" role="tab" [attr.aria-selected]="mode() === 'one'" [class.on]="mode() === 'one'" (click)="mode.set('one')">Add one student</button><button type="button" role="tab" [attr.aria-selected]="mode() === 'bulk'" [class.on]="mode() === 'bulk'" (click)="mode.set('bulk')">Import a class from Excel / CSV</button></div>
    @if (mode() === 'bulk') { <app-bulk-import [classes]="classes()" [buses]="buses()" /> } @else { @if (done(); as r) {
      <section class="panel"><div class="ph"><h2>Admission complete</h2><span class="pill good">{{ r.admissionNo }}</span></div>
        <div class="kpis"><div class="kpi"><div class="l">Class · Roll</div><div class="v">{{ r.classCode | cls }} · {{ r.roll }}</div></div>
          <div class="kpi"><div class="l">Tuition fee</div><div class="v">{{ r.tuitionFee | inr }}</div></div>
          <div class="kpi"><div class="l">Transport fee</div><div class="v">{{ r.transportFee | inr }}</div></div>
          @if (r.hostelFee) { <div class="kpi"><div class="l">Hostel fee</div><div class="v">{{ r.hostelFee | inr }}</div></div> }
          @if (r.discount) { <div class="kpi good"><div class="l">Discount</div><div class="v">−{{ r.discount | inr }}</div></div> }
          <div class="kpi good"><div class="l">Paid</div><div class="v">{{ r.feePaid | inr }}</div></div>
          <div class="kpi" [class.bad]="r.feeDue>0"><div class="l">Due</div><div class="v">{{ r.feeDue | inr }}</div></div></div>
        @if (r.receiptNo) { <p class="muted">Receipt {{ r.receiptNo }} is saved. The parent can see it once they join.</p> }
        <div class="bar"><button class="btn pri" (click)="again()">Admit another student</button><a class="btn" routerLink="/students">Go to students</a><a class="btn" routerLink="/fees">Fee register</a></div>
      </section>
    } @else {
    @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
    <form (ngSubmit)="submit()">
      <section class="panel"><div class="ph"><h2>Student</h2></div>
        <div class="form">
          <label>Student name<input name="name" [(ngModel)]="f.name" maxlength="60" required></label>
          <label>Class<select name="classCode" [(ngModel)]="f.classCode" (ngModelChange)="pickClass()" required><option value="" disabled>Choose a class</option>@for (c of classes(); track c.code) { <option [value]="c.code">Class {{ c.code | cls }}</option> }</select></label>
          <label>Date of birth<input name="dob" type="date" [(ngModel)]="f.dob" [max]="today"></label>
          <label>Gender<select name="gender" [(ngModel)]="f.gender"><option value="">Not said</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></select></label>
          <label>Blood group<select name="bg" [(ngModel)]="f.bloodGroup"><option value="">—</option>@for (b of blood; track b) { <option>{{ b }}</option> }</select></label>
          <label>Category<select name="cat" [(ngModel)]="f.category"><option value="">—</option><option>General</option><option>OBC</option><option>SC</option><option>ST</option><option>EWS</option></select></label>
          <label>Aadhaar number (optional)<input name="aad" inputmode="numeric" [(ngModel)]="f.aadhaarNo" maxlength="14" placeholder="12 digits"></label>
          <label>Student email (optional)<input name="em" type="email" [(ngModel)]="f.email" maxlength="120"></label>
        </div></section>
      <section class="panel"><div class="ph"><h2>Parent</h2></div>
        <div class="form">
          <label>Parent name<input name="parentName" [(ngModel)]="f.parentName" maxlength="60" required></label>
          <label>Parent phone<input name="phone" [(ngModel)]="f.phone" inputmode="tel" maxlength="15" required></label>
          <label>Alternative contact<input name="alt" [(ngModel)]="f.altPhone" inputmode="tel" maxlength="30"></label>
          <label>Father's / guardian's occupation<input name="fo" [(ngModel)]="f.fatherOccupation" maxlength="100"></label>
          <label>Mother's name<input name="mn" [(ngModel)]="f.motherName" maxlength="100"></label>
          <label>Mother's occupation<input name="mo" [(ngModel)]="f.motherOccupation" maxlength="100"></label>
          <label>Address<input name="address" [(ngModel)]="f.address" maxlength="300"></label>
        </div><p class="muted" style="margin:8px 0 0;font-size:13px">The parent can add the student's photo from the parent app after logging in.</p></section>
      <section class="panel"><div class="ph"><h2>Fees</h2></div>
        <div class="form">
          <label>Tuition fee for the year (₹)<input name="tuition" type="number" min="0" [(ngModel)]="f.tuitionFee"></label>
          <label>Transport<select name="bus" [(ngModel)]="f.busRouteId"><option [ngValue]="null">{{ classBus() ? 'Class van/bus fee (' + (classBus() | inr) + ')' : 'No school bus' }}</option>@for (b of buses(); track b.id) { <option [ngValue]="b.id">{{ b.code }} · {{ b.name }} ({{ b.fee | inr }})</option> }</select></label>
          <label>Hostel boarder?<select name="boarder" [(ngModel)]="f.boarder"><option [ngValue]="false">No, day scholar</option><option [ngValue]="true">Yes, stays in the hostel</option></select></label>
          @if (f.boarder) { <label>Hostel fee for the year (₹)<input name="hostelFee" type="number" min="0" [(ngModel)]="f.hostelFee"></label>
            <label>Hostel room (optional)<input name="hostelRoom" [(ngModel)]="f.hostelRoom" maxlength="40" placeholder="e.g. B-12"></label> }
          <label>Discount (₹)<input name="discount" type="number" min="0" [(ngModel)]="f.discount"></label>
          @if (f.discount > 0) { <label>Discount reason<input name="why" [(ngModel)]="f.discountReason" maxlength="120" placeholder="Sibling, scholarship…" required></label> }
        </div>
        <div class="kpis" style="margin-top:12px"><div class="kpi"><div class="l">Tuition</div><div class="v">{{ f.tuitionFee || 0 | inr }}</div></div><div class="kpi"><div class="l">Transport</div><div class="v">{{ transport() | inr }}</div></div>@if (f.boarder) { <div class="kpi"><div class="l">Hostel</div><div class="v">{{ f.hostelFee || 0 | inr }}</div></div> }
          <div class="kpi good"><div class="l">Discount</div><div class="v">−{{ f.discount || 0 | inr }}</div></div><div class="kpi warn"><div class="l">Total to pay</div><div class="v">{{ total() | inr }}</div></div></div>
      </section>
      <section class="panel"><div class="ph"><h2>First payment (optional)</h2></div>
        <div class="form">
          <label>Amount received now (₹)<input name="pay" type="number" min="0" [max]="total()" [(ngModel)]="f.initialPayment"></label>
          @if (f.initialPayment > 0) {
            <label>Receipt no.<input name="rno" [(ngModel)]="f.receiptNo" maxlength="30" placeholder="from the paper receipt" required></label>
            <label>Mode<select name="mode" [(ngModel)]="f.paymentMode"><option value="CASH">Cash</option><option value="CHEQUE">Cheque</option><option value="UPI">UPI at counter</option><option value="CARD">Card</option><option value="BANK">Bank transfer</option></select></label> }
        </div>
        <div class="bar" style="margin-top:12px"><button class="btn pri" type="submit" [disabled]="busy()">{{ busy() ? 'Admitting…' : 'Admit student' }}</button></div>
      </section>
    </form> } }
  </div>`,
  styles: [`.adm-tabs{align-self:flex-start;padding:3px;background:var(--sunk);border-radius:12px}.adm-tabs button{padding:9px 16px;font-size:14px;border-radius:9px}.adm-tabs button.on{background:#1e5fc6;color:#fff}`],
})
export class AdmissionComponent implements OnInit {
  private api = inject(Api);
  mode = signal<'one' | 'bulk'>('one');
  classes = signal<any[]>([]); buses = signal<any[]>([]); done = signal<any>(null); error = signal(''); busy = signal(false);
  blood = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  today = new Date().toISOString().slice(0, 10);
  f: any = this.blank();
  transport = () => this.busFee();
  blank() { return { name: '', classCode: '', dob: '', gender: '', parentName: '', phone: '', address: '', tuitionFee: 0, busRouteId: null, discount: 0, discountReason: '', initialPayment: 0, receiptNo: '', paymentMode: 'CASH', boarder: false, hostelFee: 0, hostelRoom: '', bloodGroup: '', category: '', aadhaarNo: '', email: '', altPhone: '', fatherOccupation: '', motherName: '', motherOccupation: '' }; }
  ngOnInit() { this.api.get<any>('/fees/structure').subscribe(s => { this.classes.set(s.classes); this.buses.set(s.buses ?? []); }); }
  pickClass() { const c = this.classes().find(x => x.code === this.f.classCode); this.f.tuitionFee = c?.fee || 0; this.f.boarder = !!c?.hostelFee; this.f.hostelFee = c?.hostelFee || 0; }
  classBus() { return this.classes().find(x => x.code === this.f.classCode)?.busFee || 0; }
  busFee() { return this.f.busRouteId == null ? this.classBus() : this.buses().find(b => b.id === this.f.busRouteId)?.fee || 0; }
  total() { return Math.max(0, (Number(this.f.tuitionFee) || 0) + this.busFee() + this.hostel() - (Number(this.f.discount) || 0)); }
  hostel() { return this.f.boarder ? Number(this.f.hostelFee) || 0 : 0; }
  again() { this.done.set(null); this.f = this.blank(); }
  submit() {
    this.error.set(''); this.busy.set(true);
    const f = this.f;
    const body = { name: f.name, classCode: f.classCode, parentName: f.parentName, phone: f.phone, address: f.address || null, gender: f.gender || null, dob: f.dob || null,
      busRouteId: f.busRouteId, tuitionFee: Number(f.tuitionFee) || 0, discount: Number(f.discount) || 0, discountReason: f.discountReason || null,
      initialPayment: Number(f.initialPayment) || 0, receiptNo: f.receiptNo || null, paymentMode: f.paymentMode,
      hostelFee: this.hostel(), hostelRoom: f.boarder ? f.hostelRoom || null : null,
      bloodGroup: f.bloodGroup || null, category: f.category || null, aadhaarNo: f.aadhaarNo || null, email: f.email || null, altPhone: f.altPhone || null,
      fatherOccupation: f.fatherOccupation || null, motherName: f.motherName || null, motherOccupation: f.motherOccupation || null };
    this.api.post<any>('/school/admissions', body).subscribe({ next: r => { this.busy.set(false); this.done.set(r); }, error: e => { this.busy.set(false); this.error.set(errText(e)); } });
  }
}
