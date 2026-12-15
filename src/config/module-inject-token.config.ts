/**
 * Provided and exported by every NestjsFormDataModule import. The interceptor
 * requires it, so a controller in a module that can't reach NestjsFormDataModule
 * still fails at startup. It carries no configuration: the configuration is
 * exported only by config() and configAsync().
 */
export const MODULE_INJECT_TOKEN: symbol = Symbol(`Inject token marking that NestjsFormDataModule is imported`);
