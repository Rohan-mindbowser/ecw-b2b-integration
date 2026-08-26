import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import { getAccessToken, __resetTokenCache } from './ecw.auth';

// Mock the whole axios module so no real network call happens.
vi.mock('axios');
const mockedAxios = vi.mocked(axios, true);

describe('getAccessToken (token caching)', () => {
  beforeEach(() => {
    __resetTokenCache();
    vi.useFakeTimers();
    mockedAxios.post.mockResolvedValue({
      data: { access_token: 'token-abc', token_type: 'Bearer', expires_in: 3600 },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('requests a token on first call and returns it', async () => {
    const token = await getAccessToken();
    expect(token).toBe('token-abc');
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
  });

  it('reuses the cached token on subsequent calls (no second request)', async () => {
    await getAccessToken();
    await getAccessToken();
    await getAccessToken();
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
  });

  it('de-duplicates concurrent calls into a single request', async () => {
    const [a, b, c] = await Promise.all([getAccessToken(), getAccessToken(), getAccessToken()]);
    expect(a).toBe('token-abc');
    expect(b).toBe('token-abc');
    expect(c).toBe('token-abc');
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
  });

  it('fetches a new token once the cached one has expired', async () => {
    await getAccessToken();

    // Advance past expiry (3600s lifetime minus the 60s safety buffer).
    vi.advanceTimersByTime(3600 * 1000);

    await getAccessToken();
    expect(mockedAxios.post).toHaveBeenCalledTimes(2);
  });
});
