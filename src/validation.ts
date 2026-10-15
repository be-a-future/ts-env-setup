import { is, isArray, isEmpty } from "./utils";

export interface IValidationSchema {
    [key: string]: any;
    type: "string" | "number" | "boolean" | "object";
    value?: string | number | boolean | object;
}

export interface IErrorValidation {
    key: string;
    message: string;
}

export interface IResult {
    errors?: IErrorValidation[];
    result?: IResValue | Input;
}

export interface IResValue {
    [key: string]: IValidationSchema["value"];
}

export type ValueType = string | number | boolean | object;
export type ValueTypeString = "string" | "number" | "boolean" | "object";
export type InputObject = Record<string, ValueType>;
export type Input = InputObject | InputObject[];

export type ValidationRules = {
    required?: string[];
    typeValidation?: Record<string, ValueTypeString>;
};

export type KyeTypeValueValidationRules = {
    customTypeMapping?: Record<string, ValueTypeString>;
} & ValidationRules;

export function getMissingKeys<T extends object>(source: T, requiredKeys: string[]) {
    return {
        source,
        missingKeys: requiredKeys.filter(requiredKey => !Object.keys(source).includes(requiredKey)),
    };
}

export function getMissingKeysForMany<T extends object>(source: T[], requiredKeys: string[]) {
    return source.map(s => getMissingKeys(s, requiredKeys));
}

export function isObject(item: unknown): boolean {
    return Boolean(item) && typeof item === "object" && !Array.isArray(item) && !(item instanceof Date);
}

export function hasCorrectType(obj: IValidationSchema, customTypesMapping?: Record<string, string>) {
    return typeof obj.value === ((customTypesMapping && customTypesMapping[obj.type]) ?? obj.type);
}

export function validateArrayOfObjects(array: Input): IErrorValidation[] {
    if (!Array.isArray(array))
        return [{ key: "typeError", message: `Parsed value is not an Array! Received: ${JSON.stringify(array)}` }];

    if (!array.every(isObject)) {
        return [{
            key: "typeError",
            message: `Parsed value is not an Object! Received: ${JSON.stringify(array.filter(obj => !isObject(obj)))}`,
        }];
    }

    return [];
}

export function getValidationSchemaErrors(
    schema: IValidationSchema[],
    { customTypeMapping }: KyeTypeValueValidationRules,
): IErrorValidation[] {
    const keys: string[] = ["key", "type", "value"];
    const withMissingKeys = getMissingKeysForMany(schema, keys).filter(obj => obj.missingKeys.length > 0);

    if (withMissingKeys.some(arr => arr.missingKeys.length > 0)) {
        return withMissingKeys.map(obj => ({
            key: "typeError",
            message: `Object '${JSON.stringify(obj.source)}' is missing keys: ${JSON.stringify(obj.missingKeys)}`,
        }));
    }

    const validSchemaTypes = ["string", "number", "boolean", "object", ...Object.keys(customTypeMapping ?? {})];
    const notValidSchemaTypes = schema?.filter(value => !validSchemaTypes.includes(value.type));

    if (notValidSchemaTypes.length > 0)
        return notValidSchemaTypes.map(obj => ({ key: obj.key, message: `Type '${obj.type}' is not valid type.` }));

    return [];
}

export function getValidatedSchema(schema: IValidationSchema[], customTypesMapping?: Record<string, string>): IResult {
    return schema.reduce(
        (acc, curr) => {
            if (hasCorrectType(curr, customTypesMapping))
                return { ...acc, result: { ...acc.result, [curr.key]: curr.value } };

            const error: IErrorValidation = {
                key: curr.key,
                message: `Value '${curr.value}' of type '${typeof curr
                    .value}' is not assignable to type '${curr.type}'`,
            };
            const errors = acc.errors ? [...acc.errors, error] : [error];

            return { ...acc, errors: errors.filter(is) };
        },
        { result: {} } as IResult,
    );
}

export function validateJsonSemantics(input: InputObject, validation: ValidationRules): IErrorValidation[] {
    const withMissingKeys = validation.required && getMissingKeys(input, validation.required);

    if (withMissingKeys?.missingKeys && withMissingKeys.missingKeys.length > 0) {
        return [{
            key: "typeError",
            message: `Object '${JSON.stringify(input)}' is missing keys: ${
                JSON.stringify(withMissingKeys.missingKeys)
            }`,
        }];
    }

    const withIncorrectType = Object.entries(validation.typeValidation ?? {}).reduce(
        (errors: IErrorValidation[], field) =>
            input[field[0]] && typeof input[field[0]] !== field[1]
                ? [...errors, {
                    key: "jsonSemanticError",
                    message: `Field: ${field[0]}: Value '${
                        input[field[0]]
                    }' of type '${typeof input[field[0]]}' is not assignable to type '${field[1]}'`,
                }]
                : [...errors],
        [],
    );

    if (withIncorrectType)
        return withIncorrectType;

    return [];
}

export function validate(input: Input, validation: ValidationRules): IResult {
    const arrayOfObjects = isArray(input) && validateArrayOfObjects(input);
    if (arrayOfObjects && !isEmpty(arrayOfObjects))
        return { errors: arrayOfObjects };

    const semanticErrors = (isArray(input) ? input : [input]).map(inputObject =>
        validateJsonSemantics(inputObject, validation)
    ).flat();

    if (!isEmpty(semanticErrors))
        return { errors: semanticErrors };

    return { errors: [], result: input };
}

export function validateKeyValueTypeSchema(input: IValidationSchema[], validation: KyeTypeValueValidationRules) {
    const validatedSchema = validate(input, validation);

    if (validatedSchema.errors?.length)
        return validatedSchema;

    const validationSchemaErrors = getValidationSchemaErrors(input, validation);

    if (validationSchemaErrors.length)
        return { errors: validationSchemaErrors };

    return getValidatedSchema(input, validation.customTypeMapping);
}
