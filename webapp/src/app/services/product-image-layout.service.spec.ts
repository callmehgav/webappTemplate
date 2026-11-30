import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { detectProductImageLayout, ProductImageLayoutService } from './product-image-layout.service';
import { PublicMediaItem } from './public-api.service';

describe('Product image transparency detection', () => {
  async function imageBlob(transparent: boolean, type = 'image/png'): Promise<Blob> {
    const canvas = document.createElement('canvas');
    canvas.width = 8; canvas.height = 8;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#382015';
    context.fillRect(0, 0, 8, 8);
    if (transparent) context.clearRect(0, 0, 4, 4);
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image fixture failed')), type));
  }

  it('keeps a PNG with transparent background in the foreground', async () => {
    expect(await detectProductImageLayout(await imageBlob(true))).toBe('cutout');
  });
  it('detects an opaque PNG as a backdrop despite its alpha-capable file format', async () => {
    expect(await detectProductImageLayout(await imageBlob(false))).toBe('backdrop');
  });
  it('recognizes opaque WebP images and transparent WebP cutouts', async () => {
    expect(await detectProductImageLayout(await imageBlob(false, 'image/webp'))).toBe('backdrop');
    expect(await detectProductImageLayout(await imageBlob(true, 'image/webp'))).toBe('cutout');
  });
  it('uses JPEG as a backdrop without downloading it again for inspection', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(ProductImageLayoutService);
    expect(await firstValueFrom(service.inspect({ contentType: 'image/jpeg', contentUrl: '/photo.jpg' } as PublicMediaItem))).toBe('backdrop');
    TestBed.inject(HttpTestingController).expectNone('/photo.jpg');
  });
  it('falls back to the existing cutout layout if pixel inspection fails', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(ProductImageLayoutService);
    const result = firstValueFrom(service.inspect({ contentType: 'image/png', contentUrl: '/photo.png' } as PublicMediaItem));
    TestBed.inject(HttpTestingController).expectOne('/photo.png').flush(new Blob(['Unavailable']), { status: 503, statusText: 'Unavailable' });
    expect(await result).toBe('cutout');
  });
  it('keeps the hero usable when an image cannot be decoded', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const result = firstValueFrom(TestBed.inject(ProductImageLayoutService).inspect({ contentType: 'image/png', contentUrl: '/invalid.png' } as PublicMediaItem));
    TestBed.inject(HttpTestingController).expectOne('/invalid.png').flush(new Blob(['invalid image'], { type: 'image/png' }));
    expect(await result).toBe('cutout');
  });
  it('reuses inspection results for an unchanged uploaded image', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(ProductImageLayoutService);
    const image = { contentType: 'image/png', contentUrl: '/cached.png' } as PublicMediaItem;
    const result = firstValueFrom(service.inspect(image));
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/cached.png').flush(await imageBlob(false));
    expect(await result).toBe('backdrop');
    expect(await firstValueFrom(service.inspect(image))).toBe('backdrop');
    http.expectNone('/cached.png');
  });
});
