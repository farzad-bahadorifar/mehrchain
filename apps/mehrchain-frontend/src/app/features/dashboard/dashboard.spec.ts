import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Commitment } from '@mehrchain/shared-data';
import { CommitmentService } from '../../core/services/commitment.service';
import { NotificationService } from '../../core/services/notification.service';
import { commonTestProviders } from '../../../testing/test-providers';
import { DashboardComponent } from './dashboard';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let commitmentService: CommitmentService;
  let notificationService: NotificationService;

  const savedCommitment: Commitment = {
    id: 'comm-1',
    title: 'Morning Walk',
    category: 'health',
    totalDays: -1,
    currentDay: 0,
    currentStreak: 0,
    isCompletedToday: false,
    startDate: new Date().toISOString(),
    reminderTime: '08:30',
    history: [],
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [...commonTestProviders],
    }).compileComponents();

    commitmentService = TestBed.inject(CommitmentService);
    notificationService = TestBed.inject(NotificationService);
    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('surfaces pending onboarding reminder notices once on initialization', () => {
    notificationService.setPendingNotice('Habit saved. Daily reminders are unavailable on web.');
    const nextFixture = TestBed.createComponent(DashboardComponent);
    nextFixture.detectChanges();

    expect(nextFixture.componentInstance.toastMessage()).toBe(
      'Habit saved. Daily reminders are unavailable on web.',
    );
    expect(notificationService.consumePendingNotice()).toBeNull();
  });

  it('saves habit and informs web user when daily reminder is unsupported', async () => {
    vi.spyOn(commitmentService, 'addCommitment').mockResolvedValue(savedCommitment);
    vi.spyOn(notificationService, 'scheduleDailyHabitReminder').mockResolvedValue({
      scheduled: false,
      status: 'unsupported',
    });

    component.isModalOpen.set(true);
    await component.handleNewCommitment({
      title: 'Morning Walk',
      category: 'health',
      totalDays: -1,
      reminderTime: '08:30',
    });

    expect(component.isModalOpen()).toBe(false);
    expect(component.saveError()).toBeNull();
    expect(component.toastMessage()).toBe('Habit saved. Daily reminders are unavailable on web.');
  });

  it('surfaces clear feedback when reminder permission is denied or native scheduling fails', async () => {
    vi.spyOn(commitmentService, 'addCommitment').mockResolvedValue(savedCommitment);
    const scheduleSpy = vi
      .spyOn(notificationService, 'scheduleDailyHabitReminder')
      .mockResolvedValueOnce({ scheduled: false, status: 'permission-denied' })
      .mockResolvedValueOnce({ scheduled: false, status: 'failed' });

    await component.handleNewCommitment({
      title: 'Morning Walk',
      category: 'health',
      totalDays: -1,
      reminderTime: '08:30',
    });
    expect(component.toastMessage()).toBe(
      'Habit saved. Enable notifications to schedule daily reminders.',
    );

    await component.handleNewCommitment({
      title: 'Morning Walk',
      category: 'health',
      totalDays: -1,
      reminderTime: '08:30',
    });
    expect(component.toastMessage()).toBe('Habit saved. Reminder could not be scheduled.');
    expect(scheduleSpy).toHaveBeenCalledTimes(2);
  });

  it('does not show a warning toast when native scheduling succeeds', async () => {
    vi.spyOn(commitmentService, 'addCommitment').mockResolvedValue(savedCommitment);
    vi.spyOn(notificationService, 'scheduleDailyHabitReminder').mockResolvedValue({
      scheduled: true,
      status: 'scheduled',
    });

    await component.handleNewCommitment({
      title: 'Morning Walk',
      category: 'health',
      totalDays: -1,
      reminderTime: '08:30',
    });

    expect(component.toastMessage()).toBeNull();
  });
  describe('account check-in feedback', () => {
    const id = savedCommitment.id;
    const http = () => TestBed.inject(HttpTestingController);
    const request = () => http().expectOne((r) => r.method === 'PATCH');
    const root = () => fixture.nativeElement as HTMLElement;

    async function sync(day = 30, completed = false, streak = Number(completed)) {
      const pending = commitmentService.syncWithBackend();
      const calendar = {
        timeZone: 'Asia/Tehran',
        currentDayKey: '2026-12-' + day,
        serverNow: '2026-12-30T20:' + (day === 30 ? '29:00Z' : '31:00Z'),
        nextDayAt: '2026-12-' + day + 'T20:30:00Z',
      };
      http()
        .expectOne((r) => r.url.endsWith('/sync'))
        .flush({
          calendar,
          commitments: [
            {
              ...savedCommitment,
              calendar,
              currentStreak: streak,
              currentDay: streak,
              isCompletedToday: completed,
            },
          ],
        });
      await pending;
      fixture.detectChanges();
    }

    function expectAction(label: string, error = false) {
      fixture.detectChanges();
      const button = Array.from(root().querySelectorAll('app-commitment-card button')).find(
        (b) => b.textContent?.trim() === label,
      );
      expect(button).toBeDefined();
      const alert = root().querySelector('app-commitment-card [role="alert"]');
      expect(!!alert).toBe(error);
      expect(button?.getAttribute('aria-describedby')).toBe(error ? 'habit-error-' + id : null);
    }

    beforeEach(async () => {
      localStorage.setItem('mehrchain_auth_token_v1', 'account-fixture');
      commitmentService.loadForUser('account-a');
      await sync();
      expectAction('Complete today');
    });

    afterEach(() => http().verify());

    it.each(['offline', 'server'])(
      'retains a genuine %s failure until successful retry',
      async (fault) => {
        const pending = component.handleComplete(id);
        const patch = request();
        if (fault === 'offline') patch.error(new ProgressEvent('error'));
        else patch.flush({ message: 'Save failed' }, { status: 500, statusText: 'Failed' });
        await pending;
        expectAction('Try again', true);
        await sync();
        expectAction('Try again', true);
        const retry = component.handleComplete(id);
        request().flush({
          ...savedCommitment,
          isCompletedToday: true,
          currentDay: 1,
          currentStreak: 1,
        });
        await retry;
        expectAction('Completed');
      },
    );

    it.each([30, 31])('reconciles a lost reply on day %i without replay', async (day) => {
      const pending = component.handleComplete(id);
      request().error(new ProgressEvent('error'));
      await pending;
      expectAction('Try again', true);
      await sync(day, day === 30, 1);
      expectAction(day === 30 ? 'Completed' : 'Complete today');
      expect(commitmentService.commitments()[0].currentStreak).toBe(1);
    });

    it.each([30, 31])('ignores late failure after a newer sync on day %i', async (day) => {
      const pending = component.handleComplete(id);
      const patch = request();
      await sync(day, day === 30, 1);
      patch.error(new ProgressEvent('error'));
      await pending;
      expectAction(day === 30 ? 'Completed' : 'Complete today');
    });

    it('does not leak a late failure into another account', async () => {
      const pending = component.handleComplete(id);
      const patch = request();
      commitmentService.loadForUser('account-b');
      await sync();
      patch.error(new ProgressEvent('error'));
      await pending;
      expectAction('Complete today');
    });

    it('keeps an unrelated continue failure on a completed habit', async () => {
      await sync(30, true);
      const pending = component.handleContinue(id);
      request().flush({ message: 'Continue failed' }, { status: 409, statusText: 'Conflict' });
      await pending;
      await sync(31);
      expect(root().querySelector('[role="alert"]')?.textContent).toContain('Continue failed');
    });

    it('keeps a late rejection when sync still shows the same incomplete day', async () => {
      const pending = component.handleComplete(id);
      const patch = request();
      await sync();
      patch.error(new ProgressEvent('error'));
      await pending;
      expectAction('Try again', true);
    });

    it('sends one PATCH for two taps and renders one confirmed step', async () => {
      const button = root().querySelector<HTMLButtonElement>('button.spark-btn')!;
      button.click();
      button.click();
      request().flush({
        ...savedCommitment,
        isCompletedToday: true,
        currentDay: 1,
        currentStreak: 1,
      });
      await fixture.whenStable();
      expectAction('Completed');
      await sync(30, true);
      expectAction('Completed');
      expect(commitmentService.commitments()[0].currentDay).toBe(1);
    });

    it('coalesces a double tap and keeps a fresh day after offline rejection', async () => {
      const pending = Promise.all([component.handleComplete(id), component.handleComplete(id)]);
      request().error(new ProgressEvent('error'));
      await pending;
      await sync(31);
      expectAction('Complete today');
      expect(commitmentService.commitments()[0].currentStreak).toBe(0);
    });
  });
});
