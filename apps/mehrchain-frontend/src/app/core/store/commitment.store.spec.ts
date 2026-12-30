import { environment } from '../../../environments/environment';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Commitment } from '@mehrchain/shared-data';
import { CommitmentStore, getUserStorageKey } from './commitment.store';

describe('CommitmentStore (@ngrx/signals)', () => {
  let store: CommitmentStore;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [CommitmentStore, provideHttpClient(), provideHttpClientTesting()],
    });

    store = TestBed.inject(CommitmentStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it.each(['late', 'lost', 'rejected'])('reconciles a %s check-in without replay', async (mode) => {
    localStorage.setItem('mehrchain_auth_token_v1', 'remote_jwt');
    store.loadForUser('owner');
    const calendar = (day: number) => ({
      timeZone: 'UTC',
      currentDayKey: '2026-12-' + day,
      serverNow: '2026-12-' + day + 'T12:00:00Z',
      nextDayAt: '2026-12-' + (day + 1) + 'T00:00:00Z',
    });
    const sync = async (day: number, count: number) => {
      const refresh = store.syncWithBackend();
      httpMock
        .expectOne((r) => r.url.endsWith('/commitments/sync'))
        .flush({
          calendar: calendar(day),
          commitments: [
            {
              id: 'walk',
              currentDay: count,
              currentStreak: count,
              isCompletedToday: day === 28 && count === 1,
              calendar: calendar(day),
            },
          ],
        });
      await refresh;
    };
    await sync(28, 0);
    const pending = store.completeCommitment('walk');
    expect(store.completeCommitment('walk')).toBe(pending);
    const write = httpMock.expectOne(
      (r) => r.method === 'PATCH' && r.url.endsWith('/walk/complete'),
    );
    expect(store.commitments()[0].isCompletedToday).toBe(false);
    if (mode === 'late') {
      await sync(29, 1);
      write.flush({
        id: 'walk',
        currentDay: 1,
        currentStreak: 1,
        isCompletedToday: true,
        calendar: calendar(28),
      });
      await pending;
      expect(store.calendar()?.currentDayKey).toBe('2026-12-29');
      expect(store.commitments()[0].isCompletedToday).toBe(false);
    } else {
      const failure = expect(pending).rejects.toBeTruthy();
      write.flush(null, { status: mode === 'lost' ? 504 : 500, statusText: 'Failure' });
      await failure;
      expect(store.commitments()[0].currentDay).toBe(0);
      await sync(28, mode === 'lost' ? 1 : 0);
      expect(store.commitments()[0].isCompletedToday).toBe(mode === 'lost');
    }
    expect(store.commitments()[0].currentStreak).toBe(mode === 'rejected' ? 0 : 1);
    store.resetState();
  });

  it('should initialize with empty state and no active user', () => {
    expect(store.commitments()).toEqual([]);
    expect(store.hasAnyCommitment()).toBe(false);
    expect(store.overallStreak()).toBe(0);
    expect(store.activeUserId()).toBeNull();
  });

  it('should load habits from isolated local cache when user logs in', () => {
    const userA_Id = 'user-alpha';
    const mockHabits: Commitment[] = [
      {
        id: 'c1',
        title: 'Morning Yoga',
        totalDays: 21,
        currentDay: 5,
        currentStreak: 5,
        isCompletedToday: true,
        category: 'health',
        startDate: new Date().toISOString(),
      },
    ];

    localStorage.setItem(getUserStorageKey(userA_Id), JSON.stringify(mockHabits));

    store.loadForUser(userA_Id);

    expect(store.activeUserId()).toBe(userA_Id);
    expect(store.commitments().length).toBe(1);
    expect(store.commitments()[0].title).toBe('Morning Yoga');
    expect(store.hasAnyCommitment()).toBe(true);
    expect(store.overallStreak()).toBe(5);
  });

  it('should completely purge in-memory state on resetState() without deleting local cache', () => {
    const userA_Id = 'user-alpha';
    const mockHabits: Commitment[] = [
      {
        id: 'c1',
        title: 'Morning Yoga',
        totalDays: 21,
        currentDay: 5,
        currentStreak: 5,
        isCompletedToday: true,
        category: 'health',
        startDate: new Date().toISOString(),
      },
    ];

    localStorage.setItem(getUserStorageKey(userA_Id), JSON.stringify(mockHabits));
    store.loadForUser(userA_Id);

    expect(store.commitments().length).toBe(1);

    // Act: User logs out
    store.resetState();

    // In-memory state must be empty
    expect(store.commitments()).toEqual([]);
    expect(store.archivedCommitments()).toEqual([]);
    expect(store.activeUserId()).toBeNull();
    expect(store.hasAnyCommitment()).toBe(false);

    // User A's local storage must remain for offline resilience
    const cached = localStorage.getItem(getUserStorageKey(userA_Id));
    expect(cached).not.toBeNull();
    expect(JSON.parse(cached!).length).toBe(1);
  });

  it('should ensure User B sees NO habits from User A (Cross-User Isolation)', () => {
    const userA_Id = 'user-alpha';
    const userB_Id = 'user-beta';

    // Step 1: User A logs in and has habits
    const userAHabits: Commitment[] = [
      {
        id: 'c1',
        title: 'Habit of User A',
        totalDays: 21,
        currentDay: 3,
        currentStreak: 3,
        isCompletedToday: false,
        category: 'growth',
        startDate: new Date().toISOString(),
      },
    ];
    localStorage.setItem(getUserStorageKey(userA_Id), JSON.stringify(userAHabits));
    store.loadForUser(userA_Id);
    expect(store.commitments()[0].title).toBe('Habit of User A');

    // Step 2: User A logs out
    store.resetState();
    expect(store.commitments()).toEqual([]);

    // Step 3: User B logs in (has no habits yet)
    store.loadForUser(userB_Id);
    expect(store.activeUserId()).toBe(userB_Id);
    expect(store.commitments()).toEqual([]);
    expect(store.hasAnyCommitment()).toBe(false);
  });

  it('should permanently erase user storage on clearUserStorage', () => {
    const userId = 'user-to-delete';
    localStorage.setItem(getUserStorageKey(userId), JSON.stringify([{ id: 'c99' }]));

    store.clearUserStorage(userId);

    expect(localStorage.getItem(getUserStorageKey(userId))).toBeNull();
  });

  it('should preserve and isolate archived habits per user in offline storage', () => {
    const userId = 'user-archived-test';
    const mockArchived: Commitment[] = [
      {
        id: 'c-arch-1',
        title: 'Old Archived Habit',
        totalDays: 21,
        currentDay: 21,
        currentStreak: 21,
        isCompletedToday: true,
        category: 'growth',
        isArchived: true,
        startDate: new Date().toISOString(),
      },
    ];

    localStorage.setItem(`mehrchain_archived_commitments_${userId}`, JSON.stringify(mockArchived));

    store.loadForUser(userId);

    expect(store.archivedCommitments().length).toBe(1);
    expect(store.archivedCommitments()[0].title).toBe('Old Archived Habit');
  });

  it('should safely add and remove habits in offline mode with mock token without throwing', async () => {
    localStorage.setItem('mehrchain_auth_token_v1', 'local_jwt_token_123456');
    store.loadForUser('offline-user');

    const added = await store.addCommitment({
      title: 'Offline Meditation',
      category: 'health',
      totalDays: 21,
    });

    expect(added.title).toBe('Offline Meditation');
    expect(store.commitments().some((c) => c.title === 'Offline Meditation')).toBe(true);

    await store.removeCommitment(added.id);
    expect(store.commitments().some((c) => c.id === added.id)).toBe(false);
    expect(store.archivedCommitments().some((c) => c.id === added.id)).toBe(true);
  });

  it('does not fabricate a saved habit when the API fails', async () => {
    store.loadForUser('user-a');
    localStorage.setItem('mehrchain_auth_token_v1', 'remote_jwt');
    const pending = store.addCommitment({ title: 'API habit', category: 'health', isPublic: true });
    const rejected = expect(pending).rejects.toBeTruthy();
    expect(store.commitments()).toEqual([]);
    const req = httpMock.expectOne('http://localhost:3000/api/commitments');
    expect(req.request.body.isPublic).toBe(true);
    req.flush({}, { status: 500, statusText: 'Failure' });
    await rejected;
    expect(store.commitments()).toEqual([]);
  });
  it('rejects a late save response after switching accounts', async () => {
    store.loadForUser('user-a');
    localStorage.setItem('mehrchain_auth_token_v1', 'remote_jwt_a');
    const pending = store.addCommitment({ title: 'User A habit', category: 'health' });
    const rejected = expect(pending).rejects.toThrow('session changed');
    const req = httpMock.expectOne('http://localhost:3000/api/commitments');
    store.loadForUser('user-b');
    localStorage.setItem('mehrchain_auth_token_v1', 'remote_jwt_b');
    req.flush({ id: 'habit-a', title: 'User A habit' });
    await rejected;
    expect(store.commitments()).toEqual([]);
  });
  it('production refuses local tokens for writes', async () => {
    const previous = environment.production;
    environment.production = true;
    try {
      localStorage.setItem('mehrchain_auth_token_v1', 'local_demo');
      await expect(store.addCommitment({ title: 'Fake', category: 'health' })).rejects.toThrow(
        'sign in',
      );
      expect(store.commitments()).toEqual([]);
    } finally {
      environment.production = previous;
    }
  });

  it('does not overwrite a confirmed new habit with an older refresh response', async () => {
    store.loadForUser('user-a');
    localStorage.setItem('mehrchain_auth_token_v1', 'remote_jwt');
    const refresh = store.syncWithBackend();
    const read = httpMock.expectOne('http://localhost:3000/api/commitments/sync?ngsw-bypass=true');
    const create = store.addCommitment({ title: 'New habit', category: 'health' });
    httpMock
      .expectOne('http://localhost:3000/api/commitments')
      .flush({ id: 'saved-id', title: 'New habit' });
    await create;
    read.flush({
      commitments: [],
      calendar: {
        timeZone: 'UTC',
        currentDayKey: '2026-10-17',
        serverNow: '2026-10-17T12:00:00.000Z',
        nextDayAt: '2026-10-18T00:00:00.000Z',
      },
    });
    await refresh;
    expect(store.commitments().map((c) => c.id)).toEqual(['saved-id']);
  });

  it('applies automatic archive to active and archive collections together', async () => {
    const archived = {
      id: 'old',
      title: 'Read',
      currentDay: 12,
      currentStreak: 0,
      totalDays: -1,
      isCompletedToday: false,
      isArchived: true,
      category: 'growth',
      startDate: '2026-10-01T00:00:00Z',
      history: ['2026-10-12'],
    };
    store.loadForUser('owner');
    localStorage.setItem('mehrchain_auth_token_v1', 'remote_jwt');
    const refresh = store.syncWithBackend();
    httpMock.expectOne('http://localhost:3000/api/commitments/sync?ngsw-bypass=true').flush({
      commitments: [],
      archivedCommitments: [archived],
      calendar: {
        timeZone: 'UTC',
        currentDayKey: '2026-10-15',
        serverNow: '2026-10-15T00:00:00Z',
        nextDayAt: '2026-10-16T00:00:00Z',
      },
    });
    await refresh;
    expect(store.commitments()).toEqual([]);
    expect(store.archivedCommitments()).toEqual([archived]);
  });
});
