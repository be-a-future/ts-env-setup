import { getEnvironmentVariables } from '../tools';

describe('Test of tools', () => {
  it('Should parse required string correctly', () => {
    const configurationData = { TEST_PROP: 'Hello world' };
    const env = getEnvironmentVariables(configurationData);

    expect(env.stringRequired('TEST_PROP')).toEqual('Hello world');
    expect(env.getMissing().length).toEqual(0);
  });

  it('Should parse not required string correctly and not be missing', () => {
    const configurationData = {};
    const env = getEnvironmentVariables(configurationData);

    expect(env.string('TEST_PROP')).toEqual(undefined);
    expect(env.getMissing().length).toEqual(0);
  });

  it('Should parse not required string correctly and not be missing', () => {
    const configurationData = { TEST_PROP: 'Hello world' };
    const env = getEnvironmentVariables(configurationData);

    expect(env.string('TEST_PROP')).toEqual('Hello world');
    expect(env.getMissing().length).toEqual(0);
  });

  it('Should add required value to missing when required string is not available', () => {
    const configurationData = {};
    const env = getEnvironmentVariables(configurationData);

    expect(env.stringRequired('TEST_PROP')).toEqual(undefined);

    expect(env.getMissing().length).toBeGreaterThan(0);
    expect(env.getMissing().filter((m) => m === 'TEST_PROP').length).toBeGreaterThan(0);
  });

  it('Should parse required number correctly', () => {
    const configurationData = { TEST_PROP: '42' };
    const env = getEnvironmentVariables(configurationData);

    expect(env.numberRequired('TEST_PROP')).toEqual(42);
    expect(env.getMissing().length).toEqual(0);
  });

  it('Should parse not required number correctly and not be missing', () => {
    const configurationData = {};
    const env = getEnvironmentVariables(configurationData);

    expect(env.number('TEST_PROP')).toEqual(undefined);
    expect(env.getMissing().length).toEqual(0);
  });

  it('Should add required number to missing when its not available', () => {
    const configurationData = {};
    const env = getEnvironmentVariables(configurationData);

    expect(env.numberRequired('TEST_PROP')).toEqual(undefined);
    expect(env.getMissing().length).toBeGreaterThan(0);
    expect(env.getMissing().filter((m) => m === 'TEST_PROP').length).toBeGreaterThan(0);
  });

  it('Should parse required boolean correctly and not be missing', () => {
    const configurationData = { TEST_PROP: 'false' };
    const env = getEnvironmentVariables(configurationData);

    expect(env.booleanRequired('TEST_PROP')).toEqual(false);
    expect(env.getMissing().length).toEqual(0);
  });

  it('Should parse not required boolean correctly and not be missing', () => {
    const configurationData = {};
    const env = getEnvironmentVariables(configurationData);

    expect(env.boolean('TEST_PROP')).toEqual(undefined);
    expect(env.getMissing().length).toEqual(0);
  });

  it('Should add required boolean to missing when its not available', () => {
    const configurationData = {};
    const env = getEnvironmentVariables(configurationData);

    expect(env.booleanRequired('TEST_PROP')).toEqual(undefined);
    expect(env.getMissing().length).toBeGreaterThan(0);
    expect(env.getMissing().filter((m) => m === 'TEST_PROP').length).toBeGreaterThan(0);
  });

  it('Should correctly parse array', () => {
    const configurationData = { ITEM_0: 'value1, value2', ITEM_1: 'value3, value4' };
    const env = getEnvironmentVariables(configurationData);

    expect(env.array('ITEM_', (prop) => prop)).toEqual([
      ['value1', 'value2'],
      ['value3', 'value4'],
    ]);
  });
});
