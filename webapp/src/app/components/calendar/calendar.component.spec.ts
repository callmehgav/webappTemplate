import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CalendarComponent } from './calendar.component';
import { ScheduleEvent } from '../../services/schedule-api.service';

describe('CalendarComponent', () => {
  let fixture: ComponentFixture<CalendarComponent>;
  const event = (overrides: Partial<ScheduleEvent> = {}): ScheduleEvent => ({
    id: 'event-1', title: 'Coffee tasting', eventType: 'Other', label: 'Community',
    color: '#356bd6', startsAt: new Date(2026, 11, 8, 9).toISOString(),
    endsAt: new Date(2026, 11, 8, 10).toISOString(), isAllDay: false, isBlocked: false,
    ...overrides
  });
  const day = (date: number) => fixture.componentInstance.weeks().flatMap(week => week.days)
    .find(item => item.key === `2026-12-${String(date).padStart(2, '0')}`)!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CalendarComponent] }).compileComponents();
    fixture = TestBed.createComponent(CalendarComponent);
    fixture.componentInstance.visibleMonth.set(new Date(2026, 11, 1));
  });

  it('shows public event details on click and allows closing them', () => {
    fixture.componentRef.setInput('events', [event({ notes: 'Private customer notes' })]);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.event-bar').click();
    fixture.detectChanges();
    const details = fixture.nativeElement.querySelector('.event-details');
    expect(details.textContent).toContain('Coffee tasting');
    expect(details.textContent).toContain('Community');
    expect(details.textContent).not.toContain('Private customer notes');
    fixture.nativeElement.querySelector('.close-details').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.event-details').open).toBeFalse();
  });

  it('hides private events publicly but always shows closed days and holidays', () => {
    fixture.componentRef.setInput('events', [
      event({ hideEvent: true }),
      event({ id: 'closed', eventType: 'Closed', hideEvent: true }),
      event({ id: 'holiday', eventType: 'Holiday', hideEvent: true })
    ]);
    fixture.detectChanges();
    expect(fixture.componentInstance.visibleEvents().map(item => item.id)).toEqual(['closed', 'holiday']);
    fixture.componentRef.setInput('editable', true);
    fixture.detectChanges();
    expect(fixture.componentInstance.visibleEvents().length).toBe(3);
  });

  it('blocks every holiday date while excluding an end at midnight', () => {
    fixture.componentRef.setInput('events', [event({
      eventType: 'Holiday', isAllDay: true, isBlocked: true,
      startsAt: new Date(2026, 11, 8).toISOString(), endsAt: new Date(2026, 11, 10).toISOString()
    })]);
    fixture.detectChanges();
    expect(day(8).closure).toBe('Holiday');
    expect(day(9).closure).toBe('Holiday');
    expect(day(10).closure).toBe('');
    expect(fixture.componentInstance.weeks().flatMap(week => week.segments)[0].span).toBe(2);
  });

  it('marks recurring business closures and preserves admin event editing', () => {
    fixture.componentRef.setInput('businessHours', [{ dayOfWeek: 0, start: '09:00', end: '17:00', isClosed: true }]);
    fixture.componentRef.setInput('editable', true);
    fixture.componentRef.setInput('events', [event()]);
    const selected = jasmine.createSpy('selected');
    fixture.componentInstance.eventSelected.subscribe(selected);
    fixture.detectChanges();
    expect(day(6).closure).toBe('Closed');
    fixture.nativeElement.querySelector('.event-bar').click();
    expect(selected).toHaveBeenCalledWith(jasmine.objectContaining({ title: 'Coffee tasting' }));
    expect(fixture.componentInstance.detailEvent()).toBeNull();
  });
});
