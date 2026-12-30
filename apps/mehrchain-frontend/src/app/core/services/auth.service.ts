import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, timeout, TimeoutError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CommitmentStore } from '../store/commitment.store';

export interface UserProfile {
  id: string;
  username: string | null;
  usernameSource?: 'legacy' | 'chosen' | 'none';
  hasPassword?: boolean;
  name?: string;
  email: string;
  role?: string;
  timeZone?: string;
  isEmailVerified?: boolean;
  createdAt: string;
}

export interface RegisterResponse {
  requiresVerification: boolean;
  email: string;
  username?: string | null;
  message: string;
  previewCode?: string;
  isOfflineMode?: boolean;
}

export interface AuthResponse {
  user: UserProfile;
  accessToken: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private commitmentStore = inject(CommitmentStore);

  private readonly AUTH_KEY = 'mehrchain_auth_user_v1';
  private readonly TOKEN_KEY = 'mehrchain_auth_token_v1';
  private readonly USERS_CACHE_KEY = 'mehrchain_registered_users_cache_v1';
  private readonly API_URL = `${environment.apiUrl}/auth`;

  // User authentication state
  private currentUserSignal = signal<UserProfile | null>(null);

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUserSignal() !== null);

  readonly ready: Promise<void>;
  readonly sessionError = signal<string | null>(null);
  readonly sessionLoading = signal(false);
  private sessionRequest?: Promise<void>;
  constructor() {
    this.ready = this.retrySession();
  }

  retrySession(): Promise<void> {
    if (this.sessionRequest) return this.sessionRequest;
    if (this.isAuthenticated()) return Promise.resolve();
    this.sessionLoading.set(true);
    this.sessionError.set(null);
    const request = this.loadPersistedSession().finally(() => {
      if (this.sessionRequest === request) {
        this.sessionRequest = undefined;
        this.sessionLoading.set(false);
      }
    });
    this.sessionRequest = request;
    return request;
  }

  getToken(): string | null {
    try {
      return localStorage.getItem(this.TOKEN_KEY);
    } catch {
      return null;
    }
  }

  usernameAvailability(username: string) {
    return this.http.get<{ username: string; available: boolean }>(
      `${this.API_URL}/username-availability`,
      {
        params: { username, 'ngsw-bypass': 'true' },
      },
    );
  }

  async updateUsername(username: string | null): Promise<UserProfile> {
    const userId = this.currentUser()?.id;
    const token = this.getToken();
    if (!userId || this.isLocalToken(token))
      throw new Error('Sign in online to manage your username.');
    const user = await firstValueFrom(
      this.http.patch<UserProfile>(`${this.API_URL}/username`, { username }),
    );
    if (this.currentUser()?.id !== userId || this.getToken() !== token)
      throw new Error('Your session changed. Sign in again.');
    try {
      localStorage.setItem(this.AUTH_KEY, JSON.stringify(user));
    } catch {
      /* Optional profile cache. */
    }
    this.currentUserSignal.set(user);
    return user;
  }

  requestPassword(email: string) {
    return firstValueFrom(
      this.http.post<{ accepted: boolean; message: string }>(`${this.API_URL}/password/request`, {
        email,
      }),
    );
  }

  resetPassword(email: string, code: string, password: string) {
    return firstValueFrom(
      this.http.post<{ success: boolean; message: string }>(`${this.API_URL}/password/reset`, {
        email,
        code,
        password,
      }),
    );
  }

  /**
   * Checks if a token is a local dev/offline mock token.
   */
  isLocalToken(token?: string | null): boolean {
    const t = token !== undefined ? token : this.getToken();
    if (!t) return true;
    return t.startsWith('local_') || t.startsWith('mock_');
  }

  /**
   * Helper to determine if an error was caused by a network connection / server reachability failure.
   */
  isNetworkError(err: any): boolean {
    if (!err) return false;
    if (err.status === 0) return true;
    const msg = (err.message || '').toLowerCase();
    return (
      msg.includes('network') ||
      msg.includes('unable to connect') ||
      msg.includes('connect to the server') ||
      msg.includes('failed to fetch') ||
      msg.includes('timeout')
    );
  }

  private async loadPersistedSession(): Promise<void> {
    try {
      const stored = localStorage.getItem(this.AUTH_KEY);
      const token = this.getToken();
      if (!stored || !token) return;
      const cached = JSON.parse(stored) as UserProfile;
      if (this.isLocalToken(token)) {
        if (environment.production) {
          this.logout();
          return;
        }
        this.currentUserSignal.set(cached);
        this.commitmentStore.loadForUser(cached.id);
        return;
      }
      // Let dependency injection finish before the auth interceptor requests this service.
      await Promise.resolve();
      try {
        const user = await firstValueFrom(
          this.http
            .get<UserProfile>(`${this.API_URL}/me`, {
              params: { 'ngsw-bypass': 'true' },
            })
            .pipe(timeout(90000)),
        );
        if (this.getToken() !== token) return;
        if (typeof user?.id !== 'string' || !user.id.trim()) {
          throw new Error('Incomplete session profile.');
        }
        localStorage.setItem(this.AUTH_KEY, JSON.stringify(user));
        this.currentUserSignal.set(user);
        this.commitmentStore.loadForUser(user.id);
        // Authentication is confirmed; let the destination show its guarded loading/retry state.
        void this.commitmentStore.syncWithBackend();
      } catch (error: unknown) {
        if (this.getToken() !== token) return;
        const status =
          error && typeof error === 'object' && 'status' in error ? error.status : undefined;
        if (status === 401 || status === 403) {
          this.logout();
          this.sessionError.set(`Your session is no longer valid (HTTP ${status}). Sign in again.`);
        } else if (error instanceof TimeoutError) {
          this.sessionError.set('Session verification timed out. Retry the connection.');
        } else if (status === 0) {
          this.sessionError.set('Network unavailable. Check your connection, then retry.');
        } else if (status === 502 || status === 503 || status === 504 || status === 524) {
          this.sessionError.set(
            `The server is temporarily unavailable (HTTP ${status}). Wait a moment, then retry.`,
          );
        } else {
          const detail = typeof status === 'number' ? ` (HTTP ${status})` : '';
          this.sessionError.set(`Could not verify your session${detail}. Retry the connection.`);
        }
      }
    } catch {
      this.logout();
    }
  }

  private requireDemoEnvironment(): void {
    if (environment.production) throw new Error('Demo accounts are unavailable in production.');
  }

  pendingInviteReturnUrl(): string | null {
    const target = this.router.parseUrl(this.router.url).queryParams['returnUrl'];
    if (typeof target !== 'string' || !target.startsWith('/chain?')) return null;
    try {
      const tree = this.router.parseUrl(target);
      const primary = tree.root.children['primary'];
      return primary?.segments.length === 1 &&
        primary.segments[0].path === 'chain' &&
        Object.keys(tree.root.children).length === 1 &&
        typeof tree.queryParams['invite'] === 'string' &&
        tree.queryParams['invite'].trim()
        ? target
        : null;
    } catch {
      return null;
    }
  }

  navigateAfterLogin(): void {
    const target = this.pendingInviteReturnUrl();
    if (target) this.router.navigateByUrl(target);
    else this.router.navigate(['/dashboard']);
  }

  private saveLocalRegisteredUser(user: UserProfile): void {
    try {
      const existing = this.getLocalRegisteredUsers();
      const filtered = existing.filter(
        (u) => u.email !== user.email && u.username !== user.username,
      );
      localStorage.setItem(this.USERS_CACHE_KEY, JSON.stringify([...filtered, user]));
    } catch (e) {
      console.warn('Failed to save to local registered cache', e);
    }
  }

  private getLocalRegisteredUsers(): UserProfile[] {
    try {
      const raw = localStorage.getItem(this.USERS_CACHE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  }

  /**
   * Registers a new user account with backend API.
   * Throws network connection error if server cannot be reached so the UI can prompt for retry or demo mode.
   */
  async register(
    username: string,
    email: string,
    password?: string,
    name?: string,
  ): Promise<RegisterResponse> {
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = (name || username).trim();

    try {
      const payload = {
        username: cleanUsername,
        name: cleanName,
        email: cleanEmail,
        password: password || '',
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      };

      return await firstValueFrom(
        this.http.post<RegisterResponse>(`${this.API_URL}/register`, payload),
      );
    } catch (err: any) {
      if (this.isNetworkError(err)) {
        throw new Error(
          'Unable to connect to the server. Please check your network connection or VPN.',
        );
      }

      const message =
        err?.error?.message ||
        (Array.isArray(err?.error?.message) ? err.error.message[0] : null) ||
        err?.message ||
        'Registration failed. Please check your details.';
      throw new Error(message);
    }
  }

  /**
   * Explicitly registers a mock profile in offline / demo mode.
   */
  registerOffline(username: string, email: string, name?: string): RegisterResponse {
    this.requireDemoEnvironment();
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = (name || username).trim();

    const mockUser: UserProfile = {
      id: `local_user_${cleanUsername}`,
      username: cleanUsername,
      name: cleanName,
      email: cleanEmail,
      isEmailVerified: true,
      createdAt: new Date().toISOString(),
    };
    this.saveLocalRegisteredUser(mockUser);

    return {
      requiresVerification: true,
      email: cleanEmail,
      username: cleanUsername,
      previewCode: '123456',
      message: 'Demo Mode: Verification code 123456 auto-filled.',
      isOfflineMode: true,
    };
  }

  /**
   * Verifies the 6-digit OTP code and saves the active session.
   */
  async verifyEmail(email: string, code: string): Promise<UserProfile> {
    const attempt = ++this.signInAttempt;
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.trim();

    // Check if this was a locally registered demo user
    const localUsers = this.getLocalRegisteredUsers();
    const foundLocal = localUsers.find((u) => u.email === cleanEmail);

    try {
      const payload = {
        email: cleanEmail,
        code: cleanCode,
      };

      const res = await firstValueFrom(
        this.http.post<AuthResponse>(`${this.API_URL}/verify-email`, payload),
      );

      return this.activateRemoteSession(res, attempt);
    } catch (err: any) {
      if (this.isNetworkError(err)) {
        if (foundLocal) {
          return this.verifyEmailOffline(cleanEmail, cleanCode);
        }
        throw new Error(
          'Unable to connect to the server. Please check your network connection or VPN.',
        );
      }

      const message =
        err?.error?.message ||
        (Array.isArray(err?.error?.message) ? err.error.message[0] : null) ||
        err?.message ||
        'Email verification failed. Please check the code and try again.';
      throw new Error(message);
    }
  }

  /**
   * Explicitly verifies offline / demo mode session.
   */
  verifyEmailOffline(email: string, _code?: string): UserProfile {
    this.requireDemoEnvironment();
    const cleanEmail = email.trim().toLowerCase();
    const localUsers = this.getLocalRegisteredUsers();
    const found = localUsers.find((u) => u.email === cleanEmail);
    const username = found?.username || cleanEmail.split('@')[0];

    const localProfile: UserProfile = {
      id: found?.id || `local_user_${username}`,
      username,
      name: found?.name || username,
      email: cleanEmail,
      isEmailVerified: true,
      createdAt: new Date().toISOString(),
    };

    localStorage.setItem(this.AUTH_KEY, JSON.stringify(localProfile));
    localStorage.setItem(this.TOKEN_KEY, 'local_dev_token_' + Date.now());

    this.currentUserSignal.set(localProfile);
    this.commitmentStore.loadForUser(localProfile.id);
    return localProfile;
  }

  async resendVerificationCode(
    email: string,
  ): Promise<{ success: boolean; message: string; previewCode?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    try {
      const payload = { email: cleanEmail };
      return await firstValueFrom(
        this.http.post<{ success: boolean; message: string; previewCode?: string }>(
          `${this.API_URL}/resend-verification`,
          payload,
        ),
      );
    } catch (err: any) {
      if (this.isNetworkError(err)) {
        const localUsers = this.getLocalRegisteredUsers();
        if (localUsers.find((u) => u.email === cleanEmail)) {
          return {
            success: true,
            message: 'Demo Mode: Verification code 123456 auto-filled.',
            previewCode: '123456',
          };
        }
        throw new Error(
          'Unable to connect to the server. Please check your network connection or VPN.',
        );
      }
      const message =
        err?.error?.message ||
        (Array.isArray(err?.error?.message) ? err.error.message[0] : null) ||
        err?.message ||
        'Failed to resend verification code.';
      throw new Error(message);
    }
  }

  /**
   * Publish a remote identity only after both session writes succeed.
   */
  private signInAttempt = 0;

  private activateRemoteSession(response: AuthResponse, attempt: number): UserProfile {
    if (attempt !== this.signInAttempt) {
      throw new Error('Sign-in was superseded. Please try again if needed.');
    }
    const { user, accessToken } = response ?? {};
    if (
      typeof user?.id !== 'string' ||
      !user.id.trim() ||
      typeof accessToken !== 'string' ||
      !accessToken.trim()
    ) {
      throw new Error('Incomplete sign-in response. Please try again.');
    }

    const profile = JSON.stringify(user);
    const previousToken = this.getToken();
    localStorage.setItem(this.TOKEN_KEY, accessToken);
    try {
      localStorage.setItem(this.AUTH_KEY, profile);
    } catch (error) {
      // A rejected storage write leaves the previous profile intact.
      if (previousToken === null) localStorage.removeItem(this.TOKEN_KEY);
      else localStorage.setItem(this.TOKEN_KEY, previousToken);
      throw error;
    }

    this.currentUserSignal.set(user);
    this.commitmentStore.loadForUser(user.id);
    void this.commitmentStore.syncWithBackend();
    return user;
  }

  async googleLogin(idToken: string): Promise<UserProfile> {
    const attempt = ++this.signInAttempt;
    try {
      const res = await firstValueFrom(
        this.http.post<AuthResponse>(`${this.API_URL}/google`, {
          idToken,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        }),
      );

      return this.activateRemoteSession(res, attempt);
    } catch (err: any) {
      if (this.isNetworkError(err)) {
        throw new Error(
          'Unable to connect to the server. Please check your network connection or VPN.',
        );
      }

      const message =
        err?.error?.message ||
        (Array.isArray(err?.error?.message) ? err.error.message[0] : null) ||
        err?.message ||
        'Google sign-in failed. Please try again.';
      throw new Error(message);
    }
  }

  /**
   * Mock Google sign-in for offline testing.
   */
  googleLoginOffline(email = 'tester@gmail.com', name = 'Google Tester'): UserProfile {
    this.requireDemoEnvironment();
    const cleanEmail = email.trim().toLowerCase();
    const username = cleanEmail.split('@')[0];

    const localProfile: UserProfile = {
      id: `local_google_${username}`,
      username,
      name,
      email: cleanEmail,
      isEmailVerified: true,
      createdAt: new Date().toISOString(),
    };

    localStorage.setItem(this.AUTH_KEY, JSON.stringify(localProfile));
    localStorage.setItem(this.TOKEN_KEY, 'local_dev_token_' + Date.now());

    this.currentUserSignal.set(localProfile);
    this.commitmentStore.loadForUser(localProfile.id);
    return localProfile;
  }

  /**
   * Authenticates user credentials with email or username.
   */
  async login(identifier: string, password?: string): Promise<UserProfile> {
    const attempt = ++this.signInAttempt;
    const cleanId = identifier.trim().toLowerCase();

    try {
      const payload = {
        email: cleanId,
        password: password || '',
      };

      const res = await firstValueFrom(
        this.http.post<AuthResponse>(`${this.API_URL}/login`, payload),
      );

      return this.activateRemoteSession(res, attempt);
    } catch (err: any) {
      if (this.isNetworkError(err)) {
        throw new Error(
          'Unable to connect to the server. Please check your network connection or VPN.',
        );
      }

      const message =
        err?.error?.message ||
        (Array.isArray(err?.error?.message) ? err.error.message[0] : null) ||
        err?.message ||
        'Invalid email/username or password. Please try again.';
      throw new Error(message);
    }
  }

  /**
   * Explicitly signs into demo / offline mode account.
   */
  loginOffline(identifier: string): UserProfile {
    this.requireDemoEnvironment();
    const cleanId = identifier.trim().toLowerCase();
    const localUsers = this.getLocalRegisteredUsers();
    const found = localUsers.find((u) => u.email === cleanId || u.username === cleanId);
    const username = found?.username || cleanId.replace(/@.*$/, '').replace(/^@/, '');

    const localProfile: UserProfile = {
      id: found?.id || `local_user_${username}`,
      username,
      name: found?.name || username,
      email: found?.email || `${username}@example.com`,
      isEmailVerified: true,
      createdAt: new Date().toISOString(),
    };

    localStorage.setItem(this.AUTH_KEY, JSON.stringify(localProfile));
    localStorage.setItem(this.TOKEN_KEY, 'local_dev_token_' + Date.now());

    this.currentUserSignal.set(localProfile);
    this.commitmentStore.loadForUser(localProfile.id);
    return localProfile;
  }

  logout(): void {
    this.sessionError.set(null);
    this.signInAttempt++;
    this.commitmentStore.resetState();
    localStorage.removeItem(this.AUTH_KEY);
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem('mehrchain_data_v1');
    this.currentUserSignal.set(null);
    this.router.navigate(['/']);
  }

  async deleteAccount(): Promise<void> {
    const user = this.currentUserSignal();
    const token = this.getToken();

    if (environment.production && (!user || this.isLocalToken(token)))
      throw new Error('Please sign in before deleting your account.');
    if (token && !this.isLocalToken(token)) {
      try {
        await firstValueFrom(this.http.delete(`${this.API_URL}/account`));
      } catch (err: any) {
        console.error('[AuthService] Backend account deletion failed:', err);
        throw new Error('Account deletion failed. Please try again.');
      }
    }

    if (user) {
      this.commitmentStore.clearUserStorage(user.id);
      for (const key of [
        `mehrchain_chain_connections_${user.id}`,
        `mehrchain_chain_last_visit_${user.id}`,
        `mehrchain_mero_customization_v1_${user.id}`,
      ])
        localStorage.removeItem(key);
      localStorage.setItem(
        this.USERS_CACHE_KEY,
        JSON.stringify(this.getLocalRegisteredUsers().filter((u) => u.id !== user.id)),
      );
      localStorage.removeItem('mehrchain_mero_customization_v1');
    }
    this.signInAttempt++;
    this.commitmentStore.resetState();
    localStorage.removeItem(this.AUTH_KEY);
    localStorage.removeItem(this.TOKEN_KEY);
    // Other users' caches remain isolated.
    localStorage.removeItem('mehrchain_data_v1');
    this.currentUserSignal.set(null);
    this.router.navigate(['/']);
  }
}
