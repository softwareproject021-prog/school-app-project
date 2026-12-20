import { Component, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import readXlsxFile from 'read-excel-file/browser';
import { Api, errText } from '../../core/api.service';
import { inject } from '@angular/core';

/** One student row, with the sheet's own row number (row 1 is the header). */
interface Row { uid: number; line: number; name: string; parentName: string; phone: string; dob: string; gender: string; bloodGroup: string; category: string; aadhaarNo: string; email: string;
  address: string; altPhone: string; fatherOccupation: string; motherName: string; motherOccupation: string; busRoute: string; classCode: string; problem?: string; }

/** Header of each column, as written in the template, and the other spellings that are accepted. */
const COLS: { key: keyof Row; head: string; names: string[] }[] = [
  { key: 'name', head: 'Student Name', names: ['studentname', 'name', 'student'] },
  { key: 'parentName', head: 'Parent Name', names: ['parentname', 'parent', 'fathername', 'guardianname', 'parentguardian'] },
  { key: 'phone', head: 'Parent Phone', names: ['parentphone', 'phone', 'mobile', 'phonenumber', 'parentmobile'] },
  { key: 'dob', head: 'Date of Birth', names: ['dateofbirth', 'dob', 'birthdate'] },
  { key: 'gender', head: 'Gender', names: ['gender', 'sex'] },
  { key: 'bloodGroup', head: 'Blood Group', names: ['bloodgroup', 'blood'] },
  { key: 'category', head: 'Category', names: ['category', 'caste'] },
  { key: 'aadhaarNo', head: 'Aadhaar Number', names: ['aadhaarnumber', 'aadhaar', 'aadhar', 'aadharnumber', 'aadhaarno'] },
  { key: 'email', head: 'Student Email', names: ['studentemail', 'email', 'emailid'] },
  { key: 'address', head: 'Address', names: ['address'] },
  { key: 'altPhone', head: 'Alternative Contact', names: ['alternativecontact', 'altphone', 'alternatephone', 'alternativephone'] },
  { key: 'fatherOccupation', head: "Father's Occupation", names: ['fathersoccupation', 'fatheroccupation', 'fathersguardiansoccupation', 'guardianoccupation'] },
  { key: 'motherName', head: "Mother's Name", names: ['mothersname', 'mothername'] },
  { key: 'motherOccupation', head: "Mother's Occupation", names: ['mothersoccupation', 'motheroccupation'] },
  { key: 'busRoute', head: 'Bus Route', names: ['busroute', 'bus', 'transport', 'busnumber'] },
  { key: 'classCode', head: 'Class', names: ['class', 'classcode', 'grade'] },
];
const norm = (v: any) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Reads one CSV text into rows of cells (quotes, commas inside quotes and Windows line ends are handled). */
function parseCsv(text: string): string[][] {
  const out: string[][] = []; let row: string[] = []; let cell = ''; let q = false;
  const t = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  return out;
}
/** A date typed in the sheet (Excel date, 2015-06-30 or 30-06-2015) as 2015-06-30; anything else is left for the server to refuse. */
function isoDate(v: any): string {
  if (v instanceof Date && !isNaN(+v)) return v.getUTCFullYear() + '-' + String(v.getUTCMonth() + 1).padStart(2, '0') + '-' + String(v.getUTCDate()).padStart(2, '0');
  const s = String(v ?? '').trim(); if (!s) return '';
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s); if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s); if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  return s;
}

