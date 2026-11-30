import { SiteBrandingService } from './site-branding.service';
import { CustomFont } from './public-api.service';
import { environment } from '../../environments/environment';

describe('Custom font registration', () => {
  it('keeps the loaded face when admin save paths are relative and public paths are absolute', () => {
    const service = new SiteBrandingService();
    const apiOrigin = new URL(environment.apiUrl, window.location.origin).origin;
    const relativeUrl = '/api/branding/fonts/one/content';
    const font: CustomFont = { id: 'one', family: 'custom-one', name: 'My script',
      contentUrl: apiOrigin + relativeUrl, contentType: 'font/otf' };
    const add = spyOn(document.fonts, 'add').and.callThrough();
    const remove = spyOn(document.fonts, 'delete').and.callThrough();
    try {
      service.registerFonts([font]);
      service.registerFonts([{ ...font, contentUrl: relativeUrl }]);
      expect(add).toHaveBeenCalledTimes(1);
      expect(remove).not.toHaveBeenCalled();
    } finally { service.registerFonts([]); }
  });

  it('resolves a saved font URL against the API origin rather than the settings page origin', () => {
    const service = new SiteBrandingService();
    const face = { status: 'unloaded' } as FontFace;
    const constructor = spyOn(window, 'FontFace').and.returnValue(face);
    spyOn(document.fonts, 'add').and.returnValue(document.fonts);
    spyOn(document.fonts, 'delete').and.returnValue(true);
    const path = '/api/branding/fonts/one/content';
    service.registerFonts([{ id: 'one', family: 'custom-one', name: 'My script', contentUrl: path, contentType: 'font/otf' }]);
    const origin = new URL(environment.apiUrl, window.location.origin).origin;
    expect(constructor).toHaveBeenCalledWith('custom-one', `url("${origin}${path}")`, { display: 'swap' });
    service.registerFonts([]);
  });

  it('registers uploaded faces once, resolves their aliases, and removes stale faces', () => {
    const service = new SiteBrandingService();
    const font: CustomFont = { id: 'one', family: 'custom-one', name: 'My script',
      contentUrl: 'https://example.com/font.woff2', contentType: 'font/woff2' };
    const add = spyOn(document.fonts, 'add').and.callThrough();
    const remove = spyOn(document.fonts, 'delete').and.callThrough();
    service.registerFonts([font]);
    service.registerFonts([font]);
    expect(add).toHaveBeenCalledTimes(1);
    expect(add.calls.mostRecent().args[0].family).toBe('custom-one');
    expect(service.fontStack(font.family)).toBe('"custom-one", Georgia, serif');
    service.registerFonts([]);
    expect(remove).toHaveBeenCalledWith(add.calls.mostRecent().args[0]);
  });
});
