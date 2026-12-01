import { Component, HostListener, OnInit, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { Alerts } from '../../core/alerts';
import { catchError } from 'rxjs/operators';
import { Api, errText } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { InrPipe, ClassPipe } from '../../core/format';
import { longToday, isoToday } from '../../core/dates';
import { AbsencePieComponent, PieSlice } from '../../core/absence-pie.component';

/** The principal's home: a greeting, quick actions, today's attendance, fee collection, the week's attendance trend, and what needs attention. */
@Component({
  selector: 'app-dashboard', standalone: true, imports: [RouterLink, InrPipe, ClassPipe, AbsencePieComponent],
  styles: [`
    .band{border-radius:12px;background:#0b2a7a;color:#fff;padding:9px 16px;font-size:13px;display:flex;flex-wrap:wrap;gap:10px 22px;align-items:center}
    .band .sep{width:1px;height:26px;background:rgba(255,255,255,.35)}.band b{font-weight:800}.band .yl{color:#ffd23f;font-weight:800;margin-left:4px}
    .band .sp{flex:1}.band a.bell{position:relative;color:#fff;text-decoration:none;font-size:18px;line-height:1}.band .bc{position:absolute;top:-7px;right:-9px;background:#e11d48;color:#fff;border-radius:99px;font:700 10px var(--mono);min-width:16px;height:16px;display:grid;place-items:center;padding:0 4px}
    .band .today{opacity:.85;font-size:13px;font-weight:600}
    .grid2.cols{align-items:start}
    .cg{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:12px}
    .cc{position:relative;display:grid;justify-items:center;gap:1px;padding:10px 6px 8px;border:1px solid var(--line);border-radius:12px;background:var(--surface)}
    .cc svg{width:68px;height:68px}.cc .bg{fill:none;stroke:var(--sunk);stroke-width:3.6}.cc .fg{fill:none;stroke:#94a3b8;stroke-width:3.6;stroke-linecap:round}
    .cc .fg.good{stroke:#16a34a}.cc .fg.mid{stroke:#f59e0b}.cc .fg.low{stroke:#e11d48}
    .cc .pc{position:absolute;top:30px;font:800 13px var(--mono);color:var(--ink)}.cc .nm{font-weight:800;font-size:13px;color:#0b2a7a;margin-top:2px}.cc .ct{font-size:11px;color:var(--muted);font-weight:600}.cc.none{opacity:.75}
    .tg{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}@media (max-width:1100px){.tg{grid-template-columns:repeat(3,minmax(0,1fr))}}@media (max-width:640px){.tg{grid-template-columns:repeat(2,minmax(0,1fr))}}
      .tb{font:inherit;text-align:left;cursor:pointer;color:inherit;text-decoration:none;background:var(--surface);border:1px solid var(--line);border-top:3px solid #0b2a7a;border-radius:10px;padding:8px 12px;box-shadow:0 2px 6px rgb(10 20 45/.06);display:flex;flex-direction:column;justify-content:center;gap:3px;height:64px;box-sizing:border-box;min-width:0}
    .tb:hover{border-color:#0b2a7a}.tb .t{font-size:12px;font-weight:700;color:#0b2a7a;letter-spacing:.01em}.tb .v{font:800 14px/1.2 var(--body);color:#0b2a7a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .tb .s{display:flex;justify-content:space-between;gap:6px;font-size:11px;font-weight:600;color:var(--muted)}.tb .s i{font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tb .s .pr{color:#15803d}.tb .s .ab{color:#b91c1c}.tb .s .lk{color:#0b2a7a;font-weight:800}
    .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}@media (max-width:980px){.stats{grid-template-columns:1fr 1fr}}@media (max-width:520px){.stats{grid-template-columns:1fr}}
    .sc{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px 14px;box-shadow:0 2px 8px rgb(10 20 45/.06);text-decoration:none;color:inherit;display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;gap:6px;min-width:0;min-height:104px;box-sizing:border-box}
    .sc h2{margin:0;font-size:14px;line-height:1.25;font-weight:800;color:#0b2a7a}.sc .row2{display:flex;justify-content:space-between;gap:10px;font-weight:700;font-size:12.5px}
    .sc .pr{color:#15803d}.sc .ab{color:#b91c1c}.sc .sub{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;font-weight:600;min-height:20px}
    .sc .pb2{height:8px;border-radius:99px;background:var(--sunk);overflow:hidden}.sc .pb2 i{display:block;height:100%;background:#0b2a7a;border-radius:99px}
    .sc .tag{background:#0b2a7a;color:#fff;border-radius:6px;font-size:10.5px;font-weight:700;padding:2px 7px;white-space:nowrap}.sc .big2{font:800 19px/1.2 var(--mono)}.sc .nm2{font-size:12px;font-weight:600;color:var(--muted)}
    .stats{align-items:stretch}.stats > *{height:100%}
    .scb{font:inherit;text-align:left;cursor:pointer;width:100%}.scb:hover{border-color:#0b2a7a}.lk{color:#0b2a7a;font-weight:800}
    .qa a.exam{display:flex;flex-direction:column;gap:1px;line-height:1.2}.qa a.exam small{font-size:10px;font-weight:700;opacity:.8;text-transform:uppercase;letter-spacing:.04em}
    .qa a.bell{flex:0 0 46px;background:rgba(255,255,255,.14);position:relative;font-size:17px;line-height:1.1;padding:7px 0}.qa .bc{position:absolute;top:-6px;right:-4px;background:#e11d48;color:#fff;border-radius:99px;font:700 10px var(--mono);min-width:16px;height:16px;display:grid;place-items:center;padding:0 4px}
    .qa{border-radius:14px;background:#0b2a7a;padding:10px;display:flex;flex-wrap:wrap;gap:10px}.qa a{flex:1 1 140px}
    .qa a{display:block;text-align:center;border-radius:10px;padding:8px 10px;font-size:13px;font-weight:800;text-decoration:none;background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.28)}
    .qa a.first{background:#fff;color:#0b2a7a}
    .hero{border-radius:16px;background:var(--grad);color:#fff;padding:16px 20px 14px;display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;align-items:flex-end}
    .hero h1{margin:0;font-size:21px;line-height:1.2;color:#fff;font-weight:800}.hero p{margin:3px 0 0;opacity:.9;font-size:13px;font-weight:700}
    .hero .acts{display:flex;flex-wrap:wrap;gap:8px}
    .hero .acts a{background:rgba(255,255,255,.16);color:#fff;border:1px solid rgba(255,255,255,.28);border-radius:99px;padding:6px 12px;font-weight:700;font-size:13px;white-space:nowrap;text-decoration:none}
    .hero .acts a:hover{background:rgba(255,255,255,.28)}
    .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(168px,1fr));gap:10px}
    .tile{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px 12px;display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit;min-width:0}
    .tile > div{min-width:0}
    .tile .ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-size:16px;flex:none;background:var(--sunk)}
    .tile .l{font-size:10.5px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .tile .v{font:800 19px/1.15 var(--mono);font-variant-numeric:tabular-nums}
    .tile.good .ic{background:var(--good-soft)}.tile.bad .ic{background:var(--bad-soft)}.tile.warn .ic{background:var(--warn-soft)}
    .ring{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
    .ring svg{width:92px;height:92px;flex:none}
    .ring .big{font:800 20px var(--mono)}
    .legend{display:grid;gap:4px;font-size:13px;font-weight:700}.legend > div{white-space:nowrap}.legend b{font-family:var(--mono);font-weight:800}
    .dotk{display:inline-block;width:10px;height:10px;border-radius:99px;margin-right:6px}
    .rings{display:flex;gap:28px;flex-wrap:wrap;align-items:flex-start}.chips{display:flex;flex-wrap:wrap;gap:8px}.chip{background:var(--sunk);border:1px solid var(--line);padding:4px 12px;border-radius:99px;font-size:14px}
    h3{font:600 15px/1.3 var(--display);margin:16px 0 8px}
    .ov{position:fixed;inset:0;z-index:60;background:rgb(10 20 45/.55);backdrop-filter:blur(3px);display:grid;place-items:center;padding:16px;animation:fade .15s}
    .dlg{width:min(440px,100%);max-height:80vh;display:flex;flex-direction:column;background:var(--surface);border-radius:18px;overflow:hidden;box-shadow:0 24px 60px rgb(10 20 45/.4);animation:rise .18s}
    .dlg header{display:flex;gap:12px;align-items:center;padding:16px 18px;background:color-mix(in srgb,var(--c) 14%,var(--surface));border-bottom:3px solid var(--c)}
    .dlg .sw{width:14px;height:44px;border-radius:99px;background:var(--c);flex:none}.dlg h2{margin:0;font-size:18px}.dlg header p{margin:2px 0 0;color:var(--muted);font-size:13px}
    .dlg .x{margin-left:auto;border:0;background:rgb(0 0 0/.06);width:32px;height:32px;border-radius:99px;cursor:pointer;color:var(--ink);font-size:14px}
    .dlg ul{list-style:none;margin:0;padding:8px 10px;overflow:auto;display:grid;gap:6px}
    .dlg li{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:12px;background:var(--sunk)}
    .dlg .av{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--c);color:#fff;font:700 14px var(--display)}
    .dlg .nm{font-weight:600;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.dlg .nt{font-size:12px;color:var(--muted);white-space:nowrap}
    .dlg .none{padding:20px;text-align:center;color:var(--muted);margin:0}.dlg footer{padding:12px 16px;border-top:1px solid var(--line);text-align:right}
    @keyframes fade{from{opacity:0}}@keyframes rise{from{transform:translateY(12px);opacity:0}}
    .todo{display:grid;gap:8px}
    .todo a,.todo div.row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:var(--sunk);color:inherit;text-decoration:none;border:1px solid var(--line)}
    .todo .warn{background:var(--warn-soft);border-color:transparent}.todo .bad{background:var(--bad-soft);border-color:transparent}.todo .ok{background:var(--good-soft);border-color:transparent}
    .todo b{font-family:var(--mono)}
  `],
  template: `
  <div class="stack">
    @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
    @if (d(); as d) {
    <div class="tg">
      <a class="tb" routerLink="/students"><span class="v">Total Students: {{ d.students }}</span><span class="s"><i class="pr">Present {{ d.present }}</i><i class="ab">Absent {{ d.absent }}</i></span></a>
      <a class="tb" routerLink="/teachers"><span class="v">Total Teachers: {{ d.teachers }}</span><span class="s"><i class="pr">Present {{ d.teachers - d.teachersOnLeave }}</i><i class="ab">Absent {{ d.teachersOnLeave }}</i></span></a>
      <button class="tb" type="button" (click)="sylOpen.set(true)" aria-haspopup="dialog">
        @if (sylAll(); as y) { <span class="v">Syllabus: {{ y.pct }}%</span><span class="s"><i class="lk">Class-wise →</i></span> }
        @else { <span class="v">Syllabus: –</span><span class="s"><i>{{ sylLoaded() ? 'Not added yet' : 'Loading…' }}</i></span> }</button>
      <a class="tb" routerLink="/fees"><span class="v">Pending: {{ hideFees() ? MASK : (d.feesOutstanding | inr) }}</span><span class="s"><i>of {{ hideFees() ? MASK : (d.feesBilled | inr) }} billed</i></span></a>
      <a class="tb" routerLink="/attendance"><span class="v">Mark attendance</span><span class="s"><i>{{ d.classesNotSubmitted }} not submitted</i><i class="lk">Open →</i></span></a>
      <a class="tb" routerLink="/leave"><span class="v">Substitution: {{ d.teachersOnLeave }}</span><span class="s"><i>teachers on leave</i><i class="lk">Open →</i></span></a>
      <a class="tb" routerLink="/timetable"><span class="v">Time table</span><span class="s"><i>Classes and periods</i><i class="lk">Open →</i></span></a>
      <a class="tb" routerLink="/examinations"><span class="v">{{ todayExam() }}</span><span class="s"><i>Today</i><i class="lk">Open →</i></span></a>
      <a class="tb" routerLink="/holidays"><span class="v">Holidays</span><span class="s"><i>School calendar</i><i class="lk">Open →</i></span></a>
      <a class="tb" routerLink="/transport"><span class="v">Transport</span><span class="s"><i>Buses and routes</i><i class="lk">Open →</i></span></a>
    </div>
    @if (st(); as s) {
    <div class="grid2">
      <section class="panel"><div class="ph"><h2>Students absent today</h2><span class="muted" style="font-size:13px">{{ s.attendance.today.absent }} of {{ s.attendance.today.students }} · tap a colour for names</span></div>
        <app-absence-pie title="Absent, class by class" [slices]="studentSlices()" [centerText]="s.attendance.today.absent + ''" sub="absent today" emptyText="Nobody absent" (pick)="openClass($event)"/>
      </section>
      @if (s.teachers) {
      <section class="panel"><div class="ph"><h2>Teachers absent today</h2><span class="muted" style="font-size:13px">{{ s.teachers.onLeaveToday }} of {{ s.teachers.total }} · tap a colour for details</span></div>
        <app-absence-pie title="On leave today" [slices]="teacherSlices()" [centerText]="s.teachers.onLeaveToday + ''" sub="on leave today" emptyText="All teachers present" (pick)="openTeacher($event)"/>
      </section> }
    </div>
    }
    <div class="grid2 cols">
      <div class="stack">
      <section class="panel"><div class="ph"><h2>Today's attendance</h2><a class="btn sm" routerLink="/attendance">Open</a></div>
        <div class="ring">
          <svg viewBox="0 0 42 42" role="img" [attr.aria-label]="'Attendance ' + d.attendancePct + ' percent'">
            <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--line)" stroke-width="5"/>
            <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--good)" stroke-width="5" stroke-linecap="round" [attr.stroke-dasharray]="d.attendancePct + ' ' + (100 - d.attendancePct)" stroke-dashoffset="25"/>
          </svg>
          <div><div class="big">{{ d.attendancePct }}%</div><div class="legend">
            <span><i class="dotk" style="background:var(--good)"></i>Present <b>{{ d.present }}</b></span><span><i class="dotk" style="background:var(--bad)"></i>Absent <b>{{ d.absent }}</b></span>
            <span><i class="dotk" style="background:var(--line)"></i>Not submitted <b>{{ d.classesNotSubmitted }}</b> {{ d.classesNotSubmitted === 1 ? 'class' : 'classes' }}</span></div></div>
        </div>
      </section>
      <section class="panel"><div class="ph"><h2>Needs your attention</h2></div>
        <div class="todo">
          @if (d.classesNotSubmitted) { <a class="warn" routerLink="/attendance"><span>{{ d.classesNotSubmitted }} class(es) have not submitted attendance</span><b>Open →</b></a> }
          @if (d.pendingLeaves) { <a class="warn" routerLink="/leave"><span>{{ d.pendingLeaves }} leave request(s) waiting for you</span><b>Review →</b></a> }
          @if (d.teachersOnLeave) { <a class="bad" routerLink="/leave"><span>{{ d.teachersOnLeave }} teacher(s) on leave · {{ d.substitutionsAssigned }} period(s) covered</span><b>Substitutes →</b></a> }
          @if (d.feesOutstanding) { <a routerLink="/fees"><span>Fees outstanding</span><b>{{ d.feesOutstanding | inr }}</b></a> }
          @if (d.lowStockItems) { <a routerLink="/store"><span>Low-stock store items</span><b>{{ d.lowStockItems }}</b></a> }
          @if (!d.classesNotSubmitted && !d.pendingLeaves && !d.teachersOnLeave && !d.lowStockItems) { <div class="row ok"><span>Everything is on track today.</span><b>✓</b></div> }
        </div></section>
      </div>
      <div class="stack">
      <section class="panel"><div class="ph"><h2>Fee collection</h2><span class="bar" style="margin:0"><button class="btn sm" type="button" (click)="toggleFees()" [attr.aria-pressed]="hideFees()">{{ hideFees() ? 'Show fees' : 'Hide fees' }}</button><a class="btn sm" routerLink="/fees">Fee register</a></span></div>
        <div class="ring">
          <svg viewBox="0 0 42 42" role="img" [attr.aria-label]="'Collected ' + collectedPct() + ' percent of fees'">
            <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--line)" stroke-width="5"/>
            <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--brand)" stroke-width="5" stroke-linecap="round" [attr.stroke-dasharray]="collectedPct() + ' ' + (100 - collectedPct())" stroke-dashoffset="25"/>
          </svg>
          <div><div class="big">{{ hideFees() ? '••%' : collectedPct() + '%' }}</div><div class="legend">
            <span><i class="dotk" style="background:var(--brand)"></i>Collected <b>{{ hideFees() ? MASK : (d.feesCollected | inr) }}</b></span>
            <span><i class="dotk" style="background:var(--line)"></i>Outstanding <b>{{ hideFees() ? MASK : (d.feesOutstanding | inr) }}</b></span>
            <span class="muted">Total billed <b>{{ hideFees() ? MASK : (d.feesBilled | inr) }}</b></span></div></div>
        </div>
        <h3 style="margin:16px 0 6px;font-size:14px">Latest receipts</h3>
        @if (d.recentReceipts.length) { <div class="feed">@for (r of d.recentReceipts.slice(0, 2); track r.receiptNo) {
          <div class="it"><span>{{ r.student }} <span class="muted">· {{ r.classCode | cls }} · {{ r.receiptNo }}{{ r.office ? ' · office' : '' }}</span></span><b class="mono">{{ hideFees() ? MASK : (r.amount | inr) }}</b></div> }</div> }
        @else { <div class="muted">No payments yet.</div> }
      </section>
      <section class="panel"><div class="ph"><h2>Coming up</h2><a class="btn sm" routerLink="/events">Events</a></div>
        @if (d.upcomingEvents.length) { <div class="feed">@for (e of d.upcomingEvents; track e.title) { <div class="it"><span>{{ e.title }}</span><span class="mono muted">{{ e.date }}</span></div> }</div> }
        @else { <div class="muted">No events coming up.</div> }</section>
      </div>
    </div>

    <section class="panel"><div class="ph"><h2>Class-wise attendance</h2><span class="muted" style="font-size:13px">present / strength</span></div>
      <div class="cg">@for (c of d.classes; track c.code) {
        <div class="cc" [class.none]="!c.submitted" [attr.aria-label]="(c.code | cls) + (c.submitted ? ': ' + c.present + ' of ' + c.strength + ' present' : ': attendance not submitted')">
          <svg viewBox="0 0 36 36" aria-hidden="true"><circle class="bg" cx="18" cy="18" r="15.9155"/><circle class="fg" [class.good]="c.submitted && pctC(c) >= 90" [class.mid]="c.submitted && pctC(c) >= 75 && pctC(c) < 90" [class.low]="c.submitted && pctC(c) < 75" cx="18" cy="18" r="15.9155" [attr.stroke-dasharray]="(c.submitted ? pctC(c) : 0) + ' 100'" transform="rotate(-90 18 18)"/></svg>
          <b class="pc">{{ c.submitted ? pctC(c) + '%' : '–' }}</b><span class="nm">{{ c.code | cls }}</span><span class="ct">{{ c.submitted ? c.present + '/' + c.strength : 'Not submitted' }}</span>
        </div> }</div></section>
    } @else if (!error()) { <div class="empty"><span class="spin"></span> Loading…</div> }
  </div>
  @if (sylOpen()) {
    <div class="ov" (click)="sylOpen.set(false)"><div class="dlg" role="dialog" aria-modal="true" aria-label="Syllabus progress by class" (click)="$event.stopPropagation()" style="--c:#0b2a7a">
      <header><span class="sw"></span><div><h2>Syllabus progress by class</h2><p>Subjects completed in each class</p></div><button class="x" type="button" (click)="sylOpen.set(false)" aria-label="Close">✕</button></header>
      <ul>@for (c of sylRows(); track c.code) { <li><span class="nm">{{ c.code | cls }}</span><span class="nt">{{ c.total ? c.done + ' of ' + c.total + ' subjects' : 'Not added' }}</span><b class="mono">{{ c.total ? c.pct + '%' : '–' }}</b></li> }</ul>
      <footer><a class="btn sm" routerLink="/syllabus" (click)="sylOpen.set(false)">Open syllabus</a> <button class="btn pri" type="button" (click)="sylOpen.set(false)">Close</button></footer>
    </div></div>
  }
  @if (pop(); as p) {
    <div class="ov" (click)="pop.set(null)"><div class="dlg" role="dialog" aria-modal="true" [attr.aria-label]="p.title" (click)="$event.stopPropagation()" [style.--c]="p.color">
      <header><span class="sw"></span><div><h2>{{ p.title }}</h2><p>{{ p.sub }}</p></div><button class="x" type="button" (click)="pop.set(null)" aria-label="Close">✕</button></header>
      @if (p.rows.length) { <ul>@for (r of p.rows; track $index) { <li><span class="av">{{ r.ini }}</span><span class="nm">{{ r.name }}</span>@if (r.note) { <span class="nt">{{ r.note }}</span> }</li> }</ul> }
      @else { <p class="none">No names to show.</p> }
      <footer><button class="btn pri" type="button" (click)="pop.set(null)">Close</button></footer>
    </div></div>
  }`,
})
export class DashboardComponent implements OnInit {
  private api = inject(Api); auth = inject(Auth);
  sylOpen = signal(false); sylLoaded = signal(false); sylRows = signal<{ code: string; done: number; total: number; pct: number }[]>([]);
  sylAll = computed(() => { const r = this.sylRows(); const total = r.reduce((a, c) => a + c.total, 0), done = r.reduce((a, c) => a + c.done, 0); return total ? { total, done, pct: Math.round(done * 100 / total) } : null; });
  private alertSvc = inject(Alerts); private sync = effect(() => this.alertSvc.count.set(this.d() ? this.alerts() : null), { allowSignalWrites: true }); exams = signal<any[]>([]);
  todayExam = computed(() => { const t = isoToday(), x = this.exams().filter(e => e.date === t); return x.length ? 'Exam: ' + [...new Set(x.map(e => e.subject))].slice(0, 2).join(', ') : 'No exam today'; });
  pctC = (c: any) => c.strength ? Math.round(c.present * 100 / c.strength) : 0;
  alerts = computed(() => { const x = this.d(); return x ? (x.pendingLeaves || 0) + (x.classesNotSubmitted || 0) : 0; });
  MASK = '₹ ••••';
  /** The principal can hide the fee amounts on the dashboard (for example when someone is looking over the shoulder); the latest receipts stay listed with their amounts hidden. */
  hideFees = signal((() => { try { return localStorage.getItem('c1c-hide-fees') === '1'; } catch { return false; } })());
  toggleFees() { const v = !this.hideFees(); this.hideFees.set(v); try { localStorage.setItem('c1c-hide-fees', v ? '1' : '0'); } catch { /* storage blocked: the choice lasts for this visit */ } }
  d = signal<any>(null); error = signal(''); today = longToday();
  collectedPct = computed(() => { const x = this.d(); return x && x.feesBilled ? Math.min(100, Math.round(x.feesCollected * 100 / x.feesBilled)) : 0; });
  school = () => this.auth.viewing()?.name ?? this.auth.user()?.schoolName ?? 'School';
  greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
  st = signal<any>(null); pop = signal<{ title: string; sub: string; color: string; rows: { name: string; ini: string; note?: string }[] } | null>(null);
  private readonly PAL = ['#1d4ed8', '#e11d48', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#db2777', '#ea580c', '#65a30d', '#4f46e5', '#0d9488', '#b45309'];
  private ini = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  /** One colour per class, and no two classes share one: the 12 hand-picked colours first, then spread-out hues for any more classes. */
  private colorOfClass(code: string) {
    const i = Math.max(this.st().attendance.classes.findIndex((c: any) => c.code === code), 0);
    if (i < this.PAL.length) return this.PAL[i];
    const n = i - this.PAL.length + 1; return 'hsl(' + Math.round((n * 137.508 + 20) % 360) + ' ' + (62 + (n % 3) * 8) + '% ' + (44 + (n % 2) * 8) + '%)';
  }
  private label(code: string) { return 'Class ' + code.replace(/^(\d+)(\w)$/, '$1-$2'); }
  studentSlices(): PieSlice[] { return this.st().attendance.classes.filter((c: any) => c.submitted && c.absentToday > 0).map((c: any) => ({ key: c.code, label: this.label(c.code), short: c.code, value: c.absentToday, color: this.colorOfClass(c.code) })); }
  teacherSlices(): PieSlice[] { return this.st().teachers.teachers.filter((t: any) => t.onLeaveToday).map((t: any, i: number) => ({ key: String(t.id), label: t.name, value: 1, color: this.PAL[i % this.PAL.length] })); }
  openClass(code: string) {
    const c = this.st().attendance.classes.find((k: any) => k.code === code); if (!c) return;
    this.pop.set({ title: this.label(code) + ' · absent today', sub: c.absentToday + ' of ' + c.strength + ' students absent', color: this.colorOfClass(code), rows: c.absentNames.map((n: string) => ({ name: n, ini: this.ini(n) })) });
  }
  openTeacher(id: string) {
    const list = this.st().teachers.teachers.filter((t: any) => t.onLeaveToday); const i = list.findIndex((t: any) => String(t.id) === id); if (i < 0) return;
    const t = list[i];
    this.pop.set({ title: t.name + ' · on leave today', sub: (t.subject || 'Teacher') + ' · ' + t.leaveDays + ' leave day(s) in the last ' + this.st().days + ' days', color: this.PAL[i % this.PAL.length], rows: [{ name: t.name, ini: this.ini(t.name), note: t.subject }] });
  }
  @HostListener('document:keydown.escape') closePop() { this.pop.set(null); }
  ngOnInit() {
    this.api.get<any[]>('/exam-schedule').subscribe({ next: r => this.exams.set(r), error: () => {} });
    this.api.get<any[]>('/school/classes').subscribe({ next: cs => {
      if (!cs.length) { this.sylLoaded.set(true); return; }
      forkJoin(cs.map(c => this.api.get<any[]>('/syllabus', { classCode: c.code }).pipe(catchError(() => of([]))))).subscribe(all => {
        this.sylRows.set(cs.map((c, i) => { const rows = all[i] as any[], subs = [...new Set(rows.map(r => r.subject))], done = subs.filter(x => rows.filter(r => r.subject === x).every(r => r.status === 'DONE')).length; return { code: c.code, done, total: subs.length, pct: subs.length ? Math.round(done * 100 / subs.length) : 0 }; }));
        this.sylLoaded.set(true); }); }, error: () => this.sylLoaded.set(true) });
    this.api.get('/school/dashboard').subscribe({ next: r => this.d.set(r), error: e => this.error.set(errText(e)) });
    this.api.get('/stats/school', { days: 30 }).subscribe({ next: r => this.st.set(r), error: () => this.st.set(null) });
  }
}
