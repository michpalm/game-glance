import { describe, expect, it, vi } from 'vitest';
import { createCache, createOverrides, TTL } from '../../src/data/cache';
import { createHltbLookup, HLTB_NO_MATCH, hltbCacheKey, HltbGame, parseStat } from '../../src/data/hltb';
import { memoryKv } from '../../src/data/kv';

const STATS = { mainStat: '51.7', mainPlusStat: '103.8', completeStat: '--', allStylesStat: '80.0', gameId: 10270, lastUpdatedAt: new Date() };
const W3: HltbGame = { appId: 292030, name: 'The Witcher 3: Wild Hunt – Game of the Year Edition', isShortcut: false };

function setup(fetchStats: ReturnType<typeof vi.fn>, reachable = true) {
    const kv = memoryKv();
    const cache = createCache(kv);
    const overrides = createOverrides(kv);
    const isReachable = vi.fn(async () => reachable);
    const lookup = createHltbLookup({ fetchStats, isReachable, cache, overrides });
    return { lookup, cache, overrides, isReachable };
}

describe('parseStat', () => {
    it('parses hours and treats -- as missing', () => {
        expect(parseStat('51.7')).toBe(51.7);
        expect(parseStat('--')).toBeNull();
        expect(parseStat('0.0')).toBeNull();
        expect(parseStat(undefined)).toBeNull();
    });
});

describe('hltbCacheKey', () => {
    it('pins the cache key format shared by the lookup and Spotlight Home', () => {
        expect(hltbCacheKey(292030, null)).toBe('hltb:292030:auto');
        expect(hltbCacheKey(292030, 999)).toBe('hltb:292030:999');
    });
});

describe('createHltbLookup', () => {
    it('writes found results under hltbCacheKey', async () => {
        const fetchStats = vi.fn(async () => STATS);
        const { lookup, cache, overrides } = setup(fetchStats);
        await lookup(W3);
        expect(await cache.get<{ status: string }>(hltbCacheKey(292030, null))).toMatchObject({ status: 'found' });
        await overrides.set(292030, 999);
        await lookup(W3);
        expect(await cache.get<{ status: string }>(hltbCacheKey(292030, 999))).toMatchObject({ status: 'found' });
    });
    it('returns parsed times and passes the Steam app id', async () => {
        const fetchStats = vi.fn(async () => STATS);
        const { lookup } = setup(fetchStats);
        expect(await lookup(W3)).toEqual({ status: 'found', gameId: 10270, times: { main: 51.7, mainExtras: 103.8, completionist: null }, rating: null });
        expect(fetchStats).toHaveBeenCalledWith(W3.name, 292030);
    });
    it('does not pass an app id for shortcuts', async () => {
        const fetchStats = vi.fn(async () => STATS);
        const { lookup } = setup(fetchStats);
        await lookup({ appId: 3123456789, name: 'Hades', isShortcut: true });
        expect(fetchStats).toHaveBeenCalledWith('Hades', undefined);
    });
    it('retries once with the cleaned title', async () => {
        const fetchStats = vi.fn().mockResolvedValueOnce(HLTB_NO_MATCH).mockResolvedValueOnce(STATS);
        const { lookup } = setup(fetchStats);
        expect((await lookup(W3)).status).toBe('found');
        expect(fetchStats).toHaveBeenNthCalledWith(2, 'The Witcher 3: Wild Hunt', 292030);
    });
    it('uses the override id and skips the retry', async () => {
        const fetchStats = vi.fn(async () => STATS);
        const { lookup, overrides } = setup(fetchStats);
        await overrides.set(292030, 999);
        await lookup(W3);
        expect(fetchStats).toHaveBeenCalledTimes(1);
        expect(fetchStats).toHaveBeenCalledWith(W3.name, 292030, 999);
    });
    it('caches found results', async () => {
        const fetchStats = vi.fn(async () => STATS);
        const { lookup } = setup(fetchStats);
        await lookup(W3);
        await lookup(W3);
        expect(fetchStats).toHaveBeenCalledTimes(1);
    });
    it('reports notFound when HowLongToBeat answered with no match, and caches it', async () => {
        const fetchStats = vi.fn(async () => HLTB_NO_MATCH);
        const { lookup } = setup(fetchStats, true);
        expect(await lookup(W3)).toEqual({ status: 'notFound' });
        await lookup(W3);
        expect(fetchStats).toHaveBeenCalledTimes(2);
    });
    it('reports unavailable when HLTB is unreachable, and does not cache it', async () => {
        const fetchStats = vi.fn(async () => null);
        const { lookup } = setup(fetchStats, false);
        expect(await lookup(W3)).toEqual({ status: 'unavailable' });
        await lookup(W3);
        expect(fetchStats).toHaveBeenCalledTimes(2); // a failed search is not retried with the cleaned title (#114)
    });
});

