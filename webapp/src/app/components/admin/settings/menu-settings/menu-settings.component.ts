import { ChangeDetectionStrategy, Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApiService } from '../../../../services/admin-api.service';
import { MenuApiService, MenuData, MenuItem, MenuSettings } from '../../../../services/menu-api.service';
import { ConfirmationService } from '../../../../services/confirmation.service';
import { ToastService } from '../../../../services/toast.service';

@Component({
  selector: 'app-menu-settings', imports: [FormsModule],
  templateUrl: './menu-settings.component.html', styleUrls: ['./menu-settings.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MenuSettingsComponent implements OnInit {
  readonly settings = signal<MenuSettings | null>(null);
  readonly items = signal<MenuItem[]>([]);
  readonly editing = signal<MenuItem | null>(null);
  readonly file = signal<File | null>(null);
  readonly busy = signal(false);
  readonly loadError = signal(false);
  constructor(private readonly api: AdminApiService, private readonly menuApi: MenuApiService,
    private readonly confirmation: ConfirmationService, private readonly toast: ToastService) {}
  ngOnInit(): void { void this.load(); }
  async load(): Promise<void> {
    this.loadError.set(false);
    try {
      const data = await firstValueFrom(this.api.get<MenuData>('/menu/admin'));
      this.settings.set(data.settings);
      this.items.set(data.items.map(item => this.menuApi.resolve(item)));
    } catch { this.loadError.set(true); }
  }
  async edit(item?: MenuItem): Promise<void> {
    if (this.editing() && !await this.confirmation.confirm('Discard the current item edits?')) return;
    this.file.set(null);
    this.editing.set(item ? structuredClone(item) : {
      id: '', title: '', summary: '', category: '', price: 0, displayOrder: Math.max(0, ...this.items().map(item => item.displayOrder)) + 10,
      isFeatured: false, isVisible: true, image: null
    });
  }
  chooseImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (file && (file.size > 10 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type))) {
      this.toast.show('Choose a JPEG, PNG, WebP, or GIF up to 10 MB.', 'error'); return;
    }
    this.file.set(file);
  }
  async saveSettings(): Promise<void> {
    if (this.busy() || !this.settings()) return;
    this.busy.set(true);
    try {
      const saved = await firstValueFrom(this.api.put<MenuSettings>('/menu/admin/settings', this.settings()));
      this.settings.set(saved); this.menuApi.refresh();
      this.toast.show('Menu settings saved.', 'success');
    } catch (error: any) { this.toast.show(error?.error?.message || 'Menu settings could not be saved.', 'error'); }
    finally { this.busy.set(false); }
  }
  async saveItem(): Promise<void> {
    const item = this.editing();
    if (!item || this.busy()) return;
    if (!item.title.trim() || item.price == null || !Number.isFinite(item.price) || item.price < 0) {
      this.toast.show('Enter an item name and a valid price.', 'error'); return;
    }
    this.busy.set(true);
    try {
      let saved = await firstValueFrom(item.id
        ? this.api.put<MenuItem>(`/menu/admin/${item.id}`, item)
        : this.api.post<MenuItem>('/menu/admin', item));
      saved = this.menuApi.resolve(saved);
      this.replace(saved);
      this.editing.set(structuredClone(saved));
      this.menuApi.refresh();
      const file = this.file();
      if (file) {
        const body = new FormData(); body.append('File', file);
        saved = this.menuApi.resolve(await firstValueFrom(this.api.put<MenuItem>(`/menu/admin/${saved.id}/image`, body)));
        this.replace(saved); this.editing.set(structuredClone(saved)); this.file.set(null); this.menuApi.refresh();
      }
      this.editing.set(null);
      this.toast.show('Menu item saved.', 'success');
    } catch (error: any) { this.toast.show(error?.error?.message || 'The item or image could not be saved. Saved item details are retained; you can retry the image.', 'error'); }
    finally { this.busy.set(false); }
  }
  async remove(item: MenuItem): Promise<void> {
    if (this.busy() || !await this.confirmation.confirm(`Delete “${item.title}” from the menu?`)) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.delete(`/menu/admin/${item.id}`));
      this.items.update(items => items.filter(value => value.id !== item.id));
      if (this.editing()?.id === item.id) { this.editing.set(null); this.file.set(null); }
      this.menuApi.refresh(); this.toast.show('Menu item deleted.', 'success');
    } catch { this.toast.show('The item could not be deleted.', 'error'); }
    finally { this.busy.set(false); }
  }
  async removeImage(): Promise<void> {
    const item = this.editing();
    if (!item?.id || this.busy() || !await this.confirmation.confirm('Remove this item photo?')) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.delete(`/menu/admin/${item.id}/image`));
      this.items.update(items => items.map(value => value.id === item.id ? { ...value, image: null } : value));
      this.editing.set({ ...item, image: null }); this.menuApi.refresh();
    } catch { this.toast.show('The photo could not be removed.', 'error'); }
    finally { this.busy.set(false); }
  }
  private replace(saved: MenuItem): void {
    this.items.update(items => [...items.filter(item => item.id !== saved.id), saved].sort((a, b) => a.displayOrder - b.displayOrder || a.title.localeCompare(b.title)));
  }
}
