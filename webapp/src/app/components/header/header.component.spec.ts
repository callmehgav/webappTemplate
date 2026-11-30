import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { HeaderComponent } from './header.component';
import { DEFAULT_HEADER_SETTINGS } from '../../services/header-api.service';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('keeps external header destinations outside the Angular router', () => {
    component.settings.set({ ...structuredClone(DEFAULT_HEADER_SETTINGS),
      buttons: [{ label: 'Order online', destination: 'https://orders.example.com', enabled: true }] });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.navigation-link').getAttribute('href')).toBe('https://orders.example.com');
  });

  it('shows navigation only for configured buttons', () => {
    component.settings.set(structuredClone(DEFAULT_HEADER_SETTINGS));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });

  it('renders ordered route and section buttons while leaving Home and login at the outside ends', () => {
    component.settings.set({ ...structuredClone(DEFAULT_HEADER_SETTINGS), alignment: 'center', buttons: [
      { label: 'Story', destination: '#story', enabled: true },
      { label: 'Hidden', destination: '/hidden', enabled: false },
      { label: 'Menu', destination: '/menu', enabled: true }
    ] });
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const links = root.querySelectorAll<HTMLAnchorElement>('.header-navigation a');
    expect(links.length).toBe(2);
    expect(links[0].getAttribute('href')).toBe('/#story');
    expect(links[1].getAttribute('href')).toBe('/menu');
    expect(root.querySelector('.menu-navigation')).toBeNull();
    expect(root.querySelector('.app-header.navigation-centered')).toBeTruthy();
    expect(getComputedStyle(root.querySelector('.left')!).gridColumnStart).toBe('1');
    expect(getComputedStyle(root.querySelector('.right')!).gridColumnStart).toBe('3');
    expect(getComputedStyle(root.querySelector('.app-header')!).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    component.settings.set({ ...component.settings(), enabled: false });
    fixture.detectChanges();
    expect(root.querySelector('nav')).toBeNull();
    expect(root.querySelector('.left .icon-button')).toBeTruthy();
    expect(root.querySelector('.right .admin-button')).toBeTruthy();
  });

  it('moves all header bounds inward, centers navigation, and keeps mobile links accessible', () => {
    fixture.nativeElement.style.width = '1440px';
    fixture.componentRef.setInput('preview', true);
    const settings = { ...structuredClone(DEFAULT_HEADER_SETTINGS), alignment: 'center', insetEnabled: true, insetPercent: 0,
      buttons: [{ label: 'Our story', destination: '#story', enabled: true }] } as const;
    fixture.componentRef.setInput('previewSettings', settings);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const header = root.querySelector<HTMLElement>('.app-header')!;
    const initialPadding = parseFloat(getComputedStyle(header).paddingLeft);
    fixture.componentRef.setInput('previewSettings', { ...settings, insetPercent: 100 });
    fixture.detectChanges();
    expect(parseFloat(getComputedStyle(header).paddingLeft)).toBeGreaterThan(initialPadding);
    const navBounds = root.querySelector('nav')!.getBoundingClientRect();
    const headerBounds = header.getBoundingClientRect();
    expect(navBounds.left + navBounds.width / 2).toBeCloseTo(headerBounds.left + headerBounds.width / 2, 0);
    const homeBounds = root.querySelector('.left .icon-button')!.getBoundingClientRect();
    const loginBounds = root.querySelector('.right .admin-button')!.getBoundingClientRect();
    const midpoint = headerBounds.left + headerBounds.width / 2;
    expect((homeBounds.left + loginBounds.right) / 2).toBeCloseTo(midpoint, 0);
    expect(midpoint - homeBounds.right).toBeLessThanOrEqual(7);
    expect(loginBounds.left - midpoint).toBeLessThanOrEqual(7);
    expect(homeBounds.right).toBeLessThanOrEqual(loginBounds.left);
    expect(navBounds.top).toBeGreaterThanOrEqual(homeBounds.bottom);
    fixture.nativeElement.style.width = '390px';
    fixture.detectChanges();
    expect(getComputedStyle(root.querySelector('nav')!).gridRowStart).toBe('2');
    expect(root.querySelector('nav')!.getBoundingClientRect().width).toBeLessThanOrEqual(390);
    const mobileHome = root.querySelector('.left .icon-button')!.getBoundingClientRect();
    const mobileLogin = root.querySelector('.right .admin-button')!.getBoundingClientRect();
    const mobileHeader = header.getBoundingClientRect();
    expect((mobileHome.left + mobileLogin.right) / 2).toBeCloseTo(mobileHeader.left + mobileHeader.width / 2, 0);
    expect(mobileHome.left - mobileHeader.left).toBeCloseTo(12, 0);
    expect(mobileHeader.right - mobileLogin.right).toBeCloseTo(12, 0);
    for (const width of [768, 1024]) {
      root.style.width = width + 'px';
      fixture.detectChanges();
      const bounds = header.getBoundingClientRect();
      expect(root.querySelector('.left .icon-button')!.getBoundingClientRect().left - bounds.left).toBeCloseTo(22, 0);
      expect(bounds.right - root.querySelector('.right .admin-button')!.getBoundingClientRect().right).toBeCloseTo(22, 0);
      expect(getComputedStyle(root.querySelector('nav')!).gridRowStart).toBe('1');
    }
  });

  it('scrolls same-page section links and leaves modified clicks alone', () => {
    const section = document.createElement('section'); section.id = 'header-story'; document.body.append(section);
    try {
      const scroll = spyOn(section, 'scrollIntoView');
      const event = new MouseEvent('click', { cancelable: true });
      component.navigateToSection(event, '#header-story');
      expect(scroll).toHaveBeenCalledTimes(1);
      expect(event.defaultPrevented).toBeTrue();
      component.navigateToSection(new MouseEvent('click', { ctrlKey: true }), '#header-story');
      expect(scroll).toHaveBeenCalledTimes(1);
    } finally { section.remove(); }
  });
});
