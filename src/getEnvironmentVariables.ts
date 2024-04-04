import {Optional, pipe} from "./utils";
import {IValidationSchema, validate} from "./validation";

export const getEnvironmentVariables = (environmentData = process.env) => {
    const required: string[] = [];
    const validationErrors: {key: string; message: string}[] = []

    const string = (property: string): Optional<string> => environmentData[property] as string;
    const number = (property: string): Optional<number> => pipe(string(property), (value) => (value ? parseInt(value, 10) : undefined));
    const boolean = (property: string): Optional<boolean> => {
        if (string(property) === 'true') {
            return true;
        }
        if (string(property) === 'false') {
            return false;
        }
        return;
    };
    const array = <T>(property: string, mapFunction: (bits: string[]) => T) => getArray(property).map(mapFunction);

    const getArray = (property: string, index = 0, result: string[][] = []): string[][] => {
        const value = string([property, index].join(''));
        if (value) {
            const bits = value
                .trim()
                .split(',')
                .map((r) => r.trim());
            return getArray(property, index + 1, [...result, bits]);
        }
        return result;
    };

    const getErrors = ( ) => ( { required: required.filter((v) => !string(v)), validationErrors } )

    const collectRequired =
        <T>(fn: (property: string) => Optional<T>) =>
            (name: string): T => {
                required.push(name);
                return fn(name) as T;
            };

    const jsonValidation = (data: IValidationSchema[]) => {
        const result = validate(data);

        if (result.errors && result.errors?.length > 0) {
            result.errors.forEach(error => validationErrors.push(error));
        }
        return result.result;
    }

    return {
        string,
        boolean,
        number,
        jsonValidation,
        array,
        stringRequired: collectRequired(string),
        booleanRequired: collectRequired(boolean),
        numberRequired: collectRequired(number),
        getErrors,
        validationErrors
    };
};