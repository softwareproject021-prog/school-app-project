import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api, errText } from '../../core/api.service';
import { Toast } from '../../core/toast.service';
import { Auth } from '../../core/auth.service';
import { openSlip } from '../../core/receipt-slip';
import { ClassPipe, InrPipe, sortByClass } from '../../core/format';
import { ClassFeeDialogComponent } from './class-fee-dialog.component';

@Component({
  selector: 'app-fees', standalone: true, imports: [FormsModule, DecimalPipe, ClassPipe, InrPipe, ClassFeeDialogComponent],
  template: `
  <div class="head"><div><h1>Fees: Academic year 2026–27</h1><p class="sub">Set the class-wise fee structure and books fee, then collect payments.</p></div><button class="btn acc" (click)="remind()">Send reminders to filtered list</button></div>
  <div class="stack">

    <div class="ftabs" role="tablist"><button role="tab" [class.on]="tab()==='plan'" (click)="go('plan')">Set fee structure (class-wise)</button><button role="tab" [class.on]="tab()==='reg'" (click)="go('reg')">Collect fees</button><button role="tab" [class.on]="tab()==='disc'" (click)="go('disc')">Discounts@if (dd()?.students) { <span class="cnt">{{ dd().students }}</span> }</button><button role="tab" [class.on]="tab()==='bulk'" (click)="go('bulk')">Discount many</button></div>
    <p class="muted" style="margin:0">Student fee = Class fee + Books + Bus + Hostel − Discount.</p>
    @if (tab()==='reg') { @if (d(); as d) {
    <div class="kpis"><div class="kpi"><div class="l">Fee before discount</div><div class="v">{{ d.gross | inr }}</div></div><div class="kpi warn"><div class="l">Discounts</div><div class="v">{{ d.discount | inr }}</div></div><div class="kpi"><div class="l">Billed</div><div class="v">{{ d.billed | inr }}</div></div><div class="kpi good"><div class="l">Collected</div><div class="v">{{ d.collected | inr }}</div></div>
      <div class="kpi bad"><div class="l">Outstanding</div><div class="v">{{ d.outstanding | inr }}</div></div><div class="kpi"><div class="l">Collection</div><div class="v">{{ d.billed ? (d.collected / d.billed * 100 | number:'1.0-0') : 0 }}%</div></div></div>
    <section class="panel">
      <div class="bar"><input type="search" [(ngModel)]="q" (ngModelChange)="typed()" placeholder="Search student…" aria-label="Search student">
        <select [(ngModel)]="classCode" (change)="load()" aria-label="Class"><option value="">All classes</option>@for (c of classes(); track c.code) { <option [value]="c.code">Class {{ c.code | cls }}</option> }</select>
        <select [(ngModel)]="status" (change)="load()" aria-label="Fee status"><option value="all">All students</option><option value="due">Fully due</option><option value="partial">Partly paid</option><option value="paid">Paid</option></select></div>
      @if (d.rows.length === 0) { <div class="empty">No students match.</div> } @else {
      <div class="tw"><table class="ft"><thead><tr><th class="sn">S.no</th><th>Student details</th><th>Total fee</th><th>Discount</th><th>Paid</th><th>Due</th><th><span class="sr">Actions</span></th></tr></thead><tbody>
        @for (r of d.rows; track r.studentId; let i = $index) {
          <tr>
            <td class="sn">{{ i + 1 }}</td>
            <td class="sd"><b>Name: {{ r.name }}</b><span>Class: {{ r.classCode | cls }}</span><span>Ph: {{ r.phone }}</span></td>
            <td class="tf"><b>{{ r.feeTotal | inr }}</b><span>Tuition: {{ r.classFee | inr }}</span>@if (r.booksFee) { <span>Books: {{ r.booksFee | inr }}</span> }@if (r.busFee) { <span>Bus: {{ r.busFee | inr }}</span> }@if (r.hostelFee) { <span>Hostel: {{ r.hostelFee | inr }}</span> }</td>
            <td class="dc">@if (r.feeDiscount) { <b>−{{ r.feeDiscount | inr }}</b><span>{{ pctOf(r) }}%@if (r.discountReason) { · {{ r.discountReason }} }</span> } @else { <span>—</span> }</td>
            <td class="pd"><b>{{ r.feePaid | inr }}</b></td>
            <td class="du"><b>{{ r.feeDue | inr }}</b><span class="pill" [class.good]="r.feeDue===0" [class.warn]="r.feePaid>0 && r.feeDue>0" [class.bad]="r.feePaid===0">{{ r.feeDue === 0 ? 'Paid' : r.feePaid ? 'Partial' : 'Due' }}</span></td>
            <td class="ac">@if (r.feeDue > 0 && isPrincipal()) { <button class="btn sm pri" (click)="openReceipt(r)" [attr.aria-label]="'Receive payment from the parent of ' + r.name">Receive payment</button> } @else if (r.feePaid > 0) { <button class="btn sm" (click)="openReceipt(r)" [attr.aria-label]="'Receipts of ' + r.name">Receipts</button> }
              <button class="btn sm" (click)="edit(r)">{{ r.feeDiscount ? 'Change discount' : 'Discount' }}</button><button class="btn sm" (click)="openHostel(r)">{{ r.hostelFee ? 'Hostel ' + (r.hostelFee | inr) : 'Hostel' }}</button></td>
          </tr>
          @if (hs()?.studentId === r.studentId) { <tr class="frm"><td colspan="7"><form class="bar" style="margin:0" (ngSubmit)="saveHostel()">
              <b>Hostel for {{ r.name }}</b>
              <label>Hostel fee for the year (₹)<input type="number" name="hfee" min="0" [(ngModel)]="hAmt"></label>
              <label>Room (optional)<input type="text" name="hroom" maxlength="40" [(ngModel)]="hRoom" placeholder="e.g. B-12"></label>
              <span class="muted">New annual fee: <b>{{ r.classFee + r.busFee + (hAmt || 0) | inr }}</b> (set 0 if the student is not a boarder)</span>
              <button class="btn pri" type="submit">Save</button><button class="btn" type="button" (click)="hs.set(null)">Cancel</button>
            </form></td></tr> }
          @if (ed()?.studentId === r.studentId) { <tr class="frm"><td colspan="7"><form class="bar" style="margin:0" (ngSubmit)="saveDiscount()">
              <b>Discount for {{ r.name }}</b>
              <label>Amount (₹)<input type="number" name="amt" min="0" [max]="r.feeTotal" [(ngModel)]="amt" (ngModelChange)="pctFrom()"></label>
              <label>or percent<input type="number" name="pct" min="0" max="100" [(ngModel)]="pct" (ngModelChange)="amtFrom(r.feeTotal)"></label>
              <label>Reason<input type="text" name="why" maxlength="120" [(ngModel)]="why" placeholder="Sibling, scholarship, staff child…"></label>
              <span class="eq"><span>Fee <b>{{ r.feeTotal | inr }}</b></span><i>−</i><span>Discount <b>{{ amt || 0 | inr }}</b></span><i>=</i><span class="pay">Parent pays <b>{{ r.feeTotal - (amt || 0) | inr }}</b></span><i>·</i><span>Already paid <b>{{ r.feePaid | inr }}</b></span><i>·</i><span>Still due <b>{{ max0(r.feeTotal - (amt || 0) - r.feePaid) | inr }}</b></span></span>
              <button class="btn pri" type="submit">Save</button><button class="btn" type="button" (click)="ed.set(null)">Cancel</button>
              @if (r.feeDiscount) { <button class="btn danger" type="button" (click)="amt = 0; saveDiscount()">Remove discount</button> }
            </form></td></tr> }
        }
      </tbody></table></div> }
    </section> } }

    @if (tab()==='disc') { @if (dd(); as x) {
    <div class="kpis">
      <div class="kpi warn"><div class="l">Students with discount</div><div class="v">{{ x.students }}</div></div>
      <div class="kpi"><div class="l">Total discount</div><div class="v">{{ x.total | inr }}</div></div>
      <div class="kpi"><div class="l">Of all fees</div><div class="v">{{ x.percentOfFees }}%</div></div>
      <div class="kpi good"><div class="l">Fee after discount</div><div class="v">{{ x.net | inr }}</div></div>
    </div>
    <div class="note">A discount <b>reduces what the parent has to pay</b>: Fee − Discount = Fee payable. Only the principal can give one, a reason is required, the parent is messaged, and every change is recorded in “Recent changes” below. A discount cannot be more than the fee, or leave less than the parent has already paid.</div>
    <section class="panel">
      <div class="ph"><h2>Students with a discount</h2></div>
      <div class="bar"><input type="search" [(ngModel)]="dq" (ngModelChange)="typedD()" placeholder="Search student…" aria-label="Search student">
        <select [(ngModel)]="dclass" (change)="loadD()" aria-label="Class"><option value="">All classes</option>@for (c of classes(); track c.code) { <option [value]="c.code">Class {{ c.code | cls }}</option> }</select></div>
      @if (x.rows.length === 0) { <div class="empty">No discounts given yet. Give one from the Fee register (“Give discount”), and it will appear here.</div> } @else {
      <div class="tw"><table><thead><tr><th>Class</th><th>Student</th><th class="n">Fee</th><th class="n">Discount</th><th class="n">%</th><th>Reason</th><th>Given by</th><th>Date</th><th class="n">Fee after discount</th><th class="n">Due</th><th></th></tr></thead><tbody>
        @for (r of x.rows; track r.studentId) {
          <tr><td>{{ r.classCode | cls }}</td><td>{{ r.name }}</td><td class="n">{{ r.feeTotal | inr }}</td><td class="n"><b>{{ r.feeDiscount | inr }}</b></td><td class="n">{{ r.percent }}%</td>
            <td>{{ r.discountReason || '—' }}</td><td>{{ r.givenBy || '—' }}</td><td class="mono">{{ r.date || '—' }}</td><td class="n">{{ r.feeNet | inr }}</td><td class="n">{{ r.feeDue | inr }}</td>
            <td><button class="btn sm" (click)="edit(r)">Change</button></td></tr>
          @if (ed()?.studentId === r.studentId) { <tr><td colspan="11" style="background:var(--sunk)">
            <form class="bar" style="margin:0" (ngSubmit)="saveDiscount()">
              <b>Discount for {{ r.name }}</b>
              <label>Amount (₹)<input type="number" name="amt2" min="0" [max]="r.feeTotal" [(ngModel)]="amt" (ngModelChange)="pctFrom()"></label>
              <label>or percent<input type="number" name="pct2" min="0" max="100" [(ngModel)]="pct" (ngModelChange)="amtFrom(r.feeTotal)"></label>
              <label>Reason<input type="text" name="why2" maxlength="120" [(ngModel)]="why"></label>
              <span class="eq"><span>Fee <b>{{ r.feeTotal | inr }}</b></span><i>−</i><span>Discount <b>{{ amt || 0 | inr }}</b></span><i>=</i><span class="pay">Parent pays <b>{{ r.feeTotal - (amt || 0) | inr }}</b></span><i>·</i><span>Already paid <b>{{ r.feePaid | inr }}</b></span><i>·</i><span>Still due <b>{{ max0(r.feeTotal - (amt || 0) - r.feePaid) | inr }}</b></span></span>
              <button class="btn pri" type="submit">Save</button><button class="btn" type="button" (click)="ed.set(null)">Cancel</button>
              <button class="btn danger" type="button" (click)="amt = 0; saveDiscount()">Remove discount</button>
            </form></td></tr> } }
      </tbody></table></div> }
    </section>
    <section class="panel"><div class="ph"><h2>Recent changes</h2><span class="muted" style="font-size:13px">who changed what, and when</span></div>
      @if (x.history.length === 0) { <div class="empty">No changes yet.</div> } @else {
      <div class="tw"><table><thead><tr><th>When</th><th>Student</th><th class="n">From</th><th class="n">To</th><th>Reason</th><th>By</th></tr></thead><tbody>
        @for (h of x.history; track $index) { <tr><td class="mono">{{ h.at.slice(0, 16).replace('T', ' ') }}</td><td>{{ h.studentName }} <span class="muted">· {{ h.classCode | cls }}</span></td><td class="n">{{ h.from | inr }}</td><td class="n">{{ h.to | inr }}</td><td>{{ h.reason }}</td><td>{{ h.givenBy }}</td></tr> }
      </tbody></table></div> }
    </section> } }
    @if (tab()==='bulk') {
      <section class="panel"><div class="ph"><h2>Give the same discount to many students</h2></div>
        <div class="note" style="margin-bottom:10px">This sets the discount for every student in the chosen class (or the whole school). It replaces any discount they have now.
          Students who have already paid more than the new fee, or whose discount would be more than their fee, are skipped. Enter 0 to remove discounts.</div>
        <form class="form" (ngSubmit)="bConfirm.set(true)">
          <label>Who<select name="bClass" [(ngModel)]="bClass" (ngModelChange)="bConfirm.set(false)"><option [ngValue]="''">All classes (whole school)</option>
            @for (c of classes(); track c.code) { <option [ngValue]="c.code">{{ c.code | cls }}</option> }</select></label>
          <label>Discount type<select name="bMode" [(ngModel)]="bMode" (ngModelChange)="bConfirm.set(false)"><option value="percent">Percent of each fee (%)</option><option value="amount">Fixed amount (Rs)</option></select></label>
          <label>{{ bMode === 'percent' ? 'Percent' : 'Amount (Rs)' }}<input name="bVal" type="number" min="0" [max]="bMode === 'percent' ? 100 : 10000000" [(ngModel)]="bVal" (ngModelChange)="bConfirm.set(false)" inputmode="numeric" required></label>
          <label>Reason<input name="bWhy" [(ngModel)]="bWhy" maxlength="120" placeholder="Sibling discount, festival offer…" (ngModelChange)="bConfirm.set(false)"></label>
          <div class="bar">
            @if (bConfirm()) {
              <button class="btn danger" type="button" [disabled]="bBusy()" (click)="applyBulk()">{{ bBusy() ? 'Applying…' : 'Yes, apply to ' + (bClass ? (bClass | cls) : 'the whole school') }}</button>
              <button class="btn" type="button" (click)="bConfirm.set(false)">Cancel</button>
            } @else { <button class="btn pri" type="submit">Review and apply</button> }
          </div>
        </form>
        @if (bResult(); as br) { <div class="note" style="margin-top:10px">Done. {{ br.applied }} students updated, {{ br.unchanged }} already had this discount, {{ br.skipped }} skipped (of {{ br.students }}).</div> }
      </section> }
    @if (tab()==='plan') {
      <section class="panel"><div class="ph"><h2>Fee structure (class-wise)</h2></div>
        <div class="note" style="margin-bottom:10px">Each class has one fee structure: admission, school, books, tuition, hostel and van/bus fee. Tap the <b>✎</b> pencil to change it; saving gives the new structure to every student of the class. Parents see it on their Fees page.
          A student is skipped if the new fee is less than their discount or what they have already paid.</div>
        @if (plan(); as pl) {
          <div class="kpis"><div class="kpi"><div class="l">Classes with a fee structure</div><div class="v">{{ setCount(pl.classes) }} of {{ pl.classes.length }}</div></div><div class="kpi good"><div class="l">Expected from all students (before discount)</div><div class="v">{{ expected(pl.classes) | inr }}</div></div></div>
          <div class="tw"><table><thead><tr><th class="sn">S.No</th><th>Class</th><th class="n">Students</th><th class="n">Admission</th><th class="n">School</th><th class="n">Books</th><th class="n">Tuition</th><th class="n">Hostel</th><th class="n">Van / Bus</th><th class="n">Total annual fee</th><th></th></tr></thead><tbody>
            @for (c of pl.classes; track c.code; let i = $index) {
              <tr><td class="sn">{{ i + 1 }}</td><td><b>{{ c.code | cls }}</b></td><td class="n">{{ c.students }}</td>
                <td class="n">{{ c.admissionFee ? (c.admissionFee | inr) : '—' }}</td><td class="n">{{ c.schoolFee ? (c.schoolFee | inr) : '—' }}</td><td class="n">{{ c.booksFee ? (c.booksFee | inr) : '—' }}</td>
                <td class="n">{{ tuitionOf(c) ? (tuitionOf(c) | inr) : '—' }}</td><td class="n">{{ c.hostelFee ? (c.hostelFee | inr) : '—' }}</td><td class="n">{{ c.busFee ? (c.busFee | inr) : '—' }}</td>
                <td class="n"><b>{{ totalOf(c) ? (totalOf(c) | inr) : 'Not set' }}</b></td>
                <td><button class="btn sm" (click)="feeFor.set(c.code)" [attr.aria-label]="'Edit fee structure of class ' + c.code" title="Edit fee structure">✎</button></td></tr> }
          </tbody></table></div> } @else { <div class="empty">Loading…</div> }
      </section>
      @if (plan()?.buses?.length) {
        <section class="panel"><div class="ph"><h2>Fee for each bus</h2></div>
          <div class="note" style="margin-bottom:10px">The bus fee is added to the fee of every student who rides that bus. Choose who rides each bus on the Transport page.</div>
          <div class="tw"><table><thead><tr><th>Bus</th><th class="n">Students</th><th class="n">Yearly bus fee (Rs)</th><th></th></tr></thead><tbody>
            @for (b of plan().buses; track b.id) {
              <tr><td><b>{{ b.code }}</b> <span class="muted">{{ b.name }}</span></td><td class="n">{{ b.riders }}</td>
                <td class="n"><input type="number" min="0" class="inl" [value]="b.fee || ''" (input)="setIn('b' + b.id, $any($event.target).value)" [attr.aria-label]="'Yearly fee for bus ' + b.code" placeholder="not set"></td>
                <td><button class="btn sm pri" [disabled]="pBusy() === 'b' + b.id" (click)="saveBusFee(b)">Save</button></td></tr> }
          </tbody></table></div></section> }
    }
  </div>
  @if (feeFor(); as code) { <app-class-fee-dialog [code]="code" [classes]="plan()?.classes ?? []" (saved)="feeSaved($event)" (closed)="feeFor.set(null)" /> }
  @if (saved(); as sv) {
    <div class="rs-ov" (click)="saved.set(null)"><div class="rs" role="dialog" aria-modal="true" aria-label="Receipt saved" (click)="$event.stopPropagation()">
      <div class="rs-ok" aria-hidden="true">✓</div>
      <h2>Payment received</h2><p class="rs-sub">Receipt {{ sv.receiptNo }} has been saved</p>
      <dl class="rs-d"><div><dt>Student</dt><dd>{{ sv.name }}</dd></div><div><dt>Receipt no.</dt><dd class="mono">{{ sv.receiptNo }}</dd></div><div><dt>Paid for</dt><dd>{{ sv.feeType }}</dd></div><div class="amt"><dt>Amount received</dt><dd>{{ sv.amount | inr }}</dd></div><div><dt>Pending fee now</dt><dd [class.rs-due]="sv.due > 0">{{ sv.due > 0 ? (sv.due | inr) : 'Fully paid' }}</dd></div></dl>
      <p class="rs-note">The parent can see this receipt in their app and has been sent an alert.</p>
      <div class="rs-b"><button class="btn" type="button" (click)="saved.set(null)">Done</button><button class="btn acc" type="button" (click)="viewSlip(sv)">View / print receipt</button></div>
    </div></div> }
  @if (rc(); as r) {
    <div class="ov" (click)="closeReceipt()"><div class="dlg" role="dialog" aria-modal="true" [attr.aria-label]="'Receive payment from ' + r.name" (click)="$event.stopPropagation()">
      <header><div class="ico" aria-hidden="true">₹</div><div><h2>Receive payment</h2><p>{{ r.name }} · Class {{ r.classCode | cls }}</p></div><button class="x" type="button" (click)="closeReceipt()" aria-label="Close">✕</button></header>
      <div class="sum"><div><span>Fee</span><b>{{ r.feeNet ?? (r.feeTotal - r.feeDiscount) | inr }}</b></div><div class="g"><span>Paid</span><b>{{ r.feePaid | inr }}</b></div><div class="b"><span>Due</span><b>{{ r.feeDue | inr }}</b></div></div>
      @if (r.feeDue > 0 && isPrincipal()) { <form (ngSubmit)="saveReceipt()">
        <div class="row2">
          <label>Receipt number<input name="rno" [(ngModel)]="rNo" maxlength="30" placeholder="from the paper receipt" autocomplete="off" required></label>
          <label>Date<input name="rdate" type="date" [(ngModel)]="rDate" [max]="today"></label>
        </div>
        <label>Fee type<select name="rtype" [(ngModel)]="rType" (ngModelChange)="typeChanged(r)">@for (t of typeOptions(); track t.type) { <option [value]="t.type" [disabled]="t.pending === 0">{{ t.type }}@if (t.pending == null) { } @else if (t.pending === 0) { — Paid ✓ } @else { — {{ t.pending | inr }} due }</option> }</select></label>
        @if (curType(); as t) { <div class="ftbox" [class.done]="t.pending === 0"><span>Fee amount (for {{ t.type }})</span><b>{{ t.total | inr }}</b>@if (t.paid > 0) { <small>Paid {{ t.paid | inr }} · Due {{ t.pending | inr }}</small> }</div> }
        <label>Amount received (₹)<input name="ramt" class="amt" type="number" min="1" [max]="pendingOf(r)" [(ngModel)]="rAmt" inputmode="numeric" required></label>
        <div class="bal ok"><span>Remaining balance for {{ rType }}</span><b>{{ left(pendingOf(r)) | inr }}</b></div>
        <div class="bal tot"><span>Total balance (all fee types)</span><b>{{ left(r.feeDue) | inr }}</b></div>
        <fieldset><legend>Paid by</legend><div class="modes">@for (m of modes; track m.v) { <button type="button" [class.on]="rMode === m.v" (click)="rMode = m.v" [attr.aria-pressed]="rMode === m.v"><span aria-hidden="true">{{ m.i }}</span>{{ m.t }}</button> }</div></fieldset>
        <label>Note (optional)<input name="rnote" [(ngModel)]="rNote" maxlength="200" placeholder="cheque number, bank reference…" autocomplete="off"></label>
        @if (rErr()) { <div class="err" role="alert">{{ rErr() }}</div> }
        <div class="acts"><button class="btn" type="button" (click)="closeReceipt()">Cancel</button><button class="btn acc" type="submit" [disabled]="rBusy()">{{ rBusy() ? 'Saving…' : 'Save receipt' }}</button></div>
      </form> }
      @if (rList().length) { <details class="hist" [open]="!(r.feeDue > 0 && isPrincipal())"><summary>Receipts ({{ rList().length }})</summary>
        <ul>@for (p of rList(); track p.id) { <li><span class="mono">{{ p.receiptNo }}</span><span>{{ p.feeType || 'School fee' }} · {{ p.date }} · {{ p.mode }}</span><b>{{ p.amount | inr }}</b><button class="btn sm" type="button" (click)="viewSlip(p)" [attr.aria-label]="'View receipt ' + p.receiptNo">View</button>
          @if (p.recordedBy) { @if (voidId() === p.id) { <button class="btn sm danger" type="button" (click)="voidReceipt(p)">Yes, cancel</button><button class="btn sm" type="button" (click)="voidId.set(null)">No</button> } @else { <button class="btn sm" type="button" (click)="voidId.set(p.id)">Cancel receipt</button> } }</li> }</ul></details> }
    </div></div>
  }`,
  styles: [`.ft{width:100%;border-collapse:separate;border-spacing:0;border:1px solid var(--line);border-radius:12px;overflow:hidden}
    .ft th{background:#0b2a7a;color:#fff;text-align:left;font-size:13px;letter-spacing:.03em;text-transform:uppercase;padding:11px 14px;border-right:1px solid rgba(255,255,255,.25)}.ft th:last-child{border-right:0}
    .ft td{padding:12px 14px;vertical-align:top;border-top:1px solid var(--line);border-right:1px solid var(--line);background:var(--surface)}.ft td:last-child{border-right:0}
    .ft .sn{width:52px;text-align:center;font-weight:700;color:var(--muted)}.ft th.sn{text-align:center;color:#fff}.ft td > b,.ft td > span{display:block}.ft td span{font-size:12.5px;color:var(--muted);line-height:1.5}.ft td b{font-size:14px}
    .ft .sd b{font-size:15px;color:var(--ink)}.ft .tf b{font:800 15px var(--mono)}.ft .dc b{color:#b45309;font-family:var(--mono)}.ft .pd b{font:700 14px var(--mono);color:#15803d}.ft .du b{font:800 15px var(--mono);color:#b91c1c;margin-bottom:4px}.ft .du .pill{display:inline-block}
    .ft .ac{display:flex;flex-direction:column;gap:6px;align-items:stretch;min-width:132px}.ft tr.frm td{background:var(--sunk);border-right:0}
    @media (max-width:760px){.ft th:nth-child(3),.ft td:nth-child(3){display:none}.ft td,.ft th{padding:10px}}
    .ft.cards{border:0;border-radius:0}.ft.cards td{border-right:0}.ft.cards td:nth-child(3){display:flex}.ft.cards td > b,.ft.cards td > span{display:block}
    .ft.cards td.sd,.ft.cards td.tf{flex-direction:column;align-items:flex-start;gap:3px;text-align:left}.ft.cards td.sd b{font-size:16px}
    .ft.cards td.ac{flex-direction:column;align-items:stretch;min-width:0}.ft.cards tr.frm{padding:0}.ft.cards tr.frm td{display:block;padding:12px 0}
    .ft.cards td.du{align-items:center}.ft.cards td.du b{margin:0}
    .flow{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;list-style:none;margin:0;padding:0}.flow li{display:flex;gap:10px;align-items:center;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px 12px;font-size:13px}.flow b{flex:none;width:24px;height:24px;border-radius:99px;background:var(--grad);color:#fff;display:grid;place-items:center;font-size:12px}.flow em{font-style:normal;font-weight:700}@media (max-width:760px){.flow{grid-template-columns:1fr 1fr}}
    .brk{font-size:11px;font-weight:600;white-space:normal;min-width:150px;max-width:210px;margin-left:auto;line-height:1.3}
    .eq{display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:6px 12px;border-radius:12px;background:var(--surface);border:1px solid var(--line);font-size:13px}.eq i{font-style:normal;color:var(--muted)}.eq .pay{background:var(--good-soft);color:var(--good);padding:2px 9px;border-radius:99px}.ov{position:fixed;inset:0;z-index:60;background:rgb(10 20 45/.55);backdrop-filter:blur(3px);display:grid;place-items:center;padding:16px;animation:fade .15s}
    .rs-ov{position:fixed;inset:0;z-index:80;background:rgb(10 20 45/.55);backdrop-filter:blur(3px);display:grid;place-items:center;padding:16px;animation:fade .15s}
    .rs{width:min(520px,100%);max-height:92vh;overflow:auto;box-sizing:border-box;background:var(--surface);border-radius:22px;padding:30px 28px 24px;text-align:center;box-shadow:0 28px 70px rgb(10 20 45/.45);animation:rise .18s}
    .rs-ok{width:72px;height:72px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;background:#dcfce7;color:#15803d;font-size:38px;font-weight:800}
    .rs h2{margin:0;font-size:24px;color:var(--ink)}.rs-sub{margin:4px 0 18px;color:var(--muted);font-size:15px}
    .rs-d{margin:0 0 14px;text-align:left;border:1px solid var(--line);border-radius:14px;overflow:hidden}.rs-d>div{display:flex;justify-content:space-between;gap:14px;padding:12px 16px;border-bottom:1px solid var(--line);font-size:15px}.rs-d>div:last-child{border-bottom:0}
    .rs-d dt{color:var(--muted)}.rs-d dd{margin:0;font-weight:700;text-align:right}.rs-d .amt{background:#f0fdf4}.rs-d .amt dd{font-size:20px;color:#15803d}.rs-due{color:#b91c1c}
    .rs-note{margin:0 0 20px;color:var(--muted);font-size:14px}.rs-b{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}.rs-b .btn{min-width:150px;padding-top:11px;padding-bottom:11px;font-size:15px}
    @keyframes fade{from{opacity:0}}@keyframes rise{from{transform:translateY(12px);opacity:0}}
    .dlg{width:min(520px,100%);max-height:92vh;overflow:auto;background:var(--surface);border-radius:20px;box-shadow:0 24px 60px rgb(10 20 45/.4);animation:rise .18s}
    .dlg header{display:flex;gap:12px;align-items:center;padding:16px 18px;background:var(--grad);color:#fff;position:sticky;top:0}
    .dlg header h2{margin:0;font-size:18px;color:#fff}.dlg header p{margin:2px 0 0;opacity:.85;font-size:13px}
    .ico{width:42px;height:42px;border-radius:12px;background:rgb(255 255 255/.2);display:grid;place-items:center;font:700 22px var(--display)}
    .x{margin-left:auto;border:0;background:rgb(255 255 255/.2);color:#fff;width:32px;height:32px;border-radius:99px;cursor:pointer}
    .sum{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:14px 18px 4px}.sum div{background:var(--sunk);border-radius:12px;padding:8px 12px}
    .sum span{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}.sum b{font:700 17px var(--mono)}.sum .g b{color:var(--good)}.sum .b b{color:var(--bad)}
    .dlg form{padding:8px 18px 16px;display:grid;gap:12px}.dlg label,.dlg fieldset{display:grid;gap:4px;font-weight:600;font-size:13px;color:var(--muted);border:0;padding:0;margin:0}
    .dlg input{font:500 15px var(--body);color:var(--ink);width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--sunk)}.dlg input:focus{outline:2px solid var(--brand);outline-offset:0;background:var(--surface)}.dlg .amt{font:700 24px var(--mono);padding:10px 12px}
    .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .quick{display:flex;gap:8px;margin-top:-4px}.quick button{border:1px dashed var(--brand);background:none;color:var(--brand);border-radius:99px;padding:4px 12px;cursor:pointer;font-weight:600;font-size:13px}
    .modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(82px,1fr));gap:8px}
    .modes button{display:flex;align-items:center;justify-content:center;gap:5px;padding:9px 6px;border-radius:12px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer;font-weight:600;font-size:13px}
    .modes button.on{border-color:var(--brand);background:color-mix(in srgb,var(--brand) 10%,var(--surface));color:var(--brand)}
    .ftbox{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;justify-content:space-between;margin:8px 0 12px;padding:10px 14px;border:1px solid #bcd3f2;border-radius:10px;background:linear-gradient(90deg,#eaf2ff,#f4f8ff);color:#16417c;font-size:14px}.ftbox b{font-size:20px}.ftbox small{flex-basis:100%;color:#486a99}.ftbox.done{background:#eef8f0;border-color:#b9dfc2;color:#1c6b36}
    .bal{display:flex;justify-content:space-between;align-items:center;margin:8px 0;padding:10px 14px;border-radius:10px;font-size:14px}.bal b{font-size:19px}.bal.ok{background:#eaf8ee;border:1px solid #b9dfc2;color:#1c6b36}.bal.tot{background:#f1ecfb;border:1px solid #d3c6f0;color:#4a2f8f}.bal.tot b{color:#b3261e}
    .after{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:12px;background:var(--warn-soft);color:var(--warn)}.after b{font:700 18px var(--mono)}.after.ok{background:var(--good-soft);color:var(--good)}
    .acts{display:flex;gap:10px;justify-content:flex-end}.acts .btn{min-width:110px}
    .hist{padding:0 18px 16px}.hist summary{cursor:pointer;font-weight:600;color:var(--muted);font-size:13px}.hist ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}
    .hist li{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;justify-content:space-between;background:var(--sunk);border-radius:10px;padding:8px 10px;font-size:13px}
    @keyframes fade{from{opacity:0}}@keyframes rise{from{transform:translateY(12px);opacity:0}}
    @media (max-width:480px){.row2{grid-template-columns:1fr}.sum b{font-size:15px}}
    .ftabs{display:flex;gap:6px;flex-wrap:wrap}.ftabs button{border:1px solid var(--line);background:var(--surface);color:var(--ink);padding:8px 16px;border-radius:99px;font-weight:600;cursor:pointer}
    .ftabs button.on{background:var(--grad);color:#fff;border-color:transparent}.cnt{margin-left:6px;background:var(--accent-soft);color:var(--warn);border-radius:99px;padding:0 7px;font-size:12px}`],
})
export class FeesComponent implements OnInit {
  private api = inject(Api); private toast = inject(Toast); private auth = inject(Auth);
  /** Only the school principal records payments; the platform owner viewing a school can look but not receive money. */
  isPrincipal = () => this.auth.role() === 'ORG_ADMIN';
  tab = signal<'reg' | 'disc' | 'bulk' | 'plan'>('plan');
  plan = signal<any>(null); pBusy = signal(''); private pIn: Record<string, string> = {};
  bClass = ''; bMode = 'percent'; bVal = 0; bWhy = ''; bConfirm = signal(false); bBusy = signal(false); bResult = signal<any>(null); dd = signal<any>(null); dq = ''; dclass = ''; private td: any;
  rc = signal<any>(null); rList = signal<any[]>([]); rErr = signal(''); rBusy = signal(false); voidId = signal<number | null>(null);
  readonly modes = [{ v: 'CASH', t: 'Cash', i: '💵' }, { v: 'UPI', t: 'UPI', i: '📱' }, { v: 'CARD', t: 'Card', i: '💳' }, { v: 'CHEQUE', t: 'Cheque', i: '🧾' }, { v: 'BANK', t: 'Bank', i: '🏦' }];
  halfOf = (n: number) => Math.ceil(n / 2);
  @HostListener('document:keydown.escape') onEsc() { if (this.saved()) this.saved.set(null); else if (this.rc()) this.closeReceipt(); }
  closeReceipt() { this.rc.set(null); this.rErr.set(''); this.voidId.set(null); }
  rNo = ''; rAmt = 0; rMode = 'CASH'; rType = 'School fee'; parts = signal<any[] | null>(null); feeTypes = ['School fee', 'Tuition fee', 'Admission fee', 'Books fee', 'Transport fee', 'Hostel fee', 'Exam fee', 'Uniform fee', 'Other']; rDate = ''; rNote = ''; today = new Date().toISOString().slice(0, 10);
  ed = signal<any>(null); amt = 0; pct = 0; why = '';
  hs = signal<any>(null); hAmt = 0; hRoom = '';
  max0 = (n: number) => Math.max(0, n);
  pctOf = (r: any) => r.feeTotal ? Math.round(r.feeDiscount * 1000 / r.feeTotal) / 10 : 0;
  openHostel(r: any) { this.ed.set(null); this.rc.set(null); this.hs.set(this.hs()?.studentId === r.studentId ? null : r); this.hAmt = r.hostelFee || 0; this.hRoom = r.hostelRoom || ''; }
  saveHostel() {
    const r = this.hs(); if (!r) return;
    this.api.put('/fees/hostel/' + r.studentId, { fee: Number(this.hAmt) || 0, room: this.hRoom }).subscribe({ next: () => { this.toast.show(Number(this.hAmt) ? 'Hostel fee saved' : 'Hostel fee removed'); this.hs.set(null); this.load(); }, error: e => this.toast.show(errText(e), 6000) });
  }
  d = signal<any>(null); classes = signal<any[]>([]); q = ''; classCode = ''; status = 'all'; private t: any;
  ngOnInit() { this.api.get<any[]>('/school/classes').subscribe(c => this.classes.set(c)); this.loadPlan(); }
  feeFor = signal<string | null>(null);
  totalOf = (c: any) => (c.fee || 0) + (c.booksFee || 0) + (c.hostelFee || 0) + (c.busFee || 0);
  /** Fees saved before the school fee existed keep their old class part as the tuition fee. */
  tuitionOf = (c: any) => c.tuitionFee || (c.admissionFee || c.schoolFee || c.otherFee ? 0 : c.fee || 0);
  setCount = (cs: any[]) => cs.filter(c => this.totalOf(c) > 0).length;
  expected = (cs: any[]) => cs.reduce((a, c) => a + this.totalOf(c) * (c.students || 0), 0);
  feeSaved(r: any) { this.toast.show('Fee structure saved for ' + r.classCode + ' · ' + r.updated + ' students updated' + (r.skipped ? ', ' + r.skipped + ' skipped' : '')); this.feeFor.set(null); this.loadPlan(); }
  go(t: 'reg' | 'disc' | 'bulk' | 'plan') { this.tab.set(t); this.ed.set(null); this.bResult.set(null); this.bConfirm.set(false); if (t === 'disc') this.loadD(); else if (t === 'reg') this.load(); else if (t === 'plan') this.loadPlan(); }
  typedD() { clearTimeout(this.td); this.td = setTimeout(() => this.loadD(), 250); }
  loadD() { this.api.get('/fees/discounts', { q: this.dq, classCode: this.dclass }).subscribe(r => this.dd.set(r)); }
  typed() { clearTimeout(this.t); this.t = setTimeout(() => this.load(), 250); }
  load() { this.api.get('/fees', { q: this.q, classCode: this.classCode, status: this.status }).subscribe(r => this.d.set({ ...r, rows: sortByClass<any>(r.rows || []) })); }
  edit(r: any) { this.rc.set(null); this.hs.set(null); this.ed.set(this.ed()?.studentId === r.studentId ? null : r); this.amt = r.feeDiscount || 0; this.pct = r.feeTotal ? Math.round(this.amt * 1000 / r.feeTotal) / 10 : 0; this.why = r.discountReason || ''; }
  openReceipt(r: any) {
    this.ed.set(null); this.rErr.set(''); this.voidId.set(null);
    this.rc.set(r); this.rNo = ''; this.rAmt = r.feeDue; this.rMode = 'CASH'; this.rType = 'School fee'; this.rDate = this.today; this.rNote = ''; this.parts.set(null);
    this.api.get<any>('/fees/pending/' + r.studentId).subscribe({ next: x => { const all = x.types || []; const open = all.filter((t: any) => t.pending > 0); this.parts.set(all); if (open.length) { this.rType = open[0].type; this.rAmt = open[0].pending; } }, error: () => this.parts.set([]) });
    this.loadReceipts(r.studentId);
  }
  /** The student's fee types with what is due or paid for each (the plain list if the split could not be loaded). */
  typeOptions() { const p = this.parts(); return p && p.length ? p : this.feeTypes.map(type => ({ type, pending: null })); }
  /** The most that can be taken for the chosen fee type. */
  pendingOf(r: any): number { const t = (this.parts() || []).find((x: any) => x.type === this.rType); return t ? t.pending : r.feeDue; }
  left(n: number) { return Math.max(0, n - (Number(this.rAmt) || 0)); }
  curType() { return (this.parts() || []).find((x: any) => x.type === this.rType) || null; }
  typeChanged(r: any) { this.rAmt = this.pendingOf(r); }
  loadReceipts(id: number) { this.api.get<any[]>('/fees/payments', { studentId: id }).subscribe(l => this.rList.set(l)); }
  saveReceipt() {
    const r = this.rc(); if (!r) return;
    this.rErr.set(''); this.rBusy.set(true);
    this.api.post<any>('/fees/receipt', { studentId: r.studentId, receiptNo: this.rNo, amount: Number(this.rAmt), mode: this.rMode, date: this.rDate || null, note: this.rNote, feeType: this.rType }).subscribe({
      next: x => { this.rBusy.set(false); this.closeReceipt(); this.load(); this.saved.set({ id: x.receipt.id, receiptNo: x.receipt.receiptNo, amount: x.receipt.amount, feeType: x.receipt.feeType || 'School fee', name: r.name, due: x.feeDue }); },
      error: e => { this.rBusy.set(false); this.rErr.set(errText(e)); } });
  }
  saved = signal<any>(null);
  /** Opens the pay slip of one receipt, the same slip the parent sees. */
  viewSlip(p: { id: number }) {
    this.api.get<any>('/fees/slip/' + p.id).subscribe({ next: sl => { if (!openSlip(sl)) this.toast.show('Allow pop-ups to open the receipt'); }, error: e => this.toast.show(errText(e)) });
  }
  voidReceipt(p: any) {
    this.voidId.set(null); const r = this.rc();
    this.api.delete<any>('/fees/receipt/' + p.id).subscribe({ next: x => { this.toast.show('Receipt ' + p.receiptNo + ' cancelled'); if (r) { this.rc.set({ ...r, feeDue: x.feeDue, feePaid: x.feePaid }); this.rAmt = x.feeDue; this.loadReceipts(r.studentId); } this.load(); }, error: e => this.rErr.set(errText(e)) });
  }
  pctFrom() { const t = this.ed()?.feeTotal; this.pct = t ? Math.round((this.amt || 0) * 1000 / t) / 10 : 0; }
  amtFrom(total: number) { this.amt = Math.round(total * (this.pct || 0) / 100); }
  saveDiscount() {
    const r = this.ed(); if (!r) return;
    this.api.put('/fees/discount/' + r.studentId, { amount: Number(this.amt) || 0, reason: this.why }).subscribe({ next: () => { this.toast.show(Number(this.amt) ? 'Discount saved' : 'Discount removed'); this.ed.set(null); this.load(); this.loadD(); }, error: e => this.toast.show(errText(e)) });
  }
  loadPlan() { this.pIn = {}; this.api.get('/fees/structure').subscribe(r => this.plan.set(r)); }
  setIn(k: string, v: string) { this.pIn[k] = v; }
  private feeOf(k: string, current: number) { return k in this.pIn ? Number(this.pIn[k]) : current; }
  saveClassFee(c: any) {
    const fee = this.feeOf('c' + c.code, c.fee);
    if (!(fee >= 0) || !c.code) { this.toast.show('Enter the yearly fee for ' + c.code); return; }
    this.pBusy.set('c' + c.code);
    this.api.put<any>('/fees/class/' + c.code, { fee, booksFee: this.feeOf('k' + c.code, c.booksFee || 0) }).subscribe({
      next: r => { this.pBusy.set(''); this.toast.show('Fee for ' + r.classCode + ' set. ' + r.updated + ' students updated' + (r.skipped ? ', ' + r.skipped + ' skipped' : '')); this.loadPlan(); },
      error: e => { this.pBusy.set(''); this.toast.show(errText(e)); },
    });
  }
  saveBusFee(b: any) {
    const fee = this.feeOf('b' + b.id, b.fee);
    if (!(fee >= 0)) { this.toast.show('Enter the yearly fee for bus ' + b.code); return; }
    this.pBusy.set('b' + b.id);
    this.api.put<any>('/fees/bus/' + b.id, { fee }).subscribe({
      next: r => { this.pBusy.set(''); this.toast.show('Bus fee set. ' + r.updated + ' students updated' + (r.skipped ? ', ' + r.skipped + ' skipped' : '')); this.loadPlan(); },
      error: e => { this.pBusy.set(''); this.toast.show(errText(e)); },
    });
  }
  applyBulk() {
    this.bBusy.set(true);
    this.api.put<any>('/fees/discount-bulk', { classCode: this.bClass || null, mode: this.bMode, value: Number(this.bVal) || 0, reason: this.bWhy }).subscribe({
      next: r => { this.bBusy.set(false); this.bConfirm.set(false); this.bResult.set(r); this.toast.show(r.applied + ' students updated'); this.load(); this.loadD(); },
      error: e => { this.bBusy.set(false); this.bConfirm.set(false); this.toast.show(errText(e)); },
    });
  }
  remind() { this.api.post('/fees/remind', {}, { classCode: this.classCode, status: this.status }).subscribe({ next: (r: any) => this.toast.show(`${r.reminders} fee reminder(s) sent`), error: e => this.toast.show(errText(e)) }); }
}