describe('createHltbLookup with a failing backend', () => {
    it('still returns a found result when cache reads and writes fail', async () => {
        const failing = {
            get: vi.fn(async () => { throw new Error('backend not ready'); }),
            put: vi.fn(async () => { throw new Error('disk full'); }),
            clear: vi.fn(),
        };
        const overrides = { get: vi.fn(async () => { throw new Error('backend not ready'); }) };
        const fetchStats = vi.fn(async () => STATS);
        const lookup = createHltbLookup({ fetchStats, isReachable: async () => true, cache: failing, overrides });
        expect(await lookup(W3)).toMatchObject({ status: 'found', gameId: 10270 });
        expect(fetchStats).toHaveBeenCalledWith(W3.name, 292030);
    });
});

describe('createHltbLookup with an override that finds nothing', () => {
    it('reports which override id was not found', async () => {
        const fetchStats = vi.fn(async () => HLTB_NO_MATCH);
        const { lookup, overrides } = setup(fetchStats, true);
        await overrides.set(292030, 292030);
        expect(await lookup(W3)).toEqual({ status: 'notFound', overrideId: 292030 });
    });
});

const DAY = 86_400_000;
const NEWER = { ...STATS, mainStat: '50.0' };

function clocked(fetchStats: ReturnType<typeof vi.fn>, reachable = true) {
    const clock = { t: 1_000_000 };
    const kv = memoryKv();
    const cache = createCache(kv, () => clock.t);
    const overrides = createOverrides(kv);
    const lookup = createHltbLookup({ fetchStats, isReachable: async () => reachable, cache, overrides, now: () => clock.t });
    return { lookup, clock };
}

