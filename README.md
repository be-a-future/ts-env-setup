# @bafx/env-setup

Typed access to `process.env` with required-variable tracking and JSON validation helpers. No runtime dependencies.

- Read variables as `string`, `integer`, `float`, `boolean` or comma separated arrays
- Mark variables as required and get the missing or invalid ones in one call
- Validate parsed JSON (an object or an array of objects) against simple rules
- Build a typed config object from a `{ key, type, value }` schema
- Ships its own type declarations, CommonJS build that also imports from ESM

## Requirements

- Node.js 22 or newer
- TypeScript projects need `@types/node`, the declarations use `NodeJS.ProcessEnv`

## Installation

```sh
npm install @bafx/env-setup
```

## Quick start

```ts
import { getEnvironmentVariables } from "@bafx/env-setup";

const env = getEnvironmentVariables();

const config = {
    port: env.integerRequired("PORT"),
    host: env.stringRequired("HOST"),
    debug: env.boolean("DEBUG"),
    corsOrigins: env.array("CORS_ORIGIN_", bits => bits),
};

const { required, validationErrors } = env.getErrors();

if (required.length > 0 || validationErrors.length > 0)
    throw new Error(`Invalid environment: ${JSON.stringify({ required, validationErrors })}`);
```

With `PORT=8080 HOST=localhost CORS_ORIGIN_0=https://a.example,https://b.example` the result is:

```ts
{ port: 8080, host: "localhost", debug: undefined, corsOrigins: [["https://a.example", "https://b.example"]] }
```

## API

### `getEnvironmentVariables(environmentData?)`

```ts
getEnvironmentVariables(environmentData: NodeJS.ProcessEnv = process.env)
```

Creates an accessor bound to `environmentData`. Every getter reads the current value when called, so changes made to the object after creation are visible. Pass your own object in tests:

```ts
const env = getEnvironmentVariables({ PORT: "8080" });
```

The returned object has the members below.

### Getters

A missing variable or an empty string gives `undefined` without an error. The typed getters (`integer`, `float`, `boolean`) trim the value first. A value they cannot parse gives `undefined` and one entry in `validationErrors`:

```ts
{ key: "<variable name>", message: "Value '<raw value>' is not <expected>" }
```

Optional scalar getters accept `defaultsTo` in their second argument:

```ts
env.string("HOST", { defaultsTo: "localhost" });
env.integer("PORT", { min: 1, max: 65535, defaultsTo: 8080 });
env.number("RETRIES", { defaultsTo: 0 });
env.boolean("DEBUG", { defaultsTo: false });
env.float("RATIO", { defaultsTo: 1.5 });
env.string("MODE", { oneOf: ["A", "B"], defaultsTo: "A" });
```

A default is used only when the variable is missing or exactly `""`. Present values take precedence, including whitespace-only strings. Invalid present values still return `undefined` and record errors. Defaults must have the getter's result type and pass the same validation, including `oneOf`, safe numeric ranges, and configured integer bounds; invalid defaults return `undefined` and record errors too. Return types remain optional because validation can fail.

`DefaultOptions<T>` is `{ defaultsTo?: T }`. Required getters do not accept defaults, and optional defaults do not change the environment object or affect subsequent required reads. Arrays and JSON validation helpers do not accept `defaultsTo`.

#### `string(property: string, options?: StringOptions): string | undefined`

Returns the raw value, untrimmed. Without a default, an empty string is returned as `""`.

Pass `{ oneOf: ["A", "B"] }` to restrict the allowed values. Matching is exact and case-sensitive, without trimming. A value outside the list returns `undefined` and records a validation error. Missing variables produce no validation error. An empty list rejects every present value, including an empty string.

```ts
const mode = env.string("TEST_PROP", { oneOf: ["A", "B"] }); // "A" | "B" | undefined
const requiredMode = env.stringRequired("TEST_PROP", { oneOf: ["A", "B"] }); // "A" | "B"
```

`StringOptions<T extends string = string>` extends `DefaultOptions` and adds an optional `oneOf?: readonly T[]` field. Its `defaultsTo` value must belong to the inferred `oneOf` union. Both getters infer the allowed literal union from an inline list and accept readonly arrays.

#### `integer(property: string, options?: IntegerOptions): number | undefined`

Optional `min` and `max` bounds are inclusive. An omitted `min` defaults to `Number.MIN_SAFE_INTEGER`; an omitted `max` defaults to `Number.MAX_SAFE_INTEGER`. Values must always be safe integers, even with wider explicit bounds. A value outside the bounds returns `undefined` and records a validation error.

