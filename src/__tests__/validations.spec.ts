import {
    getMissingKeys,
    getMissingKeysForMany,
    getValidatedSchema,
    getValidationSchemaErrors,
    hasCorrectType,
    Input,
    InputObject,
    isObject,
    IValidationSchema,
    validate,
    validateArrayOfObjects,
    validateJsonSemantics,
    validateKeyValueTypeSchema,
} from "../validation";

describe("validation", () => {
    describe("isObject", () => {
        it("returns true for a non-empty object", () => {
            expect(isObject({ key: "value" })).toEqual(true);
        });

        it("returns true for an empty object", () => {
            expect(isObject({})).toEqual(true);
        });

        it("returns false for a non-object value", () => {
            expect(isObject(undefined)).toEqual(false);
            expect(isObject(null)).toEqual(false);
            expect(isObject([])).toEqual(false);
            expect(isObject("string")).toEqual(false);
            expect(isObject(true)).toEqual(false);
            expect(isObject(() => {})).toEqual(false);
            expect(isObject(new Date())).toEqual(false);
        });

        it("accepts other object instances, rejects primitives", () => {
            expect(isObject(new Map())).toEqual(true);
            expect(isObject(Object.create(null))).toEqual(true);
            expect(isObject(0)).toEqual(false);
            expect(isObject("")).toEqual(false);
            expect(isObject(NaN)).toEqual(false);
        });
    });

    describe("getMissingKeys", () => {
        it("returns empty array when all required keys are present", () => {
            const source = {
                key1: "value1",
                key2: 42,
                key3: true,
            };
            const requiredKeys = ["key1", "key2", "key3"];
            const result = getMissingKeys(source, requiredKeys);
            expect(result.missingKeys).toEqual([]);
        });

        it("returns only the missing keys", () => {
            const source = {
                key1: "value1",
                key3: true,
            };
            const requiredKeys = ["key1", "key2", "key3"];
            const result = getMissingKeys(source, requiredKeys);
            expect(result.missingKeys).toEqual(["key2"]);
        });

        it("returns all required keys for empty source", () => {
            const source = {};
            const requiredKeys = ["key1", "key2", "key3"];
            const result = getMissingKeys(source, requiredKeys);
            expect(result.missingKeys).toEqual(["key1", "key2", "key3"]);
        });

        it("returns empty array when there are no required keys", () => {
            const source = {
                key1: "value1",
                key2: 42,
                key3: true,
            };
            const requiredKeys: string[] = [];
            const result = getMissingKeys(source, requiredKeys);
            expect(result.missingKeys).toEqual([]);
        });

        it("N-08 treats key with undefined value as missing", () =>
            expect(getMissingKeys({ a: undefined, b: null, c: 0 }, ["a", "b", "c"]).missingKeys).toEqual(["a"]));
    });

    describe("getMissingKeysForMany", () => {
        it("returns an array of missing keys for each source object", () => {
            const sources = [
                { key1: "value1", key2: 42 },
                { key1: "value2" },
                { key2: 42 },
                {},
            ];
            const requiredKeys = ["key1", "key2"];
            const result = getMissingKeysForMany(sources, requiredKeys);

            const expectedResults = [
                { missingKeys: [], source: { key1: "value1", key2: 42 } },
                { missingKeys: ["key2"], source: { key1: "value2" } },
                { missingKeys: ["key1"], source: { key2: 42 } },
                { missingKeys: ["key1", "key2"], source: {} },
            ];

            result.forEach((item, index) => {
                expect(item.missingKeys).toEqual(expectedResults[index].missingKeys);
                expect(item.source).toEqual(expectedResults[index].source);
            });
        });

        it("returns empty arrays when every source has all keys", () => {
            const sources = [
                { key1: "value1", key2: 42 },
                { key1: "value2", key2: "value3" },
            ];
            const requiredKeys = ["key1", "key2"];
            const result = getMissingKeysForMany(sources, requiredKeys);

            const expectedResults = [
                { missingKeys: [], source: { key1: "value1", key2: 42 } },
                { missingKeys: [], source: { key1: "value2", key2: "value3" } },
            ];

            result.forEach((item, index) => {
                expect(item.missingKeys).toEqual(expectedResults[index].missingKeys);
                expect(item.source).toEqual(expectedResults[index].source);
            });
        });

        it("returns empty arrays when no keys are required", () => {
            const sources = [
                { key1: "value1", key2: 42 },
                { key1: "value2" },
                { key2: 42 },
                {},
            ];
            const requiredKeys: string[] = [];
            const result = getMissingKeysForMany(sources, requiredKeys);

            const expectedResults = [
                { missingKeys: [], source: { key1: "value1", key2: 42 } },
                { missingKeys: [], source: { key1: "value2" } },
                { missingKeys: [], source: { key2: 42 } },
                { missingKeys: [], source: {} },
            ];

            result.forEach((item, index) => {
                expect(item.missingKeys).toEqual(expectedResults[index].missingKeys);
                expect(item.source).toEqual(expectedResults[index].source);
            });
        });
    });

    describe("hasCorrectType", () => {
        it("returns false when provided number but required string", () => {
            expect(hasCorrectType({ key: "name", value: 8, type: "string" })).toEqual(false);
        });
        it("returns false when provided number but required boolean", () => {
            expect(hasCorrectType({ key: "hasJob", value: 8, type: "boolean" })).toEqual(false);
        });
        it("returns false when provided string but required number", () => {
            expect(hasCorrectType({ key: "age", value: "4", type: "number" })).toEqual(false);
        });
        it("returns true when correct type is provided - string", () => {
            expect(hasCorrectType({ key: "name", type: "string", value: "Filip" })).toEqual(true);
        });
        it("returns true when correct type is provided - boolean", () => {
            expect(hasCorrectType({ key: "hasJob", type: "boolean", value: false })).toEqual(true);
        });
        it("returns true when correct type is provided - number", () => {
            expect(hasCorrectType({ key: "age", type: "number", value: 88 })).toEqual(true);
        });
        it("returns true when correct type is provided - object", () => {
            expect(hasCorrectType({ key: "point", type: "object", value: { x: 1, y: 2 } })).toEqual(true);
        });
        it("returns false when provided string but required object", () => {
            expect(hasCorrectType({ key: "animal", value: "cat", type: "object" })).toEqual(false);
        });

        it("resolves custom type name through customTypesMapping", () => {
            const entry = { key: "isStudent", type: "bool", value: true };

            expect(hasCorrectType(entry as IValidationSchema, { bool: "boolean" })).toEqual(true);
            expect(hasCorrectType({ ...entry, value: "true" } as IValidationSchema, { bool: "boolean" })).toEqual(
                false,
            );
        });

        it("falls back to the schema type without a mapping entry", () =>
            expect(hasCorrectType({ key: "name", type: "string", value: "Filip" }, { bool: "boolean" })).toEqual(true));
    });

    describe("validateArrayOfObjects", () => {
        it("returns empty array for an array of objects", () => {
            const array: IValidationSchema[] = [
                { key: "name", value: "Robert", type: "string" },
                { key: "age", value: 25, type: "number" },
                { key: "isStudent", value: true, type: "boolean" },
            ];
            const result = validateArrayOfObjects(array);
            expect(result).toEqual([]);
        });

        it("returns error for non-array input", () => {
            const nonArray = "not an array";
            const result = validateArrayOfObjects(nonArray as unknown as Input);
            expect(result).toEqual([{
                key: "typeError",
                message: `Parsed value is not an Array! Received: "not an array"`,
            }]);
        });

        it("returns error for array with non-object elements", () => {
            const arrayWithNonObjects = [1, "string", true];
            const result = validateArrayOfObjects(arrayWithNonObjects as unknown as IValidationSchema[]);
            expect(result).toEqual([{
                key: "typeError",
                message: `Parsed value is not an Object! Received: [1,"string",true]`,
            }]);
        });

        it("returns valid result for an empty array", () => {
            const emptyArray: [] = [];
            const result = validateArrayOfObjects(emptyArray);
            expect(result).toEqual([]);
        });

        it.each([
            [[null], "[null]"],
            [[[1]], "[[1]]"],
            [[new Date(0)], "[\"1970-01-01T00:00:00.000Z\"]"],
        ])(
            "rejects %j as array of objects",
            (input, received) =>
                expect(validateArrayOfObjects(input as unknown as Input)).toEqual([
                    { key: "typeError", message: `Parsed value is not an Object! Received: ${received}` },
                ]),
        );
    });

    describe("getValidationSchemaErrors", () => {
        it("returns an error if schema contains non-object elements", () => {
            const invalidSchema = [1, 2, 3];
            const result = getValidationSchemaErrors(invalidSchema as unknown as IValidationSchema[], {});
            expect(result).toEqual([
                { key: "typeError", message: `Object '1' is missing keys: ["key","type","value"]` },
                { key: "typeError", message: `Object '2' is missing keys: ["key","type","value"]` },
                { key: "typeError", message: `Object '3' is missing keys: ["key","type","value"]` },
            ]);
        });

        it("returns an error if schema objects have missing keys", () => {
            const invalidSchema = [{}, {}, {}];
            const result = getValidationSchemaErrors(invalidSchema as IValidationSchema[], {});
            expect(result).toEqual([
                { key: "typeError", message: `Object '{}' is missing keys: ["key","type","value"]` },
                { key: "typeError", message: `Object '{}' is missing keys: ["key","type","value"]` },
                { key: "typeError", message: `Object '{}' is missing keys: ["key","type","value"]` },
            ]);
        });

        it("returns an error if schema objects have invalid types", () => {
            const invalidSchema = [
                { key: "name", value: "Vincenzo", type: "string" },
                { key: "age", value: 25, type: "number" },
                { key: "isStudent", value: true, type: "bool" },
            ];
            const result = getValidationSchemaErrors(invalidSchema as IValidationSchema[], {});
            expect(result).toEqual([{ key: "isStudent", message: `Type 'bool' is not valid type.` }]);
        });

        it("returns non-error result if type mapping is defined", () => {
            const invalidSchema = [
                { key: "name", value: "Vincenzo", type: "string" },
                { key: "age", value: 25, type: "number" },
                { key: "isStudent", value: true, type: "bool" },
            ];
            const result = getValidationSchemaErrors(invalidSchema as IValidationSchema[], {
                customTypeMapping: { bool: "boolean" },
            });
            expect(result).toEqual([]);
        });

        it("returns non-error result for a valid schema", () => {
            const schema = [
                { key: "name", value: "Florian", type: "string" },
                { key: "age", value: 25, type: "number" },
                { key: "isStudent", value: true, type: "boolean" },
            ];
            const result = getValidationSchemaErrors(schema as IValidationSchema[], {});
            expect(result).toEqual([]);
        });

        it("ignores extra keys on schema entries", () =>
            expect(getValidationSchemaErrors([{ key: "a", type: "string", value: "x", extra: 1 }], {})).toEqual([]));
        it("N-08 reports entry with undefined value as missing value key", () =>
            expect(getValidationSchemaErrors([{ key: "a", type: "string", value: undefined }], {})).toEqual([
                { key: "typeError", message: `Object '{"key":"a","type":"string"}' is missing keys: ["value"]` },
            ]));
        it("returns empty array for empty schema", () => expect(getValidationSchemaErrors([], {})).toEqual([]));

        it("reports only missing keys when types are invalid too", () => {
            const schema = [{ key: "a", value: 1 }, {
                key: "b",
                type: "bool",
                value: true,
            }] as unknown as IValidationSchema[];

            expect(getValidationSchemaErrors(schema, {})).toEqual([
                { key: "typeError", message: `Object '{"key":"a","value":1}' is missing keys: ["type"]` },
            ]);
        });

        it("accepts any type name listed in customTypeMapping", () => {
            const schema = [{ key: "n", type: "int", value: 1 }];

            expect(getValidationSchemaErrors(schema as IValidationSchema[], { customTypeMapping: { int: "number" } }))
                .toEqual([]);
        });
    });

    describe("getValidatedSchema", () => {
        it("returns valid result for a valid schema", () => {
            const schema: IValidationSchema[] = [
                { key: "name", type: "string", value: "Petr" },
                { key: "age", type: "number", value: 25 },
                { key: "isStudent", type: "boolean", value: true },
            ];
            const result = getValidatedSchema(schema);
            expect(result).toEqual({
                result: {
                    name: "Petr",
                    age: 25,
                    isStudent: true,
                },
            });
        });

        it("returns empty object for an empty schema", () => {
            const schema: [] = [];
            const result = getValidatedSchema(schema);
            expect(result).toEqual({ result: {} });
        });

        it("overwrites earlier values of duplicate keys", () => {
            const schema: IValidationSchema[] = [
                { key: "name", type: "string", value: "Petr" },
                { key: "name", type: "string", value: "Pavel" },
            ];
            const result = getValidatedSchema(schema);
            expect(result).toEqual({
                result: {
                    name: "Pavel",
                },
            });
        });

        it("handles schema with missing values", () => {
            const schema: IValidationSchema[] = [
                { key: "name", type: "string", value: "David" },
                { key: "age", type: "number" },
                { key: "isStudent", type: "boolean", value: true },
            ];
            const result = getValidatedSchema(schema);
            expect(result).toEqual({
                result: { name: "David", isStudent: true },
                errors: [{
                    key: "age",
                    message: "Value 'undefined' of type 'undefined' is not assignable to type 'number'",
                }],
            });
        });

        it("reports custom type name when mapped type does not match", () => {
            const schema = [{ key: "f", type: "bool", value: "true" }];

            expect(getValidatedSchema(schema as IValidationSchema[], { bool: "boolean" })).toEqual({
                result: {},
                errors: [{ key: "f", message: "Value 'true' of type 'string' is not assignable to type 'bool'" }],
            });
        });
    });

    describe("validateJsonSemantics", () => {
        it("returns empty array for valid input", () =>
            expect(validateJsonSemantics({ a: 1 }, { required: ["a"], typeValidation: { a: "number" } })).toEqual([]));
        it("accepts empty required list", () => expect(validateJsonSemantics({ a: 1 }, { required: [] })).toEqual([]));
        it("skips type validation for fields that are not present", () =>
            expect(validateJsonSemantics({}, { typeValidation: { a: "number" } })).toEqual([]));

        it("reports only missing keys when types are invalid too", () =>
            expect(validateJsonSemantics({ a: "x" }, { required: ["b"], typeValidation: { a: "number" } })).toEqual([
                { key: "typeError", message: `Object '{"a":"x"}' is missing keys: ["b"]` },
            ]));

        it("reports every type error in typeValidation order", () =>
            expect(validateJsonSemantics({ a: "x", b: "y" }, { typeValidation: { a: "number", b: "boolean" } }))
                .toEqual([
                    {
                        key: "jsonSemanticError",
                        message: "Field: a: Value 'x' of type 'string' is not assignable to type 'number'",
                    },
                    {
                        key: "jsonSemanticError",
                        message: "Field: b: Value 'y' of type 'string' is not assignable to type 'boolean'",
                    },
                ]));

        it("reports truthy value of wrong type", () =>
            expect(validateJsonSemantics({ enabled: "yes" }, { typeValidation: { enabled: "boolean" } })).toEqual([
                {
                    key: "jsonSemanticError",
                    message: "Field: enabled: Value 'yes' of type 'string' is not assignable to type 'boolean'",
                },
            ]));

        it("N-07 checks the type of false", () => {
            expect(validateJsonSemantics({ enabled: false }, { typeValidation: { enabled: "boolean" } })).toEqual([]);
            expect(validateJsonSemantics({ enabled: false }, { typeValidation: { enabled: "string" } })).toEqual([{
                key: "jsonSemanticError",
                message: "Field: enabled: Value 'false' of type 'boolean' is not assignable to type 'string'",
            }]);
        });

        it("N-07 checks the type of 0", () => {
            expect(validateJsonSemantics({ count: 0 }, { typeValidation: { count: "number" } })).toEqual([]);
            expect(validateJsonSemantics({ count: 0 }, { typeValidation: { count: "string" } })).toEqual([{
                key: "jsonSemanticError",
                message: "Field: count: Value '0' of type 'number' is not assignable to type 'string'",
            }]);
        });

        it("N-07 checks the type of empty string", () => {
            expect(validateJsonSemantics({ name: "" }, { typeValidation: { name: "string" } })).toEqual([]);
            expect(validateJsonSemantics({ name: "" }, { typeValidation: { name: "number" } })).toEqual([{
                key: "jsonSemanticError",
                message: "Field: name: Value '' of type 'string' is not assignable to type 'number'",
            }]);
        });

        it("N-07 checks the type of null", () =>
            expect(validateJsonSemantics({ a: null } as unknown as InputObject, { typeValidation: { a: "string" } }))
                .toEqual([{
                    key: "jsonSemanticError",
                    message: "Field: a: Value 'null' of type 'object' is not assignable to type 'string'",
                }]));

        it("N-08 reports required key with undefined value", () =>
            expect(validateJsonSemantics({ a: undefined }, { required: ["a"] })).toEqual([
                { key: "typeError", message: `Object '{}' is missing keys: ["a"]` },
            ]));

        it("N-13 always returns an array", () => {
            expect(Array.isArray(validateJsonSemantics({}, {}))).toEqual(true);
            expect(Array.isArray(validateJsonSemantics({ a: "x" }, { typeValidation: { a: "number" } }))).toEqual(true);
        });
    });

    describe("validate", () => {
        it("returns error when required field is missing", () => {
            const source = {
                one: 2,
                three: "four",
                fifth: true,
            };

            expect(validate(source, { required: ["six"] })).toEqual({
                errors: [{
                    key: "typeError",
                    message: `Object '{"one":2,"three":"four","fifth":true}' is missing keys: ["six"]`,
                }],
            });
        });

        it("returns error when type of field value is incorrect", () => {
            const source = {
                one: 2,
                three: "four",
                fifth: true,
            };

            expect(validate(source, { typeValidation: { three: "number" } })).toEqual({
                errors: [{
                    key: "jsonSemanticError",
                    message: "Field: three: Value 'four' of type 'string' is not assignable to type 'number'",
                }],
            });
        });

        it("returns validated json", () => {
            const source = {
                one: 2,
                three: "four",
                six: true,
            };

            expect(validate(source, { required: ["six"], typeValidation: { three: "string" } })).toEqual({
                errors: [],
                result: source,
            });
        });

        it("validates every object of an array", () => {
            const input = [{ a: 1 }, { a: 2 }];

            expect(validate(input, { required: ["a"] })).toEqual({ errors: [], result: input });
        });

        it("returns the same input instance on success", () => {
            const input = { a: 1 };

            expect(validate(input, {}).result).toBe(input);
        });

        it("accepts empty array", () => expect(validate([], { required: ["a"] })).toEqual({ errors: [], result: [] }));

        it("reports only the element with missing key", () =>
            expect(validate([{ a: 1 }, { b: 2 }], { required: ["a"] })).toEqual({
                errors: [{ key: "typeError", message: `Object '{"b":2}' is missing keys: ["a"]` }],
            }));

        it("reports type error per element", () =>
            expect(validate([{ a: 1 }, { a: "x" }], { typeValidation: { a: "number" } })).toEqual({
                errors: [{
                    key: "jsonSemanticError",
                    message: "Field: a: Value 'x' of type 'string' is not assignable to type 'number'",
                }],
            }));
    });

    describe("validateKeyValueTypeSchema", () => {
        it("returns valid result for a valid source", () => {
            const source: IValidationSchema[] = [
                { key: "name", value: "Ladislav", type: "string" },
                { key: "age", value: 25, type: "number" },
                { key: "isStudent", value: true, type: "boolean" },
            ];
            const result = validateKeyValueTypeSchema(source, {});
            expect(result).toEqual({
                result: { age: 25, isStudent: true, name: "Ladislav" },
            });
        });

        it("returns errors for an array of non-objects", () => {
            const source = [1, "string", true];
            const result = validateKeyValueTypeSchema(source as unknown as IValidationSchema[], {});
            expect(result).toEqual({
                errors: [{ key: "typeError", message: `Parsed value is not an Object! Received: [1,"string",true]` }],
            });
        });

        it("returns errors for schema with missing keys", () => {
            const source = [
                { key: "name", value: "Jakub", type: "string" },
                { key: "age", value: 25 },
            ];
            const result = validateKeyValueTypeSchema(source as IValidationSchema[], {});
            expect(result).toEqual({
                errors: [{ key: "typeError", message: `Object '{"key":"age","value":25}' is missing keys: ["type"]` }],
            });
        });

        it("returns errors for schema with invalid types", () => {
            const source: IValidationSchema[] = [
                { key: "name", value: "Jan", type: "string" },
                { key: "age", value: "25", type: "number" },
                { key: "isStudent", value: "true", type: "boolean" },
            ];
            const result = validateKeyValueTypeSchema(source, {});
            expect(result).toEqual({
                result: { name: "Jan" },
                errors: [
                    { key: "age", message: "Value '25' of type 'string' is not assignable to type 'number'" },
                    { key: "isStudent", message: "Value 'true' of type 'string' is not assignable to type 'boolean'" },
                ],
            });
        });

        it("combines mapped and standard types in one schema", () => {
            const source = [
                { key: "name", type: "string", value: "Ladislav" },
                { key: "isStudent", type: "bool", value: true },
            ];

            expect(
                validateKeyValueTypeSchema(source as IValidationSchema[], { customTypeMapping: { bool: "boolean" } }),
            ).toEqual({
                result: { name: "Ladislav", isStudent: true },
            });
        });

        it("N-08 rejects entry with undefined value", () =>
            expect(validateKeyValueTypeSchema([{ key: "a", type: "string", value: undefined }], {})).toEqual({
                errors: [{
                    key: "typeError",
                    message: `Object '{"key":"a","type":"string"}' is missing keys: ["value"]`,
                }],
            }));
    });

    // current behavior, kept until the finding is fixed
    describe("known quirks", () => {
        it("N-06 hasCorrectType accepts null, array and Date as object", () => {
            expect(hasCorrectType({ key: "x", type: "object", value: null as unknown as object })).toEqual(true);
            expect(hasCorrectType({ key: "x", type: "object", value: [] })).toEqual(true);
            expect(hasCorrectType({ key: "x", type: "object", value: new Date() })).toEqual(true);
        });

        it("N-09 getValidatedSchema prints object values as [object Object]", () =>
            expect(getValidatedSchema([{ key: "p", type: "string", value: { x: 1 } }])).toEqual({
                result: {},
                errors: [{
                    key: "p",
                    message: "Value '[object Object]' of type 'object' is not assignable to type 'string'",
                }],
            }));

        it("N-11 validate lets a string through without rules", () =>
            expect(validate("str" as unknown as Input, {})).toEqual({ errors: [], result: "str" }));
        it("N-11 validate throws on null with required rules", () =>
            expect(() => validate(null as unknown as Input, { required: ["a"] })).toThrow(TypeError));
    });
});
