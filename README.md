# ts-type-predicate

> Compose TypeScript type guards and assertion functions with combinators (`and`, `or`, `not`, `shapeOf`, `arrayOf`, `tupleOf`) and detailed error paths.

## Install

```bash
npm install ts-type-predicate
```

## Quick Start

```typescript
import {
  isString, isNumber, isBoolean,
  shapeOf, arrayOf, nullable, optional,
  oneOf, literal, tupleOf, not, or, and,
  validate, assert, ValidationError,
} from 'ts-type-predicate';
```

### Primitive Guards

```typescript
isString('hello'); // true
isNumber(42);      // true (rejects NaN)
isBoolean(true);   // true
isNull(null);      // true
```

### Composing Guards

```typescript
const stringOrNumber = or(isString, isNumber);
stringOrNumber('hi');  // true
stringOrNumber(3.14);  // true
stringOrNumber(true);  // false
```

### Object Shapes

```typescript
const isUser = shapeOf({
  name: isString,
  age: isNumber,
  role: oneOf('admin', 'editor', 'viewer'),
});

if (isUser(someValue)) {
  // someValue is narrowed to { name: string; age: number; role: 'admin' | 'editor' | 'viewer' }
}
```

### Arrays & Tuples

```typescript
const numArray = arrayOf(isNumber);
numArray([1, 2, 3]); // true

const pair = tupleOf(isString, isNumber);
pair(['hello', 42]); // true
```

### Deep Validation with Error Paths

```typescript
const result = validate(input, {
  shape: {
    name: isString,
    tags: { array: isString },
    address: {
      shape: {
        city: isString,
        zip: isNumber,
      },
    },
  },
});

if (!result.ok) {
  result.errors.forEach((e) => console.error(`${e.path}: ${e.message}`));
  // $.tags[2]: Validation failed at $.tags[2]
  // $.address.zip: Validation failed at $.address.zip
}
```

### Assertions

```typescript
assert(value, isString);
// value is now narrowed to `string`; throws ValidationError otherwise
```

## API

| Export | Description |
|---|---|
| `isString`, `isNumber`, `isBoolean`, `isNull`, `isUndefined`, `isBigInt`, `isSymbol` | Primitive type guards |
| `not(guard)` | Negate a guard |
| `or(a, b)` | Union of two guards |
| `and(a, b)` | Intersection of two guards |
| `nullable(guard)` | Accept `null` |
| `optional(guard)` | Accept `undefined` |
| `arrayOf(guard)` | Guard arrays of a type |
| `shapeOf({ key: guard })` | Guard object shapes |
| `tupleOf(g1, g2, ...)` | Guard fixed-length tuples |
| `literal(value)` | Guard a literal value |
| `oneOf(v1, v2, ...)` | Guard against a set of values |
| `validate(value, spec)` | Deep validate with error paths |
| `assert(value, guard)` | Assert + narrow type |

## License

MIT
