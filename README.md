# env-setup

## Validate `process.env` with ease.

### Usage:

```typescript
export interface IConfig {
  port: number;
}

export const getConfig = (): IConfig => {
  if (process.env.NODE_ENV === 'development') {
    return {
      port: 4105,
    };
  }

  const env = getEnvironmentVariables();

  const config: IConfig = {
    port: env.numberRequired('PORT'),
  };

  if (env.getMissing().length > 0) {
    // eslint-disable-next-line no-console
    console.log(`Some environment variables are not defined, missing: ${env.getMissing().join(', ')}.`);
    throw 'Error comandline';
  }

  return config;
};