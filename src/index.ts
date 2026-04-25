// ts-type-predicate: Composable type guards and assertion functions

// ---------------------------------------------------------------------------
// Error types
// ---------------------------------------------------------------------------

export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly path: string,
    public readonly value: unknown,
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export interface CheckResult {
  ok: boolean;
  errors: ValidationError[];
}

// ---------------------------------------------------------------------------
// TypeGuard / AssertionFn types
// ---------------------------------------------------------------------------

export type TypeGuard<T> = (value: unknown) => value is T;
export type AssertionFn<T> = (value: unknown) => asserts value is T;

// ---------------------------------------------------------------------------
// Core helpers
// ---------------------------------------------------------------------------

// check is exported for external use
export function check<T>(
  guard: TypeGuard<T>,
  value: unknown,
  path = '$',
): CheckResult {
  if (guard(value)) {
    return { ok: true, errors: [] };
  }
  return {
    ok: false,
    errors: [new ValidationError(`Value at ${path} failed type guard`, path, value)],
  };
}

// ---------------------------------------------------------------------------
// Primitive guards
// ---------------------------------------------------------------------------

export const isString: TypeGuard<string> = (v): v is string => typeof v === 'string';

export const isNumber: TypeGuard<number> = (v): v is number =>
  typeof v === 'number' && !Number.isNaN(v);

export const isBoolean: TypeGuard<boolean> = (v): v is boolean => typeof v === 'boolean';

export const isNull: TypeGuard<null> = (v): v is null => v === null;

export const isUndefined: TypeGuard<undefined> = (v): v is undefined => v === undefined;

export const isBigInt: TypeGuard<bigint> = (v): v is bigint => typeof v === 'bigint';

export const isSymbol: TypeGuard<symbol> = (v): v is symbol => typeof v === 'symbol';

// ---------------------------------------------------------------------------
// Higher-order guards
// ---------------------------------------------------------------------------

/** Negate a type guard. */
export function not<T>(guard: TypeGuard<T>): TypeGuard<unknown> {
  return (v: unknown): v is unknown => !guard(v);
}

/** Union of two type guards. */
export function or<A, B>(guardA: TypeGuard<A>, guardB: TypeGuard<B>): TypeGuard<A | B> {
  return (v: unknown): v is A | B => guardA(v) || guardB(v);
}

/** Intersection of two type guards. */
export function and<A, B>(guardA: TypeGuard<A>, guardB: TypeGuard<B>): TypeGuard<A & B> {
  return (v: unknown): v is A & B => guardA(v) && guardB(v);
}

/** Accept `null` in addition to the guarded type. */
export function nullable<T>(guard: TypeGuard<T>): TypeGuard<T | null> {
  return (v: unknown): v is T | null => v === null || guard(v);
}

/** Accept `undefined` in addition to the guarded type. */
export function optional<T>(guard: TypeGuard<T>): TypeGuard<T | undefined> {
  return (v: unknown): v is T | undefined => v === undefined || guard(v);
}

/** Guard an array where every element satisfies the given guard. */
export function arrayOf<T>(elementGuard: TypeGuard<T>): TypeGuard<T[]> {
  return (v: unknown): v is T[] => Array.isArray(v) && v.every(elementGuard);
}

// ---------------------------------------------------------------------------
// Object / shape guard
// ---------------------------------------------------------------------------

type GuardMap = Record<string, TypeGuard<unknown>>;

type InferShape<G extends GuardMap> = {
  [K in keyof G]: G[K] extends TypeGuard<infer T> ? T : never;
};

/**
 * Create a type guard for an object shape.
 *
 * ```ts
 * const isUser = shapeOf({ name: isString, age: isNumber });
 * // isUser: TypeGuard<{ name: string; age: number }>
 * ```
 */
export function shapeOf<G extends GuardMap>(guards: G): TypeGuard<InferShape<G>> {
  return (v: unknown): v is InferShape<G> => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
    const obj = v as Record<string, unknown>;
    for (const key of Object.keys(guards)) {
      if (!guards[key](obj[key])) return false;
    }
    return true;
  };
}

// ---------------------------------------------------------------------------
// Literal / enum guards
// ---------------------------------------------------------------------------

export function literal<T extends string | number | boolean | null | undefined>(
  expected: T,
): TypeGuard<T> {
  return (v: unknown): v is T => v === expected;
}

