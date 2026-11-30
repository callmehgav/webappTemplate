import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  EventEmitter,
  HostListener,
  input,
  OnInit,
  Output,
  signal
} from '@angular/core';
import {
  Router,
  RouterModule,
  UrlTree
} from '@angular/router';

import { AdminAuthService } from '../../services/admin-auth.service';
import { PublicApiService } from '../../services/public-api.service';
import { AdminLoginComponent } from '../login/admin-login.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DEFAULT_HEADER_SETTINGS, HeaderApiService, HeaderSettings } from '../../services/header-api.service';

@Component({
  selector: 'app-header',
  imports: [
    RouterModule,
    AdminLoginComponent
  ],
  templateUrl: './header.component.html',
  styleUrls: ['../hero/hero-layout.css', './header.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HeaderComponent implements OnInit {
  readonly preview = input(false);
  readonly previewSettings = input<HeaderSettings>(structuredClone(DEFAULT_HEADER_SETTINGS));
  readonly previewLogo = input<string | null>(null);
  readonly settings = signal<HeaderSettings>(structuredClone(DEFAULT_HEADER_SETTINGS));
  readonly displayedSettings = computed(() => this.preview() ? this.previewSettings() : this.settings());
  readonly displayedLogo = computed(() => this.preview() ? this.previewLogo() || this.logoUrl() : this.logoUrl());
  readonly navigationButtons = computed(() => this.displayedSettings().buttons.filter(button => button.enabled));
  @Output() adminRequested = new EventEmitter<void>();

  readonly isLoggedIn = this.adminAuth.isLoggedIn;
  readonly logoUrl = signal('/assets/logos/logoNoWords.png');

  lastScrollTop = 0;
  isVisible = true;
  showLoginPanel = false;

  constructor(
    private readonly router: Router,
    private readonly adminAuth: AdminAuthService,
    private readonly publicApi: PublicApiService,
    private readonly destroyRef: DestroyRef,
    private readonly headerApi: HeaderApiService
  ) {}

  ngOnInit(): void {
    if (this.preview()) return;
    const { destroyRef } = this;
    this.headerApi.getSettings().pipe(takeUntilDestroyed(destroyRef)).subscribe(settings => this.settings.set(settings));
    this.publicApi.getSiteLogo().pipe(takeUntilDestroyed(destroyRef)).subscribe({
      next: logo => {
        if (logo) {
          this.logoUrl.set(logo.contentUrl);
        }
      },
      error: error =>
        console.error('Site logo fetch failed:', error)
    });
  }

  isExternalLink(destination: string): boolean { return /^https?:\/\//i.test(destination); }

  buttonLink(destination: string): UrlTree {
    return this.router.parseUrl(destination.startsWith('#') ? '/' + destination : destination);
  }

  navigateToSection(event: MouseEvent, destination: string): void {
    if (!destination.startsWith('#') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const target = document.getElementById(destination.slice(1));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (this.preview()) return;
    const scrollTop =
      window.scrollY ||
      document.documentElement.scrollTop;

    this.isVisible = scrollTop <= this.lastScrollTop;
    this.lastScrollTop = Math.max(scrollTop, 0);
  }

  toggleLoginPanel(): void {
    this.showLoginPanel = !this.showLoginPanel;
  }

  handleAdminLoginSuccess(): void {
    this.showLoginPanel = false;
    this.adminRequested.emit();
  }

  openAdminPanel(): void {
    this.adminRequested.emit();
  }
}
