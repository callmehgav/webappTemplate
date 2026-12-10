import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AdminAuthService } from '../../../../services/admin-auth.service';
import { AdminApiService } from '../../../../services/admin-api.service';

@Component({
  selector: 'app-account-settings',
  imports: [FormsModule],
  templateUrl: './account-settings.component.html',
  styleUrls: ['./account-settings.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccountSettingsComponent {
  private readonly api = inject(AdminApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AdminAuthService);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);
  readonly showCurrentPassword = signal(false);
  readonly showNewPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';

  changePassword(): void {
    if (this.saving() || this.auth.isReadOnly()) return;
    this.error.set(null);
    this.success.set(null);
    if (!this.currentPassword) {
      this.error.set('Enter your current password.');
      return;
    }
    if (!this.newPassword.trim() || this.newPassword.length < 8 || this.newPassword.length > 128) {
      this.error.set('Use a new password between 8 and 128 characters.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.error.set('The new passwords do not match.');
      return;
    }
    if (this.currentPassword === this.newPassword) {
      this.error.set('Choose a different password from your current one.');
      return;
    }

    this.saving.set(true);
    this.api.post<{ success: boolean }>('/admin/password', {
      currentPassword: this.currentPassword,
      newPassword: this.newPassword,
      confirmPassword: this.confirmPassword
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.currentPassword = this.newPassword = this.confirmPassword = '';
        this.showCurrentPassword.set(false);
        this.showNewPassword.set(false);
        this.showConfirmPassword.set(false);
        this.saving.set(false);
        this.success.set('Password updated. You’re still signed in; other sessions must sign in again.');
      },
      error: response => {
        this.saving.set(false);
        this.currentPassword = '';
        this.error.set(response.status === 429
          ? 'Too many attempts. Wait a minute before trying again.'
          : response.status === 401
            ? 'Your session has expired. Sign in again before changing your password.'
            : response.error?.message || 'Your password could not be updated. Please try again.');
      }
    });
  }
}
