import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, errText } from '../../core/api.service';
import { ClassPipe, InrPipe } from '../../core/format';
import { resizePhoto } from '../../core/photo';
import { Toast } from '../../core/toast.service';

@Component({
  selector: 'app-parent-home', standalone: true, imports: [RouterLink, ClassPipe, InrPipe],
  styles: [`.kph{flex:none}.kimg{width:72px;height:72px;border-radius:16px;object-fit:cover;border:2px solid var(--line,#e2e8f0);display:block}`],
  template: `
  @if (d(); as d) {
  <div class="head"><div class="kid"><div class="kph">@if (d.photo) { <img class="kimg" [src]="d.photo" [alt]="'Photo of ' + d.name"> } @else { <div class="avatar">{{ d.name.charAt(0) }}</div> }</div><div><h1>{{ d.name }}</h1>
    <p class="sub" style="margin:2px 0 0">Class {{ d.classCode | cls }} · Roll {{ d.roll }} · Class teacher {{ d.classTeacher }}</p>
    <p style="margin:6px 0 0"><label class="btn sm">{{ d.photo ? 'Change photo' : 'Add photo' }}<input type="file" accept="image/*" hidden (change)="pick($event)"></label>@if (d.photo) { <button class="btn sm" type="button" (click)="drop()" style="margin-left:6px">Remove</button> }</p>
    @if (photoMsg()) { <p class="muted" style="margin:4px 0 0;font-size:13px">{{ photoMsg() }}</p> }</div></div></div>
  <div class="stack">
    <div class="kpis">
      <div class="kpi" [class.bad]="d.today==='ABSENT'" [class.good]="d.today==='PRESENT'"><div class="l">Today</div><div class="v" style="font-size:20px">{{ d.today === 'NOT_MARKED' ? 'Not taken yet' : d.today === 'ABSENT' ? 'Absent' : 'Present' }}</div></div>
      <div class="kpi"><div class="l">Attendance (30 days)</div><div class="v">{{ d.attendancePct }}%</div></div>
      <div class="kpi" [class.bad]="d.feeDue>0" [class.good]="d.feeDue===0"><div class="l">Fee due</div><div class="v">{{ d.feeDue ? (d.feeDue | inr) : 'Nil' }}</div></div>
      <div class="kpi"><div class="l">UT-1 average</div><div class="v">{{ avg(d) }}/50</div></div></div>
    @if (d.onlineLink) { <div class="note"><b>Online class</b>@if (d.onlineTime) { · {{ d.onlineTime }} } <a class="btn sm acc" [href]="d.onlineLink" target="_blank" rel="noopener noreferrer">Join online class</a></div> }
    @if (holiday(); as h) { <div class="note"><b>{{ h.status === 'ONGOING' ? 'Holiday on now' : 'Holiday' }}: {{ h.title }}</b> · {{ h.from }}{{ h.to !== h.from ? ' to ' + h.to : '' }}. School reopens {{ h.reopens }}. <a class="btn sm" routerLink="/holidays">All holidays</a></div> }
    @if (d.feeDue > 0) { <div class="note">{{ d.feeDue | inr }} school fee is pending. Pay at the school office. <a class="btn sm acc" routerLink="/child-fees">View fees</a></div> }
    <div class="grid2">
      <section class="panel"><div class="ph"><h2>Attendance · last 30 days</h2></div>
        <div class="days">@for (h of d.history; track h.date) { <span [class.a]="h.absent" [title]="h.absent ? 'Absent' : 'Present'">{{ h.date.slice(8) }}</span> }</div>
        <p class="muted" style="margin:10px 0 0;font-size:13px">Red = absent.</p></section>
      <section class="panel"><div class="ph"><h2>Marks · Unit Test 1</h2><a class="btn sm" routerLink="/child-marks">Details</a></div>
        <div class="feed">@for (m of d.marks; track m.subject) { <div class="it"><span>{{ m.subject }}</span><b class="mono" [style.color]="m.belowPass ? 'var(--bad)' : 'inherit'">{{ m.marks }}/{{ m.max }}</b></div> }</div></section>
    </div>
  </div>
  } @else if (error()) { <div class="err">{{ error() }}</div> } @else { <div class="empty"><span class="spin"></span> Loading…</div> }`,
})
export class ParentHomeComponent implements OnInit {
  private api = inject(Api); private toast = inject(Toast);
  photoMsg = signal('');
  d = signal<any>(null); error = signal(''); holiday = signal<any>(null);
  /** The parent picks a photo of the child; it is shrunk here and saved, then the principal and the class teacher see it on the student profile. */
  pick(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0]; (ev.target as HTMLInputElement).value = ''; if (!f) return; this.photoMsg.set('');
    resizePhoto(f).then(({ photo, thumb }) => this.api.put('/portal/parent/photo', { photo, thumb }).subscribe({ next: () => { this.d.update(x => ({ ...x, photo })); this.toast.show('Photo saved. The principal and class teacher can now see it.'); }, error: e => this.photoMsg.set(errText(e)) }), e => this.photoMsg.set(e.message));
  }
  drop() { this.api.delete('/portal/parent/photo').subscribe({ next: () => { this.d.update(x => ({ ...x, photo: null })); this.toast.show('Photo removed'); }, error: e => this.photoMsg.set(errText(e)) }); }
  avg = (d: any) => d.marks.length ? Math.round(d.marks.reduce((a: number, m: any) => a + m.marks, 0) / d.marks.length) : 0;
  ngOnInit() { this.api.get<any[]>('/holidays').subscribe({ next: r => this.holiday.set(r.find(h => h.status !== 'PAST') ?? null), error: () => {} }); this.api.get('/portal/parent').subscribe({ next: r => this.d.set(r), error: e => this.error.set(errText(e)) }); }
}
