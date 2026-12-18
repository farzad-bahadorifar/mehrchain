import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/services/auth.service';
import { CommitmentService } from '../../core/services/commitment.service';
import { NotificationService } from '../../core/services/notification.service';
import { OnboardingComponent } from './onboarding';
import { commonTestProviders } from '../../../testing/test-providers';
import { importProvidersFrom } from '@angular/core';
import { LucideAngularModule, Info } from 'lucide-angular';

describe('OnboardingComponent', () => {
  let component: OnboardingComponent;
  let fixture: ComponentFixture<OnboardingComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [OnboardingComponent],
      providers: [...commonTestProviders, importProvidersFrom(LucideAngularModule.pick({ Info }))],
    }).compileComponents();

    fixture = TestBed.createComponent(OnboardingComponent);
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

  it('opens the sign-in dialog without adding text-size controls or changing its draft', () => {
    component.loginEmail.set('draft@example.com');
    component.openLoginModal('draft@example.com');
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.querySelector('app-text-size, [aria-label="Text size"]')).toBeNull();
    expect(component.loginEmail()).toBe('draft@example.com');
    component.closeLoginModal();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('should default to Endless Journey (-1) and allow proceeding to signup', () => {
    expect(component.selectedDuration()).toBe(-1);
    expect(component.isCustomDuration()).toBe(false);

    component.step.set(6);
    component.proceedToSignUp();
    expect(component.step()).toBe(7);
  });

  it('should switch between Endless Journey and custom duration', () => {
    component.openCustomDuration();
    expect(component.isCustomDuration()).toBe(true);
    expect(component.selectedDuration()).toBe(0);
    expect(component.customDurationText()).toBe('');

    component.onCustomDurationChange('21');
    expect(component.selectedDuration()).toBe(21);

    component.selectEndlessDuration();
    expect(component.isCustomDuration()).toBe(false);
    expect(component.selectedDuration()).toBe(-1);
  });

  it('should prevent proceeding to signup if duration is 0', () => {
    component.step.set(6);
    component.openCustomDuration();
    component.onCustomDurationChange('0');

    expect(component.selectedDuration()).toBe(0);
    component.proceedToSignUp();
    expect(component.step()).toBe(6); // Did not advance
  });

  it('should prevent proceeding to signup if duration has leading zeros like 0111 or special characters', () => {
    component.step.set(6);
    component.openCustomDuration();

    // Leading zeros: '0111'
    component.onCustomDurationChange('0111');
    expect(component.selectedDuration()).toBe(0);
    expect(component.isDetailsDurationValid()).toBe(false);
    expect(component.durationErrorMessage()).toBe('Duration cannot start with 0');
    component.proceedToSignUp();
    expect(component.step()).toBe(6); // Did not advance

    // Special characters: '-5'
    component.onCustomDurationChange('-5');
    expect(component.selectedDuration()).toBe(0);
    expect(component.isDetailsDurationValid()).toBe(false);
    expect(component.durationErrorMessage()).toBe('Duration must contain digits only');
    component.proceedToSignUp();
    expect(component.step()).toBe(6);

    // Number exceeding 365
    component.onCustomDurationChange('366');
    expect(component.selectedDuration()).toBe(0);
    expect(component.isDetailsDurationValid()).toBe(false);
    expect(component.durationErrorMessage()).toBe('Maximum duration is 365 days');
    component.proceedToSignUp();
    expect(component.step()).toBe(6);
  });

  it('should allow proceeding when custom duration is positive', () => {
    component.step.set(6);
    component.openCustomDuration();
    component.onCustomDurationChange('30');

    expect(component.selectedDuration()).toBe(30);
    expect(component.isCustomDuration()).toBe(true);

    component.proceedToSignUp();
    expect(component.step()).toBe(7); // Advanced to signup
  });

  it('should keep custom mode open when typing multi-digit numbers', () => {
    component.openCustomDuration();
    expect(component.isCustomDuration()).toBe(true);

    // User types '2'
    component.onCustomDurationChange('2');
    expect(component.isCustomDuration()).toBe(true);
    expect(component.selectedDuration()).toBe(2);

    // User types '25'
    component.onCustomDurationChange('25');
    expect(component.isCustomDuration()).toBe(true);
    expect(component.selectedDuration()).toBe(25);
  });

  it('should initialize isHabitPublic as true and allow toggling', () => {
    expect(component.isHabitPublic()).toBe(true);
    component.isHabitPublic.set(false);
    expect(component.isHabitPublic()).toBe(false);
  });

  it('should auto-fill verificationCode when register returns previewCode', async () => {
    const authService = TestBed.inject(AuthService);
    vi.spyOn(authService, 'register').mockResolvedValue({
      requiresVerification: true,
      email: 'test@example.com',
      username: 'testuser',
      message: 'Code sent',
      previewCode: '555444',
    });

    component.signUpUsername.set('testuser');
    component.signUpEmail.set('test@example.com');
    component.signUpPassword.set('password123');

    await component.handleSignUp();

    expect(component.isVerificationModalOpen()).toBe(true);
    expect(component.previewOtpCode()).toBe('555444');
    expect(component.verificationCode()).toBe('555444');
  });

  it('should auto-fill verificationCode when resendVerificationCode returns previewCode', async () => {
    const authService = TestBed.inject(AuthService);
    vi.spyOn(authService, 'resendVerificationCode').mockResolvedValue({
      success: true,
      message: 'Code resent',
      previewCode: '777888',
    });

    component.signUpEmail.set('test@example.com');
    await component.handleResendVerificationCode();

    expect(component.previewOtpCode()).toBe('777888');
    expect(component.verificationCode()).toBe('777888');
  });

  it('should authenticate offline demo user and navigate after handleDevLogin', async () => {
    const authService = TestBed.inject(AuthService);
    const loginOfflineSpy = vi.spyOn(authService, 'loginOffline');
    const navigateSpy = vi.spyOn(authService, 'navigateAfterLogin').mockImplementation(() => {});

    component.openLoginModal();
    expect(component.isLoginModalOpen()).toBe(true);

    await component.handleDevLogin();

    expect(loginOfflineSpy).toHaveBeenCalledWith('demo_user');
    expect(component.isLoginModalOpen()).toBe(false);
    expect(navigateSpy).toHaveBeenCalled();
  });

  it('records an honest reminder notice during onboarding when web reminders cannot be scheduled', async () => {
    const authService = TestBed.inject(AuthService);
    const commitmentService = TestBed.inject(CommitmentService);
    const notificationService = TestBed.inject(NotificationService);

    vi.spyOn(authService, 'verifyEmail').mockResolvedValue({
      id: 'user-1',
      username: 'testuser',
      email: 'test@example.com',
      createdAt: new Date().toISOString(),
    });
    vi.spyOn(authService, 'navigateAfterLogin').mockImplementation(() => undefined);
    vi.spyOn(commitmentService, 'addCommitment').mockResolvedValue({
      id: 'comm-1',
      title: 'Read 10 pages',
      category: 'growth',
      totalDays: -1,
      currentDay: 0,
      currentStreak: 0,
      isCompletedToday: false,
      startDate: new Date().toISOString(),
      reminderTime: '08:30',
      history: [],
    });
    vi.spyOn(notificationService, 'scheduleDailyHabitReminder').mockResolvedValue({
      scheduled: false,
      status: 'unsupported',
    });

    component.selectedCategory.set('growth');
    component.selectedHabit.set('Read 10 pages');
    component.signUpEmail.set('test@example.com');
    component.verificationCode.set('123456');

    await component.handleVerifyEmail();

    expect(component.isVerificationModalOpen()).toBe(false);
    expect(component.reminderNotice()).toBe(
      'Habit saved. Daily reminders are unavailable on web.',
    );
    expect(notificationService.consumePendingNotice()).toBe(
      'Habit saved. Daily reminders are unavailable on web.',
    );
  });

  it('clears reminder notice when native reminder scheduling succeeds during onboarding', async () => {
    const authService = TestBed.inject(AuthService);
    const commitmentService = TestBed.inject(CommitmentService);
    const notificationService = TestBed.inject(NotificationService);

    vi.spyOn(authService, 'verifyEmail').mockResolvedValue({
      id: 'user-1',
      username: 'testuser',
      email: 'test@example.com',
      createdAt: new Date().toISOString(),
    });
    vi.spyOn(authService, 'navigateAfterLogin').mockImplementation(() => undefined);
    vi.spyOn(commitmentService, 'addCommitment').mockResolvedValue({
      id: 'comm-1',
      title: 'Read 10 pages',
      category: 'growth',
      totalDays: -1,
      currentDay: 0,
      currentStreak: 0,
      isCompletedToday: false,
      startDate: new Date().toISOString(),
      reminderTime: '08:30',
      history: [],
    });
    vi.spyOn(notificationService, 'scheduleDailyHabitReminder').mockResolvedValue({
      scheduled: true,
      status: 'scheduled',
    });

    component.selectedCategory.set('growth');
    component.selectedHabit.set('Read 10 pages');
    component.signUpEmail.set('test@example.com');
    component.verificationCode.set('123456');

    await component.handleVerifyEmail();

    expect(component.reminderNotice()).toBeNull();
    expect(notificationService.consumePendingNotice()).toBeNull();
  });

  it('records a fallback notice without failing onboarding when native scheduling rejects', async () => {
    const authService = TestBed.inject(AuthService);
    const commitmentService = TestBed.inject(CommitmentService);
    const notificationService = TestBed.inject(NotificationService);

    vi.spyOn(authService, 'verifyEmail').mockResolvedValue({
      id: 'user-1',
      username: 'testuser',
      email: 'test@example.com',
      createdAt: new Date().toISOString(),
    });
    vi.spyOn(authService, 'navigateAfterLogin').mockImplementation(() => undefined);
    vi.spyOn(commitmentService, 'addCommitment').mockResolvedValue({
      id: 'comm-1',
      title: 'Read 10 pages',
      category: 'growth',
      totalDays: -1,
      currentDay: 0,
      currentStreak: 0,
      isCompletedToday: false,
      startDate: new Date().toISOString(),
      reminderTime: '08:30',
      history: [],
    });
    vi.spyOn(notificationService, 'scheduleDailyHabitReminder').mockRejectedValue(
      new Error('Native bridge unavailable'),
    );

    component.selectedCategory.set('growth');
    component.selectedHabit.set('Read 10 pages');
    component.signUpEmail.set('test@example.com');
    component.verificationCode.set('123456');

    await component.handleVerifyEmail();

    expect(component.isVerificationModalOpen()).toBe(false);
    expect(component.reminderNotice()).toBe('Habit saved. Reminder could not be scheduled.');
    expect(notificationService.consumePendingNotice()).toBe(
      'Habit saved. Reminder could not be scheduled.',
    );
  });
});
