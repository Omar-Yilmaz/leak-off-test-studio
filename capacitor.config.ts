import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.kirkuk.lotstudio',
  appName: 'LOT Studio',
  webDir: 'dist',
  android: {
    backgroundColor: '#111315',
    allowMixedContent: false,
  },
};

export default config;
