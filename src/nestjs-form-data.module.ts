import { DynamicModule, Module, Provider } from '@nestjs/common';
import { FormDataInterceptor } from './interceptors/FormData.interceptor';
import { FormDataInterceptorConfig, NestjsFormDataAsyncOptions, NestjsFormDataConfigFactory } from './interfaces';
import { GLOBAL_CONFIG_INJECT_TOKEN } from './config/global-config-inject-token.config';
import { MODULE_INJECT_TOKEN } from './config/module-inject-token.config';
import { checkConfig } from './helpers/check-config';

// The plain module doesn't provide a default configuration: on NestJS 12 an
// exported default would be found before the configuration from config(),
// configAsync() or a global import. The interceptor falls back to the defaults
// when no configuration is reachable.
@Module({
  providers: [
    FormDataInterceptor,
    {
      provide: MODULE_INJECT_TOKEN,
      useValue: true,
    },
  ],
  exports: [
    FormDataInterceptor,
    MODULE_INJECT_TOKEN,
  ],
})
export class NestjsFormDataModule {

  static config(config: FormDataInterceptorConfig): DynamicModule {
    return {
      global: !!config.isGlobal,
      module: NestjsFormDataModule,
      providers: [
        {
          provide: GLOBAL_CONFIG_INJECT_TOKEN,
          useValue: checkConfig(config),
        },
      ],
      exports: [GLOBAL_CONFIG_INJECT_TOKEN],
    };
  }

  static configAsync(options: NestjsFormDataAsyncOptions): DynamicModule {
    return {
      global: !!options.isGlobal,
      module: NestjsFormDataModule,
      imports: options.imports || [],
      providers: this.createAsyncProviders(options),
      exports: [GLOBAL_CONFIG_INJECT_TOKEN],
    };
  }

  private static createAsyncProviders(options: NestjsFormDataAsyncOptions): Provider[] {

    if (options.useExisting || options.useFactory) {
      return [this.createAsyncOptionsProvider(options)];
    }

    return [
      this.createAsyncOptionsProvider(options),
      {
        provide: options.useClass,
        useClass: options.useClass,
      },
    ];
  }

  private static createAsyncOptionsProvider(options): Provider {
    if (options.useFactory) {
      return {
        provide: GLOBAL_CONFIG_INJECT_TOKEN,
        useFactory: async (...args: any[]) => {
          return checkConfig(await options.useFactory(...args));
        },
        inject: options.inject || [],
      };
    }


    return {
      provide: GLOBAL_CONFIG_INJECT_TOKEN,
      useFactory: async (optionsFactory: NestjsFormDataConfigFactory) => {
        const config: FormDataInterceptorConfig = await optionsFactory.configAsync();
        return checkConfig(config);
      },
      inject: [options.useExisting || options.useClass],
    };
  }
}
