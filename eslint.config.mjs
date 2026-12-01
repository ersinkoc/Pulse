import { oxogConfig } from './eslint.base.mjs';

// Browser globals: the persist plugin and environment checks read window/document/storage
export default oxogConfig({ browser: true });
