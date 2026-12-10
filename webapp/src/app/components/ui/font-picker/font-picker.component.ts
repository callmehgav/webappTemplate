import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { CustomFont } from '../../../services/public-api.service';
import { FONT_LIBRARY, SYSTEM_FONTS, FontOption, fontStack } from '../../../services/font-options';

@Component({
  selector: 'app-font-picker',
  templateUrl: './font-picker.component.html',
  styleUrls: ['./font-picker.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FontPickerComponent {
  readonly label = input('Font');
  readonly value = input('Georgia', { transform: (value: string | null | undefined) => value || 'Georgia' });
  readonly valueChange = output<string>();
  readonly sample = input('The quick brown fox');
  readonly customFonts = input<CustomFont[]>([]);
  readonly disabled = input(false);
  readonly expanded = signal(false);
  readonly query = signal('');
  readonly category = signal('All styles');
  readonly page = signal(0);
  readonly pageSize = 8;
  readonly stack = fontStack;
  readonly fonts = computed<FontOption[]>(() => [
    ...FONT_LIBRARY,
    ...SYSTEM_FONTS.map(family => ({ family, category: 'System fonts' })),
    ...this.customFonts().map(font => ({ family: font.family, name: font.name, category: 'Custom uploads' }))
  ]);
  readonly categories = computed(() => ['All styles', ...new Set(this.fonts().map(font => font.category))]);
  readonly selectedName = computed(() => this.fonts().find(font => font.family === this.value())?.name || this.value());
  readonly matches = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.fonts().filter(font => (this.category() === 'All styles' || font.category === this.category()) &&
      `${font.name || font.family} ${font.category}`.toLowerCase().includes(query));
  });
  readonly pages = computed(() => Math.max(1, Math.ceil(this.matches().length / this.pageSize)));
  readonly visibleFonts = computed(() => this.matches().slice(this.page() * this.pageSize, (this.page() + 1) * this.pageSize));

  search(value: string): void { this.query.set(value); this.page.set(0); }
  filter(value: string): void { this.category.set(value); this.page.set(0); }

  choose(family: string, menu: HTMLDetailsElement): void {
    if (this.disabled()) return;
    this.valueChange.emit(family);
    menu.open = false;
    menu.querySelector('summary')?.focus();
  }
}
