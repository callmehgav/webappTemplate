import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AdminApiService } from '../../../../services/admin-api.service';
import { HeaderApiService, HeaderButton, HeaderSettings } from '../../../../services/header-api.service';
import { SitePreviewComponent } from '../site-preview/site-preview.component';
import { routes } from '../../../../../app.routes';

@Component({
  selector: 'app-header-settings', imports: [FormsModule, SitePreviewComponent],
  templateUrl: './header-settings.component.html', styleUrls: ['./header-settings.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HeaderSettingsComponent implements OnInit {
  readonly settings = signal<HeaderSettings | null>(null);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly destinationGroups = [
    { label: 'Pages', options: routes.filter(route => route.path !== undefined && route.path !== '**' &&
      !route.path.includes(':') && route.redirectTo === undefined).map(route => ({
        label: typeof route.title === 'string' ? route.title : route.path || 'Home',
        destination: '/' + route.path
      })).sort((a, b) => a.destination === '/' ? -1 : b.destination === '/' ? 1 : a.label.localeCompare(b.label)) },
    { label: 'Homepage sections', options: [
      { label: 'About', destination: '#app-about-section' },
      { label: 'Featured menu', destination: '#menu' },
      { label: 'Services', destination: '#services-heading' },
      { label: 'Gallery preview', destination: '#gallery-preview-heading' },
      { label: 'Calendar preview', destination: '#calendar-preview-heading' },
      { label: 'Video', destination: '#youtube-feature' },
      { label: 'Contact', destination: '#contact' },
      { label: 'Social links', destination: '#social-links' },
      { label: 'Location', destination: '#location-heading' }
    ] }
  ];
  private readonly customDestinations = new WeakSet<HeaderButton>();

  destinationChoice(button: HeaderButton): string {
    if (this.customDestinations.has(button)) return '__custom__';
    const known = this.destinationGroups.some(group => group.options.some(option => option.destination === button.destination));
    return known || !button.destination ? button.destination : '__custom__';
  }
  selectDestination(button: HeaderButton, destination: string): void {
    if (destination === '__custom__') {
      this.customDestinations.add(button);
      return;
    }
    this.customDestinations.delete(button);
    button.destination = destination;
    if (!button.label.trim()) {
      button.label = this.destinationGroups.flatMap(group => group.options).find(option => option.destination === destination)?.label ?? '';
    }
  }
  constructor(private readonly api: AdminApiService, private readonly headerApi: HeaderApiService, private readonly destroyRef: DestroyRef) {}

  ngOnInit(): void {
    this.load();
  }
  load(): void {
    this.error.set('');
    this.api.get<HeaderSettings>('/header').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: settings => this.settings.set(settings),
      error: () => this.error.set('Header settings could not be loaded. Please retry.')
    });
  }
  previewConfiguration(): HeaderSettings {
    const settings = this.settings()!;
    return { ...settings, buttons: settings.buttons.map(button => ({ ...button })) };
  }
  addButton(): void {
    this.settings.update(settings => settings && settings.buttons.length < 8 ?
      { ...settings, buttons: [...settings.buttons, { label: '', destination: '', enabled: true }] } : settings);
  }
  removeButton(index: number): void {
    this.settings.update(settings => settings ? { ...settings, buttons: settings.buttons.filter((_, i) => i !== index) } : settings);
  }
  moveButton(index: number, direction: number): void {
    const settings = this.settings();
    const target = index + direction;
    if (!settings || target < 0 || target >= settings.buttons.length) return;
    const buttons = [...settings.buttons];
    [buttons[index], buttons[target]] = [buttons[target], buttons[index]];
    this.settings.set({ ...settings, buttons });
  }
  save(): void {
    if (!this.settings() || this.saving()) return;
    this.saving.set(true); this.error.set(''); this.success.set('');
    this.api.put<HeaderSettings>('/header/admin/settings', structuredClone(this.settings())).subscribe({
      next: settings => { this.settings.set(settings); this.headerApi.update(settings); this.saving.set(false); this.success.set('Header saved.'); },
      error: error => { this.saving.set(false); this.error.set(error?.error?.message || 'Header settings could not be saved.'); }
    });
  }
}