export function oneOf<T extends readonly [unknown, ...unknown[]]>(
  ...values: T
): TypeGuard<T[number]> {
  const set = new Set<unknown>(values);
  return (v: unknown): v is T[number] => set.has(v);
}

// ---------------------------------------------------------------------------
// Tuple guard
// ---------------------------------------------------------------------------

type GuardTuple = readonly TypeGuard<unknown>[];

type InferTuple<G extends GuardTuple> = {
  [K in keyof G]: G[K] extends TypeGuard<infer T> ? T : never;
};

export function tupleOf<G extends GuardTuple>(...guards: G): TypeGuard<InferTuple<G>> {
  return (v: unknown): v is InferTuple<G> => {
    if (!Array.isArray(v)) return false;
    if (v.length !== guards.length) return false;
    return guards.every((guard, i) => guard(v[i]));
  };
}

// ---------------------------------------------------------------------------
// validate — deep validation with error collection
// ---------------------------------------------------------------------------

type GuardInput =
  | TypeGuard<unknown>
  | { array: TypeGuard<unknown> }
  | { shape: GuardMap }
  | { tuple: GuardTuple };

function validatePath(
  value: unknown,
  guard: TypeGuard<unknown>,
  path: string,
): ValidationError[] {
  if (guard(value)) return [];
  return [new ValidationError(`Validation failed at ${path}`, path, value)];
}

function validateValue(
  value: unknown,
  spec: GuardInput,
  path: string,
): ValidationError[] {
  // Simple guard
  if (typeof spec === 'function') {
    return validatePath(value, spec, path);
  }

  // Array guard
  if ('array' in spec && typeof spec.array === 'function') {
    if (!Array.isArray(value)) {
      return [new ValidationError(`Expected array at ${path}`, path, value)];
    }
    const errors: ValidationError[] = [];
    for (let i = 0; i < value.length; i++) {
      errors.push(...validatePath(value[i], spec.array, `${path}[${i}]`));
    }
    return errors;
  }

  // Shape guard
  if ('shape' in spec && typeof spec.shape === 'object' && spec.shape !== null) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return [new ValidationError(`Expected object at ${path}`, path, value)];
    }
    const obj = value as Record<string, unknown>;
    const errors: ValidationError[] = [];
    for (const [key, guard] of Object.entries(spec.shape)) {
      errors.push(...validatePath(obj[key], guard, `${path}.${key}`));
    }
    return errors;
  }

  // Tuple guard
  if ('tuple' in spec && Array.isArray(spec.tuple)) {
    if (!Array.isArray(value)) {
      return [new ValidationError(`Expected tuple at ${path}`, path, value)];
    }
    const errors: ValidationError[] = [];
    const guards = spec.tuple as GuardTuple;
    for (let i = 0; i < guards.length; i++) {
      errors.push(...validatePath(value[i], guards[i], `${path}[${i}]`));
    }
    return errors;
  }

  return [new ValidationError(`Invalid spec at ${path}`, path, value)];
}

export interface ValidateOptions {
  path?: string;
  throwOnFail?: boolean;
}

/**
 * Deep-validate a value and collect all errors with paths.
 *
 * ```ts
 * const result = validate(input, { shape: { name: isString, age: isNumber } });
 * if (!result.ok) {
 *   result.errors.forEach(e => console.error(e.message));
 * }
 * ```
 */
export function validate(
  value: unknown,
  spec: GuardInput,
  options: ValidateOptions = {},
): CheckResult {
  const path = options.path ?? '$';
  const errors = validateValue(value, spec, path);
  if (options.throwOnFail && errors.length > 0) {
    throw new ValidationError(
      `Validation failed with ${errors.length} error(s)`,
      path,
      value,
    );
  }
  return { ok: errors.length === 0, errors };
}

// ---------------------------------------------------------------------------
// assert — convert a guard into an assertion function
// ---------------------------------------------------------------------------

/**
 * Assert that a value satisfies a type guard, throwing a ValidationError
 * with a path on failure.
 *
 * ```ts
 * assert(input, isString); // narrows input: string
 * ```
 */
export function assert<T>(
  value: unknown,
  guard: TypeGuard<T>,
  path = '$',
): asserts value is T {
  if (!guard(value)) {
    throw new ValidationError(`Assertion failed at ${path}`, path, value);
  }
}
