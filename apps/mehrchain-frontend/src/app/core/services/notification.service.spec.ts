import { TestBed } from '@angular/core/testing';
import {
  BROWSER_NOTIFICATION_ADAPTER,
  BrowserNotificationAdapter,
  NATIVE_NOTIFICATION_ADAPTER,
  NativeNotificationAdapter,
  NotificationService,
} from './notification.service';

describe('NotificationService', () => {
  const sampleConfig = {
    id: 1001,
    title: 'MehrChain Reminder',
    body: 'Time to light your lamp: Read 10 pages',
    hour: 8,
    minute: 30,
    commitmentId: 'comm-1',
  };

  function setup(
    browserOverrides: Partial<BrowserNotificationAdapter> = {},
    nativeOverrides: Partial<NativeNotificationAdapter> = {},
  ) {
    const browserAdapter: BrowserNotificationAdapter = {
      isSupported: () => true,
      getPermission: () => 'default',
      requestPermission: vi.fn(async () => 'default' as NotificationPermission),
      ...browserOverrides,
    };
    const nativeAdapter: NativeNotificationAdapter = {
      isNativePlatform: () => false,
      checkPermissions: vi.fn(async () => ({ display: 'prompt' as const })),
      requestPermissions: vi.fn(async () => ({ display: 'prompt' as const })),
      schedule: vi.fn(async () => ({ notifications: [] })),
      cancel: vi.fn(async () => undefined),
      getPending: vi.fn(async () => ({ notifications: [] })),
      addActionListener: vi.fn(),
      ...nativeOverrides,
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        NotificationService,
        { provide: BROWSER_NOTIFICATION_ADAPTER, useValue: browserAdapter },
        { provide: NATIVE_NOTIFICATION_ADAPTER, useValue: nativeAdapter },
      ],
    });

    return {
      service: TestBed.inject(NotificationService),
      browserAdapter,
      nativeAdapter,
    };
  }

  it('never reports scheduled success on web even when browser Notification permission is granted', async () => {
    const { service, browserAdapter, nativeAdapter } = setup({
      getPermission: () => 'granted',
    });

    const result = await service.scheduleDailyHabitReminder(sampleConfig);

    expect(service.isSupported()).toBe(false);
    expect(service.hasPermission()).toBe(true);
    expect(result).toEqual({ scheduled: false, status: 'unsupported' });
    expect(service.lastScheduleStatus()).toBe('unsupported');
    expect(browserAdapter.requestPermission).not.toHaveBeenCalled();
    expect(nativeAdapter.schedule).not.toHaveBeenCalled();
  });

  it('distinguishes denied web permission from unavailable scheduling without false success', async () => {
    const { service, nativeAdapter } = setup({
      getPermission: () => 'denied',
    });

    const result = await service.scheduleDailyHabitReminder(sampleConfig);

    expect(service.hasPermission()).toBe(false);
    expect(result).toEqual({ scheduled: false, status: 'permission-denied' });
    expect(service.lastScheduleStatus()).toBe('permission-denied');
    expect(nativeAdapter.schedule).not.toHaveBeenCalled();
  });

  it('reports unsupported when browser Notification API is unavailable on web', async () => {
    const { service } = setup({
      isSupported: () => false,
    });

    const result = await service.scheduleDailyHabitReminder(sampleConfig);

    expect(service.hasPermission()).toBe(false);
    expect(result).toEqual({ scheduled: false, status: 'unsupported' });
  });

  it('schedules on native only when permission is granted and LocalNotifications.schedule resolves', async () => {
    const { service, nativeAdapter } = setup(
      {},
      {
        isNativePlatform: () => true,
        checkPermissions: vi.fn(async () => ({ display: 'prompt' as const })),
        requestPermissions: vi.fn(async () => ({ display: 'granted' as const })),
      },
    );

    const result = await service.scheduleDailyHabitReminder(sampleConfig);

    expect(service.isSupported()).toBe(true);
    expect(nativeAdapter.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1001 }] });
    expect(nativeAdapter.schedule).toHaveBeenCalledOnce();
    expect(result).toEqual({ scheduled: true, status: 'scheduled' });
    expect(service.lastScheduleStatus()).toBe('scheduled');
  });

  it('returns permission-denied on native when permission request is denied without calling schedule', async () => {
    const { service, nativeAdapter } = setup(
      {},
      {
        isNativePlatform: () => true,
        checkPermissions: vi.fn(async () => ({ display: 'denied' as const })),
        requestPermissions: vi.fn(async () => ({ display: 'denied' as const })),
      },
    );

    const result = await service.scheduleDailyHabitReminder(sampleConfig);

    expect(result).toEqual({ scheduled: false, status: 'permission-denied' });
    expect(nativeAdapter.schedule).not.toHaveBeenCalled();
  });

  it('returns failed on native when LocalNotifications.schedule rejects', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { service, nativeAdapter } = setup(
      {},
      {
        isNativePlatform: () => true,
        checkPermissions: vi.fn(async () => ({ display: 'granted' as const })),
        schedule: vi.fn(async () => {
          throw new Error('Alarm permission unavailable');
        }),
      },
    );

    const result = await service.scheduleDailyHabitReminder(sampleConfig);

    expect(nativeAdapter.schedule).toHaveBeenCalledOnce();
    expect(result).toEqual({ scheduled: false, status: 'failed' });
    expect(service.lastScheduleStatus()).toBe('failed');
    consoleSpy.mockRestore();
  });
});
