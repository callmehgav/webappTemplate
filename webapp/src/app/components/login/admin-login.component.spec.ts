import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdminLoginComponent } from './admin-login.component';
import { AdminAuthService } from '../../services/admin-auth.service';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';

describe('AdminLoginComponent', () => {
  let component: AdminLoginComponent;
  let fixture: ComponentFixture<AdminLoginComponent>;
  let auth: jasmine.SpyObj<AdminAuthService>;

  beforeEach(async () => {
    auth = jasmine.createSpyObj('AdminAuthService', ['login']);
    auth.login.and.returnValue(of(undefined));
    await TestBed.configureTestingModule({
      imports: [AdminLoginComponent],
      providers: [{ provide: AdminAuthService, useValue: auth }]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(AdminLoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('keeps the login panel open and displays a rejected-credentials response', () => {
    auth.login.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    const success = spyOn(component.loginSuccess, 'emit');
    const closed = spyOn(component.closed, 'emit');
    component.username = 'admin'; component.password = 'test-only';
    component.login(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('server did not accept');
    expect(component.isSubmitting()).toBeFalse();
    expect(success).not.toHaveBeenCalled();
    expect(closed).not.toHaveBeenCalled();
  });

  it('shows a pending request and restores the button after a server failure', () => {
    const response = new Subject<void>();
    auth.login.and.returnValue(response);
    component.username = 'admin'; component.password = 'test-only';
    component.login(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button').textContent).toContain('Signing in');
    expect(fixture.nativeElement.querySelector('button').disabled).toBeTrue();
    response.error(new HttpErrorResponse({ status: 500 })); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('server error');
    expect(fixture.nativeElement.querySelector('button').disabled).toBeFalse();
  });

  it('clears the password and opens the admin flow after a successful response', () => {
    const success = spyOn(component.loginSuccess, 'emit');
    const closed = spyOn(component.closed, 'emit');
    component.username = 'admin'; component.password = 'test-only';
    component.login();
    expect(component.password).toBe('');
    expect(success).toHaveBeenCalled();
    expect(closed).toHaveBeenCalled();
  });
});
