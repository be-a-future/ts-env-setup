import { getEnvironmentVariables, Input, IValidationSchema } from "../index";

describe("diagnostic values", () => {
    beforeEach(() => {
        jest.spyOn(console, "error").mockImplementation(() => {});
        jest.spyOn(process, "exit").mockImplementation(() => {
            throw new Error("Unexpected process exit");
        });
    });

    afterEach(() => {
        expect(console.error).not.toHaveBeenCalled();
        expect(process.exit).not.toHaveBeenCalled();
        jest.restoreAllMocks();
    });

    it("omits scalar values from collected errors and formatted reports", () => {
        const secret = "private-value-never-log-this";
        const env = getEnvironmentVariables({ TOKEN: secret, PORT: secret, DEBUG: secret, RATIO: secret });
        env.stringRequired("TOKEN", { oneOf: ["development", "production"] });
        env.integerRequired("PORT", { min: 5, max: 700 });
        env.boolean("DEBUG");
        env.float("RATIO");

        expect(env.validationErrors).toHaveLength(4);
        expect(JSON.stringify(env.getErrors())).not.toContain(secret);
        expect(env.getErrorReport()).not.toContain(secret);
        expect(env.getErrorReport()).toEqual(
            expect.stringContaining("PORT - required, type: integer, min: 5, max: 700"),
        );
    });

    it("omits rejected JSON values, payloads, and unsupported schema types", () => {
        const secret = "private-json-never-log-this";
        const env = getEnvironmentVariables({});
        env.jsonValidation({ token: secret }, { required: ["host"] });
        env.jsonValidation({ token: secret }, { typeValidation: { token: "boolean" } });
        env.jsonValidation([secret] as unknown as Input, {});
        env.keyTypeValueValidation([{ key: "token", value: secret }] as unknown as IValidationSchema[], {});
        env.keyTypeValueValidation([{ key: "token", type: "boolean", value: secret }], {});
        env.keyTypeValueValidation([{ key: "token", type: secret, value: true }] as unknown as IValidationSchema[], {});

        expect(env.validationErrors).toHaveLength(6);
        expect(JSON.stringify(env.getErrors())).not.toContain(secret);
        expect(env.getErrorReport()).not.toContain(secret);
        expect(process.exit).not.toHaveBeenCalled();
    });
});
