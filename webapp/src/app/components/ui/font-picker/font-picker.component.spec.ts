import { TestBed } from '@angular/core/testing';
import { FontPickerComponent } from './font-picker.component';
import { FONT_LIBRARY, FONT_PAIRINGS, fontStack } from '../../../services/font-options';

describe('FontPickerComponent', () => {
  it('decodes every bundled font face using only same-origin asset URLs', async () => {
    const stylesheet = new URL('/assets/fonts/fonts.css', location.origin);
    const response = await fetch(stylesheet);
    expect(response.ok).toBeTrue();
    const css = await response.text();
    const paths = [...css.matchAll(/url\(([^)]+)\)/g)].map(match => match[1]);
    expect(paths.length).toBeGreaterThan(300);
    await Promise.all(paths.map(async (path, index) => {
      const url = new URL(path, stylesheet);
      expect(url.origin).toBe(location.origin);
      const face = new FontFace(`local-font-verification-${index}`, `url("${url.href}")`);
      await face.load();
      expect(face.status).toBe('loaded');
    }));
  }, 20000);

  it('searches and chooses a font through the rendered controls', () => {
    const fixture = TestBed.createComponent(FontPickerComponent);
    fixture.detectChanges();
    const menu = fixture.nativeElement.querySelector('details') as HTMLDetailsElement;
    menu.open = true;
    menu.dispatchEvent(new Event('toggle'));
    fixture.detectChanges();
    const search = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = 'Pacifico';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const emit = spyOn(fixture.componentInstance.valueChange, 'emit');
    const option = fixture.nativeElement.querySelector('.font-option') as HTMLButtonElement;
    expect(option.textContent).toContain('Pacifico');
    option.click();
    expect(emit).toHaveBeenCalledWith('Pacifico');
    expect(menu.open).toBeFalse();
  });

  it('filters the local library by name and style and limits rendered previews', () => {
    const fixture = TestBed.createComponent(FontPickerComponent);
    const picker = fixture.componentInstance;
    expect(FONT_LIBRARY.length).toBe(50);
    expect(picker.visibleFonts().length).toBe(8);
    picker.page.set(2);
    picker.search('playfair');
    expect(picker.page()).toBe(0);
    expect(picker.matches().map(font => font.family)).toEqual(['Playfair Display']);
    picker.search('');
    picker.filter('Handwritten');
    expect(picker.matches().length).toBe(10);
    picker.search('no matching font');
    expect(picker.matches()).toEqual([]);
  });

  it('keeps custom font values when their metadata arrives after the selection', () => {
    const fixture = TestBed.createComponent(FontPickerComponent);
    fixture.componentRef.setInput('value', 'custom-one');
    expect(fixture.componentInstance.selectedName()).toBe('custom-one');
    fixture.componentRef.setInput('customFonts', [{ id: 'one', family: 'custom-one', name: 'Brand script', contentUrl: '/font.woff2', contentType: 'font/woff2' }]);
    expect(fixture.componentInstance.selectedName()).toBe('Brand script');
    fixture.componentInstance.filter('Custom uploads');
    expect(fixture.componentInstance.matches().map(font => font.family)).toEqual(['custom-one']);
  });

  it('emits a selection, closes the browser, and preserves disabled values', () => {
    const fixture = TestBed.createComponent(FontPickerComponent);
    const picker = fixture.componentInstance;
    const menu = document.createElement('details');
    menu.open = true;
    const emit = spyOn(picker.valueChange, 'emit');
    picker.choose('Pacifico', menu);
    expect(emit).toHaveBeenCalledWith('Pacifico');
    expect(menu.open).toBeFalse();
    fixture.componentRef.setInput('disabled', true);
    picker.choose('Inter', menu);
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('uses category fallbacks and only bundled fonts in suggested pairings', () => {
    expect(fontStack('Inter')).toContain('sans-serif');
    expect(fontStack('Pacifico')).toContain('cursive');
    expect(fontStack('JetBrains Mono')).toContain('monospace');
    for (const pair of FONT_PAIRINGS) {
      expect(FONT_LIBRARY.some(font => font.family === pair.heading)).toBeTrue();
      expect(FONT_LIBRARY.some(font => font.family === pair.body)).toBeTrue();
    }
  });
});
