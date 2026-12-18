import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  ScheduleOptions,
  PermissionStatus,
  ActionPerformed,
  PendingLocalNotificationSchema,
} from '@capacitor/local-notifications';

export interface HabitReminderConfig {
  id: number;
  title: string;
  body: string;
  hour: number;
  minute: number;
  commitmentId?: string;
}

export type ReminderScheduleStatus = 'scheduled' | 'unsupported' | 'permission-denied' | 'failed';

export interface ReminderScheduleResult {
  scheduled: boolean;
  status: ReminderScheduleStatus;
}

export interface BrowserNotificationAdapter {
  isSupported: () => boolean;
  getPermission: () => NotificationPermission;
  requestPermission: () => Promise<NotificationPermission>;
}

export interface NativeNotificationAdapter {
  isNativePlatform: () => boolean;
  checkPermissions: () => Promise<PermissionStatus>;
  requestPermissions: () => Promise<PermissionStatus>;
  schedule: (options: ScheduleOptions) => Promise<unknown>;
  cancel: (options: { notifications: Array<{ id: number }> }) => Promise<unknown>;
  getPending: () => Promise<{ notifications: PendingLocalNotificationSchema[] }>;
  addActionListener: (listener: (notification: ActionPerformed) => void) => unknown;
}

export const BROWSER_NOTIFICATION_ADAPTER = new InjectionToken<BrowserNotificationAdapter>(
  'BROWSER_NOTIFICATION_ADAPTER',
  {
    providedIn: 'root',
    factory: () => ({
      isSupported: () => typeof window !== 'undefined' && 'Notification' in window,
      getPermission: () =>
        typeof window !== 'undefined' && 'Notification' in window
          ? Notification.permission
          : 'denied',
      requestPermission: () =>
        typeof window !== 'undefined' && 'Notification' in window
          ? Notification.requestPermission()
          : Promise.resolve('denied' as NotificationPermission),
    }),
  },
);

