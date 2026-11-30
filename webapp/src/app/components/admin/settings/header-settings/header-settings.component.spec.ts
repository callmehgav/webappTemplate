import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { HeaderSettingsComponent } from './header-settings.component';
import { AdminApiService } from '../../../../services/admin-api.service';
import { DEFAULT_HEADER_SETTINGS, HeaderApiService } from '../../../../services/header-api.service';
import { PublicApiService } from '../../../../services/public-api.service';
import { MenuApiService } from '../../../../services/menu-api.service';

describe('Header settings editor', () => {
  it('preserves disabled buttons and ordering, saves bounds, and updates the public header immediately', () => {
    const update = jasmine.createSpy();
    const put = jasmine.createSpy().and.callFake((_path: string, settings: unknown) => of(settings));
    TestBed.configureTestingModule({ providers: [HeaderSettingsComponent,
      { provide: AdminApiService, useValue: { put } },
      { provide: HeaderApiService, useValue: { update } },
      { provide: PublicApiService, useValue: {} }, { provide: MenuApiService, useValue: {} }
    ] });
    const component = TestBed.inject(HeaderSettingsComponent);
    const destinationButton = { label: '', destination: '', enabled: true };
    component.selectDestination(destinationButton, '/menu');
    expect(destinationButton.label).toBe('Menu');
    expect(component.destinationChoice(destinationButton)).toBe('/menu');
    component.selectDestination(destinationButton, '#app-about-section');
    expect(destinationButton.label).toBe('Menu');
    expect(destinationButton.destination).toBe('#app-about-section');
    component.selectDestination(destinationButton, '__custom__');
    destinationButton.destination = '/menu?category=coffee';
    expect(component.destinationChoice(destinationButton)).toBe('__custom__');
    expect(component.destinationChoice({ label: 'Existing', destination: '#my-existing-section', enabled: true })).toBe('__custom__');
    expect(component.destinationGroups.flatMap(group => group.options).some(option => option.destination === '**')).toBeFalse();
    component.settings.set({ ...structuredClone(DEFAULT_HEADER_SETTINGS), alignment: 'center', insetEnabled: true, insetPercent: 75,
      buttons: [{ label: 'Story', destination: '#story', enabled: true }, { label: 'Menu', destination: '/menu', enabled: false }] });
    component.moveButton(1, -1);
    component.save();
    expect(put).toHaveBeenCalledWith('/header/admin/settings', jasmine.objectContaining({ alignment: 'center', insetPercent: 75,
      buttons: [{ label: 'Menu', destination: '/menu', enabled: false }, { label: 'Story', destination: '#story', enabled: true }] }));
    expect(update).toHaveBeenCalledWith(component.settings());
    expect(component.success()).toBe('Header saved.');
  });
});
