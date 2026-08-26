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

describe('getAccessToken (request shape)', () => {
  beforeEach(() => {
    __resetTokenCache();
    mockedAxios.post.mockResolvedValue({
      data: { access_token: 'token-abc', token_type: 'Bearer', expires_in: 3600 },
    });
  });

  afterEach(() => vi.clearAllMocks());

  /** The form body sent to the token endpoint on the last call. */
  const sentBody = (): URLSearchParams => mockedAxios.post.mock.calls[0][1] as URLSearchParams;

  it('authenticates with a signed JWT assertion, not a shared secret', async () => {
    await getAccessToken();
    const body = sentBody();

    expect(body.get('grant_type')).toBe('client_credentials');
    expect(body.get('client_assertion_type')).toBe(
      'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
    );
    expect(body.get('client_assertion')?.split('.')).toHaveLength(3);
  });

  it('never sends client_secret or client_id in the body', async () => {
    await getAccessToken();
    const body = sentBody();

    expect(body.get('client_secret')).toBeNull();
    expect(body.get('client_id')).toBeNull();
  });

  it('requests the configured scope', async () => {
    await getAccessToken();
    expect(sentBody().get('scope')).toBe('system/Patient.read');
  });
});

describe('getAccessToken (malformed responses)', () => {
  beforeEach(() => __resetTokenCache());
  afterEach(() => vi.clearAllMocks());

  it('rejects an HTML error page instead of caching a missing token', async () => {
    mockedAxios.post.mockResolvedValue({ data: '<html>Under Maintenance</html>' });
    await expect(getAccessToken()).rejects.toThrow(/no access_token/i);
  });

  it('does not cache a token when the request fails', async () => {
    mockedAxios.post.mockRejectedValueOnce(new Error('boom'));
    await expect(getAccessToken()).rejects.toThrow();

    mockedAxios.post.mockResolvedValue({
      data: { access_token: 'token-xyz', token_type: 'Bearer', expires_in: 3600 },
    });
    await expect(getAccessToken()).resolves.toBe('token-xyz');
  });

  it('falls back to a safe lifetime when expires_in is missing', async () => {
    mockedAxios.post.mockResolvedValue({
      data: { access_token: 'token-abc', token_type: 'Bearer' },
    });
    await expect(getAccessToken()).resolves.toBe('token-abc');

    // A NaN expiry would make every call miss the cache and refetch.
    await getAccessToken();
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
  });
});
