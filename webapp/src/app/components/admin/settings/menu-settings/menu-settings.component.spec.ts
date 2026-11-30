import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MenuSettingsComponent } from './menu-settings.component';
import { AdminApiService } from '../../../../services/admin-api.service';
import { MenuApiService, MenuItem } from '../../../../services/menu-api.service';
import { ConfirmationService } from '../../../../services/confirmation.service';
import { ToastService } from '../../../../services/toast.service';

describe('Menu item saves', () => {
  let component: MenuSettingsComponent;
  let api: jasmine.SpyObj<AdminApiService>;
  const saved = { id: 'saved-id', title: 'Drink', summary: '', category: 'Drinks', price: 4.5,
    isFeatured: true, isVisible: true, displayOrder: 10, image: null } as MenuItem;
  beforeEach(() => {
    api = jasmine.createSpyObj('AdminApiService', ['post', 'put', 'delete']);
    api.post.and.returnValue(of(saved)); api.put.and.returnValue(of(saved));
    TestBed.configureTestingModule({ providers: [MenuSettingsComponent,
      { provide: AdminApiService, useValue: api },
      { provide: MenuApiService, useValue: { resolve: (value: MenuItem) => value, refresh: jasmine.createSpy() } },
      { provide: ConfirmationService, useValue: { confirm: () => Promise.resolve(true) } },
      { provide: ToastService, useValue: { show: jasmine.createSpy() } }
    ] });
    component = TestBed.inject(MenuSettingsComponent);
  });
  it('retains a created item when its image upload fails so retry does not duplicate the item', async () => {
    component.editing.set({ ...saved, id: '' });
    component.file.set(new File(['image'], 'drink.png', { type: 'image/png' }));
    api.put.and.returnValue(throwError(() => new Error('Upload failed')));
    await component.saveItem();
    expect(component.items().length).toBe(1);
    expect(component.editing()?.id).toBe('saved-id');
    expect(component.file()).toBeTruthy();
    api.put.and.returnValue(of(saved));
    await component.saveItem();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(component.items().length).toBe(1);
    expect(component.editing()).toBeNull();
  });
  it('rejects invalid prices before saving', async () => {
    component.editing.set({ ...saved, price: -1 });
    await component.saveItem();
    expect(api.put).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
