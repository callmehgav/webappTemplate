import { ChangeDetectionStrategy, Component, computed, DestroyRef, EventEmitter, input, OnDestroy, OnInit, Output, signal, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ColorPickerComponent } from '../../../ui/color-picker/color-picker.component';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { HttpParams } from '@angular/common/http';
import { firstValueFrom, of, switchMap, take } from 'rxjs';
import { AdminApiService } from '../../../../services/admin-api.service';
import { CustomFont, HomeFeatureSettings, MediaUsage, PublicApiService, PublicMediaItem } from '../../../../services/public-api.service';
import { BUILT_IN_FONTS } from '../../../../services/font-options';
import { ProductImageLayout, ProductImageLayoutService } from '../../../../services/product-image-layout.service';
import { SitePreviewComponent } from '../site-preview/site-preview.component';
import { ConfirmationService } from '../../../../services/confirmation.service';
import { ToastService } from '../../../../services/toast.service';

interface AdminMediaItem { contentUrl: string; contentType?: string; }

export const HERO_SETTING_KEYS = ['heroStyle', 'heroEyebrow', 'heroTitle', 'heroDescription',
  'heroButtons', 'heroProductAlt', 'heroProductBackgroundColor', 'heroProductBackgroundOpacity',
  'heroTopText', 'heroBottomText', 'heroTopFontFamily', 'heroBottomFontFamily', 'heroTopFontSize', 'heroBottomFontSize'] as const;

