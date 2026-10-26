import { getEnvironmentVariables } from "../index";

describe("getEnvironmentVariables", () => {
    describe("string", () => {
        it("returns the raw value", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "Hello world" });

            expect(env.string("TEST_PROP")).toEqual("Hello world");
            expect(env.getErrors().required).toEqual([]);
        });

        it("returns undefined when the variable is missing", () => {
            const env = getEnvironmentVariables({});

            expect(env.string("TEST_PROP")).toBeUndefined();
            expect(env.getErrors().required).toEqual([]);
        });

        it("returns empty string as is", () =>
            expect(getEnvironmentVariables({ TEST_PROP: "" }).string("TEST_PROP")).toEqual(""));
    });

    describe("integer", () => {
        it("parses an integer", () =>
            expect(getEnvironmentVariables({ TEST_PROP: "42" }).integer("TEST_PROP")).toEqual(42));

        it("returns undefined when the variable is missing", () => {
            const env = getEnvironmentVariables({});

            expect(env.integer("TEST_PROP")).toBeUndefined();
            expect(env.getErrors().required).toEqual([]);
            expect(env.validationErrors).toEqual([]);
        });

        it("returns undefined for empty string", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "" });

            expect(env.integer("TEST_PROP")).toBeUndefined();
            expect(env.validationErrors).toEqual([]);
        });

        it("parses \"0\" to 0", () =>
            expect(getEnvironmentVariables({ TEST_PROP: "0" }).integer("TEST_PROP")).toEqual(0));
        it("parses negative numbers", () =>
            expect(getEnvironmentVariables({ TEST_PROP: "-5" }).integer("TEST_PROP")).toEqual(-5));
        it("ignores surrounding whitespace", () =>
            expect(getEnvironmentVariables({ TEST_PROP: " 8080 " }).integer("TEST_PROP")).toEqual(8080));
        it("N-01 drops leading zeros", () =>
            expect(getEnvironmentVariables({ TEST_PROP: "007" }).integer("TEST_PROP")).toEqual(7));

        it.each([["0x1A", 26], ["1e3", 1000], ["+5", 5], ["1.0", 1]])(
            "N-01 parses \"%s\" with Number() to %d",
            (value, expected) =>
                expect(getEnvironmentVariables({ TEST_PROP: value }).integer("TEST_PROP")).toEqual(expected),
        );

        it.each([["9007199254740991", Number.MAX_SAFE_INTEGER], ["-9007199254740991", Number.MIN_SAFE_INTEGER]])(
            "N-01 accepts safe integer limit %s",
            (value, expected) =>
                expect(getEnvironmentVariables({ TEST_PROP: value }).integer("TEST_PROP")).toEqual(expected),
        );

        it.each([
            "abc",
            "12px",
            "3.9",
            "Infinity",
            "9007199254740992",
            "-9007199254740992",
            "1e20",
        ])("N-01 rejects \"%s\"", value => {
            const env = getEnvironmentVariables({ TEST_PROP: value });

            expect(env.integer("TEST_PROP")).toBeUndefined();
            expect(env.validationErrors).toEqual([{
                key: "TEST_PROP",
                message: `Value '${value}' is not a safe integer`,
            }]);
        });

        it("N-01 rejects whitespace-only value", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "  " });

            expect(env.integer("TEST_PROP")).toBeUndefined();
            expect(env.validationErrors).toEqual([{ key: "TEST_PROP", message: "Value '  ' is not a safe integer" }]);
        });

        it("N-01 does not list invalid value as required", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "abc" });
            env.integer("TEST_PROP");

            expect(env.getErrors().required).toEqual([]);
        });

        it("N-01 reports an invalid value once", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "abc" });
            env.integer("TEST_PROP");
            env.integer("TEST_PROP");
            env.integerRequired("TEST_PROP");

            expect(env.validationErrors).toEqual([{ key: "TEST_PROP", message: "Value 'abc' is not a safe integer" }]);
        });

        it("N-01 reports every invalid variable", () => {
            const env = getEnvironmentVariables({ A: "abc", B: "abc" });
            env.integer("A");
            env.integer("B");

            expect(env.validationErrors).toEqual([
                { key: "A", message: "Value 'abc' is not a safe integer" },
                { key: "B", message: "Value 'abc' is not a safe integer" },
            ]);
        });
    });

    describe("float", () => {
        it.each([
            ["3.14", 3.14],
            ["-0.5", -0.5],
            [" 2.5 ", 2.5],
            ["42", 42],
            ["1e3", 1000],
            ["1e-3", 0.001],
            ["0x1A", 26],
            ["9007199254740991", Number.MAX_SAFE_INTEGER],
        ])("parses \"%s\" to %p", (value, expected) => {
            const env = getEnvironmentVariables({ TEST_PROP: value });

            expect(env.float("TEST_PROP")).toEqual(expected);
            expect(env.validationErrors).toEqual([]);
        });

        it("returns undefined when the variable is missing", () => {
            const env = getEnvironmentVariables({});

            expect(env.float("TEST_PROP")).toBeUndefined();
            expect(env.getErrors().required).toEqual([]);
            expect(env.validationErrors).toEqual([]);
        });

        it("returns undefined for empty string", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "" });

            expect(env.float("TEST_PROP")).toBeUndefined();
            expect(env.validationErrors).toEqual([]);
        });

        it.each(["abc", "12px", "Infinity", "-Infinity", "NaN", "  ", "9007199254740993", "1e20"])(
            "rejects \"%s\"",
            value => {
                const env = getEnvironmentVariables({ TEST_PROP: value });

                expect(env.float("TEST_PROP")).toBeUndefined();
                expect(env.validationErrors).toEqual([{
                    key: "TEST_PROP",
                    message: `Value '${value}' is not a number`,
                }]);
            },
        );

        it("reports an invalid value once", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "abc" });
            env.float("TEST_PROP");
            env.float("TEST_PROP");
            env.floatRequired("TEST_PROP");

            expect(env.validationErrors).toEqual([{ key: "TEST_PROP", message: "Value 'abc' is not a number" }]);
        });
    });

    describe("number", () => {
        it("is the integer getter", () => {
            const env = getEnvironmentVariables({});

            expect(env.number).toBe(env.integer);
            expect(env.numberRequired).toBe(env.integerRequired);
        });

        it("parses like integer", () =>
            expect(getEnvironmentVariables({ TEST_PROP: "42" }).number("TEST_PROP")).toEqual(42));

        it("reports the same error as integer", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "3.9" });

            expect(env.number("TEST_PROP")).toBeUndefined();
            expect(env.integer("TEST_PROP")).toBeUndefined();
            expect(env.validationErrors).toEqual([{ key: "TEST_PROP", message: "Value '3.9' is not a safe integer" }]);
        });

        it("numberRequired lists invalid and missing variables as required", () => {
            const env = getEnvironmentVariables({ PORT: "8080", BAD: "abc" });

            expect(env.numberRequired("PORT")).toEqual(8080);
            expect(env.numberRequired("BAD")).toBeUndefined();
            expect(env.numberRequired("MISSING")).toBeUndefined();
            expect(env.getErrors().required).toEqual(["BAD", "MISSING"]);
        });
    });

    describe("boolean", () => {
        it("parses \"true\" to true", () =>
            expect(getEnvironmentVariables({ TEST_PROP: "true" }).boolean("TEST_PROP")).toEqual(true));
        it("parses \"false\" to false", () =>
            expect(getEnvironmentVariables({ TEST_PROP: "false" }).boolean("TEST_PROP")).toEqual(false));

        it("returns undefined when the variable is missing", () => {
            const env = getEnvironmentVariables({});

            expect(env.boolean("TEST_PROP")).toBeUndefined();
            expect(env.getErrors().required).toEqual([]);
            expect(env.validationErrors).toEqual([]);
        });

        it("returns undefined for empty string", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "" });

            expect(env.boolean("TEST_PROP")).toBeUndefined();
            expect(env.validationErrors).toEqual([]);
        });

        it.each(["TRUE", "True", " true", "true ", "1", " 1 "])(
            "N-02 parses \"%s\" to true",
            value => expect(getEnvironmentVariables({ TEST_PROP: value }).boolean("TEST_PROP")).toEqual(true),
        );
        it.each(["FALSE", "False", " false", "false ", "0", " 0 "])(
            "N-02 parses \"%s\" to false",
            value => expect(getEnvironmentVariables({ TEST_PROP: value }).boolean("TEST_PROP")).toEqual(false),
        );

        it.each(["yes", "no", "on", "2", "truthy"])("N-02 rejects \"%s\"", value => {
            const env = getEnvironmentVariables({ TEST_PROP: value });

            expect(env.boolean("TEST_PROP")).toBeUndefined();
            expect(env.validationErrors).toEqual([{ key: "TEST_PROP", message: `Value '${value}' is not a boolean` }]);
        });

        it("N-02 does not list invalid value as required", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "yes" });
            env.boolean("TEST_PROP");

            expect(env.getErrors().required).toEqual([]);
        });

        it("N-02 reports an invalid value once", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "yes" });
            env.boolean("TEST_PROP");
            env.boolean("TEST_PROP");
            env.booleanRequired("TEST_PROP");

            expect(env.validationErrors).toEqual([{ key: "TEST_PROP", message: "Value 'yes' is not a boolean" }]);
        });
    });

    describe("required", () => {
        it("returns required string and reports nothing", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "Hello world" });

            expect(env.stringRequired("TEST_PROP")).toEqual("Hello world");
            expect(env.getErrors().required).toEqual([]);
        });

        it("returns required integer and reports nothing", () => {
            const env = getEnvironmentVariables({ PORT: "8080" });

            expect(env.integerRequired("PORT")).toEqual(8080);
            expect(env.getErrors().required).toEqual([]);
            expect(env.validationErrors).toEqual([]);
        });

        it("returns required float and reports nothing", () => {
            const env = getEnvironmentVariables({ RATIO: "0.75" });

            expect(env.floatRequired("RATIO")).toEqual(0.75);
            expect(env.getErrors().required).toEqual([]);
            expect(env.validationErrors).toEqual([]);
        });

        it("returns required boolean \"true\" and reports nothing", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "true" });

            expect(env.booleanRequired("TEST_PROP")).toEqual(true);
            expect(env.getErrors().required).toEqual([]);
        });

        it("returns required boolean \"false\" and reports nothing", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "false" });

            expect(env.booleanRequired("TEST_PROP")).toEqual(false);
            expect(env.getErrors().required).toEqual([]);
        });

        it("reports missing required string", () => {
            const env = getEnvironmentVariables({});

            expect(env.stringRequired("TEST_PROP")).toBeUndefined();
            expect(env.getErrors().required).toEqual(["TEST_PROP"]);
        });

        it("reports missing required integer", () => {
            const env = getEnvironmentVariables({});

            expect(env.integerRequired("TEST_PROP")).toBeUndefined();
            expect(env.getErrors().required).toEqual(["TEST_PROP"]);
        });

        it("N-01 reports invalid required integer", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "abc" });

            expect(env.integerRequired("TEST_PROP")).toBeUndefined();
            expect(env.getErrors().required).toEqual(["TEST_PROP"]);
            expect(env.validationErrors).toEqual([{ key: "TEST_PROP", message: "Value 'abc' is not a safe integer" }]);
        });

        it("reports invalid required float", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "abc" });

            expect(env.floatRequired("TEST_PROP")).toBeUndefined();
            expect(env.getErrors().required).toEqual(["TEST_PROP"]);
            expect(env.validationErrors).toEqual([{ key: "TEST_PROP", message: "Value 'abc' is not a number" }]);
        });

        it("reports missing required boolean", () => {
            const env = getEnvironmentVariables({});

            expect(env.booleanRequired("TEST_PROP")).toBeUndefined();
            expect(env.getErrors().required).toEqual(["TEST_PROP"]);
        });

        it("N-02 reports invalid required boolean", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "yes" });

            expect(env.booleanRequired("TEST_PROP")).toBeUndefined();
            expect(env.getErrors().required).toEqual(["TEST_PROP"]);
            expect(env.validationErrors).toEqual([{ key: "TEST_PROP", message: "Value 'yes' is not a boolean" }]);
        });

        it("reports only the missing ones in call order", () => {
            const env = getEnvironmentVariables({ A: "1" });
            env.stringRequired("A");
            env.stringRequired("B");
            env.integerRequired("C");

            expect(env.getErrors().required).toEqual(["B", "C"]);
        });

        it("treats empty string as missing", () => {
            const env = getEnvironmentVariables({ TEST_PROP: "" });

            expect(env.stringRequired("TEST_PROP")).toEqual("");
            expect(env.getErrors().required).toEqual(["TEST_PROP"]);
        });

        it("does not register optional getters", () => {
            const env = getEnvironmentVariables({});
            env.string("A");
            env.integer("B");
            env.boolean("C");

            expect(env.getErrors().required).toEqual([]);
        });

        it("N-03 lists each required name once in first call order", () => {
            const env = getEnvironmentVariables({ C: "abc" });
            env.stringRequired("A");
            env.integerRequired("B");
            env.booleanRequired("A");
            env.integerRequired("C");
            env.integerRequired("C");
            env.stringRequired("B");

            expect(env.getErrors().required).toEqual(["A", "B", "C"]);
        });

        it("ignores a value only an optional getter rejected", () => {
            const env = getEnvironmentVariables({ PORT: "abc" });
            env.integer("PORT");
            env.stringRequired("PORT");

            expect(env.getErrors().required).toEqual([]);
        });

        it("lists a name once when string and integer reject it", () => {
            const env = getEnvironmentVariables({ PORT: "abc" });
            env.stringRequired("PORT");
            env.integerRequired("PORT");

            expect(env.getErrors().required).toEqual(["PORT"]);
        });
    });

    describe("getErrors", () => {
        it("re-evaluates required on every call", () => {
            const data: NodeJS.ProcessEnv = {};
            const env = getEnvironmentVariables(data);
            env.stringRequired("TEST_PROP");

            expect(env.getErrors().required).toEqual(["TEST_PROP"]);

            data.TEST_PROP = "late";

            expect(env.getErrors().required).toEqual([]);
        });

        it("drops a required value once it is fixed", () => {
            const data: NodeJS.ProcessEnv = { PORT: "abc" };
            const env = getEnvironmentVariables(data);
            env.integerRequired("PORT");

            expect(env.getErrors().required).toEqual(["PORT"]);

            data.PORT = "8080";

            expect(env.getErrors().required).toEqual([]);
        });

        it("lists a required value that turned invalid without reporting it", () => {
            const data: NodeJS.ProcessEnv = { PORT: "8080" };
            const env = getEnvironmentVariables(data);
            env.integerRequired("PORT");
            data.PORT = "abc";

            expect(env.getErrors().required).toEqual(["PORT"]);
            expect(env.validationErrors).toEqual([]);
        });

        it("exposes the same validationErrors array", () => {
            const env = getEnvironmentVariables({});

            expect(env.getErrors().validationErrors).toBe(env.validationErrors);
            expect(env.validationErrors).toEqual([]);
        });

        it("returns a fresh required array on every call", () => {
            const env = getEnvironmentVariables({});
            env.stringRequired("TEST_PROP");
            const first = env.getErrors().required;
            const second = env.getErrors().required;

            expect(first).not.toBe(second);
            expect(first).toEqual(second);
        });
    });

    describe("array", () => {
        it("splits every indexed variable by comma", () => {
            const env = getEnvironmentVariables({ ITEM_0: "value1, value2", ITEM_1: "value3, value4" });

            expect(env.array("ITEM_", bits => bits)).toEqual([["value1", "value2"], ["value3", "value4"]]);
        });

        it("applies mapFunction to every row", () => {
            const env = getEnvironmentVariables({ N_0: "1,2", N_1: "3" });

            expect(env.array("N_", bits => bits.map(Number))).toEqual([[1, 2], [3]]);
        });

        it("passes bits of one row to mapFunction", () => {
            const env = getEnvironmentVariables({ ITEM_0: "a,b", ITEM_1: "c,d,e" });

            expect(env.array("ITEM_", bits => bits.length)).toEqual([2, 3]);
        });

        it("returns empty array when no row exists", () =>
            expect(getEnvironmentVariables({}).array("ITEM_", bits => bits)).toEqual([]));
        it("handles single row with single value", () =>
            expect(getEnvironmentVariables({ ITEM_0: "a" }).array("ITEM_", bits => bits)).toEqual([["a"]]));
        it("stops at the first gap in indexes", () =>
            expect(getEnvironmentVariables({ ITEM_0: "a", ITEM_2: "c" }).array("ITEM_", bits => bits)).toEqual([[
                "a",
            ]]));
        it("stops at an empty value", () =>
            expect(getEnvironmentVariables({ ITEM_0: "", ITEM_1: "b" }).array("ITEM_", bits => bits)).toEqual([]));
        it("starts at index 0", () =>
            expect(getEnvironmentVariables({ ITEM_1: "b" }).array("ITEM_", bits => bits)).toEqual([]));
        it("trims whitespace around values", () =>
            expect(getEnvironmentVariables({ ITEM_0: " a , b " }).array("ITEM_", bits => bits)).toEqual([["a", "b"]]));
        it("keeps empty bits between commas", () =>
            expect(getEnvironmentVariables({ ITEM_0: "a,,b" }).array("ITEM_", bits => bits)).toEqual([["a", "", "b"]]));
        it("keeps empty bit after trailing comma", () =>
            expect(getEnvironmentVariables({ ITEM_0: "a," }).array("ITEM_", bits => bits)).toEqual([["a", ""]]));
        it("appends index directly to the prefix", () =>
            expect(getEnvironmentVariables({ ITEM0: "a", ITEM1: "b" }).array("ITEM", bits => bits)).toEqual([["a"], [
                "b",
            ]]));

        it("does not register anything as required", () => {
            const env = getEnvironmentVariables({});
            env.array("ITEM_", bits => bits);

            expect(env.getErrors().required).toEqual([]);
        });
    });

    describe("default process.env", () => {
        const KEY = "ENV_SETUP_TEST_PROP";

        afterEach(() => delete process.env[KEY]);

        it("reads from process.env when no data is given", () => {
            process.env[KEY] = "from-process";
            const env = getEnvironmentVariables();

            expect(env.string(KEY)).toEqual("from-process");
        });

        it("reports missing required variable from process.env", () => {
            const env = getEnvironmentVariables();

            expect(env.stringRequired(KEY)).toBeUndefined();
            expect(env.getErrors().required).toEqual([KEY]);
        });
    });
});
