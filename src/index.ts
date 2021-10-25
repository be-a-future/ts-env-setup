type Optional<T> = T | undefined;

export const getEnvironmentVariables = (environmentData = process.env) => {
  const required: string[] = [];

  const string = (property: string): Optional<string> => environmentData[property] as string;
  const number = (property: string): Optional<number> => {
    const value = string(property);
    return value ? parseInt(value, 10) : undefined;
  };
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

  const getMissing = () => required.filter((v) => !string(v));

  const collectRequired =
    <T>(fn: (property: string) => Optional<T>) =>
    (name: string): T => {
      required.push(name);
      return fn(name) as T;
    };

  return {
    string,
    boolean,
    number,
    array,
    stringRequired: collectRequired(string),
    booleanRequired: collectRequired(boolean),
    numberRequired: collectRequired(number),
    getMissing,
  };
};
