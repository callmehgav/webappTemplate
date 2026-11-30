import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, merge, Observable, of, shareReplay, Subject } from 'rxjs';
import { environment } from '../../environments/environment';

export interface HeaderButton { label: string; destination: string; enabled: boolean; }
export interface HeaderSettings {
  enabled: boolean; alignment: 'center' | 'right';
  insetEnabled: boolean; insetPercent: number; buttons: HeaderButton[];
}
export const DEFAULT_HEADER_SETTINGS: HeaderSettings = {
  enabled: true, alignment: 'right', insetEnabled: false, insetPercent: 50, buttons: []
};

@Injectable({ providedIn: 'root' })
export class HeaderApiService {
  private request?: Observable<HeaderSettings>;
  private readonly updates = new Subject<HeaderSettings>();
  constructor(private readonly http: HttpClient) {}
  getSettings(): Observable<HeaderSettings> {
    this.request ??= this.http.get<HeaderSettings>(`${environment.apiUrl}/header`).pipe(
      catchError(() => of(structuredClone(DEFAULT_HEADER_SETTINGS))),
      shareReplay({ bufferSize: 1, refCount: false }));
    return merge(this.request, this.updates);
  }
  update(settings: HeaderSettings): void {
    this.request = of(settings).pipe(shareReplay({ bufferSize: 1, refCount: false }));
    this.updates.next(settings);
  }
}
