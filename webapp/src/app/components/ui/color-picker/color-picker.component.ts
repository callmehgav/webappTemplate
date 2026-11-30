import { ChangeDetectionStrategy, Component, ElementRef, HostListener, effect, input, output, signal, viewChild } from '@angular/core';

type Hsv = { h: number; s: number; v: number };

@Component({
  selector: 'app-color-picker',
  templateUrl: './color-picker.component.html',
  styleUrl: './color-picker.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ColorPickerComponent {
  readonly value = input('#382015');
  readonly valueChange = output<string>();
  readonly disabled = input(false);
  readonly label = input('Color');
  readonly opened = signal(false);
  readonly draft = signal('');
  readonly invalid = signal(false);
  readonly hsv = signal<Hsv>({ h: 0, s: 0, v: 0 });
  readonly left = signal(8);
  readonly top = signal(8);
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly hexField = viewChild<ElementRef<HTMLInputElement>>('hexField');
  private lastEmitted = '';

  constructor(private readonly host: ElementRef<HTMLElement>) {
    effect(() => {
      const value = this.value();
      if (value === this.lastEmitted) return;
      const hex = this.normalize(value);
      if (!hex) return;
      this.hsv.set(this.fromHex(hex));
      this.draft.set(hex);
      this.invalid.set(false);
    });
    effect(() => {
      if (this.disabled()) this.opened.set(false);
    });
    effect(() => {
      const field = this.hexField()?.nativeElement;
      if (field) { field.focus(); field.select(); }
    });
  }

  toggle(): void {
    if (this.disabled()) return;
    if (this.opened()) { this.close(); return; }
    const bounds = this.trigger()!.nativeElement.getBoundingClientRect();
    this.left.set(Math.max(8, Math.min(bounds.left, window.innerWidth - 304)));
    this.top.set(bounds.bottom + 340 < window.innerHeight ? bounds.bottom + 8 : Math.max(8, bounds.top - 340));
    this.draft.set(this.normalize(this.value()) ?? '#000000');
    this.invalid.set(false);
    this.opened.set(true);
  }

  close(): void { this.opened.set(false); this.trigger()?.nativeElement.focus(); }

  @HostListener('document:pointerdown', ['$event'])
  outside(event: PointerEvent): void {
    if (this.opened() && event.target instanceof Node && !this.host.nativeElement.contains(event.target)) {
      this.commitHex();
      this.opened.set(false);
    }
  }

  @HostListener('document:keydown.escape', ['$event'])
  escape(event: Event): void { if (this.opened()) { event.preventDefault(); this.close(); } }

  @HostListener('window:resize')
  resize(): void { this.opened.set(false); }

  editHex(value: string): void {
    this.draft.set(value);
    this.invalid.set(false);
    // Keep partial input intact; only publish a complete six-digit color while typing.
    if (/^#?[0-9a-f]{6}$/i.test(value.trim())) this.commitHex();
  }

  commitHex(): void {
    const hex = this.normalize(this.draft());
    this.invalid.set(!hex);
    if (!hex || this.disabled()) return;
    this.hsv.set(this.fromHex(hex));
    this.publish(hex);
  }

  setHue(value: number): void { this.setHsv({ ...this.hsv(), h: value }); }

  pick(event: PointerEvent): void {
    if (this.disabled() || (event.type === 'pointermove' && !event.buttons)) return;
    const plane = event.currentTarget as HTMLElement;
    if (event.type === 'pointerdown') plane.setPointerCapture(event.pointerId);
    const bounds = plane.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    this.setHsv({ ...this.hsv(), s: this.clamp((event.clientX - bounds.left) / bounds.width),
      v: 1 - this.clamp((event.clientY - bounds.top) / bounds.height) });
  }

  adjust(event: KeyboardEvent): void {
    const step = event.shiftKey ? .1 : .01;
    const color = { ...this.hsv() };
    if (event.key === 'ArrowLeft') color.s -= step;
    else if (event.key === 'ArrowRight') color.s += step;
    else if (event.key === 'ArrowUp') color.v += step;
    else if (event.key === 'ArrowDown') color.v -= step;
    else return;
    event.preventDefault();
    this.setHsv(color);
  }

  private setHsv(color: Hsv): void {
    if (this.disabled()) return;
    const hsv = { ...color, s: this.clamp(color.s), v: this.clamp(color.v) };
    this.hsv.set(hsv);
    const channel = (n: number) => {
      const k = (n + hsv.h / 60) % 6;
      return Math.round(255 * (hsv.v - hsv.v * hsv.s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0');
    };
    this.publish('#' + channel(5) + channel(3) + channel(1));
  }

  private publish(hex: string): void {
    this.draft.set(hex);
    this.invalid.set(false);
    this.lastEmitted = hex;
    this.valueChange.emit(hex);
  }

  private normalize(value: string): string | null {
    let hex = value.trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.split('').map(c => c + c).join('');
    return /^[0-9a-f]{6}$/i.test(hex) ? '#' + hex.toLowerCase() : null;
  }

  private fromHex(hex: string): Hsv {
    const [r, g, b] = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
    const hue = !delta ? 0 : max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
    return { h: (hue * 60 + 360) % 360, s: max ? delta / max : 0, v: max };
  }

  private clamp(value: number): number { return Math.max(0, Math.min(1, value)); }
}
