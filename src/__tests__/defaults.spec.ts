import { BoolOptions, FloatOptions, getEnvironmentVariables, IntegerOptions, StringOptions } from "../index";

describe("optional getter defaults", () => {
    it("uses string defaults for missing and empty variables", () => {
        const env = getEnvironmentVariables({ EMPTY: "" });
        expect(env.string("HOST", { defaultsTo: "localhost" })).toBe("localhost");
        expect(env.string("EMPTY", { defaultsTo: "fallback" })).toBe("fallback");
        expect(env.string("HOST", { defaultsTo: "" })).toBe("");
        expect(env.string("EMPTY")).toBe("");
        expect(env.getErrors()).toEqual({ required: [], validationErrors: [] });
    });

    it("uses integer defaults including zero", () => {
        const env = getEnvironmentVariables({ EMPTY: "" });
        const options: IntegerOptions = { defaultsTo: 8080, min: 1, max: 65535 };
        expect(env.integer("PORT", options)).toBe(8080);
        expect(env.integer("EMPTY", { defaultsTo: 0 })).toBe(0);
        expect(env.getErrors()).toEqual({ required: [], validationErrors: [] });
    });

    it("uses boolean defaults including false", () => {
        const env = getEnvironmentVariables({ EMPTY: "" });
        const options: BoolOptions = { defaultsTo: false };
        expect(env.boolean("DEBUG", options)).toBe(false);
        expect(env.boolean("EMPTY", { defaultsTo: true })).toBe(true);
        expect(env.boolean("MISSING", { defaultsTo: true })).toBe(true);
        expect(env.getErrors()).toEqual({ required: [], validationErrors: [] });
    });

    it("uses float defaults including zero", () => {
        const env = getEnvironmentVariables({ EMPTY: "" });
        const options: FloatOptions = { defaultsTo: 1.5 };
        expect(env.float("RATIO", options)).toBe(1.5);
        expect(env.float("EMPTY", { defaultsTo: 0 })).toBe(0);
        expect(env.getErrors()).toEqual({ required: [], validationErrors: [] });
    });

    it("prefers present values including whitespace strings and parsed falsy values", () => {
        const env = getEnvironmentVariables({ HOST: "  ", COUNT: "0", DEBUG: "false", RATIO: "0.5" });
        expect(env.string("HOST", { defaultsTo: "localhost" })).toBe("  ");
        expect(env.integer("COUNT", { defaultsTo: 5 })).toBe(0);
        expect(env.boolean("DEBUG", { defaultsTo: true })).toBe(false);
        expect(env.float("RATIO", { defaultsTo: 1.5 })).toBe(0.5);
        expect(env.getErrors()).toEqual({ required: [], validationErrors: [] });
    });

    it("does not replace invalid present values with defaults", () => {
        const env = getEnvironmentVariables({ MODE: "C", PORT: "0", DEBUG: "yes", RATIO: "abc", SPACE: " " });
        expect(env.string("MODE", { oneOf: ["A", "B"], defaultsTo: "A" })).toBeUndefined();
        expect(env.integer("PORT", { min: 1, defaultsTo: 8080 })).toBeUndefined();
        expect(env.boolean("DEBUG", { defaultsTo: false })).toBeUndefined();
        expect(env.float("RATIO", { defaultsTo: 1.5 })).toBeUndefined();
        expect(env.integer("SPACE", { defaultsTo: 5 })).toBeUndefined();
        expect(env.validationErrors).toHaveLength(5);
    });

    it("preserves oneOf literal inference with a default", () => {
        const env = getEnvironmentVariables({});
        const options: StringOptions<"A" | "B"> = { oneOf: ["A", "B"], defaultsTo: "A" };
        const mode: "A" | "B" | undefined = env.string("MODE", { oneOf: ["A", "B"], defaultsTo: "A" });
        expect(mode).toBe("A");
        expect(env.string("MODE", options)).toBe("A");
        expect(env.validationErrors).toEqual([]);
    });

    it("validates string defaults against oneOf without widening the inferred union", () => {
        const env = getEnvironmentVariables({});
        // @ts-expect-error The default must belong to oneOf.
        expect(env.string("MODE", { oneOf: ["A", "B"], defaultsTo: "C" })).toBeUndefined();
        expect(env.validationErrors).toEqual([{ key: "MODE", message: "Value 'C' is not one of [\"A\",\"B\"]" }]);
    });

    it("validates numeric defaults against bounds and numeric parsing rules", () => {
        const env = getEnvironmentVariables({});
        expect(env.integer("PORT", { min: 1, max: 6, defaultsTo: 7 })).toBeUndefined();
        expect(env.integer("COUNT", { defaultsTo: 1.5 })).toBeUndefined();
        expect(env.float("RATIO", { defaultsTo: Infinity })).toBeUndefined();
        expect(env.validationErrors).toEqual([
            { key: "PORT", message: "Value '7' is not a safe integer between 1 and 6" },
            { key: "COUNT", message: "Value '1.5' is not a safe integer" },
            { key: "RATIO", message: "Value 'Infinity' is not a number" },
        ]);
    });

    it("does not persist optional defaults into required reads", () => {
        const env = getEnvironmentVariables({});
        env.string("HOST", { defaultsTo: "localhost" });
        env.integer("PORT", { defaultsTo: 8080 });
        env.boolean("DEBUG", { defaultsTo: false });
        env.float("RATIO", { defaultsTo: 1.5 });
        expect(env.stringRequired("HOST")).toBeUndefined();
        expect(env.integerRequired("PORT")).toBeUndefined();
        expect(env.booleanRequired("DEBUG")).toBeUndefined();
        expect(env.floatRequired("RATIO")).toBeUndefined();
        expect(env.getErrors()).toEqual({ required: ["HOST", "PORT", "DEBUG", "RATIO"], validationErrors: [] });
    });

    it("rejects defaults in required getter options and ignores them at runtime", () => {
        const env = getEnvironmentVariables({});
        // @ts-expect-error Required strings do not accept defaults.
        expect(env.stringRequired("HOST", { defaultsTo: "localhost" })).toBeUndefined();
        // @ts-expect-error Required integers do not accept defaults.
        expect(env.integerRequired("PORT", { defaultsTo: 8080 })).toBeUndefined();
        // @ts-expect-error Required booleans do not accept options.
        expect(env.booleanRequired("DEBUG", { defaultsTo: true })).toBeUndefined();
        // @ts-expect-error Required floats do not accept options.
        expect(env.floatRequired("RATIO", { defaultsTo: 1.5 })).toBeUndefined();
        expect(env.getErrors().required).toEqual(["HOST", "PORT", "DEBUG", "RATIO"]);
    });
});
