import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Output,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminAuthService } from '../../services/admin-auth.service';

@Component({
  selector: 'app-admin-login',
  imports: [FormsModule],
  templateUrl: './admin-login.component.html',
  styleUrls: ['./admin-login.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminLoginComponent {
  @Output() closed = new EventEmitter<void>();
  @Output() loginSuccess = new EventEmitter<void>();

  username = '';
  password = '';
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');

  constructor(
    private readonly adminAuth: AdminAuthService
  ) {}

  login(): void {
    if (this.isSubmitting()) return;
    if (
      !this.username.trim() ||
      !this.password
    ) {
      this.errorMessage.set('Enter your username and password.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');

    this.adminAuth
      .login(
        this.username.trim(),
        this.password
      )
      .pipe(
        finalize(() => {
          this.isSubmitting.set(false);
        })
      )
      .subscribe({
        next: () => {
          this.password = '';
          this.loginSuccess.emit();
          this.closed.emit();
        },
        error: error => {
          if (error?.error?.name === 'TimeoutError') {
            this.errorMessage.set('The login request timed out. Please try again.');
          } else if (error?.status === 401) {
            this.errorMessage.set('The server did not accept this username and password.');
          } else if (error?.status === 0) {
            this.errorMessage.set('Could not reach the login service. Check your connection and try again.');
          } else if (error?.status >= 500) {
            this.errorMessage.set('The login service encountered a server error. Please try again.');
          } else {
            this.errorMessage.set('Login could not be completed. Please try again.');
          }
        }
      });
  }

  close(): void {
    this.closed.emit();
  }

}
