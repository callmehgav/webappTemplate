import { Directive, ElementRef, afterEveryRender, inject } from '@angular/core';
import { AdminAuthService } from '../../services/admin-auth.service';

/** Disable editing in dynamically loaded admin sections, preserving explicit browse actions. */
@Directive({ selector: '[appViewOnlyAdmin]' })
export class ViewOnlyAdminDirective {
  private readonly auth = inject(AdminAuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterEveryRender(() => {
      if (!this.auth.isReadOnly()) return;
      this.host.nativeElement.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLButtonElement>(
        'input:not([data-view-only-allowed]), select:not([data-view-only-allowed]), textarea:not([data-view-only-allowed]), button:not([data-view-only-allowed])'
      ).forEach(control => control.disabled = true);
      this.host.nativeElement.querySelectorAll<HTMLElement>('[contenteditable="true"]').forEach(control => control.contentEditable = 'false');
      this.host.nativeElement.querySelectorAll<HTMLElement>('[draggable="true"]').forEach(control => control.draggable = false);
    });

    // Capture before component handlers, including between a render and disabled-state updates.
    const guard = (event: Event) => {
      if (!this.auth.isReadOnly()) return;
      const target = event.target instanceof Element ? event.target : null;
      if (event.type === 'submit' || event.type === 'drop' || event.type === 'dragstart' ||
          (target?.closest('button, input, select, textarea, [contenteditable]') &&
           !target.closest('[data-view-only-allowed]'))) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    for (const name of ['click', 'beforeinput', 'input', 'change', 'submit', 'drop', 'dragstart']) {
      this.host.nativeElement.addEventListener(name, guard, { capture: true });
    }
  }
}