describe('createHltbLookup keeps found times', () => {
    it('still serves found times long after a week, without fetching again', async () => {
        const fetchStats = vi.fn(async () => STATS);
        const { lookup, clock } = clocked(fetchStats);
        await lookup(W3);
        clock.t += 29 * DAY;
        expect(await lookup(W3)).toEqual({ status: 'found', gameId: 10270, times: { main: 51.7, mainExtras: 103.8, completionist: null }, rating: null });
        expect(fetchStats).toHaveBeenCalledTimes(1);
    });
    it('shows month-old times right away and refreshes them in the background', async () => {
        const fetchStats = vi.fn().mockResolvedValueOnce(STATS).mockResolvedValue(NEWER);
        const { lookup, clock } = clocked(fetchStats);
        await lookup(W3);
        clock.t += 31 * DAY;
        expect(await lookup(W3)).toMatchObject({ status: 'found', times: { main: 51.7 } });
        await vi.waitFor(() => expect(fetchStats).toHaveBeenCalledTimes(2));
        await vi.waitFor(async () => expect(await lookup(W3)).toMatchObject({ times: { main: 50 } }));
    });
    it('refreshes a stale game only once, however often the page opens', async () => {
        const fetchStats = vi.fn().mockResolvedValueOnce(STATS).mockResolvedValue(NEWER);
        const { lookup, clock } = clocked(fetchStats);
        await lookup(W3);
        clock.t += 31 * DAY;
        await Promise.all([lookup(W3), lookup(W3), lookup(W3)]);
        await vi.waitFor(() => expect(fetchStats).toHaveBeenCalledTimes(2));
        await new Promise((r) => setTimeout(r, 0));
        expect(fetchStats).toHaveBeenCalledTimes(2);
    });
    it('keeps the old times when a refresh finds nothing or HowLongToBeat is unreachable', async () => {
        for (const reachable of [true, false]) {
            const fetchStats = vi.fn().mockResolvedValueOnce(STATS).mockResolvedValue(null);
            const { lookup, clock } = clocked(fetchStats, reachable);
            await lookup(W3);
            clock.t += 31 * DAY;
            await lookup(W3);
            await vi.waitFor(() => expect(fetchStats.mock.calls.length).toBeGreaterThanOrEqual(2));
            await new Promise((r) => setTimeout(r, 0));
            expect(await lookup(W3)).toMatchObject({ status: 'found', times: { main: 51.7 } });
        }
    });
    it('shows a day-old "no match" at once and rechecks it in the background; a match found then shows next time', async () => {
        // (W3's first lookup asks twice: its name, then the cleaned title.)
        const fetchStats = vi.fn().mockResolvedValueOnce(HLTB_NO_MATCH).mockResolvedValueOnce(HLTB_NO_MATCH).mockResolvedValue(STATS);
        const { lookup, clock } = clocked(fetchStats);
        expect(await lookup(W3)).toEqual({ status: 'notFound' });
        clock.t += DAY + 1;
        expect(await lookup(W3)).toEqual({ status: 'notFound' });
        await vi.waitFor(() => expect(fetchStats).toHaveBeenCalledTimes(3));
        await vi.waitFor(async () => expect(await lookup(W3)).toMatchObject({ status: 'found', times: { main: 51.7 } }));
    });
    it('keeps "no match" however old (never a wait), and keeps it when the recheck can\'t reach HowLongToBeat', async () => {
        const fetchStats = vi.fn().mockResolvedValueOnce(HLTB_NO_MATCH).mockResolvedValueOnce(HLTB_NO_MATCH).mockResolvedValue(null);
        const reachable = { now: true };
        const clock = { t: 1_000_000 };
        const kv = memoryKv();
        const lookup = createHltbLookup({ fetchStats, isReachable: async () => reachable.now, cache: createCache(kv, () => clock.t), overrides: createOverrides(kv), now: () => clock.t });
        expect(await lookup(W3)).toEqual({ status: 'notFound' });
        reachable.now = false;
        clock.t += 400 * DAY;
        expect(await lookup(W3)).toEqual({ status: 'notFound' });
        await vi.waitFor(() => expect(fetchStats.mock.calls.length).toBeGreaterThanOrEqual(3));
        await new Promise((r) => setTimeout(r, 0));
        expect(await lookup.cachedOnly(W3)).toEqual({ status: 'notFound' });
    });
    it('a recheck that finds nothing again waits another day before the next', async () => {
        const fetchStats = vi.fn().mockResolvedValue(HLTB_NO_MATCH);
        const { lookup, clock } = clocked(fetchStats);
        await lookup(W3);
        clock.t += DAY + 1;
        await lookup(W3);
        await vi.waitFor(() => expect(fetchStats).toHaveBeenCalledTimes(4));
        await new Promise((r) => setTimeout(r, 0));
        clock.t += DAY / 2;
        expect(await lookup(W3)).toEqual({ status: 'notFound' });
        await new Promise((r) => setTimeout(r, 0));
        expect(fetchStats).toHaveBeenCalledTimes(4);
    });
});

