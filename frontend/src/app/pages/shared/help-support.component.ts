import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api, errText } from '../../core/api.service';
import { Toast } from '../../core/toast.service';

export const TICKET_TYPES = ['Error / bug', 'Fees or payments', 'Attendance', 'Marks or progress report', 'Sign-in or password', 'Question / how do I', 'Transport', 'Timetable or leave', 'Something else'];
export const statusText = (s: string) => s === 'RESOLVED' ? 'Resolved' : s === 'IN_PROGRESS' ? 'In progress' : 'Open';

/** Principal, teacher and parent: raise a ticket to the Campus1Cloud team and follow its status and reply. */
@Component({
  selector: 'app-help-support', standalone: true, imports: [FormsModule, DatePipe],
  styles: [`.tabs2{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}.tabs2 button{border:1px solid var(--line);background:var(--surface);color:var(--ink);padding:9px 16px;border-radius:8px;font-weight:600;cursor:pointer}.tabs2 button.on{background:var(--brand);color:#fff;border-color:var(--brand)}
  .hs{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}.hs .f{flex:3 1 420px}.hs .r{flex:2 1 280px;display:flex;flex-direction:column;gap:12px}textarea{width:100%;font:inherit;resize:vertical}
  .rep{background:var(--sunk);border-radius:8px;padding:10px 12px;margin-top:8px;font-size:14px}`],
  template: `
  <div class="head"><div><h1>Help &amp; Support</h1><p class="sub">Something not working? Raise a ticket. The Campus1Cloud team sees it and replies here.</p></div></div>
  <div class="tabs2" role="tablist"><button role="tab" [class.on]="tab() === 'raise'" [attr.aria-selected]="tab() === 'raise'" (click)="tab.set('raise')">Raise a ticket</button><button role="tab" [class.on]="tab() === 'mine'" [attr.aria-selected]="tab() === 'mine'" (click)="tab.set('mine')">My tickets ({{ mine().length }})</button></div>
  @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
  @if (tab() === 'raise') {
    <div class="hs"><section class="panel f"><div class="ph"><h2>New support ticket</h2></div>
      <form class="form" (ngSubmit)="submit()">
        <div class="fgrid"><label>Issue type<select name="c" [(ngModel)]="f.category">@for (t of types; track t) { <option>{{ t }}</option> }</select></label>
          <label>Priority<select name="p" [(ngModel)]="f.priority"><option>Normal</option><option>High</option><option>Low</option></select></label></div>
        <label>Subject<input name="s" [(ngModel)]="f.subject" maxlength="120" placeholder="e.g. Error while saving marks"></label>
        <label>Describe the problem<textarea name="m" rows="4" [(ngModel)]="f.message" maxlength="2000" placeholder="What did you do, and what did you see?"></textarea></label>
        <div class="bar" style="margin:0"><button class="btn pri" type="submit" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Submit ticket' }}</button></div>
        <p class="muted" style="margin:0;font-size:12px">Your name, role and school are added automatically. You get a ticket number such as SUP-1023.</p>
      </form></section>
      <div class="r"><section class="panel"><div class="ph"><h2>Quick answers</h2></div><p style="margin:0;font-size:14px;line-height:1.9">How do I create an examination?<br>How do I send a progress report by Email or WhatsApp?<br>A student is missing from the class list<br>How do I take a fee payment?</p></section>
        <section class="panel"><b>Who sees my ticket?</b><p style="margin:4px 0 0;font-size:14px">Only you and the Campus1Cloud platform team. Other schools never see it.</p></section></div></div>
  } @else {
    @if (loaded() && !mine().length) { <div class="empty">No tickets yet.</div> }
    @for (t of mine(); track t.id) {
      <section class="panel"><div class="ph"><div><h2>{{ t.reference }} · {{ t.subject }}</h2><p class="sub" style="font-size:13px">{{ t.category }} · {{ t.priority }} priority · {{ t.updatedAt | date:'d MMM y, h:mm a' }}</p></div>
        <span class="pill" [class.good]="t.status === 'RESOLVED'" [class.warn]="t.status !== 'RESOLVED'">{{ text(t.status) }}</span></div>
        <p style="margin:0;white-space:pre-wrap">{{ t.message }}</p>
        @if (t.resolution) { <div class="rep"><b>Reply from Campus1Cloud:</b> {{ t.resolution }}</div> }
      </section> }
  }`,
})
export class HelpSupportComponent implements OnInit {
  private api = inject(Api); private toast = inject(Toast);
  types = TICKET_TYPES; text = statusText;
  tab = signal<'raise' | 'mine'>('raise'); mine = signal<any[]>([]); loaded = signal(false); busy = signal(false); error = signal('');
  f = { category: 'Error / bug', priority: 'Normal', subject: '', message: '' };
  ngOnInit() { this.load(); }
  load() { this.api.get<any[]>('/support/mine').subscribe({ next: r => { this.mine.set(r); this.loaded.set(true); }, error: e => { this.loaded.set(true); this.error.set(errText(e)); } }); }
  submit() {
    this.error.set(''); this.busy.set(true);
    this.api.post<any>('/support/tickets', this.f).subscribe({
      next: r => { this.busy.set(false); this.toast.show('Ticket ' + r.reference + ' raised'); this.f = { ...this.f, subject: '', message: '' }; this.load(); this.tab.set('mine'); },
      error: e => { this.busy.set(false); this.error.set(errText(e)); },
    });
  }
}
