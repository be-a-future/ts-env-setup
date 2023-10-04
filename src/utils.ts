export type Optional<T> = T | undefined;

export function pipe<T, A>(source: T, fn: (value: T) => A): A {
    return fn(source);
}

export function is<T>(value: T | null | undefined): value is T {
    return value !== undefined && value !== null;
}

export function isArray<T>(value: T | T[]): value is T[] {
    return Array.isArray(value);
}

export function isEmpty<T>(array: T[]): boolean {
    return array.length === 0;
}
