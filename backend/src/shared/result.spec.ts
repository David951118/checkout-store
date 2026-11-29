import { Railway, err, ok } from './result';

describe('Railway', () => {
  it('carries the value through every successful step', async () => {
    const effect = jest.fn();

    const result = await Railway.of(2)
      .andThen((n) => ok(n + 1))
      .map((n) => n * 10)
      .tap(effect)
      .toResult();

    expect(result).toEqual(ok(30));
    expect(effect).toHaveBeenCalledWith(30);
  });

  it('skips the remaining steps after the first failure', async () => {
    const skipped = jest.fn();

    const result = await Railway.from(ok<number>(1))
      .andThen(() => err('boom'))
      .map(skipped)
      .tap(skipped)
      .toResult();

    expect(result).toEqual(err('boom'));
    expect(skipped).not.toHaveBeenCalled();
  });

  it('accepts asynchronous steps', async () => {
    const result = await Railway.from(Promise.resolve(ok('a')))
      .andThen((value) => Promise.resolve(ok(value + 'b')))
      .map((value) => Promise.resolve(value + 'c'))
      .toResult();

    expect(result).toEqual(ok('abc'));
  });
});