@Component({
  selector: 'app-hero-settings',
  imports: [FormsModule, SitePreviewComponent, NgTemplateOutlet, ColorPickerComponent],
  templateUrl: './hero-settings.component.html',
  styleUrls: ['./hero-settings.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HeroSettingsComponent implements OnInit, OnDestroy {
  readonly previewLogo = input<string | null>(null);
  readonly mediaEditor = input<TemplateRef<unknown> | null>(null);
  readonly previewMedia = input<PublicMediaItem | null>(null);
  readonly previewStyles = input<Record<string, string>>({});
  readonly importedFonts = input<CustomFont[] | null>(null);
  @Output() readonly heroStyleChange = new EventEmitter<HomeFeatureSettings['heroStyle']>();
  readonly settings = signal<HomeFeatureSettings | null>(null);
  readonly saving = signal(false);
  readonly imageSaving = signal(false);
  readonly productImage = signal<AdminMediaItem | null>(null);
  readonly productFile = signal<File | null>(null);
  readonly productPreview = signal<string | null>(null);
  readonly previewImageLayout = signal<ProductImageLayout>('cutout');
  readonly fontOptions = BUILT_IN_FONTS;
  private readonly loadedFonts = signal<CustomFont[]>([]);
  readonly customFonts = computed(() => this.importedFonts() ?? this.loadedFonts());
  readonly previewProduct = computed<PublicMediaItem | null>(() => {
    const url = this.productPreview() || this.imageUrl(this.productImage());
    return url ? { id: 'hero-product-preview', usage: MediaUsage.HeroProduct, contentUrl: url,
      contentType: this.productFile()?.type || this.productImage()?.contentType || 'image/png',
      displayOrder: 0, altText: null, focalPointX: 50, focalPointY: 50 } : null;
  });

  constructor(private readonly api: AdminApiService, private readonly publicApi: PublicApiService,
    private readonly confirmation: ConfirmationService, private readonly toast: ToastService,
    imageLayout: ProductImageLayoutService, destroyRef: DestroyRef) {
    toObservable(this.previewProduct).pipe(
      switchMap(image => image ? imageLayout.inspect(image) : of<ProductImageLayout>('cutout')),
      takeUntilDestroyed(destroyRef)
    ).subscribe(layout => this.previewImageLayout.set(layout));
  }

  previewConfiguration(): HomeFeatureSettings {
    const settings = this.settings()!;
    return { ...settings, heroButtons: settings.heroButtons.map(button => ({ ...button })) };
  }

  ngOnInit(): void {
    this.publicApi.getBrandingSettings().pipe(take(1)).subscribe({
      next: settings => this.loadedFonts.set(settings.customFonts ?? []),
      error: () => this.toast.show('Imported fonts could not be loaded.', 'error')
    });
    this.api.get<HomeFeatureSettings>('/home-features').subscribe({
      next: settings => {
        this.settings.set({ ...settings, heroStyle: settings.heroStyle ?? 'logo-only',
          heroTopText: settings.heroTopText ?? settings.heroTitle,
          heroProductBackgroundColor: settings.heroProductBackgroundColor ?? '',
          heroProductBackgroundOpacity: settings.heroProductBackgroundOpacity ?? 90,
          heroBottomText: settings.heroBottomText ?? '',
          heroTopFontFamily: settings.heroTopFontFamily ?? 'Georgia', heroBottomFontFamily: settings.heroBottomFontFamily ?? 'Georgia',
          heroTopFontSize: settings.heroTopFontSize ?? 88, heroBottomFontSize: settings.heroBottomFontSize ?? 88,
          heroButtons: settings.heroButtons ?? [] });
        this.heroStyleChange.emit(this.settings()!.heroStyle);
      },
      error: () => this.toast.show('Hero settings could not be loaded.', 'error')
    });
    this.api.get<AdminMediaItem[]>('/admin/media', new HttpParams().set('usage', '10')).subscribe({
      next: items => this.productImage.set(items[0] ?? null),
      error: () => this.toast.show('The product image could not be loaded.', 'error')
    });
  }

  ngOnDestroy(): void { this.clearPreview(); }
  private clearPreview(): void {
    const url = this.productPreview();
    if (url) URL.revokeObjectURL(url);
    this.productPreview.set(null);
  }
  imageUrl(item: AdminMediaItem | null): string | null {
    return item ? this.api.resolveContentUrl(item.contentUrl) : null;
  }
  chooseImage(event: Event, _target: 'product'): void {
    this.clearPreview();
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.productFile.set(file);
    this.productPreview.set(file ? URL.createObjectURL(file) : null);
  }
  addHeroButton(): void {
    this.settings.update(value => value && value.heroButtons.length < 4
      ? { ...value, heroButtons: [...value.heroButtons, { label: '', destination: '' }] } : value);
  }
  removeHeroButton(index: number): void {
    this.settings.update(value => value ? { ...value, heroButtons: value.heroButtons.filter((_, i) => i !== index) } : value);
  }

  async removeSectionImage(_usage: 10): Promise<void> {
    if (this.saving() || this.imageSaving() || !await this.confirmation.confirm('Remove the saved product image?')) return;
    this.imageSaving.set(true);
    try {
      await firstValueFrom(this.api.delete('/admin/media/section-image/10'));
      this.productImage.set(null);
      const latest = await firstValueFrom(this.api.get<HomeFeatureSettings>('/home-features'));
      this.publicApi.updateHomeFeatureSettingsCache(latest);
      this.toast.show('Product image removed.', 'success');
    } catch { this.toast.show('The product image could not be removed.', 'error'); }
    finally { this.imageSaving.set(false); }
  }

  async saveHero(): Promise<void> {
    const settings = this.settings();
    if (!settings || this.saving() || this.imageSaving()) return;
    const changes = structuredClone(Object.fromEntries(HERO_SETTING_KEYS.map(key => [key, settings[key]])));
    this.saving.set(true);
    try {
      const file = this.productFile();
      if (file) {
        const body = new FormData(); body.append('File', file);
        this.productImage.set(await firstValueFrom(this.api.put<AdminMediaItem>('/admin/media/section-image/10', body)));
        this.productFile.set(null);
        this.clearPreview();
      }
      const latest = await firstValueFrom(this.api.get<HomeFeatureSettings>('/home-features'));
      const saved = await firstValueFrom(this.api.put<HomeFeatureSettings>('/home-features/admin/settings', { ...latest, ...changes }));
      this.settings.set(saved);
      this.publicApi.updateHomeFeatureSettingsCache(saved);
      this.toast.show('Hero settings saved.', 'success');
    } catch (error: any) { this.toast.show(error?.error?.message || 'Hero settings could not be saved.', 'error'); }
    finally { this.saving.set(false); }
  }
}
