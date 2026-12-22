import * as pkg from "../index";
import { getEnvironmentVariables } from "../index";

import type {
    IErrorValidation,
    Input,
    InputObject,
    IResValue,
    IValidationSchema,
    KeyTypeValueValidationRules,
    ValidationRules,
    ValueType,
    ValueTypeString,
} from "../index";

describe("public API surface", () => {
    it("exports only getEnvironmentVariables at runtime", () =>
        expect(Object.keys(pkg).sort()).toEqual(["getEnvironmentVariables"]));

    it("returns a stable set of getters", () => {
        const env = getEnvironmentVariables({});

        expect(Object.keys(env).sort()).toEqual([
            "array",
            "boolean",
            "booleanRequired",
            "float",
            "floatRequired",
            "getErrorReport",
            "getErrors",
            "integer",
            "integerRequired",
            "jsonValidation",
            "keyTypeValueValidation",
            "number",
            "numberRequired",
            "string",
            "stringRequired",
            "validationErrors",
        ]);
    });

    it("exports the types of the validation arguments", () => {
        const env = getEnvironmentVariables({});
        const value: ValueType = 8080;
        const type: ValueTypeString = "number";
        const object: InputObject = { port: value };
        const input: Input = [object];
        const rules: ValidationRules = { required: ["port"], typeValidation: { port: type } };
        const keyRules: KeyTypeValueValidationRules = { ...rules, customTypeMapping: {} };
        const schema: IValidationSchema[] = [{ key: "port", type, value }];
        const built: IResValue = { port: 8080 };
        const errors: IErrorValidation[] = [];

        expect(env.jsonValidation(input, rules)).toEqual(input);
        expect(env.keyTypeValueValidation(schema, keyRules)).toEqual(built);
        expect(env.validationErrors).toEqual(errors);
    });
});