export const NATIVE_NOTIFICATION_ADAPTER = new InjectionToken<NativeNotificationAdapter>(
  'NATIVE_NOTIFICATION_ADAPTER',
  {
    providedIn: 'root',
    factory: () => ({
      isNativePlatform: () => Capacitor.isNativePlatform(),
      checkPermissions: () => LocalNotifications.checkPermissions(),
      requestPermissions: () => LocalNotifications.requestPermissions(),
      schedule: (options: ScheduleOptions) => LocalNotifications.schedule(options),
      cancel: (options: { notifications: Array<{ id: number }> }) =>
        LocalNotifications.cancel(options),
      getPending: () => LocalNotifications.getPending(),
      addActionListener: (listener: (notification: ActionPerformed) => void) =>
        LocalNotifications.addListener('localNotificationActionPerformed', listener),
    }),
  },
);

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private readonly browser = inject(BROWSER_NOTIFICATION_ADAPTER);
  private readonly native = inject(NATIVE_NOTIFICATION_ADAPTER);

  readonly isSupported = signal<boolean>(this.native.isNativePlatform());
  readonly hasPermission = signal<boolean>(false);
  readonly lastScheduleStatus = signal<ReminderScheduleStatus | null>(null);
  private readonly pendingNoticeSignal = signal<string | null>(null);

  constructor() {
    void this.checkPermissions();
    this.setupListeners();
  }

  /**
   * Checks current permission status for local notifications.
   */
  async checkPermissions(): Promise<boolean> {
    if (!this.native.isNativePlatform()) {
      if (this.browser.isSupported()) {
        const granted = this.browser.getPermission() === 'granted';
        this.hasPermission.set(granted);
        return granted;
      }
      this.hasPermission.set(false);
      return false;
    }

    try {
      const status: PermissionStatus = await this.native.checkPermissions();
      const granted = status.display === 'granted';
      this.hasPermission.set(granted);
      return granted;
    } catch (err) {
      console.warn('[NotificationService] Error checking permissions:', err);
      this.hasPermission.set(false);
      return false;
    }
  }

  /**
   * Requests permission to display notifications from the user.
   */
  async requestPermissions(): Promise<boolean> {
    if (!this.native.isNativePlatform()) {
      if (this.browser.isSupported()) {
        const res = await this.browser.requestPermission();
        const granted = res === 'granted';
        this.hasPermission.set(granted);
        return granted;
      }
      this.hasPermission.set(false);
      return false;
    }

    try {
      const status = await this.native.requestPermissions();
      const granted = status.display === 'granted';
      this.hasPermission.set(granted);
      return granted;
    } catch (err) {
      console.error('[NotificationService] Error requesting permissions:', err);
      this.hasPermission.set(false);
      return false;
    }
  }

  messageForStatus(status: ReminderScheduleStatus): string | null {
    switch (status) {
      case 'scheduled':
        return null;
      case 'unsupported':
        return 'Habit saved. Daily reminders are unavailable on web.';
      case 'permission-denied':
        return 'Habit saved. Enable notifications to schedule daily reminders.';
      case 'failed':
        return 'Habit saved. Reminder could not be scheduled.';
    }
  }

  setPendingNotice(message: string | null): void {
    this.pendingNoticeSignal.set(message);
  }

  consumePendingNotice(): string | null {
    const notice = this.pendingNoticeSignal();
    this.pendingNoticeSignal.set(null);
    return notice;
  }

  /**
   * Schedules a daily repeating reminder for a habit on supported native devices.
   * Web/PWA environments cannot schedule background daily notifications and never report success.
   */
  async scheduleDailyHabitReminder(config: HabitReminderConfig): Promise<ReminderScheduleResult> {
    if (!this.native.isNativePlatform()) {
      if (!this.browser.isSupported()) {
        this.hasPermission.set(false);
        this.lastScheduleStatus.set('unsupported');
        return { scheduled: false, status: 'unsupported' };
      }

      const permission = this.browser.getPermission();
      this.hasPermission.set(permission === 'granted');
      const status: ReminderScheduleStatus =
        permission === 'denied' ? 'permission-denied' : 'unsupported';
      this.lastScheduleStatus.set(status);
      return { scheduled: false, status };
    }

    let hasPerm = false;
    try {
      const current = await this.native.checkPermissions();
      hasPerm = current.display === 'granted';
      if (!hasPerm) {
        const requested = await this.native.requestPermissions();
        hasPerm = requested.display === 'granted';
      }
      this.hasPermission.set(hasPerm);
    } catch (err) {
      console.error('[NotificationService] Failed to verify reminder permissions:', err);
      this.hasPermission.set(false);
      this.lastScheduleStatus.set('failed');
      return { scheduled: false, status: 'failed' };
    }

    if (!hasPerm) {
      console.warn('[NotificationService] Permission not granted for habit reminder');
      this.lastScheduleStatus.set('permission-denied');
      return { scheduled: false, status: 'permission-denied' };
    }

    try {
      // Cancel previous notification with this ID first to avoid duplicates
      await this.cancelReminder(config.id);

      const options: ScheduleOptions = {
        notifications: [
          {
            id: config.id,
            title: config.title,
            body: config.body,
            schedule: {
              on: {
                hour: config.hour,
                minute: config.minute,
              },
              allowWhileIdle: true,
            },
            extra: {
              commitmentId: config.commitmentId,
            },
            smallIcon: 'ic_stat_icon_config_sample',
            iconColor: '#008080',
          },
        ],
      };

      await this.native.schedule(options);
      this.lastScheduleStatus.set('scheduled');
      return { scheduled: true, status: 'scheduled' };
    } catch (err) {
      console.error('[NotificationService] Failed to schedule reminder:', err);
      this.lastScheduleStatus.set('failed');
      return { scheduled: false, status: 'failed' };
    }
  }

  /**
   * Cancels a specific reminder by ID.
   */
  async cancelReminder(notificationId: number): Promise<void> {
    if (!this.native.isNativePlatform()) return;
    try {
      await this.native.cancel({
        notifications: [{ id: notificationId }],
      });
    } catch (err) {
      console.warn(`[NotificationService] Failed to cancel notification ${notificationId}:`, err);
    }
  }

  /**
   * Retrieves all pending scheduled notifications.
   */
  async getPendingReminders() {
    if (!this.native.isNativePlatform()) return [];
    try {
      const pending = await this.native.getPending();
      return pending.notifications;
    } catch (err) {
      console.warn('[NotificationService] Failed to get pending notifications:', err);
      return [];
    }
  }

  /**
   * Sets up listeners for user actions on local notifications.
   */
  private setupListeners(): void {
    if (!this.native.isNativePlatform()) return;

    this.native.addActionListener((notification: ActionPerformed) => {
      const commitmentId = notification.notification.extra?.commitmentId;
      if (commitmentId) {
        // Can navigate or highlight active commitment
      }
    });
  }
}
