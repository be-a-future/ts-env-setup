import * as pkg from "../index";
import { getEnvironmentVariables } from "../index";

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
});
