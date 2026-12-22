import { getEnvironmentVariables } from "../index";

describe("validateOrExit", () => {
    beforeEach(() => {
        jest.spyOn(console, "error").mockImplementation(() => {});
        jest.spyOn(process, "exit").mockImplementation(() => {
            throw new Error("Process exited");
        });
    });

    afterEach(() => jest.restoreAllMocks());

    it("shows constraints without exposing missing, empty, or whitespace values", () => {
        const env = getEnvironmentVariables({ EMPTY: "", SPACE: " \n", MODE: "C", PORT: "701" });
        env.stringRequired("HOST");
        env.stringRequired("EMPTY");
        env.integerRequired("SPACE");
        env.stringRequired("MODE", { oneOf: ["A", "B"] });
        env.integerRequired("PORT", { min: 5, max: 700 });

        expect(() => env.validateOrExit()).toThrow("Process exited");
        expect(console.error).toHaveBeenCalledWith(expect.stringContaining([
            "Missing or invalid required variables:",
            "  - HOST - required, type: string",
            "  - EMPTY - required, type: string",
            "  - SPACE - required, type: integer",
            "  - MODE - required, type: string, oneOf: [\"A\",\"B\"]",
            "  - PORT - required, type: integer, min: 5, max: 700",
        ].join("\n")));
    });

    it("shows types and partial bounds for missing numeric and boolean variables", () => {
        const env = getEnvironmentVariables({});
        env.integerRequired("MIN", { min: 5 });
        env.integerRequired("MAX", { max: 700 });
        env.booleanRequired("DEBUG");
        env.floatRequired("RATIO");

        expect(() => env.validateOrExit()).toThrow("Process exited");
        expect(console.error).toHaveBeenCalledWith([
            "Invalid environment configuration",
            "",
            "Missing or invalid required variables:",
            "  - MIN - required, type: integer, min: 5",
            "  - MAX - required, type: integer, max: 700",
            "  - DEBUG - required, type: boolean, allowed: true, false, 1, 0 (case-insensitive)",
            "  - RATIO - required, type: float",
        ].join("\n"));
    });

    it("preserves different requirements and deduplicates identical help", () => {
        const env = getEnvironmentVariables({});
        env.stringRequired("VALUE");
        env.integerRequired("VALUE", { max: 6 });
        env.integerRequired("VALUE", { max: 6 });

        expect(() => env.validateOrExit()).toThrow("Process exited");
        expect(console.error).toHaveBeenCalledWith([
            "Invalid environment configuration",
            "",
            "Missing or invalid required variables:",
            "  - VALUE - required, type: string; type: integer, max: 6",
        ].join("\n"));
    });

    it("returns true without logging or exiting for valid configuration", () => {
        const env = getEnvironmentVariables({ PORT: "8080" });
        env.integerRequired("PORT");

        const valid: true = env.validateOrExit();
        expect(valid).toBe(true);
        expect(console.error).not.toHaveBeenCalled();
        expect(process.exit).not.toHaveBeenCalled();
    });

    it("prints missing variables in request order before exiting with status 1", () => {
        const env = getEnvironmentVariables({});
        env.stringRequired("LDAP_URL");
        env.stringRequired("LDAP_BIND_DN");

        expect(() => env.validateOrExit()).toThrow("Process exited");
        expect(console.error).toHaveBeenCalledTimes(1);
        expect(console.error).toHaveBeenCalledWith([
            "Invalid environment configuration",
            "",
            "Missing or invalid required variables:",
            "  - LDAP_URL - required, type: string",
            "  - LDAP_BIND_DN - required, type: string",
        ].join("\n"));
        expect(process.exit).toHaveBeenCalledTimes(1);
        expect(process.exit).toHaveBeenCalledWith(1);
        expect(jest.mocked(console.error).mock.invocationCallOrder[0]).toBeLessThan(
            jest.mocked(process.exit).mock.invocationCallOrder[0],
        );
    });

    it("exits for invalid optional variables", () => {
        const env = getEnvironmentVariables({ PORT: "abc" });
        env.integer("PORT");

        expect(() => env.validateOrExit()).toThrow("Process exited");
        expect(console.error).toHaveBeenCalledWith([
            "Invalid environment configuration",
            "",
            "Validation errors:",
            "  - PORT: Value is not a safe integer",
        ].join("\n"));
        expect(process.exit).toHaveBeenCalledWith(1);
    });

    it("prints required and validation errors together without changing getErrors", () => {
        const env = getEnvironmentVariables({ PORT: "0" });
        env.stringRequired("HOST");
        env.integerRequired("PORT", { min: 1, max: 65535 });

        expect(() => env.validateOrExit()).toThrow("Process exited");
        expect(console.error).toHaveBeenCalledWith([
            "Invalid environment configuration",
            "",
            "Missing or invalid required variables:",
            "  - HOST - required, type: string",
            "  - PORT - required, type: integer, min: 1, max: 65535",
            "",
            "Validation errors:",
            "  - PORT: Value is not a safe integer between 1 and 65535",
        ].join("\n"));
        expect(process.exit).toHaveBeenCalledWith(1);
        expect(env.getErrors()).toEqual({
            required: ["HOST", "PORT"],
            validationErrors: [{ key: "PORT", message: "Value is not a safe integer between 1 and 65535" }],
        });
    });
});