```ts
env.integer("PORT", { min: 1, max: 65535 });
env.number("RETRIES", { min: 0 });
env.integerRequired("WORKERS", { min: 1 });
```

`IntegerOptions` extends `DefaultOptions<number>` and adds optional `min?: number` and `max?: number` fields. The same options work with `number`; required variants accept only `min` and `max`. Required getters recheck all supplied bounds in `getErrors().required`.

Reads the value with `Number()` and accepts it when the result is a safe integer (`Number.isSafeInteger`). Besides plain decimals such as `"42"`, `"-5"`, `"007"` or `"1.0"`, it accepts hex `"0x1A"`, binary `"0b101"` and octal `"0o17"` with the prefix in either case, an exponent `"1e3"`, a leading plus `"+5"`, a decimal point at the end `"5."` or at the start `".5e1"`, and surrounding whitespace `" 8080 "`. Rejected with `is not a safe integer`: `"3.9"`, `".5"`, `"12px"`, `"abc"`, a signed hex, binary or octal value (`"-0x1A"`, `"+0x1A"`), `"Infinity"`, `"NaN"`, a whitespace-only value and integers beyond `Number.MAX_SAFE_INTEGER` in either direction. Decimals beyond double precision are rounded before the check, so `"1.0000000000000001"` gives `1`. `"-0"` gives `-0`.

#### `float(property: string, options?: FloatOptions): number | undefined`

Reads the value with `Number()` and accepts any finite number except an integer outside the safe range. Besides plain decimals such as `"3.14"`, `"-0.5"` or `"42"`, it accepts hex `"0x1A"`, binary `"0b101"` and octal `"0o17"` with the prefix in either case, an exponent `"1e-3"`, a leading plus `"+5"`, a decimal point at the start `".5"` or at the end `"5."`, and surrounding whitespace `" 2.5 "`. Rejected with `is not a number`: `"abc"`, `"12px"`, a signed hex, binary or octal value (`"-0x1A"`, `"+0x1A"`), `"NaN"`, `"Infinity"`, `"-Infinity"`, a whitespace-only value, `"9007199254740993"`, `"1e20"`. `"-0"` gives `-0`.

#### `boolean(property: string, options?: BoolOptions): boolean | undefined`

Case-insensitive. `"true"` and `"1"` give `true`, `"false"` and `"0"` give `false`. Anything else is rejected with `is not a boolean`.

#### `number(property: string, options?: IntegerOptions): number | undefined`

Deprecated alias of `integer`, the same function. Use `integer`.

#### `array<T>(property: string, mapFunction: (bits: string[]) => T): T[]`

Reads a numbered series of variables: `property + "0"`, `property + "1"`, … until the first one that is missing or empty. Each value is split on `,`, every piece is trimmed, and `mapFunction` receives the pieces of one variable. The result is one entry per variable.

```ts
// SERVERS_0="10.0.0.1, 10.0.0.2"
// SERVERS_1="10.0.1.1"
env.array("SERVERS_", bits => bits);
// [["10.0.0.1", "10.0.0.2"], ["10.0.1.1"]]

// PORTS_0="80,443"
env.array("PORTS_", bits => bits.map(Number));
// [[80, 443]]
```

The index is appended to `property` without a separator, so include the separator yourself (`"SERVERS_"`, not `"SERVERS"`). Numbering starts at `0`.

### Required getters

#### `stringRequired(name: string, options?: Omit<StringOptions, "defaultsTo">): string`
#### `integerRequired(name: string, options?: Omit<IntegerOptions, "defaultsTo">): number`
#### `floatRequired(name: string): number`
#### `booleanRequired(name: string): boolean`
#### `numberRequired(name: string, options?: Omit<IntegerOptions, "defaultsTo">): number`

Same parsing as the plain getters, plus `name` is recorded as required, once, in the order of the first request. `numberRequired` is a deprecated alias of `integerRequired`.

With `oneOf`, `stringRequired` also lists the name in `getErrors().required` when its current value is outside any allowed list supplied for that name.

The declared return types are non-optional for convenience, but at runtime the value is `undefined` when the variable is missing or invalid. Check `getErrors().required` before using the config.

### `getErrors()`

```ts
getErrors(): { required: string[]; validationErrors: { key: string; message: string; }[] }
```

- `required` lists the recorded names whose value is missing, an empty string, or cannot be read by one of the required getters the name was requested with. Each name appears once, in the order of the first request. Every call checks the current values, so call it after all getters.
- `validationErrors` is the same array instance as `env.validationErrors`.

