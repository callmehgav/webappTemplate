import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { BusinessHours, ScheduleEvent } from '../../services/schedule-api.service';

interface CalendarDay {
  date: Date;
  key: string;
  inMonth: boolean;
  isPast: boolean;
  closure: string;
}

interface EventSegment {
  event: ScheduleEvent;
  column: number;
  span: number;
  lane: number;
  startsHere: boolean;
  endsHere: boolean;
}

interface CalendarWeek {
  days: CalendarDay[];
  segments: EventSegment[];
  lanes: number;
}

@Component({
  selector: 'app-calendar',
  imports: [DatePipe],
  templateUrl: './calendar.component.html',
  styleUrls: ['./calendar.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CalendarComponent {
  readonly events = input<ScheduleEvent[]>([]);
  readonly editable = input(false);
  readonly businessHours = input<BusinessHours[]>([]);
  readonly detailEvent = signal<ScheduleEvent | null>(null);
  private readonly eventDialog = viewChild<ElementRef<HTMLDialogElement>>('eventDialog');
  readonly visibleEvents = computed(() => this.events().filter(event =>
    this.editable() || !event.hideEvent || this.isClosure(event)));
  readonly eventSelected = output<ScheduleEvent>();
  readonly dateSelected = output<Date>();

  readonly today = this.startOfDay(new Date());
  readonly earliestMonth = new Date(this.today.getFullYear(), this.today.getMonth() - 3, 1);
  readonly visibleMonth = signal(new Date(this.today.getFullYear(), this.today.getMonth(), 1));
  readonly selectedKey = signal(this.key(this.today));
  readonly weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  readonly monthLabel = computed(() =>
    this.visibleMonth().toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  );

  readonly weeks = computed<CalendarWeek[]>(() => {
    const month = this.visibleMonth();
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - first.getDay());

    return Array.from({ length: 6 }, (_, weekIndex) => {
      const weekStart = new Date(gridStart);
      weekStart.setDate(gridStart.getDate() + weekIndex * 7);
      const days = Array.from({ length: 7 }, (_, dayIndex) => {
        const date = new Date(weekStart);
        date.setDate(weekStart.getDate() + dayIndex);
        return {
          date,
          key: this.key(date),
          inMonth: date.getMonth() === month.getMonth(),
          isPast: date < this.today,
          closure: this.closureForDate(date)
        };
      });
      const segments = this.createSegments(days[0].date, days[6].date);
      return { days, segments, lanes: Math.max(segments.reduce((max, item) => Math.max(max, item.lane + 1), 0), 1) };
    });
  });

  previousMonth(): void {
    const current = this.visibleMonth();
    const previous = new Date(current.getFullYear(), current.getMonth() - 1, 1);
    if (previous >= this.earliestMonth) this.visibleMonth.set(previous);
  }

  nextMonth(): void {
    const current = this.visibleMonth();
    this.visibleMonth.set(new Date(current.getFullYear(), current.getMonth() + 1, 1));
  }

  selectDate(day: CalendarDay): void {
    this.selectedKey.set(day.key);
    this.dateSelected.emit(day.date);
  }

  selectEvent(event: ScheduleEvent, domEvent: Event): void {
    domEvent.stopPropagation();
    this.eventSelected.emit(event);
    if (!this.editable()) {
      this.detailEvent.set(event);
      this.eventDialog()?.nativeElement.showModal();
    }
  }

  closeDetails(): void {
    this.eventDialog()?.nativeElement.close();
    this.detailEvent.set(null);
  }

  private isClosure(event: ScheduleEvent): boolean {
    return ['closed', 'holiday'].includes(event.eventType.toLowerCase());
  }

  private closureForDate(date: Date): string {
    const closure = this.visibleEvents().find(event => this.isClosure(event)
      && this.eventStart(event) < this.nextDay(date) && this.eventEnd(event) > date);
    if (closure) return closure.eventType.toLowerCase() === 'holiday' ? 'Holiday' : 'Closed';
    return this.businessHours().some(hours => hours.dayOfWeek === date.getDay() && hours.isClosed) ? 'Closed' : '';
  }

  private nextDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  }

  eventLabel(event: ScheduleEvent): string {
    if (event.isAllDay) return event.label ? `${event.label} · ${event.title}` : event.title;
    const time = new Date(event.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return `${time} ${event.label || event.title}`;
  }

  private createSegments(weekStart: Date, weekEnd: Date): EventSegment[] {
    const occupied: boolean[][] = [];
    return this.visibleEvents()
      .filter(event => this.eventEnd(event) >= weekStart && this.eventStart(event) <= this.endOfDay(weekEnd))
      .sort((a, b) => this.eventStart(a).getTime() - this.eventStart(b).getTime())
      .map(event => {
        const eventStart = this.startOfDay(this.eventStart(event));
        const eventEnd = this.startOfDay(this.eventEnd(event));
        const start = eventStart < weekStart ? weekStart : eventStart;
        const end = eventEnd > weekEnd ? weekEnd : eventEnd;
        const column = Math.round((start.getTime() - weekStart.getTime()) / 86400000) + 1;
        const span = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
        let lane = 0;
        while (occupied[lane]?.slice(column - 1, column - 1 + span).some(Boolean)) lane++;
        occupied[lane] ??= Array(7).fill(false);
        occupied[lane].fill(true, column - 1, column - 1 + span);
        return {
          event,
          column,
          span,
          lane,
          startsHere: eventStart >= weekStart,
          endsHere: eventEnd <= weekEnd
        };
      });
  }

  private eventStart(event: ScheduleEvent): Date {
    return new Date(event.startsAt);
  }

  private eventEnd(event: ScheduleEvent): Date {
    // An event ending at midnight does not occupy the following date.
    return new Date(new Date(event.endsAt).getTime() - 1);
  }

  private startOfDay(value: Date): Date {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }

  private endOfDay(value: Date): Date {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 23, 59, 59, 999);
  }

  private key(value: Date): string {
    const month = `${value.getMonth() + 1}`.padStart(2, '0');
    const day = `${value.getDate()}`.padStart(2, '0');
    return `${value.getFullYear()}-${month}-${day}`;
  }
}
