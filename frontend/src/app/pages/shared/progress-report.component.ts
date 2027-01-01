import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errText } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { Toast } from '../../core/toast.service';
import { ClassPipe } from '../../core/format';

/** A student's progress report for one examination, with the Share panel (email / WhatsApp) for the school and the remarks boxes. */
@Component({
  selector: 'app-progress-report', standalone: true, imports: [FormsModule, ClassPipe],
  styles: [`
  .pr{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start}@media(max-width:980px){.pr{grid-template-columns:1fr}}
  .rcard{background:#fff;color:#1b2430;border:1px solid var(--line);border-radius:12px;padding:22px 24px}
  .rh{display:flex;align-items:center;gap:14px;border-bottom:2px solid #1e5fc6;padding-bottom:12px;margin-bottom:12px}
  .rh h2{margin:0;font:700 20px var(--display);text-transform:uppercase;letter-spacing:.02em}.rh p{margin:2px 0 0;color:#5b6676;font-size:13px}.rh .t{flex:1;text-align:center}
  .logo{width:54px;height:54px;border-radius:50%;background:#1e5fc6;color:#fff;display:grid;place-items:center;font:700 22px var(--display);flex:none}
  .ph{width:78px;height:96px;object-fit:cover;border:1px solid #c8d0dc;border-radius:6px;flex:none}.phi{width:78px;height:96px;border:1px dashed #c8d0dc;border-radius:6px;display:grid;place-items:center;font:700 28px var(--display);color:#98a2b3;flex:none}
  .ttl{text-align:center;font:700 15px var(--display);margin:8px 0 12px;text-transform:uppercase;letter-spacing:.04em}
  .info{display:flex;gap:16px;align-items:flex-start;margin-bottom:12px}.info .g{flex:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 16px;font-size:14px}.info .g span{color:#5b6676;margin-right:4px}
  table.mk{width:100%;border-collapse:collapse;font-size:14px}.mk th,.mk td{border:1px solid #c8d0dc;padding:7px 9px;text-align:center}.mk th{background:#e9f0fc}.mk td:first-child,.mk th:first-child{text-align:left}.mk tr.tot td{font-weight:700;background:#f5f8fd}.mk .low{color:#c0392b;font-weight:700}
  .ov{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0;font-size:14px}.ov b.p{color:#1b7a46}.ov b.f{color:#c0392b}
  .rm{border:1px solid #c8d0dc;border-radius:8px;padding:8px 10px;margin:8px 0;font-size:14px;min-height:42px}.rm small{display:block;color:#5b6676;margin-bottom:2px}
  .sg{display:flex;justify-content:space-between;align-items:flex-end;margin-top:30px;gap:12px}.sg div{flex:1;text-align:center;font-size:13px}.sg i{display:block;border-top:1px solid #1b2430;margin:0 14px 4px}
  .seal{width:92px;height:92px;box-sizing:border-box;border-radius:50%;border:3px double #1e5fc6;color:#1e5fc6;display:grid;place-items:center;text-align:center;font:700 8px/1.25 var(--display);padding:12px;overflow:hidden;word-break:break-word;flex:none;flex-grow:0!important}
  .sh .chk{display:flex;gap:16px;margin:8px 0}.sh .chk label{display:inline-flex;gap:6px;align-items:center;font-weight:400}.sh .chk input{width:auto}
  .sh .btns{display:grid;gap:8px;margin-top:10px}
  `],
  template: `
  <div class="head"><div><h1>Progress Report</h1><p class="sub">{{ staff ? 'Pick an examination, class and student to see the report card and share it with the parent.' : 'Your child\\'s report card for the published examinations.' }}</p></div>
    @if (r()) { <button class="btn" type="button" (click)="print()">🖨 Print / Download PDF</button> }</div>
  @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
  <div class="pr">
    <div>
      @if (staff || exams().length > 1) {
      <div class="bar" style="margin-bottom:12px">
        <select [(ngModel)]="exam" (change)="load()" aria-label="Examination">@for (e of exams(); track e.code) { <option [value]="e.code">{{ e.name }}</option> }</select>
        @if (staff) {
          <select [ngModel]="classCode()" (ngModelChange)="classCode.set($event); q.set(''); pickClass()" aria-label="Class">@for (c of classes(); track c) { <option [value]="c">Class {{ c | cls }}</option> }</select>
          <input type="search" [ngModel]="q()" (ngModelChange)="q.set($event); keepPick()" placeholder="Search student by name or roll no" aria-label="Search student" style="min-width:220px">
          <select [(ngModel)]="studentId" (change)="load()" aria-label="Student">@for (s of classStudents(); track s.id) { <option [ngValue]="s.id">{{ s.roll }}. {{ s.name }}</option> } @empty { <option [ngValue]="null">No student found</option> }</select> }
      </div> }
      @if (r(); as d) {
        <div class="rcard">
          <div class="rh"><div class="logo">{{ d.school.name.charAt(0) }}</div><div class="t"><h2>{{ d.school.name }}</h2><p>{{ d.school.place }}</p></div></div>
          <div class="ttl">Progress Report · {{ d.exam.name }} · {{ d.year }}</div>
          <div class="info">
            @if (d.student.photo) { <img class="ph" [src]="d.student.photo" [alt]="'Photo of ' + d.student.name"> } @else { <div class="phi" aria-hidden="true">{{ d.student.name.charAt(0) }}</div> }
            <div class="g"><div><span>Student:</span> <b>{{ d.student.name }}</b></div><div><span>Class:</span> {{ d.student.classCode | cls }}</div><div><span>Roll no:</span> {{ d.student.roll }}</div><div><span>Admission no:</span> {{ d.student.admissionNo || '–' }}</div>@if (d.student.parentName) { <div><span>Parent:</span> {{ d.student.parentName }}</div> }</div></div>
          <table class="mk"><thead><tr><th>Subject</th><th>Max marks</th><th>Marks</th><th>%</th><th>Grade</th></tr></thead><tbody>
            @for (m of d.subjects; track m.subject) { <tr><td>{{ m.subject }}</td><td>{{ m.max }}</td><td [class.low]="m.belowPass">{{ m.marks ?? '–' }}</td><td>{{ m.percentage ?? '–' }}</td><td>{{ m.grade || '–' }}</td></tr> }
            <tr class="tot"><td>Total</td><td>{{ d.total.max }}</td><td>{{ d.total.marks }}</td><td>{{ d.total.percentage }}</td><td>{{ d.total.grade || '–' }}</td></tr></tbody></table>
          <div class="ov"><span>Overall result:</span> <b [class.p]="d.result === 'PASS'" [class.f]="d.result === 'FAIL'">{{ d.result === 'PASS' ? 'PASS' : d.result === 'FAIL' ? 'FAIL' : 'INCOMPLETE (some marks not entered)' }}</b></div>
          <div class="rm"><small>Class teacher's remarks</small>{{ d.teacherRemark || '–' }}</div>
          <div class="rm"><small>Parent's remarks</small>{{ d.parentRemark || '–' }}</div>
          <div class="sg"><div><i></i>Parent signature</div><div><i></i>{{ d.classTeacher || 'Class teacher' }}<br><span class="muted">Class teacher</span></div><div class="seal">{{ d.school.name.toUpperCase() }}</div><div><i></i>{{ d.principal || 'Principal' }}<br><span class="muted">Principal</span></div></div>
        </div>
        <section class="panel" style="margin-top:12px"><div class="ph2"><h2 style="font-size:16px;margin:0 0 6px">{{ isParent ? 'Your remark' : 'Class teacher\\'s remark' }}</h2></div>
          <textarea [(ngModel)]="remark" rows="2" maxlength="300" style="width:100%" [placeholder]="isParent ? 'Write a note for the class teacher' : 'Write a remark for the report card'" aria-label="Remark"></textarea>
          <div class="bar" style="margin:8px 0 0"><button class="btn pri" type="button" (click)="saveRemark()" [disabled]="busy()">Save remark</button></div></section>
      } @else if (loaded()) { <div class="empty">{{ isParent ? 'No published result yet. The report appears here as soon as the school publishes it.' : 'Choose a class and a student.' }}</div> }
    </div>
    @if (staff) {
    <section class="panel sh"><div class="ph2"><h2 style="font-size:16px;margin:0 0 6px">Share Progress Report</h2></div>
      <p class="muted" style="margin:0 0 6px;font-size:13px">Send this report to the parent of {{ r()?.student?.name || 'the selected student' }}.</p>
      <div class="chk"><label><input type="checkbox" [(ngModel)]="viaEmail"> Email</label><label><input type="checkbox" [(ngModel)]="viaWa"> WhatsApp</label></div>
      @if (r(); as d) { <p class="muted" style="margin:0;font-size:12px">{{ d.student.parentEmail ? 'Email: ' + d.student.parentEmail : 'No parent email on file' }} · {{ d.student.parentPhone ? 'Phone: ' + d.student.parentPhone : 'No phone on file' }}</p> }
      <label style="margin-top:8px">Message (optional)<textarea [(ngModel)]="message" rows="3" maxlength="1000"></textarea></label>
      <div class="btns">
        <button class="btn" type="button" (click)="sendEmail()" [disabled]="busy() || !r()">✉ Send via Email</button>
        <button class="btn" type="button" (click)="sendWa()" [disabled]="!r()">💬 Send via WhatsApp</button>
        <button class="btn pri" type="button" (click)="shareAll()" [disabled]="busy() || !r() || (!viaEmail && !viaWa)">Share Progress Report</button></div>
    </section> }
  </div>`,
})
export class ProgressReportComponent implements OnInit {
  private api = inject(Api); private auth = inject(Auth); private toast = inject(Toast);
  role = this.auth.effectiveRole(); staff = this.role !== 'PARENT'; isParent = !this.staff;
  exams = signal<any[]>([]); classes = signal<string[]>([]); students = signal<any[]>([]); r = signal<any>(null); error = signal(''); loaded = signal(false); busy = signal(false);
  exam = ''; classCode = signal(''); q = signal(''); studentId: number | null = null; remark = ''; message = ''; viaEmail = true; viaWa = false;
  classStudents = computed(() => { const t = this.q().trim().toLowerCase(); return this.students().filter(s => s.classCode === this.classCode() && (!t || String(s.name).toLowerCase().includes(t) || String(s.roll) === t)); });
  ngOnInit() {
    if (this.staff) {
      this.api.get<any>('/exams').subscribe({ next: r => { this.exams.set(r.exams.filter((e: any) => e.active !== false)); this.exam = this.exams()[0]?.code ?? ''; this.init2(); }, error: e => this.error.set(errText(e)) });
    } else {
      this.api.get<any>('/results/mine').subscribe({ next: r => { const l: any[] = r.results ?? []; this.exams.set(l.map(x => ({ code: x.exam, name: x.examName }))); this.exam = l.length ? l[l.length - 1].exam : ''; this.load(); }, error: e => { this.loaded.set(true); this.error.set(errText(e)); } });
    }
  }
  private init2() {
    const done = (codes: string[]) => { this.classes.set(codes); this.classCode.set(codes[0] ?? ''); this.api.get<any[]>('/school/students').subscribe({ next: all => { this.students.set(all.filter(s => codes.includes(s.classCode))); this.classCode.set(codes.find(c => this.students().some(s => s.classCode === c)) ?? codes[0] ?? ''); this.pickClass(); }, error: e => this.error.set(errText(e)) }); };
    if (this.role === 'TEACHER') this.api.get<any>('/portal/teacher').subscribe({ next: p => done(p.myClasses), error: e => this.error.set(errText(e)) });
    else this.api.get<any[]>('/school/classes').subscribe({ next: c => done(c.map(x => x.code)), error: e => this.error.set(errText(e)) });
  }
  keepPick() { const l = this.classStudents(); if (!l.some(s => s.id === this.studentId)) { this.studentId = l[0]?.id ?? null; this.load(); } }
  pickClass() { this.studentId = this.classStudents()[0]?.id ?? null; this.load(); }
  load() {
    this.error.set('');
    if (this.staff && !this.studentId) { this.r.set(null); this.loaded.set(true); return; }
    if (!this.exam) { this.r.set(null); this.loaded.set(true); return; }
    const q: any = { exam: this.exam }; if (this.staff) q.studentId = this.studentId;
    this.api.get<any>('/progress', q).subscribe({ next: d => { this.r.set(d); this.remark = this.isParent ? d.parentRemark : d.teacherRemark; this.loaded.set(true); }, error: e => { this.r.set(null); this.loaded.set(true); this.error.set(errText(e)); } });
  }
  saveRemark() {
    const d = this.r(); if (!d) return; this.busy.set(true);
    const body: any = { studentId: d.student.id, exam: d.exam.code }; if (this.isParent) body.parentRemark = this.remark; else body.teacherRemark = this.remark;
    this.api.put('/progress/remarks', body).subscribe({ next: () => { this.busy.set(false); this.toast.show('Remark saved'); this.load(); }, error: e => { this.busy.set(false); this.error.set(errText(e)); } });
  }
  text() {
    const d = this.r(); if (!d) return '';
    const m = this.message.trim() || `Dear Parent, please find ${d.student.name}'s progress report for ${d.exam.name}.`;
    return `${m}\n\n${d.school.name}\n${d.exam.name} · Class ${d.student.classCode}\nTotal: ${d.total.marks}/${d.total.max} (${d.total.percentage}%) · Grade ${d.total.grade || '-'} · ${d.result === 'PASS' ? 'Pass' : d.result === 'FAIL' ? 'Fail' : 'Incomplete'}`;
  }
  sendEmail(then?: () => void) {
    const d = this.r(); if (!d) return; this.error.set(''); this.busy.set(true);
    this.api.post<any>('/progress/share', { studentId: d.student.id, exam: d.exam.code, message: this.message }).subscribe({ next: x => { this.busy.set(false); this.toast.show('Emailed to ' + x.to); then?.(); }, error: e => { this.busy.set(false); this.error.set(errText(e)); } });
  }
  sendWa() {
    const d = this.r(); if (!d) return;
    let n = String(d.student.parentPhone ?? '').replace(/\D/g, ''); if (n.length === 10) n = '91' + n;
    if (n.length < 11) { this.error.set('This student has no valid phone number on file for WhatsApp.'); return; }
    window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(this.text()), '_blank', 'noopener');
  }
  shareAll() { if (this.viaEmail) this.sendEmail(() => { if (this.viaWa) this.sendWa(); }); else if (this.viaWa) this.sendWa(); }
  print() { document.body.classList.add('print-rc'); setTimeout(() => { window.print(); document.body.classList.remove('print-rc'); }, 50); }
}
