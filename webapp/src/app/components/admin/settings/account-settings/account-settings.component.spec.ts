import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import { AccountSettingsComponent } from './account-settings.component';
import { AdminApiService } from '../../../../services/admin-api.service';
import { AdminAuthService } from '../../../../services/admin-auth.service';

describe('AccountSettingsComponent', () => {
  let component: AccountSettingsComponent;
  let api: jasmine.SpyObj<AdminApiService>;
  const readOnly = signal(false);

  beforeEach(() => {
    readOnly.set(false);
    api = jasmine.createSpyObj('AdminApiService', ['post']);
    TestBed.configureTestingModule({
      imports: [AccountSettingsComponent],
      providers: [
        { provide: AdminApiService, useValue: api },
        { provide: AdminAuthService, useValue: { username: signal('owner'), isReadOnly: readOnly } }
      ]
    });
    component = TestBed.createComponent(AccountSettingsComponent).componentInstance;
    component.currentPassword = 'original test password';
    component.newPassword = component.confirmPassword = 'NewPass8';
  });

  it('does not send mismatched passwords', () => {
    component.confirmPassword = 'different';
    component.changePassword();
    expect(api.post).not.toHaveBeenCalled();
    expect(component.error()).toContain('do not match');
  });

  it('clears password fields after a successful update', () => {
    api.post.and.returnValue(of({ success: true }));
    component.changePassword();
    expect(api.post).toHaveBeenCalledWith('/admin/password', {
      currentPassword: 'original test password', newPassword: 'NewPass8', confirmPassword: 'NewPass8'
    });
    expect([component.currentPassword, component.newPassword, component.confirmPassword]).toEqual(['', '', '']);
    expect(component.success()).toContain('Password updated');
    expect(component.saving()).toBeFalse();
  });

  it('prevents duplicate requests while saving', () => {
    api.post.and.returnValue(new Subject());
    component.changePassword();
    component.changePassword();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('explains rate limiting and allows retrying', () => {
    api.post.and.returnValue(throwError(() => ({ status: 429 })));
    component.changePassword();
    expect(component.error()).toContain('Wait a minute');
    expect(component.saving()).toBeFalse();
    expect(component.currentPassword).toBe('');
  });

  it('blocks view-only guest submissions', () => {
    readOnly.set(true);
    component.changePassword();
    expect(api.post).not.toHaveBeenCalled();
  });
});
