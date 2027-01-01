import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { Auth } from '../core/auth.service';
import { Toast } from '../core/toast.service';
import { Push } from '../core/push.service';
import { CardifyDirective } from '../core/cardify.directive';
import { Alerts } from '../core/alerts';
import { ICONS } from './icons';

interface Item { path: string; label: string; icon: string; tab?: string; group: string; }
const I = (group: string, path: string, label: string, icon: string, tab?: string): Item => ({ group, path, label, icon, tab });

const MAIN: Item[] = [
  I('Platform', '/schools', 'Schools', 'building', 'Schools'), I('Platform', '/platform-stats', 'Statistics', 'chart', 'Stats'),
  I('Platform', '/add-school', 'Add school', 'plus', 'Add'), I('Platform', '/invites', 'Principal invites', 'mail', 'Invites'), I('Platform', '/explorer', 'Data explorer', 'db')];
const ORG: Item[] = [
  I('Overview', '/dashboard', 'Home', 'home', 'Home'), I('Daily work', '/attendance', 'Attendance', 'check', 'Attendance'),
  I('Daily work', '/leave', 'Leave & substitutes', 'leave'),
  I('Fees & reports', '/fees', 'Fees', 'rupee', 'Fees'), I('Fees & reports', '/reports', 'Reports', 'clipboard'), I('Fees & reports', '/progress-report', 'Progress Reports', 'clipboard'), I('Classes & people', '/classes', 'Classes', 'school'), I('Classes & people', '/students', 'Student Information', 'users'), I('Classes & people', '/teachers', 'Teachers', 'user'), I('Classes & people', '/admission', 'New admission', 'plus'), I('Classes & people', '/promote', 'Promote session', 'swap'),
  I('Daily work', '/timetable', 'Timetable', 'calendar'), I('Exams & syllabus', '/marks', 'Marks', 'book'), I('Daily work', '/homework', 'Homework', 'clipboard'), I('Classes & people', '/invites', 'Invites', 'mail'),
  I('Admin & settings', '/roles', 'Roles & Access', 'shield'), I('Admin & settings', '/activity', 'Activity Log', 'clipboard'), I('Admin & settings', '/help', 'Help & Support', 'help'),
  I('Fees & reports', '/store', 'Store', 'box'), I('Exams & syllabus', '/examinations', 'Examinations', 'clipboard'), I('Exams & syllabus', '/syllabus', 'Syllabus', 'book'), I('Exams & syllabus', '/recordings', 'Recorded classes', 'book'), I('Campus life', '/holidays', 'Holidays', 'calendar'), I('Campus life', '/events', 'Events', 'calendar'), I('Campus life', '/sports', 'Sports', 'trophy'), I('Campus life', '/transport', 'Transport', 'bus'), I('Overview', '/notifications', 'Notifications', 'bell')];
const TEACHER: Item[] = [
  I('My day', '/today', 'Today', 'today', 'Today'), I('My day', '/attendance', 'Attendance', 'check', 'Attendance'), I('My day', '/marks', 'Marks', 'book', 'Marks'), I('My day', '/progress-report', 'Progress Reports', 'clipboard'), I('My day', '/my-students', 'My students', 'users', 'Students'),
  I('My day', '/homework', 'Homework', 'clipboard'), I('My day', '/timetable', 'My timetable', 'calendar'), I('My day', '/transport', 'Bus duty', 'bus'),
  I('Me', '/my-leave', 'Leave requests', 'leave'), I('Me', '/inbox', 'Messages', 'mail'), I('Me', '/help', 'Help & Support', 'help'), I('Me', '/examinations', 'Examinations', 'clipboard'), I('Me', '/syllabus', 'Syllabus', 'book'), I('Me', '/recordings', 'Recorded classes', 'book'), I('Me', '/holidays', 'Holidays', 'calendar'), I('Me', '/events', 'Events', 'calendar')];
