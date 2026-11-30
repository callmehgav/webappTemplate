import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, from, Observable, of, shareReplay, switchMap } from 'rxjs';
import { PublicMediaItem } from './public-api.service';

export type ProductImageLayout = 'cutout' | 'backdrop';

/** Inspect decoded pixels: PNG/WebP files can be opaque despite supporting alpha. */
export async function detectProductImageLayout(blob: Blob): Promise<ProductImageLayout> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Image inspection is unavailable.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let index = 3; index < pixels.length; index += 4) {
      if (pixels[index] < 255) return 'cutout';
    }
    return 'backdrop';
  } finally {
    URL.revokeObjectURL(url);
  }
}

@Injectable({ providedIn: 'root' })
export class ProductImageLayoutService {
  private readonly results = new Map<string, Observable<ProductImageLayout>>();
  constructor(private readonly http: HttpClient) {}

  inspect(image: PublicMediaItem): Observable<ProductImageLayout> {
    if (image.contentType.toLowerCase() === 'image/jpeg') return of('backdrop');
    let result = this.results.get(image.contentUrl);
    if (!result) {
      result = this.http.get(image.contentUrl, { responseType: 'blob' }).pipe(
        switchMap(blob => from(detectProductImageLayout(blob))),
        // A failed inspection must not hide the uploaded image or break the hero.
        catchError(() => of<ProductImageLayout>('cutout')),
        shareReplay({ bufferSize: 1, refCount: false })
      );
      this.results.set(image.contentUrl, result);
    }
    return result;
  }
}