describe('createHltbLookup prefetch', () => {
    it('fetches games that are not cached yet', async () => {
        const fetchStats = vi.fn(async () => STATS);
        const { lookup } = clocked(fetchStats);
        expect(await lookup.prefetch(W3)).toEqual({ status: 'found', fetched: true });
    });
    it('skips games with fresh results, including recent "no match"', async () => {
        const fetchStats = vi.fn().mockResolvedValueOnce(STATS).mockResolvedValue(HLTB_NO_MATCH);
        const { lookup } = clocked(fetchStats);
        await lookup(W3);
        expect(await lookup.prefetch(W3)).toEqual({ status: 'found', fetched: false });
        const hades = { appId: 1145360, name: 'Hades', isShortcut: false };
        await lookup(hades);
        const calls = fetchStats.mock.calls.length;
        expect(await lookup.prefetch(hades)).toEqual({ status: 'notFound', fetched: false });
        expect(fetchStats).toHaveBeenCalledTimes(calls);
    });
    it('waits for the refresh of stale results, keeping old times if it fails', async () => {
        const fetchStats = vi.fn().mockResolvedValueOnce(STATS).mockResolvedValueOnce(NEWER).mockResolvedValue(null);
        const { lookup, clock } = clocked(fetchStats, false);
        await lookup(W3);
        clock.t += 31 * DAY;
        expect(await lookup.prefetch(W3)).toEqual({ status: 'found', fetched: true });
        expect(await lookup(W3)).toMatchObject({ times: { main: 50 } });
        clock.t += 31 * DAY;
        expect(await lookup.prefetch(W3)).toEqual({ status: 'unavailable', fetched: true });
        expect(await lookup(W3)).toMatchObject({ times: { main: 50 } });
    });
});

describe("cachedOnly (Home's background warm-up reads only what is on disk)", () => {
    it('returns a cached result without going online, and null when nothing is cached', async () => {
        const fetchStats = vi.fn(async () => STATS);
        const { lookup, isReachable } = setup(fetchStats);
        expect(await lookup.cachedOnly(W3)).toBeNull();
        expect(fetchStats).not.toHaveBeenCalled();
        await lookup(W3); // now cached
        fetchStats.mockClear();
        expect(await lookup.cachedOnly(W3)).toMatchObject({ status: 'found', gameId: 10270 });
        expect(fetchStats).not.toHaveBeenCalled();
        expect(isReachable).not.toHaveBeenCalled();
    });
    it('follows the game’s override (its own cache key)', async () => {
        const fetchStats = vi.fn(async () => STATS);
        const { lookup, overrides } = setup(fetchStats);
        await lookup(W3);
        await overrides.set(292030, 999);
        expect(await lookup.cachedOnly(W3)).toBeNull(); // the old match is not the new one's
    });
});

describe('createHltbLookup: a request that never answers', () => {
    const never = () => new Promise<never>(() => undefined);
    it('gives up after the time limit as unavailable (nothing cached), and asks again next time', async () => {
        const fetchStats = vi.fn(never);
        const cache = createCache(memoryKv());
        const lookup = createHltbLookup({ fetchStats, isReachable: async () => true, cache, overrides: { get: async () => null }, timeoutMs: 20 });
        expect(await lookup(W3)).toEqual({ status: 'unavailable' });
        expect(await cache.get(hltbCacheKey(W3.appId, null))).toBeNull();
        await lookup(W3);
        expect(fetchStats).toHaveBeenCalledTimes(2);
    });
    it('a game with times keeps them when the refresh never answers', async () => {
        let t = 0;
        const cache = createCache(memoryKv(), () => t);
        const found = vi.fn(async () => STATS);
        await createHltbLookup({ fetchStats: found, isReachable: async () => true, cache, overrides: { get: async () => null }, now: () => t }).prefetch(W3);
        t = TTL.hltbRefresh + 1;
        const stuck = createHltbLookup({ fetchStats: vi.fn(never), isReachable: async () => true, cache, overrides: { get: async () => null }, now: () => t, timeoutMs: 20 });
        expect(await stuck.prefetch(W3)).toEqual({ status: 'found', fetched: true });
    });
    it('a reachability check that never answers counts as unreachable', async () => {
        const lookup = createHltbLookup({ fetchStats: vi.fn(async () => null), isReachable: vi.fn(never), cache: createCache(memoryKv()), overrides: { get: async () => null }, timeoutMs: 20 });
        expect(await lookup(W3)).toEqual({ status: 'unavailable' });
    });
});

