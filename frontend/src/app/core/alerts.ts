import { Injectable, signal } from '@angular/core';

/** Number of items needing the principal's attention; the dashboard sets it, the top bar shows the bell. */
@Injectable({ providedIn: 'root' })
export class Alerts { count = signal<number | null>(null); }
