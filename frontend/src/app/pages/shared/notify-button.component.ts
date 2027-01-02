import { Component, inject, input, signal } from '@angular/core';
import { Api, errText } from '../../core/api.service';
import { Toast } from '../../core/toast.service';

/**
 * A "notify parents" button with a confirmation box. It first asks the server how many people would get the message (dry run),
 * shows a preview, and sends only when the user presses "Send now". Afterwards it lists one-tap WhatsApp links for each parent.
 */
@Component({
  selector: 'app-notify-button', standalone: true,
  styles: [`.nb-back{position:fixed;inset:0;background:rgba(10,20,40,.45);display:grid;place-items:center;z-index:80;padding:16px}.nb-box{background:var(--card,#fff);border-radius:14px;padding:18px;max-width:460px;width:100%;max-height:88vh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.25)}.nb-box h3{margin:0 0 8px}.nb-prev{background:var(--bg,#f3f6fb);border-radius:10px;padding:10px 12px;font-size:13px;margin:10px 0;white-space:pre-wrap}.nb-act{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}.nb-wa{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-top:1px solid var(--line,#e3e8f0);font-size:14px}.nb-wa a{background:#25d366;color:#fff;border-radius:8px;padding:5px 12px;font-weight:600;text-decoration:none;white-space:nowrap}`],
  template: `
  <button class="btn acc" [class.sm]="small()" [disabled]="disabled() || busy()" (click)="open()">🔔 {{ label() }}</button>
  @if (show()) {
    <div class="nb-back" (click)="close()"><div class="nb-box" (click)="$event.stopPropagation()" role="dialog" aria-modal="true">
      @if (!done()) {
        <h3>{{ label() }}</h3>
        @if (info(); as i) {
          @if (i.parents + i.teachers === 0) { <p>Nobody to send to yet. Enter the marks or set the classes first.</p> }
          @else { <p>Send to <b>{{ i.parents }} parent{{ i.parents === 1 ? '' : 's' }}</b>@if (i.teachers) { and <b>{{ i.teachers }} teacher{{ i.teachers === 1 ? '' : 's' }}</b> }<br><span class="muted">By app notification and email.</span></p>
            <div class="nb-prev">{{ i.preview }}</div> }
        } @else { <p>Checking…</p> }
        @if (err()) { <div class="err">{{ err() }}</div> }
        <div class="nb-act"><button class="btn" (click)="close()">Cancel</button><button class="btn pri" [disabled]="busy() || !info() || info().parents + info().teachers === 0" (click)="send()">{{ busy() ? 'Sending…' : 'Send now' }}</button></div>
      } @else {
        <h3>Sent ✓</h3>
        <p>{{ info().parents }} parent{{ info().parents === 1 ? '' : 's' }}@if (info().teachers) { and {{ info().teachers }} teachers } got the app notification and email. Want WhatsApp too? Tap a name; WhatsApp opens with the message ready.</p>
        @for (x of info().items; track x.student) { <div class="nb-wa"><span><b>{{ x.student }}</b><br><span class="muted">{{ x.parent }}</span></span>
          @if (wa(x.phone); as n) { <a [href]="'https://wa.me/' + n + '?text=' + enc(x.message)" target="_blank" rel="noopener">WhatsApp</a> } @else { <span class="muted">No number</span> }</div> }
        <div class="nb-act"><button class="btn pri" (click)="close()">Done</button></div>
      }
    </div></div>
  }`,
})
export class NotifyButtonComponent {
  private api = inject(Api); private toast = inject(Toast);
  path = input.required<string>();           // e.g. /marks (added after /notify)
  body = input<any>({});
  label = input('Notify parents');
  small = input(false);
  disabled = input(false);
  show = signal(false); busy = signal(false); done = signal(false); info = signal<any>(null); err = signal('');
  enc = encodeURIComponent;
  wa(p: string) { const d = (p || '').replace(/\D/g, ''); return d.length === 10 ? '91' + d : d.length >= 11 ? d : ''; }
  open() {
    this.show.set(true); this.done.set(false); this.info.set(null); this.err.set(''); this.busy.set(true);
    this.api.post<any>('/notify' + this.path(), { ...this.body(), dryRun: true }).subscribe({ next: r => { this.info.set(r); this.busy.set(false); }, error: e => { this.err.set(errText(e)); this.busy.set(false); } });
  }
  send() {
    this.busy.set(true); this.err.set('');
    this.api.post<any>('/notify' + this.path(), { ...this.body(), dryRun: false }).subscribe({ next: r => { this.info.set(r); this.done.set(true); this.busy.set(false); this.toast.show('Notifications sent'); }, error: e => { this.err.set(errText(e)); this.busy.set(false); } });
  }
  close() { this.show.set(false); }
}
