import {
    Input,
    IValidationSchema,
    KeyTypeValueValidationRules,
    validate,
    validateKeyValueTypeSchema,
    ValidationRules,
} from "./validation";

type Optional<T> = T | undefined;

export type StringOptions<T extends string = string> = {
    oneOf?: readonly T[];
};

export type IntegerOptions = {
    min?: number;
    max?: number;
};

export const getEnvironmentVariables = (environmentData = process.env) => {
    // name in first request order, readers of the required getters it was requested with
    const required = new Map<string, ((value: string) => unknown)[]>();
    const requiredHelp = new Map<string, Set<string>>();
    const validationErrors: { key: string; message: string; }[] = [];

    const addRequiredHelp = (name: string, description: string) => {
        const descriptions = requiredHelp.get(name) ?? new Set<string>();
        descriptions.add(description);
        requiredHelp.set(name, descriptions);
    };

    const string = <const T extends string = string>(property: string, options?: StringOptions<T>): Optional<T> => {
        const value = environmentData[property];
        if (value === undefined || !options?.oneOf || options.oneOf.includes(value as T))
            return value as Optional<T>;

        const message = `Value '${value}' is not one of ${JSON.stringify(options.oneOf)}`;
        if (!validationErrors.some(error => error.key === property && error.message === message))
            validationErrors.push({ key: property, message });

        return;
    };

    const parse = <T>(property: string, fn: (value: string) => Optional<T>, expected: string): Optional<T> => {
        const value = string(property);
        if (!value)
            return;

        const result = fn(value.trim());
        const message = `Value '${value}' is not ${expected}`;

        if (result === undefined && !validationErrors.some(e => e.key === property && e.message === message))
            validationErrors.push({ key: property, message });

        return result;
    };

    const readInteger = (value: string) => {
        const n = Number(value);

        // Number("") is 0
        return value !== "" && Number.isSafeInteger(n) ? n : undefined;
    };

    const readFloat = (value: string) => {
        const n = Number(value);
        const unsafe = Number.isInteger(n) && !Number.isSafeInteger(n);

        return value !== "" && Number.isFinite(n) && !unsafe ? n : undefined;
    };

    const readBoolean = (value: string) => {
        switch (value.toLowerCase()) {
            case "true":
            case "1":
                return true;
            case "false":
            case "0":
                return false;
        }

        return;
    };

    const readBoundedInteger = (value: string, options: IntegerOptions) => {
        const n = readInteger(value);
        return n !== undefined && n >= (options.min ?? Number.MIN_SAFE_INTEGER)
                && n <= (options.max ?? Number.MAX_SAFE_INTEGER)
            ? n
            : undefined;
    };

    const integer = (property: string, options: IntegerOptions = {}): Optional<number> => {
        const n = parse(property, readInteger, "a safe integer");
        if (n === undefined)
            return;

        return parse(
            property,
            value => readBoundedInteger(value, options),
            `a safe integer between ${options.min ?? Number.MIN_SAFE_INTEGER} and ${
                options.max ?? Number.MAX_SAFE_INTEGER
            }`,
        );
    };
    const float = (property: string): Optional<number> => parse(property, readFloat, "a number");
    const boolean = (property: string): Optional<boolean> => parse(property, readBoolean, "a boolean");

    const array = <T>(property: string, mapFunction: (bits: string[]) => T) => getArray(property).map(mapFunction);

    const getArray = (property: string, index = 0, result: string[][] = []): string[][] => {
        const value = string([property, index].join(""));

        if (value) {
            const bits = value
                .trim()
                .split(",")
                .map(r => r.trim());

            return getArray(property, index+1, [...result, bits]);
        }

        return result;
    };

    // reads the current values without reporting, validationErrors only come from getters
    const getErrors = () => ({
        required: [...required]
            .filter(([name, reads]) => {
                const value = string(name);

                return !value || reads.some(read => read(value) === undefined);
            })
            .map(([name]) => name),
        validationErrors,
    });

    const formatErrorReport = (errors: ReturnType<typeof getErrors>): string => {
        const sections: string[] = ["Invalid environment configuration"];
        if (errors.required.length > 0) {
            sections.push([
                "Missing or invalid required variables:",
                ...errors.required.map(name => {
                    const current = environmentData[name];
                    return `  - ${name} - required, ${[...requiredHelp.get(name)!].join("; ")}, current: ${
                        current === undefined ? "<missing>" : JSON.stringify(current)
                    }`;
                }),
            ].join("\n"));
        }

        if (errors.validationErrors.length > 0) {
            sections.push([
                "Validation errors:",
                ...errors.validationErrors.map(error => `  - ${error.key}: ${error.message}`),
            ].join("\n"));
        }

        return sections.join("\n\n");
    };

    const validateOrExit = (): true => {
        const errors = getErrors();
        if (errors.required.length > 0 || errors.validationErrors.length > 0) {
            console.error(formatErrorReport(errors));
            process.exit(1);
        }

        return true;
    };

    const collectRequired = <T>(
        fn: (property: string) => Optional<T>,
        read: (value: string) => Optional<T>,
        help: string,
    ) => {
        const readRaw = (value: string) => read(value.trim());
        return (name: string): T => {
            const reads = required.get(name) ?? [];
            if (!reads.includes(readRaw))
                reads.push(readRaw);

            required.set(name, reads);
            addRequiredHelp(name, help);

            return fn(name) as T;
        };
    };

    const jsonValidation = (data: Input, validation: ValidationRules) => {
        const result = validate(data, validation);

        if (result.errors && result.errors?.length > 0)
            result.errors.forEach(error => validationErrors.push(error));

        return result.result;
    };

    const keyTypeValueValidation = (data: IValidationSchema[], validation: KeyTypeValueValidationRules) => {
        const result = validateKeyValueTypeSchema(data, validation);

        if (result.errors && result.errors?.length > 0)
            result.errors.forEach(error => validationErrors.push(error));

        return result.result;
    };

    const integerRequired = (name: string, options: IntegerOptions = {}): number => {
        const reads = required.get(name) ?? [];
        reads.push(value => readBoundedInteger(value.trim(), options));
        required.set(name, reads);
        addRequiredHelp(
            name,
            [
                "type: integer",
                ...options.min !== undefined ? [`min: ${options.min}`] : [],
                ...options.max !== undefined ? [`max: ${options.max}`] : [],
            ].join(", "),
        );

        return integer(name, options) as number;
    };

    const stringRequired = <const T extends string = string>(name: string, options?: StringOptions<T>): T => {
        const reads = required.get(name) ?? [];
        if (options?.oneOf) {
            const allowed = options.oneOf;
            reads.push(value => allowed.includes(value as T) ? value : undefined);
        }
        required.set(name, reads);
        addRequiredHelp(
            name,
            options?.oneOf
                ? `type: string, oneOf: ${JSON.stringify(options.oneOf)}`
                : "type: string",
        );

        return string(name, options) as T;
    };

    return {
        string,
        boolean,
        integer,
        float,
        /** @deprecated Use `integer`. */
        number: integer,
        jsonValidation,
        keyTypeValueValidation,
        array,
        stringRequired,
        booleanRequired: collectRequired(
            boolean,
            readBoolean,
            "type: boolean, allowed: true, false, 1, 0 (case-insensitive)",
        ),
        integerRequired,
        floatRequired: collectRequired(float, readFloat, "type: float"),
        /** @deprecated Use `integerRequired`. */
        numberRequired: integerRequired,
        getErrors,
        validateOrExit,
        validationErrors,
    };
};
