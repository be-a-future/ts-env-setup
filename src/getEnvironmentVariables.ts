import {
    Input,
    IValidationSchema,
    KeyTypeValueValidationRules,
    validate,
    validateKeyValueTypeSchema,
    ValidationRules,
} from "./validation";

type Optional<T> = T | undefined;

export function getEnvironmentVariables(environmentData = process.env) {
    // name in first request order, readers of the required getters it was requested with
    const required = new Map<string, ((value: string) => unknown)[]>();
    const validationErrors: { key: string; message: string; }[] = [];

    const string = (property: string): Optional<string> => environmentData[property] as string;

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

    const integer = (property: string): Optional<number> => parse(property, readInteger, "a safe integer");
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

                return !value || reads.some(read => read(value.trim()) === undefined);
            })
            .map(([name]) => name),
        validationErrors,
    });

    const collectRequired =
        <T>(fn: (property: string) => Optional<T>, read?: (value: string) => Optional<T>) => (name: string): T => {
            const reads = required.get(name) ?? [];
            if (read && !reads.includes(read))
                reads.push(read);

            required.set(name, reads);

            return fn(name) as T;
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

    const integerRequired = collectRequired(integer, readInteger);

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
        stringRequired: collectRequired(string),
        booleanRequired: collectRequired(boolean, readBoolean),
        integerRequired,
        floatRequired: collectRequired(float, readFloat),
        /** @deprecated Use `integerRequired`. */
        numberRequired: integerRequired,
        getErrors,
        validationErrors,
    };
}
