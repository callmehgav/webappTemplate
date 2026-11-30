import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { HeroSettingsComponent } from './hero-settings.component';
import { AdminApiService } from '../../../../services/admin-api.service';
import { HomeFeatureSettings, PublicApiService } from '../../../../services/public-api.service';
import { ConfirmationService } from '../../../../services/confirmation.service';
import { ToastService } from '../../../../services/toast.service';
import { ProductImageLayoutService } from '../../../../services/product-image-layout.service';

describe('Hero style controls', () => {
  let component: HeroSettingsComponent;
  let api: jasmine.SpyObj<AdminApiService>;
  let latest: HomeFeatureSettings;
  beforeEach(() => {
    latest = { heroStyle: 'product', heroTitle: 'Our collection', heroButtons: [],
      galleryHeading: 'Saved gallery' } as unknown as HomeFeatureSettings;
    api = jasmine.createSpyObj('AdminApiService', ['get', 'put', 'delete', 'resolveContentUrl']);
    api.resolveContentUrl.and.callFake(url => url);
    api.get.and.callFake((path: string) => of(path === '/home-features' ? structuredClone(latest) : []) as any);
    api.put.and.callFake((path: string, value: any) => of(path.includes('section-image') ? { contentUrl: '/product.png' } : value));
    TestBed.configureTestingModule({ providers: [HeroSettingsComponent,
      { provide: AdminApiService, useValue: api },
      { provide: ProductImageLayoutService, useValue: { inspect: () => of('cutout') } },
      { provide: PublicApiService, useValue: { updateHomeFeatureSettingsCache: jasmine.createSpy(), getBrandingSettings: () => of({ customFonts: [] }) } },
      { provide: ConfirmationService, useValue: { confirm: () => Promise.resolve(true) } },
      { provide: ToastService, useValue: { show: jasmine.createSpy() } }
    ] });
    component = TestBed.inject(HeroSettingsComponent);
    component.ngOnInit();
  });

  it('saves hero fields while preserving the latest Home Features changes', async () => {
    component.settings()!.heroTitle = 'New collection';
    component.settings()!.heroTopText = 'Freshly brewed';
    component.settings()!.heroBottomText = 'Just for you';
    component.settings()!.heroTopFontFamily = 'Arial';
    component.settings()!.heroBottomFontFamily = 'Georgia';
    component.settings()!.heroTopFontSize = 96;
    component.settings()!.heroBottomFontSize = 64;
    component.settings()!.heroProductBackgroundColor = '#382015';
    component.settings()!.heroProductBackgroundOpacity = 45;
    latest.galleryHeading = 'Gallery edited elsewhere';
    await component.saveHero();
    expect(api.put.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({
      heroTitle: 'New collection',
      heroTopText: 'Freshly brewed', heroBottomText: 'Just for you', heroTopFontFamily: 'Arial', heroBottomFontFamily: 'Georgia',
      heroTopFontSize: 96, heroBottomFontSize: 64, galleryHeading: 'Gallery edited elsewhere',
      heroProductBackgroundColor: '#382015', heroProductBackgroundOpacity: 45
    }));
  });

  it('uploads the product image before saving the hero settings', async () => {
    component.productFile.set(new File(['image'], 'product.png', { type: 'image/png' }));
    await component.saveHero();
    expect(api.put.calls.allArgs().map(args => args[0])).toEqual([
      '/admin/media/section-image/10', '/home-features/admin/settings'
    ]);
    expect(component.productFile()).toBeNull();
  });

  it('does not save settings when the product upload fails', async () => {
    component.productFile.set(new File(['image'], 'product.png', { type: 'image/png' }));
    api.put.and.returnValue(throwError(() => new Error('Upload failed')));
    await component.saveHero();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(component.saving()).toBeFalse();
    expect(component.productFile()).toBeTruthy();
  });
});
