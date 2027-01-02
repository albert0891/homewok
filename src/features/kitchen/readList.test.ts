import { readTypedList } from './readList';

const mockSession = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: () => mockSession() } } }));
jest.mock('@/lib/env', () => ({ readEnv: () => ({ aiServerUrl: 'http://ai.test' }) }));

const eggs = {
  name: 'Eggs',
  known_food: null,
  amount: 10,
  unit: 'count',
  label: null,
  label_is_guess: false,
  amount_is_guess: false,
  is_staple: false,
  storage: 'fridge',
  storage_is_guess: true,
  use_by: null,
};

const request = jest.fn();
const list = { text: '10 eggs', today: '2026-11-12', knownFoods: ['Ground pork'] };

/** Makes the server answer with this. */
function answer(body: unknown, status = 200) {
  request.mockResolvedValue({
    ok: status === 200,
    status,
    json: async () => body,
  });
}

beforeEach(() => {
  request.mockReset();
  global.fetch = request;
  mockSession.mockResolvedValue({ data: { session: { access_token: 'token' } }, error: null });
});

function read(signal = new AbortController().signal) {
  return readTypedList(list, signal);
}

describe('readTypedList', () => {
  it('sends the text, the day, and the known foods, as the person who is signed in', async () => {
    answer({ foods: [eggs], unread: [] });

    await expect(read()).resolves.toEqual([eggs]);

    const [address, { method, headers, body }] = request.mock.calls[0];
    expect(address).toBe('http://ai.test/read-list');
    expect(method).toBe('POST');
    expect(headers).toMatchObject({ Authorization: 'Bearer token' });
    expect(JSON.parse(body)).toEqual({
      text: '10 eggs',
      today: '2026-11-12',
      known_foods: ['Ground pork'],
    });
  });

  it('never sends more known foods than the server takes', async () => {
    answer({ foods: [eggs], unread: [] });
    const knownFoods = Array.from({ length: 1200 }, (_, index) => `Food ${index}`);

    await readTypedList({ ...list, knownFoods }, new AbortController().signal);

    expect(JSON.parse(request.mock.calls[0][1].body).known_foods).toHaveLength(1000);
  });

  it('fails when the server refuses', async () => {
    answer({ detail: 'ai_busy' }, 503);

    await expect(read()).rejects.toThrow('503');
  });

  it.each([
    ['no foods', { foods: [], unread: [] }],
    ['another shape', { rows: [eggs] }],
    ['a unit the app does not know', { foods: [{ ...eggs, unit: 'stone' }] }],
    ['an amount of nothing', { foods: [{ ...eggs, amount: 0 }] }],
    ['an empty name', { foods: [{ ...eggs, name: '' }] }],
    ['a day that does not exist', { foods: [{ ...eggs, use_by: '2026-02-30' }] }],
  ])('fails on an answer with %s, instead of showing it', async (_what, body) => {
    answer(body);

    await expect(read()).rejects.toThrow();
  });

  it('fails when nobody is signed in, and asks the server nothing', async () => {
    mockSession.mockResolvedValue({ data: { session: null }, error: null });

    await expect(read()).rejects.toThrow('signed in');
    expect(request).not.toHaveBeenCalled();
  });

  /** A server that never answers, until the request is stopped. */
  function neverAnswer() {
    request.mockImplementation(
      (_address, { signal }) =>
        new Promise((_resolve, reject) =>
          signal.addEventListener('abort', () => reject(new Error('stopped'))),
        ),
    );
  }

  it('stops when the sheet is closed', async () => {
    neverAnswer();
    const closing = new AbortController();

    const reading = expect(read(closing.signal)).rejects.toThrow('stopped');
    await new Promise(process.nextTick);
    expect(request).toHaveBeenCalled();
    closing.abort();

    await reading;
  });

  it('asks the server nothing once the sheet is closed', async () => {
    const closing = new AbortController();
    closing.abort();

    await expect(read(closing.signal)).rejects.toThrow('closed');
    expect(request).not.toHaveBeenCalled();
  });

  it('gives up when the server takes too long', async () => {
    jest.useFakeTimers();
    neverAnswer();

    const reading = expect(read()).rejects.toThrow('stopped');
    await jest.advanceTimersByTimeAsync(30_000);

    await reading;
    jest.useRealTimers();
  });
});
