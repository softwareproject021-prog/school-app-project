import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, tap } from 'rxjs';

/**
 * Lookups that many screens ask for on every visit and that rarely change (class list, class sizes, exam names, holidays).
 * They are kept for 30 seconds and dropped on any save, on login or logout and when the Main Admin switches school.
 */
const CACHED = new Set(['/school/classes', '/school/class-strength', '/exams', '/exams/subjects', '/holidays']);
const TTL_MS = 30_000;
const cache = new Map<string, { at: number; value: any }>();
export function clearApiCache() { cache.clear(); }

/** Thin wrapper over HttpClient. All paths are relative to /api (proxied to the Quarkus backend). */
@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);

  private params(p?: Record<string, any>): HttpParams {
    let hp = new HttpParams();
    for (const [k, v] of Object.entries(p ?? {})) if (v !== null && v !== undefined && v !== '') hp = hp.set(k, String(v));
    return hp;
  }
  get<T = any>(path: string, p?: Record<string, any>): Observable<T> {
    const call = this.http.get<T>('/api' + path, { params: this.params(p) });
    if (!CACHED.has(path)) return call;
    const key = path + '?' + JSON.stringify(p ?? {}), hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL_MS) return of(structuredClone(hit.value));
    return call.pipe(tap(v => cache.set(key, { at: Date.now(), value: structuredClone(v) })));
  }
  post<T = any>(path: string, body: any = {}, p?: Record<string, any>): Observable<T> { clearApiCache(); return this.http.post<T>('/api' + path, body, { params: this.params(p) }); }
  put<T = any>(path: string, body: any = {}, p?: Record<string, any>): Observable<T> { clearApiCache(); return this.http.put<T>('/api' + path, body, { params: this.params(p) }); }
  patch<T = any>(path: string, body: any = {}): Observable<T> { clearApiCache(); return this.http.patch<T>('/api' + path, body); }
  delete<T = any>(path: string, p?: Record<string, any>): Observable<T> { clearApiCache(); return this.http.delete<T>('/api' + path, { params: this.params(p) }); }
}

/** Error text from the backend ({"error": "..."}) or a friendly fallback. */
export function errText(e: any): string {
  return e?.error?.error ?? (e?.status === 0 ? 'Cannot reach the server. Is the backend running?' : 'Something went wrong. Try again.');
}
