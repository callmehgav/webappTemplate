import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SocialLinksSettingsComponent } from './social-links-settings.component';
import { AdminApiService } from '../../../../services/admin-api.service';
import { HomeFeatureSettings, PublicApiService } from '../../../../services/public-api.service';
import { of } from 'rxjs';

describe('SocialLinksSettingsComponent', () => {
  let component: SocialLinksSettingsComponent;
  let fixture: ComponentFixture<SocialLinksSettingsComponent>;
  let api: jasmine.SpyObj<AdminApiService>;
  let latest: HomeFeatureSettings;
  let updateCache: jasmine.Spy;

  beforeEach(async () => {
    latest = { socialEnabled: true, socialEyebrow: 'Stay connected', socialHeading: 'Follow along',
      contactHeading: 'Contact us', heroTitle: 'Saved hero' } as HomeFeatureSettings;
    api = jasmine.createSpyObj('AdminApiService', ['get', 'put']);
    api.get.and.callFake((path: string) => of(path === '/home-features' ? structuredClone(latest) : []) as any);
    api.put.and.callFake((_path: string, body: any) => of({ ...latest, ...body }));
    updateCache = jasmine.createSpy('updateHomeFeatureSettingsCache');
    await TestBed.configureTestingModule({
      imports: [SocialLinksSettingsComponent],
      providers: [
        { provide: AdminApiService, useValue: api },
        { provide: PublicApiService, useValue: { updateHomeFeatureSettingsCache: updateCache } }
      ]
    })
      .compileComponents();

    fixture = TestBed.createComponent(SocialLinksSettingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('saves the social section while preserving the latest content in other sections', async () => {
    component.sectionSettings()!.socialEnabled = false;
    component.sectionSettings()!.socialHeading = 'Keep in touch';
    latest.contactHeading = 'Contact edited elsewhere';
    await component.saveSectionSettings();
    expect(api.put.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({
      socialEnabled: false, socialHeading: 'Keep in touch', contactHeading: 'Contact edited elsewhere'
    }));
    expect(api.put.calls.mostRecent().args[1]).not.toEqual(jasmine.objectContaining({ heroTitle: jasmine.anything() }));
    expect(updateCache).toHaveBeenCalled();
    expect(component.sectionSuccess()).toBe('Social section saved.');
  });
});
