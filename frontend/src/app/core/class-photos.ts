import { Injectable, inject, signal } from '@angular/core';
import { Api } from './api.service';

/** Small student photos of one class, keyed by student id, for lists that show a face next to the name. */
@Injectable({ providedIn: 'root' })
export class ClassPhotos {
  private api = inject(Api);
  map = signal<Record<number, string>>({});
  load(classCode: string) {
    if (!classCode) { this.map.set({}); return; }
    this.api.get<Record<number, string>>('/progress/photos', { classCode }).subscribe({ next: m => this.map.set(m ?? {}), error: () => this.map.set({}) });
  }
}
