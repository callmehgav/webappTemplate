import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, HostListener, input, OnInit, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterModule, UrlTree } from '@angular/router';
import { HomeFeatureSettings, MediaUsage, PublicApiService, PublicMediaItem } from '../../services/public-api.service';
import { ScheduleApiService } from '../../services/schedule-api.service';
import { ProductImageLayout, ProductImageLayoutService } from '../../services/product-image-layout.service';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { NgStyle, NgTemplateOutlet } from '@angular/common';
import { SiteBrandingService } from '../../services/site-branding.service';

@Component({
  selector: 'app-hero',
  imports: [RouterModule, NgStyle, NgTemplateOutlet],
  templateUrl: './hero.component.html',
  styleUrls: ['./hero-layout.css', './hero.component.css', './hero-editorial.css'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class HeroComponent implements OnInit {
  readonly preview = input(false);
  readonly previewSettings = input<HomeFeatureSettings | null>(null);
  readonly previewLogo = input<string | null>(null);
  readonly previewMedia = input<PublicMediaItem | null>(null);
  readonly previewProduct = input<PublicMediaItem | null>(null);
  readonly previewImageLayout = input<ProductImageLayout>('cutout');
  private readonly editorialCopy = viewChild<ElementRef<HTMLElement>>('editorialCopy');
  private readonly editorialCopyInner = viewChild<ElementRef<HTMLElement>>('editorialCopyInner');
  private readonly editorialVisual = viewChild<ElementRef<HTMLElement>>('editorialVisual');
  scrolled = false;
  readonly showCTAs = signal(false);
  readonly logoUrl = signal<string | null>(null);
  readonly heroMedia = signal<PublicMediaItem | null>(null);
  readonly productImage = signal<PublicMediaItem | null>(null);
  readonly productImageLayout = signal<ProductImageLayout>('cutout');
  readonly bookingLabel = signal('Request an appointment');
  readonly settings = signal<HomeFeatureSettings | null>(null);
  readonly displayedSettings = computed(() => this.preview() ? this.previewSettings() : this.settings());
  readonly headingStyles = computed(() => ({
    '--hero-top-font-family': this.branding.fontStack(this.displayedSettings()?.heroTopFontFamily ?? 'Georgia'),
    '--hero-bottom-font-family': this.branding.fontStack(this.displayedSettings()?.heroBottomFontFamily ?? 'Georgia'),
    '--hero-top-font-size': (this.displayedSettings()?.heroTopFontSize ?? 88) + 'px',
    '--hero-bottom-font-size': (this.displayedSettings()?.heroBottomFontSize ?? 88) + 'px',
    '--hero-product-background-color': this.displayedSettings()?.heroProductBackgroundColor || 'var(--site-background-color, #f6ead5)',
    '--hero-product-background-opacity': String((this.displayedSettings()?.heroProductBackgroundOpacity ?? 90) / 100)
  }));
  readonly displayedLogo = computed(() => this.preview() ? this.previewLogo() : this.logoUrl());
  readonly displayedProduct = computed(() => this.preview() ? this.previewProduct() : this.productImage());
  readonly displayedImageLayout = computed(() => this.preview() ? this.previewImageLayout() : this.productImageLayout());
  readonly activeHeroMedia = computed(() =>
    !this.displayedSettings() || this.displayedSettings()?.heroStyle === 'product' ? null
      : this.preview() ? this.previewMedia() : this.heroMedia());

  constructor(
    private readonly publicApi: PublicApiService,
    private readonly scheduleApi: ScheduleApiService,
    private readonly destroyRef: DestroyRef,
    private readonly router: Router,
    private readonly imageLayout: ProductImageLayoutService,
    private readonly host: ElementRef<HTMLElement>,
    private readonly branding: SiteBrandingService
  ) {
    afterRenderEffect(cleanup => {
      this.displayedSettings();
      const copy = this.editorialCopy()?.nativeElement;
      const inner = this.editorialCopyInner()?.nativeElement;
      const visual = this.editorialVisual()?.nativeElement;
      if (!copy || !inner || !visual) return;
      const fit = () => {
        const available = copy.clientHeight;
        const natural = inner.offsetHeight;
        if (!available || !natural) return;
        const scale = this.host.nativeElement.clientWidth <= 900 ? 1 : Math.min(1, available / natural);
        inner.style.setProperty('--hero-copy-scale', String(scale));
      };
      fit();
      let frame: number | undefined;
      const observer = new ResizeObserver(() => {
        if (frame !== undefined) return;
        frame = requestAnimationFrame(() => { frame = undefined; fit(); });
      });
      observer.observe(copy); observer.observe(inner); observer.observe(visual);
      cleanup(() => { observer.disconnect(); if (frame !== undefined) cancelAnimationFrame(frame); });
    });
  }

  topText(config: HomeFeatureSettings): string { return config.heroTopText ?? config.heroTitle; }
  headingLabel(config: HomeFeatureSettings): string {
    return [this.topText(config), config.heroBottomText].filter(Boolean).join(' ');
  }

  ngOnInit(): void {
    if (this.preview()) return;
    const { destroyRef, scheduleApi, imageLayout } = this;
    this.publicApi.getHomeFeatureSettings().pipe(
      tap(settings => this.settings.set(settings)),
      switchMap(settings => settings.heroStyle === 'product'
        ? this.publicApi.getMedia(MediaUsage.HeroProduct).pipe(
            switchMap(images => {
              const image = images[0];
              return image ? imageLayout.inspect(image).pipe(map(layout => ({ image, layout }))) : of(null);
            }),
            catchError(() => of(null))
          )
        : of(null)),
      takeUntilDestroyed(destroyRef)
    ).subscribe({
      next: product => {
        this.productImageLayout.set(product?.layout ?? 'cutout');
        this.productImage.set(product?.image ?? null);
      },
      error: error => console.error('Hero settings fetch failed:', error)
    });
    this.publicApi.getSiteLogo().pipe(takeUntilDestroyed(destroyRef)).subscribe({
      next: logo => this.logoUrl.set(logo?.contentUrl ?? null),
      error: error =>
        console.error('Site logo fetch failed:', error)
    });

    this.publicApi.getHeroMedia().subscribe({
      next: media => {
        this.heroMedia.set(media);
        this.showCTAs.set(true);
      },
      error: error =>
      {
        this.showCTAs.set(true);
        console.error('Hero media fetch failed:', error);
      }
    });

    scheduleApi.getSettings().subscribe({
      next: settings => this.bookingLabel.set(settings.bookingButtonLabel)
    });
  }

  isVideo(media: PublicMediaItem): boolean {
    return media.contentType.startsWith('video/');
  }

  isExternalLink(destination: string): boolean { return /^https?:\/\//i.test(destination); }

  buttonLink(destination: string): UrlTree {
    return this.router.parseUrl(destination.startsWith('#') ? '/' + destination : destination);
  }

  navigateToSection(event: MouseEvent, destination: string): void {
    if (!destination.startsWith('#') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const element = document.getElementById(destination.slice(1));
    if (!element) return;
    event.preventDefault();
    element.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (!this.preview()) this.scrolled = window.scrollY > 50;
  }

  scrollToAbout(): void {
    const element =
      document.getElementById('app-about-section');

    element?.scrollIntoView({
      behavior: 'smooth'
    });
  }
}