describe("createHltbLookup keeps HowLongToBeat's rating", () => {
    it('keeps the rating the game page data has', async () => {
        const { lookup } = setup(vi.fn(async () => ({ ...STATS, reviewScore: 73 })));
        expect(await lookup(W3)).toMatchObject({ status: 'found', rating: 73 });
    });
    it('an entry cached before the rating was kept is shown at once and fetched again behind, once per session', async () => {
        const fetchStats = vi.fn(async () => ({ ...STATS, reviewScore: 73 }));
        const { lookup, cache } = setup(fetchStats);
        await cache.put(hltbCacheKey(292030, null), { status: 'found', gameId: 10270, times: { main: 51.7, mainExtras: 103.8, completionist: null }, fetchedAt: Date.now() }, TTL.hltbFound);
        expect(await lookup(W3)).not.toHaveProperty('rating');
        await vi.waitFor(() => expect(fetchStats).toHaveBeenCalledTimes(1));
        await vi.waitFor(async () => expect(await lookup(W3)).toMatchObject({ rating: 73 }));
        expect(fetchStats).toHaveBeenCalledTimes(1);
    });
    it('a failed refetch for the rating is not repeated on every visit', async () => {
        const fetchStats = vi.fn(async () => null);
        const { lookup, cache } = setup(fetchStats, false);
        await cache.put(hltbCacheKey(292030, null), { status: 'found', gameId: 10270, times: { main: 51.7, mainExtras: null, completionist: null }, fetchedAt: Date.now() }, TTL.hltbFound);
        await lookup(W3);
        await vi.waitFor(() => expect(fetchStats).toHaveBeenCalled());
        const calls = fetchStats.mock.calls.length;
        await lookup(W3);
        await lookup(W3);
        expect(fetchStats.mock.calls.length).toBe(calls);
    });
});

describe('#114: a failed search is never cached as "no match" (games came out "unknown" at random after clearing the cache)', () => {
    it('a search that failed (null: no answer, a refused token, a bad page) reads unavailable and caches nothing, even with HowLongToBeat reachable', async () => {
        const fetchStats = vi.fn(async () => null);
        const { lookup, cache } = setup(fetchStats, true);
        expect(await lookup(W3)).toEqual({ status: 'unavailable' });
        expect(await cache.get(hltbCacheKey(W3.appId, null))).toBeNull();
        await lookup(W3);
        expect(fetchStats).toHaveBeenCalledTimes(2); // asked again next time
    });
    it('the cleaned title is only tried after a real no match, and a failure there caches nothing either', async () => {
        const fetchStats = vi.fn().mockResolvedValueOnce(HLTB_NO_MATCH).mockResolvedValueOnce(null);
        const { lookup, cache } = setup(fetchStats, true);
        expect(await lookup(W3)).toEqual({ status: 'unavailable' });
        expect(await cache.get(hltbCacheKey(W3.appId, null))).toBeNull();
    });
    it('a game whose title Steam has not given yet is not searched (and nothing is cached)', async () => {
        const fetchStats = vi.fn(async () => HLTB_NO_MATCH);
        const { lookup, cache } = setup(fetchStats, true);
        expect(await lookup({ appId: 292030, name: '  ', isShortcut: false })).toEqual({ status: 'unavailable' });
        expect(fetchStats).not.toHaveBeenCalled();
        expect(await cache.get(hltbCacheKey(292030, null))).toBeNull();
    });
    it('a "no match" cached before this fix (it may have been a failed search) is looked up again, not shown', async () => {
        const fetchStats = vi.fn(async () => STATS);
        const { lookup, cache } = setup(fetchStats, true);
        await cache.put(hltbCacheKey(W3.appId, null), { status: 'notFound', fetchedAt: Date.now() }, TTL.hltbNotFound);
        expect(await lookup(W3)).toMatchObject({ status: 'found' });
    });
});