const PARENT: Item[] = [
  I('My child', '/home', 'Home', 'home', 'Home'), I('My child', '/child-marks', 'Marks', 'book', 'Marks'), I('My child', '/progress-report', 'Progress Report', 'clipboard'), I('My child', '/child-fees', 'Fees', 'rupee', 'Fees'), I('My child', '/timetable', 'Timetable', 'calendar', 'Timetable'),
  I('My child', '/homework', 'Homework', 'clipboard'),
  I('School', '/help', 'Help & Support', 'help'), I('School', '/examinations', 'Examinations', 'clipboard'), I('School', '/syllabus', 'Syllabus', 'book'), I('School', '/recordings', 'Recorded classes', 'book'), I('School', '/holidays', 'Holidays', 'calendar'), I('School', '/events', 'Events', 'calendar'), I('School', '/transport', 'School bus', 'bus'), I('School', '/inbox', 'Messages', 'mail')];

@Component({
  selector: 'app-shell', standalone: true, imports: [RouterOutlet, RouterLink, CardifyDirective],
  host: { '[class.pr]': 'principal()' },
  template: `
  <header class="appbar">
    @if (principal()) { <button class="hamb" type="button" (click)="drawer.set(true)" aria-label="Open menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button> }
    <div class="ttl"><h1>{{ title() }}</h1><span>{{ subtitle() }}</span></div>
    @if (principal()) { <a class="bell-btn srch" routerLink="/students" aria-label="Search students"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3"/></svg></a> }
    @if (alerts.count() !== null) { <a class="bell-btn" routerLink="/leave" [attr.aria-label]="alerts.count() + ' items need attention'">🔔@if (alerts.count()) { <span class="bct">{{ alerts.count() }}</span> }</a> }
    <button class="avatar-btn" (click)="sheet.set('me')" aria-label="Account">{{ initials() }}</button>
  </header>
  @if (offline()) { <div class="offline" role="status">You are offline. Showing what is already loaded.</div> }
  @if (auth.viewing(); as v) { <div class="viewing"><span>Viewing {{ v.name }}</span><button (click)="auth.backToPlatform()">Back to Main Admin</button></div> }
  <div class="content" cardify><router-outlet /></div>

  @if (principal()) {
    @if (drawer()) { <div class="dscrim" (click)="drawer.set(false)"></div> }
    <aside class="drawer" [class.open]="drawer()" aria-label="Menu">
      <div class="dbrand"><i>C</i><div><b>Campus1Cloud</b><span>{{ auth.user()?.schoolName }}</span></div></div>
      @for (g of groups(); track g.name) {
        <h3>{{ g.name }}</h3>
        @for (t of g.items; track t.path) { <a [routerLink]="t.path" [class.on]="active(t.path)" (click)="drawer.set(false)"><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="ic(t.icon)"/></svg>{{ t.label }}</a> }
      }
      <button class="out" type="button" (click)="drawer.set(false); logout()"><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="ic('logout')"/></svg>Logout</button>
    </aside>
  }
  @if (!principal()) {
  <nav class="tabbar" aria-label="Main">
    @for (t of tabs(); track t.path) {
      <a [routerLink]="t.path" class="tab" [class.on]="active(t.path)"><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="ic(t.icon)"/></svg><span>{{ t.tab }}</span></a>
    }
    <button class="tab" [class.on]="moreActive()" (click)="sheet.set('more')"><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="ic('grid')"/></svg><span>More</span></button>
  </nav>
  }

  @if (sheet(); as s) {
    <div class="scrim" (click)="sheet.set(null)"></div>
    <section class="sheet" role="dialog" [attr.aria-label]="s === 'more' ? 'Menu' : 'Account'">
      <div class="grab"></div>
      @if (s === 'more') {
        @for (g of groups(); track g.name) {
          <h2>{{ g.name }}</h2>
          <div class="tiles">@for (t of g.items; track t.path) {
            <a class="tile" [routerLink]="t.path" [class.on]="active(t.path)" (click)="sheet.set(null)"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="ic(t.icon)"/></svg></i><span>{{ t.label }}</span></a> }</div>
        }
      } @else {
        <div class="me"><div class="big">{{ initials() }}</div><div><b>{{ auth.user()?.name }}</b><span>{{ roleLabel() }}@if (auth.user()?.schoolName) { · {{ auth.user()?.schoolName }} }</span></div></div>
        @if (auth.viewing()) { <button class="row" (click)="sheet.set(null); auth.backToPlatform()"><svg viewBox="0 0 24 24"><path [attr.d]="ic('swap')"/></svg>Back to Main Admin</button> }
        <button class="row out" (click)="sheet.set(null); logout()"><svg viewBox="0 0 24 24"><path [attr.d]="ic('logout')"/></svg>Log out</button>
      }
    </section>
  }
  @if (toast.msg(); as m) { <div class="toast" role="status">{{ m }}</div> }`,
})
export class ShellComponent {
  auth = inject(Auth);
  alerts = inject(Alerts);
  ngOnDestroy() { this.alerts.count.set(null); }
  toast = inject(Toast); push = inject(Push);
  constructor() { this.push.resume(); }
  /** Forget this phone for the current login first, then sign out. */
  async logout() { await this.push.off(); this.auth.logout(); }
  private router = inject(Router);
  sheet = signal<'more' | 'me' | null>(null);
  drawer = signal(false);
  principal = computed(() => this.auth.effectiveRole() === 'ORG_ADMIN');
  offline = signal(typeof navigator !== 'undefined' && navigator.onLine === false);
  private url = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });

  @HostListener('window:offline') off() { this.offline.set(true); }
  @HostListener('window:online') on() { this.offline.set(false); }

  ic = (n: string) => ICONS[n] ?? ICONS['grid'];
  roleLabel = computed(() => ({ MAIN_ADMIN: 'Main Admin', ORG_ADMIN: 'Principal', TEACHER: 'Teacher', PARENT: 'Parent' }[this.auth.role() ?? 'PARENT']));
  initials = computed(() => (this.auth.user()?.name ?? '?').split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?');
  items = computed<Item[]>(() => {
    switch (this.auth.effectiveRole()) { case 'MAIN_ADMIN': return MAIN; case 'ORG_ADMIN': return ORG; case 'TEACHER': return TEACHER; case 'PARENT': return PARENT; default: return []; }
  });
  tabs = computed(() => this.items().filter(i => i.tab));
  groups = computed(() => {
    const out: { name: string; items: Item[] }[] = [];
    for (const i of this.items()) { let g = out.find(x => x.name === i.group); if (!g) out.push(g = { name: i.group, items: [] }); g.items.push(i); }
    const order = ['Overview', 'Classes & people', 'Students', 'Daily work', 'Exams & syllabus', 'Fees & reports', 'Campus life', 'Admin & settings'];
    const rank = (n: string) => order.includes(n) ? order.indexOf(n) : 99;
    return out.sort((x, y) => rank(x.name) - rank(y.name));
  });
  private path = computed(() => this.url().split('?')[0].split('#')[0]);
  active = (p: string) => this.path() === p || this.path().startsWith(p + '/');
  moreActive = computed(() => !!this.path() && !this.tabs().some(t => this.active(t.path)));
  current = computed(() => this.items().find(i => this.active(i.path)));
  title = computed(() => this.current()?.label ?? 'Campus1Cloud');
  subtitle = computed(() => this.auth.viewing()?.name ?? (this.auth.role() === 'ORG_ADMIN' && this.auth.user()?.schoolName ? 'School: ' + this.auth.user()?.schoolName + ' · Principal: ' + this.auth.user()?.name : this.auth.user()?.schoolName) ?? this.roleLabel());
}