### `validateOrExit(): true`

Call after reading all configuration values to stop startup when any required variable is missing or invalid:

Returns `true` when validation passes. On failure, prints the formatted report with `console.error()` and exits with status `1`.

```ts
env.validateOrExit(); // returns true when valid; prints errors and exits otherwise
```

### `validationErrors: { key: string; message: string; }[]`

Live array of errors from the typed getters, `jsonValidation` and `keyTypeValueValidation`. It accumulates across calls on the same `env` instance.

### `jsonValidation(data, rules)`

```ts
jsonValidation(data: Input, rules: ValidationRules): IResValue | Input | undefined

type ValidationRules = {
    required?: string[];
    typeValidation?: Record<string, "string" | "number" | "boolean" | "object">;
};
```

Validates already parsed data, typically the result of `JSON.parse` on an environment variable. `data` is a plain object or an array of plain objects, arrays are validated element by element.

- `required` lists keys that must be present on the object, on every object for arrays. A key whose value is `undefined` counts as missing.
- `typeValidation` maps keys to the expected `typeof` result. Only present fields are checked, falsy values included.

Returns the same `data` instance when everything passes. Returns `undefined` and pushes errors to `validationErrors` when something fails. Missing keys are reported first, the type checks of an object run only when none of its required keys is missing.

```ts
// FEATURES='{"maxUsers": 100, "beta": true}'
const features = env.jsonValidation(JSON.parse(env.stringRequired("FEATURES")), {
    required: ["maxUsers"],
    typeValidation: { maxUsers: "number", beta: "boolean" },
});

if (!features)
    console.error(env.validationErrors);
// when maxUsers is missing:
// [{ key: "typeError", message: `Object '{"beta":true}' is missing keys: ["maxUsers"]` }]
// when maxUsers is a string:
// [{ key: "jsonSemanticError", message: "Field: maxUsers: Value '100' of type 'string' is not assignable to type 'number'" }]
```

### `keyTypeValueValidation(schema, rules)`

```ts
keyTypeValueValidation(schema: IValidationSchema[], rules: KeyTypeValueValidationRules): IResValue | Input | undefined

interface IValidationSchema {
    [key: string]: any;
    key: string;
    type: "string" | "number" | "boolean" | "object";
    value?: string | number | boolean | object;
}

type KeyTypeValueValidationRules = ValidationRules & {
    customTypeMapping?: Record<string, "string" | "number" | "boolean" | "object">;
};
```

Turns a list of `{ key, type, value }` entries into one object `{ [key]: value }`, keeping only entries whose `value` has the declared `type` (checked with `typeof`). Entries that fail produce an error in `validationErrors` and are left out of the result.

- `customTypeMapping` lets the schema use its own type names, mapped to a `typeof` result, for example `{ bool: "boolean", int: "number" }`.
- `required` and `typeValidation` work as in `jsonValidation` and apply to the built object.

Returns `undefined` when:

- the schema is invalid: an entry is not an object, an entry lacks one of `key`, `type`, `value` (a `value` of `undefined` counts as missing), or `type` is neither a built-in name nor a key of `customTypeMapping`,
- the built object fails `required` or `typeValidation`. The errors of the entries come first, then the rule errors.

```ts
// SETTINGS='[{"key":"name","type":"string","value":"demo"},{"key":"retries","type":"int","value":3}]'
const settings = env.keyTypeValueValidation(JSON.parse(env.stringRequired("SETTINGS")), {
    customTypeMapping: { int: "number" },
    required: ["name"],
});
// { name: "demo", retries: 3 }
```

### Error objects

Every error is `{ key: string; message: string; }`:

| Situation | `key` |
|---|---|
| A typed getter cannot parse the value | the variable name |
| An array element is not an object, a required key is missing, or a schema entry lacks `key`, `type` or `value` | `"typeError"` |
| `typeValidation` mismatch | `"jsonSemanticError"` |
| Unknown type name or value/type mismatch of a schema entry | the entry's `key` |

## Behaviour notes

