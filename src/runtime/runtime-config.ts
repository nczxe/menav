import type { MenavConfig } from './types';

const RUNTIME_CONFIG_URL = './data/runtime-config.json';

let runtimeConfigCache: MenavConfig | null = null;
let runtimeConfigPromise: Promise<MenavConfig | null> | null = null;

function cloneConfig(config: MenavConfig | null): MenavConfig | null {
  if (config === null) return null;

  if (typeof structuredClone === 'function') {
    return structuredClone(config);
  }

  return JSON.parse(JSON.stringify(config)) as MenavConfig;
}

async function getRuntimeConfig(options?: { clone?: boolean }): Promise<MenavConfig | null> {
  if (runtimeConfigCache) {
    return options?.clone ? cloneConfig(runtimeConfigCache) : runtimeConfigCache;
  }

  if (runtimeConfigPromise) {
    return runtimeConfigPromise;
  }

  runtimeConfigPromise = fetch(RUNTIME_CONFIG_URL)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to fetch runtime config: ${response.status}`);
      }
      return response.json() as Promise<MenavConfig>;
    })
    .then((config) => {
      runtimeConfigCache = config;
      return config;
    })
    .catch((error) => {
      console.error('[MeNav] Failed to load runtime config:', error);
      return null;
    });

  const config = await runtimeConfigPromise;
  return options?.clone ? cloneConfig(config) : config;
}

export { getRuntimeConfig };
