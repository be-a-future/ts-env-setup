import {is, isEmpty} from "./utils";

export interface IObj {
    key: string;
    type: 'string' | 'number' | 'boolean'
    value?: string | number | boolean;
}

export interface IErrorValidation {
    key: string;
    message: string;
}

export interface IResult {
    errors?: IErrorValidation[];
    result?: IResValue;
}

export interface IResValue {
    [key: string]: IObj['value'];
}
export const getMissingKeys = <T extends object>(source: T, requiredKeys: string[]) => ({
    source,
    missingKeys: requiredKeys.filter((requiredKey) => !Object.keys(source).includes(requiredKey)),
});

export const getMissingKeysForMany = <T extends object>(source: T[], requiredKeys: string[]) => source.map((s) => getMissingKeys(s, requiredKeys));
export const isObject = (item: unknown): boolean => Boolean(item) && typeof item === 'object' && !Array.isArray(item) && !(item instanceof Date);
export const hasCorrectType = (obj: IObj) => typeof obj.value === obj.type;

export const validateArrayOfObjects = (array: IObj[]): IErrorValidation[] => {
    if (!Array.isArray(array)) {
        return [{ key: 'typeError', message: `Parsed value is not an Array! Received: ${JSON.stringify(array)}` }];
    }
    if (!array.every(isObject)) {
        return [{key: 'typeError', message: `Parsed value is not an Object! Received: ${JSON.stringify(array.filter((obj) => !isObject(obj)))}`,},];
    }
    return [];
};
export const getValidationSchemaErrors = (schema: IObj[]): IErrorValidation[] => {
    const keys: Array<keyof IObj> = ['key', 'type', 'value'];
    const withMissingKeys = getMissingKeysForMany(schema, keys).filter(obj => obj.missingKeys.length > 0);
    if (withMissingKeys.some(arr => arr.missingKeys.length > 0)) {
        return withMissingKeys.map((obj) => ({key: 'typeError', message: `Object '${JSON.stringify(obj.source)}' is missing keys: ${JSON.stringify(obj.missingKeys)}`}));
    }
    const validSchemaTypes = ['string', 'number', 'boolean'];
    const notValidSchemaTypes = schema?.filter((value) => !validSchemaTypes.includes(value.type));
    if (notValidSchemaTypes.length > 0) {
        return notValidSchemaTypes.map((obj) => ({ key: obj.key, message: `Type '${obj.type}' is not valid type.` }));
    }
    return [];
};

export const getValidatedSchema = (schema: IObj[]): IResult => {
    return schema.reduce(
        (acc, curr) => {
            if (hasCorrectType(curr)) {
                return { ...acc, result: { ...acc.result, [curr.key]: curr.value } };
            }
            const error: IErrorValidation = { key: curr.key, message: `Value '${curr.value}' of type '${typeof curr.value}' is not assignable to type '${curr.type}'` }
            const errors = acc.errors ? [...acc.errors, error] : [error];
            return { ...acc, errors: errors.filter(is) };
        },
        { result: {} } as IResult,
    );
};

export const validate = (source: IObj[]): IResult => {
    const arrayOfObjects = validateArrayOfObjects(source);
    if (!isEmpty(arrayOfObjects)) {
        return { errors: arrayOfObjects };
    }
    const validationSchema = getValidationSchemaErrors(source);
    if (!isEmpty(validationSchema)) {
        return { errors: validationSchema };
    }
    return getValidatedSchema(source);
};