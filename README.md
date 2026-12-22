# @bafx/env-setup

Read environment variables as typed values, set defaults, and catch configuration errors before your app starts. No runtime dependencies.

```ts
const port = env.integer("PORT", { min: 1, max: 65535, defaultsTo: 8080 });
const host = env.stringRequired("HOST");
const report = env.getErrorReport();
if (report) {
    console.error(report);
    process.exit(1);
}
```

## Install

```sh
npm install @bafx/env-setup
```

Requires **Node.js 22+**. TypeScript projects also need `@types/node`.

## Quick start

Read your configuration first, then validate it before starting the app:

```ts
import { getEnvironmentVariables } from "@bafx/env-setup";

const env = getEnvironmentVariables();

const config = {
    host: env.stringRequired("HOST"),
    port: env.integer("PORT", { min: 1, max: 65535, defaultsTo: 8080 }),
    debug: env.boolean("DEBUG", { defaultsTo: false }),
    mode: env.string("MODE", { oneOf: ["development", "production"], defaultsTo: "development" }),
};

const report = env.getErrorReport();
if (report) {
    console.error(report);
    process.exit(1);
}

// Start your app using config.
```

With `HOST=localhost`, the config is:

```json
{ "host": "localhost", "port": 8080, "debug": false, "mode": "development" }
```

With `HOST` missing and `PORT=70000`, the example prints:

```text
Invalid environment configuration

Missing or invalid required variables:
  - HOST - required, type: string

Validation errors:
  - PORT: Value is not a safe integer between 1 and 65535
```

The example then exits with status `1`, without a stack trace. When configuration is valid, `getErrorReport()` returns `undefined` and startup continues. The library itself does not log or exit.

The library reads `process.env`; load any `.env` files before reading your config.

## Find what you need

