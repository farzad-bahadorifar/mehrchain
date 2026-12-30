import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { CommitmentStore } from '../store/commitment.store';

describe('AuthService (Frontend)', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let mockCommitmentStore: {
    loadForUser: ReturnType<typeof vi.fn>;
    syncWithBackend: ReturnType<typeof vi.fn>;
    resetState: ReturnType<typeof vi.fn>;
    clearUserStorage: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    localStorage.clear();
    mockCommitmentStore = {
      loadForUser: vi.fn(),
      syncWithBackend: vi.fn().mockResolvedValue(undefined),
      resetState: vi.fn(),
      clearUserStorage: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: CommitmentStore, useValue: mockCommitmentStore },
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it.each([{}, { id: '   ' }, { id: 1 }])(
    'keeps a malformed restore retryable: %j',
    async (bad) => {
      await service.ready;
      const cached = JSON.stringify({ id: 'owner' });
      localStorage.setItem('mehrchain_auth_user_v1', cached);
      localStorage.setItem('mehrchain_auth_token_v1', 'remote-owner');
      const restore = service.retrySession();
      await Promise.resolve();
      httpMock.expectOne((r) => r.url.endsWith('/auth/me')).flush(bad);
      await restore;
      expect(service.currentUser()).toBeNull();
      expect(localStorage.getItem('mehrchain_auth_user_v1')).toBe(cached);
      expect(service.getToken()).toBe('remote-owner');
      expect(mockCommitmentStore.loadForUser).not.toHaveBeenCalled();
      expect(mockCommitmentStore.syncWithBackend).not.toHaveBeenCalled();
      expect(service.sessionError()).toContain('Could not verify');
      const retry = service.retrySession();
      await Promise.resolve();
      httpMock.expectOne((r) => r.url.endsWith('/auth/me')).flush({ id: 'owner' });
      await retry;
      expect(service.currentUser()?.id).toBe('owner');
    },
  );

  it('rejects a late login after logout', async () => {
    await service.ready;
    const login = service.login('first', 'fixture');
    const first = httpMock.expectOne((r) => r.url.endsWith('/auth/login'));
    service.logout();
    first.flush({ user: { id: 'first' }, accessToken: 'remote-first' });
    await expect(login).rejects.toThrow();
    expect(service.currentUser()).toBeNull();
    expect(service.getToken()).toBeNull();
    expect(mockCommitmentStore.loadForUser).not.toHaveBeenCalled();
  });

  it('keeps the newer account when the older login returns last', async () => {
    await service.ready;
    const login = service.login('first', 'fixture');
    const first = httpMock.expectOne((r) => r.url.endsWith('/auth/login'));
    const newer = service.login('second', 'fixture');
    httpMock
      .expectOne((r) => r.url.endsWith('/auth/login'))
      .flush({ user: { id: 'second' }, accessToken: 'remote-second' });
    await newer;
    first.flush({ user: { id: 'first' }, accessToken: 'remote-first' });
    await expect(login).rejects.toThrow();
    expect(service.currentUser()?.id).toBe('second');
    expect(service.getToken()).toBe('remote-second');
    expect(mockCommitmentStore.loadForUser).toHaveBeenCalledTimes(1);
  });

  it('should initialize with no user if storage is empty', () => {
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('shares session recovery and preserves credentials on a temporary failure', async () => {
    await service.ready;
    localStorage.setItem('mehrchain_auth_user_v1', JSON.stringify({ id: 'owner' }));
    localStorage.setItem('mehrchain_auth_token_v1', 'remote-owner');
    const recovery = service.retrySession();
    expect(service.retrySession()).toBe(recovery);
    await Promise.resolve();
    httpMock
      .expectOne((r) => r.url.endsWith('/auth/me'))
      .flush(null, {
        status: 503,
        statusText: 'Unavailable',
      });
    await recovery;
    expect(service.getToken()).toBe('remote-owner');
    expect(service.isAuthenticated()).toBe(false);
    expect(service.sessionError()).toContain('HTTP 503');
    expect(service.sessionLoading()).toBe(false);
    const retry = service.retrySession();
    await Promise.resolve();
    httpMock.expectOne((r) => r.url.endsWith('/auth/me')).flush({ id: 'owner' });
    await retry;
    expect(service.currentUser()?.id).toBe('owner');
    expect(service.sessionError()).toBeNull();
  });

  it.each([401, 403, 502, 504])(
    'reports HTTP %s without trusting a cached session',
    async (status) => {
      await service.ready;
      localStorage.setItem('mehrchain_auth_user_v1', JSON.stringify({ id: 'cached' }));
      localStorage.setItem('mehrchain_auth_token_v1', 'remote-token');
      const restore = service.retrySession();
      await Promise.resolve();
      httpMock
        .expectOne((request) => request.url.endsWith('/auth/me'))
        .flush({ message: 'private upstream details' }, { status, statusText: 'Failure' });
      await restore;
      expect(service.sessionError()).toContain(`HTTP ${status}`);
      expect(service.sessionError()).not.toContain('private');
      expect(service.isAuthenticated()).toBe(false);
      expect(service.getToken()).toBe(status < 500 ? null : 'remote-token');
      expect(mockCommitmentStore.loadForUser).not.toHaveBeenCalled();
    },
  );

  it.each(['network', 'deadline'])(
    'distinguishes %s failure and keeps retry possible',
    async (failure) => {
      await service.ready;
      vi.useFakeTimers();
      try {
        localStorage.setItem('mehrchain_auth_user_v1', JSON.stringify({ id: 'cached' }));
        localStorage.setItem('mehrchain_auth_token_v1', 'remote-token');
        const restore = service.retrySession();
        await Promise.resolve();
        const request = httpMock.expectOne((entry) => entry.url.endsWith('/auth/me'));
        if (failure === 'network') request.error(new ProgressEvent('error'));
        else await vi.advanceTimersByTimeAsync(90_000);
        await restore;
        expect(service.sessionError()).toContain(
          failure === 'network' ? 'Network unavailable' : 'timed out',
        );
        expect(service.getToken()).toBe('remote-token');
        expect(service.isAuthenticated()).toBe(false);
        expect(service.sessionLoading()).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('finishes confirmed login without waiting for the habits request', async () => {
    mockCommitmentStore.syncWithBackend.mockReturnValue(new Promise<void>(() => {}));
    const login = service.login('owner', 'password');
    httpMock
      .expectOne((r) => r.url.endsWith('/auth/login'))
      .flush({
        user: { id: 'owner' },
        accessToken: 'remote-owner',
      });
    expect((await login).id).toBe('owner');
    expect(mockCommitmentStore.syncWithBackend).toHaveBeenCalledTimes(1);
  });

  it('reopens the exact guarded invite after authentication without accepting it', () => {
    const router = TestBed.inject(Router);
    const target = '/chain?invite=abc%2B123';
    vi.spyOn(router, 'url', 'get').mockReturnValue('/?returnUrl=' + encodeURIComponent(target));
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    expect(service.pendingInviteReturnUrl()).toBe(target);
    service.navigateAfterLogin();
    expect(navigate).toHaveBeenCalledWith(target);
  });

  it('does not continue to external or non-invite return targets', () => {
    const router = TestBed.inject(Router);
    const url = vi.spyOn(router, 'url', 'get');
    for (const target of [
      'https://example.com/chain?invite=x',
      '//example.com',
      '/chain?other=x',
      '/profile',
    ]) {
      url.mockReturnValue('/?returnUrl=' + encodeURIComponent(target));
      expect(service.pendingInviteReturnUrl()).toBeNull();
    }
  });

  it('should call register endpoint and return verification status with previewCode', async () => {
    const registerPromise = service.register('Farzad', 'farzad@example.com', 'pass123');

    const req = httpMock.expectOne('http://localhost:3000/api/auth/register');
    expect(req.request.method).toBe('POST');
    req.flush({
      requiresVerification: true,
      email: 'farzad@example.com',
      message: 'Verification code sent to your email address.',
      previewCode: '654321',
    });

    const res = await registerPromise;
    expect(res.requiresVerification).toBe(true);
    expect(res.email).toBe('farzad@example.com');
    expect(res.previewCode).toBe('654321');
  });

  it('should resend verification code and return previewCode', async () => {
    const resendPromise = service.resendVerificationCode('farzad@example.com');

    const req = httpMock.expectOne('http://localhost:3000/api/auth/resend-verification');
    expect(req.request.method).toBe('POST');
    req.flush({
      success: true,
      message: 'A new verification code has been sent.',
      previewCode: '987654',
    });

    const res = await resendPromise;
    expect(res.success).toBe(true);
    expect(res.previewCode).toBe('987654');
  });

  it('should verify email code and save JWT token to localStorage', async () => {
    const mockUser = {
      id: 'user-1',
      name: 'Farzad',
      email: 'farzad@example.com',
      createdAt: new Date().toISOString(),
    };

    const verifyPromise = service.verifyEmail('farzad@example.com', '123456');

    const req = httpMock.expectOne('http://localhost:3000/api/auth/verify-email');
    expect(req.request.method).toBe('POST');
    req.flush({
      user: mockUser,
      accessToken: 'test_token_xyz',
    });

    const user = await verifyPromise;
    expect(user.email).toBe('farzad@example.com');
    expect(service.currentUser()?.email).toBe('farzad@example.com');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.getToken()).toBe('test_token_xyz');
    expect(mockCommitmentStore.loadForUser).toHaveBeenCalledWith('user-1');
  });

  it('should login user and set authentication state', async () => {
    const mockUser = {
      id: 'user-1',
      name: 'Farzad',
      email: 'farzad@example.com',
      createdAt: new Date().toISOString(),
    };

    const loginPromise = service.login('farzad@example.com', 'pass123');

    const req = httpMock.expectOne('http://localhost:3000/api/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush({
      user: mockUser,
      accessToken: 'login_token_xyz',
    });

    const user = await loginPromise;
    expect(user.id).toBe('user-1');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.getToken()).toBe('login_token_xyz');
    expect(mockCommitmentStore.loadForUser).toHaveBeenCalledWith('user-1');
  });

  it('should logout and clear local storage and signals', () => {
    localStorage.setItem('mehrchain_auth_user_v1', JSON.stringify({ id: 'u1' }));
    localStorage.setItem('mehrchain_auth_token_v1', 'some_token');

    service.logout();

    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.getToken()).toBeNull();
    expect(mockCommitmentStore.resetState).toHaveBeenCalled();
  });

  it('should throw error when email verification fails with 400 bad request', async () => {
    const verifyPromise = service.verifyEmail('farzad@example.com', '999999');

    const req = httpMock.expectOne('http://localhost:3000/api/auth/verify-email');
    req.flush(
      { message: 'Invalid or expired verification code' },
      { status: 400, statusText: 'Bad Request' },
    );

    await expect(verifyPromise).rejects.toThrow('Invalid or expired verification code');
    expect(service.isAuthenticated()).toBe(false);
  });

  it('should throw connection error on login when backend is unreachable (status 0)', async () => {
    const loginPromise = service.login('farzad@example.com', 'pass123');

    const req = httpMock.expectOne('http://localhost:3000/api/auth/login');
    req.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

    await expect(loginPromise).rejects.toThrow('Unable to connect to the server');
    expect(service.isAuthenticated()).toBe(false);
  });

  it('should clear only the deleted user cache on deleteAccount', async () => {
    localStorage.setItem('mehrchain_auth_user_v1', JSON.stringify({ id: 'user-1' }));
    localStorage.setItem('mehrchain_auth_token_v1', 'remote_token_123');
    localStorage.setItem(
      'mehrchain_registered_users_cache_v1',
      JSON.stringify([
        { id: 'user-1', email: 'farzad@example.com' },
        { id: 'user-2', email: 'other@example.com' },
      ]),
    );
    (service as any).currentUserSignal.set({ id: 'user-1', email: 'farzad@example.com' });

    const deletePromise = service.deleteAccount();

    const req = httpMock.expectOne('http://localhost:3000/api/auth/account');
    expect(req.request.method).toBe('DELETE');
    req.flush({ success: true });

    await deletePromise;

    expect(JSON.parse(localStorage.getItem('mehrchain_registered_users_cache_v1')!)).toEqual([
      { id: 'user-2', email: 'other@example.com' },
    ]);
    expect(localStorage.getItem('mehrchain_auth_user_v1')).toBeNull();
    expect(service.currentUser()).toBeNull();
  });

  it('should not clear local state and should throw error when backend account deletion fails', async () => {
    localStorage.setItem('mehrchain_auth_user_v1', JSON.stringify({ id: 'user-1' }));
    localStorage.setItem('mehrchain_auth_token_v1', 'remote_token_123');
    localStorage.setItem(
      'mehrchain_registered_users_cache_v1',
      JSON.stringify([{ email: 'farzad@example.com' }]),
    );

    const deletePromise = service.deleteAccount();

    const req = httpMock.expectOne('http://localhost:3000/api/auth/account');
    expect(req.request.method).toBe('DELETE');
    req.flush({ message: 'Internal Server Error' }, { status: 500, statusText: 'Server Error' });

    await expect(deletePromise).rejects.toThrow('Account deletion failed. Please try again.');

    expect(localStorage.getItem('mehrchain_registered_users_cache_v1')).not.toBeNull();
    expect(localStorage.getItem('mehrchain_auth_user_v1')).not.toBeNull();
    expect(localStorage.getItem('mehrchain_auth_token_v1')).toBe('remote_token_123');
  });

  it('should accurately detect local dev/mock tokens vs remote JWT tokens', () => {
    expect(service.isLocalToken('local_jwt_token_12345')).toBe(true);
    expect(service.isLocalToken('local_dev_token_12345')).toBe(true);
    expect(service.isLocalToken('mock_token')).toBe(true);
    expect(service.isLocalToken(null)).toBe(true);
    expect(service.isLocalToken('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...')).toBe(false);
  });

  it('should call googleLogin endpoint with idToken and save session', async () => {
    const mockUser = {
      id: 'google-user-1',
      name: 'Google User',
      email: 'tester@gmail.com',
      createdAt: new Date().toISOString(),
    };

    const googlePromise = service.googleLogin('sample_google_id_token');

    const req = httpMock.expectOne('http://localhost:3000/api/auth/google');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      idToken: 'sample_google_id_token',
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    });
    req.flush({
      user: mockUser,
      accessToken: 'google_jwt_token_xyz',
    });

    const user = await googlePromise;
    expect(user.email).toBe('tester@gmail.com');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.getToken()).toBe('google_jwt_token_xyz');
  });

  it('rejects a cached remote identity when server session validation returns 401', async () => {
    localStorage.setItem('mehrchain_auth_user_v1', JSON.stringify({ id: 'cached-user' }));
    localStorage.setItem('mehrchain_auth_token_v1', 'expired_remote_token');
    const resume = (service as any).loadPersistedSession();
    expect(service.isAuthenticated()).toBe(false);
    await Promise.resolve();
    httpMock
      .expectOne('http://localhost:3000/api/auth/me?ngsw-bypass=true')
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    await resume;
    expect(service.isAuthenticated()).toBe(false);
    expect(service.getToken()).toBeNull();
    expect(mockCommitmentStore.loadForUser).not.toHaveBeenCalled();
  });
  it.each([401, 403, 503])('keeps login anonymous after HTTP %i', async (status) => {
    const login = service.login('account@example.invalid');
    httpMock
      .expectOne((r) => r.url.endsWith('/auth/login'))
      .flush(null, { status, statusText: 'Rejected' });
    await expect(login).rejects.toThrow();
    expect(service.getToken()).toBeNull();
    expect(service.currentUser()).toBeNull();
    expect(mockCommitmentStore.loadForUser).not.toHaveBeenCalled();
  });

  it.each([{ user: { id: 'B' } }, { user: {}, accessToken: 'remote' }])(
    'rejects an incomplete session before loading any account',
    async (body) => {
      const login = service.login('account@example.invalid');
      httpMock.expectOne((r) => r.url.endsWith('/auth/login')).flush(body);
      await expect(login).rejects.toThrow();
      expect(service.getToken()).toBeNull();
      expect(service.currentUser()).toBeNull();
      expect(mockCommitmentStore.loadForUser).not.toHaveBeenCalled();
    },
  );

  it.each(['user', 'token'])('rolls back a rejected %s write', async (field) => {
    const write = Storage.prototype.setItem;
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key,
      value,
    ) {
      if (key === 'mehrchain_auth_' + field + '_v1')
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      write.call(this, key, value);
    });
    try {
      const login = service.googleLogin('fixture');
      httpMock
        .expectOne((r) => r.url.endsWith('/auth/google'))
        .flush({ user: { id: 'B' }, accessToken: 'remote' });
      await expect(login).rejects.toThrow();
      expect(localStorage.getItem('mehrchain_auth_user_v1')).toBeNull();
      expect(service.getToken()).toBeNull();
      expect(service.currentUser()).toBeNull();
      expect(mockCommitmentStore.loadForUser).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it('restores only the server identity and ignores a late profile after logout', async () => {
    await service.ready;
    localStorage.setItem('mehrchain_auth_user_v1', JSON.stringify({ id: 'A' }));
    localStorage.setItem('mehrchain_auth_token_v1', 'remote');
    const restore = service.retrySession();
    await Promise.resolve();
    expect(service.currentUser()).toBeNull();
    const profile = httpMock.expectOne((r) => r.url.endsWith('/auth/me'));
    service.logout();
    profile.flush({ id: 'A' });
    await restore;
    expect(service.currentUser()).toBeNull();
    expect(service.getToken()).toBeNull();
    expect(mockCommitmentStore.loadForUser).not.toHaveBeenCalled();
  });

  it('uses the validated profile instead of showing the previous account', async () => {
    await service.ready;
    localStorage.setItem('mehrchain_auth_user_v1', JSON.stringify({ id: 'A' }));
    localStorage.setItem('mehrchain_auth_token_v1', 'remote');
    const restore = service.retrySession();
    await Promise.resolve();
    expect(service.currentUser()).toBeNull();
    httpMock.expectOne((r) => r.url.endsWith('/auth/me')).flush({ id: 'B' });
    await restore;
    expect(service.currentUser()?.id).toBe('B');
    expect(mockCommitmentStore.loadForUser.mock.calls).toEqual([['B']]);
  });
});
