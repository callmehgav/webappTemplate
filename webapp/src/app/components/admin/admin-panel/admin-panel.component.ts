import { ChangeDetectionStrategy, Component, EventEmitter, Output, signal, Type } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { AdminAuthService } from '../../../services/admin-auth.service';
import { InsightsComponent } from '../insights/insights.component';
import { SocialLinksSettingsComponent } from '../settings/social-links-settings/social-links-settings.component';
import { EmailSettingsComponent } from '../settings/email-settings/email-settings.component';
import { BrandingSettingsComponent } from '../settings/branding-settings/branding-settings.component';
import { ScheduleSettingsComponent } from '../settings/schedule-settings/schedule-settings.component';
import { GallerySettingsComponent } from '../settings/gallery-settings/gallery-settings.component';
import { HomeFeatureSettingsComponent } from '../settings/home-feature-settings/home-feature-settings.component';
import { ServicesSettingsComponent } from '../settings/services-settings/services-settings.component';
import { MenuSettingsComponent } from '../settings/menu-settings/menu-settings.component';
import { HeaderSettingsComponent } from '../settings/header-settings/header-settings.component';
import { ViewOnlyAdminDirective } from '../view-only-admin.directive';
import { AccountSettingsComponent } from '../settings/account-settings/account-settings.component';
type AdminSectionId = 'insights' | 'schedule' | 'branding' | 'header' | 'gallery' | 'services' | 'home-features' | 'social-links' | 'email' | 'menu' | 'account';

interface AdminSection {
  id: AdminSectionId;
  label: string;
  description: string;
  component: Type<unknown>;
}

@Component({
  selector: 'app-admin-panel',
  imports: [NgComponentOutlet, ViewOnlyAdminDirective],
  templateUrl: './admin-panel.component.html',
  styleUrls: ['./admin-panel.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminPanelComponent {
  @Output() closed = new EventEmitter<void>();

  readonly username = this.adminAuth.username;
  readonly isReadOnly = this.adminAuth.isReadOnly;

  readonly sections: readonly AdminSection[] = [
    {
      id: 'insights',
      label: 'Insights',
      description: 'Traffic and interaction metrics',
      component: InsightsComponent
    },
    {
      id: 'schedule',
      label: 'Scheduler',
      description: 'Lock in events and booking hours',
      component: ScheduleSettingsComponent
    },
    {
      id: 'gallery',
      label: 'Gallery',
      description: 'Upload, caption, and arrange gallery images',
      component: GallerySettingsComponent
    },
    {
      id: 'services',
      label: 'Services',
      description: 'Add service photos and short descriptions',
      component: ServicesSettingsComponent
    },
    {
      id: 'menu', label: 'Menu', description: 'Items, prices, categories, photos, and featured selections', component: MenuSettingsComponent
    },
    {
      id: 'home-features',
      label: 'Home Features',
      description: 'Choose homepage sections, photos, video, and map',
      component: HomeFeatureSettingsComponent
    },
    {
      id: 'social-links',
      label: 'Social Links',
      description: 'Manage public links, profiles, and the home page social section',
      component: SocialLinksSettingsComponent
    },
    {
      id: 'branding',
      label: 'Site Styles',
      description: 'Hero styles, logo, backgrounds, typography, and colors',
      component: BrandingSettingsComponent
    },
    {
      id: 'header', label: 'Header', description: 'Navigation buttons, alignment, and edge bounds', component: HeaderSettingsComponent
    },
    {
      id: 'email',
      label: 'Email Delivery',
      description: 'Configure contact form delivery',
      component: EmailSettingsComponent
    },
    {
      id: 'account',
      label: 'Account Settings',
      description: 'Change your administrator password',
      component: AccountSettingsComponent
    }
  ];

  readonly navigationGroups = [
    { label: 'Website design', sections: this.orderedSections('branding', 'header') },
    { label: 'Component control', sections: this.orderedSections('home-features', 'schedule', 'gallery', 'services', 'menu', 'social-links') },
    { label: '', sections: this.orderedSections('email', 'account', 'insights') }
  ];

  private orderedSections(...ids: AdminSectionId[]): AdminSection[] {
    return ids.map(id => this.sections.find(section => section.id === id)!);
  }

  readonly activeSection = signal<AdminSection>(
    this.sections[0]
  );

  constructor(private readonly adminAuth: AdminAuthService) {}

  selectSection(section: AdminSection): void {
    this.activeSection.set(section);
  }

  close(): void {
    this.closed.emit();
  }

  logout(): void {
    this.adminAuth.logout().subscribe({
      next: () => this.closed.emit(),
      error: error =>
        console.error(
          'Administrator logout failed:',
          error
        )
    });
  }
}
