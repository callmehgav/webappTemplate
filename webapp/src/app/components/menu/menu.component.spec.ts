import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { MenuComponent } from './menu.component';
import { MenuApiService, MenuData, MenuItem } from '../../services/menu-api.service';

describe('Reusable public menu', () => {
  const item = (id: string, isFeatured: boolean, category = 'Drinks', isVisible = true): MenuItem => ({
    id, title: `Item ${id}`, summary: 'Description', category, price: 4.5, displayOrder: 0,
    isVisible, isFeatured, image: { contentUrl: '/assets/logos/logo.png', altText: null }
  });
  let source: BehaviorSubject<MenuData>;
  beforeEach(() => {
    source = new BehaviorSubject<MenuData>({ settings: {
      enabled: true, featuredEnabled: true, heading: 'Our menu', eyebrow: 'Explore', description: '',
      featuredHeading: 'Featured selections', featuredLimit: 2, currencyCode: 'USD'
    }, items: [item('1', true), item('2', false, 'Meals'), item('3', true), item('4', true, 'Drinks', false)] });
    TestBed.configureTestingModule({ imports: [MenuComponent], providers: [
      provideRouter([]), { provide: MenuApiService, useValue: { menu$: source } }
    ] });
  });
  it('shows all visible items, category headings, and formatted prices on the menu route', () => {
    const fixture = TestBed.createComponent(MenuComponent); fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.menu-item').length).toBe(3);
    expect(fixture.nativeElement.textContent).toContain('Meals');
    expect(fixture.nativeElement.textContent).toContain('$4.50');
    expect(fixture.nativeElement.textContent).not.toContain('Item 4');
  });
  it('limits the home preview to featured visible items and links to the full menu', () => {
    const fixture = TestBed.createComponent(MenuComponent); fixture.componentRef.setInput('featured', true); fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.menu-item').length).toBe(2);
    expect(fixture.nativeElement.textContent).not.toContain('Item 2');
    expect(fixture.nativeElement.querySelector('.menu-link').getAttribute('href')).toBe('/menu');
    source.next({ ...source.value, settings: { ...source.value.settings, featuredLimit: 1 } }); fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.menu-item').length).toBe(1);
  });
  it('hides the featured section when disabled without hiding the full menu', () => {
    const fixture = TestBed.createComponent(MenuComponent); fixture.componentRef.setInput('featured', true);
    source.next({ ...source.value, settings: { ...source.value.settings, featuredEnabled: false } }); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.menu-section')).toBeNull();
    fixture.componentRef.setInput('featured', false); fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.menu-item').length).toBe(3);
  });
  it('shows no items when the menu is disabled, including a direct route visit', () => {
    const fixture = TestBed.createComponent(MenuComponent);
    source.next({ ...source.value, settings: { ...source.value.settings, enabled: false } }); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.menu-item')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('currently unavailable');
  });
});
