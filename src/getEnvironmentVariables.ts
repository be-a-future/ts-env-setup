import { Optional } from "./utils";
import {
    Input,
    IValidationSchema,
    KyeTypeValueValidationRules,
    validate,
    validateKeyValueTypeSchema,
    ValidationRules,
} from "./validation";

export function getEnvironmentVariables(environmentData = process.env) {
    const required: string[] = [];
    const invalid = new Set<string>();
    const validationErrors: { key: string; message: string; }[] = [];

    const string = (property: string): Optional<string> => environmentData[property] as string;

    const parse = <T>(property: string, fn: (value: string) => Optional<T>, expected: string): Optional<T> => {
        const value = string(property);
        if (!value)
            return;

        const result = fn(value.trim());
        const message = `Value '${value}' is not ${expected}`;

        if (result === undefined && !validationErrors.some(e => e.key === property && e.message === message)) {
            invalid.add(property);
            validationErrors.push({ key: property, message });
        }

        return result;
    };

    const integer = (property: string): Optional<number> =>
        parse(property, value => {
            const n = Number(value);

            // Number("") is 0
            return value !== "" && Number.isSafeInteger(n) ? n : undefined;
        }, "a safe integer");

    const float = (property: string): Optional<number> =>
        parse(property, value => {
            const n = Number(value);
            const unsafe = Number.isInteger(n) && !Number.isSafeInteger(n);

            return value !== "" && Number.isFinite(n) && !unsafe ? n : undefined;
        }, "a number");

    const boolean = (property: string): Optional<boolean> =>
        parse(property, value => {
            switch (value.toLowerCase()) {
                case "true":
                case "1":
                    return true;
                case "false":
                case "0":
                    return false;
            }

            return;
        }, "a boolean");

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

    const getErrors = () => ({ required: required.filter(v => !string(v) || invalid.has(v)), validationErrors });

    const collectRequired = <T>(fn: (property: string) => Optional<T>) => (name: string): T => {
        if (!required.includes(name))
            required.push(name);

        return fn(name) as T;
    };

    const jsonValidation = (data: Input, validation: ValidationRules) => {
        const result = validate(data, validation);

        if (result.errors && result.errors?.length > 0)
            result.errors.forEach(error => validationErrors.push(error));

        return result.result;
    };

    const keyTypeValueValidation = (data: IValidationSchema[], validation: KyeTypeValueValidationRules) => {
        const result = validateKeyValueTypeSchema(data, validation);

        if (result.errors && result.errors?.length > 0)
            result.errors.forEach(error => validationErrors.push(error));

        return result.result;
    };

    const integerRequired = collectRequired(integer);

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
        booleanRequired: collectRequired(boolean),
        integerRequired,
        floatRequired: collectRequired(float),
        /** @deprecated Use `integerRequired`. */
        numberRequired: integerRequired,
        getErrors,
        validationErrors,
    };
}