/** Upload the students of one class from an Excel or CSV sheet. The class is chosen first, so the sheet needs no class column. */
@Component({
  selector: 'app-bulk-import', standalone: true, imports: [FormsModule, RouterLink],
  template: `
  @if (result(); as r) {
    <section class="panel bi-done"><div class="bi-tick" aria-hidden="true">✓</div>
      <h2>Class {{ r.classCode }} imported</h2><p class="muted">{{ r.created }} student{{ r.created === 1 ? '' : 's' }} added to Class {{ r.classCode }}. Each has a roll number, an admission number and the class fee.</p>
      <div class="bar" style="justify-content:center"><a class="btn pri" routerLink="/students">See the students</a><button class="btn" type="button" (click)="reset()">Import another class</button></div>
    </section>
  } @else {
  <section class="panel"><div class="ph"><h2>Import a class from Excel or CSV</h2></div>
    <ol class="bi-steps">
      <li><span class="n">1</span><div><b>Choose the class</b><p class="muted">Every student in the sheet is added to this class.</p>
        <select [(ngModel)]="classCode" name="bcls" (ngModelChange)="clear()" aria-label="Class for the upload"><option value="" disabled>Choose a class</option>@for (c of classes(); track c.code) { <option [value]="c.code">Class {{ c.code }}</option> }</select>
        @if (feeNote(); as n) { <p class="bi-fee">Every student gets this class's fees automatically: tuition ₹{{ n.c.fee || 0 }}@if (n.c.booksFee) { + books ₹{{ n.c.booksFee }} }@if (n.c.hostelFee) { + hostel ₹{{ n.c.hostelFee }} }@if (n.c.busFee) { + class bus ₹{{ n.c.busFee }} } = <b>₹{{ n.t }}</b> a year. A bus chosen for a student replaces the class bus fee.</p> }</div></li>
      <li><span class="n">2</span><div><b>Get the sheet</b><p class="muted">Download the template, fill one row per student, then save it as Excel (.xlsx) or CSV.</p>
        <button class="btn" type="button" (click)="template()">⬇ Download template</button></div></li>
      <li><span class="n">3</span><div><b>Upload it</b><p class="muted">Columns: Student Name, Parent Name and Parent Phone are required. The rest are optional.</p>
        <label class="bi-drop" [class.over]="over()" [class.off]="!classCode" (dragover)="drag($event, true)" (dragleave)="drag($event, false)" (drop)="drop($event)">
          <input type="file" accept=".xlsx,.csv,text/csv" (change)="pick($event)" [disabled]="!classCode" aria-label="Choose the Excel or CSV file">
          <span class="ic" aria-hidden="true">⇪</span><b>{{ classCode ? (file() || 'Drop the file here, or click to choose') : 'Choose a class first' }}</b><small>.xlsx or .csv · up to 500 students</small></label></div></li>
    </ol>
    @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
    @if (busy()) { <p class="muted">Reading the file…</p> }
  </section>
  @if (rows().length) {
    <section class="panel"><div class="ph"><h2>Check before importing</h2>
      <span class="pill" [class.good]="!bad()" [class.bad]="bad()">{{ rows().length }} student{{ rows().length === 1 ? '' : 's' }} found{{ bad() ? ' · ' + bad() + ' to fix' : '' }}</span></div>
      @if (serverErrors().length) { <div class="err" role="alert"><b>Nobody was added. Fix these rows and upload again:</b><ul>@for (e of serverErrors(); track e.row) { <li>Row {{ e.row }}{{ e.name ? ' (' + e.name + ')' : '' }}: {{ e.message }}</li> }</ul></div> }
      <div class="bi-tools"><p class="muted" style="margin:0;font-size:13px">Missing something? Type it into the row below. Nothing is saved until you click Import.</p>
        <span class="bar" style="margin:0"><label class="bi-only"><input type="checkbox" [(ngModel)]="onlyBad" name="obad" [disabled]="!bad()"> Show only rows to fix</label><button class="btn sm" type="button" (click)="addRow()">+ Add a student</button></span></div>
      <div class="tw bi-tw"><table class="tbl bi-tbl"><thead><tr><th>Row</th><th>Student name *</th><th>Parent name *</th><th>Parent phone *</th><th>Date of birth</th><th>Gender</th><th>Email</th><th>Bus</th><th>Status</th><th><span class="sr">Remove</span></th></tr></thead><tbody>
        @for (r of shown(); track r.uid) { <tr [class.bi-bad]="r.problem">
          <td>{{ r.line || 'new' }}</td>
          <td><input [(ngModel)]="r.name" [name]="'n' + r.uid" (ngModelChange)="touch()" [class.miss]="!r.name.trim()" aria-label="Student name" maxlength="60" placeholder="required"></td>
          <td><input [(ngModel)]="r.parentName" [name]="'p' + r.uid" (ngModelChange)="touch()" [class.miss]="!r.parentName.trim()" aria-label="Parent name" maxlength="60" placeholder="required"></td>
          <td><input [(ngModel)]="r.phone" [name]="'h' + r.uid" (ngModelChange)="touch()" [class.miss]="r.phone.replace(NON_DIGIT, '').length < 7" aria-label="Parent phone" inputmode="tel" maxlength="20" placeholder="required"></td>
          <td><input type="date" [(ngModel)]="r.dob" [name]="'d' + r.uid" (ngModelChange)="touch()" aria-label="Date of birth"></td>
          <td><select [(ngModel)]="r.gender" [name]="'g' + r.uid" (ngModelChange)="touch()" aria-label="Gender"><option value="">—</option><option>Male</option><option>Female</option><option>Other</option>@if (r.gender && !['Male','Female','Other'].includes(r.gender)) { <option [value]="r.gender">{{ r.gender }}</option> }</select></td>
          <td><input type="email" [(ngModel)]="r.email" [name]="'e' + r.uid" (ngModelChange)="touch()" [class.miss]="!!r.email && !EMAIL_OK.test(r.email.trim())" aria-label="Email" maxlength="80" placeholder="optional"></td>
          <td><select [(ngModel)]="r.busRoute" [name]="'b' + r.uid" (ngModelChange)="touch()" aria-label="Bus"><option value="">Class default</option>@for (b of buses(); track b.id) { <option [value]="b.code">{{ b.code }} · {{ b.name }} (₹{{ b.fee }})</option> }@if (r.busRoute && !busKnown(r.busRoute)) { <option [value]="r.busRoute">{{ r.busRoute }}</option> }</select></td>
          <td>@if (r.problem) { <span class="pill bad">{{ r.problem }}</span> } @else { <span class="pill good">OK</span> }</td>
          <td><button class="btn sm" type="button" (click)="remove(r)" [attr.aria-label]="'Remove row ' + (r.line || 'new')">✕</button></td></tr> }
      </tbody></table></div>
      <div class="bar" style="margin-top:12px"><button class="btn pri" type="button" (click)="send()" [disabled]="sending() || bad() > 0 || !rows().length">{{ sending() ? 'Importing…' : 'Import ' + rows().length + ' students into Class ' + classCode }}</button><button class="btn" type="button" (click)="clear()">Choose another file</button></div>
    </section>
  }
  }`,
  styles: [`.bi-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:18px}
    .bi-steps li{display:flex;gap:14px;align-items:flex-start}.bi-steps .n{flex:none;width:30px;height:30px;border-radius:50%;background:var(--accent,#1e5fc6);color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center}
    .bi-steps p{margin:2px 0 8px;font-size:13px}.bi-steps select{min-width:200px}
    .bi-drop{display:flex;flex-direction:column;align-items:center;gap:4px;padding:22px;border:2px dashed var(--line);border-radius:12px;background:var(--sunk);text-align:center;cursor:pointer;max-width:520px}
    .bi-drop.over{border-color:#1e5fc6;background:#eef4fc}.bi-drop.off{opacity:.55;cursor:not-allowed}.bi-drop input{position:absolute;opacity:0;width:1px;height:1px}
    .bi-drop .ic{font-size:26px;color:#1e5fc6}.bi-drop small{color:var(--muted)}
    .bi-bad td{background:var(--bad-soft)}.bi-done{text-align:center;padding:34px 16px}.bi-tick{width:72px;height:72px;border-radius:50%;background:#e4f5ea;color:#17703c;font-size:40px;line-height:72px;margin:0 auto 10px}
    .err ul{margin:6px 0 0;padding-left:20px}
    .bi-tools{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:space-between;align-items:center;margin-bottom:10px}.bi-only{display:inline-flex;gap:6px;align-items:center;font-size:13px;text-transform:none;letter-spacing:0;color:var(--ink,#16233b)}
    .bi-tw{max-height:440px;overflow:auto}.bi-tbl input,.bi-tbl select{width:100%;min-width:92px;padding:6px 8px;font-size:14px}.bi-tbl input.miss{border-color:#d93f3f;background:#fff5f4}.bi-tbl td{vertical-align:middle}
    .bi-fee{margin:8px 0 0;padding:8px 10px;border-radius:8px;background:#eef5ff;color:#16417c;font-size:13px;max-width:560px}
    .sr{position:absolute;left:-9999px}`],
})
export class BulkImportComponent {
  classes = input<any[]>([]); buses = input<any[]>([]);
  feeNote() { const c = this.classes().find(x => x.code === this.classCode); if (!c) return null; const t = (c.fee || 0) + (c.booksFee || 0) + (c.hostelFee || 0) + (c.busFee || 0); return { c, t }; }
  private api = inject(Api);
  classCode = ''; file = signal(''); over = signal(false); busy = signal(false); sending = signal(false); error = signal('');
  rows = signal<Row[]>([]); serverErrors = signal<any[]>([]); result = signal<any>(null);
  NON_DIGIT = /\D/g; EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; onlyBad = false; private uid = 0;
  bad = () => this.rows().filter(r => r.problem).length;
  /** Rows stay in the order of the sheet, so a row does not jump away while it is being fixed. */
  shown = () => this.onlyBad ? this.rows().filter(r => r.problem) : this.rows();
  /** Why a row cannot be imported yet, or nothing when it is fine. */
  check(r: Row): string | undefined {
    if (!r.name.trim()) return 'Student name is missing';
    if (!r.parentName.trim()) return 'Parent name is missing';
    if (r.phone.replace(/\D/g, '').length < 7) return 'Parent phone is missing';
    if (r.dob && !/^\d{4}-\d{2}-\d{2}$/.test(r.dob)) return 'Pick the date of birth again';
    if (r.dob && r.dob >= new Date().toISOString().slice(0, 10)) return 'Date of birth must be in the past';
    if (r.email && !this.EMAIL_OK.test(r.email.trim())) return 'Email is not valid';
    if (r.busRoute && !this.busKnown(r.busRoute)) return 'Bus "' + r.busRoute + '" is not one of the school buses';
    if (r.classCode && r.classCode.toLowerCase() !== this.classCode.toLowerCase()) return 'This row is for class ' + r.classCode;
    return undefined;
  }
  /** Called after any typing in a row: re-checks every row and refreshes the counts. */
  touch() { this.serverErrors.set([]); this.rows.update(a => { a.forEach(r => r.problem = this.check(r)); if (!this.bad()) this.onlyBad = false; return [...a]; }); }
  busKnown(v: string) { const q = (v || '').trim().toLowerCase(); return this.buses().some(b => String(b.code).toLowerCase() === q || String(b.name).toLowerCase() === q); }
  addRow() { const r: Row = { uid: ++this.uid, line: 0, name: '', parentName: '', phone: '', dob: '', gender: '', bloodGroup: '', category: '', aadhaarNo: '', email: '', address: '', altPhone: '', fatherOccupation: '', motherName: '', motherOccupation: '', busRoute: '', classCode: '' };
    this.onlyBad = false; this.rows.update(a => [r, ...a]); this.touch(); }
  remove(r: Row) { this.rows.update(a => a.filter(x => x !== r)); this.touch(); }

