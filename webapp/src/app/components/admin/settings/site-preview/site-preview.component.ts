import { AfterViewInit, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, HostListener, input, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgStyle } from '@angular/common';
import { HeroComponent } from '../../../hero/hero.component';
import { HomeFeatureSettings, PublicMediaItem, SiteContent } from '../../../../services/public-api.service';
import { AboutSectionComponent } from '../../../about/about-section.component';
import { MediaUsage, PublicApiService } from '../../../../services/public-api.service';
import { ProductImageLayout, ProductImageLayoutService } from '../../../../services/product-image-layout.service';
import { HeaderComponent } from '../../../header/header.component';
import { DEFAULT_HEADER_SETTINGS, HeaderApiService, HeaderSettings } from '../../../../services/header-api.service';
import { catchError, map, of, switchMap, tap } from 'rxjs';

@Component({
  selector: 'app-site-preview',
  imports: [HeroComponent, HeaderComponent, AboutSectionComponent, NgStyle],
  template: `
    <section class="preview-panel" [attr.aria-label]="section() === 'about' ? 'Live About section preview' : 'Live header and hero preview'">
      <div class="preview-heading"><div><h3>Live page preview</h3><p>{{ section() === 'about' ? 'About section at the selected screen size. Changes appear here before you save.' : 'Header and hero together. Changes appear here before you save.' }}</p></div></div>
      <div class="preview-devices" role="group" aria-label="Preview screen size">
        <button data-view-only-allowed type="button" [class.selected]="selected().label === 'Current screen'" [attr.aria-pressed]="selected().label === 'Current screen'" (click)="selectCurrentScreen()">Current screen</button>
        @for (device of devices; track device.label) {
          <button data-view-only-allowed type="button" [class.selected]="device === selected()" [attr.aria-pressed]="device === selected()" (click)="selected.set(device)">{{ device.label }}</button>
        }
        <span>{{ selected().width }} × {{ selected().height }} px</span>
      </div>
      <div #viewport class="preview-viewport" tabindex="0" [attr.aria-label]="section() === 'about' ? 'Scrollable About section preview' : 'Scrollable header and hero preview'">
        <div class="preview-space" [style.height.px]="contentHeight() * scale()">
          <div #canvas class="preview-canvas" [class.public-page]="section() === 'about'" [ngStyle]="theme()" [style.width.px]="selected().width"
            [style.--page-preview-width]="selected().width + 'px'"
            [style.--hero-viewport-height]="selected().height + 'px'" [style.transform]="'scale(' + scale() + ')'"
            [style.left.px]="Math.max(0, (availableWidth() - selected().width * scale()) / 2)" inert>
            @if (section() === 'about') {
              <app-about-section [preview]="true" [previewContent]="aboutContent()" [previewImage]="aboutImage()"></app-about-section>
            } @else {
            <app-header class="preview-header" [preview]="true" [previewSettings]="displayedHeader()" [previewLogo]="displayedLogo()"></app-header>
            @if (displayedHero(); as hero) {
              <app-hero [preview]="true" [previewSettings]="hero" [previewLogo]="displayedLogo()"
                [previewMedia]="displayedMedia()" [previewProduct]="displayedProduct()" [previewImageLayout]="displayedImageLayout()"></app-hero>
            } @else {
              <div class="preview-loading" [style.min-height.px]="selected().height">{{ previewError() || 'Loading saved hero…' }}</div>
            }
            }
          </div>
        </div>
      </div>
      <p class="preview-note">Preview links and buttons are inactive.</p>
    </section>
  `,
  styleUrls: ['./site-preview.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SitePreviewComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly section = input<'hero' | 'about'>('hero');
  readonly aboutContent = input<SiteContent | null>(null);
  readonly aboutImage = input<string | null>(null);
  readonly settings = input<HomeFeatureSettings | null>(null);
  readonly headerSettings = input<HeaderSettings | null>(null);
  readonly logo = input<string | null | undefined>(undefined);
  readonly media = input<PublicMediaItem | null | undefined>(undefined);
  readonly product = input<PublicMediaItem | null | undefined>(undefined);
  readonly imageLayout = input<ProductImageLayout | undefined>(undefined);
  readonly theme = input<Record<string, string>>({});
  private readonly savedHero = signal<HomeFeatureSettings | null>(null);
  private readonly savedHeader = signal<HeaderSettings>(structuredClone(DEFAULT_HEADER_SETTINGS));
  private readonly savedLogo = signal<string | null>(null);
  private readonly savedMedia = signal<PublicMediaItem | null>(null);
  private readonly savedProduct = signal<PublicMediaItem | null>(null);
  private readonly savedImageLayout = signal<ProductImageLayout>('cutout');
  readonly previewError = signal('');
  readonly displayedHero = computed(() => this.settings() ?? this.savedHero());
  readonly displayedHeader = computed(() => this.headerSettings() ?? this.savedHeader());
  readonly displayedLogo = computed(() => this.logo() === undefined ? this.savedLogo() : this.logo()!);
  readonly displayedMedia = computed(() => this.media() === undefined ? this.savedMedia() : this.media()!);
  readonly displayedProduct = computed(() => this.product() === undefined ? this.savedProduct() : this.product()!);
  readonly displayedImageLayout = computed(() => this.imageLayout() ?? this.savedImageLayout());
  readonly devices = [{ label: 'Desktop', width: 1440, height: 900 }, { label: 'Tablet', width: 768, height: 1024 }, { label: 'Phone', width: 390, height: 844 }];
  readonly currentScreen = signal(this.readCurrentScreen());
  readonly selected = signal(this.currentScreen());
  readonly availableWidth = signal(600);
  readonly contentHeight = signal(900);
  readonly scale = computed(() => Math.min(1, this.availableWidth() / this.selected().width));
  readonly Math = Math;
  @ViewChild('viewport') private viewport!: ElementRef<HTMLElement>;
  @ViewChild('canvas') private canvas!: ElementRef<HTMLElement>;
  private observer?: ResizeObserver;
  constructor(private readonly publicApi: PublicApiService, private readonly headerApi: HeaderApiService,
    private readonly imageInspector: ProductImageLayoutService, private readonly destroyRef: DestroyRef) {}

  private readCurrentScreen() {
    return { label: 'Current screen', width: document.documentElement.clientWidth || window.innerWidth, height: window.innerHeight };
  }
  selectCurrentScreen(): void {
    const current = this.readCurrentScreen();
    this.currentScreen.set(current);
    this.selected.set(current);
  }
  @HostListener('window:resize')
  onViewportResize(): void {
    const current = this.readCurrentScreen();
    this.currentScreen.set(current);
    if (this.selected().label === 'Current screen') this.selected.set(current);
  }

  ngOnInit(): void {
    if (this.section() === 'about') return;
    if (!this.headerSettings()) {
      this.headerApi.getSettings().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(settings => this.savedHeader.set(settings));
    }
    if (this.logo() === undefined) {
      this.publicApi.getSiteLogo().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: logo => this.savedLogo.set(logo?.contentUrl ?? null), error: () => this.savedLogo.set(null) });
    }
    if (this.media() === undefined) {
      this.publicApi.getHeroMedia().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: media => this.savedMedia.set(media), error: () => this.savedMedia.set(null) });
    }
    if (!this.settings()) {
      this.publicApi.getHomeFeatureSettings().pipe(
        tap(settings => this.savedHero.set(settings)),
        switchMap(settings => this.product() === undefined && settings.heroStyle === 'product' ? this.loadProduct() : of(null)),
        takeUntilDestroyed(this.destroyRef)
      ).subscribe({ next: product => this.setSavedProduct(product), error: () => this.previewError.set('The saved hero could not be loaded.') });
    } else if (this.product() === undefined && this.settings()?.heroStyle === 'product') {
      this.loadProduct().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(product => this.setSavedProduct(product));
    }
  }
  private loadProduct() {
    return this.publicApi.getMedia(MediaUsage.HeroProduct).pipe(
      switchMap(images => images[0] ? this.imageInspector.inspect(images[0]).pipe(map(layout => ({ image: images[0], layout }))) : of(null)),
      catchError(() => of(null)));
  }
  private setSavedProduct(product: { image: PublicMediaItem; layout: ProductImageLayout } | null): void {
    this.savedProduct.set(product?.image ?? null);
    this.savedImageLayout.set(product?.layout ?? 'cutout');
  }
  ngAfterViewInit(): void {
    this.observer = new ResizeObserver(() => {
      this.availableWidth.set(this.viewport.nativeElement.clientWidth);
      this.contentHeight.set(this.canvas.nativeElement.offsetHeight);
    });
    this.observer.observe(this.viewport.nativeElement);
    this.observer.observe(this.canvas.nativeElement);
  }
  ngOnDestroy(): void { this.observer?.disconnect(); }
}
