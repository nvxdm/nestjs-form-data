import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FORM_DATA_REQUEST_METADATA_KEY } from '../decorators/form-data';
import { FormDataInterceptorConfig } from '../interfaces/FormDataInterceptorConfig';
import { FormReader } from '../classes/FormReader';
import { catchError, from, mergeMap, Observable, of, tap, throwError } from 'rxjs';
import { map } from 'rxjs/operators';
import { GLOBAL_CONFIG_INJECT_TOKEN } from '../config/global-config-inject-token.config';
import { MODULE_INJECT_TOKEN } from '../config/module-inject-token.config';
import { checkConfig } from '../helpers/check-config';
import { is } from 'type-is';

@Injectable()
export class FormDataInterceptor implements NestInterceptor {
  reflector: Reflector = new Reflector();

  constructor(
    @Inject(MODULE_INJECT_TOKEN)
    _moduleImported: unknown,
    @Optional()
    @Inject(GLOBAL_CONFIG_INJECT_TOKEN)
    private globalConfig?: FormDataInterceptorConfig,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler<any>,
  ): Promise<Observable<any>> {
    const httpRequest = context.switchToHttp().getRequest();

    /**
     * fastify always have raw property in the request
     */
    const isFastify = !!httpRequest.raw;
    const req = isFastify ? httpRequest.raw : httpRequest;

    /** if the request is not multipart, skip **/
    if (!is(httpRequest, ['multipart'])) return next.handle();

    /** merge global config with method level config **/
    const config: FormDataInterceptorConfig = checkConfig(
      this.reflector.get(
        FORM_DATA_REQUEST_METADATA_KEY,
        context.getHandler(),
      ) || {},
      this.globalConfig,
    );

    const formReader: FormReader = new FormReader(req, config);

    return from(formReader.handle()).pipe(
      mergeMap((formReaderResult: any) => {
        httpRequest.body = formReaderResult;

        return next.handle();
      }),

      catchError((err) => {
        if (config.cleanupAfterFailedHandle || config.autoDeleteFile) {
          if (config.awaitCleanup) {
            return from(formReader.deleteFiles().catch(() => {})).pipe(
              mergeMap(() => throwError(() => err)),
            );
          }
          formReader.deleteFiles().catch(() => {});
        }
        return throwError(() => err);
      }),

      config.awaitCleanup
        ? mergeMap((result) => {
            if (config.cleanupAfterSuccessHandle || config.autoDeleteFile) {
              return from(formReader.deleteFiles().catch(() => {})).pipe(
                map(() => result),
              );
            }
            return of(result);
          })
        : tap(() => {
            if (config.cleanupAfterSuccessHandle || config.autoDeleteFile) {
              formReader.deleteFiles().catch(() => {});
            }
          }),
    );
  }
}
