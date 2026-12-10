import { TestBed } from '@angular/core/testing';
import { BrandingSettingsComponent } from './branding-settings.component';
import { AdminApiService } from '../../../../services/admin-api.service';
import { PublicApiService, SiteBrandingSettings } from '../../../../services/public-api.service';
import { SiteBrandingService } from '../../../../services/site-branding.service';
import { ConfirmationService } from '../../../../services/confirmation.service';
import { HeroSettingsComponent } from '../hero-settings/hero-settings.component';
import { ToastService } from '../../../../services/toast.service';
import { By } from '@angular/platform-browser';
import { FontPickerComponent } from '../../../ui/font-picker/font-picker.component';
import { HomeFeatureSettings } from '../../../../services/public-api.service';
import { of } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

describe('Typography reset', () => {
  it('previews a font pairing without saving or changing hero settings', () => {
    const put = jasmine.createSpy();
    TestBed.configureTestingModule({ providers: [BrandingSettingsComponent,
      { provide: AdminApiService, useValue: { put } },
      { provide: PublicApiService, useValue: {} },
      { provide: SiteBrandingService, useValue: {} },
      { provide: ConfirmationService, useValue: {} }
    ] });
    const component = TestBed.inject(BrandingSettingsComponent);
    component.applyFontPairing('elegant');
    expect([component.h1FontFamily(), component.h2FontFamily(), component.h3FontFamily()])
      .toEqual(['Playfair Display', 'Playfair Display', 'Playfair Display']);
    expect(component.pFontFamily()).toBe('Lato');
    expect(component.backgroundSuccessMessage()).toContain('Save typography');
    expect(put).not.toHaveBeenCalled();
  });

  it('keeps saved custom font selections when options arrive, after saving, and when reopening settings', async () => {
    spyOn(BrandingSettingsComponent.prototype, 'ngOnInit').and.stub();
    spyOn(HeroSettingsComponent.prototype, 'ngOnInit').and.stub();
    const fonts = [{ id: 'one', family: 'custom-one', name: 'Imported script', contentUrl: '/font.otf', contentType: 'font/otf' }];
    const put = jasmine.createSpy().and.callFake((_path: string, body: any) => of({ ...body, customFonts: fonts, backgroundImage: null }));
    await TestBed.configureTestingModule({ imports: [BrandingSettingsComponent], providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: AdminApiService, useValue: { put, resolveContentUrl: (url: string) => url } },
      { provide: PublicApiService, useValue: { updateBrandingSettingsCache: jasmine.createSpy() } },
      SiteBrandingService,
      { provide: ConfirmationService, useValue: {} },
      { provide: ToastService, useValue: {} }
    ] }).compileComponents();
    const branding = TestBed.inject(SiteBrandingService);
    spyOn(branding, 'registerFonts');
    spyOn(branding, 'applyTypography');
    spyOn(branding, 'applyBackground');
    for (const reopen of [false, true]) {
      const fixture = TestBed.createComponent(BrandingSettingsComponent);
      const component = fixture.componentInstance;
      [component.h1FontFamily, component.h2FontFamily, component.h3FontFamily, component.pFontFamily].forEach(value => value.set(fonts[0].family));
      component.isBackgroundLoading.set(false);
      if (reopen) component.customFonts.set(fonts);
      fixture.detectChanges();
      const hero = fixture.debugElement.query(By.directive(HeroSettingsComponent)).componentInstance as HeroSettingsComponent;
      hero.settings.set({ heroStyle: 'product', heroButtons: [], heroTopText: 'Welcome', heroBottomText: '',
        heroTopFontFamily: fonts[0].family, heroBottomFontFamily: 'Georgia' } as unknown as HomeFeatureSettings);
      fixture.detectChanges();
      if (!reopen) {
        await fixture.whenStable();
        component.customFonts.set(fonts);
        fixture.detectChanges();
      }
      await fixture.whenStable();
      fixture.detectChanges();
      const pickers = fixture.debugElement.queryAll(By.css('.type-control app-font-picker'))
        .map(element => element.componentInstance as FontPickerComponent);
      expect(pickers.length).toBe(4);
      pickers.forEach(picker => expect(picker.value()).toBe(fonts[0].family));
      const heroFont = fixture.debugElement.query(By.css('app-hero-settings .hero-text-block app-font-picker')).componentInstance as FontPickerComponent;
      expect(hero.customFonts()).toEqual(fonts);
      expect(heroFont.value()).toBe(fonts[0].family);
      const h1 = pickers[0];
      h1.valueChange.emit('Georgia');
      await fixture.whenStable();
      expect(component.h1FontFamily()).toBe('Georgia');
      h1.valueChange.emit(fonts[0].family);
      await fixture.whenStable();
      component.saveTypography();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(put.calls.mostRecent().args[1].h1FontFamily).toBe(fonts[0].family);
      expect(h1.value()).toBe(fonts[0].family);
      expect(component.h1FontFamily()).toBe(fonts[0].family);
      fixture.destroy();
    }
  });

  it('rejects unsupported font files before uploading and preserves unsaved typography', async () => {
    const post = jasmine.createSpy();
    TestBed.configureTestingModule({ providers: [BrandingSettingsComponent,
      { provide: AdminApiService, useValue: { post } },
      { provide: PublicApiService, useValue: {} },
      { provide: SiteBrandingService, useValue: {} },
      { provide: ConfirmationService, useValue: {} }
    ] });
    const component = TestBed.inject(BrandingSettingsComponent);
    component.customFontFile.set(new File(['not a font'], 'script.svg'));
    component.customFontName.set('Script');
    component.h1FontFamily.set('Caveat');
    await component.uploadCustomFont();
    expect(post).not.toHaveBeenCalled();
    expect(component.fontError()).toContain('WOFF2');
    expect(component.h1FontFamily()).toBe('Caveat');
  });

  it('imports a browser-validated font without resetting unsaved settings', async () => {
    const font = { id: 'one', family: 'custom-one', name: 'Script', contentUrl: '/font.woff2', contentType: 'font/woff2' };
    const post = jasmine.createSpy().and.returnValue(of({ customFonts: [font] }));
    const register = jasmine.createSpy();
    spyOn(window, 'FontFace').and.returnValue({ load: () => Promise.resolve({} as FontFace) } as FontFace);
    TestBed.configureTestingModule({ providers: [BrandingSettingsComponent,
      { provide: AdminApiService, useValue: { post, resolveContentUrl: (url: string) => 'https://example.com' + url } },
      { provide: PublicApiService, useValue: { updateBrandingSettingsCache: jasmine.createSpy() } },
      { provide: SiteBrandingService, useValue: { registerFonts: register } },
      { provide: ConfirmationService, useValue: {} }
    ] });
    const component = TestBed.inject(BrandingSettingsComponent);
    component.customFontFile.set(new File(['font'], 'script.woff2'));
    component.customFontName.set('Script');
    component.h1FontFamily.set('Caveat');
    component.backgroundColor.set('#f6ead5');
    await component.uploadCustomFont();
    expect(post).toHaveBeenCalledWith('/branding/admin/fonts', jasmine.any(FormData));
    expect(component.customFonts()[0].contentUrl).toBe('https://example.com/font.woff2');
    expect(register).toHaveBeenCalled();
    expect(component.h1FontFamily()).toBe('Caveat');
    expect(component.backgroundColor()).toBe('#f6ead5');
    expect(component.customFontFile()).toBeNull();
  });

  it('saves an espresso tint independently of typography and can restore original logo colors', () => {
    const saved = { logoTintEnabled: true, logoTintColor: '#382015' } as SiteBrandingSettings;
    const put = jasmine.createSpy().and.returnValue(of(saved));
    const update = jasmine.createSpy();
    const apply = jasmine.createSpy();
    TestBed.configureTestingModule({ providers: [BrandingSettingsComponent,
      { provide: AdminApiService, useValue: { put } },
      { provide: PublicApiService, useValue: { updateBrandingSettingsCache: update } },
      { provide: SiteBrandingService, useValue: { applyTypography: apply } },
      { provide: ConfirmationService, useValue: {} }
    ] });
    const component = TestBed.inject(BrandingSettingsComponent);
    component.h1FontFamily.set('Caveat');
    component.useEspressoLogoTint();
    component.saveLogoTint();
    expect(put).toHaveBeenCalledWith('/branding/admin/logo-tint', { enabled: true, color: '#382015' });
    expect(apply).toHaveBeenCalledWith(saved);
    expect(update).toHaveBeenCalledWith(saved);
    expect(component.h1FontFamily()).toBe('Caveat');
    put.and.returnValue(of({ ...saved, logoTintEnabled: false }));
    component.logoTintEnabled.set(false);
    component.saveLogoTint();
    expect(put).toHaveBeenCalledWith('/branding/admin/logo-tint', { enabled: false, color: '#382015' });
    expect(component.logoTintEnabled()).toBeFalse();
  });

  it('places Hero media inside First impression only for Content and Logo only styles', async () => {
    spyOn(BrandingSettingsComponent.prototype, 'ngOnInit').and.stub();
    spyOn(HeroSettingsComponent.prototype, 'ngOnInit').and.stub();
    await TestBed.configureTestingModule({ imports: [BrandingSettingsComponent], providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: AdminApiService, useValue: {} },
      { provide: PublicApiService, useValue: {} },
      SiteBrandingService,
      { provide: ConfirmationService, useValue: {} },
      { provide: ToastService, useValue: {} }
    ] }).compileComponents();
    const fixture = TestBed.createComponent(BrandingSettingsComponent);
    fixture.componentInstance.isHeroLoading.set(false);
    fixture.detectChanges();
    const child = fixture.debugElement.query(By.directive(HeroSettingsComponent)).componentInstance as HeroSettingsComponent;
    child.settings.set({ heroStyle: 'content', heroButtons: [] } as unknown as HomeFeatureSettings);
    fixture.detectChanges();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const media = root.querySelector<HTMLFieldSetElement>('.hero-media-controls')!;
    expect(root.querySelector('app-hero-settings .hero-settings .hero-media-controls')).toBe(media);
    const select = root.querySelector<HTMLSelectElement>('app-hero-settings select')!;
    select.value = 'product';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('.hero-media-controls')).toBeNull();
    expect(root.querySelector('app-hero-settings .product-image-editor')).toBeTruthy();
    const title = root.querySelector<HTMLTextAreaElement>('app-hero-settings textarea')!;
    title.value = 'Freshly brewed, just for you';
    title.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('app-site-preview .editorial-title')?.textContent).toBe('Freshly brewed, just for you');
    fixture.componentInstance.h1Color.set('#382015');
    fixture.componentInstance.backgroundColor.set('#f6ead5');
    fixture.componentInstance.previewUrl.set('data:image/png;base64,');
    fixture.detectChanges();
    const previewTitle = root.querySelector('app-site-preview .editorial-title')!;
    expect(getComputedStyle(previewTitle).color).toBe('rgb(56, 32, 21)');
    expect(getComputedStyle(root.querySelector('app-site-preview .hero')!).backgroundColor).toBe('rgb(246, 234, 213)');
    expect(root.querySelector('app-site-preview .editorial-logo')?.getAttribute('src')).toBe('data:image/png;base64,');
    select.value = 'logo-only';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('.hero-media-controls')).toBeTruthy();
    expect(root.querySelector('app-hero-settings .product-image-editor')).toBeNull();
  });

  it('previews MOV uploads as video even when the browser omits the MIME type', () => {
    TestBed.configureTestingModule({ providers: [
      BrandingSettingsComponent,
      { provide: AdminApiService, useValue: {} },
      { provide: PublicApiService, useValue: {} },
      { provide: SiteBrandingService, useValue: {} },
      { provide: ConfirmationService, useValue: {} }
    ] });
    const component = TestBed.inject(BrandingSettingsComponent);
    component.selectedHeroFile.set(new File(['video'], 'hero.MOV'));
    expect(component.displayedHeroMediaIsVideo).toBeTrue();
    component.selectedHeroFile.set(new File(['image'], 'hero.png', { type: 'image/png' }));
    expect(component.displayedHeroMediaIsVideo).toBeFalse();
  });

  it('restores saved fonts and colors without saving or changing the page background', () => {
    const put = jasmine.createSpy();
    TestBed.configureTestingModule({ providers: [
      BrandingSettingsComponent,
      { provide: AdminApiService, useValue: { put } },
      { provide: PublicApiService, useValue: {} },
      { provide: SiteBrandingService, useValue: {} },
      { provide: ConfirmationService, useValue: {} }
    ] });
    const component = TestBed.inject(BrandingSettingsComponent);
    const saved = {
      h1FontFamily: 'Georgia', h1FontSize: 88, h1Color: '#111111',
      h2FontFamily: 'Arial', h2FontSize: 58, h2Color: '#222222',
      h3FontFamily: 'Verdana', h3FontSize: 30, h3Color: '#333333',
      pFontFamily: 'Tahoma', pFontSize: 18, pColor: '#444444',
      buttonColor: '#445566', buttonTextColor: '#ffffff'
    } as SiteBrandingSettings;
    (component as any).applyTypographySignals(saved);
    component.h1FontFamily.set('Impact'); component.pFontSize.set(30); component.buttonColor.set('#ff0000');
    component.backgroundColor.set('#eeeeee');
    component.resetTypography();
    expect(component.h1FontFamily()).toBe('Georgia');
    expect(component.pFontSize()).toBe(18);
    expect(component.buttonColor()).toBe('#445566');
    expect(component.backgroundColor()).toBe('#eeeeee');
    expect(put).not.toHaveBeenCalled();
  });
});
