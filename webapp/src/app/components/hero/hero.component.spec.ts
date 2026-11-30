import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { HomeFeatureSettings, PublicApiService } from '../../services/public-api.service';
import { ScheduleApiService } from '../../services/schedule-api.service';

import { HeroComponent } from './hero.component';
import { ProductImageLayoutService } from '../../services/product-image-layout.service';

describe('HeroComponent', () => {
  let component: HeroComponent;
  let fixture: ComponentFixture<HeroComponent>;
  let settings: Subject<HomeFeatureSettings>;
  let imageLayout: jasmine.SpyObj<ProductImageLayoutService>;

  beforeEach(async () => {
    settings = new Subject<HomeFeatureSettings>();
    imageLayout = jasmine.createSpyObj('ProductImageLayoutService', ['inspect']);
    imageLayout.inspect.and.returnValue(of('cutout'));
    await TestBed.configureTestingModule({
      imports: [HeroComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ProductImageLayoutService, useValue: imageLayout },
        { provide: PublicApiService, useValue: {
          getSiteLogo: () => of(null),
          getMedia: () => of([{ contentType: 'image/png', contentUrl: '/product.png' }]),
          getHeroMedia: () => of({ contentType: 'video/mp4', contentUrl: '/hero.mp4' }),
          getHomeFeatureSettings: () => settings
        } },
        { provide: ScheduleApiService, useValue: { getSettings: () => of({ bookingButtonLabel: 'Book now' }) } }
      ]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(HeroComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('uses separate hero text fonts and sizes without inheriting the global H1 font', () => {
    const oldFamily = document.documentElement.style.getPropertyValue('--h1-font-family');
    const oldSize = document.documentElement.style.getPropertyValue('--h1-font-size');
    try {
      document.documentElement.style.setProperty('--h1-font-family', 'Impact');
      document.documentElement.style.setProperty('--h1-font-size', '140px');
      fixture.nativeElement.style.width = '1440px';
      settings.next({ heroStyle: 'product', heroButtons: [],
        heroTopText: 'Freshly brewed', heroBottomText: 'Just for you',
        heroTopFontFamily: 'Arial', heroBottomFontFamily: 'Georgia', heroTopFontSize: 96, heroBottomFontSize: 60
      } as unknown as HomeFeatureSettings);
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      const top = root.querySelector('.hero-top-text')!;
      const bottom = root.querySelector('.hero-bottom-text')!;
      expect(top.textContent).toBe('Freshly brewed');
      expect(bottom.textContent).toBe('Just for you');
      expect(getComputedStyle(top).fontFamily).toContain('Arial');
      expect(getComputedStyle(bottom).fontFamily).toContain('Georgia');
      expect(getComputedStyle(top).fontSize).toBe('96px');
      expect(getComputedStyle(bottom).fontSize).toBe('60px');
      expect(root.querySelector('h1')?.getAttribute('aria-label')).toBe('Freshly brewed Just for you');
      component.settings.set({ ...component.settings()!, heroTopText: '' });
      fixture.detectChanges();
      expect(root.querySelector('.hero-top-text')).toBeNull();
      expect(root.querySelector('.hero-bottom-text')).toBeTruthy();
    } finally {
      if (oldFamily) document.documentElement.style.setProperty('--h1-font-family', oldFamily); else document.documentElement.style.removeProperty('--h1-font-family');
      if (oldSize) document.documentElement.style.setProperty('--h1-font-size', oldSize); else document.documentElement.style.removeProperty('--h1-font-size');
    }
  });

  function setContentHero(): void {
    settings.next({ heroStyle: 'content', heroEyebrow: 'Welcome', heroTitle: 'A place to gather',
      heroDescription: 'Make it memorable.', heroButtons: [
        { label: 'Book', destination: '/book?service=events' },
        { label: 'About', destination: '#app-about-section' }
      ] } as HomeFeatureSettings);
    fixture.detectChanges();
  }

  it('defaults to the existing logo hero', () => {
    settings.next({ heroStyle: 'logo-only' } as HomeFeatureSettings);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.logo-wrapper')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.hero-actions')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.hero-content')).toBeNull();
  });

  it('renders content and route/anchor buttons over the same background video', () => {
    setContentHero();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('h1')?.textContent).toBe('A place to gather');
    expect(root.querySelector('.hero-eyebrow')?.textContent).toBe('Welcome');
    expect(root.querySelector('.hero-description')?.textContent).toBe('Make it memorable.');
    expect(root.querySelector('video')?.getAttribute('src')).toBe('/hero.mp4');
    expect(root.querySelector('.logo-wrapper')).toBeNull();
    const buttons = root.querySelectorAll('.content-actions a');
    expect(buttons[0].getAttribute('href')).toBe('/book?service=events');
    expect(buttons[1].getAttribute('href')).toBe('/#app-about-section');
    component.scrolled = true;
    fixture.detectChanges();
    expect(root.querySelector('.hero.scrolled')).toBeNull();
  });

  it('scrolls to a same-page anchor without intercepting modified clicks', () => {
    const section = document.createElement('section');
    section.id = 'hero-test-section';
    document.body.append(section);
    try {
      const scroll = spyOn(section, 'scrollIntoView');
      const click = new MouseEvent('click', { cancelable: true });
      component.navigateToSection(click, '#hero-test-section');
      expect(scroll).toHaveBeenCalled();
      expect(click.defaultPrevented).toBeTrue();
      const modified = new MouseEvent('click', { ctrlKey: true, cancelable: true });
      component.navigateToSection(modified, '#hero-test-section');
      expect(modified.defaultPrevented).toBeFalse();
      expect(scroll).toHaveBeenCalledTimes(1);
    } finally { section.remove(); }
  });

  it('can switch back to logo only without changing the background', () => {
    setContentHero();
    settings.next({ heroStyle: 'logo-only' } as HomeFeatureSettings);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.logo-wrapper')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.hero-content')).toBeNull();
    expect(fixture.nativeElement.querySelector('video')).toBeTruthy();
  });

  it('renders external hero links as normal anchors while preserving local routes', () => {
    settings.next({ heroStyle: 'product', heroTopText: 'Fresh coffee', heroButtons: [
      { label: 'Order online', destination: 'https://orders.example.com/menu?pickup=true' },
      { label: 'Menu', destination: '/menu' }
    ] } as HomeFeatureSettings);
    fixture.detectChanges();
    const links = fixture.nativeElement.querySelectorAll('.editorial-actions a');
    expect(links[0].getAttribute('href')).toBe('https://orders.example.com/menu?pickup=true');
    expect(links[1].getAttribute('href')).toBe('/menu');
    const click = new MouseEvent('click', { cancelable: true });
    component.navigateToSection(click, 'https://orders.example.com/menu');
    expect(click.defaultPrevented).toBeFalse();
  });

  it('uses the website background when hero media is not set', () => {
    component.heroMedia.set(null);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('.hero.website-background')).toBeTruthy();
    expect(root.querySelector('.hero-background-placeholder')).toBeNull();
    expect(root.querySelector('.bg-video')).toBeNull();
    expect(getComputedStyle(root.querySelector('.hero')!, '::before').backgroundImage).toBe('none');
  });

  it('does not apply a slow previous image inspection after the hero style changes', () => {
    const pending = new Subject<'cutout' | 'backdrop'>();
    imageLayout.inspect.and.returnValue(pending);
    settings.next({ heroStyle: 'product', heroTitle: 'Photo', heroButtons: [] } as unknown as HomeFeatureSettings);
    settings.next({ heroStyle: 'content', heroTitle: 'Welcome', heroButtons: [] } as unknown as HomeFeatureSettings);
    pending.next('backdrop');
    fixture.detectChanges();
    expect(component.productImage()).toBeNull();
    expect(fixture.nativeElement.querySelector('.product-backdrop')).toBeNull();
    expect(fixture.nativeElement.querySelector('.hero-content h1')?.textContent).toBe('Welcome');
  });

});
