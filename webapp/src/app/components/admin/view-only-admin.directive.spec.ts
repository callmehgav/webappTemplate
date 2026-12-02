import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AdminAuthService } from '../../services/admin-auth.service';
import { ViewOnlyAdminDirective } from './view-only-admin.directive';

@Component({
  imports: [ViewOnlyAdminDirective],
  template: `<section appViewOnlyAdmin>
    <input aria-label="Name" /><select><option>One</option></select><textarea></textarea>
    <button class="save" (click)="saves = saves + 1">Save</button>
    <button data-view-only-allowed class="browse" (click)="browses = browses + 1">Browse</button>
    @if (loaded()) { <input class="async-field" /><button class="async-save">Upload</button> }
  </section>`
})
class TestPanel {
  saves = 0;
  browses = 0;
  loaded = signal(false);
}

describe('ViewOnlyAdminDirective', () => {
  const isReadOnly = signal(true);
  beforeEach(() => {
    isReadOnly.set(true);
    TestBed.configureTestingModule({ imports: [TestPanel], providers: [
      { provide: AdminAuthService, useValue: { isReadOnly } }
    ] });
  });

  it('disables editing and dynamically loaded controls while keeping browsing available', async () => {
    const fixture = TestBed.createComponent(TestPanel);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector<HTMLInputElement>('input')!.disabled).toBeTrue();
    expect(host.querySelector<HTMLSelectElement>('select')!.disabled).toBeTrue();
    expect(host.querySelector<HTMLTextAreaElement>('textarea')!.disabled).toBeTrue();
    // Even if someone removes disabled in the browser, capture guards stop the action.
    const save = host.querySelector<HTMLButtonElement>('.save')!;
    save.disabled = false;
    save.click();
    host.querySelector<HTMLButtonElement>('.browse')!.click();
    expect(fixture.componentInstance.saves).toBe(0);
    expect(fixture.componentInstance.browses).toBe(1);
    fixture.componentInstance.loaded.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host.querySelector<HTMLInputElement>('.async-field')!.disabled).toBeTrue();
    expect(host.querySelector<HTMLButtonElement>('.async-save')!.disabled).toBeTrue();
  });

  it('leaves administrator controls enabled', async () => {
    isReadOnly.set(false);
    const fixture = TestBed.createComponent(TestPanel);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.nativeElement.querySelector('.save').click();
    expect(fixture.componentInstance.saves).toBe(1);
    expect(fixture.nativeElement.querySelector('input').disabled).toBeFalse();
  });
});
