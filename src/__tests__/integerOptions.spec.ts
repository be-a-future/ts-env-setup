import { getEnvironmentVariables, IntegerOptions } from "../index";

describe("integer bounds", () => {
    it("preserves repeated required float reads", () => {
        const env = getEnvironmentVariables({ VALUE: "1.5" });
        expect(env.floatRequired("VALUE")).toBe(1.5);
        expect(env.floatRequired("VALUE")).toBe(1.5);
        expect(env.getErrors()).toEqual({ required: [], validationErrors: [] });
    });

    it("integer accepts inclusive bounds and rejects values outside them", () => {
        const env = getEnvironmentVariables({ MIN: " 0 ", MAX: "10", BELOW: "-1", ABOVE: "11" });
        const options: IntegerOptions = { min: 0, max: 10 };
        expect(env.integer("MIN", options)).toBe(0);
        expect(env.integer("MAX", options)).toBe(10);
        expect(env.integer("BELOW", options)).toBeUndefined();
        expect(env.integer("BELOW", options)).toBeUndefined();
        expect(env.integer("ABOVE", options)).toBeUndefined();
        expect(env.validationErrors).toEqual([
            { key: "BELOW", message: "Value '-1' is not a safe integer between 0 and 10" },
            { key: "ABOVE", message: "Value '11' is not a safe integer between 0 and 10" },
        ]);
    });

    it("number accepts inclusive bounds and rejects values outside them", () => {
        const env = getEnvironmentVariables({ MIN: " 0 ", MAX: "10", BELOW: "-1", ABOVE: "11" });
        const options: IntegerOptions = { min: 0, max: 10 };
        expect(env.number("MIN", options)).toBe(0);
        expect(env.number("MAX", options)).toBe(10);
        expect(env.number("BELOW", options)).toBeUndefined();
        expect(env.number("BELOW", options)).toBeUndefined();
        expect(env.number("ABOVE", options)).toBeUndefined();
        expect(env.validationErrors).toEqual([
            { key: "BELOW", message: "Value '-1' is not a safe integer between 0 and 10" },
            { key: "ABOVE", message: "Value '11' is not a safe integer between 0 and 10" },
        ]);
    });

    it("integerRequired accepts inclusive bounds and rejects values outside them", () => {
        const env = getEnvironmentVariables({ MIN: " 0 ", MAX: "10", BELOW: "-1", ABOVE: "11" });
        const options: IntegerOptions = { min: 0, max: 10 };
        expect(env.integerRequired("MIN", options)).toBe(0);
        expect(env.integerRequired("MAX", options)).toBe(10);
        expect(env.integerRequired("BELOW", options)).toBeUndefined();
        expect(env.integerRequired("BELOW", options)).toBeUndefined();
        expect(env.integerRequired("ABOVE", options)).toBeUndefined();
        expect(env.validationErrors).toEqual([
            { key: "BELOW", message: "Value '-1' is not a safe integer between 0 and 10" },
            { key: "ABOVE", message: "Value '11' is not a safe integer between 0 and 10" },
        ]);
    });

    it("numberRequired accepts inclusive bounds and rejects values outside them", () => {
        const env = getEnvironmentVariables({ MIN: " 0 ", MAX: "10", BELOW: "-1", ABOVE: "11" });
        const options: IntegerOptions = { min: 0, max: 10 };
        expect(env.numberRequired("MIN", options)).toBe(0);
        expect(env.numberRequired("MAX", options)).toBe(10);
        expect(env.numberRequired("BELOW", options)).toBeUndefined();
        expect(env.numberRequired("BELOW", options)).toBeUndefined();
        expect(env.numberRequired("ABOVE", options)).toBeUndefined();
        expect(env.validationErrors).toEqual([
            { key: "BELOW", message: "Value '-1' is not a safe integer between 0 and 10" },
            { key: "ABOVE", message: "Value '11' is not a safe integer between 0 and 10" },
        ]);
    });

    it("defaults each omitted bound to the corresponding safe integer limit", () => {
        const env = getEnvironmentVariables({
            MIN: String(Number.MIN_SAFE_INTEGER),
            MAX: String(Number.MAX_SAFE_INTEGER),
            BELOW: String(Number.MIN_SAFE_INTEGER-1),
            ABOVE: String(Number.MAX_SAFE_INTEGER+1),
            ZERO: "0",
        });
        expect(env.integer("MIN", { max: 0 })).toBe(Number.MIN_SAFE_INTEGER);
        expect(env.integer("MAX", { min: 0 })).toBe(Number.MAX_SAFE_INTEGER);
        expect(env.integer("MIN", {})).toBe(Number.MIN_SAFE_INTEGER);
        expect(env.integer("MAX", {})).toBe(Number.MAX_SAFE_INTEGER);
        expect(env.integer("BELOW", { max: 0 })).toBeUndefined();
        expect(env.integer("ABOVE", { min: 0 })).toBeUndefined();
        expect(env.integer("ZERO", { min: 1 })).toBeUndefined();
        expect(env.integer("ZERO", { max: -1 })).toBeUndefined();
        expect(env.validationErrors.slice(-2)).toEqual([
            { key: "ZERO", message: `Value '0' is not a safe integer between 1 and ${Number.MAX_SAFE_INTEGER}` },
            { key: "ZERO", message: `Value '0' is not a safe integer between ${Number.MIN_SAFE_INTEGER} and -1` },
        ]);
    });

    it("still requires safe integers even when explicit bounds exceed the safe range", () => {
        const env = getEnvironmentVariables({ VALUE: "9007199254740992", FRACTION: "1.5", EMPTY: "" });
        expect(env.integer("VALUE", { max: Infinity })).toBeUndefined();
        expect(env.integer("FRACTION", { min: 0, max: 10 })).toBeUndefined();
        expect(env.integer("EMPTY", { min: 0 })).toBeUndefined();
        expect(env.integer("MISSING", { min: 0 })).toBeUndefined();
        expect(env.validationErrors).toHaveLength(2);
    });

    it("checks every required bound without adding errors during getErrors", () => {
        const env = getEnvironmentVariables({ VALID: " 4 ", OUTSIDE_INNER: "7", OUTSIDE_BOTH: "-1" });
        env.integerRequired("VALID", { min: 0, max: 10 });
        env.numberRequired("VALID", { min: 4, max: 6 });
        env.integerRequired("OUTSIDE_INNER", { min: 0, max: 10 });
        env.numberRequired("OUTSIDE_INNER", { min: 4, max: 6 });
        env.integerRequired("OUTSIDE_BOTH", { min: 0, max: 10 });
        env.numberRequired("OUTSIDE_BOTH", { min: 4, max: 6 });
        expect(env.validationErrors).toHaveLength(3);
        expect(env.getErrors().required).toEqual(["OUTSIDE_INNER", "OUTSIDE_BOTH"]);
        expect(env.getErrors().required).toEqual(["OUTSIDE_INNER", "OUTSIDE_BOTH"]);
        expect(env.validationErrors).toHaveLength(3);
    });
});
