import { Component, inject, signal } from '@angular/core';
import { Auth } from '../../core/auth.service';
import { MarksComponent } from './marks.component';
import { ProgressReportComponent } from './progress-report.component';

/** One page for marks and progress: Marks setup, Enter marks, Results and Progress card. */
@Component({
  selector: 'app-marks-hub', standalone: true, imports: [MarksComponent, ProgressReportComponent],
  styles: [`.ftabs{display:flex;gap:6px;flex-wrap:wrap}.ftabs button{border:1px solid var(--line);background:var(--surface);color:var(--ink);padding:8px 16px;border-radius:99px;font-weight:600;cursor:pointer}
    .ftabs button.on{background:var(--grad);color:#fff;border-color:transparent}`],
  template: `
  <div class="head"><div><h1>Marks &amp; Result and Progress Report</h1><p class="sub">Set up the marks, enter them, see the results and open each child's progress card.</p></div></div>
  <div class="ftabs" role="tablist" style="margin-bottom:12px">
    @if (admin) { <button role="tab" [class.on]="tab() === 'setup'" (click)="tab.set('setup')">Marks setup</button> }
    <button role="tab" [class.on]="tab() === 'enter'" (click)="tab.set('enter')">Enter marks</button>
    <button role="tab" [class.on]="tab() === 'results'" (click)="tab.set('results')">Results</button>
    <button role="tab" [class.on]="tab() === 'card'" (click)="tab.set('card')">Progress card</button>
  </div>
  @switch (tab()) {
    @case ('setup') { <app-marks start="setup" /> }
    @case ('enter') { <app-marks start="enter" /> }
    @case ('results') { <app-marks start="results" /> }
    @case ('card') { <app-progress-report [embedded]="true" /> }
  }`,
})
export class MarksHubComponent {
  admin = inject(Auth).effectiveRole() !== 'TEACHER';
  tab = signal<'setup' | 'enter' | 'results' | 'card'>('enter');
}
