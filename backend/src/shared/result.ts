/**
 * Railway Oriented Programming primitives.
 * A use case is a chain of steps; the first failing step switches the flow
 * to the error track and the remaining steps are skipped.
 */
export type Ok<T> = { readonly ok: true; readonly value: T };
export type Err<E> = { readonly ok: false; readonly error: E };
export type Result<T, E> = Ok<T> | Err<E>;

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });
export const err = <E>(error: E): Err<E> => ({ ok: false, error });

type MaybeAsync<T> = T | Promise<T>;

export class Railway<T, E> {
  private constructor(private readonly track: Promise<Result<T, E>>) {}

  static from<T, E>(start: MaybeAsync<Result<T, E>>): Railway<T, E> {
    return new Railway(Promise.resolve(start));
  }

  static of<T>(value: T): Railway<T, never> {
    return Railway.from<T, never>(ok(value));
  }

  /** Runs a step that can fail. Skipped when already on the error track. */
  andThen<U, F>(
    step: (value: T) => MaybeAsync<Result<U, F>>,
  ): Railway<U, E | F> {
    return new Railway<U, E | F>(
      this.track.then(
        (result): MaybeAsync<Result<U, E | F>> =>
          result.ok ? step(result.value) : result,
      ),
    );
  }

  /** Runs a step that cannot fail and replaces the carried value. */
  map<U>(step: (value: T) => MaybeAsync<U>): Railway<U, E> {
    return this.andThen<U, E>(async (value) => ok(await step(value)));
  }

  /** Runs a side effect and keeps the carried value. */
  tap(effect: (value: T) => MaybeAsync<unknown>): Railway<T, E> {
    return this.map(async (value) => {
      await effect(value);
      return value;
    });
  }

  toResult(): Promise<Result<T, E>> {
    return this.track;
  }
}
