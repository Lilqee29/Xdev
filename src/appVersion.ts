import { version } from '../package.json';

export const APP_VERSION = version;
export const APP_CHANNEL = version.includes('-rc.') ? 'Release candidate' : 'Developer preview';
