import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ColorPickerComponent } from './color-picker.component';

describe('ColorPickerComponent', () => {
  let fixture: ComponentFixture<ColorPickerComponent>;
  let colors: string[];
  const root = () => fixture.nativeElement as HTMLElement;
  const open = () => { root().querySelector<HTMLButtonElement>('.color-trigger')!.click(); fixture.detectChanges(); };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ColorPickerComponent] }).compileComponents();
    fixture = TestBed.createComponent(ColorPickerComponent);
    fixture.componentRef.setInput('label', 'Logo tint');
    fixture.componentRef.setInput('value', '#382015');
    colors = [];
    fixture.componentInstance.valueChange.subscribe(color => {
      colors.push(color);
      fixture.componentRef.setInput('value', color);
    });
    fixture.detectChanges();
  });

  it('opens the same custom picker with the hex field focused and selected', () => {
    open();
    const field = root().querySelector<HTMLInputElement>('.hex-input')!;
    expect(root().querySelector('input[type="color"]')).toBeNull();
    expect(field.value).toBe('#382015');
    expect(document.activeElement).toBe(field);
    expect(field.selectionStart).toBe(0);
    expect(field.selectionEnd).toBe(7);
    expect(root().querySelector('.picker')!.getAttribute('role')).toBe('dialog');
  });

  it('normalizes hex input and prevents partial or invalid text from changing the saved color', () => {
    open();
    const picker = fixture.componentInstance;
    picker.editHex('#12');
    picker.commitHex();
    expect(colors).toEqual([]);
    expect(picker.invalid()).toBeTrue();
    picker.editHex('ABCDEF');
    fixture.detectChanges();
    expect(colors).toEqual(['#abcdef']);
    expect(picker.invalid()).toBeFalse();
    picker.editHex('#abc');
    picker.commitHex();
    expect(colors.at(-1)).toBe('#aabbcc');
  });

  it('converts the hue and saturation/brightness controls to six-digit hex', () => {
    fixture.componentRef.setInput('value', '#ff0000');
    fixture.detectChanges();
    open();
    fixture.componentInstance.setHue(120);
    fixture.detectChanges();
    expect(colors.at(-1)).toBe('#00ff00');
    const plane = root().querySelector<HTMLElement>('.color-plane')!;
    spyOn(plane, 'getBoundingClientRect').and.returnValue({ left: 10, top: 10, width: 100, height: 100 } as DOMRect);
    plane.dispatchEvent(new PointerEvent('pointermove', { buttons: 1, clientX: 60, clientY: 60 }));
    fixture.detectChanges();
    expect(colors.at(-1)).toBe('#408040');
    plane.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true }));
    fixture.detectChanges();
    expect(colors.at(-1)).toBe('#336633');
  });

  it('retains the chosen hue at white until saturation is increased', () => {
    fixture.componentRef.setInput('value', '#ffffff');
    fixture.detectChanges();
    open();
    fixture.componentInstance.setHue(240);
    fixture.detectChanges();
    expect(fixture.componentInstance.hsv().h).toBe(240);
    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true });
    fixture.componentInstance.adjust(event);
    expect(colors.at(-1)).toBe('#e6e6ff');
  });

  it('reflects restored settings and closes on Escape with focus returned to the trigger', () => {
    open();
    fixture.componentRef.setInput('value', '#123456');
    fixture.detectChanges();
    expect(root().querySelector<HTMLInputElement>('.hex-input')!.value).toBe('#123456');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(root().querySelector('.picker')).toBeNull();
    expect(document.activeElement).toBe(root().querySelector('.color-trigger'));
  });

  it('does not open or publish a color when disabled', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    open();
    fixture.componentInstance.setHue(100);
    expect(root().querySelector('.picker')).toBeNull();
    expect(colors).toEqual([]);
  });
});
