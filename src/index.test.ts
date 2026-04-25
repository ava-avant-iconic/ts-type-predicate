import {
  isString,
  isNumber,
  isBoolean,
  isNull,
  isUndefined,
  not,
  or,
  and,
  nullable,
  optional,
  arrayOf,
  shapeOf,
  literal,
  oneOf,
  tupleOf,
  validate,
  assert,
  ValidationError,
  type TypeGuard,
} from './index';

// ---------------------------------------------------------------------------
// Primitive guards
// ---------------------------------------------------------------------------

describe('primitive guards', () => {
  it('isString', () => {
    expect(isString('hello')).toBe(true);
    expect(isString(42)).toBe(false);
    expect(isString(null)).toBe(false);
    expect(isString(undefined)).toBe(false);
  });

  it('isNumber rejects NaN', () => {
    expect(isNumber(42)).toBe(true);
    expect(isNumber(0)).toBe(true);
    expect(isNumber(-1.5)).toBe(true);
    expect(isNumber(NaN)).toBe(false);
    expect(isNumber('42')).toBe(false);
    expect(isNumber(null)).toBe(false);
  });

  it('isBoolean', () => {
    expect(isBoolean(true)).toBe(true);
    expect(isBoolean(false)).toBe(true);
    expect(isBoolean(0)).toBe(false);
    expect(isBoolean('true')).toBe(false);
  });

  it('isNull', () => {
    expect(isNull(null)).toBe(true);
    expect(isNull(undefined)).toBe(false);
    expect(isNull(0)).toBe(false);
  });

  it('isUndefined', () => {
    expect(isUndefined(undefined)).toBe(true);
    expect(isUndefined(null)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Combinators
// ---------------------------------------------------------------------------

describe('combinators', () => {
  it('not negates a guard', () => {
    const notString = not(isString);
    expect(notString(42)).toBe(true);
    expect(notString('hello')).toBe(false);
  });

  it('or combines two guards', () => {
    const stringOrNumber = or(isString, isNumber);
    expect(stringOrNumber('hi')).toBe(true);
    expect(stringOrNumber(3.14)).toBe(true);
    expect(stringOrNumber(true)).toBe(false);
  });

  it('and intersects two guards', () => {
    const truthy: TypeGuard<unknown> = (v): v is unknown => !!v;
    const stringAndTruthy = and(isString, truthy);
    expect(stringAndTruthy('yes')).toBe(true);
    expect(stringAndTruthy('')).toBe(false);
    expect(stringAndTruthy(1)).toBe(false);
  });

  it('nullable accepts null', () => {
    const maybeStr = nullable(isString);
    expect(maybeStr('hi')).toBe(true);
    expect(maybeStr(null)).toBe(true);
    expect(maybeStr(42)).toBe(false);
  });

  it('optional accepts undefined', () => {
    const maybeNum = optional(isNumber);
    expect(maybeNum(5)).toBe(true);
    expect(maybeNum(undefined)).toBe(true);
    expect(maybeNum('5')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// arrayOf
// ---------------------------------------------------------------------------

describe('arrayOf', () => {
  const numArr = arrayOf(isNumber);

  it('accepts valid arrays', () => {
    expect(numArr([1, 2, 3])).toBe(true);
    expect(numArr([])).toBe(true);
  });

  it('rejects non-arrays', () => {
    expect(numArr('not array' as unknown)).toBe(false);
    expect(numArr({} as unknown)).toBe(false);
  });

  it('rejects arrays with wrong element types', () => {
    expect(numArr([1, 'two', 3] as unknown[])).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// shapeOf
// ---------------------------------------------------------------------------

describe('shapeOf', () => {
  const isUser = shapeOf({
    name: isString,
    age: isNumber,
    active: isBoolean,
  });

  it('accepts matching objects', () => {
    expect(isUser({ name: 'Ada', age: 36, active: true })).toBe(true);
  });

  it('rejects non-objects', () => {
    expect(isUser(null)).toBe(false);
    expect(isUser([] as unknown)).toBe(false);
    expect(isUser('string' as unknown)).toBe(false);
  });

  it('rejects objects with wrong property types', () => {
    expect(isUser({ name: 'Ada', age: '36', active: true } as unknown)).toBe(false);
  });

  it('rejects objects missing required keys', () => {
    expect(isUser({ name: 'Ada' } as unknown)).toBe(false);
  });

  it('allows extra keys (open shape)', () => {
    expect(isUser({ name: 'Ada', age: 36, active: false, extra: true })).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// literal / oneOf
// ---------------------------------------------------------------------------

describe('literal and oneOf', () => {
  it('literal matches exact value', () => {
    const isFoo = literal('foo');
    expect(isFoo('foo')).toBe(true);
    expect(isFoo('bar')).toBe(false);
    expect(isFoo(42 as unknown)).toBe(false);
  });

  it('literal works with numbers', () => {
    const is42 = literal(42);
    expect(is42(42)).toBe(true);
    expect(is42(43)).toBe(false);
  });

  it('oneOf matches any provided value', () => {
    const role = oneOf('admin', 'editor', 'viewer');
    expect(role('admin')).toBe(true);
    expect(role('viewer')).toBe(true);
    expect(role('superadmin')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// tupleOf
// ---------------------------------------------------------------------------

describe('tupleOf', () => {
  const pair = tupleOf(isString, isNumber);

  it('accepts matching tuples', () => {
    expect(pair(['hello', 42])).toBe(true);
  });

  it('rejects wrong length', () => {
    expect(pair(['hello'] as unknown as [string, number])).toBe(false);
  });

  it('rejects wrong element types', () => {
    expect(pair([42, 'hello'] as unknown as [string, number])).toBe(false);
  });

  it('rejects non-arrays', () => {
    expect(pair({} as unknown)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// validate
// ---------------------------------------------------------------------------

describe('validate', () => {
  it('returns ok for valid simple guard', () => {
    const result = validate('hello', isString);
    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('returns errors for invalid simple guard', () => {
    const result = validate(42, isString);
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].path).toBe('$');
  });

  it('validates shapes with paths', () => {
    const result = validate(
      { name: 'Ada', age: 'not-a-number' },
      { shape: { name: isString, age: isNumber } },
    );
    expect(result.ok).toBe(false);
    expect(result.errors[0].path).toBe('$.age');
  });

  it('validates arrays with element paths', () => {
    const result = validate(
      [1, 'bad', 3],
      { array: isNumber },
    );
    expect(result.ok).toBe(false);
    expect(result.errors[0].path).toBe('$[1]');
  });

  it('validates tuples with element paths', () => {
    const result = validate(
      ['ok', 'bad'],
      { tuple: [isString, isNumber] },
    );
    expect(result.ok).toBe(false);
    expect(result.errors[0].path).toBe('$[1]');
  });

  it('supports custom path prefix', () => {
    const result = validate(42, isString, { path: 'root.input' });
    expect(result.errors[0].path).toBe('root.input');
  });

  it('throwOnFail throws on failure', () => {
    expect(() => validate(42, isString, { throwOnFail: true })).toThrow(ValidationError);
  });

  it('throwOnFail does not throw on success', () => {
    expect(() => validate('ok', isString, { throwOnFail: true })).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// assert
// ---------------------------------------------------------------------------

describe('assert', () => {
  it('does not throw for valid values', () => {
    expect(() => assert('hello', isString)).not.toThrow();
  });

  it('throws ValidationError for invalid values', () => {
    expect(() => assert(42, isString)).toThrow(ValidationError);
  });

  it('uses custom path in error', () => {
    try {
      assert(42, isString, 'config.name');
      fail('Expected throw');
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).path).toBe('config.name');
    }
  });
});
