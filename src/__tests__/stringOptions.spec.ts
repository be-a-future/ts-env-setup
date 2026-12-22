import { getEnvironmentVariables, StringOptions } from "../index";

describe("string oneOf", () => {
    it("infers allowed literals and accepts readonly options for both getters", () => {
        const env = getEnvironmentVariables({ MODE: "A" });
        const options: StringOptions<"A" | "B"> = { oneOf: ["A", "B"] as const };
        const optional: "A" | "B" | undefined = env.string("MODE", { oneOf: ["A", "B"] });
        const required: "A" | "B" = env.stringRequired("MODE", { oneOf: ["A", "B"] });
        expect(optional).toBe("A");
        expect(required).toBe("A");
        expect(env.string("MODE", options)).toBe("A");
        expect(env.getErrors()).toEqual({ required: [], validationErrors: [] });
    });

    it("reports invalid values once and matches raw values exactly", () => {
        const env = getEnvironmentVariables({ MODE: " A " });
        expect(env.string("MODE", { oneOf: ["A", "B"] })).toBeUndefined();
        expect(env.string("MODE", { oneOf: ["A", "B"] })).toBeUndefined();
        expect(env.getErrors()).toEqual({
            required: [],
            validationErrors: [{ key: "MODE", message: "Value ' A ' is not one of [\"A\",\"B\"]" }],
        });
        expect(env.string("MODE", { oneOf: [" A "] })).toBe(" A ");
    });

    it("preserves missing and empty behavior and supports empty options and lists", () => {
        const env = getEnvironmentVariables({ EMPTY: "", MODE: "A" });
        expect(env.string("MISSING", { oneOf: ["A"] })).toBeUndefined();
        expect(env.stringRequired("MISSING", {})).toBeUndefined();
        expect(env.string("MODE", {})).toBe("A");
        expect(env.string("EMPTY", { oneOf: [""] })).toBe("");
        expect(env.stringRequired("EMPTY", { oneOf: [""] })).toBe("");
        expect(env.string("MODE", { oneOf: [] })).toBeUndefined();
        expect(env.string("EMPTY", { oneOf: ["A"] })).toBeUndefined();
        expect(env.getErrors().required).toEqual(["MISSING", "EMPTY"]);
        expect(env.validationErrors).toHaveLength(2);
    });

    it("checks every required constraint against raw values without adding errors during getErrors", () => {
        const env = getEnvironmentVariables({ BOTH: " A ", FIRST_ONLY: "A", NEITHER: "a" });
        env.stringRequired("BOTH", { oneOf: ["A", " A "] });
        env.stringRequired("BOTH", { oneOf: [" A ", "B"] });
        env.stringRequired("FIRST_ONLY", { oneOf: ["A", " A "] });
        env.stringRequired("FIRST_ONLY", { oneOf: [" A ", "B"] });
        env.stringRequired("NEITHER", { oneOf: ["A", " A "] });
        env.stringRequired("NEITHER", { oneOf: [" A ", "B"] });
        expect(env.validationErrors).toHaveLength(3);
        expect(env.getErrors().required).toEqual(["FIRST_ONLY", "NEITHER"]);
        expect(env.getErrors().required).toEqual(["FIRST_ONLY", "NEITHER"]);
        expect(env.validationErrors).toHaveLength(3);
    });
});
