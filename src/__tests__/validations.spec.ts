import {
    getMissingKeys,
    getMissingKeysForMany,
    getValidatedSchema,
    getValidationSchemaErrors,
    hasCorrectType,
    isObject,
    IValidationSchema,
    validate,
    validateArrayOfObjects,
    validateKeyValueTypeSchema,
} from "../validation";

type IType = "number" | "string" | "boolean" | "object";
describe("envValidation", () => {
    describe("isObject", () => {
        it("should return true for a non-empty object", () => {
            expect(isObject({ key: "value" })).toEqual(true);
        });

        it("should return true for an empty object", () => {
            expect(isObject({})).toEqual(true);
        });

        it("should return false for a non-object value.", () => {
            expect(isObject(undefined)).toEqual(false);
            expect(isObject(null)).toEqual(false);
            expect(isObject([])).toEqual(false);
            expect(isObject("string")).toEqual(false);
            expect(isObject(true)).toEqual(false);
            expect(isObject(() => {})).toEqual(false);
            expect(isObject(new Date())).toEqual(false);
        });
    });

    describe("getMissingKeys", () => {
        it("should return empty array when all required keys are present", () => {
            const source = {
                key1: "value1",
                key2: 42,
                key3: true,
            };
            const requiredKeys = ["key1", "key2", "key3"];
            const result = getMissingKeys(source, requiredKeys);
            expect(result.missingKeys).toEqual([]);
        });

        it("should return array of missing keys when some required keys are missing", () => {
            const source = {
                key1: "value1",
                key3: true,
            };
            const requiredKeys = ["key1", "key2", "key3"];
            const result = getMissingKeys(source, requiredKeys);
            expect(result.missingKeys).toEqual(["key2"]);
        });

        it("should return array of all required keys when source object is empty", () => {
            const source = {};
            const requiredKeys = ["key1", "key2", "key3"];
            const result = getMissingKeys(source, requiredKeys);
            expect(result.missingKeys).toEqual(["key1", "key2", "key3"]);
        });

        it("should return empty array when there are no required keys", () => {
            const source = {
                key1: "value1",
                key2: 42,
                key3: true,
            };
            const requiredKeys: string[] = [];
            const result = getMissingKeys(source, requiredKeys);
            expect(result.missingKeys).toEqual([]);
        });
    });

    describe("getMissingKeysForMany", () => {
        it("should return an array of missing keys for each source object", () => {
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

        it("should return empty array for each source object when all required keys are present", () => {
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

        it("should return an empty array for each source object when required keys are empty", () => {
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
        it("should return false when provided number but required string", () => {
            expect(hasCorrectType({ key: "name", value: 8, type: "string" })).toEqual(false);
        });
        it("should return false when provided number but required boolean", () => {
            expect(hasCorrectType({ key: "hasJob", value: 8, type: "boolean" })).toEqual(false);
        });
        it("should return false when provided string but required number", () => {
            expect(hasCorrectType({ key: "age", value: "4", type: "number" })).toEqual(false);
        });
        it("should return true when correct type is provided - string", () => {
            expect(hasCorrectType({ key: "name", type: "string", value: "Filip" })).toEqual(true);
        });
        it("should return true when correct type is provided - boolean", () => {
            expect(hasCorrectType({ key: "hasJob", type: "boolean", value: false })).toEqual(true);
        });
        it("should return true when correct type is provided - number", () => {
            expect(hasCorrectType({ key: "age", type: "number", value: 88 })).toEqual(true);
        });
        it("should return true when correct type is provided - object", () => {
            expect(hasCorrectType({ key: "point", type: "object", value: { x: 1, y: 2 } })).toEqual(true);
        });
        it("should return false when provided string but required object", () => {
            expect(hasCorrectType({ key: "animal", value: "cat", type: "object" })).toEqual(false);
        });
    });

    describe("validateArrayOfObjects", () => {
        it("should return empty array for an array of objects", () => {
            const array = [
                { key: "name", value: "Robert", type: "string" as IType },
                { key: "age", value: 25, type: "number" as IType },
                { key: "isStudent", value: true, type: "boolean" as IType },
            ];
            const result = validateArrayOfObjects(array);
            expect(result).toEqual([]);
        });

        it("should return error for non-array input", () => {
            const nonArray = "not an array";
            const result = validateArrayOfObjects(nonArray as unknown as any[]);
            expect(result).toEqual([{
                key: "typeError",
                message: `Parsed value is not an Array! Received: "not an array"`,
            }]);
        });

        it("should return error for array with non-object elements", () => {
            const arrayWithNonObjects = [1, "string", true];
            const result = validateArrayOfObjects(arrayWithNonObjects as unknown as IValidationSchema[]);
            expect(result).toEqual([{
                key: "typeError",
                message: `Parsed value is not an Object! Received: [1,"string",true]`,
            }]);
        });

        it("should return valid result for an empty array", () => {
            const emptyArray: [] = [];
            const result = validateArrayOfObjects(emptyArray);
            expect(result).toEqual([]);
        });
    });

    describe("getValidationSchemaErrors", () => {
        it("should return an error if schema contains non-object elements", () => {
            const invalidSchema = [1, 2, 3];
            const result = getValidationSchemaErrors(invalidSchema as unknown as IValidationSchema[], {});
            expect(result).toEqual([
                { key: "typeError", message: `Object '1' is missing keys: ["key","type","value"]` },
                { key: "typeError", message: `Object '2' is missing keys: ["key","type","value"]` },
                { key: "typeError", message: `Object '3' is missing keys: ["key","type","value"]` },
            ]);
        });

        it("should return an error if schema objects have missing keys", () => {
            const invalidSchema = [{}, {}, {}];
            const result = getValidationSchemaErrors(invalidSchema as IValidationSchema[], {});
            expect(result).toEqual([
                { key: "typeError", message: `Object '{}' is missing keys: ["key","type","value"]` },
                { key: "typeError", message: `Object '{}' is missing keys: ["key","type","value"]` },
                { key: "typeError", message: `Object '{}' is missing keys: ["key","type","value"]` },
            ]);
        });

        it("should return an error if schema objects have invalid types", () => {
            const invalidSchema = [
                { key: "name", value: "Vincenzo", type: "string" },
                { key: "age", value: 25, type: "number" },
                { key: "isStudent", value: true, type: "bool" },
            ];
            const result = getValidationSchemaErrors(invalidSchema as IValidationSchema[], {});
            expect(result).toEqual([{ key: "isStudent", message: `Type 'bool' is not valid type.` }]);
        });

        it("should return non-error result if type mapping is defined", () => {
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

        it("should return non-error result for a valid schema", () => {
            const schema = [
                { key: "name", value: "Florian", type: "string" },
                { key: "age", value: 25, type: "number" },
                { key: "isStudent", value: true, type: "boolean" },
            ];
            const result = getValidationSchemaErrors(schema as IValidationSchema[], {});
            expect(result).toEqual([]);
        });
    });

    describe("getValidatedSchema", () => {
        it("should return valid result for a valid schema", () => {
            const schema = [
                { key: "name", type: "string" as IType, value: "Petr" },
                { key: "age", type: "number" as IType, value: 25 },
                { key: "isStudent", type: "boolean" as IType, value: true },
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

        it("should return empty object for an empty schema", () => {
            const schema: [] = [];
            const result = getValidatedSchema(schema);
            expect(result).toEqual({ result: {} });
        });

        it("should handle schema with duplicate keys by overwriting previous values", () => {
            const schema = [
                { key: "name", type: "string" as IType, value: "Petr" },
                { key: "name", type: "string" as IType, value: "Pavel" },
            ];
            const result = getValidatedSchema(schema);
            expect(result).toEqual({
                result: {
                    name: "Pavel",
                },
            });
        });

        it("should handle schema with missing values", () => {
            const schema = [
                { key: "name", type: "string" as IType, value: "David" },
                { key: "age", type: "number" as IType },
                { key: "isStudent", type: "boolean" as IType, value: true },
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
    });

    describe("validate", () => {
        it("should return error, when required field is missing", () => {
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

        it("should return error, when type of field value is incorrect", () => {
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

        it("should return validated json", () => {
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
    });

    describe("validateKeyValueTypeSchema", () => {
        it("should return valid result for a valid source", () => {
            const source = [
                { key: "name", value: "Ladislav", type: "string" as IType },
                { key: "age", value: 25, type: "number" as IType },
                { key: "isStudent", value: true, type: "boolean" as IType },
            ];
            const result = validateKeyValueTypeSchema(source, {});
            expect(result).toEqual({
                result: { age: 25, isStudent: true, name: "Ladislav" },
            });
        });

        it("should return errors for an array of non-objects", () => {
            const source = [1, "string", true];
            const result = validateKeyValueTypeSchema(source as unknown as IValidationSchema[], {});
            expect(result).toEqual({
                errors: [{ key: "typeError", message: `Parsed value is not an Object! Received: [1,"string",true]` }],
            });
        });

        it("should return errors for a validation schema with missing keys", () => {
            const source = [
                { key: "name", value: "Jakub", type: "string" },
                { key: "age", value: 25 },
            ];
            const result = validateKeyValueTypeSchema(source as IValidationSchema[], {});
            expect(result).toEqual({
                errors: [{ key: "typeError", message: `Object '{"key":"age","value":25}' is missing keys: ["type"]` }],
            });
        });

        it("should return errors for a validation schema with invalid types", () => {
            const source = [
                { key: "name", value: "Jan", type: "string" as IType },
                { key: "age", value: "25", type: "number" as IType },
                { key: "isStudent", value: "true", type: "boolean" as IType },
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
    });
});