  template() {
    const head = COLS.filter(c => c.key !== 'classCode').map(c => c.head);
    const ex = ['Anil Kumar', 'Suresh Kumar', '9876543210', '2015-06-30', 'Male', 'B+', 'General', '', '', '12-3 Main Road', '', 'Farmer', 'Lakshmi', 'Homemaker'];
    const q = (v: string) => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    const csv = '\uFEFF' + [head, ex].map(r => r.map(q).join(',')).join('\r\n') + '\r\n';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'students-template' + (this.classCode ? '-class-' + this.classCode : '') + '.csv'; a.click(); URL.revokeObjectURL(a.href);
  }
  clear() { this.rows.set([]); this.file.set(''); this.error.set(''); this.serverErrors.set([]); }
  reset() { this.clear(); this.result.set(null); this.classCode = ''; }
  drag(e: DragEvent, on: boolean) { e.preventDefault(); if (this.classCode) this.over.set(on); }
  drop(e: DragEvent) { e.preventDefault(); this.over.set(false); const f = e.dataTransfer?.files?.[0]; if (f && this.classCode) this.read(f); }
  pick(e: Event) { const i = e.target as HTMLInputElement; const f = i.files?.[0]; if (f) this.read(f); i.value = ''; }

  async read(f: File) {
    this.clear(); this.file.set(f.name);
    if (f.size > 10 * 1024 * 1024) { this.error.set('The file is bigger than 10 MB.'); return; }
    this.busy.set(true);
    try {
      let cells: any[][];
      if (/\.xlsx$/i.test(f.name)) { const sheets: any = await readXlsxFile(f); cells = (Array.isArray(sheets) && sheets[0] && 'data' in sheets[0] ? sheets[0].data : sheets) as any[][]; }
      else if (/\.(csv|txt)$/i.test(f.name)) cells = parseCsv(await f.text());
      else { this.error.set('Choose an Excel (.xlsx) or CSV (.csv) file. Old .xls files: open them in Excel and save as .xlsx.'); this.busy.set(false); return; }
      this.build(cells);
    } catch { this.error.set('This file could not be read. Download the template, fill it in and try again.'); }
    this.busy.set(false);
  }
  private build(cells: any[][]) {
    const head = (cells[0] ?? []).map(norm);
    const col = (c: typeof COLS[number]) => head.findIndex(h => c.names.includes(h));
    const idx = COLS.map(col);
    const miss = COLS.filter((c, i) => idx[i] < 0 && ['name', 'parentName', 'phone'].includes(c.key as string)).map(c => c.head);
    if (miss.length) { this.error.set('The sheet needs a "' + miss.join('", "') + '" column in the first row. Download the template to see the layout.'); return; }
    const out: Row[] = [];
    for (let i = 1; i < cells.length; i++) {
      const r = cells[i] ?? []; if (!r.some(x => String(x ?? '').trim() !== '')) continue;
      const row: any = { uid: ++this.uid, line: i + 1 };
      COLS.forEach((c, k) => { const v = idx[k] < 0 ? '' : r[idx[k]]; row[c.key] = c.key === 'dob' ? isoDate(v) : String(v ?? '').trim(); });
      row.problem = this.check(row);
      out.push(row);
    }
    if (!out.length) { this.error.set('The sheet has no students below the header row.'); return; }
    if (out.length > 500) { this.error.set('The sheet has ' + out.length + ' students. Upload at most 500 at a time.'); return; }
    this.onlyBad = false; this.rows.set(out);
  }
  send() {
    this.sending.set(true); this.serverErrors.set([]); this.error.set('');
    const rows = this.rows().map(({ uid, line, problem, ...r }) => ({ ...r, gender: r.gender || null, dob: r.dob || null, classCode: r.classCode || null }));
    this.api.post<any>('/school/students/bulk', { classCode: this.classCode, rows }).subscribe({
      next: r => { this.sending.set(false); if (r.ok) this.result.set(r); else { this.serverErrors.set(r.errors ?? []); } },
      error: e => { this.sending.set(false); this.error.set(errText(e)); } });
  }
}
