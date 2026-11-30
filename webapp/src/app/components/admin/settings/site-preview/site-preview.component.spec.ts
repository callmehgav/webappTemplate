import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { SitePreviewComponent } from './site-preview.component';
import { HeroComponent } from '../../../hero/hero.component';
import { HomeFeatureSettings, PublicApiService, MediaUsage } from '../../../../services/public-api.service';
import { ScheduleApiService } from '../../../../services/schedule-api.service';
import { DEFAULT_HEADER_SETTINGS, HeaderApiService, HeaderSettings } from '../../../../services/header-api.service';
import { BehaviorSubject, of } from 'rxjs';
import { HeaderComponent } from '../../../header/header.component';
import { AboutSectionComponent } from '../../../about/about-section.component';

describe('Live hero preview', () => {
  let publicApi: jasmine.SpyObj<PublicApiService>;
  let savedHeader: BehaviorSubject<HeaderSettings>;
  const publishedHero = { heroStyle: 'content', heroTitle: 'Saved hero headline', heroButtons: [] } as unknown as HomeFeatureSettings;

  it('matches public About colors, glass, and geometry even inside the admin panel', async () => {
    const content = { contentKey: 'about.body', title: 'Since 1993', content: '## Ready for your event\n\nA welcoming place to gather.', format: 1 };
    const live = TestBed.createComponent(AboutSectionComponent);
    live.componentRef.setInput('preview', true);
    live.componentRef.setInput('previewContent', content);
    live.componentRef.setInput('previewImage', '/about.png');
    live.detectChanges();
    const fixture = TestBed.createComponent(SitePreviewComponent);
    const page = document.createElement('app-home');
    const admin = document.createElement('app-admin-panel');
    page.style.width = '1440px';
    page.append(live.nativeElement);
    admin.append(fixture.nativeElement);
    document.body.append(page, admin);
    try {
      fixture.componentRef.setInput('section', 'about');
      fixture.componentRef.setInput('aboutContent', content);
      fixture.componentRef.setInput('aboutImage', '/about.png');
      fixture.componentInstance.selected.set({ label: 'Desktop', width: 1440, height: 900 });
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      const scale = fixture.componentInstance.scale();
      for (const selector of ['.about-container', '.about-image', '.about-bio', '.about-bio h2']) {
        const actual = live.nativeElement.querySelector(selector) as HTMLElement;
        const preview = root.querySelector(selector) as HTMLElement;
        expect(preview.getBoundingClientRect().width / scale).toBeCloseTo(actual.getBoundingClientRect().width, 0);
        expect(getComputedStyle(preview).color).toBe(getComputedStyle(actual).color);
        expect(getComputedStyle(preview).backgroundImage).toBe(getComputedStyle(actual).backgroundImage);
        expect(getComputedStyle(preview).backgroundColor).toBe(getComputedStyle(actual).backgroundColor);
      }
      expect(root.querySelector('app-header')).toBeNull();
      expect(root.querySelector('app-hero')).toBeNull();
    } finally {
      live.destroy(); fixture.destroy(); page.remove(); admin.remove();
    }
  });

  it('keeps desktop header bounds in proportion to the editorial content across monitor sizes', () => {
    const fixture = TestBed.createComponent(SitePreviewComponent);
    fixture.componentRef.setInput('settings', { ...publishedHero, heroStyle: 'product' });
    fixture.componentRef.setInput('product', { contentUrl: '/product.png' });
    fixture.componentRef.setInput('imageLayout', 'backdrop');
    const root: HTMLElement = fixture.nativeElement;
    for (const insetPercent of [0, 25]) {
      fixture.componentRef.setInput('headerSettings', { ...structuredClone(DEFAULT_HEADER_SETTINGS), insetEnabled: true, insetPercent });
      let firstRatio: number | undefined;
      for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440], [3440, 1440]]) {
        fixture.componentInstance.selected.set({ label: 'Desktop', width, height });
        fixture.detectChanges();
        const shell = root.querySelector('.editorial-shell')!.getBoundingClientRect();
        const home = root.querySelector('app-header .icon-button')!.getBoundingClientRect();
        const login = root.querySelector('app-header .admin-button')!.getBoundingClientRect();
        const ratio = (home.left - shell.left) / shell.width;
        if (insetPercent === 0) expect(ratio).toBeCloseTo(0, 3);
        expect((shell.right - login.right) / shell.width).toBeCloseTo(ratio, 3);
        if (firstRatio !== undefined) expect(ratio).toBeCloseTo(firstRatio, 2);
        firstRatio ??= ratio;
      }
    }
  });

  it('stacks up to three actions and keeps four actions in two rows within the photo height', async () => {
    const fixture = TestBed.createComponent(SitePreviewComponent);
    fixture.componentInstance.selected.set({ label: 'Desktop', width: 1366, height: 768 });
    fixture.componentRef.setInput('product', { contentUrl: 'data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="tan"/></svg>') });
    fixture.componentRef.setInput('logo', '/draft-logo.png');
    fixture.componentRef.setInput('imageLayout', 'backdrop');
    for (const count of [1, 2, 3, 4]) {
      fixture.componentRef.setInput('settings', { ...publishedHero, heroStyle: 'product', 
        heroTopText: 'Your Daily Dose', heroBottomText: 'of Happy.', heroTopFontSize: 80, heroBottomFontSize: 150,
        heroEyebrow: 'Your local coffee cottage', heroDescription: 'From your first morning sip to an afternoon pick-me-up—find your favorite.',
        heroButtons: Array.from({ length: count }, (_, index) => ({ label: ['View our menu', 'View our gallery', 'Find us', 'Our story'][index], destination: '/menu' })) });
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const root: HTMLElement = fixture.nativeElement;
      const photo = root.querySelector('.editorial-visual')!.getBoundingClientRect();
      const buttons = Array.from(root.querySelectorAll('.editorial-actions a')).map(button => button.getBoundingClientRect());
      buttons.forEach(button => {
        expect(button.bottom).toBeLessThanOrEqual(photo.bottom + 1);
        expect(button.top).toBeGreaterThanOrEqual(photo.top - 1);
      });
      if (count < 4) {
        buttons.slice(1).forEach((button, index) => {
          expect(button.top).toBeGreaterThanOrEqual(buttons[index].bottom);
          expect(button.left).toBeCloseTo(buttons[0].left, 0);
        });
      } else {
        expect(buttons[0].top).toBeCloseTo(buttons[1].top, 0);
        expect(buttons[2].top).toBeCloseTo(buttons[3].top, 0);
        expect(buttons[2].top).toBeGreaterThanOrEqual(buttons[0].bottom);
      }
    }
  });

  it('defaults to the real browser dimensions and keeps presets separate from the current screen', () => {
    const fixture = TestBed.createComponent(SitePreviewComponent);
    fixture.componentRef.setInput('settings', publishedHero);
    fixture.detectChanges();
    const preview = fixture.componentInstance;
    expect(preview.selected().label).toBe('Current screen');
    expect(preview.selected().width).toBe(document.documentElement.clientWidth || window.innerWidth);
    expect(preview.selected().height).toBe(window.innerHeight);
    preview.selected.set(preview.devices[2]);
    preview.onViewportResize();
    expect(preview.selected().label).toBe('Phone');
    preview.selectCurrentScreen();
    expect(preview.selected().width).toBe(document.documentElement.clientWidth || window.innerWidth);
  });

  it('matches the live header icon bounds at the same viewport before scaling the preview', async () => {
    const publicFixture = TestBed.createComponent(HeaderComponent);
    publicFixture.nativeElement.style.width = (document.documentElement.clientWidth || window.innerWidth) + 'px';
    publicFixture.detectChanges();
    const fixture = TestBed.createComponent(SitePreviewComponent);
    // Creating a second Angular fixture removes the first fixture's root from the DOM.
    document.body.append(publicFixture.nativeElement);
    fixture.componentRef.setInput('settings', publishedHero);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const root: HTMLElement = fixture.nativeElement;
    const publicRoot: HTMLElement = publicFixture.nativeElement;
    for (const insetPercent of [0, 45, 100]) {
      savedHeader.next({ ...structuredClone(DEFAULT_HEADER_SETTINGS), insetEnabled: true, insetPercent, alignment: 'center',
        buttons: [{ label: 'About us', destination: '#app-about-section', enabled: true }] });
      fixture.detectChanges(); publicFixture.detectChanges();
      const scale = fixture.componentInstance.scale();
      const liveHeader = publicRoot.querySelector('.app-header')!.getBoundingClientRect();
      const previewHeader = root.querySelector('app-header .app-header')!.getBoundingClientRect();
      expect(previewHeader.width / scale).toBeCloseTo(liveHeader.width, 0);
      for (const selector of ['.left .icon-button', '.right .admin-button', '.header-navigation']) {
        const live = publicRoot.querySelector(selector)!.getBoundingClientRect();
        const preview = root.querySelector('app-header ' + selector)!.getBoundingClientRect();
        expect((preview.left - previewHeader.left) / scale).toBeCloseTo(live.left - liveHeader.left, 0);
        expect((preview.right - previewHeader.left) / scale).toBeCloseTo(live.right - liveHeader.left, 0);
      }
    }
    publicFixture.destroy();
  });

  it('shows header drafts over the saved hero without loading published header settings', async () => {
    const fixture = TestBed.createComponent(SitePreviewComponent);
    const draft = { ...structuredClone(DEFAULT_HEADER_SETTINGS), alignment: 'center', insetEnabled: true, insetPercent: 100,
      buttons: [{ label: 'Our story', destination: '#app-about-section', enabled: true }] } as HeaderSettings;
    fixture.componentRef.setInput('headerSettings', draft);
    fixture.detectChanges();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('app-hero h1')?.textContent).toBe('Saved hero headline');
    expect(root.querySelector('app-header .header-navigation')?.textContent).toContain('Our story');
    expect(root.querySelector('app-header .app-header.inset-compact')).toBeTruthy();
    expect(getComputedStyle(root.querySelector('.preview-header')!).position).toBe('absolute');
    expect(root.querySelector('.preview-canvas')?.hasAttribute('inert')).toBeTrue();
    fixture.componentRef.setInput('headerSettings', { ...draft, buttons: [{ label: 'Updated draft', destination: '/menu', enabled: true }] });
    fixture.detectChanges();
    expect(root.querySelector('app-header nav')?.textContent).toContain('Updated draft');
    expect(root.querySelector('app-hero h1')?.textContent).toBe('Saved hero headline');
  });

  it('shows hero drafts under the saved header and responds to saved header changes', () => {
    const fixture = TestBed.createComponent(SitePreviewComponent);
    fixture.componentRef.setInput('settings', { ...publishedHero, heroTitle: 'Unsaved hero edit' });
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('app-hero h1')?.textContent).toBe('Unsaved hero edit');
    savedHeader.next({ ...structuredClone(DEFAULT_HEADER_SETTINGS), buttons: [{ label: 'Saved header button', destination: '/gallery', enabled: true }] });
    fixture.detectChanges();
    expect(root.querySelector('app-header nav')?.textContent).toContain('Saved header button');
    expect(publicApi.getHomeFeatureSettings).not.toHaveBeenCalled();
  });
  it('renders the editorial headline and actions beside a framed photo, then stacks them on a phone', async () => {
    const fixture = TestBed.createComponent(SitePreviewComponent);
    fixture.componentInstance.selected.set(fixture.componentInstance.devices[0]);
    const config = { heroStyle: 'product', heroTitle: 'Our brand',
      heroTopText: 'Your daily dose of happy.', heroEyebrow: 'Freshly made',
      heroDescription: 'Find your next favorite.',
      heroButtons: [{ label: 'View menu', destination: '/menu' }, { label: 'Our story', destination: '#story' }]
    } as unknown as HomeFeatureSettings;
    fixture.componentRef.setInput('settings', config);
    fixture.componentRef.setInput('logo', '/draft-logo.png');
    fixture.componentRef.setInput('product', { contentUrl: 'data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="tan"/></svg>') });
    fixture.componentRef.setInput('imageLayout', 'backdrop');
    fixture.detectChanges();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const image = root.querySelector<HTMLImageElement>('.editorial-image')!;
    await image.decode();
    expect(root.querySelector('.editorial-title')?.textContent).toBe('Your daily dose of happy.');
    expect(root.querySelector('.editorial-eyebrow')?.textContent).toBe('Freshly made');
    expect(root.querySelector('.editorial-description')?.textContent).toBe('Find your next favorite.');
    expect(root.querySelectorAll('.editorial-actions a').length).toBe(2);
    expect(root.querySelector('.editorial-primary')?.getAttribute('href')).toBe('/menu');
    expect(getComputedStyle(image).objectFit).toBe('cover');
    expect(getComputedStyle(image).objectPosition).toBe('50% 50%');
    expect(root.querySelector('.product-showcase')).toBeNull();
    const copy = root.querySelector<HTMLElement>('.editorial-copy')!;
    const visual = root.querySelector<HTMLElement>('.editorial-visual')!;
    expect(copy.getBoundingClientRect().right).toBeLessThan(visual.getBoundingClientRect().left);
    expect(copy.getBoundingClientRect().top).toBeCloseTo(visual.getBoundingClientRect().top, 0);
    expect(copy.getBoundingClientRect().bottom).toBeCloseTo(visual.getBoundingClientRect().bottom, 0);
    expect(root.querySelector('.editorial-actions')!.getBoundingClientRect().bottom).toBeLessThanOrEqual(visual.getBoundingClientRect().bottom + 1);
    const frameHeight = visual.getBoundingClientRect().height / fixture.componentInstance.scale();
    expect(frameHeight).toBeLessThan(900);
    fixture.componentInstance.selected.set({ label: 'Desktop', width: 1920, height: 1080 });
    fixture.detectChanges();
    await fixture.whenStable();
    const scale = fixture.componentInstance.scale();
    const heroBounds = root.querySelector('.hero')!.getBoundingClientRect();
    const photoBounds = visual.getBoundingClientRect();
    expect(photoBounds.width / scale).toBeCloseTo(527, -1);
    expect(photoBounds.height / scale).toBeCloseTo(738, -1);
    expect((photoBounds.top - heroBounds.top) / scale).toBeCloseTo(126.04, 0);
    expect(photoBounds.height / photoBounds.width).toBeCloseTo(7 / 5, 2);
    fixture.componentInstance.selected.set({ label: 'Desktop', width: 1366, height: 768 });
    fixture.detectChanges();
    await fixture.whenStable();
    const shorterScale = fixture.componentInstance.scale();
    const shorterHero = root.querySelector('.hero')!.getBoundingClientRect();
    expect((visual.getBoundingClientRect().bottom - shorterHero.top) / shorterScale).toBeLessThan(768);
    const originalFrame = visual.getBoundingClientRect();
    fixture.componentRef.setInput('product', { contentUrl: 'data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="400"><rect width="2400" height="400" fill="tan"/></svg>') });
    fixture.detectChanges();
    await image.decode();
    expect(visual.getBoundingClientRect().height).toBeCloseTo(originalFrame.height, 1);
    expect(visual.getBoundingClientRect().width).toBeCloseTo(originalFrame.width, 1);
    Array.from(root.querySelectorAll<HTMLButtonElement>('.preview-devices button')).find(button => button.textContent?.trim() === 'Phone')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(visual.getBoundingClientRect().top).toBeGreaterThanOrEqual(copy.getBoundingClientRect().bottom);
    fixture.componentRef.setInput('imageLayout', 'cutout');
    fixture.detectChanges();
    expect(getComputedStyle(image).objectFit).toBe('contain');
    expect(root.querySelector('.editorial-cutout')).toBeTruthy();
  });

  beforeEach(async () => {
    publicApi = jasmine.createSpyObj('PublicApiService', ['getSiteLogo', 'getHeroMedia', 'getMedia', 'getHomeFeatureSettings']);
    publicApi.getSiteLogo.and.returnValue(of(null));
    publicApi.getHeroMedia.and.returnValue(of(null));
    publicApi.getMedia.and.returnValue(of([]));
    publicApi.getHomeFeatureSettings.and.returnValue(of(publishedHero));
    savedHeader = new BehaviorSubject<HeaderSettings>(structuredClone(DEFAULT_HEADER_SETTINGS));
    await TestBed.configureTestingModule({ imports: [SitePreviewComponent], providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: PublicApiService, useValue: publicApi },
      { provide: HeaderApiService, useValue: { getSettings: () => savedHeader } },
      { provide: ScheduleApiService, useValue: {} }
    ] }).compileComponents();
  });

  it('renders unsaved edits through the real hero without loading published settings', () => {
    const fixture = TestBed.createComponent(SitePreviewComponent);
    const config = { heroStyle: 'content', heroTitle: 'Draft headline', heroButtons: [
      { label: 'Menu', destination: '/menu' }
    ] } as HomeFeatureSettings;
    fixture.componentRef.setInput('settings', config);
    fixture.componentRef.setInput('logo', '/draft-logo.png');
    fixture.componentRef.setInput('theme', { '--h1-color': '#382015' });
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('app-hero h1')?.textContent).toBe('Draft headline');
    expect(root.querySelector('app-hero img')?.getAttribute('src')).toBe('/draft-logo.png');
    expect(root.querySelector('.preview-canvas')?.hasAttribute('inert')).toBeTrue();
    expect(getComputedStyle(root.querySelector('app-hero h1')!).color).toBe('rgb(56, 32, 21)');
    const hero = fixture.debugElement.query(By.directive(HeroComponent)).componentInstance as HeroComponent;
    expect(hero.settings()).toBeNull();
    fixture.componentRef.setInput('settings', { ...config, heroTitle: 'Updated draft' });
    fixture.detectChanges();
    expect(root.querySelector('app-hero h1')?.textContent).toBe('Updated draft');
  });

  it('uses device container breakpoints and switches between media and product backgrounds', () => {
    const fixture = TestBed.createComponent(SitePreviewComponent);
    const config = { heroStyle: 'content', heroTitle: 'Draft', heroButtons: [] } as unknown as HomeFeatureSettings;
    fixture.componentRef.setInput('settings', config);
    fixture.componentRef.setInput('media', { contentType: 'image/png', contentUrl: '/draft-background.png' });
    fixture.componentRef.setInput('product', { usage: MediaUsage.HeroProduct, contentUrl: '/draft-product.png' });
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('.bg-video')?.getAttribute('src')).toBe('/draft-background.png');
    Array.from(root.querySelectorAll<HTMLButtonElement>('.preview-devices button')).find(button => button.textContent?.trim() === 'Phone')!.click();
    fixture.componentRef.setInput('settings', { ...config, heroStyle: 'product' });
    fixture.componentRef.setInput('imageLayout', 'backdrop');
    fixture.detectChanges();
    expect(root.querySelector<HTMLElement>('.preview-canvas')?.style.width).toBe('390px');
    expect(root.querySelector('.preview-devices button.selected')?.textContent).toContain('Phone');
    expect(root.querySelector('.bg-video')).toBeNull();
    expect(root.querySelector('.hero.website-background.product-style')).toBeTruthy();
    expect(root.querySelector('.editorial-visual img')?.getAttribute('src')).toBe('/draft-product.png');
    expect(getComputedStyle(root.querySelector('.editorial-shell')!).gridTemplateColumns.split(' ').length).toBe(1);
  });
});
