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
});
