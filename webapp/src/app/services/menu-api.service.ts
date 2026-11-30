import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, map, shareReplay, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';

export interface MenuSettings {
  enabled: boolean; featuredEnabled: boolean; heading: string; eyebrow: string;
  description: string; featuredHeading: string; featuredLimit: number; currencyCode: string;
}
export interface MenuItem {
  id: string; title: string; summary: string; category: string; price: number;
  displayOrder: number; isVisible: boolean; isFeatured: boolean;
  image: { contentUrl: string; altText: string | null } | null;
}
export interface MenuData { settings: MenuSettings; items: MenuItem[]; }

@Injectable({ providedIn: 'root' })
export class MenuApiService {
  private readonly refreshRequest = new BehaviorSubject<void>(undefined);
  readonly menu$;
  constructor(http: HttpClient) {
    this.menu$ = this.refreshRequest.pipe(
      switchMap(() => http.get<MenuData>(`${environment.apiUrl}/menu`)),
      map(data => ({ ...data, items: data.items.map(item => this.resolve(item)) })),
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }
  refresh(): void { this.refreshRequest.next(); }
  resolve(item: MenuItem): MenuItem {
    const origin = new URL(environment.apiUrl, window.location.origin).origin;
    return { ...item, image: item.image ? { ...item.image, contentUrl: new URL(item.image.contentUrl, origin).href } : null };
  }
}
