import { ChangeDetectionStrategy, Component, computed, DestroyRef, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MenuApiService, MenuData } from '../../services/menu-api.service';

@Component({
  selector: 'app-menu',
  imports: [RouterLink, CurrencyPipe],
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MenuComponent {
  readonly featured = input(false);
  readonly data = signal<MenuData | null>(null);
  readonly failed = signal(false);
  readonly items = computed(() => {
    const data = this.data();
    if (!data?.settings.enabled) return [];
    const visible = data.items.filter(item => item.isVisible);
    return this.featured() ? visible.filter(item => item.isFeatured).slice(0, data.settings.featuredLimit) : visible;
  });
  readonly categories = computed(() => this.featured()
    ? (this.items().length ? ['Featured'] : [])
    : [...new Set(this.items().map(item => item.category))]);
  constructor(api: MenuApiService, destroyRef: DestroyRef) {
    api.menu$.pipe(takeUntilDestroyed(destroyRef)).subscribe({
      next: data => { this.data.set(data); this.failed.set(false); },
      error: () => this.failed.set(true)
    });
  }
}