- **Required means present and valid.** An empty string counts as missing. `stringRequired` accepts any other value, a whitespace-only one too. The typed required getters also list a value they cannot parse.
- **Only required getters affect `required`.** A value that `integer`, `float` or `boolean` rejects is reported in `validationErrors` only, so `integer("PORT")` rejecting `"abc"` and a later `stringRequired("PORT")` leave `required` empty. A name requested with several required getters is listed when any of them cannot read the value.
- **Errors are reported once.** Reading the same invalid value again with the same getter adds no error. Reading it with another typed getter adds that getter's error. `number` and `integer` share one error.
- **`integer` and `float` read what `Number()` reads.** Besides plain decimals, hex `0x`, binary `0b` and octal `0o` prefixes in either case, an exponent, a leading plus, a decimal point at the start or the end (`".5"`, `"5."`) and surrounding whitespace pass. A signed prefixed value (`"-0x1A"`, `"+0x1A"`), `"Infinity"`, `"NaN"` and a whitespace-only value do not. Decimals beyond double precision are rounded before the check, so `"1.0000000000000001"` is the integer `1`.
- **`float` has the safe integer range.** Every double above `Number.MAX_SAFE_INTEGER` in magnitude is an integer, so `float` rejects all of them, `"1e20"` included.
- **Messages quote raw values.** `" abc "` is reported as `Value ' abc ' is not a safe integer`. Object values in validation messages show as `[object Object]`.
- **`array` stops at the first gap.** With `ITEMS_0` and `ITEMS_2` set but `ITEMS_1` missing, only `ITEMS_0` is read. An empty variable also stops the series. Empty pieces between commas are kept: `"a,,b"` gives `["a", "", "b"]`. `array` reports no errors and records nothing as required.
- **`getErrors()` checks the current values.** Every call reads the required variables again, so a variable set or fixed after the getter call, for example by loading a `.env` file later, is no longer listed, and one that turned invalid is listed. The check adds nothing to `validationErrors`.
- **`"object"` means `typeof === "object"`.** `null`, arrays and `Date` instances pass as `"object"`, in `typeValidation` and in schema entries.
- **`jsonValidation` does not parse or check the top level.** Pass the result of `JSON.parse` yourself. Only array elements are checked to be objects: a string passes through when there are no rules, and `null` with `required` throws a `TypeError`.
- **Partial results.** When some entries fail their type check, `keyTypeValueValidation` returns the entries that passed and pushes errors for the rest. When every entry fails and no rule fails, it returns `{}`, not `undefined`. Inspect `validationErrors` after the call.

## TypeScript

Declarations are bundled. The package root exports these types:

| Type | Meaning |
|---|---|
| `DefaultOptions<T>` | optional `defaultsTo` value for non-required scalar getters |
| `FloatOptions` | alias of `DefaultOptions<number>` for `float` |
| `BoolOptions` | alias of `DefaultOptions<boolean>` for `boolean` |
| `StringOptions` | optional `oneOf` constraint for string getters |
| `IntegerOptions` | optional inclusive `min` and `max` bounds for integer getters and number aliases |
| `IValidationSchema` | one schema entry of `keyTypeValueValidation` |
| `ValidationRules` | rules of `jsonValidation` |
| `KeyTypeValueValidationRules` | rules of `keyTypeValueValidation` |
| `ValueTypeString` | `"string" \| "number" \| "boolean" \| "object"` |
| `ValueType` | `string \| number \| boolean \| object` |
| `InputObject` | `Record<string, ValueType>` |
| `Input` | `InputObject \| InputObject[]`, the data of `jsonValidation` |
| `IResValue` | the object built by `keyTypeValueValidation` |
| `IErrorValidation` | `{ key: string; message: string; }` |

```ts
import { getEnvironmentVariables } from "@bafx/env-setup";
import type { KeyTypeValueValidationRules, ValidationRules } from "@bafx/env-setup";
```

The build is CommonJS and can be imported from ESM:

```ts
import { getEnvironmentVariables } from "@bafx/env-setup";
```

```js
const { getEnvironmentVariables } = require("@bafx/env-setup");
```

## Testing your configuration code

`getEnvironmentVariables` accepts any `NodeJS.ProcessEnv` object, so configuration code can be unit tested without touching `process.env`:

```ts
import { getEnvironmentVariables } from "@bafx/env-setup";

it("reports a missing port", () => {
    const env = getEnvironmentVariables({ HOST: "localhost" });
    env.stringRequired("HOST");
    env.integerRequired("PORT");

    expect(env.getErrors().required).toEqual(["PORT"]);
});
```

## Development

```sh
npm ci                # install, also sets up the commit-msg hook
npm run build         # tsc into build/
npm run test:ci       # tests with 100% coverage thresholds
npm run fmt:check     # dprint check
```

Commit messages follow Conventional Commits and are checked by commitlint. They drive the changelog and the version number.

## Releases

Merge Conventional Commits into `main`, then merge the generated Release Please PR. CI creates the GitHub release and
publishes to npm using the configured trusted publisher.
