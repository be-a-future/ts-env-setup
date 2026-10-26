export interface IValidationSchema {
    [key: string]: any;
    key: string;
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

export type KeyTypeValueValidationRules = {
    customTypeMapping?: Record<string, ValueTypeString>;
} & ValidationRules;

/** @deprecated Use `KeyTypeValueValidationRules`. */
export type KyeTypeValueValidationRules = KeyTypeValueValidationRules;

export function getMissingKeys<T extends object>(source: T, requiredKeys: string[]) {
    const present = Object.entries(source).filter(([, value]) => value !== undefined).map(([key]) => key);

    return {
        source,
        missingKeys: requiredKeys.filter(requiredKey => !present.includes(requiredKey)),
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
    { customTypeMapping }: KeyTypeValueValidationRules,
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

export function getValidatedSchema(
    schema: IValidationSchema[],
    customTypesMapping?: Record<string, string>,
): { result: IResValue; errors?: IErrorValidation[]; } {
    return schema.reduce(
        (acc: { result: IResValue; errors?: IErrorValidation[]; }, curr) => {
            if (hasCorrectType(curr, customTypesMapping))
                return { ...acc, result: { ...acc.result, [curr.key]: curr.value } };

            const error: IErrorValidation = {
                key: curr.key,
                message: `Value '${curr.value}' of type '${typeof curr
                    .value}' is not assignable to type '${curr.type}'`,
            };
            const errors = acc.errors ? [...acc.errors, error] : [error];

            return { ...acc, errors };
        },
        { result: {} },
    );
}

export function validateJsonSemantics(input: IResValue, validation: ValidationRules): IErrorValidation[] {
    const withMissingKeys = validation.required && getMissingKeys(input, validation.required);

    if (withMissingKeys?.missingKeys && withMissingKeys.missingKeys.length > 0) {
        const missingKeys = JSON.stringify(withMissingKeys.missingKeys);

        return [{
            key: "typeError",
            message: `Object '${JSON.stringify(input)}' is missing keys: ${missingKeys}`,
        }];
    }

    const withIncorrectType = Object.entries(validation.typeValidation ?? {}).reduce(
        (errors: IErrorValidation[], [name, type]) => {
            const value = input[name];
            const actual = typeof value;

            return value !== undefined && actual !== type
                ? [...errors, {
                    key: "jsonSemanticError",
                    message: `Field: ${name}: Value '${value}' of type '${actual}' is not assignable to type '${type}'`,
                }]
                : [...errors];
        },
        [],
    );

    return withIncorrectType;
}

export function validate(input: Input, validation: ValidationRules): IResult {
    const arrayOfObjects = Array.isArray(input) && validateArrayOfObjects(input);
    if (arrayOfObjects && arrayOfObjects.length > 0)
        return { errors: arrayOfObjects };

    const semanticErrors = (Array.isArray(input) ? input : [input]).map(inputObject =>
        validateJsonSemantics(inputObject, validation)
    ).flat();

    if (semanticErrors.length > 0)
        return { errors: semanticErrors };

    return { errors: [], result: input };
}

export function validateKeyValueTypeSchema(input: IValidationSchema[], validation: KeyTypeValueValidationRules) {
    const validatedSchema = validate(input, {});

    if (validatedSchema.errors?.length)
        return validatedSchema;

    const validationSchemaErrors = getValidationSchemaErrors(input, validation);

    if (validationSchemaErrors.length)
        return { errors: validationSchemaErrors };

    const built = getValidatedSchema(input, validation.customTypeMapping);
    const semanticErrors = validateJsonSemantics(built.result, validation);

    if (semanticErrors.length)
        return { errors: [...built.errors ?? [], ...semanticErrors] };

    return built;
}