- [Choose a getter](#choose-a-getter)
- [Set defaults](#set-defaults)
- [Restrict allowed values](#restrict-allowed-values)
- [Handle validation errors](#handle-validation-errors)
- [Read arrays](#read-arrays)
- [Validate JSON](#validate-json)
- [Test your configuration](#test-your-configuration)
- [TypeScript types](#typescript-types)
- [Parsing details](#parsing-details)
- [Development](#development)

## Choose a getter

Create an accessor with `getEnvironmentVariables()`. It uses `process.env` by default, or accepts your own `NodeJS.ProcessEnv` object:

```ts
const env = getEnvironmentVariables({ HOST: "localhost", PORT: "8080" });
```

Every getter reads the current value when called.

| Value | Optional getter | Required getter | Accepted values |
|---|---|---|---|
| String | `env.string("HOST")` | `env.stringRequired("HOST")` | Raw, untrimmed text |
| Integer | `env.integer("PORT")` | `env.integerRequired("PORT")` | Safe integers, such as `8080` or `-5` |
| Float | `env.float("RATIO")` | `env.floatRequired("RATIO")` | Finite numbers within the supported safe range, such as `1.5` |
| Boolean | `env.boolean("DEBUG")` | `env.booleanRequired("DEBUG")` | `true`, `false`, `1`, `0`, case-insensitive |

Optional getters return a value or `undefined`. Invalid values add an entry to `validationErrors`. Missing optional variables do not add an error.

Required getters also record the variable as required. Missing, empty, or invalid required values fail validation. Their TypeScript return types are non-optional for convenience, but the runtime value can still be `undefined`. **Validate before using the config.**

`number` and `numberRequired` are deprecated aliases of `integer` and `integerRequired`.

## Set defaults

Optional scalar getters accept `defaultsTo` in their second argument:

```ts
env.string("HOST", { defaultsTo: "localhost" });
env.integer("PORT", { defaultsTo: 8080 });
env.float("RATIO", { defaultsTo: 1.5 });
env.boolean("DEBUG", { defaultsTo: false });
```

A default is used when the variable is missing or exactly `""`. A present value takes precedence, including whitespace-only strings.

- Defaults must have the getter's result type. `0`, `false`, and `""` are valid defaults.
- Defaults go through the same validation as environment values.
- An invalid present value is reported as an error; it does not fall back to the default.
- Required getters, arrays, and JSON helpers do not accept defaults.

Defaults do not change `process.env` or affect later required reads. Return types remain optional because validation can fail.

## Restrict allowed values

### String choices with `oneOf`

```ts
const mode = env.string("MODE", {
    oneOf: ["development", "production"],
    defaultsTo: "development",
});
// Type: "development" | "production" | undefined

env.stringRequired("LOG_LEVEL", { oneOf: ["info", "warn", "error"] });
```

Matching is exact and case-sensitive, without trimming. Readonly arrays are supported. TypeScript infers the allowed literal union, and a default must belong to that union. An empty `oneOf` list rejects every present value.

### Integer bounds with `min` and `max`

```ts
env.integer("PORT", { min: 1, max: 65535, defaultsTo: 8080 });
env.integerRequired("WORKERS", { min: 1, max: 6 });
```

Bounds are inclusive. An omitted `min` uses `Number.MIN_SAFE_INTEGER`; an omitted `max` uses `Number.MAX_SAFE_INTEGER`. Values must always be safe integers, even with wider explicit bounds.

## Handle validation errors

### Get a readable report with `getErrorReport()`

```ts
const report = env.getErrorReport();
if (report) {
    console.error(report);
    process.exit(1);
}
```

Call after all getters. Returns a formatted string if there are missing or invalid required variables, or any collected validation errors. Returns `undefined` when valid. It does not log, throw, or exit; your application decides whether to display the report, throw an error, or stop startup.

Required entries include the expected type and configured constraints:

```text
  - HOST - required, type: string
  - PORT - required, type: integer, min: 5, max: 700
  - MODE - required, type: string, oneOf: ["A","B"]
```

Received values and JSON payloads are omitted from diagnostic messages. Repeated identical requirements appear once; different requirements for one variable are separated by semicolons. The formatter is internal.

### Handle errors yourself with `getErrors()`

```ts
const { required, validationErrors } = env.getErrors();

if (required.length > 0 || validationErrors.length > 0) {
    // Report or handle the errors in your application.
}
```

`getErrors()` takes no arguments and does **not** log, throw, or exit. It returns:

| Field | Contents |
|---|---|
| `required` | Missing or invalid required names, once each, in first request order |
| `validationErrors` | Collected `{ key: string, message: string }` errors; the same array as `env.validationErrors` |

Required values are checked again on every call. If a name was read with several required getters, it fails when any of those requirements fail.

Validation errors accumulate from getters and JSON helpers. Fixing an environment value does not clear an error already collected. Repeating the same scalar error with the same key and constraint does not add a duplicate. Neither `getErrors()` nor `getErrorReport()` adds validation errors while checking required values.

## Read arrays

Use numbered variables for a list of comma-separated rows:

```sh
SERVERS_0="10.0.0.1, 10.0.0.2"
SERVERS_1="10.0.1.1"
```

```ts
env.array("SERVERS_", bits => bits);
// [["10.0.0.1", "10.0.0.2"], ["10.0.1.1"]]

env.array("PORTS_", bits => bits.map(Number));
// With PORTS_0="80,443": [[80, 443]]
```

`array<T>(property: string, mapFunction: (bits: string[]) => T): T[]` appends an index starting at `0`. Include any separator in the property name yourself.

Reading stops at the first missing or empty variable. Each comma-separated piece is trimmed; empty pieces are kept (`"a,,b"` becomes `["a", "", "b"]`). Arrays do not register required variables or collect validation errors.

## Validate JSON

These helpers validate **already parsed data**. Call `JSON.parse()` yourself; JSON syntax errors are thrown by that call.

### Check object fields

```ts
// FEATURES='{"maxUsers":100,"beta":true}'
const features = env.jsonValidation(JSON.parse(env.stringRequired("FEATURES")), {
    required: ["maxUsers"],
    typeValidation: { maxUsers: "number", beta: "boolean" },
});

const report = env.getErrorReport();
if (report) {
    console.error(report);
    process.exit(1);
}
```

`jsonValidation(data, rules)` accepts an object or an array of objects. Rules apply to every object:

| Rule | Meaning |
|---|---|
| `required` | Keys that must be present. `undefined` counts as missing. |
| `typeValidation` | Expected `typeof` for each listed field: `string`, `number`, `boolean`, or `object`. Absent fields are skipped. |

Returns the same data instance when valid. On failure, returns `undefined` and appends errors to `validationErrors`. Missing fields are checked before field types.

### Build an object from a schema

```ts
const settings = env.keyTypeValueValidation([
    { key: "name", type: "string", value: "demo" },
    { key: "retries", type: "number", value: 3 },
], { required: ["name"] });
// { name: "demo", retries: 3 }
```

`keyTypeValueValidation(schema, rules)` turns `{ key, type, value }` entries into an object. It accepts the same rules as `jsonValidation`, plus `customTypeMapping` for custom type names:

```ts
const schema = JSON.parse('[{"key":"retries","type":"int","value":3}]');
const settings = env.keyTypeValueValidation(schema, { customTypeMapping: { int: "number" } });
// { retries: 3 }
```

Entries with mismatched value types are omitted and produce validation errors. The result can be partial, or `{}` if every entry fails. An invalid schema or a failure of the final object's `required` / `typeValidation` rules returns `undefined`.

<details>
<summary>JSON validation details and limitations</summary>

- Schema entries must be objects containing `key`, `type`, and a defined `value`. Unknown types fail unless listed in `customTypeMapping`.
- `jsonValidation` checks array elements are objects, but does not validate the top-level shape otherwise. Pass a plain object or an array of plain objects. For example, `null` with required fields throws a `TypeError`.
- Type checks use JavaScript's `typeof`. An `object` field therefore accepts `null`, arrays, and `Date` instances.
- Missing keys and malformed entries use the error key `typeError`; field type mismatches use `jsonSemanticError`. Unknown schema types and schema value mismatches use the entry's key.

</details>

## Test your configuration

Pass a plain environment object to avoid changing `process.env`. Use `getErrors()` to inspect failures without exiting the test process:

```ts
import { getEnvironmentVariables } from "@bafx/env-setup";

it("reports a missing port", () => {
    const env = getEnvironmentVariables({ HOST: "localhost" });
    env.stringRequired("HOST");
    env.integerRequired("PORT");

    expect(env.getErrors()).toEqual({ required: ["PORT"], validationErrors: [] });
});
```

## TypeScript types

Declarations are bundled. The package supports both imports:

```ts
import { getEnvironmentVariables } from "@bafx/env-setup";
```

```js
const { getEnvironmentVariables } = require("@bafx/env-setup");
```

Options can also be imported from the package root:

```ts
import type { BoolOptions, FloatOptions, IntegerOptions, StringOptions } from "@bafx/env-setup";

const portOptions: IntegerOptions = { min: 1, max: 65535, defaultsTo: 8080 };
```

| Type | Fields or purpose |
|---|---|
| `DefaultOptions<T>` | `defaultsTo?: T` |
| `StringOptions<T>` | Extends default options; adds `oneOf?: readonly T[]` |
| `IntegerOptions` | Extends default options for numbers; adds `min?: number`, `max?: number` |
| `FloatOptions` | Alias of `DefaultOptions<number>` |
| `BoolOptions` | Alias of `DefaultOptions<boolean>` |
| `ValidationRules` | `required?: string[]`, `typeValidation?: Record<string, ValueTypeString>` |
| `KeyTypeValueValidationRules` | Extends validation rules; adds `customTypeMapping?: Record<string, ValueTypeString>` |
| `IValidationSchema` | One `{ key, type, value }` schema entry |
| `IErrorValidation` | `{ key: string, message: string }` |
| `ValueTypeString` | `"string" \| "number" \| "boolean" \| "object"` |
| `ValueType` | `string \| number \| boolean \| object` |
| `InputObject` | `Record<string, ValueType>` |
| `Input` | `InputObject \| InputObject[]` |
| `IResValue` | Object built by `keyTypeValueValidation` |

Required string and integer getters accept the corresponding options with `defaultsTo` omitted. Required float and boolean getters take only a variable name.

## Parsing details

| Input | String getter | Integer, float, and boolean getters |
|---|---|---|
| Missing | Default or `undefined` | Default or `undefined` |
| Empty string `""` | Default or `""` | Default or `undefined` |
| Whitespace-only | Kept as-is, unless rejected by `oneOf` | Rejected |
| Surrounding whitespace | Kept as-is | Trimmed before parsing |

Required getters do not use defaults. An empty string always counts as missing for required validation, even if a string `oneOf` list allows `""`. A whitespace-only required string passes unless a `oneOf` constraint rejects it.

<details>
<summary>Numeric formats and precision</summary>

Both numeric getters use `Number()` to parse values. They accept decimal numbers, hex (`0x1A`), binary (`0b101`), octal (`0o17`), exponents (`1e3`), a leading plus, and surrounding whitespace. An integer getter accepts a format only when its parsed result is a safe integer.

| Example | `integer` | `float` |
|---|---|---|
| `"42"`, `"007"`, `"1.0"`, `"1e3"`, `"0x1A"` | Accepted | Accepted |
| `"3.14"`, `".5"`, `"1e-3"` | Rejected | Accepted |
| `"abc"`, `"12px"`, `"NaN"`, `"Infinity"` | Rejected | Rejected |
| `"9007199254740993"`, `"1e20"` | Rejected | Rejected |

Signed hex, binary, and octal inputs such as `"-0x1A"` are rejected. Prefixes can use either case. `"5."` is accepted by both numeric getters; `".5e1"` gives `5`. `"-0"` gives `-0`.

JavaScript rounds numbers to double precision before validation. For example, `"1.0000000000000001"` becomes `1`. `float` rejects non-finite numbers and integers outside the safe integer range; all representable doubles beyond that range are integers.

</details>

## Development

```sh
npm ci                # install dependencies and the commit-msg hook
npm run build         # compile TypeScript into build/
npm run test:ci       # run tests with 100% coverage thresholds
npm run fmt:check     # check formatting
```

Commit messages follow Conventional Commits and are checked by commitlint. They drive the changelog and version number.

### Releases

Merge Conventional Commits into `main`, then merge the generated Release Please PR. CI creates the GitHub release and publishes to npm.
