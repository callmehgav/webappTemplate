import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PublicApiService } from '../../services/public-api.service';
import { HeroComponent } from '../hero/hero.component';
import { MenuComponent } from '../menu/menu.component';
import { AboutSectionComponent } from '../about/about-section.component';
import { LinkTreeComponent } from '../linkTree/link-tree.component';
import { ContactMeComponent } from '../contact-me/contact-me.component';
import { YoutubeFeatureComponent } from '../youtube-feature/youtube-feature.component';
import { LocationMapComponent } from '../location-map/location-map.component';
import { ServicesShowcaseComponent } from '../services-showcase/services-showcase.component';
import { HomeGalleryPreviewComponent } from '../home-gallery-preview/home-gallery-preview.component';
import { HomeCalendarPreviewComponent } from '../home-calendar-preview/home-calendar-preview.component';

@Component({
  selector: 'app-home',
  imports: [
    HeroComponent,
    MenuComponent,
    AboutSectionComponent,
    ServicesShowcaseComponent,
    HomeGalleryPreviewComponent,
    HomeCalendarPreviewComponent,
    YoutubeFeatureComponent,
    ContactMeComponent,
    LinkTreeComponent,
    LocationMapComponent
  ],
  template: `
    <app-hero></app-hero>
    <app-menu [featured]="true"></app-menu>
    <app-about-section></app-about-section>
    <app-services-showcase></app-services-showcase>
    <app-home-gallery-preview></app-home-gallery-preview>
    <app-home-calendar-preview></app-home-calendar-preview>
    <app-youtube-feature></app-youtube-feature>
    @if (contactEnabled()) { <app-contact-me></app-contact-me> }
    @if (socialEnabled()) { <app-link-tree></app-link-tree> }
    <app-location-map></app-location-map>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HomeComponent {
  readonly contactEnabled = signal(true);
  readonly socialEnabled = signal(true);
  constructor() {
    inject(PublicApiService).getHomeFeatureSettings().pipe(takeUntilDestroyed()).subscribe(settings => {
      this.contactEnabled.set(settings.contactEnabled ?? true);
      this.socialEnabled.set(settings.socialEnabled ?? true);
    });
  }
}
