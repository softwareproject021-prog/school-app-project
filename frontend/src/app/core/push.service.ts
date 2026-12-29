import { Injectable, inject } from '@angular/core';
import { Api } from './api.service';
import { Toast } from './toast.service';
import { isNative } from './native';

const ASKED = 'c1c.push.asked';
const flag = { get: () => { try { return localStorage.getItem(ASKED) === '1'; } catch { return false; } }, set: () => { try { localStorage.setItem(ASKED, '1'); } catch { /* storage blocked */ } } };

/**
 * Push notifications in the installed Android app (Firebase Cloud Messaging through Capacitor). In a browser it does nothing.
 * The phone needs android/app/google-services.json from the Firebase project; without it the app still works, just without push.
 */
@Injectable({ providedIn: 'root' })
export class Push {
  private api = inject(Api); private toast = inject(Toast);
  private token = ''; private wired = false;

  /** After sign-in: ask for permission once (Android shows its own dialog), then give this phone's token to the server. */
  async resume() {
    if (!isNative()) return;
    try {
      const { PushNotifications } = await import('@capacitor/push-notifications');
      let perm = await PushNotifications.checkPermissions();
      if (perm.receive === 'prompt' && !flag.get()) { flag.set(); perm = await PushNotifications.requestPermissions(); }
      if (perm.receive !== 'granted') return;
      // Android 8+: a "high importance" channel is what makes the phone ring and slide the message down from the top of the screen.
      try { await PushNotifications.createChannel({ id: 'alerts', name: 'School alerts', description: 'Absence, fees, marks, exams and school notices', importance: 5, visibility: 1, vibration: true, lights: true }); } catch { /* older Android */ }
      if (!this.wired) {
        this.wired = true;
        await PushNotifications.addListener('registration', t => { this.token = t.value; this.api.post('/push/register', { token: t.value, platform: 'android' }).subscribe({ error: () => {} }); });
        await PushNotifications.addListener('pushNotificationReceived', n => this.toast.show((n.title ? n.title + ': ' : '') + (n.body ?? ''), 7000));
      }
      await PushNotifications.register();
    } catch { /* push is optional: never block the app */ }
  }

  /** Forget this phone for the login that is signing out. */
  async off() {
    if (!this.token) return;
    const t = this.token; this.token = '';
    try { await new Promise<void>((ok, bad) => this.api.post('/push/unregister', { token: t }).subscribe({ next: () => ok(), error: bad })); } catch { /* already signed out */ }
  }
}
