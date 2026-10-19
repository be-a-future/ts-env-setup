import { getEnvironmentVariables, IValidationSchema } from "../index";
import { Input } from "../validation";

const schema: IValidationSchema[] = [
    { key: "name", type: "string", value: "Ladislav" },
    { key: "age", type: "number", value: 25 },
    { key: "isStudent", type: "boolean", value: true },
];

describe("getEnvironmentVariables validation facade", () => {
    describe("jsonValidation", () => {
        it("returns the same object when it is valid", () => {
            const env = getEnvironmentVariables({});
            const data = { port: 8080, host: "localhost" };

            expect(env.jsonValidation(data, { required: ["host"], typeValidation: { port: "number" } })).toBe(data);
            expect(env.validationErrors).toEqual([]);
        });

        it("returns the same array when every object is valid", () => {
            const env = getEnvironmentVariables({});
            const data = [{ a: 1 }, { a: 2 }];

            expect(env.jsonValidation(data, { required: ["a"] })).toBe(data);
            expect(env.validationErrors).toEqual([]);
        });

        it("returns empty array as is", () => {
            const env = getEnvironmentVariables({});
            const data: Input = [];

            expect(env.jsonValidation(data, { required: ["a"] })).toBe(data);
            expect(env.validationErrors).toEqual([]);
        });

        it("collects missing key error and returns undefined", () => {
            const env = getEnvironmentVariables({});

            expect(env.jsonValidation({ port: 8080 }, { required: ["host"] })).toBeUndefined();
            expect(env.getErrors().validationErrors).toEqual([
                { key: "typeError", message: `Object '{"port":8080}' is missing keys: ["host"]` },
            ]);
        });

        it("collects type error and returns undefined", () => {
            const env = getEnvironmentVariables({});

            expect(env.jsonValidation({ port: "80" }, { typeValidation: { port: "number" } })).toBeUndefined();
            expect(env.validationErrors).toEqual([
                {
                    key: "jsonSemanticError",
                    message: "Field: port: Value '80' of type 'string' is not assignable to type 'number'",
                },
            ]);
        });

        it("rejects array with non object element", () => {
            const env = getEnvironmentVariables({});
            const data = [{ a: 1 }, 1] as unknown as Input;

            expect(env.jsonValidation(data, {})).toBeUndefined();
            expect(env.validationErrors).toEqual([
                { key: "typeError", message: "Parsed value is not an Object! Received: [1]" },
            ]);
        });

        it("reports only the invalid element of an array", () => {
            const env = getEnvironmentVariables({});

            expect(env.jsonValidation([{ a: 1 }, { b: 2 }], { required: ["a"] })).toBeUndefined();
            expect(env.validationErrors).toEqual([
                { key: "typeError", message: `Object '{"b":2}' is missing keys: ["a"]` },
            ]);
        });

        it("accumulates errors across calls, required untouched", () => {
            const env = getEnvironmentVariables({});
            env.jsonValidation({}, { required: ["a"] });
            env.jsonValidation({}, { required: ["b"] });

            expect(env.validationErrors).toHaveLength(2);
            expect(env.getErrors().required).toEqual([]);
        });
    });

    describe("keyTypeValueValidation", () => {
        it("builds result object from valid schema", () => {
            const env = getEnvironmentVariables({});

            expect(env.keyTypeValueValidation(schema, {})).toEqual({ name: "Ladislav", age: 25, isStudent: true });
            expect(env.validationErrors).toEqual([]);
        });

        it("accepts custom type name through customTypeMapping", () => {
            const env = getEnvironmentVariables({});
            const custom = [
                { key: "name", type: "string", value: "Ladislav" },
                { key: "isStudent", type: "bool", value: true },
            ];

            expect(
                env.keyTypeValueValidation(custom as IValidationSchema[], { customTypeMapping: { bool: "boolean" } }),
            ).toEqual({ name: "Ladislav", isStudent: true });
            expect(env.validationErrors).toEqual([]);
        });

        it("returns empty object for empty schema", () => {
            const env = getEnvironmentVariables({});

            expect(env.keyTypeValueValidation([], {})).toEqual({});
            expect(env.validationErrors).toEqual([]);
        });

        it("returns partial result and collects type errors", () => {
            const env = getEnvironmentVariables({});
            const mixed = [
                { key: "name", type: "string", value: "Jan" },
                { key: "age", type: "number", value: "25" },
                { key: "isStudent", type: "boolean", value: "true" },
            ];

            expect(env.keyTypeValueValidation(mixed as IValidationSchema[], {})).toEqual({ name: "Jan" });
            expect(env.validationErrors).toEqual([
                { key: "age", message: "Value '25' of type 'string' is not assignable to type 'number'" },
                { key: "isStudent", message: "Value 'true' of type 'string' is not assignable to type 'boolean'" },
            ]);
        });

        it("rejects non object elements", () => {
            const env = getEnvironmentVariables({});
            const data = [1, "string", true] as unknown as IValidationSchema[];

            expect(env.keyTypeValueValidation(data, {})).toBeUndefined();
            expect(env.validationErrors).toEqual([
                { key: "typeError", message: "Parsed value is not an Object! Received: [1,\"string\",true]" },
            ]);
        });

        it("rejects schema entry with missing keys", () => {
            const env = getEnvironmentVariables({});
            const data = [{ key: "age", value: 25 }] as unknown as IValidationSchema[];

            expect(env.keyTypeValueValidation(data, {})).toBeUndefined();
            expect(env.validationErrors).toEqual([
                { key: "typeError", message: `Object '{"key":"age","value":25}' is missing keys: ["type"]` },
            ]);
        });

        it("rejects unknown type name without mapping", () => {
            const env = getEnvironmentVariables({});
            const data = [{ key: "isStudent", type: "bool", value: true }];

            expect(env.keyTypeValueValidation(data as IValidationSchema[], {})).toBeUndefined();
            expect(env.validationErrors).toEqual([{ key: "isStudent", message: "Type 'bool' is not valid type." }]);
        });

        it("pushes errors to the same list as jsonValidation", () => {
            const env = getEnvironmentVariables({});
            env.jsonValidation({}, { required: ["a"] });
            env.keyTypeValueValidation([{ key: "a", type: "number", value: "x" }], {});

            expect(env.getErrors().validationErrors).toHaveLength(2);
            expect(env.getErrors().validationErrors).toBe(env.validationErrors);
        });

        it("N-05 applies required to the built object", () => {
            const env = getEnvironmentVariables({});

            expect(env.keyTypeValueValidation(schema, { required: ["name", "age"] })).toEqual({
                name: "Ladislav",
                age: 25,
                isStudent: true,
            });
            expect(env.validationErrors).toEqual([]);
        });

        it("N-05 reports key missing from the built object", () => {
            const env = getEnvironmentVariables({});

            expect(env.keyTypeValueValidation(schema, { required: ["email"] })).toBeUndefined();
            expect(env.validationErrors).toEqual([{
                key: "typeError",
                message: `Object '{"name":"Ladislav","age":25,"isStudent":true}' is missing keys: ["email"]`,
            }]);
        });

        it("N-05 applies typeValidation to the built object", () => {
            const env = getEnvironmentVariables({});
            const single: IValidationSchema[] = [{ key: "name", type: "string", value: "Ladislav" }];

            expect(env.keyTypeValueValidation(single, { typeValidation: { name: "string", value: "number" } }))
                .toEqual({ name: "Ladislav" });
            expect(env.keyTypeValueValidation(single, { typeValidation: { name: "number" } })).toBeUndefined();
            expect(env.validationErrors).toEqual([{
                key: "jsonSemanticError",
                message: "Field: name: Value 'Ladislav' of type 'string' is not assignable to type 'number'",
            }]);
        });

        it("N-05 reports entry type errors before rule errors", () => {
            const env = getEnvironmentVariables({});
            const data: IValidationSchema[] = [{ key: "age", type: "number", value: "25" }];

            expect(env.keyTypeValueValidation(data, { required: ["age"] })).toBeUndefined();
            expect(env.validationErrors).toEqual([
                { key: "age", message: "Value '25' of type 'string' is not assignable to type 'number'" },
                { key: "typeError", message: `Object '{}' is missing keys: ["age"]` },
            ]);
        });
    });

    // current behavior, kept until the finding is fixed
    describe("known quirks", () => {
        it("N-10 returns empty object when every entry fails type check", () => {
            const env = getEnvironmentVariables({});

            expect(env.keyTypeValueValidation([{ key: "a", type: "number", value: "1" }], {})).toEqual({});
            expect(env.validationErrors).toHaveLength(1);
        });
    });
});
